import { expect, it } from 'vitest'
import { budgetProgress } from './budget'

it('checks exact budget thresholds and renders zero or unset budgets without dividing by zero', () => {
  expect(budgetProgress(null,'40001')).toBeNull()
  expect(budgetProgress(0,'0')).toMatchObject({percent:null,progress:null,status:'Budget reached'})
  expect(budgetProgress(0,'40001')).toMatchObject({overspent:40001n,percent:null,status:'Over budget'})
  expect(budgetProgress(10000,'7999')).toMatchObject({remaining:2001n,status:'Within budget'})
  expect(budgetProgress(10000,'8000')).toMatchObject({remaining:2000n,percent:'80.0%',progress:800,status:'Approaching budget'})
  expect(budgetProgress(10000,'10000')).toMatchObject({remaining:0n,percent:'100.0%',status:'Budget reached'})
  expect(budgetProgress(10000,'10425')).toMatchObject({overspent:425n,percent:'104.3%',progress:1000,status:'Over budget'})
  expect(budgetProgress(1,'9223372036854775807')).toMatchObject({overspent:9223372036854775806n,progress:1000})
})
