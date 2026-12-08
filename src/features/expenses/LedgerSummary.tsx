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

export function LedgerOverview() {
  const { trip, viewerId, canEditRoute, canManage } = useTrip()
  const { response, refresh } = useTripLedger(trip.id,recent)
  const base = `/trips/${trip.id}/expenses`
  if (response?.status==='ready' && response.data===null) return null
  const book = response?.status==='ready' ? response.data : undefined
  const balance = book?.balances.find(item => item.member_id===viewerId)
  const budget = book && budgetProgress(trip.budget_minor, book.total_minor)
  return <section className="trip-panel">
    <div className="trip-section-head">
      <h2>Trip expenses</h2>
      {book && canEditRoute && <ActionLink to={base+'?new=1'}>Add expense</ActionLink>}
    </div>
    {!response && <p role="status">Loading balances…</p>}
    {response?.status==='error' && <div role="alert"><p>{response.message}</p><button type="button" onClick={refresh}>Retry balances</button></div>}
    {book && <>
      <div className="expense-summary"><div><span>Total expenses</span><strong>{formatMinor(book.total_minor,trip.currency)}</strong></div>
        {balance && <BalanceDetails balance={balance} currency={trip.currency} />}</div>
      <section aria-label="Trip budget" className="trip-budget">
        <div className="trip-section-head">
          <h3>Trip budget</h3>
          {canManage && <Link to={`/trips/${trip.id}/settings`}>{budget ? 'Edit budget' : 'Set budget'}</Link>}
        </div>
        {budget ? <>
          <p className="trip-tag" data-budget={budget.status}>{budget.status}</p>
          {budget.progress !== null && <progress aria-label="Budget used" max={1000} value={budget.progress} />}
          <dl className="expense-balance">
            <div><dt>Planned</dt><dd>{formatMinor(budget.budget,trip.currency)}</dd></div>
            <div><dt>Used</dt><dd>{budget.percent ?? 'Percentage unavailable for zero budget'}</dd></div>
            <div><dt>{budget.overspent ? 'Overspent' : 'Remaining'}</dt><dd>{formatMinor(budget.overspent || budget.remaining,trip.currency)}</dd></div>
          </dl>
        </> : <p className="trip-muted">No budget set for this trip.</p>}
      </section>
      {!!book.expenses.length && <><h3>Recent expenses</h3><ul className="expense-recent">{book.expenses.map(expense =>
        <li key={expense.id}><span>{expense.title} <small>{expenseTime(expense.occurred_at,trip.timezone)}</small></span><strong>{formatMinor(expense.amount_minor,trip.currency)}</strong></li>
      )}</ul></>}
      <Link className="action-link action-link--secondary" to={base}>View expenses</Link>
    </>}
  </section>
}
