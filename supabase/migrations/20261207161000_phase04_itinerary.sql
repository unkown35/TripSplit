begin;

-- One RLS-filtered statement gives the route and its revision the same snapshot.
create function public.read_trip_route(p_trip uuid)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'trip', to_jsonb(t),
    'stops', coalesce((select jsonb_agg(to_jsonb(s) order by s.position)
      from public.route_stops s where s.trip_id=t.id and s.archived_at is null), '[]'::jsonb),
    'legs', coalesce((select jsonb_agg(to_jsonb(l) order by s.position)
      from public.route_legs l join public.route_stops s on s.trip_id=l.trip_id and s.id=l.from_stop_id
      where l.trip_id=t.id and l.archived_at is null), '[]'::jsonb)
  )
  from public.trips t where t.id=p_trip;
$$;

create function public.save_trip_route(p_trip uuid, p_version integer, p_request uuid, p_plan jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare trip public.trips;
declare member public.trip_members;
declare old_stop public.route_stops;
declare stop record;
declare leg record;
declare item jsonb;
declare ids uuid[];
declare index_in_route integer := 0;
declare last_time timestamptz;
declare first_time timestamptz;
declare minutes numeric;
declare prior jsonb;
declare revision integer;
declare changed_at timestamptz;
begin
  if not exists (select 1 from public.trip_members where trip_id=p_trip and user_id=actor) then
    raise exception using errcode='42501', message='An active trip membership is required to edit the itinerary.';
  end if;
  select * into trip from public.trips where id=p_trip for update;
  select * into member from public.trip_members where trip_id=p_trip and user_id=actor;
  changed_at := clock_timestamp();
  if member.id is null or not tripsplit_private.active_membership(member,changed_at) then
    raise exception using errcode='42501', message='An active trip membership is required to edit the itinerary.';
  end if;
  if trip.status <> 'open' then
    raise exception using errcode='42501', message='This trip is financially closed.';
  end if;
  if jsonb_typeof(p_plan->'stops') is distinct from 'array'
    or jsonb_typeof(p_plan->'legs') is distinct from 'array' then
    raise exception using errcode='22023', message='Provide an ordered route with stops and connections.';
  end if;
  prior := tripsplit_private.claim_request(actor,'save_trip_route',p_request,
    sha256(convert_to(jsonb_build_array(p_trip,p_version,p_plan)::text,'UTF8')));
  if prior is not null then return (prior->>'version')::integer; end if;
  if trip.route_version is distinct from p_version or trip.timezone is distinct from p_plan->>'timezone' then
    raise exception using errcode='40001', message='The route or trip timezone changed. Reload the itinerary before saving.';
  end if;

  select array_agg((value->>'id')::uuid order by ordinality) into ids
    from jsonb_array_elements(p_plan->'stops') with ordinality;
  if coalesce(cardinality(ids),0) < 2 then
    raise exception using errcode='22023', message='Keep at least an origin and a destination.';
  end if;
  if (select count(distinct id) from unnest(ids) as x(id)) <> cardinality(ids) then
    raise exception using errcode='22023', message='Each stop must appear once in the route.';
  end if;
  if jsonb_array_length(p_plan->'legs') <> cardinality(ids)-1 then
    raise exception using errcode='22023', message='Each consecutive pair needs exactly one travel mode.';
  end if;
  for leg in
    select (value->>'from_stop_id')::uuid as from_id, (value->>'to_stop_id')::uuid as to_id,
      value->>'mode' as mode, ordinality as pos
      from jsonb_array_elements(p_plan->'legs') with ordinality
  loop
    if leg.from_id is distinct from ids[leg.pos] or leg.to_id is distinct from ids[leg.pos+1]
      or not coalesce(leg.mode=any(enum_range(null::public.transport_mode)::text[]),false) then
      raise exception using errcode='22023', message='Choose one travel mode per connection in route order.';
    end if;
  end loop;

  set constraints public.stops_live_position deferred;
  update public.route_stops set position=null, archived_at=changed_at, updated_at=changed_at
    where trip_id=p_trip and archived_at is null and id<>all(ids);

  for item in select value from jsonb_array_elements(p_plan->'stops') loop
    select * into stop from jsonb_to_record(item) as s(id uuid, is_new boolean, place_name text,
      arrival_at timestamptz, departure_at timestamptz, stay_minutes integer, notes text,
      latitude double precision, longitude double precision);
    if coalesce(char_length(btrim(stop.place_name)),0) not between 1 and 180
      or stop.place_name ~ '[[:cntrl:]]' or char_length(stop.notes)>2000 then
      raise exception using errcode='22023', message='Enter a place name and keep stop notes within 2,000 characters.';
    end if;
    if (stop.latitude is null) <> (stop.longitude is null)
      or stop.latitude not between -90 and 90 or stop.longitude not between -180 and 180 then
      raise exception using errcode='22023', message='Enter both coordinates within the latitude and longitude ranges.';
    end if;
    if (stop.arrival_at is not null and (not isfinite(stop.arrival_at)
      or timezone(trip.timezone,stop.arrival_at)::date not between trip.start_date and trip.end_date))
      or (stop.departure_at is not null and (not isfinite(stop.departure_at)
      or timezone(trip.timezone,stop.departure_at)::date not between trip.start_date and trip.end_date)) then
      raise exception using errcode='22023', message='Scheduled stop times must be within the trip dates.';
    end if;
    if stop.departure_at < stop.arrival_at then
      raise exception using errcode='22023', message='Departure cannot be before arrival.';
    end if;
    first_time := coalesce(stop.arrival_at,stop.departure_at);
    if first_time < last_time then
      raise exception using errcode='22023', message='Scheduled times must follow the order of the stops.';
    end if;
    last_time := coalesce(stop.departure_at,stop.arrival_at,last_time);
    if stop.arrival_at is not null and stop.departure_at is not null then
      minutes := floor(extract(epoch from stop.departure_at-stop.arrival_at)/60);
      if minutes>2147483647 or (stop.stay_minutes is not null and stop.stay_minutes<>minutes) then
        raise exception using errcode='22023', message='With arrival and departure set, stay duration follows those times.';
      end if;
      stop.stay_minutes := minutes;
    elsif stop.stay_minutes < 0 then
      raise exception using errcode='22023', message='Stay duration must be zero or more minutes.';
    end if;

    if stop.is_new is true then
      insert into public.route_stops(id,trip_id,position,place_name,arrival_at,departure_at,stay_minutes,notes,latitude,longitude)
      values(stop.id,p_trip,index_in_route,btrim(stop.place_name),stop.arrival_at,stop.departure_at,
        stop.stay_minutes,nullif(btrim(stop.notes),''),stop.latitude,stop.longitude)
      on conflict (id) do nothing;
      if not found then raise exception using errcode='22023', message='A stop is unavailable. Reload and try again.'; end if;
    else
      select * into old_stop from public.route_stops where id=stop.id and trip_id=p_trip and archived_at is null;
      if not found then raise exception using errcode='22023', message='A stop is unavailable. Reload and try again.'; end if;
      if (old_stop.place_name,old_stop.latitude,old_stop.longitude)
        is distinct from (btrim(stop.place_name),stop.latitude,stop.longitude)
        and exists (select 1 from public.expenses e left join public.route_legs l on l.trip_id=e.trip_id and l.id=e.leg_id
          where e.trip_id=p_trip and (e.stop_id=stop.id or l.from_stop_id=stop.id or l.to_stop_id=stop.id)) then
        raise exception using errcode='22023', message='This stop is referenced by an expense. Add a new stop to change its location.';
      end if;
      update public.route_stops set position=index_in_route,place_name=btrim(stop.place_name),
        arrival_at=stop.arrival_at,departure_at=stop.departure_at,stay_minutes=stop.stay_minutes,
        notes=nullif(btrim(stop.notes),''),latitude=stop.latitude,longitude=stop.longitude,updated_at=changed_at
        where trip_id=p_trip and id=stop.id
          and (position,place_name,arrival_at,departure_at,stay_minutes,notes,latitude,longitude)
          is distinct from (index_in_route,btrim(stop.place_name),stop.arrival_at,stop.departure_at,
            stop.stay_minutes,nullif(btrim(stop.notes),''),stop.latitude,stop.longitude);
    end if;
    index_in_route := index_in_route+1;
  end loop;
  set constraints public.stops_live_position immediate;

  -- Obsolete links and referenced mode changes retain their original rows.
  update public.route_legs l set archived_at=changed_at,updated_at=changed_at
    where l.trip_id=p_trip and l.archived_at is null and not exists (
      select 1 from jsonb_to_recordset(p_plan->'legs') d(from_stop_id uuid,to_stop_id uuid,mode public.transport_mode)
      where d.from_stop_id=l.from_stop_id and d.to_stop_id=l.to_stop_id
        and (d.mode=l.mode or not exists (select 1 from public.expenses e where e.trip_id=p_trip and e.leg_id=l.id)));
  update public.route_legs l set mode=d.mode,distance_meters=null,duration_minutes=null,estimate_source=null,updated_at=changed_at
    from jsonb_to_recordset(p_plan->'legs') d(from_stop_id uuid,to_stop_id uuid,mode public.transport_mode)
    where l.trip_id=p_trip and l.archived_at is null and l.from_stop_id=d.from_stop_id
      and l.to_stop_id=d.to_stop_id and l.mode<>d.mode;
  insert into public.route_legs(trip_id,from_stop_id,to_stop_id,mode)
    select p_trip,d.from_stop_id,d.to_stop_id,d.mode
    from jsonb_to_recordset(p_plan->'legs') d(from_stop_id uuid,to_stop_id uuid,mode public.transport_mode)
    where not exists (select 1 from public.route_legs l where l.trip_id=p_trip and l.archived_at is null
      and l.from_stop_id=d.from_stop_id and l.to_stop_id=d.to_stop_id);

  update public.trips set route_version=route_version+1 where id=p_trip returning route_version into revision;
  insert into tripsplit_private.activity_logs(trip_id,actor_member_id,action,details)
    values(p_trip,member.id,'route_saved',jsonb_build_object('version',revision,'stop_count',cardinality(ids)));
  update tripsplit_private.mutation_requests set trip_id=p_trip,result=jsonb_build_object('version',revision)
    where actor_user_id=actor and operation='save_trip_route' and request_id=p_request;
  return revision;
end;
$$;

revoke all on function public.read_trip_route(uuid),public.save_trip_route(uuid,integer,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.read_trip_route(uuid),public.save_trip_route(uuid,integer,uuid,jsonb) to authenticated;

commit;
