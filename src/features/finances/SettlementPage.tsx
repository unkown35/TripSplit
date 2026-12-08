import { ActionLink } from '../../components/ui/ActionLink'
import { useTrip } from '../trips/trip-context'
import { ReportHeader, ReportPending } from './FinancialState'
import { SettlementDetails } from './SettlementDetails'
import { useFinancialReport } from './report-data'
import './finances.css'

export default function SettlementPage() {
  const {trip}=useTrip()
  const {response,refresh}=useFinancialReport(trip.id)
  if (!response) return <ReportPending retry={refresh} />
  if (response.status==='error') return <ReportPending message={response.message} retry={refresh} />
  if (!response.data) return <ReportPending message="Settlement will be available after the database update." retry={refresh} />
  if (trip.status === 'closed' && !response.data.report_final) return <ReportPending retry={refresh} />
  return <>
    <ReportHeader report={response.data} title="SettleIQ">
      <ActionLink to={`/trips/${trip.id}/analytics`} variant="secondary">{response.data.report_final?'Final financial report':'View analytics'}</ActionLink>
    </ReportHeader>
    <SettlementDetails report={response.data} />
  </>
}
