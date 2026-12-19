import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Pagination } from './admin/AdminDashboard'
import { accountRequest } from './auth/api'
import { useAuth } from './auth/context'
import { ActionForm, CurrentPassword } from './auth/Security'

const topics = { property: 'Report a listing', user: 'Report a user', support: 'Get help', deletion: 'Account deletion' }
interface Case {
  _id: string
  kind: keyof typeof topics
  details?: string
  response?: string
  status: string
  requester?: string
  subject?: string
  propertyId?: string
  inquiryId?: string
  createdAt: string
}
interface Result { items: Case[]; total: number; page: number; pageSize: number }

export function CaseHistory({ admin = false }: { admin?: boolean }) {
  const [result, setResult] = useState<Result>()
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState('')
  function reload(message: string, next = 1) {
    setNotice(message)
    setResult(undefined)
    setFailed(false)
    setPage(next)
    setAttempt(n => n + 1)
  }
  useEffect(() => {
    const abort = new AbortController()
    const path = (admin ? 'admin/' : '') + 'cases?page=' + page
    accountRequest<Result>(path, 'GET', undefined, abort.signal).then(value => {
      if (!abort.signal.aborted && value) setResult(value)
    }).catch(() => { if (!abort.signal.aborted) setFailed(true) })
    return () => abort.abort()
  }, [page, attempt, admin])
  return <section className="grid min-w-0 gap-4">
    {admin ? <h1 className="section-title">Open cases</h1> : <h2 className="section-title">Your requests</h2>}
    <p role="status">{notice}</p>
    {failed ? <div role="alert">Unable to load cases. <button className="button button-outline" onClick={() => reload('', page)}>Try again</button></div>
      : !result ? <p role="status">Loading cases…</p> : <>
        {!result.items.length && <p>No cases on this page.</p>}
        {result.items.map(row => <article key={row._id} className="auth-card min-w-0 break-words text-sm">
          <h3 className="font-semibold">{topics[row.kind]} · {row.status}</h3>
          <p className="my-2 text-muted">{new Date(row.createdAt).toLocaleDateString()} · {row._id}</p>
          {row.details && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{row.details}</p>}
          {row.response && <p className="mt-3 [overflow-wrap:anywhere]">Support reply · {row.response}</p>}
          {admin && <>
            <p className="mt-3">Requester · {row.requester}</p>
            {row.subject && <p>Reported account · {row.subject}</p>}
            {row.propertyId && <Link className="underline" to={'/admin/properties/' + row.propertyId}>Review listing</Link>}
            {row.inquiryId && <p>Conversation reference · {row.inquiryId}</p>}
            {row.kind === 'deletion' && <p className="mt-3">Referral requires a separate business review. This does not erase records.</p>}
            <ActionForm label="Confirm decision" after={() => reload('Decision recorded.')} submit={async data => {
              await accountRequest('admin/cases/' + row._id, 'PATCH', Object.fromEntries(data))
              return 'Decision recorded.'
            }}>
              <label className="auth-label">Outcome<select className="auth-input" name="status" required defaultValue="">
                <option value="" disabled>Select an outcome</option>
                {row.kind !== 'deletion' && <option value="resolved">Resolved</option>}
                <option value="declined">Declined</option><option value="referred">Referred for further review</option>
              </select></label>
              <label className="auth-label">Reply visible to requester<textarea name="response" className="auth-input" required maxLength={1000} /></label>
              {import.meta.env.MODE !== 'portfolio' && <CurrentPassword />}
            </ActionForm>
          </>}
          {!admin && row.kind === 'deletion' && row.status === 'open' &&
            <ActionForm label="Withdraw deletion request" after={() => reload('Deletion request withdrawn.')} submit={async () => {
              await accountRequest('cases/' + row._id + '/withdraw', 'PATCH', {})
              return 'Withdrawn.'
            }}><label><input type="checkbox" required /> Confirm withdrawal</label></ActionForm>}
        </article>)}
        <Pagination data={result} onPage={next => reload('', next)} />
      </>}
  </section>
}

function RequestForm() {
  const [params] = useSearchParams()
  const property = params.get('property')
  const thread = params.get('conversation')
  const [topic, setTopic] = useState(property ? 'property' : thread ? 'user' : 'support')
  const [revision, setRevision] = useState(0)
  return <>
    <div className="auth-card my-6">
      <p>Send a private request to the BODIMA administrators. Replies appear below. Never include passwords, payment details or recovery codes.</p>
      <ActionForm label="Send request" after={() => setRevision(n => n + 1)} submit={async data => {
        await accountRequest('cases', 'POST', {
          kind: topic, details: data.get('details'),
          reference: topic === 'property' ? data.get('reference') : topic === 'user' && thread ? thread : undefined,
        })
        return 'Request received. Check your request history for updates.'
      }}>
        <label className="auth-label">Topic<select className="auth-input" value={topic} onChange={event => setTopic(event.target.value)}>
          <option value="support">General support</option><option value="property">Fraudulent or inappropriate listing</option><option value="user">Inappropriate user</option>
        </select></label>
        {topic === 'property' && <label className="auth-label">Listing ID from the property link<input className="auth-input" name="reference" required defaultValue={property ?? ''} pattern="[0-9a-fA-F]{24}" /></label>}
        {topic === 'user' && <p className="text-sm">{thread ? 'This reports the other participant in your conversation.' : 'Describe who was involved and where the incident occurred.'}</p>}
        <label className="auth-label">What happened?<textarea className="auth-input" name="details" rows={5} required maxLength={1500} /></label>
      </ActionForm>
    </div>
    <CaseHistory key={revision} />
  </>
}

export function SupportPage() {
  const { user, checking } = useAuth()
  const location = useLocation()
  return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <div className="mx-auto max-w-2xl">
      <h1 className="section-title">Support and reports</h1>
      <p className="mt-3">If you suspect fraud, stop the exchange and keep relevant details. Use the listing or conversation report link when possible.</p>
      <p className="my-3 text-sm text-muted">No external support address or phone line has been approved. <Link className="underline" to="/policies">Read our draft policies</Link></p>
      {checking ? <p role="status">Checking your session…</p> : user ? <RequestForm key={user.id + location.search} />
        : <Link className="button button-primary" to="/login" state={{ from: location.pathname + location.search }}>Sign in to contact support</Link>}
    </div>
  </main>
}
