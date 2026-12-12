import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import type { Listing } from '../data/listings'
import { useActivity } from './activity'

export function FavoriteButton({ listing }: { listing: Listing }) {
  const { user, checking } = useAuth()
  const activity = useActivity()
  const className = 'favorite absolute top-3 right-3 disabled:opacity-60'
  if (checking || (user && !activity)) return null
  const icon = <Heart size={20} aria-hidden="true" />
  if (!activity) return (
    <Link className={className} to="/login" state={{ from: `/properties/${listing._id}` }} aria-label={`Log in to save ${listing.title}`}>
      {icon}
    </Link>
  )
  const saved = activity.data?.favorites.some(entry => entry.id === listing._id) ?? false
  return (
    <button className={className} type="button" aria-label={`Save ${listing.title}`} aria-pressed={saved}
      disabled={activity.loading || activity.pending || !!activity.error || !activity.data}
      onClick={() => activity.toggle(listing._id)}>
      <Heart size={20} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}

export function SavedLink() {
  const { user, checking } = useAuth()
  const activity = useActivity()
  if (checking || (user && !activity)) return null
  return (
    <Link className="button button-outline" to={activity ? '/tenant#saved' : '/login'} state={{ from: '/tenant#saved' }}>
      <Heart size={17} aria-hidden="true" /> Saved{activity?.data ? ` (${activity.data.favorites.length})` : ''}
    </Link>
  )
}

export function FavoriteFeedback({ showLoadError = false }: { showLoadError?: boolean }) {
  const activity = useActivity()
  if (!activity) return null
  return (
    <>
      {activity.feedback && <p className="mt-3 text-sm" role={activity.feedback.error ? 'alert' : 'status'}>{activity.feedback.message}</p>}
      {showLoadError && (
        <>
          {activity.loading && !activity.data && <p className="mt-3 text-sm" role="status">Loading saved properties…</p>}
          {activity.error && <div className="mt-3"><p role="alert">{activity.error}</p><button className="button button-outline mt-2" onClick={activity.reload}>Retry saved properties</button></div>}
        </>
      )}
    </>
  )
}
