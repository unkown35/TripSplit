import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { result, tripClient } from './data'
import type { Invite, NewInvite, TripView } from './data'
import { useMutationId, useTripAction } from './requests'
import { formatTripDateTime } from './trip-input'
import { useTripQuery } from './trip-queries'
import { Notice } from './TripPages'

export function TripInvitations({ trip, now }: { trip: TripView['trip']; now: number }) {
  const { hash } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const read = useCallback(async () => result(await tripClient().rpc('list_trip_invites', { p_trip: trip.id })) as Invite[], [trip.id])
  const { response, refresh } = useTripQuery(trip.id, 'invites', read)
  const edit = useTripAction()
  const mutation = useMutationId()
  const [created, setCreated] = useState<NewInvite | null>(null)
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (hash === '#invitations') heading.current?.focus()
  }, [hash])
  const link = created?.token ? new URL(`/join/${created.token}`, window.location.origin).href : ''
  const code = created?.code?.match(/.{1,4}/g)?.join('-')?.toUpperCase()
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback(`${label} copied.`)
    } catch {
      setFeedback('Select the value and copy it manually.')
    }
  }
  return (
    <section className="trip-panel" id="invitations">
      <h2 ref={heading} tabIndex={-1}>Invitations</h2>
      <p className="trip-muted">Share links and codes with people you want to join as members.</p>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        void edit.run(async () => {
          const hours = Number(fields.get('hours'))
          const rawUses = String(fields.get('uses') ?? '')
          const uses = rawUses ? Number(rawUses) : null
          const response = result(await tripClient().rpc('create_trip_invite', {
            p_trip: trip.id, p_hours: hours, p_max_uses: uses, p_request: mutation.forInput([trip.id, hours, uses]),
          })) as NewInvite
          mutation.clear()
          setCreated(response)
          setFeedback(response.token ? 'Invitation ready to share.' : 'The request already created an invitation. Revoke it and create another if you need a new link.')
          refresh()
        })
      }}>
        <label className="trip-field">Expires in
          <select name="hours" defaultValue="24"><option value="1">1 hour</option><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select>
        </label>
        <label className="trip-field">Maximum uses (optional)<input type="number" min={1} max={60} name="uses" /></label>
        <div className="trip-full"><button className="action-link action-link--primary" type="submit" disabled={edit.pending}>Create invitation</button></div>
      </form>
      {edit.error && <p className="auth-notice auth-notice--error" role="alert">{edit.error}</p>}
      {feedback && <p className="auth-notice" role="status">{feedback}</p>}
      {link && code && <div className="trip-form trip-edit">
        <p className="trip-muted trip-full">Copy these details now. TripSplit only shows them when the invitation is created.</p>
        <label className="trip-field">Invitation link<input readOnly value={link} /></label>
        <label className="trip-field">Join code<input readOnly value={code} /></label>
        <button className="action-link action-link--secondary" type="button" onClick={() => void copy(link, 'Link')}>Copy link</button>
        <button className="action-link action-link--secondary" type="button" onClick={() => void copy(code, 'Code')}>Copy code</button>
      </div>}
      {!response && <Notice text="Loading invitations…" />}
      {response?.status === 'error' && <Notice text={response.message} retry={refresh} />}
      {response?.status === 'ready' && <ul className="trip-members">
        {response.data.map(invite => {
          const status = invite.revoked_at ? 'Revoked' : Date.parse(invite.expires_at) <= now ? 'Expired'
            : invite.max_uses !== null && invite.use_count >= invite.max_uses ? 'Used up' : 'Active'
          return <li key={invite.id}>
            <div className="trip-card-meta"><strong>{status}</strong><span>Used {invite.use_count}{invite.max_uses ? ` of ${invite.max_uses}` : ''}</span></div>
            <p>Expires {formatTripDateTime(invite.expires_at, trip.timezone)}</p>
            {status === 'Active' && <button className="action-link action-link--secondary" type="button" disabled={edit.pending}
              onClick={() => void edit.run(async () => {
                const revoked = result(await tripClient().rpc('revoke_trip_invite', { p_trip: trip.id, p_invite: invite.id }))
                if (!revoked) throw new Error('This invitation is unavailable.')
                if (created?.id === invite.id) setCreated(null)
                setFeedback('Invitation revoked.')
                refresh()
              })}>Revoke invitation</button>}
          </li>
        })}
      </ul>}
    </section>
  )
}
