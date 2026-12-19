import { demoRequest } from '../data/simulation'
import { ArrowUpRight, Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AdminFeedback, Pagination } from './AdminDashboard'
import { roleLabels, statusLabels, useAdminData, type AdminPropertySummary, type AdminUser, type PageData } from './api'

export function AdminProperties() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page) })
  if (status) query.set('status', status)
  const { state, reload } = useAdminData<PageData<AdminPropertySummary>>(`/properties?${query}`)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="section-title">Property reviews</h1>
        <div>
          <label className="auth-label" htmlFor="review-status-filter">Review status</label>
          <select className="auth-input" id="review-status-filter" value={status} onChange={event => {
            setStatus(event.currentTarget.value); setPage(1)
          }}>
            <option value="">All statuses</option><option value="pending">Pending approval</option>
            <option value="approved">Approved</option><option value="rejected">Rejected</option>
            <option value="draft">Draft</option><option value="archived">Archived</option>
          </select>
        </div>
      </div>
      {state.status !== 'ready' ? <AdminFeedback state={state} reload={reload} /> : (
        <>
          <p className="mt-4 text-sm text-muted" role="status">{state.data.total} {state.data.total === 1 ? 'property' : 'properties'}</p>
          <ul className="mt-3 grid gap-3 xl:grid-cols-2" aria-label="Properties">
            {state.data.items.map(property => (
              <li className="owner-panel-light flex flex-wrap items-center justify-between gap-3" key={property._id}>
                <div className="min-w-0">
                  <h2 className="font-semibold break-words">{property.title}</h2>
                  <p className="mt-1 text-sm break-words text-muted">{property.location} · {property.isAvailable ? 'Available' : 'Occupied'}</p>
                  <p className="mt-2 text-xs font-semibold text-brand-dark">{statusLabels[property.status]}{property.isDemo && ' · Demo listing'}</p>
                </div>
                <Link className="button button-outline" to={property._id} aria-label={`Review ${property.title}`}>View details <ArrowUpRight size={16} aria-hidden="true" /></Link>
              </li>
            ))}
          </ul>
          {!state.data.items.length && <p className="owner-panel-light mt-3 text-sm text-muted">No properties match this status.</p>}
          <Pagination data={state.data} onPage={setPage} />
        </>
      )}
    </>
  )
}

export function AdminUsers() {
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page) })
  if (search) query.set('search', search)
  if (role) query.set('role', role)
  const { state, reload } = useAdminData<PageData<AdminUser>>(`/users?${query}`)

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(draft.trim())
    setPage(1)
  }

  return (
    <>
      <h1 className="section-title">Registered users</h1>
      <form className="owner-panel-light mt-5 flex max-w-4xl flex-wrap items-end gap-3" onSubmit={applySearch}>
        <div className="min-w-0 flex-1 basis-52">
          <label className="auth-label" htmlFor="admin-user-search">Search users</label>
          <input className="auth-input" id="admin-user-search" type="search" placeholder="Name, email, or phone" maxLength={100} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
        </div>
        <div>
          <label className="auth-label" htmlFor="admin-role-filter">Account role</label>
          <select className="auth-input" id="admin-role-filter" value={role} onChange={event => { setRole(event.currentTarget.value); setPage(1) }}>
            <option value="">All roles</option>
            {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <button className="button button-primary" type="submit"><Search size={17} aria-hidden="true" /> Search</button>
      </form>
      {state.status !== 'ready' ? <AdminFeedback state={state} reload={reload} /> : (
        <>
          <p className="mt-4 text-sm text-muted" role="status">{state.data.total} {state.data.total === 1 ? 'user' : 'users'}</p>
          <ul className="mt-3 grid gap-3" aria-label="Users">
            {state.data.items.map(user => (
              <li key={user._id} className="owner-panel-light grid gap-3 sm:grid-cols-[minmax(0,2fr)_1fr_1fr]">
                <div><h2 className="font-semibold break-words">{user.fullName}</h2><p className="text-sm break-all text-muted">{user.email}</p></div>
                <p className="text-sm text-muted">{user.phone}</p>
                {import.meta.env.MODE === 'portfolio' && user.role !== 'admin' && <button className="button button-outline mt-2" onClick={() => {
                  demoRequest('admin/users/' + user._id, 'PATCH')
                  reload()
                }}>{'suspended' in user && user.suspended ? 'Restore access' : 'Suspend user'}</button>}
                <p className="text-sm font-semibold text-brand-dark">{roleLabels[user.role]}</p>
              </li>
            ))}
          </ul>
          {!state.data.items.length && <p className="owner-panel-light mt-3 text-sm text-muted">No users match these filters.</p>}
          <Pagination data={state.data} onPage={setPage} />
        </>
      )}
    </>
  )
}
