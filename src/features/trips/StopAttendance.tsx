import { useState } from 'react'
import { attendanceLabels } from './attendance'
import type { Attendance, Preference } from './attendance'
import { result, tripClient } from './data'
import { useTripAction } from './requests'
import { useTrip } from './trip-context'

export function StopAttendanceSummary({ stop }: { stop: string }) {
  const { attendance, members } = useTrip()
  const response = attendance?.response
  if (response?.status !== 'ready' || !response.data || attendance?.staleError) return null
  const entries = response.data.filter(row => row.stop_id === stop)
  const attending = entries.filter(row => row.preference === 'attending')
  const skipping = entries.filter(row => row.preference === 'skipping')
  const unknown = members.length - attending.length - skipping.length
  const names = new Map(members.map(member => [member.id, member.displayName]))
  return <div className="stop-attendance-summary">
    <p className="trip-muted">{attending.length} attending · {skipping.length} skipping · {Math.max(0, unknown)} undecided or unspecified</p>
    {!!attending.length && <ul className="stop-attendance-names" aria-label="Attending travellers">
      {attending.slice(0, 4).map(row => <li key={row.member_id}>{names.get(row.member_id) ?? 'Traveller'}</li>)}
      {attending.length > 4 && <li>{attending.length - 4} more</li>}
    </ul>}
  </div>
}

function PreferenceEditor({ stop, name, member, value }: { stop: string; name: string; member: string; value: Attendance | undefined }) {
  const { trip, attendance, canEditRoute, canManage, viewerId } = useTrip()
  const action = useTripAction()
  const [draft, setDraft] = useState<{ preference: Preference; version: number }>()
  const [saved, setSaved] = useState(false)
  const version = value?.version ?? 0
  const editable = canEditRoute && (canManage || member === viewerId)
  const stale = draft && draft.version !== version
  return <form className="attendance-editor" onSubmit={event => {
    event.preventDefault()
    if (!draft || stale || !editable) return
    void action.run(async () => {
      const response = await tripClient().rpc('set_stop_attendance', {
        p_trip: trip.id, p_stop: stop, p_member: member, p_version: draft.version, p_preference: draft.preference,
      })
      if (response.error?.code === '40001') attendance?.refresh()
      result(response)
      setDraft(undefined)
      setSaved(true)
      attendance?.refresh()
    })
  }}>
    <label className="trip-field">{name}
      <select value={draft?.preference ?? value?.preference ?? ''} disabled={!editable || !!stale || action.pending}
        onChange={event => {
          setDraft({ preference: event.target.value as Preference, version })
          setSaved(false)
          action.clearError()
        }}>
        {!value && <option value="" disabled>Not specified</option>}
        {Object.entries(attendanceLabels).map(([preference, label]) => <option key={preference} value={preference}>{label}</option>)}
      </select>
    </label>
    <button type="submit" className="action-link action-link--secondary" disabled={!editable || !draft || !!stale || action.pending}>
      {action.pending ? 'Saving…' : 'Save attendance'}
    </button>
    {stale && <button className="action-link action-link--secondary" type="button" onClick={() => {
      setDraft(undefined)
      action.clearError()
    }}>Use latest choice</button>}
    {stale && <p role="status">Attendance changed while you were editing.</p>}
    {saved && !draft && <p role="status">Attendance saved.</p>}
    {action.error && <p role="alert" className="auth-notice auth-notice--error">{action.error}</p>}
  </form>
}

export function StopAttendancePanel() {
  const { stops, members, attendance, viewerId, canManage, canEditRoute } = useTrip()
  const [stopId, setStopId] = useState('')
  const [memberId, setMemberId] = useState('')
  const stop = stops.find(item => item.id === stopId) ?? stops[0]
  const viewer = members.find(member => member.id === viewerId)
  const person = (canManage ? members.find(member => member.id === memberId) : undefined) ?? viewer
  const response = attendance?.response
  if (!attendance) return null
  const data = response?.status === 'ready' ? response.data : undefined
  const records = data?.filter(row => row.stop_id === stop?.id) ?? []
  const archived = data?.filter(row => row.stop.archived_at) ?? []
  const archivedStops = new Map(archived.map(row => [row.stop_id, row.stop.place_name]))
  const names = new Map(members.map(member => [member.id, member.displayName]))
  return <details className="trip-panel" id="stop-attendance">
    <summary><strong>Stop attendance</strong></summary>
    <p className="trip-muted">Skipping a stop keeps you in the trip. Attendance is used for optional expense suggestions.</p>
    {!response && <p role="status">Loading attendance…</p>}
    {response?.status === 'error' && <p role="alert">{response.message}</p>}
    {(response?.status === 'error' || attendance.staleError) &&
      <button type="button" className="action-link action-link--secondary" onClick={attendance.refresh}>Retry attendance</button>}
    {data === null && <p>Stop attendance will be available after the database update.</p>}
    {data && !stop && <p>Add an itinerary stop to plan attendance.</p>}
    {data && stop && <>
      <label className="trip-field">Itinerary stop
        <select value={stop.id} onChange={event => setStopId(event.target.value)}>
          {stops.map(item => <option key={item.id} value={item.id}>{item.place_name}</option>)}
        </select>
      </label>
      <StopAttendanceSummary stop={stop.id} />
      <ul className="attendance-roster" aria-label="Group attendance">
        {members.map(member => {
          const preference = records.find(row => row.member_id === member.id)?.preference
          return <li key={member.id}><span>{member.displayName}</span><strong>{preference ? attendanceLabels[preference] : 'Not specified'}</strong></li>
        })}
      </ul>
      {canManage && <label className="trip-field">Traveller to manage
        <select value={person?.id ?? ''} onChange={event => setMemberId(event.target.value)}>
          {members.map(member => <option key={member.id} value={member.id}>{member.displayName}</option>)}
        </select>
      </label>}
      {person && (canEditRoute || canManage) && <PreferenceEditor key={stop.id+':'+person.id}
        stop={stop.id} member={person.id} name={person.id === viewerId ? 'Your attendance' : person.displayName + ' attendance'}
        value={records.find(row => row.member_id === person.id)} />}
    </>}
    {!!archivedStops.size && <details className="trip-edit">
      <summary>Archived stop attendance</summary>
      {[...archivedStops].map(([id, name]) => <div key={id}>
        <h3>{name}</h3>
        <ul className="attendance-roster">
          {archived.filter(row => row.stop_id === id).map(row =>
            <li key={row.member_id}><span>{names.get(row.member_id) ?? 'Traveller'}</span><strong>{attendanceLabels[row.preference]}</strong></li>
          )}
        </ul>
      </div>)}
    </details>}
  </details>
}
