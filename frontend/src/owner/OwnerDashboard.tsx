import { Building2, CalendarClock, CircleCheck, House, MapPin, Plus, SquarePen, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MessagingSection } from '../communication/Messages'
import { DashboardSectionLink } from '../components/DashboardSectionLink'
import { apiBaseUrl } from '../data/api'
import { RequestHistory } from '../requests/RequestHistory'
import { ownerRequest, statusLabels, type DashboardData, type OwnedProperty } from './api'
import { PropertyForm } from './PropertyForm'

const statCards = [
  ['total', 'Total properties', Building2],
  ['available', 'Available', CircleCheck],
  ['occupied', 'Occupied', House],
  ['pending', 'Pending approval', CalendarClock],
] as const

const rentFormat = new Intl.NumberFormat('en-LK')
const statusStyles: Record<OwnedProperty['status'], string> = {
  pending: 'bg-amber-50 text-amber-900',
  published: 'bg-brand-background text-brand-dark',
  rejected: 'bg-red-50 text-red-900',
  draft: 'bg-slate-100 text-slate-800',
  archived: 'bg-slate-100 text-slate-800',
}

type DashboardState = { status: 'loading' | 'error' } | { status: 'ready'; data: DashboardData }

export function OwnerDashboard() {
  const { hash } = useLocation()
  const activeSection = !hash || hash.startsWith('#property-') ? '#owner-listings-heading' : hash
  const [dashboard, setDashboard] = useState<DashboardState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [editor, setEditor] = useState<'new' | OwnedProperty | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    ownerRequest<DashboardData>('', 'GET', undefined, controller.signal).then(data => {
      if (!controller.signal.aborted) setDashboard({ status: 'ready', data })
    }).catch(() => {
      if (!controller.signal.aborted) setDashboard({ status: 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  function reload() {
    setDashboard({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  function showEditor(value: 'new' | OwnedProperty | null) {
    setEditor(value)
    setConfirmId(null)
    setError('')
    window.scrollTo(0, 0)
  }

  async function deleteProperty(id: string) {
    setDeleting(true)
    setError('')
    setNotice('')
    try {
      await ownerRequest<void>(`/${id}`, 'DELETE')
      setConfirmId(null)
      setNotice('Property deleted.')
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete the property.')
    } finally {
      setDeleting(false)
    }
  }

  const data = dashboard.status === 'ready' ? dashboard.data : null
  useEffect(() => {
    if (data && (hash === '#owner-listings-heading' || hash.startsWith('#property-'))) {
      const target = document.getElementById(hash.slice(1)) ?? document.getElementById('owner-listings-heading')
      target?.scrollIntoView()
    }
  }, [data, hash])
  return (
    <main id="main-content" tabIndex={-1} className="bg-brand-background">
      <div className="container-shell section-space">
        {editor ? (
          <PropertyForm property={editor === 'new' ? undefined : editor} onCancel={() => showEditor(null)} onSaved={message => {
            setNotice(message)
            showEditor(null)
            reload()
          }} />
        ) : (
          <>
            <header className="owner-panel flex-wrap">
              <div>
                <h1 className="section-title">Property owner dashboard</h1>
                <p className="mt-2 max-w-lg text-sm leading-6 text-blue-50">Manage your listings, room availability, and property photos.</p>
              </div>
              <button className="button bg-white text-brand-dark hover:bg-blue-50 disabled:opacity-60" type="button" disabled={deleting} onClick={() => showEditor('new')}>
                <Plus size={18} aria-hidden="true" /> Add property
              </button>
            </header>
            <nav aria-label="Owner dashboard sections" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand-dark">
              <DashboardSectionLink section="owner-listings-heading" current={activeSection}>Your properties</DashboardSectionLink>
              <DashboardSectionLink section="booking-requests">Booking Requests</DashboardSectionLink>
              <DashboardSectionLink section="inquiries">Property Inquiries</DashboardSectionLink>
              <DashboardSectionLink section="messages">Messages</DashboardSectionLink>
            </nav>
            {notice && <p className="mt-4 text-sm font-semibold text-brand-dark" role="status">{notice}</p>}
            {error && <p className="mt-4 text-sm text-red-800" role="alert">{error}</p>}
            {dashboard.status === 'loading' && <p className="py-8 text-sm text-muted" role="status">Loading properties…</p>}
            {dashboard.status === 'error' && (
              <div className="owner-panel-light mt-5">
                <p role="alert">Your properties couldn’t load.</p>
                <button className="button button-outline mt-3" type="button" onClick={reload}>Try again</button>
              </div>
            )}
            {data && (
              <>
                <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {statCards.map(([key, label, Icon]) => (
                    <div className="owner-panel-light" key={key}>
                      <Icon className="text-brand-accent" size={20} aria-hidden="true" />
                      <dt className="mt-3 text-sm text-muted">{label}</dt>
                      <dd className="mt-1 text-2xl font-bold text-brand-dark">{data.stats[key]}</dd>
                    </div>
                  ))}
                </dl>
                <section className="mt-8" aria-labelledby="owner-listings-heading">
                  <h2 id="owner-listings-heading" className="section-title">Your properties</h2>
                  {hash.startsWith('#property-') && !data.properties.some(property => hash === `#property-${property.id}`) &&
                    <p className="mt-2 text-sm text-muted">The property from this notification is no longer on your dashboard.</p>}
                  {!data.properties.length ? (
                    <p className="owner-panel-light mt-4 text-sm text-muted">Your properties will appear here after you add your first listing.</p>
                  ) : (
                    <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                      {data.properties.map(property => (
                        <article className="owner-listing scroll-mt-24" key={property.id} id={`property-${property.id}`}>
                          {property.images[0] && <img src={apiBaseUrl + property.images[0].src} width="120" height="112" alt={property.images[0].alt} loading="lazy" />}
                          <div className="min-w-0 flex-1">
                            <h3 className="break-words font-semibold">{property.title}</h3>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin size={15} className="shrink-0" aria-hidden="true" /> <span className="min-w-0 break-words">{property.location}</span></p>
                            <p className="mt-2 text-sm font-semibold text-brand-dark">LKR {rentFormat.format(property.monthlyRent)} / month</p>
                            <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                              <span className="rounded bg-brand-background px-2 py-1 text-brand-dark">{property.isAvailable ? 'Available' : 'Occupied'}</span>
                              <span className={`rounded px-2 py-1 ${statusStyles[property.status]}`}>{statusLabels[property.status]}</span>
                            </div>
                            {property.rejectionReason && <p className="mt-3 text-sm break-words text-red-800">Rejection reason: {property.rejectionReason}</p>}
                            {confirmId === property.id ? (
                              <div className="mt-3">
                                <p className="text-sm text-muted">Delete this property and its photos?</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button className="button bg-red-800 text-white hover:bg-red-900 disabled:opacity-60" type="button" disabled={deleting} onClick={() => void deleteProperty(property.id)}>{deleting ? 'Deleting…' : 'Confirm delete'}</button>
                                  <button className="button button-outline" type="button" disabled={deleting} onClick={() => setConfirmId(null)}>Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button className="button button-outline" type="button" disabled={deleting} aria-label={`Edit ${property.title}`} onClick={() => showEditor(property)}><SquarePen size={16} aria-hidden="true" /> Edit</button>
                                <button className="button button-outline text-red-800" type="button" disabled={deleting} aria-label={`Delete ${property.title}`} onClick={() => setConfirmId(property.id)}><Trash2 size={16} aria-hidden="true" /> Delete</button>
                              </div>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
            <RequestHistory scope="owner" />
            <MessagingSection />
          </>
        )}
      </div>
    </main>
  )
}
