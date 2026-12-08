-- This file only runs in the disposable test database.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  raw_app_meta_data jsonb,
  created_at timestamptz,
  updated_at timestamptz,
  banned_until timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  is_anonymous boolean not null default false
);
create function auth.uid()
returns uuid language sql stable set search_path = ''
as $$
  select nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema auth to anon, authenticated, service_role;

-- Record database broadcasts locally. The hosted WebSocket delivery is outside PGlite.
create schema realtime;
create table realtime.messages (
  topic text not null,
  extension text not null,
  event text not null,
  payload jsonb not null,
  private boolean not null
);
alter table realtime.messages enable row level security;
grant usage on schema realtime to authenticated;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic()
returns text language sql stable as $$
  select current_setting('realtime.topic', true)
$$;
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql security definer set search_path = ''
as $$
  insert into realtime.messages (payload, event, topic, extension, private)
  values ($1, $2, $3, 'broadcast', $4)
$$;
revoke execute on function realtime.send(jsonb,text,text,boolean) from public;

-- Exercise the migration against permissive platform defaults as well.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
