import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import type { User } from '../auth/api'
import { ListingCard } from '../components/ListingCard'
import { DashboardSectionLink } from '../components/DashboardSectionLink'
import { RequestHistory } from '../requests/RequestHistory'
import { MessagingSection } from '../communication/Messages'
import { FavoriteFeedback } from './FavoriteControls'
import { useActivity } from './activity'

function ProfileForm({ user }: { user: User }) {
  const { updateProfile } = useAuth()
  const [email, setEmail] = useState(user.email)
  const [pending, setPending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const changingEmail = email.trim().toLowerCase() !== user.email

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setPending(true)
    setError('')
    setSuccess(false)
    try {
      await updateProfile({
        fullName: String(fields.get('fullName')),
        email,
        phone: String(fields.get('phone')),
        currentPassword: changingEmail ? String(fields.get('currentPassword')) : undefined,
      })
      setEmail(email.trim().toLowerCase())
      setSuccess(true)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not update your profile.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="auth-card max-w-4xl" aria-labelledby="profile-heading">
      <h2 className="text-xl font-semibold" id="profile-heading">Profile</h2>
      <p className="mt-1 text-sm text-muted">Tenant account</p>
      <form className="mt-4" onSubmit={submit}>
        <fieldset className="grid gap-4 sm:grid-cols-2" disabled={pending} key={JSON.stringify([user.fullName, user.email, user.phone])}>
          <label className="min-w-0 text-sm font-semibold">Full name
            <input className="auth-input mt-1 w-full" name="fullName" defaultValue={user.fullName} autoComplete="name" required minLength={2} maxLength={100} />
          </label>
          <label className="min-w-0 text-sm font-semibold">Email
            <input className="auth-input mt-1 w-full" type="email" name="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required maxLength={254} />
          </label>
          <label className="min-w-0 text-sm font-semibold">Phone
            <input className="auth-input mt-1 w-full" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" required maxLength={32} />
          </label>
          {changingEmail && <label className="min-w-0 text-sm font-semibold">Current password
            <input className="auth-input mt-1 w-full" name="currentPassword" type="password" autoComplete="current-password" required />
          </label>}
        </fieldset>
        <button className="button button-primary mt-4 disabled:opacity-60" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save profile'}</button>
        {success && <p className="mt-3 text-sm" role="status">Profile updated.</p>}
        {error && <p className="mt-3 text-sm" role="alert">{error}</p>}
      </form>
    </section>
  )
}

export function TenantDashboard() {
  const { user } = useAuth()
  const activity = useActivity()
  const refresh = activity?.reload
  useEffect(() => {
    refresh?.()
  }, [refresh])
  if (!user || !activity) return null
  const { data, loading, error, pending, reload, toggle } = activity

  return (
    <main id="main-content" tabIndex={-1} className="container-shell section-space">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="section-title">Tenant dashboard</h1>
        <Link to="/#boardings" className="button button-outline">Find boarding</Link>
      </div>
      <nav aria-label="Tenant dashboard sections" className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand-dark">
        <DashboardSectionLink section="saved">Saved properties</DashboardSectionLink>
        <DashboardSectionLink section="my-bookings">My Bookings</DashboardSectionLink>
        <DashboardSectionLink section="inquiries">My Inquiries</DashboardSectionLink>
        <DashboardSectionLink section="messages">Messages</DashboardSectionLink>
      </nav>
      {import.meta.env.MODE !== 'portfolio' && <ProfileForm user={user} />}
      <div className="tenant-properties">
        <section id="saved" className="mt-8 scroll-mt-24" aria-labelledby="saved-heading">
          <h2 className="section-title" id="saved-heading">Saved properties{data ? ` (${data.favorites.length})` : ''}</h2>
          <FavoriteFeedback />
          {loading && !data && <p className="mt-3" role="status">Loading saved properties and recent views…</p>}
          {error && <div className="mt-3"><p role="alert">{error}</p><button className="button button-outline mt-2" onClick={reload}>Try again</button></div>}
          {data && (data.favorites.length ? (
            <div className="property-grid">
              {data.favorites.map(({ id, property }) => property ? <ListingCard key={id} listing={property} /> : (
                <article key={id} className="auth-card">
                  <h3 className="font-semibold">Property unavailable</h3>
                  <p className="mt-2 text-sm text-muted">This listing is no longer public.</p>
                  <button className="button button-outline mt-4 disabled:opacity-60" disabled={loading || pending || !!error} onClick={() => toggle(id)}>Remove from Saved</button>
                </article>
              ))}
            </div>
          ) : <p className="mt-3 text-muted">Use the heart on a listing to save it here.</p>)}
        </section>
        <section className="mt-8" aria-labelledby="recent-heading">
          <h2 className="section-title" id="recent-heading">Recently viewed</h2>
          {data && (data.recent.length ? (
            <div className="property-grid">
              {data.recent.map(listing => <ListingCard key={listing._id} listing={listing} />)}
            </div>
          ) : <p className="mt-3 text-muted">Open a listing to see it here.</p>)}
        </section>
      </div>
      <RequestHistory scope="tenant" />
      <MessagingSection />
    </main>
  )
}
