import { BedDouble, Bike, Compass, Ellipsis, Plus, ReceiptText, ShoppingBag, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { formatMinor } from '../../lib/money'
import { result, tripClient } from '../trips/data'
import { useMutationId, useTripAction } from '../trips/requests'
import { useTrip } from '../trips/trip-context'
import { useTripRefresh } from '../trips/trip-queries'
import { modes } from '../trips/trip-input'
import { ExpenseForm } from './ExpenseForm'
import { categories, expenseTime, useTripLedger } from './ledger'
import type { Expense } from './ledger'
import { BalanceDetails } from './LedgerSummary'
import './expenses.css'

const icons = { stay: BedDouble, food: Utensils, transport: Bike, activities: Compass, shopping: ShoppingBag, other: Ellipsis }
const pageSize = 25

function ExpenseCard({ expense, edit, remove }: { expense: Expense; edit?: () => void; remove?: () => void }) {
  const { members, trip } = useTrip()
  const people = new Map(members.map(person => [person.id,person.displayName]))
  const Icon = icons[expense.category]
  return <li className="expense-card">
    <details>
      <summary>
        <span className="expense-icon"><Icon size={20} aria-hidden="true" /></span>
        <span className="expense-description">
          <strong>{expense.title}</strong>
          <span>{categories[expense.category]} · {expenseTime(expense.occurred_at,trip.timezone)} · Paid by {people.get(expense.payer_member_id) ?? 'Traveller'}</span>
        </span>
        <strong>{formatMinor(expense.amount_minor,trip.currency)}</strong>
      </summary>
      <div className="expense-detail">
        <p>{expense.split_type==='equal' ? 'Equal split' : 'Exact split'}{expense.is_fixed && ' · Fixed cost'}</p>
        {expense.location_name && <p>{expense.location_name}{expense.location_mode && ` · ${modes[expense.location_mode]}`}{expense.location_archived && ' · Archived location'}</p>}
        {expense.notes && <p className="expense-notes">{expense.notes}</p>}
        <p className="trip-muted">Recorded {expenseTime(expense.created_at,trip.timezone)} by {people.get(expense.created_by_member_id) ?? 'Traveller'}</p>
        <ul className="expense-shares" aria-label="Saved allocations">
          {expense.shares.map(share => <li key={share.member_id}>
            <span>{people.get(share.member_id) ?? 'Traveller'}</span><strong>{formatMinor(share.amount_minor,trip.currency)}</strong>
            {share.is_committed && <small>Fixed-cost commitment</small>}
            {share.override_reason && <small>Override by {people.get(share.override_by_member_id ?? '') ?? 'Administrator'} · {share.override_reason}</small>}
          </li>)}
        </ul>
        {edit && remove && <div className="expense-actions">
          <button className="action-link action-link--secondary" type="button" onClick={edit}>Edit expense</button>
          <button className="action-link action-link--secondary" type="button" onClick={remove}>Delete expense</button>
        </div>}
      </div>
    </details>
  </li>
}

function ConfirmDelete({ expense, close, saved }: { expense: Expense; close: () => void; saved: (text: string) => void }) {
  const { trip, canEditRoute } = useTrip()
  const action = useTripAction()
  const request = useMutationId()
  return <section className="trip-panel" aria-label="Confirm expense deletion">
    <h2>Delete {expense.title}?</h2>
    <p className="trip-muted">This removes the expense and its shares from current balances. The audit history is retained.</p>
    {action.error && <p className="auth-notice auth-notice--error" role="alert">{action.error}</p>}
    <div className="expense-actions">
      <button className="action-link action-link--secondary" type="button" disabled={action.pending} onClick={close}>Cancel</button>
      <button className="action-link action-link--primary" type="button" disabled={action.pending || !canEditRoute} onClick={() => {
        void action.run(async () => {
          const payload = { p_trip: trip.id, p_expense: expense.id, p_version: expense.version, p_change: null }
          result(await tripClient().rpc('write_trip_expense',{...payload,p_request:request.forInput(payload)}))
          saved('Expense deleted. Balances updated.')
        })
      }}>Confirm deletion</button>
    </div>
  </section>
}

export default function ExpensesPage() {
  const { trip, stops, canManage, canEditRoute, viewerId } = useTrip()
  const [query, setQuery] = useSearchParams()
  const [edit, setEdit] = useState<Expense>()
  const [deleting, setDeleting] = useState<Expense>()
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState({search:'',category:'',stop:'',offset:0})
  const serverFilter = useMemo(() => ({
    search: filter.search.trim() || null, category: filter.category || null, stop: filter.stop || null, offset: filter.offset,
  }),[filter])
  const { response, refresh } = useTripLedger(trip.id,serverFilter)
  const refreshTrip = useTripRefresh(trip.id)
  const book = response?.status==='ready' ? response.data : undefined
  const createRequested = query.get('new') === '1'
  const [createStarted, setCreateStarted] = useState(false)
  if (createRequested && canEditRoute && book && !createStarted) setCreateStarted(true)
  if (!createRequested && createStarted) setCreateStarted(false)
  const creating = createRequested && (canEditRoute || createStarted)
  const closeForm = () => {
    setEdit(undefined)
    setDeleting(undefined)
    if (creating) setQuery({}, { replace:true })
  }
  const close = () => {
    closeForm()
    refresh()
  }
  const saved = (text: string) => {
    setMessage(text)
    setFilter(current => ({ ...current, offset: 0 }))
    closeForm()
    refreshTrip()
  }
  const base = `/trips/${trip.id}/expenses`
  const yours = book?.balances.find(balance => balance.member_id===viewerId)

  if (edit || (creating && book)) return <ExpenseForm key={edit?.id ?? 'new'} expense={edit} close={close} saved={saved} />
  if (deleting) return <ConfirmDelete expense={deleting} close={close} saved={saved} />
  return <section className="trip-panel expense-panel">
    <div className="trip-section-head">
      <h2><ReceiptText size={21} aria-hidden="true" /> Expenses</h2>
      {canEditRoute && book && <ActionLink to={base+'?new=1'}><Plus size={18} aria-hidden="true" /> Add expense</ActionLink>}
    </div>
    {message && <p className="auth-notice" role="status">{message}</p>}
    <div className="expense-summary">
      {book && <>
        <div><span>Total expenses</span><strong>{formatMinor(book.total_minor,trip.currency)}</strong></div>
        {yours && <BalanceDetails balance={yours} currency={trip.currency} />}
      </>}
    </div>
    {book !== null && <div className="expense-filters">
        <label className="trip-field">Search expenses<input type="search" maxLength={180} value={filter.search}
          onChange={event => setFilter({...filter,search:event.target.value,offset:0})} /></label>
        <label className="trip-field">Category<select value={filter.category} onChange={event => setFilter({...filter,category:event.target.value,offset:0})}>
          <option value="">All categories</option>
          {Object.entries(categories).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="trip-field">Destination<select value={filter.stop} onChange={event => setFilter({...filter,stop:event.target.value,offset:0})}>
          <option value="">All destinations</option>
          {stops.map(stop => <option key={stop.id} value={stop.id}>{stop.place_name}</option>)}
        </select></label>
    </div>}
    {!response && <p role="status">Loading expenses…</p>}
    {response?.status==='error' && <div className="auth-notice auth-notice--error" role="alert">
      <p>{response.message}</p><button type="button" className="action-link action-link--secondary" onClick={refresh}>Retry ledger</button>
    </div>}
    {book === null && <p role="status">The expense ledger will be available after its database update.</p>}
    {book && <>
      {book.expenses.length ? <ul className="expense-list">
        {book.expenses.slice(0,pageSize).map(expense => {
          const mayEdit = canEditRoute && (canManage || expense.created_by_member_id===viewerId)
          return <ExpenseCard key={expense.id} expense={expense}
            {...(mayEdit && { edit: () => setEdit(expense), remove: () => setDeleting(expense) })} />
        })}
      </ul> : <p className="trip-empty">{filter.search || filter.category || filter.stop ? 'No expenses match these filters.' : 'No expenses have been recorded for this trip.'}</p>}
      {(filter.offset>0 || book.expenses.length>pageSize) && <nav className="expense-actions" aria-label="Expense pages">
        <button type="button" className="action-link action-link--secondary" disabled={filter.offset===0}
          onClick={() => setFilter({...filter,offset:Math.max(0,filter.offset-pageSize)})}>Previous</button>
        <button type="button" className="action-link action-link--secondary" disabled={book.expenses.length<=pageSize}
          onClick={() => setFilter({...filter,offset:filter.offset+pageSize})}>Next</button>
      </nav>}
    </>}
  </section>
}
