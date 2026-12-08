import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMinor } from '../../lib/money'
import { categories as labels } from '../expenses/ledger'
import type { Category } from '../expenses/ledger'
import { BalanceDetails } from '../expenses/LedgerSummary'
import { useTrip } from '../trips/trip-context'
import { modes } from '../trips/trip-input'
import { ReportHeader, ReportPending, SettlementLink } from './FinancialState'
import { SettlementDetails } from './SettlementDetails'
import { dateWindow, displayDate, moveDate, percentOf, useFinancialReport } from './report-data'
import type { FinancialReport } from './report-data'
import './finances.css'

const shades: Record<Category,string> = {
  stay:'var(--color-forest)',food:'var(--color-teal)',transport:'var(--color-amber)',
  activities:'#4b568c',shopping:'#875276',other:'#576963',
}

function Categories({report}:{report:FinancialReport}) {
  const data=(Object.keys(labels) as Category[]).map(category=>{
    const minor=report.categories.find(row=>row.category===category)?.amount_minor??'0'
    return { name:labels[category],minor,value:Number(minor), fill:shades[category] }
  })
  return <section className="trip-panel">
    <h2>Spending by category</h2>
    {report.total_minor==='0'?<p className="trip-muted">Category totals appear when expenses are recorded.</p>:
      <div className="finance-chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer aria-label="Trip expenditure by category">
            <Pie data={data.filter(item=>item.value>0)} dataKey="value" nameKey="name" innerRadius="50%" outerRadius="81%" isAnimationActive={false}>
              {data.filter(item=>item.value>0).map(item=><Cell key={item.name} fill={item.fill} />)}
            </Pie>
            <Tooltip formatter={(_,name,item)=>[formatMinor(item.payload.minor,report.currency),name]} />
          </PieChart>
        </ResponsiveContainer>
      </div>}
    <ul className="finance-lines" aria-label="Category totals">
      {data.map(item=><li key={item.name}><span><i className="finance-swatch" style={{background:item.fill}} />{item.name}</span>
        <span><strong>{formatMinor(item.minor,report.currency)}</strong> · {percentOf(item.minor,report.total_minor)}</span></li>)}
    </ul>
  </section>
}

function DailySpending({report}:{report:FinancialReport}) {
  const dated=report.days.filter(row=>moveDate(row.day,0)!==null)
  const min=[report.start_date,dated[0]?.day??report.start_date].sort()[0]!
  const max=[report.end_date,dated.at(-1)?.day??report.end_date].sort().at(-1)!
  const [start,setStart]=useState(min)
  const first=start<min ? min : start>max ? max : start
  const rows=dateWindow(first,max,dated)
  const last=rows.at(-1)?.day??first
  const periodColors={'Pre-trip':'var(--color-amber)','Travel dates':'var(--color-teal)','Post-trip':'var(--color-forest)'}
  const when=(day:string):keyof typeof periodColors=>day<report.start_date?'Pre-trip':day>report.end_date?'Post-trip':'Travel dates'
  const data=rows.map(row=>({...row,label:row.day.slice(5),period:when(row.day),value:Number(row.amount_minor)}))
  const past=dated.find(row=>row.day>last)
  return <section className="trip-panel finance-no-print">
    <div className="trip-section-head"><div><h2>Daily spending</h2><p className="trip-muted">{report.timezone}</p></div>
      <label className="trip-field">From date<input type="date" min={min} max={max} value={first} onChange={event=>{
        if (event.target.value) setStart(event.target.value)
      }} /></label>
    </div>
    <p className="trip-muted">{displayDate(first)} to {displayDate(last)} · includes days with zero spending</p>
    {data.some(row=>row.value>0) ? <div className="finance-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} accessibilityLayer aria-label="Daily trip expenditure">
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="label" minTickGap={18} tick={{fontSize:11}} />
          <YAxis hide />
          <Tooltip labelFormatter={(_,payload)=>payload[0]?.payload?.day
            ? `${displayDate(payload[0].payload.day)} · ${payload[0].payload.period}` : ''}
            formatter={(_,__,item)=>[formatMinor(item.payload.amount_minor,report.currency),'Spent']} />
          <Bar dataKey="value" isAnimationActive={false} radius={[4,4,0,0]}>
            {data.map(row=><Cell key={row.day} fill={periodColors[row.period]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>:<p className="trip-muted">No spending in this date range.</p>}
    {data.some(row=>row.value>0) && <div className="finance-key" aria-label="Date periods">
      {Object.entries(periodColors).map(([period,color])=><span key={period}>
        <i className="finance-swatch" style={{background:color}} />{period}
      </span>)}
    </div>}
    {(first!==min || last!==max) && <div className="finance-actions">
      <button type="button" className="action-link action-link--secondary" disabled={first===min} onClick={()=>setStart(moveDate(first,-31)??min)}>Previous days</button>
      <button type="button" className="action-link action-link--secondary" disabled={last===max} onClick={()=>setStart(moveDate(last,1)??max)}>Next days</button>
      {past && <button type="button" className="action-link action-link--secondary" onClick={()=>setStart(past.day)}>Next spending day</button>}
    </div>}
    <details className="finance-data">
      <summary>Daily amounts</summary>
      <ul className="finance-lines" aria-label="Daily amounts">
        {rows.map(row=><li key={row.day}><span>{displayDate(row.day)} · {when(row.day)}</span><strong>{formatMinor(row.amount_minor,report.currency)}</strong></li>)}
        {report.days.filter(row=>moveDate(row.day,0)===null).map(row=><li key={row.day}><span>{row.day}</span><strong>{formatMinor(row.amount_minor,report.currency)}</strong></li>)}
      </ul>
    </details>
  </section>
}

function People({report}:{report:FinancialReport}) {
  const [page,setPage]=useState(0)
  const pageSize=10
  const data=report.members.slice(page*pageSize,(page+1)*pageSize)
    .map(({name,paid_minor,share_minor})=>({
      name, paid_minor, share_minor, paid:Number(paid_minor), consumed:Number(share_minor),
    }))
  return <section className="trip-panel">
    <h2>Paid versus consumed</h2>
    {report.total_minor!=='0' && <>
      <div className="finance-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} accessibilityLayer aria-label="Amount paid and personal share by traveller">
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="name" minTickGap={20} tick={{fontSize:11}} tickFormatter={name=>String(name).slice(0,16)} />
            <YAxis hide />
            <Tooltip labelFormatter={(_,payload)=>payload[0]?.payload?.name??''} formatter={(_,name,item)=>[
              formatMinor(name==='Paid'?item.payload.paid_minor:item.payload.share_minor,report.currency),name,
            ]} />
            <Legend />
            <Bar dataKey="paid" name="Paid" fill="var(--color-forest)" isAnimationActive={false} radius={[4,4,0,0]} />
            <Bar dataKey="consumed" name="Personal share" fill="var(--color-teal)" isAnimationActive={false} radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {report.members.length>pageSize && <div className="finance-actions">
        <button className="action-link action-link--secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Previous travellers</button>
        <button className="action-link action-link--secondary" disabled={(page+1)*pageSize>=report.members.length} onClick={()=>setPage(page+1)}>Next travellers</button>
      </div>}
    </>}
    <table className="finance-member-table" aria-label="Individual financial positions">
      <thead><tr><th scope="col">Traveller</th><th scope="col">Paid</th><th scope="col">Personal share</th><th scope="col">Net balance</th></tr></thead>
      <tbody>{report.members.map(person=>{
        const net=BigInt(person.net_minor)
        return <tr key={person.id}><th scope="row">{person.name}<small>{person.status}</small></th>
          <td data-label="Paid">{formatMinor(person.paid_minor,report.currency)}</td>
          <td data-label="Personal share">{formatMinor(person.share_minor,report.currency)}</td>
          <td data-label="Net balance">{formatMinor(net,report.currency)}
            <small>{net>0n?'To receive':net<0n?'To pay':'No outstanding balance'}</small></td></tr>
      })}</tbody>
    </table>
  </section>
}

function Locations({report}:{report:FinancialReport}) {
  return <section className="trip-panel"><h2>Spending by location</h2>
    {report.locations.length===0 ? <p className="trip-muted">No location totals yet.</p> :
      <ul className="finance-lines">
        {report.locations.map(location=><li key={location.id??'unassigned'}>
          <span>{location.label}
            {location.mode && <small>Transport · {modes[location.mode]}</small>}
            {location.kind==='stop' && <small>Destination</small>}
            {location.archived && <small>Archived location</small>}
          </span>
          <strong>{formatMinor(location.amount_minor,report.currency)}</strong>
        </li>)}
      </ul>}
  </section>
}

export default function AnalyticsPage() {
  const {trip,viewerId}=useTrip()
  const {response,refresh}=useFinancialReport(trip.id)
  if (!response) return <ReportPending retry={refresh} />
  if (response.status==='error') return <ReportPending message={response.message} retry={refresh} />
  const report=response.data
  if (!report) return <ReportPending message="Analytics will be available after the database update." retry={refresh} />
  if (trip.status === 'closed' && !report.report_final) return <ReportPending retry={refresh} />
  const viewer=report.members.find(person=>person.id===viewerId)
  return <div className="finance-report" data-final={report.report_final || undefined}>
    <ReportHeader report={report} title={report.report_final?'Final financial report':'Financial analytics'}>
      <div className="trip-actions finance-no-print">
        <SettlementLink report={report} />
        {report.report_final && <button type="button" className="action-link action-link--primary"
          onClick={() => window.print()}>Print / Save as PDF</button>}
      </div>
    </ReportHeader>
    <section className="trip-panel" aria-label="Trip spending summary">
      <dl className="finance-metrics">
        <div><dt>Total expenditure</dt><dd>{formatMinor(report.total_minor,report.currency)}</dd></div>
        <div><dt>Recorded expenses</dt><dd>{report.expense_count}</dd></div>
        <div><dt>Fixed costs</dt><dd>{formatMinor(report.fixed_minor,report.currency)}</dd></div>
      </dl>
      {viewer && <div className="finance-personal finance-no-print"><h3>Your balance</h3>
        <BalanceDetails currency={report.currency} balance={{...viewer,member_id:viewer.id}} /></div>}
      {report.expense_count==='0' && <p className="trip-muted">There are no expenses in this ledger yet.</p>}
    </section>
    <div className="finance-grid"><Categories report={report} /><DailySpending report={report} /></div>
    {report.report_final && <section className="trip-panel finance-print-only">
      <h2>Daily spending</h2>
      <p>{report.timezone} · Days with recorded expenses</p>
      {report.days.length ? <table className="finance-member-table" aria-label="Daily spending totals">
        <thead><tr><th scope="col">Date</th><th scope="col">Amount</th></tr></thead>
        <tbody>{report.days.map(({day,amount_minor}) => <tr key={day}>
          <th scope="row">{displayDate(day)}</th><td>{formatMinor(amount_minor,report.currency)}</td>
        </tr>)}</tbody>
      </table> : <p>No daily spending recorded.</p>}
    </section>}
    <People report={report} />
    <Locations report={report} />
    {report.report_final && <SettlementDetails report={report} />}
  </div>
}
