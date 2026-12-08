begin;

create policy tripsplit_members_receive_trip_updates
on realtime.messages for select to authenticated
using (
  extension = 'broadcast' and topic = realtime.topic()
  and tripsplit_private.can_read_trip(
    case when realtime.topic() ~ '^trip:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then substr(realtime.topic(), 6)::uuid
    end
  )
);

create function tripsplit_private.broadcast_trip_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.action in ('settings_changed', 'member_joined', 'participation_changed', 'route_saved',
    'expense_created', 'expense_updated', 'expense_voided', 'trip_closed') then
    perform realtime.send(
      jsonb_build_object('action', new.action, 'actor', new.actor_member_id),
      'trip_updated', 'trip:' || new.trip_id::text, true
    );
  end if;
  return new;
end;
$$;

revoke all on function tripsplit_private.broadcast_trip_update() from public, anon, authenticated, service_role;
create trigger trip_activity_broadcast after insert on tripsplit_private.activity_logs
for each row execute function tripsplit_private.broadcast_trip_update();

create function public.read_trip_activity(p_trip uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(event) order by event.created_at desc, event.id desc), '[]'::jsonb)
  from (
    select a.id, a.action, a.created_at
    from tripsplit_private.activity_logs a
    where a.trip_id = p_trip and tripsplit_private.can_read_trip(p_trip)
      and a.action in ('trip_created', 'settings_changed', 'member_joined', 'participation_changed',
        'route_saved', 'expense_created', 'expense_updated', 'expense_voided', 'trip_closed')
    order by a.created_at desc, a.id desc
    limit 8
  ) event;
$$;

revoke all on function public.read_trip_activity(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_trip_activity(uuid) to authenticated;

commit;
