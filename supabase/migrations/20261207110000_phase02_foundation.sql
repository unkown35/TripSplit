begin;

create schema tripsplit_private;
revoke all on schema tripsplit_private from public, anon, authenticated, service_role;

create type public.trip_currency as enum (
  'AED', 'AUD', 'CAD', 'CHF', 'CNY', 'EUR', 'GBP', 'HKD', 'IDR',
  'INR', 'JPY', 'KRW', 'KWD', 'NZD', 'SGD', 'THB', 'USD', 'VND'
);
create type public.trip_status as enum ('open', 'closed');
create type public.trip_role as enum ('admin', 'member');
create type public.membership_status as enum ('active', 'inactive', 'left');
create type public.transport_mode as enum ('car_cab', 'bus', 'train', 'flight', 'bike_two_wheeler', 'walking');
create type public.expense_category as enum ('stay', 'food', 'transport', 'activities', 'shopping', 'other');
create type public.expense_split as enum ('equal', 'exact');

create function tripsplit_private.valid_timezone(value text)
returns boolean
language sql stable
set search_path = ''
as $$
  select (value = 'UTC' or pg_catalog.strpos(value, '/') > 0)
    and exists (select 1 from pg_catalog.pg_timezone_names as tz where tz.name = value);
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (
    pg_catalog.char_length(pg_catalog.btrim(display_name)) between 1 and 80
    and display_name !~ '[[:cntrl:]]'
  ),
  avatar_url text check (
    pg_catalog.char_length(avatar_url) <= 2048 and avatar_url ~ '^https://[^[:space:][:cntrl:]]+$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The first and last live route stops are the itinerary endpoints.
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 120),
  created_by uuid not null references auth.users (id) on delete restrict,
  start_date date not null check (pg_catalog.isfinite(start_date)),
  end_date date not null check (pg_catalog.isfinite(end_date) and end_date >= start_date),
  currency public.trip_currency not null,
  timezone text not null check (tripsplit_private.valid_timezone(timezone)),
  budget_minor bigint check (budget_minor between 0 and 9007199254740991),
  status public.trip_status not null default 'open',
  closed_at timestamptz check (pg_catalog.isfinite(closed_at)),
  closed_by_member_id uuid,
  is_demo boolean not null default false,
  version integer not null default 1 check (version > 0),
  route_version integer not null default 1 check (route_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_closure_consistent check (
    (status = 'closed' and closed_at is not null and closed_by_member_id is not null)
    or (status = 'open' and closed_at is null and closed_by_member_id is null)
  )
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  role public.trip_role not null default 'member',
  status public.membership_status not null default 'active',
  joined_at timestamptz not null default now() check (pg_catalog.isfinite(joined_at)),
  effective_from timestamptz not null default now() check (pg_catalog.isfinite(effective_from)),
  effective_until timestamptz check (pg_catalog.isfinite(effective_until)),
  effective_adjusted_by_member_id uuid,
  effective_adjustment_reason text,
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id),
  unique (trip_id, id),
  constraint members_effective_interval check (effective_until is null or effective_until >= effective_from),
  constraint members_departure_recorded check (status = 'active' or effective_until is not null),
  constraint members_effective_adjustment check (
    (effective_from = joined_at and effective_adjusted_by_member_id is null and effective_adjustment_reason is null)
    or (effective_adjusted_by_member_id is not null and effective_adjustment_reason is not null
        and pg_catalog.char_length(pg_catalog.btrim(effective_adjustment_reason)) between 1 and 500)
  ),
  constraint members_adjusted_by_same_trip foreign key (trip_id, effective_adjusted_by_member_id)
    references public.trip_members (trip_id, id) on delete restrict
);

alter table public.trips add constraint trips_closed_by_same_trip
  foreign key (id, closed_by_member_id) references public.trip_members (trip_id, id) on delete restrict;

create table public.trip_invites (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  created_by_member_id uuid not null,
  token_hash bytea not null unique check (pg_catalog.octet_length(token_hash) = 32),
  code_hash bytea unique check (pg_catalog.octet_length(code_hash) = 32),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (pg_catalog.isfinite(expires_at) and expires_at > created_at),
  revoked_at timestamptz check (revoked_at >= created_at),
  max_uses integer check (max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0 and (max_uses is null or use_count <= max_uses)),
  constraint invites_creator_same_trip foreign key (trip_id, created_by_member_id)
    references public.trip_members (trip_id, id) on delete restrict
);

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  position integer check (position >= 0),
  place_name text not null check (pg_catalog.char_length(pg_catalog.btrim(place_name)) between 1 and 180),
  latitude double precision,
  longitude double precision,
  arrival_at timestamptz check (pg_catalog.isfinite(arrival_at)),
  departure_at timestamptz check (pg_catalog.isfinite(departure_at)),
  stay_minutes integer check (stay_minutes >= 0),
  notes text check (pg_catalog.char_length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  constraint stops_live_position unique (trip_id, position) deferrable initially immediate,
  constraint stops_archive_consistent check ((archived_at is null) = (position is not null)),
  constraint stops_coordinate_pair check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180)
  ),
  constraint stops_schedule check (departure_at >= arrival_at)
);

create table public.route_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  from_stop_id uuid not null,
  to_stop_id uuid not null check (from_stop_id <> to_stop_id),
  mode public.transport_mode not null,
  distance_meters integer check (distance_meters >= 0),
  duration_minutes integer check (duration_minutes >= 0),
  estimate_source text check (pg_catalog.char_length(estimate_source) <= 120),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  constraint legs_from_same_trip foreign key (trip_id, from_stop_id)
    references public.route_stops (trip_id, id) on delete restrict,
  constraint legs_to_same_trip foreign key (trip_id, to_stop_id)
    references public.route_stops (trip_id, id) on delete restrict
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  title text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 180),
  amount_minor bigint not null check (amount_minor between 1 and 9007199254740991),
  category public.expense_category not null,
  occurred_at timestamptz not null check (pg_catalog.isfinite(occurred_at)),
  payer_member_id uuid not null,
  created_by_member_id uuid not null,
  split_type public.expense_split not null,
  is_fixed boolean not null default false,
  stop_id uuid,
  leg_id uuid,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  constraint expenses_one_association check (pg_catalog.num_nonnulls(stop_id, leg_id) <= 1),
  constraint expenses_payer_same_trip foreign key (trip_id, payer_member_id)
    references public.trip_members (trip_id, id) on delete restrict,
  constraint expenses_creator_same_trip foreign key (trip_id, created_by_member_id)
    references public.trip_members (trip_id, id) on delete restrict,
  constraint expenses_stop_same_trip foreign key (trip_id, stop_id)
    references public.route_stops (trip_id, id) on delete restrict,
  constraint expenses_leg_same_trip foreign key (trip_id, leg_id)
    references public.route_legs (trip_id, id) on delete restrict
);

create table public.expense_shares (
  trip_id uuid not null,
  expense_id uuid not null,
  member_id uuid not null,
  amount_minor bigint not null check (amount_minor between 0 and 9007199254740991),
  is_committed boolean not null default false,
  override_by_member_id uuid,
  override_reason text,
  created_at timestamptz not null default now(),
  primary key (expense_id, member_id),
  constraint shares_expense_same_trip foreign key (trip_id, expense_id)
    references public.expenses (trip_id, id) on delete restrict,
  constraint shares_member_same_trip foreign key (trip_id, member_id)
    references public.trip_members (trip_id, id) on delete restrict,
  constraint shares_override_same_trip foreign key (trip_id, override_by_member_id)
    references public.trip_members (trip_id, id) on delete restrict,
  constraint shares_override_reason check (
    (override_by_member_id is null and override_reason is null)
    or (override_by_member_id is not null and override_reason is not null
        and pg_catalog.char_length(pg_catalog.btrim(override_reason)) between 1 and 500)
  )
);

create table tripsplit_private.activity_logs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete restrict,
  actor_member_id uuid,
  action text not null check (pg_catalog.char_length(action) between 1 and 100),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (trip_id, actor_member_id) references public.trip_members (trip_id, id) on delete restrict
);

create table tripsplit_private.mutation_requests (
  actor_user_id uuid not null references auth.users (id) on delete restrict,
  operation text not null check (pg_catalog.char_length(operation) between 1 and 80),
  request_id uuid not null,
  trip_id uuid references public.trips (id) on delete restrict,
  request_hash bytea not null check (pg_catalog.octet_length(request_hash) = 32),
  result jsonb,
  created_at timestamptz not null default now(),
  primary key (actor_user_id, operation, request_id)
);

create index trips_created_by_idx on public.trips (created_by);
create index membership_user_trips_idx on public.trip_members (user_id, trip_id);
create index invites_trip_expiry_idx on public.trip_invites (trip_id, expires_at);
create unique index legs_live_from_idx on public.route_legs (trip_id, from_stop_id) where archived_at is null;
create unique index legs_live_to_idx on public.route_legs (trip_id, to_stop_id) where archived_at is null;
create index expenses_trip_occurrence_idx on public.expenses (trip_id, occurred_at);
create index expenses_trip_payer_idx on public.expenses (trip_id, payer_member_id);
create index shares_trip_member_idx on public.expense_shares (trip_id, member_id);
create index activity_trip_time_idx on tripsplit_private.activity_logs (trip_id, created_at);

create function tripsplit_private.set_profile_update_time()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;

create trigger profiles_update_time before update on public.profiles
  for each row execute function tripsplit_private.set_profile_update_time();

create function tripsplit_private.preserve_join_time()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.joined_at is distinct from new.joined_at then
    raise exception using errcode = '23514', message = 'The original joining time is immutable.';
  end if;
  return new;
end;
$$;

create trigger members_preserve_join_time before update of joined_at on public.trip_members
  for each row execute function tripsplit_private.preserve_join_time();

create function tripsplit_private.lock_expensed_currency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.currency is distinct from new.currency
    and exists (select 1 from public.expenses where trip_id = old.id) then
    raise exception using errcode = '23514', message = 'Currency is fixed after the first expense.';
  end if;
  return new;
end;
$$;

create trigger trips_lock_expensed_currency before update of currency on public.trips
  for each row execute function tripsplit_private.lock_expensed_currency();

-- Owner execution keeps membership checks independent of the membership table's own policy.
create function tripsplit_private.can_read_trip(target_trip_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members as m
    where m.trip_id = target_trip_id and m.user_id = (select auth.uid())
  );
$$;

create function tripsplit_private.can_read_profile(target_user_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members as viewer
    join public.trip_members as peer on peer.trip_id = viewer.trip_id
    where viewer.user_id = (select auth.uid()) and peer.user_id = target_user_id
  );
$$;

-- Initialize after sign-in so a profile error cannot abort Auth's signup transaction.
create function public.ensure_profile()
returns public.profiles
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  profile public.profiles;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select p.* into profile from public.profiles as p where p.id = actor;
  if found then
    return profile;
  end if;

  insert into public.profiles (id, display_name)
  select u.id, coalesce(nullif(pg_catalog.btrim(pg_catalog.left(
    pg_catalog.regexp_replace(
      case when pg_catalog.jsonb_typeof(u.raw_user_meta_data -> 'display_name') = 'string'
        then u.raw_user_meta_data ->> 'display_name' else '' end,
      '[[:cntrl:]]', '', 'g'
    ), 80)), ''), 'Traveller')
  from auth.users as u
  where u.id = actor
  on conflict (id) do nothing;

  select p.* into profile from public.profiles as p where p.id = actor;
  if not found then
    raise exception using errcode = '42501', message = 'The authenticated account is unavailable.';
  end if;
  return profile;
end;
$$;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_invites enable row level security;
alter table public.route_stops enable row level security;
alter table public.route_legs enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table tripsplit_private.activity_logs enable row level security;
alter table tripsplit_private.mutation_requests enable row level security;

revoke all on public.profiles, public.trips, public.trip_members, public.trip_invites,
  public.route_stops, public.route_legs, public.expenses, public.expense_shares
  from public, anon, authenticated, service_role;
revoke all on all tables in schema tripsplit_private from public, anon, authenticated, service_role;
revoke all on all functions in schema tripsplit_private from public, anon, authenticated, service_role;
revoke all on function public.ensure_profile() from public, anon, authenticated, service_role;

grant execute on function tripsplit_private.can_read_trip(uuid),
  tripsplit_private.can_read_profile(uuid) to authenticated;
grant execute on function public.ensure_profile() to authenticated;
grant select on public.profiles, public.trips, public.trip_members,
  public.route_stops, public.route_legs, public.expenses, public.expense_shares to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

create policy profiles_read_shared on public.profiles for select to authenticated
  using (id = (select auth.uid()) or tripsplit_private.can_read_profile(id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy trips_read_members on public.trips for select to authenticated
  using (tripsplit_private.can_read_trip(id));
create policy trip_members_read_members on public.trip_members for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));
create policy route_stops_read_members on public.route_stops for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));
create policy route_legs_read_members on public.route_legs for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));
create policy expenses_read_members on public.expenses for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));
create policy expense_shares_read_members on public.expense_shares for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));

commit;
