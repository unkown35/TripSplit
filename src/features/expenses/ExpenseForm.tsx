import { useState } from 'react'
import { formatMinor, minorInput, parseMinor, equalShares, decimalPlaces } from '../../lib/money'
import type { Json } from '../../lib/supabase/database.types'
import { result, tripClient } from '../trips/data'
import { useMutationId, useTripAction } from '../trips/requests'
import { useTrip } from '../trips/trip-context'
import { modes, tripLocalInput, tripLocalToUtc } from '../trips/trip-input'
import { categories, eligibility } from './ledger'
import type { Expense, Split } from './ledger'

const eligible = 'Eligible on expense date'
type Selection = { exact: string; reason: string }

export function ExpenseForm({ expense, close, saved }: { expense: Expense | undefined; close: () => void; saved: (message: string) => void }) {
  const { trip, members, stops, legs, viewerId, canManage, canEditRoute, attendance } = useTrip()
  const currency = trip.currency
  const [initialTime] = useState(() => expense?.occurred_at ?? new Date().toISOString())
  const originalLocal = tripLocalInput(initialTime, trip.timezone)
  const [date, setDate] = useState(originalLocal)
  const [amount, setAmount] = useState(expense ? minorInput(expense.amount_minor, currency) : '')
  const [payer, setPayer] = useState(expense?.payer_member_id ?? viewerId ?? '')
  const [split, setSplit] = useState<Split>(expense?.split_type ?? 'equal')
  const [fixed, setFixed] = useState(expense?.is_fixed ?? false)
  const existingLocation = expense?.stop_id ? 'stop/'+expense.stop_id : expense?.leg_id ? 'leg/'+expense.leg_id : ''
  const [location, setLocation] = useState(existingLocation)
  const [selected, setSelected] = useState<Record<string, Selection>>(() => Object.fromEntries(
    expense ? expense.shares.map(share => [share.member_id, { exact: minorInput(share.amount_minor, currency), reason: share.override_reason ?? '' }])
      : members.filter(member => eligibility(member, initialTime) === eligible).map(member => [member.id, { exact: '', reason: '' }]),
  ))
  const shortcut = useMutationId()
  const action = useTripAction()
  const [conflict, setConflict] = useState(false)
  const memberMap = new Map(members.map(member => [member.id, member]))
  const equality = date.length === 16 ? date + ':00' : date
  let occurred: string | null = null
  let timeError = ''
  try { occurred = equality === originalLocal ? initialTime : tripLocalToUtc(date, trip.timezone) }
  catch (error) { timeError = error instanceof Error ? error.message.replace('participation', 'expense') : 'Choose an expense date.' }
  const ids = Object.keys(selected)
  let total: bigint | undefined
  let shares = new Map<string,bigint>()
  let previewError = ''
  try {
    total = parseMinor(amount,currency)
    if (split === 'equal') shares = equalShares(total,ids)
    else {
      if (!ids.length) throw new Error('Select at least one participant.')
      shares = new Map(ids.map(id => [id,parseMinor(selected[id]!.exact,currency,true)]))
    }
  } catch (error) { previewError = error instanceof Error ? error.message : 'Check the allocation.' }
  const allocated = [...shares.values()].reduce((sum, value) => sum + value,0n)
  const remaining = total === undefined ? null : total-allocated
  const financeChanged = !expense || amount !== minorInput(expense.amount_minor,currency) || occurred !== expense.occurred_at
    || payer !== expense.payer_member_id || split !== expense.split_type || fixed !== expense.is_fixed
    || ids.length !== expense.shares.length || expense.shares.some(share => {
      const pick = selected[share.member_id]
      return !pick || pick.reason.trim() !== (share.override_reason ?? '')
        || (split === 'exact' && pick.exact !== minorInput(share.amount_minor,currency))
    })
  const names = new Map(stops.map(stop => [stop.id,stop.place_name]))
  const locations = [
    ...stops.map(stop => ({ value: 'stop/'+stop.id, label: stop.place_name })),
    ...legs.map(leg => ({ value: 'leg/'+leg.id, label: `${names.get(leg.from_stop_id)} → ${names.get(leg.to_stop_id)} · ${modes[leg.mode]}` })),
  ]
  const associatedStop = stops.find(stop => location === 'stop/'+stop.id)
  const attendanceRead = attendance?.response
  const stopPreferences = !fixed && associatedStop && attendanceRead?.status === 'ready' && !attendance.staleError && attendanceRead.data
    ? new Map(attendanceRead.data.filter(row => row.stop_id === associatedStop.id).map(row => [row.member_id, row.preference])) : null
  const payerMember = memberMap.get(payer)
  const payerEligible = payerMember && eligibility(payerMember,occurred) === eligible
  const invalid = ids.some(id => {
    const member = memberMap.get(id)
    return !member || (eligibility(member,occurred) !== eligible && (!canManage || !selected[id]?.reason.trim()))
  })
  function editSelection(id: string, value?: Selection) {
    setSelected(current => {
      const next = { ...current }
      if (value) next[id]=value
      else delete next[id]
      return next
    })
  }

  return (
    <section className="trip-panel expense-form" aria-label={expense ? 'Edit expense' : 'Add expense'}>
      <div className="trip-section-head"><h2>{expense ? 'Edit expense' : 'Add expense'}</h2><p className="trip-muted">{currency} · {trip.timezone}</p></div>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        if (!canEditRoute || conflict) return
        const form = new FormData(event.currentTarget)
        void action.run(async () => {
          const [kind, linkedId] = location.split('/')
          const change: Record<string, Json> = {
            currency, timezone: trip.timezone, title: String(form.get('title') ?? '').trim(), category: String(form.get('category')),
            notes: String(form.get('notes') ?? '').trim() || null, stop_id: kind === 'stop' ? linkedId! : null, leg_id: kind === 'leg' ? linkedId! : null,
          }
          if (financeChanged) {
            if (!occurred) throw new Error(timeError)
            if (total === undefined || previewError) throw new Error(previewError || 'Enter a valid amount.')
            if (!payerEligible) throw new Error('Choose a payer who participated on the expense date.')
            if (invalid) throw new Error('Review the selected participants and their effective dates.')
            if (remaining !== 0n) throw new Error('The allocated shares must exactly match the expense amount.')
            change.financial = {
              amount_minor: total.toString(), occurred_at: occurred, payer_member_id: payer, split_type: split, is_fixed: fixed,
              participants: [...ids].sort().map(id => ({
                member_id: id,
                ...(split === 'exact' && { amount_minor: shares.get(id)!.toString() }),
                ...(selected[id]!.reason.trim() && { override_reason: selected[id]!.reason.trim() }),
              })),
            }
          }
          const input = { p_trip:trip.id, p_expense:expense?.id ?? null, p_version:expense?.version ?? null, p_change:change }
          const response = await tripClient().rpc('write_trip_expense',{...input,p_request:shortcut.forInput(input)})
          if (response.error?.code === '40001') setConflict(true)
          result(response)
          saved(expense ? 'Expense updated.' : 'Expense added.')
        })
      }}>
        <label className="trip-field trip-full">Title<input name="title" maxLength={180} required defaultValue={expense?.title} /></label>
        <label className="trip-field">Amount ({currency})<input inputMode={decimalPlaces(currency) ? 'decimal' : 'numeric'} required
          value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <label className="trip-field">Category<select name="category" defaultValue={expense?.category ?? 'food'}>
          {Object.entries(categories).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="trip-field">Expense date and time<input type="datetime-local" step={1} required
          value={date} onChange={event => setDate(event.target.value)} /></label>
        <label className="trip-field">Payer<select value={payer} onChange={event => setPayer(event.target.value)} required>
          <option value="">Choose a payer</option>
          {members.map(member => {
            const status = eligibility(member,occurred)
            return <option key={member.id} value={member.id} disabled={status!==eligible && member.id!==payer}>
              {member.displayName}{status===eligible ? '' : ` · ${status}`}
            </option>
          })}
        </select></label>
        {timeError && <p className="auth-notice auth-notice--error trip-full">{timeError}</p>}
        {financeChanged && occurred && payer && !payerEligible && <p className="auth-notice auth-notice--error trip-full">Choose a payer eligible on this date.</p>}
        <label className="trip-field">Split type<select value={split} onChange={event => {
          const next = event.target.value as Split
          if (next==='exact' && split==='equal') {
            setSelected(Object.fromEntries(ids.map(id => [id,{ ...selected[id]!, exact: shares.has(id) ? minorInput(shares.get(id)!,currency) : '' }])))
          }
          setSplit(next)
        }}><option value="equal">Equal split</option><option value="exact">Exact amounts</option></select></label>
        <label className="expense-check"><input type="checkbox" checked={fixed} onChange={event => setFixed(event.target.checked)} /> Fixed cost or advance booking</label>
        <label className="trip-field trip-full">Location (optional)<select name="location" value={location} onChange={event => setLocation(event.target.value)}>
          <option value="">No location</option>
          {!!location && !locations.some(item => item.value === location) &&
            <option value={location}>{expense?.location_name ?? 'Selected location'} · Archived or unavailable</option>}
          {locations.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
        <fieldset className="expense-people trip-full">
          <legend>Participants</legend>
          <div className="trip-section-head">
            <p className="trip-muted">{expense && !financeChanged ? 'Saved allocations' : 'Allocation preview'}</p>
            <button type="button" className="action-link action-link--secondary" disabled={!occurred || action.pending} onClick={() => {
              setSelected(Object.fromEntries(members.filter(member => eligibility(member,occurred)===eligible)
                .map(member => [member.id,{exact:selected[member.id]?.exact ?? '',reason:''}])))
            }}>Select eligible</button>
          </div>
          {stopPreferences && <div className="trip-muted">
            <p>{associatedStop?.place_name} attendance is a suggestion. Review the selected travellers and shares before saving.</p>
            <button type="button" className="action-link action-link--secondary" disabled={!occurred || action.pending}
              onClick={() => setSelected(current => {
                const next = { ...current }
                for (const person of members) {
                  if (eligibility(person,occurred) !== eligible) continue
                  const preference = stopPreferences.get(person.id)
                  if (preference === 'attending' && !next[person.id]) next[person.id] = { exact: '', reason: '' }
                  if (preference === 'skipping' && !next[person.id]?.reason) delete next[person.id]
                }
                return next
              })}>Apply attendance suggestions</button>
          </div>}
          {financeChanged && invalid && <p className="auth-notice auth-notice--error" role="status">Review selected people outside the expense date.</p>}
          {members.map(person => {
            const pick = selected[person.id]
            const status = eligibility(person,occurred)
            const existing = expense?.shares.find(share => share.member_id===person.id)
            const preserve = !financeChanged && existing
            const override = financeChanged && pick && status!==eligible
            return <div className="expense-person" key={person.id}>
              <div className="expense-person-top">
                <label className="expense-check"><input type="checkbox" checked={!!pick} disabled={!pick && (!occurred || (status!==eligible && !canManage))}
                  onChange={event => editSelection(person.id,event.target.checked ? { exact: '', reason: '' } : undefined)} />
                  {person.displayName}
                </label>
                {pick && split==='equal' && <strong>{preserve ? formatMinor(existing.amount_minor,currency)
                  : shares.has(person.id) ? formatMinor(shares.get(person.id)!,currency) : '—'}</strong>}
                {pick && split==='exact' && <label className="trip-field expense-exact"><span className="sr-only">Share for {person.displayName}</span>
                  <input inputMode="decimal" value={pick.exact} onChange={event => editSelection(person.id,{...pick,exact:event.target.value})} />
                </label>}
              </div>
              <p className="trip-muted">{preserve
                ? (existing.override_reason ? `Saved admin override · ${existing.override_reason}` : existing.is_committed ? 'Saved fixed-cost commitment' : 'Saved allocation')
                : pick ? (fixed && status===eligible ? 'Included as a fixed-cost commitment' : status)
                  : status===eligible ? 'Eligible · Not selected' : status}
              </p>
              {pick && person.id === payer && <p className="trip-muted">The payer already covers their own share.</p>}
              {stopPreferences && status === eligible && <p className="trip-muted">
                {stopPreferences.get(person.id) === 'attending' ? 'Attending this stop · Recommended'
                  : stopPreferences.get(person.id) === 'skipping' ? 'Skipping this stop · Review before including'
                  : 'Stop attendance unknown · Review manually'}
              </p>}
              {override && canManage && <label className="trip-field">Admin override reason for {person.displayName}
                <span className="trip-muted">This charges a person outside their participation dates.</span>
                <input maxLength={500} required value={pick.reason} onChange={event => editSelection(person.id,{...pick,reason:event.target.value})} />
              </label>}
              {financeChanged && pick?.reason && status===eligible && <button type="button" className="action-link action-link--secondary"
                onClick={() => editSelection(person.id,{...pick, reason:''})}>Clear override for {person.displayName}</button>}
            </div>
          })}
        </fieldset>
        <div className="expense-allocation trip-full" aria-live="polite">
          {total !== undefined && <span>Total <strong>{formatMinor(total,currency)}</strong></span>}
          <span>Allocated <strong>{formatMinor(!financeChanged && expense ? expense.amount_minor : allocated,currency)}</strong></span>
          {financeChanged && remaining !== null && <span>{remaining < 0n ? 'Excess' : 'Remaining'} <strong>{formatMinor(remaining < 0n ? -remaining : remaining,currency)}</strong></span>}
          {financeChanged && (amount || ids.length===0) && previewError && <span>{previewError}</span>}
        </div>
        <label className="trip-field trip-full">Notes (optional)<textarea name="notes" rows={2} maxLength={2000} defaultValue={expense?.notes ?? ''} /></label>
        {action.error && <p className="auth-notice auth-notice--error trip-full" role="alert">{action.error}</p>}
        {!canEditRoute && <p className="trip-full" role="status">Expense editing is unavailable. Your draft is still shown.</p>}
        <div className="trip-actions trip-full">
          <button className="action-link action-link--secondary" type="button" disabled={action.pending} onClick={close}>
            {conflict ? 'Close and reload ledger' : 'Cancel'}
          </button>
          <button className="action-link action-link--primary" type="submit" disabled={action.pending || conflict || !canEditRoute}>
            {action.pending ? 'Saving…' : 'Save expense'}
          </button>
        </div>
      </form>
    </section>
  )
}
