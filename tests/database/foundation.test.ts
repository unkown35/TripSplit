// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const trip = '10000000-0000-4000-8000-000000000001'
const otherTrip = '10000000-0000-4000-8000-000000000002'
const admin = '00000000-0000-4000-8000-000000000001'
const member = '00000000-0000-4000-8000-000000000002'
const former = '00000000-0000-4000-8000-000000000003'
const unrelated = '00000000-0000-4000-8000-000000000004'
const adminMembership = '20000000-0000-4000-8000-000000000001'
const memberMembership = '20000000-0000-4000-8000-000000000002'
const formerMembership = '20000000-0000-4000-8000-000000000003'
const unrelatedMembership = '20000000-0000-4000-8000-000000000004'
const expense = '50000000-0000-4000-8000-000000000001'
const firstStop = '30000000-0000-4000-8000-000000000001'
const secondStop = '30000000-0000-4000-8000-000000000002'
const outsideStop = '30000000-0000-4000-8000-000000000004'

let db: PGlite

async function sql(file: string) {
  return readFile(new URL(file, import.meta.url), 'utf8')
}

function withRole<T>(role: 'anon' | 'authenticated', userId: string | null, action: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.exec(role === 'anon' ? 'set local role anon' : 'set local role authenticated')
    if (userId) await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId])
    return action(tx)
  })
}

function asUser<T>(userId: string, action: (tx: Transaction) => Promise<T>) {
  return withRole('authenticated', userId, action)
}

beforeAll(async () => {
  db = await PGlite.create()
  await db.exec(await sql('./auth-stub.sql'))
  await db.exec(await sql('../../supabase/migrations/20261207110000_phase02_foundation.sql'))
  await db.exec(await sql('./fixtures.sql'))
}, 30_000)

afterAll(async () => {
  await db?.close()
})

describe('Phase 02 PostgreSQL constraints', () => {
  it('enables RLS on every application table, including private audit tables', async () => {
    const { rows } = await db.query<{ rls: boolean }>(`
      select relrowsecurity as rls from pg_class join pg_namespace on pg_namespace.oid = relnamespace
      where nspname in ('public', 'tripsplit_private') and relkind = 'r'
    `)
    expect(rows).toHaveLength(10)
    expect(rows.every((row) => row.rls)).toBe(true)
  })

  it('rejects duplicate membership and duplicate allocations', async () => {
    await expect(db.query('insert into public.trip_members (trip_id, user_id) values ($1, $2)', [trip, member]))
      .rejects.toMatchObject({ code: '23505' })
    await expect(db.query(
      'insert into public.expense_shares (trip_id, expense_id, member_id, amount_minor) values ($1, $2, $3, 0)',
      [trip, expense, memberMembership],
    )).rejects.toMatchObject({ code: '23505' })
  })

  it('rejects an expense payer and participant from another trip', async () => {
    await expect(db.query('update public.expenses set payer_member_id = $1 where id = $2', [unrelatedMembership, expense]))
      .rejects.toMatchObject({ constraint: 'expenses_payer_same_trip' })
    await expect(db.query(
      'insert into public.expense_shares (trip_id, expense_id, member_id, amount_minor) values ($1, $2, $3, 0)',
      [trip, expense, unrelatedMembership],
    )).rejects.toMatchObject({ constraint: 'shares_member_same_trip' })
  })

  it('rejects a cross-trip leg, a self-referencing leg, and a cross-trip expense stop', async () => {
    const insertLeg = 'insert into public.route_legs (trip_id, from_stop_id, to_stop_id, mode) values ($1, $2, $3, \'bus\')'
    await expect(db.query(insertLeg, [trip, secondStop, outsideStop]))
      .rejects.toMatchObject({ constraint: 'legs_to_same_trip' })
    await expect(db.query(insertLeg, [trip, firstStop, firstStop])).rejects.toMatchObject({ code: '23514' })
    await expect(db.query('update public.expenses set stop_id = $1 where id = $2', [outsideStop, expense]))
      .rejects.toMatchObject({ constraint: 'expenses_stop_same_trip' })
  })

  it.each(['0', '-1', '9007199254740992'])('rejects an invalid expense amount of %s minor units', async (amount) => {
    await expect(db.query('update public.expenses set amount_minor = $1 where id = $2', [amount, expense]))
      .rejects.toMatchObject({ code: '23514' })
  })

  it('allows zero shares and rejects negative shares or unaudited overrides', async () => {
    await db.transaction(async (tx) => {
      const result = await tx.query(
        'update public.expense_shares set amount_minor = 0 where expense_id = $1 and member_id = $2 returning amount_minor',
        [expense, memberMembership],
      )
      expect(result.rows).toEqual([{ amount_minor: 0 }])
      await tx.query(
        'update public.expense_shares set amount_minor = 300000 where expense_id = $1 and member_id = $2',
        [expense, memberMembership],
      )
    })
    await expect(db.query('update public.expense_shares set amount_minor = -1 where expense_id = $1', [expense]))
      .rejects.toMatchObject({ code: '23514' })
    await expect(db.query('update public.expense_shares set override_reason = \'reason\' where expense_id = $1', [expense]))
      .rejects.toMatchObject({ constraint: 'shares_override_reason' })
  })

  it('rejects inverted participation, unrecorded backdating and changes to the actual join time', async () => {
    await expect(db.query("update public.trip_members set effective_until = '2026-11-30Z' where id = $1", [formerMembership]))
      .rejects.toMatchObject({ constraint: 'members_effective_interval' })
    await expect(db.query("update public.trip_members set effective_from = '2026-11-30Z' where id = $1", [formerMembership]))
      .rejects.toMatchObject({ constraint: 'members_effective_adjustment' })
    await expect(db.query("update public.trip_members set joined_at = '2026-11-30Z' where id = $1", [formerMembership]))
      .rejects.toMatchObject({ code: '23514', message: 'The original joining time is immutable.' })
  })

  it('rejects invalid dates, unsupported currency, unknown timezones and a currency change after an expense', async () => {
    await expect(db.query("update public.trips set end_date = '2026-11-30' where id = $1", [trip]))
      .rejects.toMatchObject({ code: '23514' })
    await expect(db.query("update public.trips set end_date = 'infinity' where id = $1", [trip]))
      .rejects.toMatchObject({ code: '23514' })
    await expect(db.query("update public.expenses set occurred_at = '-infinity' where id = $1", [expense]))
      .rejects.toMatchObject({ code: '23514' })
    await expect(db.query("update public.trips set currency = 'FAKE' where id = $1", [otherTrip]))
      .rejects.toMatchObject({ code: '22P02' })
    await expect(db.query("update public.trips set timezone = 'Nowhere/Fake' where id = $1", [trip]))
      .rejects.toMatchObject({ code: '23514' })
    await expect(db.query("update public.trips set currency = 'USD' where id = $1", [trip]))
      .rejects.toMatchObject({ code: '23514', message: 'Currency is fixed after the first expense.' })
  })

  it('rolls back all writes in a failed multi-record transaction', async () => {
    await expect(db.transaction(async (tx) => {
      await tx.query("update public.expenses set title = 'Temporary edit' where id = $1", [expense])
      await tx.query('update public.expense_shares set amount_minor = -1 where expense_id = $1', [expense])
    })).rejects.toMatchObject({ code: '23514' })
    expect((await db.query('select title from public.expenses where id = $1', [expense])).rows).toEqual([{ title: 'Hotel' }])
  })

  it('retains shares and payer after member exit, stop archival and closure', async () => {
    await expect(db.query('delete from public.trip_members where id = $1', [formerMembership]))
      .rejects.toMatchObject({ code: expect.stringMatching(/^(23001|23503)$/) })
    await expect(db.query('delete from public.route_stops where id = $1', [secondStop]))
      .rejects.toMatchObject({ code: expect.stringMatching(/^(23001|23503)$/) })
    const resetFixture = new Error('Roll back the history fixture after checking it.')
    await expect(db.transaction(async (tx) => {
      await tx.query('update public.route_legs set archived_at = now() where to_stop_id = $1', [secondStop])
      await tx.query('update public.route_stops set archived_at = now(), position = null where id = $1', [secondStop])
      await tx.query("update public.trip_members set status = 'left' where id = $1", [formerMembership])
      await tx.query("update public.trips set status = 'closed', closed_at = now(), closed_by_member_id = $2 where id = $1", [trip, adminMembership])
      await tx.exec('set local role authenticated')
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [former])
      const { rows } = await tx.query(`
        select payer_member_id, count(*)::integer as shares, sum(s.amount_minor)::integer as total
        from public.expenses e join public.expense_shares s on s.expense_id = e.id
        where e.id = $1 and e.stop_id = $2 group by payer_member_id
      `, [expense, secondStop])
      expect(rows).toEqual([{ payer_member_id: formerMembership, shares: 3, total: 900000 }])
      throw resetFixture
    })).rejects.toBe(resetFixture)
  })
})

describe('Phase 02 permissions with ordinary SQL roles', () => {
  it.each([['admin', admin], ['active member', member], ['inactive member', former]])(
    'allows authorized trip, roster, itinerary and expense reads as %s',
    async (_role, user) => {
      await asUser(user, async (tx) => {
        expect((await tx.query('select id from public.trips')).rows).toEqual([{ id: trip }])
        expect((await tx.query('select role from public.trip_members')).rows).toHaveLength(3)
        expect((await tx.query('select role, status from public.trip_members where user_id = $1', [user])).rows)
          .toEqual([{ role: user === admin ? 'admin' : 'member', status: user === former ? 'inactive' : 'active' }])
        expect((await tx.query('select place_name from public.route_stops')).rows).toHaveLength(2)
        expect((await tx.query('select mode from public.route_legs')).rows).toEqual([{ mode: 'train' }])
        expect((await tx.query('select title from public.expenses')).rows).toEqual([{ title: 'Hotel' }])
        expect((await tx.query('select amount_minor from public.expense_shares')).rows).toHaveLength(3)
      })
    },
  )

  it('isolates unrelated trips in both directions and filters unrelated profiles', async () => {
    expect((await asUser(unrelated, (tx) => tx.query('select id from public.trips'))).rows).toEqual([{ id: otherTrip }])
    expect((await asUser(unrelated, (tx) => tx.query('select id from public.expenses'))).rows).toEqual([])
    expect((await asUser(unrelated, (tx) => tx.query('select id from public.profiles where id = $1', [admin]))).rows).toEqual([])
    expect((await asUser(member, (tx) => tx.query('select id from public.trips where id = $1', [otherTrip]))).rows).toEqual([])
    expect((await asUser(member, (tx) => tx.query('select display_name from public.profiles where id = $1', [admin]))).rows)
      .toEqual([{ display_name: 'Admin' }])
  })

  it('denies anonymous private reads and unauthenticated profile provisioning', async () => {
    await expect(withRole('anon', null, (tx) => tx.query('select * from public.trips'))).rejects.toMatchObject({ code: '42501' })
    await expect(withRole('anon', null, (tx) => tx.query('select public.ensure_profile()'))).rejects.toMatchObject({ code: '42501' })
    await expect(withRole('authenticated', null, (tx) => tx.query('select public.ensure_profile()')))
      .rejects.toMatchObject({ code: '42501', message: 'Authentication is required.' })
  })

  it('denies direct role escalation, membership creation, closure and ledger writes', async () => {
    await expect(asUser(member, (tx) => tx.query("update public.trip_members set role = 'admin' where id = $1", [memberMembership])))
      .rejects.toMatchObject({ code: '42501' })
    await expect(asUser(unrelated, (tx) => tx.query('insert into public.trip_members (trip_id, user_id) values ($1, $2)', [trip, unrelated])))
      .rejects.toMatchObject({ code: '42501' })
    await expect(asUser(member, (tx) => tx.query("update public.trips set status = 'closed' where id = $1", [trip])))
      .rejects.toMatchObject({ code: '42501' })
    await expect(asUser(admin, (tx) => tx.query("update public.expenses set title = 'Direct write' where id = $1", [expense])))
      .rejects.toMatchObject({ code: '42501' })
    await expect(asUser(former, (tx) => tx.query("update public.route_stops set place_name = 'Changed' where id = $1", [firstStop])))
      .rejects.toMatchObject({ code: '42501' })
  })

  it('denies invitation hashes, private metadata and raw Auth email even for a trip admin', async () => {
    for (const sql of [
      'select token_hash from public.trip_invites',
      'select * from tripsplit_private.activity_logs',
      'select * from tripsplit_private.mutation_requests',
      'select email from auth.users',
    ]) {
      await expect(asUser(admin, (tx) => tx.query(sql))).rejects.toMatchObject({ code: '42501' })
    }
  })

  it('limits profile provisioning and edits to the authenticated actor', async () => {
    await asUser(unrelated, async (tx) => {
      const profile = [{ id: unrelated, display_name: 'Traveller' }]
      expect((await tx.query('select id, display_name from public.ensure_profile()')).rows).toEqual(profile)
      expect((await tx.query('select id, display_name from public.ensure_profile()')).rows).toEqual(profile)
      expect((await tx.query('update public.profiles set display_name = $1 where id = $2 returning id', ['Updated', unrelated])).rows)
        .toEqual([{ id: unrelated }])
      expect((await tx.query('update public.profiles set display_name = $1 where id = $2 returning id', ['Changed', admin])).rows)
        .toEqual([])
    })
    await expect(asUser(member, (tx) => tx.query('update public.profiles set created_at = now() where id = $1', [member])))
      .rejects.toMatchObject({ code: '42501' })
    await expect(asUser(member, (tx) => tx.query("insert into public.profiles (id, display_name) values ($1, 'Other')", [unrelated])))
      .rejects.toMatchObject({ code: '42501' })
  })

  it('exposes only the required authenticated RPC and keeps policy helpers outside the API schema', async () => {
    const { rows } = await db.query(`
      select p.proname,
        has_function_privilege('anon', p.oid, 'execute') as anon_execute,
        has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute,
        p.prosecdef as definer, p.proconfig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
    `)
    expect(rows).toEqual([{
      proname: 'ensure_profile', anon_execute: false, authenticated_execute: true, definer: true, proconfig: ['search_path=""'],
    }])
    await expect(asUser(member, (tx) => tx.query('select tripsplit_private.can_read_trip($1)', [trip])))
      .rejects.toMatchObject({ code: '42501' })
  })
})
