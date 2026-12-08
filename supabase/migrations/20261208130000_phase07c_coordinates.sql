begin;

create or replace function public.create_trip(p_request uuid, p_details jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare prior jsonb;
declare trip uuid;
declare membership uuid;
declare origin uuid;
declare destination uuid;
declare mode public.transport_mode;
declare started timestamptz;
declare location jsonb;
begin
  perform tripsplit_private.validate_trip_fields(p_details);
  if coalesce(char_length(btrim(p_details->>'origin')), 0) not between 1 and 180
    or coalesce(char_length(btrim(p_details->>'destination')), 0) not between 1 and 180
    or (p_details->>'origin') ~ '[[:cntrl:]]' or (p_details->>'destination') ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'Enter an origin and destination of up to 180 characters.';
  end if;
  mode := (p_details->>'mode')::public.transport_mode;
  if mode is null then
    raise exception using errcode = '22023', message = 'Select a travel mode.';
  end if;
  foreach location in array array[p_details->'origin_coordinates', p_details->'destination_coordinates'] loop
    if location is not null and location <> 'null'::jsonb then
      if jsonb_typeof(location->'latitude') is distinct from 'number'
        or jsonb_typeof(location->'longitude') is distinct from 'number' then
        raise exception using errcode = '22023', message = 'Choose both coordinates for a mapped place.';
      end if;
      if abs((location->>'latitude')::numeric) > 90 or abs((location->>'longitude')::numeric) > 180 then
        raise exception using errcode = '22023', message = 'Choose a place with valid latitude and longitude.';
      end if;
    end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 33243));
  prior := tripsplit_private.claim_request(actor, 'create_trip', p_request, sha256(convert_to(p_details::text, 'UTF8')));
  if prior is not null then return (prior->>'trip_id')::uuid; end if;
  if (select count(*) from public.trips where created_by = actor) >=
    (case when exists (select 1 from auth.users where id = actor and is_anonymous) then 5 else 25 end)
  then
    raise exception using errcode = '54000', message = 'This account has reached its trip creation limit.';
  end if;

  started := clock_timestamp();
  insert into public.trips (name, created_by, start_date, end_date, currency, timezone, budget_minor)
    values (btrim(p_details->>'name'), actor, (p_details->>'start_date')::date, (p_details->>'end_date')::date,
      (p_details->>'currency')::public.trip_currency, p_details->>'timezone', (p_details->>'budget_minor')::bigint)
    returning id into trip;
  insert into public.trip_members (trip_id, user_id, role, joined_at, effective_from)
    values (trip, actor, 'admin', started, started) returning id into membership;
  insert into public.route_stops (trip_id, position, place_name, latitude, longitude)
    values (trip, 0, btrim(p_details->>'origin'), (p_details->'origin_coordinates'->>'latitude')::double precision, (p_details->'origin_coordinates'->>'longitude')::double precision) returning id into origin;
  insert into public.route_stops (trip_id, position, place_name, latitude, longitude)
    values (trip, 1, btrim(p_details->>'destination'), (p_details->'destination_coordinates'->>'latitude')::double precision, (p_details->'destination_coordinates'->>'longitude')::double precision) returning id into destination;
  insert into public.route_legs (trip_id, from_stop_id, to_stop_id, mode) values (trip, origin, destination, mode);
  insert into tripsplit_private.activity_logs (trip_id, actor_member_id, action) values (trip, membership, 'trip_created');
  update tripsplit_private.mutation_requests set trip_id = trip, result = jsonb_build_object('trip_id', trip)
    where actor_user_id = actor and operation = 'create_trip' and request_id = p_request;
  return trip;
end;
$$;

commit;
