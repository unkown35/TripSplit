import { expect, it } from 'vitest'
import { settlementPlan } from './settlement'

const balances=(values: bigint[])=>values.map((net,i)=>({id:String.fromCharCode(65+i),net_minor:String(net)}))
const solve=(...values: bigint[])=>settlementPlan(balances(values))

// Independent exhaustive reference: enumerate recipients for the first outstanding position.
function oracle(amounts: number[]): number {
  const first=amounts.findIndex(value=>value!==0)
  if (first<0) return 0
  const head=amounts[first]!
  let best=Infinity
  for (let i=first+1;i<amounts.length;i++) {
    const peer=amounts[i]!
    if (head*peer>=0) continue
    const next=[...amounts]
    next[first]=0
    next[i]=head+peer
    best=Math.min(best,1+oracle(next))
  }
  return best
}

it('matches the known greedy counterexample with four exact transfers', () => {
  expect(solve(8n,7n,5n,-10n,-8n,-2n)).toMatchObject({method:'exact',outstanding:20n,transfers:{length:4}})
})

it('handles zero balances, single-sided groups, independent groups and indivisible minor units', () => {
  expect(solve(0n,0n,0n)).toEqual({method:'exact',outstanding:0n,transfers:[]})
  expect(solve(-1n,1n).transfers).toEqual([{from:'A',to:'B',amount:1n}])
  expect(solve(-1n,-3n,4n).transfers).toHaveLength(2)
  expect(solve(3n,5n,-8n).transfers).toHaveLength(2)
  expect(solve(-7n,7n,-5n,5n,-2n,2n).transfers).toHaveLength(3)
  expect(solve(-5n,-5n,5n,5n).transfers).toHaveLength(2)
})

it('rejects nonreconciling, duplicate, and noninteger inputs', () => {
  expect(()=>solve(4n,-3n)).toThrow(/zero/)
  expect(()=>settlementPlan([{id:'a',net_minor:'0'},{id:'a',net_minor:'0'}])).toThrow(/unique/)
  expect(()=>settlementPlan([{id:'a',net_minor:'2.2'}])).toThrow(/integer/)
})

it('keeps 16 exact and labels 17 and larger groups heuristic', () => {
  const group=Array.from({length:8},(_,i)=>[BigInt(i+1),-BigInt(i+1)]).flat()
  expect(solve(...group)).toMatchObject({method:'exact',transfers:{length:8}})
  expect(solve(...group.slice(0,15),-4n,-4n)).toMatchObject({method:'heuristic',outstanding:36n})
  const count=Array.from({length:58},()=>1n)
  expect(solve(...count,-58n).transfers).toHaveLength(58)
})

it('preserves large signed amounts exactly and reconciles every received and paid amount', () => {
  const amount=9_223_372_036_854_775_807n
  const plan=solve(-amount,amount-3n,3n)
  expect(plan.outstanding).toBe(amount)
  expect(plan.transfers.reduce((sum,transfer)=>sum+transfer.amount,0n)).toBe(amount)
  expect(plan.transfers.map(transfer=>transfer.amount)).toEqual([amount-3n,3n])
})

it('agrees with an exhaustive oracle for 220 randomized small ledgers with deterministic replay', () => {
  let seed=342
  const random=(count:number)=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return (seed>>>12)%count }
  for(let i=0;i<220;i++){
    const raw=Array.from({length:1+random(6)},()=>random(19)-9)
    raw.push(-raw.reduce((sum,n)=>sum+n,0))
    const people=balances(raw.map(BigInt))
    const result=settlementPlan(people)
    expect(result.transfers).toHaveLength(oracle(raw))
    expect(settlementPlan([...people].reverse())).toEqual(result)
    const amounts=new Map(people.map(p=>[p.id,BigInt(p.net_minor)]))
    for(const payment of result.transfers) {
      expect(payment.from).not.toBe(payment.to)
      expect(payment.amount).toBeGreaterThan(0n)
      amounts.set(payment.from,amounts.get(payment.from)!+payment.amount)
      amounts.set(payment.to,amounts.get(payment.to)!-payment.amount)
    }
    expect([...amounts.values()].every(value=>value===0n)).toBe(true)
  }
})
