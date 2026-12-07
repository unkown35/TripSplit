import { expect, it } from 'vitest'
import { equalShares, formatMinor, maxExpenseMinor, minorInput, parseMinor } from './money'

it('parses and formats zero-, two-, and three-place currencies with exact decimal digits', () => {
  expect(parseMinor('1200', 'JPY')).toBe(1200n)
  expect(parseMinor('1200.09', 'INR')).toBe(120009n)
  expect(parseMinor('1200.009', 'KWD')).toBe(1200009n)
  expect(minorInput(maxExpenseMinor, 'USD')).toBe('90071992547409.91')
  expect(formatMinor('900719925474099199', 'INR')).toMatch(/\.99$/)
  expect(formatMinor('-1','KWD')).toContain('-')
  expect(formatMinor('-1','KWD')).toMatch(/0\.001/)
  expect(() => parseMinor('1.001','INR')).toThrow(/decimal/)
  expect(() => parseMinor('1.0','VND')).toThrow(/whole/)
  expect(() => parseMinor('1.0000','KWD')).toThrow(/decimal/)
  for (const invalid of ['-1','0','1e2','1,100','12.','90071992547409.92']) {
    expect(() => parseMinor(invalid,'INR')).toThrow()
  }
  expect(parseMinor('0','INR',true)).toBe(0n)
})

it('allocates integer remainders identically across reordered inputs and randomized totals', () => {
  expect([...equalShares(100000n, ['c','b','a']).values()]).toEqual([33334n,33333n,33333n])
  expect([...equalShares(1n, ['c','b','a']).values()]).toEqual([1n,0n,0n])
  expect(() => equalShares(100n, ['a','a'])).toThrow(/once/)
  expect(() => equalShares(100n, [])).toThrow(/at least one/)
  let seed=118
  for (let i=0;i<300;i++) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const ids=Array.from({length:1+seed%60},(_,index)=>String(index).padStart(2,'0'))
    const total=BigInt(seed)*2097151n+1n
    const split=equalShares(total,ids)
    const values=[...split.values()]
    expect(values.reduce((sum,value)=>sum+value,0n)).toBe(total)
    expect(values[0]!-values.at(-1)!).toBeLessThanOrEqual(1n)
    expect(equalShares(total,[...ids].reverse())).toEqual(split)
  }
})
