import { Building2, ClipboardCheck, House, LayoutDashboard, UsersRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAdminData, type AdminStats, type PageData } from './api'

const navigation = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/properties', label: 'Properties', icon: Building2 },
  { to: '/admin/users', label: 'Users', icon: UsersRound },
  { to: '/admin/cases', label: 'Support and reports', icon: ClipboardCheck },
]

const statistics = [
  { title: 'People', icon: UsersRound, entries: [['users', 'Registered users'], ['tenants', 'Tenants'], ['propertyOwners', 'Property owners']] },
  { title: 'Property reviews', icon: ClipboardCheck, entries: [['totalProperties', 'Total properties'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']] },
  { title: 'Availability', icon: House, entries: [['available', 'Available'], ['occupied', 'Occupied']] },
] as const

export function AdminDashboard() {
  return (
    <main id="main-content" tabIndex={-1} className="bg-brand-background">
      <div className="container-shell grid gap-5 py-8 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-7 lg:py-12">
        <aside className="rounded-2xl bg-brand-dark p-4 text-white lg:sticky lg:top-4 lg:self-start">
          <p className="mb-3 px-2 text-sm font-semibold">BODIMA administration</p>
          <nav className="flex flex-wrap gap-2 lg:grid" aria-label="Admin navigation">
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === '/admin'} className="route-tab route-tab-on-dark inline-flex min-h-11 items-center gap-2 px-3 text-sm">
                <Icon size={17} aria-hidden="true" />{label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </main>
  )
}

export function AdminFeedback({ state, reload }: {
  state: { status: 'loading' } | { status: 'error'; message: string }; reload: () => void
}) {
  return (
    <div className="owner-panel-light mt-5 text-sm">
      {state.status === 'loading' ? <p role="status">Loading…</p> : (
        <>
          <p role="alert" className="text-red-800">{state.message}</p>
          <button className="button button-outline mt-4" type="button" onClick={reload}>Try again</button>
        </>
      )}
    </div>
  )
}

export function Pagination({ data, onPage }: { data: PageData<unknown>; onPage: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(data.total / data.pageSize))
  if (last === 1 && data.page === 1) return null
  return (
    <nav className="mt-4 flex flex-wrap items-center gap-3 text-sm" aria-label="Pagination">
      <button className="button button-outline disabled:opacity-60" type="button" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
      <span>Page {data.page} of {last}</span>
      <button className="button button-outline disabled:opacity-60" type="button" disabled={data.page >= last} onClick={() => onPage(data.page + 1)}>Next</button>
    </nav>
  )
}

export function AdminOverview() {
  const { state, reload } = useAdminData<AdminStats>('/stats')
  return (
    <>
      <h1 className="section-title">Admin overview</h1>
      <p className="mt-2 text-sm text-muted">Registered accounts, listing reviews, and room availability.</p>
      {state.status !== 'ready' ? <AdminFeedback state={state} reload={reload} /> : (
        <div className="mt-5 grid gap-4">
          {statistics.map(({ title, icon: Icon, entries }) => (
            <section className="owner-panel-light" key={title}>
              <h2 className="flex items-center gap-2 font-semibold"><Icon size={20} className="text-brand-accent" aria-hidden="true" />{title}</h2>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
                {entries.map(([key, label]) => (
                  <div className="rounded-xl bg-brand-background p-3" key={key}>
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="mt-1 text-2xl font-bold text-brand-dark">{state.data[key]}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
