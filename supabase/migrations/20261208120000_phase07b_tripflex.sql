begin;

create table public.stop_attendance (
  trip_id uuid not null,
  stop_id uuid not null,
  member_id uuid not null,
  preference text not null check (preference in ('attending', 'skipping', 'undecided')),
  version integer not null default 1 check (version > 0),
  primary key (stop_id, member_id),
  foreign key (trip_id, stop_id) references public.route_stops(trip_id, id) on delete cascade,
  foreign key (trip_id, member_id) references public.trip_members(trip_id, id) on delete cascade
);
create index stop_attendance_trip_idx on public.stop_attendance (trip_id);
alter table public.stop_attendance enable row level security;
revoke all on public.stop_attendance from public, anon, authenticated, service_role;
grant select on public.stop_attendance to authenticated;
create policy stop_attendance_members_read on public.stop_attendance for select to authenticated
  using (tripsplit_private.can_read_trip(trip_id));

create function public.set_stop_attendance(p_trip uuid, p_stop uuid, p_member uuid, p_version integer, p_preference text)
returns integer language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tripsplit_private.trip_actor();
declare member public.trip_members;
declare trip_status public.trip_status;
declare current_version integer;
declare next_version integer;
begin
  if not tripsplit_private.can_read_trip(p_trip) then
    raise exception using errcode = '42501', message = 'This trip is unavailable.';
  end if;
  select status into trip_status from public.trips where id = p_trip for update;
  select * into member from public.trip_members where trip_id = p_trip and user_id = actor;
  if trip_status is distinct from 'open' or member.id is null
    or not tripsplit_private.active_membership(member, clock_timestamp())
    or (p_member is distinct from member.id and member.role <> 'admin') then
    raise exception using errcode = '42501', message = 'Only an active traveller can update their own attendance, or an admin can update the group.';
  end if;
  if not exists (select 1 from public.route_stops where id = p_stop and trip_id = p_trip and archived_at is null)
    or not exists (select 1 from public.trip_members where id = p_member and trip_id = p_trip) then
    raise exception using errcode = '22023', message = 'Choose a current stop and traveller from this trip.';
  end if;
  if p_preference is null or p_preference not in ('attending', 'skipping', 'undecided') then
    raise exception using errcode = '22023', message = 'Choose attending, skipping, or undecided.';
  end if;
  select version into current_version from public.stop_attendance where stop_id = p_stop and member_id = p_member;
  if p_version is distinct from coalesce(current_version, 0) then
    raise exception using errcode = '40001', message = 'This attendance changed. Review the latest choice before saving.';
  end if;
  next_version := coalesce(current_version, 0) + 1;
  insert into public.stop_attendance(trip_id, stop_id, member_id, preference, version)
    values (p_trip, p_stop, p_member, p_preference, next_version)
    on conflict (stop_id, member_id) do update set preference = excluded.preference, version = excluded.version;
  insert into tripsplit_private.activity_logs(trip_id, actor_member_id, action)
    values (p_trip, member.id, 'stop_attendance_changed');
  return next_version;
end;
$$;
revoke all on function public.set_stop_attendance(uuid,uuid,uuid,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.set_stop_attendance(uuid,uuid,uuid,integer,text) to authenticated;

create or replace function tripsplit_private.broadcast_trip_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.action in ('settings_changed', 'member_joined', 'participation_changed', 'route_saved',
    'expense_created', 'expense_updated', 'expense_voided', 'trip_closed', 'stop_attendance_changed') then
    perform realtime.send(jsonb_build_object('action', new.action, 'actor', new.actor_member_id),
      'trip_updated', 'trip:' || new.trip_id::text, true);
  end if;
  return new;
end;
$$;

create or replace function public.read_trip_activity(p_trip uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(event) order by event.created_at desc, event.id desc), '[]'::jsonb)
  from (
    select a.id, a.action, a.created_at
    from tripsplit_private.activity_logs a
    where a.trip_id = p_trip and tripsplit_private.can_read_trip(p_trip)
      and a.action in ('trip_created', 'settings_changed', 'member_joined', 'participation_changed',
        'route_saved', 'expense_created', 'expense_updated', 'expense_voided', 'trip_closed', 'stop_attendance_changed')
    order by a.created_at desc, a.id desc limit 8
  ) event;
$$;

commit;
