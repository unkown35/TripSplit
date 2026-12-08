// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { settlementPlan } from '../../src/lib/settlement'
import { budgetProgress } from '../../src/features/expenses/budget'

const people = Array.from({ length: 5 }, () => randomUUID())
const details = { name: 'Rajasthan', origin: 'Delhi', destination: 'Udaipur', currency: 'INR', timezone: 'Asia/Kolkata',
  start_date: '2026-12-08', end_date: '2026-12-13', mode: 'train' }
const early = '2026-12-01T00:00:00Z'
const joined = '2026-12-11T00:00:00Z'
const dinner = '2026-12-09T13:00:00Z'
type Share = { member_id: string; amount_minor: string; is_committed: boolean; override_by_member_id: string | null; override_reason: string | null }
type Expense = { id: string; version: number; title: string; amount_minor: string; location_name: string | null; location_archived: boolean; shares: Share[] }
type Ledger = { total_minor: string; expenses: Expense[]; balances: { member_id: string; paid_minor: string; share_minor: string; net_minor: string }[] }
let db: PGlite

beforeAll(async () => {
  db = await PGlite.create()
  await db.exec(await readFile(new URL('./auth-stub.sql', import.meta.url), 'utf8'))
  const directory = new URL('../../supabase/migrations/', import.meta.url)
  for (const file of (await readdir(directory)).filter(name => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(file, directory), 'utf8'))
  }
  for (const user of people) await db.query('insert into auth.users(id,email) values ($1,$2)', [user, user+'@example.test'])
}, 30_000)
afterAll(async () => { await db?.close() })

const as = <T>(actor: number | null, sql: string, args: unknown[] = []) => db.transaction(async tx => {
  await tx.exec(actor === null ? 'set local role anon' : 'set local role authenticated')
  if (actor !== null) await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[people[actor]])
  return (await tx.query<{ value: T }>(sql,args)).rows[0]!.value
})

async function fixture() {
  const trip = await as<string>(0,'select public.create_trip($1,$2) value',[randomUUID(),details])
  const roster = [(await db.query<{id:string}>('select id from public.trip_members where trip_id=$1',[trip])).rows[0]!.id]
  await as(0,'select public.update_trip_participation($1,$2,1,$3,null,$4) value',[trip,roster[0],early,'Historical test fixture'])
  for (const idx of [1,2,3]) {
    const from = idx===3 ? joined : early
    const member = await db.query<{id:string}>(
      'insert into public.trip_members(trip_id,user_id,effective_from,joined_at) values($1,$2,$3,$3) returning id',
      [trip,people[idx],from])
    roster.push(member.rows[0]!.id)
  }
  return { trip, roster }
}

const plan = (payer: string, ids: string[], fields = {}) => ({
  title:'Dinner', category:'food', currency:'INR', timezone:'Asia/Kolkata',
  financial:{ amount_minor:'100000', occurred_at:dinner, payer_member_id:payer, split_type:'equal', is_fixed:false,
    participants: ids.map(member_id => ({member_id})), ...fields },
})
const write = (trip: string, change: object | null, actor: number | null = 0, expense: { id: string; version: number } | null = null, request=randomUUID()) =>
  as<{ id: string; version: number }>(actor,'select public.write_trip_expense($1,$2,$3,$4,$5) value',
    [trip,request,expense?.id??null,expense?.version??null,change])
const ledger = (trip: string, actor = 0, filter: object | null = {}) =>
  as<Ledger>(actor,'select public.read_trip_ledger($1,$2) value',[trip,filter])
type Report = {
  name: string; total_minor: string; expense_count: string; fixed_minor: string; baseline_transfers: number
  report_final: boolean; reconciled: boolean; closed_at: string | null; algorithm_version: number
  members: { id:string; name:string; net_minor:string; status:string }[]
  days: { day: string; amount_minor: string }[]
  categories: { category: string; amount_minor: string }[]
  locations: { kind: string; label: string; archived: boolean; amount_minor: string }[]
}
const report = (trip:string, actor:number|null=0) => as<Report>(actor,'select public.read_trip_financials($1) value',[trip])
const close = (trip:string, actor:number|null=0, request=randomUUID()) =>
  as<string>(actor,'select public.close_trip_finances($1,$2)::text value',[trip,request])

function assertReconciles(book: Ledger) {
  const sum = (amounts: string[]) => amounts.reduce((a,b) => a+BigInt(b),0n)
  expect(sum(book.balances.map(b=>b.net_minor))).toBe(0n)
  expect(sum(book.balances.map(b=>b.paid_minor))).toBe(BigInt(book.total_minor))
  expect(sum(book.balances.map(b=>b.share_minor))).toBe(BigInt(book.total_minor))
  for (const expense of book.expenses) expect(sum(expense.shares.map(s=>s.amount_minor))).toBe(BigInt(expense.amount_minor))
}

it('provisions an isolated, editable evaluator demo with the official Rajasthan finances', async () => {
  const open = (actor:number|null, fresh=false, request=randomUUID()) =>
    as<string>(actor,'select public.open_evaluator_demo($1,$2) value',[request,fresh])
  await expect(open(null)).rejects.toMatchObject({code:'42501'})
  const [trip,resume]=await Promise.all([open(0),open(0)])
  expect(resume).toBe(trip)
  const other=await open(1)
  expect(other).not.toBe(trip)
  expect(await report(trip,1)).toBeNull()
  expect(await as(1,'select public.read_trip_route($1) value',[trip])).toBeNull()
  await expect(close(trip,1)).rejects.toMatchObject({code:'42501'})
  await expect(as(0,'select public.create_trip_invite($1,$2,24,1) value',[trip,randomUUID()])).rejects.toMatchObject({code:'22023'})
  const route=await as<{trip:{is_demo:boolean;budget_minor:number};stops:{
    place_name:string;stay_minutes:number;latitude:number;longitude:number
  }[]}>(0,
    'select public.read_trip_route($1) value',[trip])
  expect(route.trip).toMatchObject({is_demo:true,budget_minor:1500000})
  expect(route.stops.map(stop=>stop.place_name)).toEqual(['Delhi','Jaipur','Ajmer','Pushkar','Udaipur'])
  expect(route.stops.map(stop=>[stop.latitude,stop.longitude])).toEqual([
    [28.6139,77.209], [26.9124,75.7873], [26.4499,74.6399], [26.4899,74.5511], [24.5854,73.7125],
  ])
  expect(route.stops.every(stop=>stop.stay_minutes===120)).toBe(true)
  const roster=(await db.query<{id:string;demo_name:string;email:null|string;banned:boolean;example:boolean;join_day:number;effective_day:number}>(
    `select m.id,m.demo_name,u.email,u.banned_until > clock_timestamp() as banned,
      u.raw_app_meta_data->>'tripsplit_example'='true' as example,
      timezone(t.timezone,m.joined_at)::date - t.start_date + 1 as join_day,
      timezone(t.timezone,m.effective_from)::date - t.start_date + 1 as effective_day
      from public.trip_members m join auth.users u on u.id=m.user_id
      join public.trips t on t.id=m.trip_id where m.trip_id=$1 order by demo_name`,[trip])).rows
  expect(roster.filter(person=>person.example).map(person=>[person.demo_name,person.email,person.banned]))
    .toEqual([['Karan',null,true],['Neha',null,true],['Riya',null,true]])
  expect(roster.find(person=>person.demo_name==='Neha')).toMatchObject({join_day:4,effective_day:4})
  const neha=roster.find(person=>person.demo_name==='Neha')!.id
  const aman=roster.find(person=>person.demo_name==='Aman')!.id
  const financials=await report(trip)
  const names=new Map(roster.map(person=>[person.id,person.demo_name]))
  expect(financials).toMatchObject({total_minor:'1260000',fixed_minor:'900000',expense_count:'3',reconciled:true})
  expect(Object.fromEntries(financials.members.map(member=>[member.name,member.net_minor])))
    .toEqual({Aman:'490000',Riya:'-170000',Karan:'-290000',Neha:'-30000'})
  const planResult=settlementPlan(financials.members)
  expect(planResult.transfers.map(transfer=>[names.get(transfer.from),names.get(transfer.to),transfer.amount]).sort())
    .toEqual([['Karan','Aman',290000n],['Neha','Aman',30000n],['Riya','Aman',170000n]])
  const book=await ledger(trip)
  expect(book.expenses.filter(expense=>expense.title!=='Scooter rental').every(expense=>expense.shares.every(share=>share.member_id!==neha))).toBe(true)
  expect(book.expenses.find(expense=>expense.title==='Hotel booking')?.shares.every(share=>share.is_committed)).toBe(true)
  assertReconciles(book)
  const extra=await write(trip,plan(aman,[aman,neha],{amount_minor:'40001',occurred_at:new Date().toISOString()}))
  expect((await ledger(trip)).total_minor).toBe('1300001')
  await write(trip,null,0,extra)
  await close(trip)
  const closed=await report(trip)
  expect(closed).toMatchObject({report_final:true,total_minor:'1260000'})
  await expect(write(trip,plan(aman,[aman],{occurred_at:new Date().toISOString()}))).rejects.toMatchObject({code:'42501'})
  expect(await report(trip)).toEqual(closed)
  const request=randomUUID()
  const fresh=await open(0,true,request)
  expect(fresh).not.toBe(trip)
  expect(await open(0,true,request)).toBe(fresh)
  await expect(open(0,true)).rejects.toMatchObject({code:'54000'})
}, 15000)

it('persists a member’s ₹400.01 equal split and authorizes only the trip’s private updates and activity', async () => {
  const {trip,roster:[admin,member]}=await fixture()
  const topic='trip:'+trip
  const readActivity=(actor:number|null)=>as<{action:string}[]>(actor,'select public.read_trip_activity($1) value',[trip])
  const messages=(actor:number, receiptTopic=topic)=>db.transaction(async tx=>{
    await tx.exec('set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('realtime.topic',$2,true)",[people[actor],receiptTopic])
    return (await tx.query<{payload:{action:string}}>(
      "select event,payload,private from realtime.messages where topic=$1 order by payload->>'action'",[topic])).rows
  })
  const expense=await write(trip,plan(member!,[admin!,member!],{amount_minor:'40001'}),1)
  const book=await ledger(trip)
  expect(book.expenses[0]?.shares.map(share=>share.amount_minor).sort()).toEqual(['20000','20001'])
  expect(book.total_minor).toBe('40001')
  expect(budgetProgress(40001,book.total_minor)?.status).toBe('Budget reached')
  assertReconciles(book)
  expect(settlementPlan((await report(trip)).members).transfers).toHaveLength(1)
  expect(await messages(0)).toContainEqual({event:'trip_updated',payload:{action:'expense_created',actor:member},private:true})
  expect(await messages(1)).toContainEqual({event:'trip_updated',payload:{action:'expense_created',actor:member},private:true})
  expect(await messages(4)).toEqual([])
  expect(await messages(0,'trip:bad-id')).toEqual([])
  expect(await readActivity(4)).toEqual([])
  await expect(readActivity(null)).rejects.toMatchObject({code:'42501'})
  expect(await readActivity(1)).toContainEqual({id:expect.any(String),action:'expense_created',created_at:expect.any(String)})
  await expect(as(1,"insert into realtime.messages values ($1,'broadcast','trip_updated','{}',true) returning event value",[topic]))
    .rejects.toMatchObject({code:'42501'})
  const edited=await write(trip,plan(member!,[admin!,member!],{amount_minor:'40002'}),1,expense)
  expect(budgetProgress(40001,(await ledger(trip)).total_minor)?.overspent).toBe(1n)
  await expect(write(trip,null,1,expense)).rejects.toMatchObject({code:'40001'})
  await write(trip,null,1,edited)
  expect((await ledger(trip)).total_minor).toBe('0')
  expect(budgetProgress(40001,(await ledger(trip)).total_minor)?.remaining).toBe(40001n)
  await close(trip)
  expect(await report(trip,1)).toMatchObject({report_final:true,reconciled:true,total_minor:'0'})
  expect((await messages(1)).map(row=>row.payload.action))
    .toEqual(['expense_created','expense_updated','expense_voided','participation_changed','trip_closed'])
})

it('preserves the official Rajasthan bookings and balances across a late join', async () => {
  const { trip, roster: [aman,riya,karan,neha] } = await fixture()
  const initial = [aman!,riya!,karan!]
  const hotel = await write(trip,{ ...plan(aman!,initial,{amount_minor:'900000',occurred_at:'2026-12-02T10:00:00Z',is_fixed:true}),title:'Hotel booking',category:'stay' })
  const dinnerExpense = await write(trip,plan(riya!,initial,{amount_minor:'240000'}),1)
  const openingStop = (await db.query<{id:string}>('select id from public.route_stops where trip_id=$1 and position=0',[trip])).rows[0]!.id
  const before = (await ledger(trip)).expenses
  await as(0,'select public.set_stop_attendance($1,$2,$3,0,$4) value',[trip,openingStop,neha,'attending'])
  await as(0,'select public.set_stop_attendance($1,$2,$3,0,$4) value',[trip,openingStop,riya,'skipping'])
  await write(trip,{ ...plan(karan!,[...initial,neha!],{amount_minor:'120000',occurred_at:joined}),title:'Scooter rental',category:'transport' },2)
  const book = await ledger(trip,1)
  expect(book.total_minor).toBe('1260000')
  expect(budgetProgress(1500000,book.total_minor)).toMatchObject({remaining:240000n,percent:'84.0%',status:'Approaching budget'})
  for (const id of [hotel.id,dinnerExpense.id]) {
    expect(book.expenses.find(expense=>expense.id===id)?.shares).toEqual(before.find(expense=>expense.id===id)?.shares)
  }
  expect(book.expenses.find(e=>e.id===hotel.id)?.shares.every(s=>s.is_committed)).toBe(true)
  expect(book.expenses.filter(e=>e.title!=='Scooter rental').every(e=>e.shares.every(s=>s.member_id!==neha))).toBe(true)
  expect([aman,riya,karan,neha].map(id=>book.balances.find(b=>b.member_id===id)).map(b=>[b?.paid_minor,b?.share_minor,b?.net_minor]))
    .toEqual([['900000','410000','490000'],['240000','410000','-170000'],['120000','410000','-290000'],['0','30000','-30000']])
  assertReconciles(book)
  const analytics=await report(trip,1)
  expect(analytics.categories).toEqual([{category:'stay',amount_minor:'900000'},
    {category:'food',amount_minor:'240000'},{category:'transport',amount_minor:'120000'}])
  expect(analytics.fixed_minor).toBe('900000')
  expect(analytics.expense_count).toBe('3')
  expect(analytics.reconciled).toBe(true)
  expect(analytics.baseline_transfers).toBe(7)
  const result=settlementPlan(analytics.members)
  expect(result.outstanding).toBe(490000n)
  expect(result.transfers).toHaveLength(3)
  expect(result.transfers).toEqual(expect.arrayContaining([{from:riya,to:aman,amount:170000n},
    {from:karan,to:aman,amount:290000n},{from:neha,to:aman,amount:30000n}]))
  await close(trip)
  expect(await report(trip,1)).toMatchObject({total_minor:'1260000',report_final:true,members:analytics.members})
})

it('buckets all dates in the trip timezone, preserves archived locations, and excludes voids', async () => {
  const {trip,roster:[a,b]}=await fixture()
  expect(await report(trip)).toMatchObject({reconciled:true,total_minor:'0',expense_count:'0',days:[],categories:[],baseline_transfers:0})
  const location=(await db.query<{id:string}>('select id from public.route_stops where trip_id=$1 order by position',[trip])).rows[0]!
  const link=(await db.query<{id:string}>('select id from public.route_legs where trip_id=$1',[trip])).rows[0]!
  await write(trip,{...plan(a!,[b!],{amount_minor:'120',occurred_at:'2026-12-02T20:00:00Z'}),stop_id:location.id})
  await write(trip,{...plan(a!,[b!],{amount_minor:'30',occurred_at:'2026-12-13T21:00:00Z'}),leg_id:link.id})
  await write(trip,plan(b!,[a!],{amount_minor:'10',occurred_at:'2026-12-13T21:00:00Z'}))
  const voided=await write(trip,plan(a!,[b!]))
  await write(trip,null,0,voided)
  await db.query('update public.route_stops set archived_at=now(),position=null where id=$1',[location.id])
  await db.query('update public.route_legs set archived_at=now() where id=$1',[link.id])
  await db.query("update public.trip_members set status='left',effective_until=$1 where id=$2",[dinner,b])
  expect(await report(trip)).toMatchObject({reconciled:true,total_minor:'160',baseline_transfers:2,
    days:[{day:'2026-12-03',amount_minor:'120'},{day:'2026-12-14',amount_minor:'40'}],
    locations:expect.arrayContaining([{kind:'stop',label:'Delhi',archived:true,amount_minor:'120'},
      {kind:'leg',label:'Delhi → Udaipur',archived:true,amount_minor:'30'},
      {kind:'unassigned',label:'No location',archived:false,amount_minor:'10'}].map(item=>expect.objectContaining(item))),
    members:expect.arrayContaining([expect.objectContaining({id:b,net_minor:'-140',status:'Departed'})])})
})

it('locks closure to active admins, keeps one receipt and freezes names, balances, and analytics', async () => {
  const {trip,roster:[a,b]}=await fixture()
  await as(0,'select public.ensure_profile() value')
  await write(trip,plan(a!,[b!]))
  await expect(close(trip,1)).rejects.toMatchObject({code:'42501'})
  await expect(close(trip,null)).rejects.toMatchObject({code:'42501'})
  expect(await report(trip,4)).toBeNull()
  await expect(report(trip,null)).rejects.toMatchObject({code:'42501'})
  const request=randomUUID()
  const [first,repeated]=await Promise.all([close(trip,0,request),close(trip,0,request)])
  expect(first).toBe(repeated)
  await expect(close(trip)).rejects.toMatchObject({code:'40001'})
  const frozen=await report(trip,1)
  expect(frozen).toMatchObject({report_final:true,algorithm_version:1,total_minor:'100000',closed_at:expect.any(String)})
  await as(0,"update public.profiles set display_name='Different name' where id=auth.uid() returning id value")
  expect(await report(trip)).toEqual(frozen)
  expect(await report(trip,4)).toBeNull()
  await expect(as(0,"update public.trip_reports set snapshot='{}' where trip_id=$1 returning trip_id value",[trip])).rejects.toMatchObject({code:'42501'})
  await expect(write(trip,plan(a!,[b!]))).rejects.toMatchObject({code:'42501'})
  await expect(as(0,'select public.update_trip($1,1,$2) value',[trip,details])).rejects.toMatchObject({code:'42501'})
})

it('refuses to close an unreconciled ledger, even if over- and underallocations cancel', async () => {
  const {trip,roster:[a,b]}=await fixture()
  const first=await write(trip,plan(a!,[b!]))
  const second=await write(trip,plan(a!,[b!]))
  await db.query('update public.expense_shares set amount_minor=amount_minor+case when expense_id=$1 then 1 else -1 end where expense_id in ($1,$2)',[first.id,second.id])
  expect((await report(trip)).reconciled).toBe(false)
  await expect(close(trip)).rejects.toMatchObject({code:'22023'})
  expect(await report(trip)).toMatchObject({report_final:false,closed_at:null})
})

it('allocates remainder by UUID and stores zero shares without counting an excluded payer', async () => {
  const { trip, roster } = await fixture()
  const shared = roster.slice(0,3).sort()
  await write(trip,plan(roster[0]!,[...shared].reverse()))
  const book=await ledger(trip)
  expect(book.expenses[0]!.shares.map(s=>[s.member_id,s.amount_minor])).toEqual(shared.map((id,i)=>[id,i===0?'33334':'33333']))
  const small = await write(trip,plan(roster[0]!,shared.filter(id=>id!==roster[0]),{amount_minor:'1'}))
  expect((await ledger(trip)).expenses.find(e=>e.id===small.id)!.shares.map(s=>s.amount_minor)).toEqual(['1','0'])
  assertReconciles(await ledger(trip))
})

it('validates exact allocations, amount encoding, participant uniqueness and same-trip relations', async () => {
  const { trip, roster } = await fixture()
  const other = await fixture()
  const [payer,second] = roster as [string,string]
  const participants = [{member_id:payer,amount_minor:'500'},{member_id:second,amount_minor:'500'}]
  const valid = plan(payer,[],{split_type:'exact',amount_minor:'1000',participants})
  for (const bad of [
    plan(payer,[]), plan(payer,[payer,payer]), plan(other.roster[0]!,[payer]),plan(payer,[other.roster[1]!]),
    plan(payer,[payer],{amount_minor:'1.00'}),plan(payer,[payer],{amount_minor:0}),
    plan(payer,[payer],{amount_minor:'0'}),plan(payer,[payer],{amount_minor:'-3'}),
    plan(payer,[payer],{amount_minor:'9007199254740992'}),
    {...valid,financial:{...valid.financial,amount_minor:'1001'}},
    {...valid,financial:{...valid.financial,participants:[{member_id:payer,amount_minor:'-3'}]}},
  ]) await expect(write(trip,bad)).rejects.toMatchObject({code:'22023'})
  expect((await ledger(trip)).total_minor).toBe('0')
  await write(trip,valid)
  assertReconciles(await ledger(trip))
})

it('honors effective boundaries and keeps historical payer and allocation records after departure', async () => {
  const { trip, roster:[a,b,c,d] } = await fixture()
  await expect(write(trip,plan(a!,[d!]))).rejects.toMatchObject({code:'22023'})
  await write(trip,plan(a!,[d!],{occurred_at:joined}))
  await db.query("update public.trip_members set effective_until='2099-01-01' where id=$1",[c])
  const record = await write(trip,plan(b!,[c!]))
  await db.query("update public.trip_members set status='left',effective_until=$1 where id in ($2,$3)",[dinner,b,c])
  await expect(write(trip,plan(a!,[c!]))).rejects.toMatchObject({code:'22023'})
  await write(trip,plan(b!,[c!],{occurred_at:'2026-12-09T12:59:59Z'}))
  const old = (await ledger(trip)).expenses.find(e=>e.id===record.id)!
  const edited = await write(trip,{title:'Saved dinner', category:'food', currency:'INR', timezone:'Asia/Kolkata'},0,record)
  expect((await ledger(trip)).expenses.find(e=>e.id===record.id)!.shares).toEqual(old.shares)
  await expect(write(trip,plan(a!,[c!],{occurred_at:joined}),0,edited)).rejects.toMatchObject({code:'22023'})
  expect((await ledger(trip,1)).total_minor).toBe('300000')
})

it('requires an explicit administrator override even for fixed bookings and audits the author', async () => {
  const { trip, roster:[a,b,,d] } = await fixture()
  const booking = plan(b!,[],{ is_fixed:true, participants:[{member_id:d,override_reason:'Confirmed hotel booking'}] })
  await expect(write(trip,plan(a!,[d!],{is_fixed:true}))).rejects.toMatchObject({code:'22023'})
  await expect(write(trip,booking,1)).rejects.toMatchObject({code:'42501'})
  await write(trip,booking)
  expect((await ledger(trip)).expenses[0]!.shares[0]).toMatchObject({member_id:d,is_committed:true,
    override_by_member_id:a,override_reason:'Confirmed hotel booking'})
})

it('permits only active authors or admins and separates concurrent creates, conflicts, retries, and voids', async () => {
  const { trip, roster:[a,b] } = await fixture()
  const draft = plan(b!,[a!])
  const request = randomUUID()
  const [one,two] = await Promise.all([write(trip,draft,1,null,request),write(trip,draft)])
  expect(one.id).not.toBe(two.id)
  expect(await write(trip,draft,1,null,request)).toEqual(one)
  await expect(write(trip,{...draft,title:'New title'},1,null,request)).rejects.toMatchObject({code:'22023'})
  await expect(write(trip,null,1,two)).rejects.toMatchObject({code:'42501'})
  await expect(write(trip,draft,4)).rejects.toMatchObject({code:'42501'})
  await expect(write(trip,draft,null)).rejects.toMatchObject({code:'42501'})
  expect(await ledger(trip,4)).toBeNull()
  await expect(as(1,"delete from public.expenses where trip_id=$1 returning id value",[trip])).rejects.toMatchObject({code:'42501'})
  const updated = await write(trip,plan(a!,[b!],{amount_minor:'250000'}),1,one)
  await expect(write(trip,null,1,one)).rejects.toMatchObject({code:'40001'})
  expect((await ledger(trip)).total_minor).toBe('350000')
  const deleteId = randomUUID()
  expect(await write(trip,null,1,updated,deleteId)).toEqual(await write(trip,null,1,updated,deleteId))
  const book=await ledger(trip)
  expect(book.total_minor).toBe('100000')
  assertReconciles(book)
  await db.query("update public.trip_members set status='left',effective_until=$1 where id=$2",[dinner,b])
  await expect(write(trip,draft,1)).rejects.toMatchObject({code:'42501'})
  await db.query("update public.trips set status='closed',closed_at=now(),closed_by_member_id=$1 where id=$2",[a,trip])
  await expect(write(trip,null,0,two)).rejects.toMatchObject({code:'42501'})
})

it('preserves archived locations and filters by active location without accepting foreign links', async () => {
  const { trip, roster } = await fixture()
  const other = await fixture()
  const locations = async (tripId: string) => (await db.query<{id:string}>('select id from public.route_stops where trip_id=$1 order by position',[tripId])).rows
  const [stop] = await locations(trip)
  const [foreign] = await locations(other.trip)
  const details = {...plan(roster[0]!,[roster[0]!]),stop_id:stop!.id}
  const saved = await write(trip,details)
  const [{id:leg}] = (await db.query<{id:string}>('select id from public.route_legs where trip_id=$1',[trip])).rows as [{id:string}]
  const transport = await write(trip,{...plan(roster[0]!,[roster[0]!]),title:'Train fare',category:'transport',leg_id:leg})
  expect((await ledger(trip,0,{stop:stop!.id,search:'DINN',category:'food'})).expenses[0]!.id).toBe(saved.id)
  expect((await ledger(trip,0,{stop:stop!.id,category:'transport'})).expenses[0]!.id).toBe(transport.id)
  await expect(write(trip,{...details,stop_id:foreign!.id})).rejects.toMatchObject({code:'22023'})
  await db.query('update public.route_stops set archived_at=now(),position=null where id=$1',[stop!.id])
  await expect(write(trip,details)).rejects.toMatchObject({code:'22023'})
  await write(trip,{...details,title:'Historic dinner'},0,saved)
  expect((await ledger(trip)).expenses.find(expense=>expense.id===saved.id)).toMatchObject({location_name:'Delhi',location_archived:true})
})

it('rolls back a failure at allocation insertion and locks currency after a void', async () => {
  const { trip, roster:[a] } = await fixture()
  const request = randomUUID()
  const draft = plan(a!,[a!],{amount_minor:'13'})
  await db.exec(`create function tripsplit_private.fail_test_share() returns trigger language plpgsql as $$
    begin
      if new.amount_minor=13 then raise exception using errcode='23514',message='Test allocation failure'; end if;
      return new;
    end $$;
    create trigger fail_test_share before insert on public.expense_shares
      for each row execute function tripsplit_private.fail_test_share();`)
  try {
    await expect(write(trip,draft,0,null,request)).rejects.toMatchObject({code:'23514'})
    expect((await ledger(trip)).expenses).toEqual([])
    expect((await db.query('select result from tripsplit_private.mutation_requests where request_id=$1',[request])).rows).toEqual([])
  } finally {
    await db.exec('drop trigger fail_test_share on public.expense_shares; drop function tripsplit_private.fail_test_share();')
  }
  const expense = await write(trip,draft,0,null,request)
  await write(trip,null,0,expense)
  await expect(as(0,'select public.update_trip($1,1,$2) value',[trip,{...details,currency:'USD'}]))
    .rejects.toMatchObject({code:'23514'})
  expect((await ledger(trip)).total_minor).toBe('0')
})

it('aggregates safely past JavaScript integer limits and rejects a write that would overflow the ledger limit', async () => {
  const { trip, roster:[a] } = await fixture()
  await db.query(`with inserted as (
    insert into public.expenses(trip_id,title,category,amount_minor,occurred_at,payer_member_id,created_by_member_id,split_type)
      select $1,'Seed','other',9007199254740991,now(),$2,$2,'equal' from generate_series(1,1024) returning *
    ) insert into public.expense_shares(trip_id,expense_id,member_id,amount_minor)
      select trip_id,id,payer_member_id,amount_minor from inserted`,[trip,a])
  const book = await ledger(trip,0,null)
  expect(book.total_minor).toBe('9223372036854774784')
  expect(book.expenses).toEqual([])
  assertReconciles(book)
  await expect(write(trip,plan(a!,[a!],{amount_minor:'1024'}))).rejects.toMatchObject({code:'22023'})
  expect((await ledger(trip)).total_minor).toBe(book.total_minor)
})

it('reconciles randomized equal and exact edits after failed writes and voids', async () => {
  const { trip, roster } = await fixture()
  let seed=149
  const roll=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed}
  for (let i=0;i<24;i++) {
    const [payer]=roster.slice(roll()%3)
    const eligible=roster.slice(0,1+roll()%3)
    const amounts=eligible.map(member_id=>({member_id,amount_minor:String(1+roll()%10000)}))
    const total=amounts.reduce((a,b)=>a+BigInt(b.amount_minor),0n)
    const change=i%2?plan(payer!,[],{amount_minor:String(total),split_type:'exact',participants:amounts})
      :plan(payer!,eligible,{amount_minor:String(total)})
    const created=await write(trip,change)
    await expect(write(trip,plan(payer!,[]),0,created)).rejects.toMatchObject({code:'22023'})
    if (i%4===0) await write(trip,null,0,created)
    assertReconciles(await ledger(trip))
  }
})
