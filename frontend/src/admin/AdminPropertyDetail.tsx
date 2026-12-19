import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiBaseUrl } from '../data/api'
import { AdminFeedback } from './AdminDashboard'
import { adminRequest, roleLabels, statusLabels, useAdminData, type AdminProperty } from './api'

const formatRent = new Intl.NumberFormat('en-LK')
type ReviewAction = 'approve' | 'reject'

function ReviewDialog({ action, property, onClose, onSaved }: {
  action: ReviewAction; property: AdminProperty; onClose: () => void; onSaved: (notice: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const rejecting = action === 'reject'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (rejecting && !reason.trim()) {
      setError('Enter a rejection reason.')
      return
    }
    setError('')
    setPending(true)
    try {
      await adminRequest(`/properties/${property._id}/review`, undefined, {
        action, revision: property.revision, reason: rejecting ? reason.trim() : undefined,
      })
      onSaved(rejecting ? 'Property rejected.' : 'Property approved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save the review.')
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="review-dialog-heading" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-brand-dark/50 sm:p-7"
      onCancel={event => { event.preventDefault(); if (!pending) onClose() }}>
      <h2 id="review-dialog-heading" className="text-xl font-bold">{rejecting ? 'Reject property?' : 'Approve property?'}</h2>
      <p className="mt-2 text-sm break-words text-muted">{property.title}</p>
      <form className="mt-4 grid gap-4" onSubmit={submit} aria-busy={pending}>
        {rejecting ? (
          <div>
            <label htmlFor="rejection-reason" className="auth-label">Rejection reason</label>
            <textarea id="rejection-reason" className="auth-input min-h-24 py-2" maxLength={500} required value={reason} onChange={event => setReason(event.currentTarget.value)} disabled={pending} />
            <p className="mt-1 text-xs text-muted">The property owner will see this reason.</p>
          </div>
        ) : <p className="text-sm text-muted">An approved listing appears in public search when it is available.</p>}
        {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="button button-outline" type="button" disabled={pending} onClick={onClose}>Cancel</button>
          <button className={`button disabled:opacity-60 ${rejecting ? 'bg-red-800 text-white hover:bg-red-900' : 'button-primary'}`} type="submit" disabled={pending}>
            {pending ? 'Saving…' : rejecting ? 'Confirm rejection' : 'Confirm approval'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export function AdminPropertyDetail() {
  const { id } = useParams()
  const { state, reload } = useAdminData<AdminProperty>(`/properties/${id}`)
  const [action, setAction] = useState<ReviewAction | null>(null)
  const [notice, setNotice] = useState('')

  return (
    <>
      <Link className="button button-outline mb-4" to="/admin/properties"><ArrowLeft size={17} aria-hidden="true" /> Back to properties</Link>
      {notice && <p className="mb-4 text-sm font-semibold text-brand-dark" role="status">{notice}</p>}
      {state.status !== 'ready' ? <AdminFeedback state={state} reload={reload} /> : (
        <PropertyDetail property={state.data} onReview={setAction}>
          {action && <ReviewDialog action={action} property={state.data} onClose={() => { setAction(null); reload() }} onSaved={message => {
            setAction(null); setNotice(message); reload()
          }} />}
        </PropertyDetail>
      )}
    </>
  )
}

function PropertyDetail({ property, onReview, children }: {
  property: AdminProperty; onReview: (action: ReviewAction) => void; children: React.ReactNode
}) {
  const fields = [
    ['Address', property.address || property.location], ['Monthly rent', `LKR ${formatRent.format(property.monthlyRent)}`],
    ['Security deposit', `LKR ${formatRent.format(property.securityDeposit)}`], ['Room type', property.roomType],
    ['Gender preference', property.genderPreference], ['Facilities', property.amenities.join(', ') || 'None listed'],
    ['Nearby universities', property.nearbyUniversities.join(', ') || 'None listed'],
  ]
  return (
    <>
      <h1 className="section-title break-words">{property.title}</h1>
      <p className="mt-2 text-sm text-muted">{statusLabels[property.status]} · {property.isAvailable ? 'Available' : 'Occupied'}{property.isDemo && ' · Demo listing'}</p>
      {property.rejectionReason && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm break-words text-red-900">Rejection reason: {property.rejectionReason}</p>}
      {property.status === 'pending' && !property.isDemo && (
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="button button-primary" type="button" onClick={() => onReview('approve')}>Approve property</button>
          <button className="button button-outline text-red-800" type="button" onClick={() => onReview('reject')}>Reject property</button>
        </div>
      )}
      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="owner-panel-light">
          <h2 className="font-semibold">Property information</h2>
          <p className="mt-3 text-sm leading-6 break-words whitespace-pre-wrap text-muted">{property.description}</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold text-brand-dark">{label}</dt>
                <dd className="mt-1 text-sm break-words text-muted">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="owner-panel-light">
          <h2 className="font-semibold">Property owner</h2>
          {property.owner ? (
            <div className="mt-3 grid gap-1 text-sm break-words text-muted">
              <p>{property.owner.fullName} · {roleLabels[property.owner.role]}</p><p className="break-all">{property.owner.email}</p><p>{property.owner.phone}</p>
            </div>
          ) : <p className="mt-3 text-sm text-muted">No owner account is associated with this listing.</p>}
          {property.contact && (
            <div className="mt-4 border-t border-line pt-4">
              <h3 className="text-sm font-semibold">Listing contact</h3>
              <p className="mt-2 text-sm break-words text-muted">{property.contact.name} · {property.contact.phone}</p>
              {property.contact.email && <p className="mt-1 text-sm break-all text-muted">{property.contact.email}</p>}
            </div>
          )}
        </section>
      </div>
      <section className="owner-panel-light mt-4">
        <h2 className="font-semibold">Photos</h2>
        {property.images.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {property.images.map(image => <li key={image.src}><img className="owner-preview" src={import.meta.env.MODE !== 'portfolio' && image.src.startsWith('/api/') ? apiBaseUrl + image.src : image.src} alt={image.alt} loading="lazy" /></li>)}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">No photos are attached.</p>}
      </section>
      {children}
    </>
  )
}
