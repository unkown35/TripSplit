import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { result, tripClient } from '../trips/data'
import { useTripAction, useMutationId } from '../trips/requests'
import { useTrip } from '../trips/trip-context'
import { ActionLink } from '../../components/ui/ActionLink'
import './finances.css'

function CloseDialog({ dismiss }: {dismiss:()=>void}) {
  const {trip,canManage,refresh}=useTrip()
  const dialog=useRef<HTMLDialogElement>(null)
  const navigate=useNavigate()
  const action=useTripAction()
  const request=useMutationId()
  useEffect(()=>{
    const node=dialog.current
    node?.showModal()
    return ()=>{ if (node?.open) node.close() }
  },[])
  function cancel() {
    dialog.current?.close()
    dismiss()
  }
  return <dialog ref={dialog} className="finance-dialog" aria-labelledby="closure-title" aria-describedby="closure-details"
    onCancel={event=>{event.preventDefault(); if (!action.pending) cancel()}}>
    <h2 id="closure-title">Close trip finances?</h2>
    <p id="closure-details">Closing freezes the trip settings, itinerary, membership and expense records. It creates a final report for trip members. Outstanding transfers remain payment instructions.</p>
    {action.error && <p className="auth-notice auth-notice--error" role="alert">{action.error}</p>}
    <div className="finance-actions">
      <button className="action-link action-link--secondary" type="button" autoFocus disabled={action.pending} onClick={cancel}>Cancel</button>
      <button className="action-link action-link--primary" type="button" disabled={!canManage || action.pending} onClick={()=>{
        void action.run(async()=>{
          const response=await tripClient().rpc('close_trip_finances',{p_trip:trip.id,p_request:request.forInput(trip.id)})
          if (response.error?.code==='40001') { refresh(); void navigate(`/trips/${trip.id}/analytics`); return }
          result(response)
          refresh()
          void navigate(`/trips/${trip.id}/analytics`)
        })
      }}>{action.pending?'Finalizing…':'Confirm closure'}</button>
    </div>
  </dialog>
}

export function CloseFinances() {
  const [open,setOpen]=useState(false)
  const {trip}=useTrip()
  return <section className="trip-panel">
    <div className="trip-section-head">
      <div><h2>Financial closure</h2><p className="trip-muted">Finalize the ledger and settlement report when expenses are complete.</p></div>
      <div className="finance-actions">
        <ActionLink to={`/trips/${trip.id}/settlement`} variant="secondary">Review settlement</ActionLink>
        <button type="button" className="action-link action-link--primary" onClick={()=>setOpen(true)}>Close trip finances</button>
      </div>
    </div>
    {open && <CloseDialog dismiss={()=>setOpen(false)} />}
  </section>
}
