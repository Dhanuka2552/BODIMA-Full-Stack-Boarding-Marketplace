import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { accountRequest } from '../auth/api'
import { useAuth } from '../auth/context'
import { LoadError, PageControls } from './Notifications'
import { formatTimestamp, useCommunicationResource, type Page } from './resource'

interface ConversationSummary {
  _id: string
  propertyTitle: string
  createdAt: string
  respondedAt?: string
  unread: number
}

interface ConversationData {
  id: string
  propertyTitle: string
  question: string
  createdAt: string
  reply?: string
  respondedAt?: string
  canReply: boolean
  canSend: boolean
  propertyExists: boolean
  unread: number
  next: string | null
  messages: { id: string; text: string; createdAt: string; mine: boolean; readAt?: string }[]
}

export function MessagingSection() {
  const inbox = useCommunicationResource<Page<ConversationSummary>>('messages', 12000)
  return <section id="messages" className="mt-8 scroll-mt-24" aria-labelledby="dashboard-messages-heading">
    <h2 id="dashboard-messages-heading" className="section-title">Messages</h2>
    {inbox.loading && <p className="mt-2 text-sm" role="status">Checking messages…</p>}
    {inbox.error && <LoadError message={inbox.error} retry={inbox.reload} />}
    {inbox.data && <p className="mt-2 text-sm text-muted">{inbox.data.unread} unread {inbox.data.unread === 1 ? 'message' : 'messages'}</p>}
    <Link className="button button-outline mt-3" to="/messages">Open conversations</Link>
  </section>
}

function Inbox() {
  const [page, setPage] = useState(1)
  const inbox = useCommunicationResource<Page<ConversationSummary>>(`messages?page=${page}`, 12000)
  return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <h1 className="section-title">Messages</h1>
    <div className="auth-card mt-4 max-w-2xl">
      {inbox.loading && <p role="status">Loading conversations…</p>}
      {inbox.error && <LoadError message={inbox.error} retry={inbox.reload} />}
      {inbox.data && <>
        <p className="text-sm text-muted">{inbox.data.unread} unread {inbox.data.unread === 1 ? 'message' : 'messages'}</p>
        {inbox.data.items.length ? <ul className="mt-3 divide-y divide-line">{inbox.data.items.map(row => <li key={row._id} className="min-w-0 py-3">
          <Link className="inline-block break-words font-semibold underline-offset-4 hover:underline" to={`/messages/${row._id}`}>{row.propertyTitle}</Link>
          <p className="mt-1 text-sm text-muted">
            <time dateTime={row.createdAt}>{formatTimestamp(row.createdAt)}</time>
            {!row.respondedAt && ' · Awaiting owner reply'}
            {!!row.unread && <span className="font-semibold text-brand-dark"> · {row.unread} unread</span>}
          </p>
        </li>)}</ul> : <p className="mt-2 text-sm text-muted">No conversations on this page.</p>}
        <PageControls page={page} pages={Math.ceil(inbox.data.total / inbox.data.pageSize)} onPage={setPage} />
      </>}
    </div>
  </main>
}

function Thread({ id }: { id: string }) {
  const { user } = useAuth()
  const [cursor, setCursor] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [readError, setReadError] = useState('')
  const [status, setStatus] = useState('')
  const thread = useCommunicationResource<ConversationData>(`messages/${encodeURIComponent(id)}${cursor ? `?before=${cursor}` : ''}`, cursor ? 0 : 8000)
  const { data, reload } = thread

  useEffect(() => {
    const ids = data?.messages.filter(row => !row.mine && !row.readAt).map(row => row.id)
    if (!ids?.length || document.visibilityState === 'hidden') return
    const controller = new AbortController()
    accountRequest(`messages/${id}/read`, 'PATCH', { ids }, controller.signal).then(() => {
      if (controller.signal.aborted) return
      setReadError('')
      reload()
    }).catch(() => {
      if (!controller.signal.aborted) setReadError('Unable to mark messages as read.')
    })
    return () => controller.abort()
  }, [data, id, reload])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!data || sending) return
    setSending(true)
    setSendError('')
    setStatus('')
    try {
      if (data.canReply) await accountRequest(`owner/requests/inquiries/${id}`, 'PATCH', { response: draft })
      else await accountRequest(`messages/${id}/messages`, 'POST', { text: draft })
      setDraft('')
      setStatus('Message sent.')
      setCursor(null)
      reload()
    } catch (problem) {
      setSendError(problem instanceof Error ? problem.message : 'Unable to send your message.')
      reload()
    } finally {
      setSending(false)
    }
  }

  return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <Link className="button button-outline mb-4" to="/messages">All conversations</Link>
    <h1 className="section-title break-words">{data?.propertyTitle ?? 'Conversation'}</h1>
    {thread.loading && <p className="mt-3" role="status">Loading messages…</p>}
    {thread.error && <LoadError message={thread.error} retry={reload} />}
    {data && <div className="auth-card mt-4 max-w-2xl">
      {!data.propertyExists && <p className="mb-3 text-sm text-muted">The property was removed. Conversation history remains available.</p>}
      <p className="mb-3 text-sm text-muted">{data.unread} unread {data.unread === 1 ? 'message' : 'messages'}</p>
      <Link className="text-sm text-brand-accent underline" to={'/support?conversation=' + id}>Report this user</Link>
      {readError && <LoadError message={readError} retry={reload} />}
      <ol className="space-y-3" aria-label="Conversation messages">
        <MessageEntry label={user?.role === 'tenant' ? 'You · Inquiry' : 'Tenant · Inquiry'} text={data.question} date={data.createdAt} />
        {data.reply && data.respondedAt && <MessageEntry label={user?.role === 'property_owner' ? 'You · Inquiry reply' : 'Owner · Inquiry reply'} text={data.reply} date={data.respondedAt} />}
        {data.messages.map(row => <MessageEntry key={row.id} label={row.mine ? 'You' : user?.role === 'tenant' ? 'Owner' : 'Tenant'} text={row.text} date={row.createdAt} />)}
      </ol>
      {(data.next || cursor) && <div className="mt-3 flex flex-wrap gap-2">
        {data.next && <button type="button" className="button button-outline" onClick={() => setCursor(data.next)}>Older messages</button>}
        {cursor && <button type="button" className="button button-outline" onClick={() => setCursor(null)}>Latest messages</button>}
      </div>}
      {!data.reply && !data.canReply && <p className="mt-4 text-sm text-muted">The owner can reply to your inquiry before follow-up messaging opens.</p>}
      {(data.canSend || data.canReply) && <form className="mt-5" onSubmit={submit}>
        <label className="text-sm font-semibold">{data.canReply ? 'Reply to inquiry' : 'Your message'}
          <textarea className="auth-input mt-1 w-full" rows={3} maxLength={2000} value={draft} onChange={event => setDraft(event.target.value)} required disabled={sending} />
        </label>
        <button type="submit" className="button button-primary mt-2 disabled:opacity-60" disabled={sending || !draft.trim()}>{sending ? 'Sending…' : 'Send message'}</button>
      </form>}
      {sendError && <p className="mt-3 text-sm text-red-800" role="alert">{sendError}</p>}
      {status && <p className="mt-3 text-sm" role="status">{status}</p>}
    </div>}
  </main>
}

function MessageEntry({ label, text, date }: { label: string; text: string; date: string }) {
  return <li className="min-w-0 rounded-lg bg-brand-background p-3">
    <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
      <span className="font-semibold">{label}</span>
      <time className="text-xs text-muted" dateTime={date}>{formatTimestamp(date)}</time>
    </div>
    <p className="mt-2 break-words whitespace-pre-wrap text-sm">{text}</p>
  </li>
}

export function MessagesPage() {
  const { id } = useParams()
  const { user } = useAuth()
  if (user?.role === 'admin') return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <h1 className="section-title">Messages</h1><p className="mt-3">Conversations are available to tenants and property owners.</p>
  </main>
  return id ? <Thread key={id} id={id} /> : <Inbox />
}
