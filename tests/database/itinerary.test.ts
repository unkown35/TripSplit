// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import type { Database } from '../../src/lib/supabase/database.types'

type Stop = Database['public']['Tables']['route_stops']['Row']
type Leg = Database['public']['Tables']['route_legs']['Row']
type Route = { trip: Database['public']['Tables']['trips']['Row']; stops: Stop[]; legs: Leg[] }
type Draft = Pick<Stop, 'id' | 'place_name' | 'arrival_at' | 'departure_at' | 'latitude' | 'longitude' | 'notes' | 'stay_minutes'> & { is_new: boolean }
const admin = randomUUID()
const member = randomUUID()
const outsider = randomUUID()
const former = randomUUID()
const tripDetails = { name: 'Rajasthan', origin: 'Delhi', destination: 'Udaipur',
  start_date: '2026-12-08', end_date: '2026-12-13', currency: 'INR', timezone: 'Asia/Kolkata', mode: 'train' }
let db: PGlite

beforeAll(async () => {
  db = await PGlite.create()
  for (const file of ['./auth-stub.sql',
    '../../supabase/migrations/20261207110000_phase02_foundation.sql',
    '../../supabase/migrations/20261207152000_phase03_trip_workspace.sql',
    '../../supabase/migrations/20261207161000_phase04_itinerary.sql',
  ]) await db.exec(await readFile(new URL(file, import.meta.url), 'utf8'))
  for (const person of [admin, member, outsider, former]) {
    await db.query('insert into auth.users(id,email) values ($1,$2)', [person, person + '@example.test'])
  }
}, 30_000)
afterAll(async () => { await db?.close() })

function as<T>(actor: string | null, statement: string, values: unknown[] = []) {
  return db.transaction(async tx => {
    await tx.exec(actor ? 'set local role authenticated' : 'set local role anon')
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor])
    return (await tx.query<T>(statement, values)).rows[0]
  })
}
async function fixture() {
  const id = (await as<{ id: string }>(admin, 'select public.create_trip($1,$2) id', [randomUUID(), tripDetails]))!.id
  await db.query(`insert into public.trip_members(trip_id,user_id,joined_at,effective_from,effective_until,status)
    values($1,$2,now(),now(),null,'active'),($1,$3,now()-interval '2 days',now()-interval '2 days',now()-interval '1 day','left')`,
  [id, member, former])
  return id
}
const read = async (id: string, actor = admin) =>
  (await as<{ value: Route }>(actor, 'select public.read_trip_route($1) value', [id]))!.value
const draft = (stop: Stop): Draft => ({
  id: stop.id, place_name: stop.place_name, arrival_at: stop.arrival_at, departure_at: stop.departure_at,
  notes: stop.notes, latitude: stop.latitude, longitude: stop.longitude, stay_minutes: stop.stay_minutes, is_new: false,
})
const newStop = (place_name: string): Draft => ({
  id: randomUUID(), place_name, arrival_at: null, departure_at: null, notes: null,
  latitude: null, longitude: null, stay_minutes: null, is_new: true,
})
function plan(stops: Draft[], modes: Leg['mode'][]) {
  return {
    timezone: 'Asia/Kolkata', stops,
    legs: modes.map((mode, i) => ({ from_stop_id: stops[i]?.id, to_stop_id: stops[i+1]?.id, mode })),
  }
}
function save(id: string, version: number, route: ReturnType<typeof plan>, actor: string | null = admin, request = randomUUID()) {
  return as<{ version: number }>(actor, 'select public.save_trip_route($1,$2,$3,$4) version', [id, version, request, route])
}

it('inserts Ajmer in the official fixture and preserves both unaffected legs, then reconnects on removal', async () => {
  const id = await fixture()
  const [delhi, udaipur] = (await read(id)).stops.map(draft)
  await save(id, 1, plan([delhi!,newStop('Jaipur'),newStop('Pushkar'),udaipur!],['train','car_cab','bus']))
  const original = await read(id)
  const [d,j,p,u] = original.stops.map(draft)
  await save(id, 2, plan([d!,j!,newStop('Ajmer'),p!,u!],['train','walking','bike_two_wheeler','bus']),member)
  const next = await read(id)
  expect(next.stops.map(s => s.place_name)).toEqual(['Delhi','Jaipur','Ajmer','Pushkar','Udaipur'])
  expect(next.legs.map(l => l.mode)).toEqual(['train','walking','bike_two_wheeler','bus'])
  expect(next.legs[0]).toEqual(original.legs[0])
  expect(next.legs[3]).toEqual(original.legs[2])
  expect(next.legs.find(l => l.id === original.legs[1]!.id)).toBeUndefined()
  await save(id, 3, plan(next.stops.filter(s=>s.place_name!=='Ajmer').map(draft),['train','flight','bus']))
  expect((await read(id)).legs.map(l=>l.mode)).toEqual(['train','flight','bus'])
})

it('reorders stops, retains unaffected identities, and edits schedules, manual stays, notes and modes', async () => {
  const id = await fixture()
  const initial = await read(id)
  const [d,u] = initial.stops.map(draft)
  const mid = { ...newStop('Jaipur'), notes: 'Meet at station', stay_minutes: 35 }
  await save(id,1,plan([d!,mid,u!],['car_cab','bus']))
  const before = await read(id)
  const [a,b,c] = before.stops.map(draft)
  const renamed = { ...b!, place_name: 'Jaipur Junction', notes: 'Platform meeting point', stay_minutes: null,
    arrival_at: '2026-12-08T06:30:00Z', departure_at: '2026-12-08T08:45:30Z' }
  await save(id,2,plan([renamed,a!,c!],['flight','walking']))
  const after = await read(id)
  expect(after.stops.map(s=>s.id)).toEqual([b!.id,a!.id,c!.id])
  expect(after.stops[0]).toMatchObject({ place_name:'Jaipur Junction', notes:'Platform meeting point', stay_minutes:135 })
  expect(before.stops[1]!.stay_minutes).toBe(35)
  await save(id,3,plan(after.stops.map(draft),['train','walking']))
  const changed = await read(id)
  expect(changed.legs[0]).toMatchObject({ id:after.legs[0]!.id, mode:'train' })
  expect(changed.legs[1]).toEqual(after.legs[1])
})

it('rejects incomplete, duplicate, foreign and unordered links without changing the route', async () => {
  const id = await fixture()
  const foreign = await fixture()
  const original = await read(id)
  const [start,end] = original.stops.map(draft)
  const valid = plan([start!,end!],['train'])
  const abroad = draft((await read(foreign)).stops[0]!)
  const reversed = plan([end!, start!],['train'])
  for (const invalid of [
    plan([start!],[]), plan([start!,start!],['walking']), plan([start!,end!],[]),
    plan([start!,abroad,end!],['train','train']),
    { ...valid, legs: reversed.legs }, { ...valid, legs: [...valid.legs,...valid.legs] },
  ]) {
    await expect(save(id,1,invalid)).rejects.toMatchObject({ code:'22023' })
    expect(await read(id)).toEqual(original)
  }
})

it('rejects reversed times, gaps that hide inconsistent chronology, and conflicting stay duration', async () => {
  const id = await fixture()
  const snapshot = await read(id)
  const [a,b] = snapshot.stops.map(draft)
  const later = { ...a!, arrival_at:'2026-12-08T08:00:00Z', departure_at:'2026-12-08T10:00:00Z' }
  for (const invalid of [
    plan([{ ...later, departure_at:'2026-12-08T06:00:00Z' },b!],['train']),
    plan([{ ...later, stay_minutes:7 },b!],['train']),
    plan([later,newStop('Unscheduled'),{ ...b!, departure_at:'2026-12-08T07:00:00Z' }],['flight','bus']),
    plan([{ ...a!, arrival_at:'2026-12-07T08:00:00Z' },b!],['train']),
  ]) await expect(save(id,1,invalid)).rejects.toMatchObject({ code:'22023' })
  expect(await read(id)).toEqual(snapshot)
})

it('archives obsolete references, preserves expense allocations and retains old mode when a referenced leg changes', async () => {
  const id = await fixture()
  const first = await read(id)
  const [a,b] = first.stops.map(draft)
  await save(id,1,plan([a!,newStop('Ajmer'),b!],['train','bus']))
  const before = await read(id)
  const [start,stop,end] = before.stops.map(draft)
  const leg = before.legs[0]!
  const payer = (await db.query<{id:string}>('select id from public.trip_members where trip_id=$1 and user_id=$2',[id,admin])).rows[0]!.id
  const expense = randomUUID()
  const stopExpense = randomUUID()
  await db.query(`insert into public.expenses(id,trip_id,title,amount_minor,category,occurred_at,payer_member_id,created_by_member_id,split_type,leg_id)
    values($1,$2,'Train',1024,'transport',now(),$3,$3,'equal',$4)`,[expense,id,payer,leg.id])
  await db.query(`insert into public.expenses(id,trip_id,title,amount_minor,category,occurred_at,payer_member_id,created_by_member_id,split_type,stop_id)
    values($1,$2,'Stay',2048,'stay',now(),$3,$3,'equal',$4)`,[stopExpense,id,payer,stop!.id])
  await db.query('insert into public.expense_shares(trip_id,expense_id,member_id,amount_minor) values($1,$2,$3,1024),($1,$4,$3,2048)',
    [id,expense,payer,stopExpense])
  await expect(save(id,2,plan([start!,{...stop!,place_name:'Another city'},end!],['train','bus'])))
    .rejects.toMatchObject({code:'22023'})
  await save(id,2,plan([start!,stop!,end!],['flight','bus']))
  expect((await read(id)).legs[0]!.id).not.toBe(leg.id)
  await save(id,3,plan([start!,end!],['walking']))
  expect((await db.query('select mode,archived_at is not null archived from public.route_legs where id=$1',[leg.id])).rows)
    .toEqual([{mode:'train',archived:true}])
  expect((await db.query('select place_name,archived_at is not null archived from public.route_stops where id=$1',[stop!.id])).rows)
    .toEqual([{place_name:'Ajmer',archived:true}])
  expect((await db.query('select leg_id from public.expenses where id=$1',[expense])).rows).toEqual([{leg_id:leg.id}])
  expect((await db.query('select stop_id from public.expenses where id=$1',[stopExpense])).rows).toEqual([{stop_id:stop!.id}])
  expect((await db.query('select amount_minor::int amount from public.expense_shares where expense_id in ($1,$2) order by amount_minor',
    [expense,stopExpense])).rows).toEqual([{amount:1024},{amount:2048}])
})

it('enforces membership and closure, rejects stale drafts, and replays identical requests', async () => {
  const id = await fixture()
  const route = await read(id)
  const request = randomUUID()
  const proposed = plan(route.stops.map(draft),['bike_two_wheeler'])
  expect(await read(id,outsider)).toBeNull()
  expect((await read(id,former)).trip.id).toBe(id)
  for (const actor of [outsider,former,null]) await expect(save(id,1,proposed,actor)).rejects.toMatchObject({code:'42501'})
  await expect(as(member,"update public.route_legs set mode='walking' where trip_id=$1",[id])).rejects.toMatchObject({code:'42501'})
  expect(await save(id,1,proposed,member,request)).toEqual({version:2})
  expect(await save(id,1,proposed,member,request)).toEqual({version:2})
  await expect(save(id,1,proposed)).rejects.toMatchObject({code:'40001'})
  await expect(save(id,2,{ ...proposed, timezone:'Asia/Tokyo' })).rejects.toMatchObject({code:'40001'})
  expect((await read(id)).trip.version).toBe(1)
  await db.query("update public.trips set status='closed',closed_at=now(),closed_by_member_id=(select id from public.trip_members where trip_id=$1 and user_id=$2) where id=$1",[id,admin])
  await expect(save(id,2,proposed)).rejects.toMatchObject({code:'42501'})
})
