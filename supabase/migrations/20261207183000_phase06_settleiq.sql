begin;

create table public.trip_reports (
  trip_id uuid primary key references public.trips(id) on delete restrict,
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object')
);

alter table public.trip_reports enable row level security;
revoke all on public.trip_reports from public,anon,authenticated,service_role;
grant select on public.trip_reports to authenticated;
create policy trip_reports_read_members on public.trip_reports for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));

-- Stable invoker statements see one database snapshot. Reuse FairSplit for the trip total and member balances.
create function public.read_trip_financials(p_trip uuid)
returns jsonb language sql stable set search_path = ''
as $$
  with target as (
    select t.*, r.snapshot
    from public.trips t left join public.trip_reports r on r.trip_id=t.id
    where t.id=p_trip
  ), live as (
    select target.*, public.read_trip_ledger(id,null) ledger from target where snapshot is null
  ), expenses as (
    select e.*
    from public.expenses e join live t on t.id=e.trip_id where e.voided_at is null
  ), expense_amounts as (
    select e.id, e.amount_minor, coalesce(sum(s.amount_minor),0) allocated
    from expenses e left join public.expense_shares s on s.trip_id=e.trip_id and s.expense_id=e.id
    group by e.id,e.amount_minor
  ), category_amounts as (
    select category, sum(amount_minor) amount from expenses group by category
  ), day_amounts as (
    select timezone(t.timezone,e.occurred_at)::date spend_date,sum(e.amount_minor) amount
    from expenses e join live t on t.id=e.trip_id group by 1
  ), locations as (
    select
      case when s.id is not null then 'stop' when l.id is not null then 'leg' else 'unassigned' end kind,
      coalesce(s.id,l.id) location_id,
      coalesce(s.place_name,a.place_name || ' → ' || b.place_name,'No location') label,
      s.archived_at is not null or l.archived_at is not null archived,
      l.mode, sum(e.amount_minor) amount
    from expenses e
    left join public.route_stops s on (s.trip_id,s.id)=(e.trip_id,e.stop_id)
    left join public.route_legs l on (l.trip_id,l.id)=(e.trip_id,e.leg_id)
    left join public.route_stops a on (a.trip_id,a.id)=(l.trip_id,l.from_stop_id)
    left join public.route_stops b on (b.trip_id,b.id)=(l.trip_id,l.to_stop_id)
    group by 1,2,3,4,5
  ), people as (
    select m.id,coalesce(p.display_name,'Traveller') name,m.role,
      case when m.status<>'active' or m.effective_until<=coalesce(t.closed_at,statement_timestamp()) then 'Departed'
        when m.effective_from>coalesce(t.closed_at,statement_timestamp()) then 'Starts later'
        when m.effective_until is not null then 'Departure scheduled'
        else 'Active' end status,
      b.paid_minor,b.share_minor,b.net_minor
    from live t cross join lateral jsonb_to_recordset(t.ledger->'balances')
      b(member_id uuid,paid_minor text,share_minor text,net_minor text)
    join public.trip_members m on m.trip_id=t.id and m.id=b.member_id
    left join public.profiles p on p.id=m.user_id
  ), obligations as (
    select distinct s.member_id, e.payer_member_id
    from expenses e join public.expense_shares s on (s.trip_id,s.expense_id)=(e.trip_id,e.id)
    where s.amount_minor>0 and s.member_id<>e.payer_member_id
  )
  select snapshot from target where snapshot is not null
  union all
  select jsonb_build_object(
    'trip_id',t.id,'name',t.name,'currency',t.currency,'timezone',t.timezone,
    'start_date',t.start_date,'end_date',t.end_date,
    'closed_at',t.closed_at,'closed_by_member_id',t.closed_by_member_id,
    'report_final',false,'algorithm_version',1,
    'total_minor',t.ledger->>'total_minor',
    'expense_count',(select count(*)::text from expenses),
    'fixed_minor',(select coalesce(sum(amount_minor),0)::text from expenses where is_fixed),
    'baseline_transfers',(select count(*)::int from obligations),
    'reconciled',not exists (select 1 from expense_amounts where allocated<>amount_minor)
      and (select coalesce(sum(paid_minor::numeric),0) from people)=(t.ledger->>'total_minor')::numeric
      and (select coalesce(sum(share_minor::numeric),0) from people)=(t.ledger->>'total_minor')::numeric
      and (select coalesce(sum(net_minor::numeric),0) from people)=0
      and (select coalesce(sum(amount),0) from category_amounts)=(t.ledger->>'total_minor')::numeric
      and (select coalesce(sum(amount),0) from day_amounts)=(t.ledger->>'total_minor')::numeric
      and (select coalesce(sum(amount),0) from locations)=(t.ledger->>'total_minor')::numeric
      and (t.ledger->>'total_minor')::numeric<=9223372036854775807,
    'members',(select coalesce(jsonb_agg(to_jsonb(p) order by p.id),'[]') from people p),
    'categories',(select coalesce(jsonb_agg(jsonb_build_object('category',category,'amount_minor',amount::text) order by category),'[]') from category_amounts),
    'days',(select coalesce(jsonb_agg(jsonb_build_object('day',spend_date,'amount_minor',amount::text) order by spend_date),'[]') from day_amounts),
    'locations',(select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',location_id,'label',label,
      'archived',archived,'mode',mode,'amount_minor',amount::text) order by kind,location_id),'[]') from locations)
  ) from live t;
$$;

create function public.close_trip_finances(p_trip uuid,p_request uuid)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare admin public.trip_members;
declare target public.trips;
declare closed timestamptz;
declare report jsonb;
declare prior jsonb;
begin
  if not exists (select 1 from public.trip_members where trip_id=p_trip and user_id=actor and role='admin') then
    raise exception using errcode='42501', message='Only an active trip administrator can close finances.';
  end if;
  select * into target from public.trips where id=p_trip for update;
  select * into admin from public.trip_members where trip_id=p_trip and user_id=actor;
  closed := clock_timestamp();
  if admin.id is null or admin.role<>'admin' or not tripsplit_private.active_membership(admin,closed) then
    raise exception using errcode='42501', message='Only an active trip administrator can close finances.';
  end if;
  prior := tripsplit_private.claim_request(actor,'close_trip_finances',p_request,sha256(uuid_send(p_trip)));
  if prior is not null then return (prior->>'closed_at')::timestamptz; end if;
  if target.status<>'open' then
    raise exception using errcode='40001', message='Trip finances are already closed. Refresh to view the final report.';
  end if;

  update public.trips set status='closed',closed_at=closed,closed_by_member_id=admin.id,
    updated_at=closed,version=version+1 where id=p_trip;
  report := public.read_trip_financials(p_trip);
  if report->'reconciled' is distinct from 'true'::jsonb then
    raise exception using errcode='22023', message='This ledger does not reconcile. Review the expense allocations before closing.';
  end if;
  insert into public.trip_reports(trip_id,snapshot) values(p_trip,report || '{"report_final":true}'::jsonb);
  insert into tripsplit_private.activity_logs(trip_id,actor_member_id,action,details)
    values(p_trip,admin.id,'trip_closed',jsonb_build_object('total_minor',report->>'total_minor','closed_at',closed));
  update tripsplit_private.mutation_requests set trip_id=p_trip,result=jsonb_build_object('closed_at',closed)
    where actor_user_id=actor and operation='close_trip_finances' and request_id=p_request;
  return closed;
end;
$$;

revoke all on function public.read_trip_financials(uuid),public.close_trip_finances(uuid,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.read_trip_financials(uuid),public.close_trip_finances(uuid,uuid) to authenticated;

commit;
