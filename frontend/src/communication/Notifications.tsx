import { Bell } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { accountRequest } from '../auth/api'
import { NotificationContext, useNotificationContext, useNotificationPreview, type Notice } from './notificationContext'
import { formatTimestamp, useCommunicationResource, type Page } from './resource'

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const preview = useNotificationPreview()
  return <NotificationContext.Provider value={preview}>{children}</NotificationContext.Provider>
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <div className="mt-3 text-sm"><p className="text-red-800" role="alert">{message}</p><button type="button" className="button button-outline mt-2" onClick={retry}>Try again</button></div>
}

export function PageControls({ page, pages, onPage }: { page: number; pages: number; onPage: (next: number) => void }) {
  if (pages <= 1 && page <= 1) return null
  return <nav className="mt-5 flex flex-wrap items-center gap-2" aria-label="Pages">
    <button className="button button-outline disabled:opacity-60" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
    <span className="text-sm">Page {page} of {Math.max(pages, 1)}</span>
    <button className="button button-outline disabled:opacity-60" type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
  </nav>
}

function NoticeList({ items, unread, reload, compact, onNavigate }: {
  items: Notice[]; unread: number; reload: () => void; compact?: boolean; onNavigate?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function read(id?: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await accountRequest(id ? `notifications/${id}/read` : 'notifications/read-all', 'PATCH')
      reload()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Unable to update notifications.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    {!!unread && <button className="button button-outline mt-2 disabled:opacity-60" type="button" disabled={busy} onClick={() => void read()}>Mark all as read</button>}
    {error && <p className="mt-3 text-sm text-red-800" role="alert">{error}</p>}
    {items.length ? <ul className="mt-3 divide-y divide-line">
      {items.map(item => <li className="min-w-0 py-3" key={item._id}>
        <Link className="inline-block break-words font-semibold underline-offset-4 hover:underline" to={item.href} onClick={() => {
          if (!item.readAt) void read(item._id)
          onNavigate?.()
        }}>{item.title}</Link>
        <p className="mt-1 break-words text-sm text-muted">{item.description}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <time className="text-muted" dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time>
          {!item.readAt && <span className="font-semibold text-brand-dark">Unread</span>}
          {!compact && !item.readAt && <button type="button" className="min-h-9 font-semibold text-brand-accent underline disabled:opacity-60" disabled={busy}
            aria-label={`Mark ${item.title.toLowerCase()} as read`} onClick={() => void read(item._id)}>Mark as read</button>}
        </div>
      </li>)}
    </ul> : <p className="mt-3 text-sm text-muted">No notifications on this page.</p>}
  </>
}

export function NotificationBell() {
  const preview = useNotificationContext()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  if (!preview) return null
  const unread = preview.data?.unread ?? 0
  return (
    <div className="relative shrink-0" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
      }
    }}>
      <button ref={trigger} type="button" className="relative grid size-11 place-items-center rounded-xl border border-line text-brand-dark hover:bg-brand-background"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={open} aria-controls={open ? 'notification-panel' : undefined}
        onClick={() => setOpen(value => !value)}>
        <Bell size={20} aria-hidden="true" />
        {!!unread && <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 rounded-full bg-brand-dark px-1.5 text-xs font-semibold text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && <section id="notification-panel" aria-labelledby="notification-panel-heading"
        className="absolute top-full right-0 z-30 mt-2 max-h-[70vh] w-[min(22rem,calc(100vw-5rem))] overflow-auto rounded-xl border border-line bg-white p-4 shadow-lg lg:right-auto lg:left-0">
        <h2 id="notification-panel-heading" className="font-semibold">Notifications</h2>
        {preview.loading && <p role="status" className="mt-2 text-sm">Loading notifications…</p>}
        {preview.error && <LoadError message={preview.error} retry={preview.reload} />}
        {preview.data && <NoticeList items={preview.data.items.slice(0, 5)} unread={unread} reload={preview.reload} compact onNavigate={() => setOpen(false)} />}
        <Link className="mt-3 inline-flex min-h-9 items-center text-sm font-semibold underline" aria-current={location.pathname === '/notifications' ? 'page' : undefined}
          to="/notifications" onClick={() => setOpen(false)}>View all notifications</Link>
      </section>}
    </div>
  )
}

export function NotificationHistory() {
  const preview = useNotificationContext()
  const [page, setPage] = useState(1)
  const history = useCommunicationResource<Page<Notice>>(`notifications?page=${page}`, 12000)
  const data = history.data
  return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <h1 className="section-title">Notifications</h1>
    <div className="auth-card mt-4 max-w-2xl">
      {history.loading && <p role="status">Loading notifications…</p>}
      {history.error && <LoadError message={history.error} retry={history.reload} />}
      {data && <>
        <p className="text-sm text-muted">{data.unread} unread</p>
        <NoticeList items={data.items} unread={data.unread} reload={() => { history.reload(); preview?.reload() }} />
        <PageControls page={page} pages={Math.ceil(data.total / data.pageSize)} onPage={setPage} />
      </>}
    </div>
  </main>
}
