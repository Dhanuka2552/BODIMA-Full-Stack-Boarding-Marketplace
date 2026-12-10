import { BedDouble, Heart, MapPin } from 'lucide-react'
import type { Listing } from '../data/listings'
import { apiBaseUrl } from '../data/api'

const formatRent = new Intl.NumberFormat('en-LK')

export function ListingCard({ listing, favorite, onToggle }: {
  listing: Listing
  favorite: boolean
  onToggle: () => void
}) {
  const image = listing.images[0]

  return (
    <article className="listing-card">
      <div className="relative">
        {image ? (
          <img className="aspect-[16/10] w-full object-cover" width="640" height="400" src={image.src.startsWith('/api/') ? `${apiBaseUrl}${image.src}` : image.src} alt={image.alt} loading="lazy" decoding="async" />
        ) : (
          <div className="grid aspect-[16/10] place-items-center bg-brand-background text-sm text-muted">Room photo unavailable</div>
        )}
        {listing.isDemo && <span className="absolute top-4 left-4 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-brand-dark">Demo listing</span>}
        <button className="favorite absolute top-3 right-3" type="button" aria-label={`Save ${listing.title}`} aria-pressed={favorite} onClick={onToggle}>
          <Heart size={20} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">
        <h3 className="text-lg font-semibold">{listing.title}</h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden="true" />{listing.location}</span>
          <span className="inline-flex items-center gap-1.5"><BedDouble size={15} aria-hidden="true" />{listing.roomType}</span>
        </div>
        <p className="mt-2 text-sm text-muted">{listing.genderPreference}</p>
        {!!listing.nearbyUniversities?.length && <p className="mt-2 text-sm break-words text-muted">Near {listing.nearbyUniversities.join(', ')}</p>}
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Amenities">
          {listing.amenities.map(amenity => <li className="rounded-md bg-brand-background px-2 py-1 text-xs text-brand-dark" key={amenity}>{amenity}</li>)}
        </ul>
        <p className="mt-4 border-t border-line pt-4 text-lg font-semibold text-brand-dark">LKR {formatRent.format(listing.monthlyRent)} <span className="text-sm font-normal text-muted">/ month</span></p>
      </div>
    </article>
  )
}
