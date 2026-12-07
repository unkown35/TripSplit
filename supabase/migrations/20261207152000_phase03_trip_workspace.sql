begin;

create table tripsplit_private.join_attempts (
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check (attempts between 1 and 12),
  primary key (actor_user_id, window_start)
);
alter table tripsplit_private.join_attempts enable row level security;
revoke all on tripsplit_private.join_attempts from public, anon, authenticated, service_role;

create function tripsplit_private.trip_actor()
returns uuid language plpgsql stable set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Sign in to continue.';
  end if;
  return actor;
end;
$$;

create function tripsplit_private.active_membership(member public.trip_members, at_time timestamptz)
returns boolean language sql stable set search_path = ''
as $$
  select member.status = 'active' and member.effective_from <= at_time
    and (member.effective_until is null or member.effective_until > at_time);
$$;

-- All trip mutations lock the same trip row before touching its children.
create function tripsplit_private.lock_trip_admin(target uuid)
returns public.trip_members language plpgsql set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare member public.trip_members;
declare trip_status public.trip_status;
begin
  if not exists (select 1 from public.trip_members where trip_id = target and user_id = actor and role = 'admin') then
    raise exception using errcode = '42501', message = 'An active trip administrator is required.';
  end if;
  select status into trip_status from public.trips where id = target for update;
  select * into member from public.trip_members where trip_id = target and user_id = actor;
  if member.id is null or member.role <> 'admin'
    or not tripsplit_private.active_membership(member, clock_timestamp()) then
    raise exception using errcode = '42501', message = 'An active trip administrator is required.';
  end if;
  if trip_status <> 'open' then
    raise exception using errcode = '42501', message = 'This trip is financially closed.';
  end if;
  return member;
end;
$$;

create function tripsplit_private.validate_trip_fields(details jsonb)
returns void language plpgsql set search_path = ''
as $$
declare begins date;
declare ends date;
declare budget text := details->>'budget_minor';
begin
  if jsonb_typeof(details) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Supply trip details.';
  end if;
  if coalesce(char_length(btrim(details->>'name')), 0) not between 1 and 120
    or (details->>'name') ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'Enter a trip name of up to 120 characters.';
  end if;
  if not coalesce((details->>'start_date') ~ '^\d{4}-\d{2}-\d{2}$', false)
    or not coalesce((details->>'end_date') ~ '^\d{4}-\d{2}-\d{2}$', false) then
    raise exception using errcode = '22023', message = 'Enter valid start and end dates.';
  end if;
  begins := (details->>'start_date')::date;
  ends := (details->>'end_date')::date;
  if ends < begins then
    raise exception using errcode = '22023', message = 'The end date must be on or after the start date.';
  end if;
  if not coalesce(tripsplit_private.valid_timezone(details->>'timezone'), false)
    or not coalesce((details->>'currency') = any(enum_range(null::public.trip_currency)::text[]), false) then
    raise exception using errcode = '22023', message = 'Select a supported currency and a valid timezone.';
  end if;
  if budget is not null and (budget !~ '^\d{1,16}$' or budget::numeric > 9007199254740991) then
    raise exception using errcode = '22023', message = 'Enter a valid budget.';
  end if;
end;
$$;

create function tripsplit_private.claim_request(actor uuid, action text, request uuid, fingerprint bytea)
returns jsonb language plpgsql set search_path = ''
as $$
declare saved tripsplit_private.mutation_requests;
begin
  if request is null then
    raise exception using errcode = '22023', message = 'A request ID is required.';
  end if;
  insert into tripsplit_private.mutation_requests (actor_user_id, operation, request_id, request_hash)
    values (actor, action, request, fingerprint) on conflict do nothing;
  select * into saved from tripsplit_private.mutation_requests
    where actor_user_id = actor and operation = action and request_id = request for update;
  if saved.request_hash <> fingerprint then
    raise exception using errcode = '22023', message = 'This request ID was used for different details.';
  end if;
  return saved.result;
end;
$$;

create function public.create_trip(p_request uuid, p_details jsonb)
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
  insert into public.route_stops (trip_id, position, place_name)
    values (trip, 0, btrim(p_details->>'origin')) returning id into origin;
  insert into public.route_stops (trip_id, position, place_name)
    values (trip, 1, btrim(p_details->>'destination')) returning id into destination;
  insert into public.route_legs (trip_id, from_stop_id, to_stop_id, mode) values (trip, origin, destination, mode);
  insert into tripsplit_private.activity_logs (trip_id, actor_member_id, action) values (trip, membership, 'trip_created');
  update tripsplit_private.mutation_requests set trip_id = trip, result = jsonb_build_object('trip_id', trip)
    where actor_user_id = actor and operation = 'create_trip' and request_id = p_request;
  return trip;
end;
$$;

create function public.update_trip(p_trip uuid, p_version integer, p_details jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare admin public.trip_members := tripsplit_private.lock_trip_admin(p_trip);
declare next_version integer;
begin
  perform tripsplit_private.validate_trip_fields(p_details);
  if exists (select 1 from public.route_stops s
    where s.trip_id = p_trip and s.archived_at is null and
      (timezone(p_details->>'timezone', s.arrival_at)::date not between (p_details->>'start_date')::date and (p_details->>'end_date')::date
      or timezone(p_details->>'timezone', s.departure_at)::date not between (p_details->>'start_date')::date and (p_details->>'end_date')::date))
  then
    raise exception using errcode = '22023', message = 'The dates must include the scheduled itinerary stops.';
  end if;
  update public.trips set name = btrim(p_details->>'name'), start_date = (p_details->>'start_date')::date,
    end_date = (p_details->>'end_date')::date, timezone = p_details->>'timezone',
    currency = (p_details->>'currency')::public.trip_currency, budget_minor = (p_details->>'budget_minor')::bigint,
    version = version + 1, updated_at = clock_timestamp()
    where id = p_trip and version = p_version returning version into next_version;
  if not found then raise exception using errcode = '40001', message = 'Trip settings changed. Refresh and try again.'; end if;
  insert into tripsplit_private.activity_logs (trip_id, actor_member_id, action, details)
    values (p_trip, admin.id, 'settings_changed', jsonb_build_object('version', next_version));
  return next_version;
end;
$$;

create function public.create_trip_invite(p_trip uuid, p_request uuid, p_hours integer, p_max_uses integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare admin public.trip_members := tripsplit_private.lock_trip_admin(p_trip);
declare prior jsonb;
declare token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
declare code text := substr(gen_random_uuid()::text, 1, 8) || substr(gen_random_uuid()::text, 1, 8);
declare invite uuid;
declare now_at timestamptz := clock_timestamp();
declare deadline timestamptz;
begin
  if p_hours is null or p_hours not between 1 and 168 or (p_max_uses is not null and p_max_uses not between 1 and 60) then
    raise exception using errcode = '22023', message = 'Invite validity must be 1–168 hours with up to 60 uses.';
  end if;
  prior := tripsplit_private.claim_request(admin.user_id, 'create_trip_invite', p_request,
    sha256(convert_to(jsonb_build_array(p_trip,p_hours,p_max_uses)::text,'UTF8')));
  if prior is not null then return prior; end if;
  if (select count(*) from public.trip_invites where trip_id = p_trip and created_at > now_at - interval '24 hours') >= 20 then
    raise exception using errcode = '54000', message = 'This trip has reached its daily invitation limit.';
  end if;
  deadline := now_at + make_interval(hours => p_hours);
  insert into public.trip_invites (trip_id, created_by_member_id, token_hash, code_hash, created_at, expires_at, max_uses)
    values (p_trip, admin.id, sha256(convert_to(token,'UTF8')), sha256(convert_to(code,'UTF8')), now_at, deadline, p_max_uses)
    returning id into invite;
  update tripsplit_private.mutation_requests set trip_id = p_trip, result = jsonb_build_object('id', invite)
    where actor_user_id = admin.user_id and operation = 'create_trip_invite' and request_id = p_request;
  return jsonb_build_object('id', invite, 'token', token, 'code', code, 'expires_at', deadline);
end;
$$;

create function public.list_trip_invites(p_trip uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform tripsplit_private.lock_trip_admin(p_trip);
  return coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at desc) from (
    select id, created_at, expires_at, revoked_at, use_count, max_uses
    from public.trip_invites where trip_id = p_trip order by created_at desc limit 60
  ) i), '[]'::jsonb);
end;
$$;

create function public.revoke_trip_invite(p_trip uuid, p_invite uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform tripsplit_private.lock_trip_admin(p_trip);
  update public.trip_invites set revoked_at = coalesce(revoked_at, clock_timestamp())
    where trip_id = p_trip and id = p_invite;
  return found;
end;
$$;

create function public.redeem_trip_invite(p_credential text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare now_at timestamptz;
declare slot timestamptz;
declare invite public.trip_invites;
declare target uuid;
declare state public.trip_status;
declare existing public.trip_members;
declare digest bytea;
declare credential text;
declare is_link boolean;
declare denied jsonb := '{"status":"invalid"}';
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 33243));
  slot := date_bin(interval '15 minutes', clock_timestamp(), '2000-01-01T00:00:00Z'::timestamptz);
  delete from tripsplit_private.join_attempts where actor_user_id = actor and window_start < slot;
  insert into tripsplit_private.join_attempts (actor_user_id,window_start,attempts) values (actor,slot,1)
    on conflict (actor_user_id,window_start) do update set attempts = tripsplit_private.join_attempts.attempts + 1
    where tripsplit_private.join_attempts.attempts < 12;
  if not found then return '{"status":"rate_limited"}'; end if;
  if p_credential is null or char_length(p_credential) > 90 then return denied; end if;
  credential := lower(btrim(p_credential));
  is_link := credential ~ '^[a-f0-9]{64}$';
  if not is_link then
    credential := replace(credential, '-', '');
    if credential !~ '^[a-f0-9]{16}$' then return denied; end if;
  end if;
  digest := sha256(convert_to(credential, 'UTF8'));
  select i.trip_id into target from public.trip_invites i
    where (is_link and i.token_hash = digest) or (not is_link and i.code_hash = digest);
  if target is null then return denied; end if;
  select status into state from public.trips where id = target for update;
  select * into invite from public.trip_invites i where i.trip_id = target
    and ((is_link and i.token_hash = digest) or (not is_link and i.code_hash = digest));
  now_at := clock_timestamp();
  if invite.id is null or invite.revoked_at is not null or invite.expires_at <= now_at or state is distinct from 'open' then
    return denied;
  end if;
  select * into existing from public.trip_members where trip_id = target and user_id = actor;
  if found then
    if tripsplit_private.active_membership(existing, now_at) then
      return jsonb_build_object('status', 'already_member', 'trip_id', target);
    end if;
    return '{"status":"inactive"}';
  end if;
  if invite.max_uses is not null and invite.use_count >= invite.max_uses then return denied; end if;
  if (select count(*) from public.trip_members where user_id = actor) >= 40
    or (select count(*) from public.trip_members where trip_id = target) >= 60 then
    return '{"status":"full"}';
  end if;
  insert into public.trip_members (trip_id,user_id,joined_at,effective_from)
    values (target,actor,now_at,now_at) returning * into existing;
  update public.trip_invites set use_count = use_count + 1 where id = invite.id;
  insert into tripsplit_private.activity_logs (trip_id,actor_member_id,action) values (target,existing.id,'member_joined');
  return jsonb_build_object('status','joined','trip_id',target);
end;
$$;

create function public.update_trip_participation(p_trip uuid, p_member uuid, p_version integer,
  p_start timestamptz, p_end timestamptz, p_reason text)
returns integer language plpgsql security definer set search_path = ''
as $$
declare admin public.trip_members := tripsplit_private.lock_trip_admin(p_trip);
declare member public.trip_members;
declare at_time timestamptz := clock_timestamp();
declare next_version integer;
declare new_status public.membership_status;
begin
  select * into member from public.trip_members where trip_id = p_trip and id = p_member for update;
  if not found then raise exception using errcode = '42501', message = 'Trip member unavailable.'; end if;
  if member.version is distinct from p_version then
    raise exception using errcode = '40001', message = 'Membership changed. Refresh and try again.';
  end if;
  if p_start is null or not isfinite(p_start) or
    (p_end is not null and (not isfinite(p_end) or p_end < p_start)) then
    raise exception using errcode = '22023', message = 'Enter a valid participation window.';
  end if;
  if coalesce(char_length(btrim(p_reason)),0) not between 1 and 500 then
    raise exception using errcode = '22023', message = 'Explain this change in 1–500 characters.';
  end if;
  if (member.status <> 'active' or member.effective_until <= at_time) and (p_end is null or p_end > at_time) then
    raise exception using errcode = '22023', message = 'Rejoining needs a separate authorized workflow.';
  end if;
  new_status := case when p_end <= at_time then 'left'::public.membership_status else member.status end;
  if member.role = 'admin' and (new_status <> 'active' or p_start > at_time or p_end is not null)
    and not exists (select 1 from public.trip_members m where m.trip_id = p_trip and m.id <> p_member
      and m.role = 'admin' and m.effective_until is null and tripsplit_private.active_membership(m,at_time))
  then
    raise exception using errcode = '22023', message = 'Keep at least one active administrator without a scheduled departure.';
  end if;
  update public.trip_members set status = new_status, effective_from = p_start, effective_until = p_end,
    effective_adjusted_by_member_id = admin.id, effective_adjustment_reason = btrim(p_reason),
    version = version + 1, updated_at = at_time
    where id = p_member returning version into next_version;
  insert into tripsplit_private.activity_logs (trip_id,actor_member_id,action,details)
    values (p_trip,admin.id,'participation_changed', jsonb_build_object('member_id',p_member,
      'previous_start',member.effective_from,'previous_end',member.effective_until,
      'start',p_start,'end',p_end,'reason',btrim(p_reason)));
  return next_version;
end;
$$;

revoke all on function tripsplit_private.trip_actor(), tripsplit_private.active_membership(public.trip_members,timestamptz),
  tripsplit_private.lock_trip_admin(uuid), tripsplit_private.validate_trip_fields(jsonb),
  tripsplit_private.claim_request(uuid,text,uuid,bytea) from public, anon, authenticated, service_role;
revoke all on function public.create_trip(uuid,jsonb), public.update_trip(uuid,integer,jsonb),
  public.create_trip_invite(uuid,uuid,integer,integer), public.list_trip_invites(uuid),
  public.revoke_trip_invite(uuid,uuid), public.redeem_trip_invite(text),
  public.update_trip_participation(uuid,uuid,integer,timestamptz,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function public.create_trip(uuid,jsonb), public.update_trip(uuid,integer,jsonb),
  public.create_trip_invite(uuid,uuid,integer,integer), public.list_trip_invites(uuid),
  public.revoke_trip_invite(uuid,uuid), public.redeem_trip_invite(text),
  public.update_trip_participation(uuid,uuid,integer,timestamptz,timestamptz,text) to authenticated;

commit;
