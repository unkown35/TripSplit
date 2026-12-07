export type NetBalance = { id: string; net_minor: string }
export type Transfer = { from: string; to: string; amount: bigint }
type Position = { id: string; net: bigint }

function match(people: Position[]): Transfer[] {
  const debtors = people.filter(person => person.net<0n).map(person => ({ id:person.id, left:-person.net }))
  const creditors = people.filter(person => person.net>0n).map(person => ({ id:person.id, left:person.net }))
  const largestFirst = (a: {left:bigint}, b: {left:bigint}) => a.left===b.left ? 0 : a.left>b.left ? -1 : 1
  debtors.sort(largestFirst)
  creditors.sort(largestFirst)
  const result: Transfer[] = []
  let i=0, j=0
  while (i<debtors.length && j<creditors.length) {
    const d=debtors[i]!, c=creditors[j]!
    const amount=d.left<c.left ? d.left : c.left
    result.push({from:d.id,to:c.id,amount})
    d.left-=amount
    c.left-=amount
    if (d.left===0n) i++
    if (c.left===0n) j++
  }
  return result
}

function exact(people: Position[]) {
  const size=1<<people.length
  const sums=Array<bigint>(size).fill(0n)
  const groups=new Uint8Array(size)
  const chosen=new Uint16Array(size)
  // Removing the last member leaves a smaller prefix. Add a boundary when the current prefix sums to zero.
  for (let mask=1;mask<size;mask++) {
    const first=mask&-mask
    sums[mask]=sums[mask^first]!+people[31-Math.clz32(first)]!.net
    let best=-1
    for (let remaining=mask;remaining!==0;remaining&=remaining-1) {
      const bit=remaining&-remaining
      const count=groups[mask^bit]!
      if (count>best) { best=count; chosen[mask]=bit }
    }
    groups[mask]=best+(sums[mask]===0n?1:0)
  }
  const ordering: Position[]=[]
  for (let mask=size-1;mask!==0;mask^=chosen[mask]!) ordering.push(people[31-Math.clz32(chosen[mask]!)]!)
  ordering.reverse()
  const result: Transfer[]=[]
  let start=0, sum=0n
  for (let end=0;end<ordering.length;end++) {
    sum+=ordering[end]!.net
    if (sum===0n) {
      result.push(...match(ordering.slice(start,end+1)))
      start=end+1
    }
  }
  if (result.length!==people.length-groups[size-1]!) throw new Error('Settlement did not reach the computed minimum.')
  return result
}

export function verifyTransfers(balances: Position[], transfers: Transfer[]) {
  const remain=new Map(balances.map(person=>[person.id,person.net]))
  for (const item of transfers) {
    const payer=remain.get(item.from), recipient=remain.get(item.to)
    if (item.amount<=0n || item.from===item.to || payer===undefined || recipient===undefined ||
      payer > -item.amount || recipient < item.amount) throw new Error('Settlement contains an invalid transfer.')
    remain.set(item.from,payer+item.amount)
    remain.set(item.to,recipient-item.amount)
  }
  if ([...remain.values()].some(amount=>amount!==0n)) throw new Error('Settlement does not reconcile all balances.')
}

// Keep version 1 available when introducing a future algorithm so finalized reports stay reproducible.
export function settlementPlan(balances: NetBalance[], algorithmVersion=1) {
  if (algorithmVersion!==1) throw new Error('This report uses an unsupported settlement version.')
  if (new Set(balances.map(person=>person.id)).size!==balances.length) throw new Error('Settlement member IDs must be unique.')
  const people=balances.map(({id,net_minor}) => {
    if (!/^-?(0|[1-9]\d*)$/.test(net_minor)) throw new Error('Settlement requires integer minor units.')
    return {id,net:BigInt(net_minor)}
  }).filter(person=>person.net!==0n).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
  if (people.reduce((sum,person)=>sum+person.net,0n)!==0n) throw new Error('Settlement balances must add up to zero.')
  const optimal=people.length<=16
  const transfers=optimal?exact(people):match(people)
  verifyTransfers(people,transfers)
  return {
    method: optimal ? 'exact' as const : 'heuristic' as const,
    transfers,
    outstanding: people.reduce((sum,person)=>person.net>0n?sum+person.net:sum,0n),
  }
}
