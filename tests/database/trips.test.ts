// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'

const ids = Array.from({ length: 4 }, () => randomUUID())
const admin = ids[0]!
const member = ids[1]!
const outsider = ids[2]!
const guest = ids[3]!
const details = {
  name: 'Rajasthan', origin: 'Delhi', destination: 'Jaipur',
  currency: 'INR', timezone: 'Asia/Kolkata', start_date: '2026-12-08', end_date: '2026-12-13',
  mode: 'train', budget_minor: '1260000',
}
let db: PGlite
beforeAll(async () => {
  db = await PGlite.create()
  for (const file of [
    './auth-stub.sql',
    '../../supabase/migrations/20261207110000_phase02_foundation.sql',
    '../../supabase/migrations/20261207152000_phase03_trip_workspace.sql',
  ]) await db.exec(await readFile(new URL(file, import.meta.url), 'utf8'))
  for (const id of ids) await db.query('insert into auth.users(id,email,is_anonymous) values ($1,$2,$3)', [id, id + '@example.test', id === guest])
}, 30_000)
afterAll(async () => { await db?.close() })

function as<T>(actor: string | null, sql: string, args: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.exec(actor ? 'set local role authenticated' : 'set local role anon')
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor])
    const { rows } = await tx.query<T>(sql, args)
    return rows
  })
}
async function create(actor = admin, request = randomUUID(), input = details) {
  const [row] = await as<{ id: string }>(actor, 'select public.create_trip($1,$2) id', [request, input])
  return row!.id
}
type Invite = { id: string; token: string; code: string }
async function invite(trip: string, actor = admin, request = randomUUID(), uses: number | null = 2) {
  const [row] = await as<{ value: Invite }>(actor, 'select public.create_trip_invite($1,$2,24,$3) value', [trip, request, uses])
  return row!.value
}
async function redeem(actor: string, value: string) {
  const [row] = await as<{ result: { status: string; trip_id?: string } }>(
    actor, 'select public.redeem_trip_invite($1) result', [value],
  )
  return row!.result
}

it('atomically creates an admin, endpoints and mode, and deduplicates retries', async () => {
  const request = randomUUID()
  const trip = await create(admin, request)
  expect(await create(admin, request)).toBe(trip)
  await expect(create(admin, request, { ...details, name: 'Different' })).rejects.toMatchObject({ code: '22023' })
  expect(await as(admin, 'select role, joined_at=effective_from as actual from public.trip_members where trip_id=$1', [trip]))
    .toEqual([{ role: 'admin', actual: true }])
  expect(await as(admin, 'select place_name from public.route_stops where trip_id=$1 order by position', [trip]))
    .toEqual([{ place_name: 'Delhi' }, { place_name: 'Jaipur' }])
  expect(await as(admin, 'select mode from public.route_legs where trip_id=$1', [trip])).toEqual([{ mode: 'train' }])
  expect(await as(outsider, 'select id from public.trips where id=$1', [trip])).toEqual([])
})

it('rejects invalid creation without leaving a trip and denies anonymous caller execution', async () => {
  const before = (await db.query('select id from public.trips')).rows
  await expect(create(admin, randomUUID(), { ...details, end_date: '2026-12-01' })).rejects.toMatchObject({ code: '22023' })
  await expect(create(admin, randomUUID(), { ...details, mode: 'submarine' })).rejects.toMatchObject({ code: '22P02' })
  expect((await db.query('select id from public.trips')).rows).toEqual(before)
  await expect(as(null, 'select public.create_trip($1,$2)', [randomUUID(), details])).rejects.toMatchObject({ code: '42501' })
})

it('rolls back the trip, roster, stops and request journal when inserting the final leg fails', async () => {
  const counts = () => db.query(`select
    (select count(*) from public.trips)::int trips,
    (select count(*) from public.trip_members)::int members,
    (select count(*) from public.route_stops)::int stops,
    (select count(*) from tripsplit_private.mutation_requests)::int requests`)
  const before = (await counts()).rows
  await db.exec("alter table public.route_legs add constraint test_leg_failure check (mode <> 'walking')")
  try {
    await expect(create(admin, randomUUID(), { ...details, mode: 'walking' }))
      .rejects.toMatchObject({ constraint: 'test_leg_failure' })
    expect((await counts()).rows).toEqual(before)
  } finally {
    await db.exec('alter table public.route_legs drop constraint test_leg_failure')
  }
})

it('redeems a link and a formatted code, preserves the join timestamp and enforces capacity', async () => {
  const trip = await create()
  const request = randomUUID()
  const link = await invite(trip, admin, request)
  expect(await invite(trip, admin, request)).toEqual({ id: link.id })
  expect(await redeem(member, link.token)).toEqual({ status: 'joined', trip_id: trip })
  const original = await as(member, 'select id,role,joined_at from public.trip_members where user_id=$1 and trip_id=$2', [member, trip])
  expect(await redeem(member, link.token)).toEqual({ status: 'already_member', trip_id: trip })
  expect(await as(member, 'select id,role,joined_at from public.trip_members where user_id=$1 and trip_id=$2', [member, trip])).toEqual(original)
  expect(await redeem(guest, link.code.match(/.{4}/g)!.join('-'))).toEqual({ status: 'joined', trip_id: trip })
  expect(await redeem(outsider, link.token)).toEqual({ status: 'invalid' })
  await expect(invite(trip, member)).rejects.toMatchObject({ code: '42501' })
  await expect(as(admin, 'select token_hash from public.trip_invites')).rejects.toMatchObject({ code: '42501' })
  const [listing] = await as<{ items: object[] }>(admin, 'select public.list_trip_invites($1) items', [trip])
  expect(listing?.items).toMatchObject([{ id: link.id, use_count: 2 }])
  expect(listing?.items[0]).not.toHaveProperty('token_hash')
})

it('rejects expired, revoked, and closed-trip invitations', async () => {
  const trip = await create()
  const expired = await invite(trip)
  await db.query("update public.trip_invites set created_at=now()-interval '2 hours', expires_at=now()-interval '1 hour' where id=$1", [expired.id])
  expect(await redeem(member, expired.token)).toEqual({ status: 'invalid' })
  const revoked = await invite(trip)
  await as(admin, 'select public.revoke_trip_invite($1,$2)', [trip, revoked.id])
  expect(await redeem(member, revoked.code)).toEqual({ status: 'invalid' })
  const open = await invite(trip)
  await db.query("update public.trips set status='closed',closed_at=now(),closed_by_member_id=(select id from public.trip_members where trip_id=$1 and user_id=$2) where id=$1", [trip, admin])
  expect(await redeem(member, open.token)).toEqual({ status: 'invalid' })
  await expect(invite(trip)).rejects.toMatchObject({ code: '42501' })
})

it('audits effective dates, protects the last admin and retains access after a scheduled departure', async () => {
  const trip = await create()
  const link = await invite(trip)
  await redeem(member, link.token)
  const [original] = await as<{ id: string; joined_at: string }>(member, 'select id,joined_at from public.trip_members where user_id=$1 and trip_id=$2', [member, trip])
  const adjust = (id: string, revision: number, end: string) => as(admin,
    'select public.update_trip_participation($1,$2,$3,$4,$5,$6)',
    [trip, id, revision, '2026-12-01T00:00:00Z', end, 'Participation agreed with traveller'])
  const [owner] = await as<{ id: string }>(admin, 'select id from public.trip_members where user_id=$1 and trip_id=$2', [admin, trip])
  await expect(adjust(owner!.id, 1, '2099-01-01T00:00:00Z')).rejects.toMatchObject({ code: '22023' })
  await adjust(original!.id, 1, '2099-01-01T00:00:00Z')
  expect(await redeem(member, link.token)).toEqual({ status: 'already_member', trip_id: trip })
  await expect(adjust(original!.id, 1, '2099-01-01T00:00:00Z')).rejects.toMatchObject({ code: '40001' })
  await adjust(original!.id, 2, '2026-12-02T00:00:00Z')
  expect(await redeem(member, link.token)).toEqual({ status: 'inactive' })
  expect(await as(member, 'select id from public.trips where id=$1', [trip])).toEqual([{ id: trip }])
  expect(await as(member, 'select id,joined_at from public.trip_members where id=$1', [original!.id])).toEqual([original])
  expect((await db.query("select action from tripsplit_private.activity_logs where trip_id=$1 and action='participation_changed'", [trip])).rows).toHaveLength(2)
  await expect(invite(trip, member)).rejects.toMatchObject({ code: '42501' })
})

it('keeps trip and participation versions independent and rejects conflicting settings edits', async () => {
  const trip = await create()
  const update = (actor: string, version: number, name: string) => as(actor, 'select public.update_trip($1,$2,$3) rev', [trip, version, { ...details, name }])
  await expect(update(outsider, 1, 'Unrelated')).rejects.toMatchObject({ code: '42501' })
  expect(await update(admin, 1, 'New name')).toEqual([{ rev: 2 }])
  await expect(update(admin, 1, 'Stale')).rejects.toMatchObject({ code: '40001' })
  expect(await as(admin, 'select name, route_version from public.trips where id=$1', [trip])).toEqual([{ name: 'New name', route_version: 1 }])
})

it('persists failed invitation attempts and enforces the per-identity limit', async () => {
  await db.query('delete from tripsplit_private.join_attempts where actor_user_id=$1', [outsider])
  for (let i = 0; i < 12; i++) expect(await redeem(outsider, 'invalid input')).toEqual({ status: 'invalid' })
  expect(await redeem(outsider, 'invalid input')).toEqual({ status: 'rate_limited' })
  expect(await redeem(guest, 'invalid input')).toEqual({ status: 'invalid' })
})
