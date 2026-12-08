import { Link } from 'react-router'
import { formatMinor } from '../../lib/money'
import type { Currency } from '../trips/data'
import { ActionLink } from '../../components/ui/ActionLink'
import { useTrip } from '../trips/trip-context'
import { expenseTime, useTripLedger } from './ledger'
import { budgetProgress } from './budget'
import type { Balance } from './ledger'
import './expenses.css'

const recent = { recent: true }

export function BalanceDetails({ balance, currency }: { balance: Balance; currency: Currency }) {
  const net = BigInt(balance.net_minor)
  return <dl className="expense-balance">
    <div><dt>Paid</dt><dd>{formatMinor(balance.paid_minor,currency)}</dd></div>
    <div><dt>Personal share</dt><dd>{formatMinor(balance.share_minor,currency)}</dd></div>
    <div><dt>{net>0n ? 'To receive' : net<0n ? 'To pay' : 'No outstanding balance'}</dt>
      <dd>{formatMinor(net<0n ? -net : net,currency)}</dd></div>
  </dl>
}

export function LedgerOverview({ travellerCount }: { travellerCount: number }) {
  const { trip, viewerId, canEditRoute, canManage } = useTrip()
  const { response, refresh } = useTripLedger(trip.id,recent)
  const base = `/trips/${trip.id}/expenses`
  if (response?.status==='ready' && response.data===null) return null
  const book = response?.status==='ready' ? response.data : undefined
  const balance = book?.balances.find(item => item.member_id===viewerId)
  const net = balance && BigInt(balance.net_minor)
  const budget = book && budgetProgress(trip.budget_minor, book.total_minor)
  return <section className="trip-panel">
    <div className="trip-section-head">
      <div><h2>{trip.status === 'closed' ? 'Final finances' : 'Trip finances'}</h2>
        <p className="trip-muted">{travellerCount} {travellerCount === 1 ? 'traveller' : 'travellers'}</p></div>
      {book && canEditRoute && <ActionLink to={base+'?new=1'}>Add expense</ActionLink>}
    </div>
    {!response && <p role="status">Loading balances…</p>}
    {response?.status==='error' && <div role="alert"><p>{response.message}</p><button type="button" onClick={refresh}>Retry balances</button></div>}
    {book && <>
      <dl className="trip-overview-metrics">
        <div><dt>Total expenses</dt><dd>{formatMinor(book.total_minor,trip.currency)}</dd></div>
        {balance && net !== undefined && <>
          <div><dt>Your share</dt><dd>{formatMinor(balance.share_minor,trip.currency)}</dd></div>
          <div><dt>{net > 0n ? 'You receive' : net < 0n ? 'You pay' : 'Net balance'}</dt><dd>{formatMinor(net < 0n ? -net : net,trip.currency)}</dd></div>
        </>}
        <div><dt>{budget?.overspent ? 'Over budget' : 'Budget remaining'}</dt>
          <dd>{budget ? formatMinor(budget.overspent || budget.remaining,trip.currency) : 'Not set'}</dd></div>
      </dl>
      <section aria-label="Trip budget" className="trip-budget" data-budget={budget?.status}>
        <div className="trip-section-head">
          <h3>Trip budget</h3>
          {canManage && <Link to={`/trips/${trip.id}/settings`}>{budget ? 'Edit budget' : 'Set budget'}</Link>}
        </div>
        {budget ? <>
          <p className="budget-caption"><strong>{budget.status}</strong> · {budget.percent ? `${budget.percent} used` : 'Zero budget'} · {formatMinor(budget.budget,trip.currency)} planned</p>
          {budget.progress !== null && <progress aria-label="Budget used" aria-valuetext={budget.percent ?? undefined} max={1000} value={budget.progress} />}
        </> : <p className="trip-muted">No budget set for this trip.</p>}
      </section>
      <div className="overview-finance-links">
        <Link to={base}>View expenses</Link>
        <Link to={`/trips/${trip.id}/analytics`}>{trip.status === 'closed' ? 'View final report' : 'View analytics'}</Link>
        <Link to={`/trips/${trip.id}/settlement`}>View settlement</Link>
      </div>
      {!!book.expenses.length && <details className="overview-recent"><summary>Recent expenses</summary><ul className="expense-recent">{book.expenses.map(expense =>
        <li key={expense.id}><span>{expense.title} <small>{expenseTime(expense.occurred_at,trip.timezone)}</small></span><strong>{formatMinor(expense.amount_minor,trip.currency)}</strong></li>
      )}</ul></details>}
    </>}
  </section>
}
