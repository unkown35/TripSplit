begin;

alter table public.trip_members add column demo_name text
  check (demo_name in ('Aman', 'Riya', 'Karan', 'Neha'));

create index trips_demo_owner_idx on public.trips(created_by, created_at desc) where is_demo;

create function tripsplit_private.reject_demo_invitation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.trips where id = new.trip_id and is_demo) then
    raise exception using errcode = '22023', message = 'Invitations are available on your own trips. This demo stays private.';
  end if;
  return new;
end;
$$;
revoke all on function tripsplit_private.reject_demo_invitation() from public, anon, authenticated, service_role;
create trigger keep_evaluator_demos_private before insert on public.trip_invites
for each row execute function tripsplit_private.reject_demo_invitation();

create function public.open_evaluator_demo(p_request uuid, p_fresh boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare zone constant text := 'Asia/Kolkata';
declare first_day date := timezone(zone, statement_timestamp())::date - 5;
declare beginning timestamptz := (first_day + time '08:00') at time zone zone;
declare late_join timestamptz := (first_day + 3 + time '09:00') at time zone zone;
declare prior jsonb;
declare demo uuid;
declare member_ids uuid[];
declare stop_ids uuid[];
declare place_names text[] := array['Delhi','Jaipur','Ajmer','Pushkar','Udaipur'];
declare sample_names text[] := array['Aman','Riya','Karan','Neha'];
declare latitudes numeric[] := array[28.6139,26.9124,26.4499,26.4899,24.5854];
declare longitudes numeric[] := array[77.2090,75.7873,74.6399,74.5511,73.7125];
declare arrivals integer[] := array[0,1,2,2,4];
declare notes text[] := array['Meet near the station.','Hotel and group dinner.','Intermediate stop inserted on Day 3.','Meet at the lake after lunch.','Finish the trip at the lakeside.'];
declare modes text[] := array['train','car_cab','car_cab','bus'];
declare titles text[] := array['Hotel booking','Group dinner','Scooter rental'];
declare categories text[] := array['stay','food','transport'];
declare amounts text[] := array['900000','240000','120000'];
declare occurrences timestamptz[] := array[
  (first_day + time '10:00') at time zone zone,
  (first_day + 1 + time '19:00') at time zone zone,
  (first_day + 3 + time '11:00') at time zone zone
];
declare stops jsonb := '[]';
declare legs jsonb := '[]';
declare participants jsonb;
declare sample_user uuid;
declare sample_member uuid;
declare joined timestamptz;
begin
  if p_fresh is null or p_request is null or not exists (
    select 1 from auth.users where id = actor and (banned_until is null or banned_until < statement_timestamp())
  ) then
    raise exception using errcode = '42501', message = 'Sign in to open an evaluator demo.';
  end if;
  -- Share the creation lock with ordinary trips. Serialize new demos for the project-wide cap.
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 33243));
  if not p_fresh then
    select id into demo from public.trips where created_by = actor and is_demo order by created_at desc, id desc limit 1;
    if found then return demo; end if;
  end if;

  prior := tripsplit_private.claim_request(actor, 'open_evaluator_demo', p_request, sha256(convert_to(p_fresh::text,'UTF8')));
  if prior is not null then return (prior->>'trip_id')::uuid; end if;
  perform pg_advisory_xact_lock(hashtextextended('tripsplit:evaluator-demo-cap', 0));
  if (select count(*) from public.trips where created_by = actor and is_demo) >= 2 then
    raise exception using errcode = '54000', message = 'You can keep two demo trips. Open your existing copy from My trips.';
  end if;
  if (select count(*) from public.trips where is_demo) >= 500 then
    raise exception using errcode = '54000', message = 'The demo capacity is full. You can still create or join your own trip.';
  end if;

  demo := public.create_trip(gen_random_uuid(), jsonb_build_object(
    'name','Rajasthan Trip','origin','Delhi','destination','Udaipur','start_date',first_day,'end_date',first_day+5,
    'currency','INR','timezone',zone,'budget_minor','1500000','mode','train',
    'origin_coordinates',jsonb_build_object('latitude',latitudes[1],'longitude',longitudes[1]),
    'destination_coordinates',jsonb_build_object('latitude',latitudes[5],'longitude',longitudes[5])
  ));
  update public.trips set is_demo = true where id = demo;
  update public.trip_members set demo_name = 'Aman' where trip_id = demo and user_id = actor returning id into sample_member;
  member_ids := array[sample_member];
  perform public.update_trip_participation(demo,sample_member,1,beginning,null,'Example membership starts on Day 1.');
  for index in 2..4 loop
    sample_user := gen_random_uuid();
    joined := case when index = 4 then late_join else beginning end;
    -- Referential anchors for the existing membership schema. No identity, credential, or session is created.
    insert into auth.users(id,raw_app_meta_data,created_at,updated_at,banned_until)
      values (sample_user,'{"tripsplit_example":true}',statement_timestamp(),statement_timestamp(),'9999-12-31T00:00:00Z');
    insert into public.profiles(id,display_name) values (sample_user,sample_names[index]);
    insert into public.trip_members(trip_id,user_id,joined_at,effective_from,demo_name)
      values (demo,sample_user,joined,joined,sample_names[index]) returning id into sample_member;
    member_ids := array_append(member_ids,sample_member);
  end loop;

  select array_agg(id order by position) into stop_ids from public.route_stops where trip_id = demo;
  stop_ids := array[stop_ids[1],gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),stop_ids[2]];
  for index in 1..5 loop
    stops := stops || jsonb_build_array(jsonb_build_object('id',stop_ids[index],'is_new',index between 2 and 4,
      'place_name',place_names[index],'latitude',latitudes[index],'longitude',longitudes[index],
      'arrival_at',(first_day + arrivals[index] + (case when index = 4 then time '14:00' else time '09:00' end)) at time zone zone,
      'departure_at',(first_day + arrivals[index] + (case when index = 4 then time '16:00' else time '11:00' end)) at time zone zone,
      'notes',notes[index]));
    if index < 5 then
      legs := legs || jsonb_build_array(jsonb_build_object('from_stop_id',stop_ids[index],'to_stop_id',stop_ids[index+1],'mode',modes[index]));
    end if;
  end loop;
  perform public.save_trip_route(demo,1,gen_random_uuid(),jsonb_build_object('timezone',zone,'stops',stops,'legs',legs));

  for index in 1..3 loop
    select jsonb_agg(jsonb_build_object('member_id',id)) into participants
      from unnest(member_ids[1:case when index = 3 then 4 else 3 end]) ids(id);
    perform public.write_trip_expense(demo,gen_random_uuid(),null,null,jsonb_build_object(
      'currency','INR','timezone',zone,'title',titles[index],'category',categories[index],
      'stop_id',case when index <= 2 then stop_ids[2] else stop_ids[4] end,
      'financial',jsonb_build_object('amount_minor',amounts[index],'occurred_at',occurrences[index],
        'payer_member_id',member_ids[index],'split_type','equal','is_fixed',index = 1,'participants',participants)
    ));
  end loop;
  perform public.set_stop_attendance(demo,stop_ids[3],member_ids[1],0,'attending');
  perform public.set_stop_attendance(demo,stop_ids[3],member_ids[2],0,'attending');
  perform public.set_stop_attendance(demo,stop_ids[3],member_ids[3],0,'skipping');
  perform public.set_stop_attendance(demo,stop_ids[4],member_ids[4],0,'undecided');

  update tripsplit_private.mutation_requests set trip_id = demo, result = jsonb_build_object('trip_id',demo)
    where actor_user_id = actor and operation = 'open_evaluator_demo' and request_id = p_request;
  return demo;
end;
$$;

revoke all on function public.open_evaluator_demo(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.open_evaluator_demo(uuid,boolean) to authenticated;

create or replace function public.read_trip_financials(p_trip uuid)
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
    select m.id,coalesce(m.demo_name,p.display_name,'Traveller') name,m.role,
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

commit;
