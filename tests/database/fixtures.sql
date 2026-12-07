-- Owner-only fixtures. Permission checks run as the ordinary API roles in the test file.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test', '{"display_name":"Admin","role":"member"}'),
  ('00000000-0000-4000-8000-000000000002', 'member@example.test', '{"display_name":"Member","role":"admin"}'),
  ('00000000-0000-4000-8000-000000000003', 'former@example.test', '{"display_name":"Former"}'),
  ('00000000-0000-4000-8000-000000000004', 'unrelated@example.test', '{"display_name":{"bad":"value"}}');

insert into public.profiles (id, display_name)
select id, raw_user_meta_data ->> 'display_name' from auth.users
where id <> '00000000-0000-4000-8000-000000000004';

insert into public.trips (id, name, created_by, start_date, end_date, currency, timezone) values
  ('10000000-0000-4000-8000-000000000001', 'Rajasthan fixture', '00000000-0000-4000-8000-000000000001', '2026-12-01', '2026-12-06', 'INR', 'Asia/Kolkata'),
  ('10000000-0000-4000-8000-000000000002', 'Unrelated fixture', '00000000-0000-4000-8000-000000000004', '2026-12-01', '2026-12-06', 'USD', 'UTC');

insert into public.trip_members
  (id, trip_id, user_id, role, status, joined_at, effective_from, effective_until) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'admin', 'active', '2026-12-01Z', '2026-12-01Z', null),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'member', 'active', '2026-12-01Z', '2026-12-01Z', null),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'member', 'inactive', '2026-12-01Z', '2026-12-01Z', '2026-12-03Z'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'admin', 'active', '2026-12-01Z', '2026-12-01Z', null);

insert into public.trip_invites (trip_id, created_by_member_id, token_hash, expires_at)
values ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', decode(repeat('ab', 32), 'hex'), now() + interval '1 day');

insert into public.route_stops (id, trip_id, position, place_name) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 0, 'Delhi'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 1, 'Jaipur'),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 0, 'Different trip');
insert into public.route_legs (id, trip_id, from_stop_id, to_stop_id, mode) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 'train');

insert into public.expenses (id, trip_id, title, amount_minor, category, occurred_at, payer_member_id, created_by_member_id, split_type, is_fixed, stop_id) values
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Hotel', 900000, 'stay', '2026-12-02Z', '20000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'equal', true, '30000000-0000-4000-8000-000000000002');
insert into public.expense_shares (trip_id, expense_id, member_id, amount_minor, is_committed) values
  ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 300000, true),
  ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 300000, true),
  ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 300000, true);
