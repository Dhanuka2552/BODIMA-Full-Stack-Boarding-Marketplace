import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { accountRequest } from '../auth/api'

type Status = 'pending' | 'accepted' | 'rejected' | 'cancelled'
const statuses: Record<Status, string> = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', cancelled: 'Cancelled' }

interface RequestItem {
  id: string
  propertyTitle: string
  createdAt: string
}
interface Booking extends RequestItem {
  moveIn: string
  moveOut: string
  durationMonths: number
  status: Status
  message?: string
  rejectionReason?: string
  canAccept?: boolean
  tenant?: { name: string; email?: string } | null
}
interface Inquiry extends RequestItem {
  message: string
  response?: string
  respondedAt?: string
}
interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  counts?: Record<Status, number>
}

type Mutate = (id: string, method: 'POST' | 'PATCH', notice: string, body?: object) => Promise<void>

function History<T extends RequestItem>({ name, heading, scope, resource, empty, bookingId, render }: {
  name: string
  heading: string
  scope: 'tenant' | 'owner'
  resource: 'bookings' | 'inquiries'
  empty: string
  bookingId?: string
  render: (row: T, mutate: Mutate, busy: boolean) => ReactNode
}) {
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState<Page<T>>()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const path = `${scope}/requests/${resource}`
  useEffect(() => {
    const controller = new AbortController()
    const search = new URLSearchParams({ page: String(page) })
    if (bookingId) search.set('booking', bookingId)
    accountRequest<Page<T>>(`${path}?${search}`, 'GET', undefined, controller.signal).then(result => {
      if (result && !controller.signal.aborted) setData(result)
    }).catch((problem: Error) => {
      if (!controller.signal.aborted) setLoadError(problem.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [path, page, attempt, bookingId])

  function reload(next = page) {
    setLoading(true)
    setLoadError('')
    setPage(next)
    setAttempt(current => current + 1)
  }

  async function mutate(id: string, method: 'POST' | 'PATCH', message: string, body?: object) {
    if (busy) return
    setBusy(true)
    setNotice('')
    setActionError('')
    try {
      await accountRequest(`${path}/${id}`, method, body)
      setNotice(message)
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : 'The request could not be updated.')
    } finally {
      setBusy(false)
      reload()
    }
  }

  const pages = data ? Math.ceil(data.total / data.pageSize) : 0
  return (
    <section id={name} className="mt-8 scroll-mt-24" aria-labelledby={`${name}-heading`}>
      <h2 id={`${name}-heading`} className="section-title">{heading}</h2>
      {bookingId && <Link className="mt-2 inline-block text-sm font-semibold underline" to={`/${scope}#${name}`}>Show all bookings</Link>}
      {data?.counts && <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(data.counts).map(([status, count]) => <div key={status} className="owner-panel-light">
          <dt className="text-sm text-muted">{statuses[status as Status]}</dt><dd className="mt-1 text-xl font-semibold">{count}</dd>
        </div>)}
      </dl>}
      {notice && <p className="mt-3 text-sm" role="status">{notice}</p>}
      {actionError && <p className="mt-3 text-sm text-red-800" role="alert">{actionError}</p>}
      {busy && <p className="mt-3 text-sm" role="status">Updating request…</p>}
      {loading && <p className="mt-3 text-sm" role="status">Loading {heading.toLowerCase()}…</p>}
      {loadError && <div className="mt-3">
        <p role="alert">{loadError}</p><button type="button" className="button button-outline mt-2" onClick={() => reload()}>Try again</button>
      </div>}
      {data && data.page === page && !loadError && (data.items.length ? <div className={`mt-4 grid gap-4 lg:grid-cols-2 ${data.items.length > 2 ? '2xl:grid-cols-3' : ''}`}>
        {data.items.map(row => <article key={row.id} className="auth-card min-w-0 break-words">
          <h3 className="font-semibold">{row.propertyTitle}</h3>
          <p className="mt-1 text-sm text-muted">Sent {new Date(row.createdAt).toLocaleDateString('en-LK', { timeZone: 'Asia/Colombo' })}</p>
          {render(row, mutate, busy || loading)}
        </article>)}
      </div> : <p className="mt-3 text-sm text-muted">{page > 1 ? 'No requests on this page.' : empty}</p>)}
      {(pages > 1 || page > 1) && !loadError && <nav className="mt-4 flex flex-wrap items-center gap-3" aria-label={`${heading} pages`}>
        <button className="button button-outline disabled:opacity-60" type="button" disabled={page <= 1 || busy || loading} onClick={() => reload(page - 1)}>Previous</button>
        <span className="text-sm">Page {page} of {pages || 1}</span>
        <button className="button button-outline disabled:opacity-60" type="button" disabled={page >= pages || busy || loading} onClick={() => reload(page + 1)}>Next</button>
      </nav>}
    </section>
  )
}

function BookingActions({ row, scope, mutate, busy }: { row: Booking; scope: 'tenant' | 'owner'; mutate: Mutate; busy: boolean }) {
  const [rejecting, setRejecting] = useState(false)
  if (row.status !== 'pending') return null
  if (scope === 'tenant') return (
    <button type="button" className="button button-outline mt-4" disabled={busy} onClick={() => {
      if (window.confirm('Cancel this pending booking request?')) void mutate(`${row.id}/cancel`, 'POST', 'Booking request cancelled.')
    }}>Cancel request</button>
  )
  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!window.confirm('Reject this booking request?')) return
    const reason = String(new FormData(event.currentTarget).get('reason'))
    void mutate(row.id, 'PATCH', 'Booking request rejected.', { action: 'reject', reason })
  }
  return (
    <div className="mt-4">
      {!row.canAccept && <p className="mb-2 text-sm text-muted">The listing or requested move-in date is unavailable for acceptance.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button button-primary disabled:opacity-60" disabled={busy || !row.canAccept} onClick={() => {
          if (window.confirm('Accept this request and reserve the requested dates?')) void mutate(row.id, 'PATCH', 'Booking request accepted.', { action: 'accept' })
        }}>Accept</button>
        <button type="button" className="button button-outline" disabled={busy} aria-expanded={rejecting} onClick={() => setRejecting(value => !value)}>Reject</button>
      </div>
      {rejecting && <form className="mt-3" onSubmit={reject}>
        <label className="text-sm font-semibold">Rejection reason (optional)
          <textarea className="auth-input mt-1 w-full" name="reason" rows={2} maxLength={500} disabled={busy} />
        </label>
        <button type="submit" className="button button-outline mt-2" disabled={busy}>Confirm rejection</button>
      </form>}
    </div>
  )
}

export function RequestHistory({ scope }: { scope: 'tenant' | 'owner' }) {
  const owner = scope === 'owner'
  const [search] = useSearchParams()
  const booking = search.get('booking') ?? ''
  const bookingId = /^[a-f\d]{24}$/i.test(booking) ? booking : undefined
  return (
    <>
      <History<Booking> key={bookingId} bookingId={bookingId} name={owner ? 'booking-requests' : 'my-bookings'} heading={owner ? 'Booking Requests' : 'My Bookings'} scope={scope} resource="bookings"
        empty={bookingId ? 'This booking is unavailable.' : owner ? 'No booking requests for your properties yet.' : 'You have no booking requests yet.'}
        render={(row, mutate, busy) => <>
          <p className="mt-2 text-sm font-semibold">{statuses[row.status]}</p>
          <p className="mt-1 text-sm">Move-in {row.moveIn} · {row.durationMonths} {row.durationMonths === 1 ? 'month' : 'months'}</p>
          <p className="mt-1 text-sm text-muted">Move-out {row.moveOut}</p>
          {row.tenant && <p className="mt-2 text-sm">Tenant {row.tenant.name}{row.tenant.email && <> · <span className="break-all">{row.tenant.email}</span></>}</p>}
          {row.message && <p className="mt-2 text-sm whitespace-pre-wrap">{row.message}</p>}
          {row.rejectionReason && <p className="mt-2 text-sm">Reason — {row.rejectionReason}</p>}
          <BookingActions row={row} scope={scope} mutate={mutate} busy={busy} />
        </>} />
      <History<Inquiry> name="inquiries" heading={owner ? 'Property Inquiries' : 'My Inquiries'} scope={scope} resource="inquiries"
        empty={owner ? 'No inquiries for your properties yet.' : 'You have no property inquiries yet.'}
        render={(row, mutate, busy) => <>
          <p className="mt-2 text-sm whitespace-pre-wrap">{row.message}</p>
          {row.response ? <div className="mt-3 rounded-md bg-brand-background p-3">
            <p className="text-sm font-semibold">Owner response</p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{row.response}</p>
          </div> : owner ? <form className="mt-4" onSubmit={event => {
            event.preventDefault()
            const response = String(new FormData(event.currentTarget).get('response'))
            void mutate(row.id, 'PATCH', 'Response sent.', { response })
          }}>
            <label className="text-sm font-semibold">Your response
              <textarea className="auth-input mt-1 w-full" name="response" rows={3} maxLength={2000} required disabled={busy} />
            </label>
            <button type="submit" className="button button-primary mt-2" disabled={busy}>Send response</button>
          </form> : <p className="mt-3 text-sm text-muted">Awaiting owner response.</p>}
          <Link className="mt-3 inline-block text-sm font-semibold underline" to={`/messages/${row.id}`}>Open conversation</Link>
        </>} />
    </>
  )
}
