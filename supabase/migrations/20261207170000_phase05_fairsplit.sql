begin;

alter table public.expenses
  add column notes text check (char_length(notes)<=2000),
  add column voided_at timestamptz,
  add column voided_by_member_id uuid,
  add constraint expenses_void_actor check ((voided_at is null)=(voided_by_member_id is null)),
  add constraint expenses_void_actor_same_trip foreign key (trip_id,voided_by_member_id)
    references public.trip_members(trip_id,id) on delete restrict;

create function tripsplit_private.expense_minor(value jsonb)
returns bigint language plpgsql immutable set search_path = ''
as $$
declare digits text := value #>> '{}';
begin
  if jsonb_typeof(value) is distinct from 'string' or digits !~ '^(0|[1-9][0-9]{0,15})$'
    or digits::numeric>9007199254740991 then
    raise exception using errcode='22023', message='Enter a supported amount in whole minor currency units.';
  end if;
  return digits::bigint;
end;
$$;

create function tripsplit_private.expense_eligible(member public.trip_members, occurrence timestamptz)
returns boolean language sql immutable set search_path = ''
as $$
  select member.id is not null and member.effective_from<=occurrence
    and (member.effective_until is null or occurrence<member.effective_until);
$$;

create function tripsplit_private.expense_allocations(
  actor public.trip_members, occurrence timestamptz, total bigint, split public.expense_split,
  fixed boolean, participants jsonb)
returns jsonb language plpgsql set search_path = ''
as $$
declare shares jsonb := '[]';
declare allocated numeric := 0;
declare count_people integer;
declare person record;
declare amount bigint;
declare reason text;
begin
  if jsonb_typeof(participants) is distinct from 'array' then
    raise exception using errcode='22023', message='Select at least one participant.';
  end if;
  count_people := jsonb_array_length(participants);
  if count_people=0 then
    raise exception using errcode='22023', message='Select at least one participant.';
  end if;
  if (select count(distinct (item->>'member_id')::uuid) from jsonb_array_elements(participants) item)<>count_people then
    raise exception using errcode='22023', message='Select each participant only once.';
  end if;
  for person in
    select member.id, tripsplit_private.expense_eligible(member,occurrence) eligible,
      item->'amount_minor' exact_amount, nullif(btrim(item->>'override_reason'),'') override_reason,
      row_number() over(order by member.id) position
    from jsonb_array_elements(participants) item left join public.trip_members member
      on member.trip_id=actor.trip_id and member.id=(item->>'member_id')::uuid
  loop
    if person.id is null then
      raise exception using errcode='22023', message='Every selected participant must belong to this trip.';
    end if;
    reason := person.override_reason;
    if reason is not null and actor.role<>'admin' then
      raise exception using errcode='42501', message='Only an administrator can override participation.';
    end if;
    if not person.eligible and coalesce(char_length(reason),0) not between 1 and 500 then
      raise exception using errcode='22023', message='A selected participant is outside their effective dates. Refresh the roster or ask an administrator for a recorded override.';
    end if;
    if person.eligible and reason is not null then
      raise exception using errcode='22023', message='A selected participant is now eligible. Remove the override and review the selection.';
    end if;
    amount := case when split='equal'
      then total/count_people + case when person.position<=total%count_people then 1 else 0 end
      else tripsplit_private.expense_minor(person.exact_amount) end;
    allocated := allocated+amount;
    shares := shares || jsonb_build_array(jsonb_build_object('member_id',person.id,
      'amount_minor',amount::text,'is_committed',fixed,'override_reason',reason,
      'override_by_member_id',case when reason is not null then actor.id end));
  end loop;
  if allocated<>total then
    raise exception using errcode='22023', message='The allocated shares must exactly match the expense amount.';
  end if;
  return shares;
end;
$$;

-- A null change voids an existing expense. Omitting financial preserves the saved allocations.
create function public.write_trip_expense(p_trip uuid, p_request uuid, p_expense uuid, p_version integer, p_change jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare member public.trip_members;
declare payer public.trip_members;
declare trip public.trips;
declare saved public.expenses;
declare details record;
declare financial record;
declare amount bigint;
declare allocations jsonb;
declare previous jsonb;
declare response jsonb;
declare prior jsonb;
declare action text;
declare changed_at timestamptz;
begin
  if not exists (select 1 from public.trip_members where trip_id=p_trip and user_id=actor) then
    raise exception using errcode='42501', message='An active trip membership is required to manage expenses.';
  end if;
  select * into trip from public.trips where id=p_trip for update;
  select * into member from public.trip_members where trip_id=p_trip and user_id=actor;
  changed_at := clock_timestamp();
  if member.id is null or not tripsplit_private.active_membership(member,changed_at) then
    raise exception using errcode='42501', message='An active trip membership is required to manage expenses.';
  end if;
  if trip.status<>'open' then
    raise exception using errcode='42501', message='This trip is financially closed.';
  end if;
  if p_expense is not null then
    select * into saved from public.expenses where trip_id=p_trip and id=p_expense;
    if saved.id is null or (member.role<>'admin' and saved.created_by_member_id<>member.id) then
      raise exception using errcode='42501', message='You can only manage expenses you recorded.';
    end if;
  end if;
  prior := tripsplit_private.claim_request(actor,'write_trip_expense',p_request,
    sha256(convert_to(jsonb_build_array(p_trip,p_expense,p_version,p_change)::text,'UTF8')));
  if prior is not null then return prior; end if;
  if p_expense is not null and (saved.voided_at is not null or saved.version is distinct from p_version) then
    raise exception using errcode='40001', message='This expense changed. Reload the ledger and review the latest version.';
  end if;
  if p_expense is null and (p_version is not null or p_change is null) then
    raise exception using errcode='22023', message='Provide the details of the new expense.';
  end if;

  if p_change is null then
    update public.expenses set voided_at=changed_at,voided_by_member_id=member.id,updated_at=changed_at,version=version+1
      where id=saved.id returning * into saved;
    action := 'expense_voided';
  else
    if trip.currency::text is distinct from p_change->>'currency' or trip.timezone is distinct from p_change->>'timezone' then
      raise exception using errcode='40001', message='Trip currency or timezone changed. Reload before saving the expense.';
    end if;
    select * into details from jsonb_to_record(p_change) d(
      title text, category public.expense_category, notes text, stop_id uuid, leg_id uuid);
    if coalesce(char_length(btrim(details.title)),0) not between 1 and 180
      or details.title ~ '[[:cntrl:]]' or char_length(details.notes)>2000 or details.category is null then
      raise exception using errcode='22023', message='Enter a title, choose a category, and keep notes within 2,000 characters.';
    end if;
    if num_nonnulls(details.stop_id,details.leg_id)>1
      or (details.stop_id is not null and details.stop_id is distinct from saved.stop_id and not exists (
        select 1 from public.route_stops where trip_id=p_trip and id=details.stop_id and archived_at is null))
      or (details.leg_id is not null and details.leg_id is distinct from saved.leg_id and not exists (
        select 1 from public.route_legs where trip_id=p_trip and id=details.leg_id and archived_at is null)) then
      raise exception using errcode='22023', message='Choose an active stop or leg from this trip, or keep the saved location.';
    end if;

    if p_change ? 'financial' then
      select * into financial from jsonb_to_record(p_change->'financial') f(
        amount_minor jsonb, occurred_at timestamptz, payer_member_id uuid, split_type public.expense_split,
        is_fixed boolean, participants jsonb);
      amount := tripsplit_private.expense_minor(financial.amount_minor);
      if amount<1 then
        raise exception using errcode='22023', message='The expense amount must be greater than zero.';
      end if;
      if financial.occurred_at is null or not isfinite(financial.occurred_at)
        or financial.split_type is null or financial.is_fixed is null then
        raise exception using errcode='22023', message='Enter a valid occurrence date and choose how to split this expense.';
      end if;
      select * into payer from public.trip_members where trip_id=p_trip and id=financial.payer_member_id;
      if not tripsplit_private.expense_eligible(payer,financial.occurred_at) then
        raise exception using errcode='22023', message='The payer must have participated in this trip on the expense date.';
      end if;
      allocations := tripsplit_private.expense_allocations(member,financial.occurred_at,amount,
        financial.split_type,financial.is_fixed,financial.participants);
      if amount + (select coalesce(sum(e.amount_minor),0) from public.expenses e
        where e.trip_id=p_trip and e.voided_at is null and e.id is distinct from p_expense)>9223372036854775807 then
        raise exception using errcode='22023', message='Trip expenditure would exceed the supported ledger limit.';
      end if;
    elsif saved.id is null then
      raise exception using errcode='22023', message='Enter an amount, payer, and at least one participant.';
    end if;

    if saved.id is null then
      insert into public.expenses(trip_id,title,notes,category,stop_id,leg_id,amount_minor,occurred_at,
        payer_member_id,created_by_member_id,split_type,is_fixed)
      values(p_trip,btrim(details.title),nullif(btrim(details.notes),''),details.category,details.stop_id,details.leg_id,
        amount,financial.occurred_at,financial.payer_member_id,member.id,financial.split_type,financial.is_fixed)
      returning * into saved;
      action := 'expense_created';
    else
      action := 'expense_updated';
      if allocations is not null then
        select to_jsonb(saved) || jsonb_build_object('allocations',coalesce(jsonb_agg(to_jsonb(s) order by s.member_id),'[]'))
          into previous from public.expense_shares s where s.expense_id=saved.id;
        update public.expenses set amount_minor=amount,occurred_at=financial.occurred_at,payer_member_id=financial.payer_member_id,
          split_type=financial.split_type,is_fixed=financial.is_fixed where id=saved.id;
        delete from public.expense_shares where expense_id=saved.id;
      end if;
      update public.expenses set title=btrim(details.title),notes=nullif(btrim(details.notes),''),
        category=details.category,stop_id=details.stop_id,leg_id=details.leg_id,version=version+1,updated_at=changed_at
        where id=saved.id returning * into saved;
    end if;
    if allocations is not null then
      insert into public.expense_shares(trip_id,expense_id,member_id,amount_minor,is_committed,override_by_member_id,override_reason)
        select p_trip,saved.id,s.member_id,s.amount_minor,s.is_committed,s.override_by_member_id,s.override_reason
        from jsonb_to_recordset(allocations) s(member_id uuid,amount_minor bigint,is_committed boolean,
          override_by_member_id uuid,override_reason text);
    end if;
  end if;

  insert into tripsplit_private.activity_logs(trip_id,actor_member_id,action,details)
    values(p_trip,member.id,action,jsonb_build_object('expense_id',saved.id,'version',saved.version,
      'title',saved.title,'amount_minor',saved.amount_minor::text,'previous_financial',previous));
  response := jsonb_build_object('id',saved.id,'version',saved.version);
  update tripsplit_private.mutation_requests set trip_id=p_trip,result=response
    where actor_user_id=actor and operation='write_trip_expense' and request_id=p_request;
  return response;
exception when invalid_text_representation or numeric_value_out_of_range or invalid_datetime_format or datetime_field_overflow then
  raise exception using errcode='22023', message='Check the expense date, category, selected people and amounts.';
end;
$$;

-- One RLS-filtered snapshot. Aggregate amounts are decimal strings, independent of the expense page size.
create function public.read_trip_ledger(p_trip uuid, p_filter jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with expenses as (
    select e.* from public.expenses e where e.trip_id=p_trip and e.voided_at is null
  ), paid as (
    select payer_member_id, sum(amount_minor) amount from expenses group by payer_member_id
  ), consumed as (
    select s.member_id, sum(s.amount_minor) amount from expenses e
      join public.expense_shares s on s.trip_id=e.trip_id and s.expense_id=e.id group by s.member_id
  ), balances as (
    select m.id member_id,coalesce(p.amount,0) paid,coalesce(c.amount,0) share
    from public.trip_members m left join paid p on p.payer_member_id=m.id left join consumed c on c.member_id=m.id
    where m.trip_id=p_trip
  ), page as (
    select e.*,case when e.stop_id is not null then stop.place_name
      when e.leg_id is not null then first_stop.place_name || ' → ' || last_stop.place_name end location_name,
      (stop.archived_at is not null or leg.archived_at is not null) location_archived,
      leg.mode location_mode
    from expenses e
    left join public.route_stops stop on stop.trip_id=e.trip_id and stop.id=e.stop_id
    left join public.route_legs leg on leg.trip_id=e.trip_id and leg.id=e.leg_id
    left join public.route_stops first_stop on first_stop.trip_id=e.trip_id and first_stop.id=leg.from_stop_id
    left join public.route_stops last_stop on last_stop.trip_id=e.trip_id and last_stop.id=leg.to_stop_id
    where p_filter is not null and (p_filter->>'category' is null or e.category::text=p_filter->>'category')
      and (p_filter->>'stop' is null or p_filter->>'stop' in (e.stop_id::text,leg.from_stop_id::text,leg.to_stop_id::text))
      and (p_filter->>'search' is null or strpos(lower(e.title || ' ' || coalesce(e.notes,'')),lower(p_filter->>'search'))>0)
    order by e.occurred_at desc,e.id
    limit case when p_filter->>'recent'='true' then 5 else 26 end
    offset greatest(coalesce((p_filter->>'offset')::integer,0),0)
  )
  select jsonb_build_object('currency',t.currency,'total_minor',(select coalesce(sum(amount_minor),0)::text from expenses),
    'balances',(select coalesce(jsonb_agg(jsonb_build_object('member_id',member_id,'paid_minor',paid::text,
      'share_minor',share::text,'net_minor',(paid-share)::text) order by member_id),'[]') from balances),
    'expenses',(select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('amount_minor',e.amount_minor::text,
      'shares',(select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object('amount_minor',s.amount_minor::text) order by s.member_id),'[]')
        from public.expense_shares s where s.trip_id=e.trip_id and s.expense_id=e.id))
      order by e.occurred_at desc,e.id),'[]') from page e))
  from public.trips t where t.id=p_trip;
$$;

revoke all on function tripsplit_private.expense_minor(jsonb),tripsplit_private.expense_eligible(public.trip_members,timestamptz),
  tripsplit_private.expense_allocations(public.trip_members,timestamptz,bigint,public.expense_split,boolean,jsonb),
  public.write_trip_expense(uuid,uuid,uuid,integer,jsonb),public.read_trip_ledger(uuid,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.write_trip_expense(uuid,uuid,uuid,integer,jsonb),public.read_trip_ledger(uuid,jsonb) to authenticated;

commit;
