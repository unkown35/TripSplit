import type { ReactNode } from 'react'
import { ActionLink } from '../../components/ui/ActionLink'
import { expenseTime } from '../expenses/ledger'
import type { FinancialReport } from './report-data'

export function ReportHeader({report, title, children}: {report:FinancialReport;title:string;children?:ReactNode}) {
  const admin=report.members.find(person=>person.id===report.closed_by_member_id)
  return <section className="trip-panel finance-heading">
    <div className="trip-section-head">
      <div><h2>{title}</h2><p className="trip-muted">{report.name} · {report.start_date} to {report.end_date} · {report.currency}</p></div>
      {children}
    </div>
    {report.report_final && report.closed_at && <p className="auth-notice" role="status">
      Financial records finalized {expenseTime(report.closed_at,report.timezone)}{admin && ` by ${admin.name}`}. The report contains payment instructions only.
    </p>}
    {!report.reconciled && <p className="auth-notice auth-notice--error" role="alert">The ledger needs reconciliation before it can be finalized.</p>}
  </section>
}

export function ReportPending({message,retry}: {message?:string; retry:()=>void}) {
  return <section className="trip-panel">
    {!message ? <p role="status">Loading financial records…</p> : <div role="alert"><p>{message}</p>
      <button className="action-link action-link--secondary" type="button" onClick={retry}>Retry financial report</button></div>}
  </section>
}

export function SettlementLink({report}: {report:FinancialReport}) {
  return <ActionLink to={`/trips/${report.trip_id}/settlement`} variant="secondary">View settlement</ActionLink>
}
