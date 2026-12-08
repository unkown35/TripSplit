import { ArrowRight, Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatMinor } from '../../lib/money'
import { settlementPlan } from '../../lib/settlement'
import type { Transfer } from '../../lib/settlement'
import { useTrip } from '../trips/trip-context'
import type { FinancialReport } from './report-data'

export function SettlementDetails({report}: {report:FinancialReport}) {
  const {viewerId}=useTrip()
  const [copyStatus,setCopyStatus]=useState('')
  const [manualCopy,setManualCopy]=useState('')
  const plan=useMemo(()=> {
    if (!report.reconciled) return null
    try { return settlementPlan(report.members,report.algorithm_version) }
    catch { return null }
  },[report])
  if (!plan) return <section className="trip-panel"><h2>Settlement plan</h2>
    <p className="auth-notice auth-notice--error" role="alert">A settlement plan is unavailable. Check the trip ledger for reconciliation errors.</p></section>
  const names=new Map(report.members.map(person=>[person.id,person.name]))
  const currency=report.currency
  const money=(amount:bigint)=>formatMinor(amount,currency)
  const instruction=(t:Transfer)=>`${names.get(t.from)} pays ${names.get(t.to)} ${money(t.amount)}`
  const yours=plan.transfers.filter(item=>item.from===viewerId || item.to===viewerId)
  const baseline=report.baseline_transfers
  const count=plan.transfers.length
  const delta=baseline-count
  async function copy(content:string) {
    try {
      await navigator.clipboard.writeText(content)
      setCopyStatus('Copied to clipboard.')
      setManualCopy('')
    } catch {
      setCopyStatus('Select the instructions below to copy.')
      setManualCopy(content)
    }
  }
  const method=plan.method==='exact'?'Exact minimum':'Heuristic plan'
  const instructions=[`TripSplit · ${report.name} · ${report.report_final?'Final settlement':'Current settlement'}`,
    `${method} · Outstanding ${money(plan.outstanding)} · ${count} transfers`,
    ...plan.transfers.map(instruction), 'Suggested transfers. Payment completion is not tracked.'].join('\n')
  return <section className="trip-panel finance-settlement">
    <div className="trip-section-head">
      <div><h2>Settlement plan</h2><p className="trip-muted">Review these proposed transfers before paying outside TripSplit.</p></div>
      <button type="button" className="action-link action-link--primary finance-no-print" onClick={()=>void copy(instructions)}>
        <Copy size={16} aria-hidden="true" /> Copy settlement summary
      </button>
    </div>
    <dl className="finance-metrics">
      <div><dt>Total to settle</dt><dd>{money(plan.outstanding)}</dd></div>
      <div><dt>Proposed transfers</dt><dd>{count}</dd></div>
      <div><dt>Method</dt><dd>{method}</dd></div>
    </dl>
    <p className="finance-comparison">{baseline} original {baseline===1?'obligation':'obligations'} <ArrowRight size={16} aria-hidden="true" /> {count} proposed {count===1?'transfer':'transfers'}
      {delta!==0 && <span> · {Math.abs(delta)} {delta>0?'fewer':'more'}</span>}</p>
    {count===0 ? <p className="trip-empty">No outstanding net obligations.</p> : <>
      <h3>All transfers</h3>
      <ol className="finance-transfers">{plan.transfers.map(item=><li key={item.from+'/'+item.to}>
        <span className="finance-transfer-direction"><strong>{names.get(item.from)}</strong>
          <span className="sr-only"> pays </span><ArrowRight size={18} aria-hidden="true" />
          <strong>{names.get(item.to)}</strong></span>
        <strong className="finance-transfer-amount">{money(item.amount)}</strong>
        <button type="button" className="action-link action-link--secondary finance-no-print" aria-label={`Copy: ${instruction(item)}`}
          onClick={()=>void copy(instruction(item))}><Copy size={15} aria-hidden="true" /> Copy</button>
      </li>)}</ol>
      <div className="finance-no-print">
        <h3>Your payment instructions</h3>
        {yours.length ? <ul className="finance-lines">{yours.map(item=><li key={item.from+'/'+item.to}>{item.from===viewerId
          ? `Pay ${names.get(item.to)} ${money(item.amount)}` : `Receive ${money(item.amount)} from ${names.get(item.from)}`}</li>)}</ul>
          : <p className="trip-muted">You have no outgoing or incoming transfers.</p>}
      </div>
    </>}
    <details className="finance-data finance-no-print">
      <summary>How SettleIQ simplifies transfers</summary>
      <p className="trip-muted">{plan.method==='exact'
        ? 'SettleIQ finds the fewest transfers for up to 16 travellers with nonzero balances.'
        : 'With more than 16 nonzero balances, SettleIQ uses deterministic matching. A shorter plan may exist.'}</p>
      <p className="trip-muted">The starting count combines repeat debts between the same two people in the same direction. Simplification preserves what each person pays or receives overall.</p>
    </details>
    <p className="finance-no-print" role="status">{copyStatus}</p>
    {manualCopy && <label className="trip-field finance-no-print">Settlement instructions<textarea rows={5} readOnly value={manualCopy} /></label>}
  </section>
}
