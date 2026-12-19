import { portfolio } from '../data/demo'
import { BedDouble, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Listing } from '../data/listings'
import { apiBaseUrl } from '../data/api'
import { FavoriteButton } from '../tenant/FavoriteControls'

const formatRent = new Intl.NumberFormat('en-LK')

export function ListingCard({ listing, detail = false, marketplace = false }: {
  listing: Listing
  detail?: boolean
  marketplace?: boolean
}) {
  const image = listing.images[0]

  return (
    <article className="listing-card">
      <div className="listing-media relative">
        {image ? (
          <img className="aspect-[16/10] w-full object-cover" width="640" height="400" src={!portfolio && image.src.startsWith('/api/') ? `${apiBaseUrl}${image.src}` : image.src} alt={image.alt} loading="lazy" decoding="async" />
        ) : (
          <div className="grid aspect-[16/10] place-items-center bg-brand-background text-sm text-muted">Room photo unavailable</div>
        )}
        {listing.isDemo && <span className="listing-demo absolute top-4 left-4 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-brand-dark">Demo listing</span>}
        {!portfolio && <FavoriteButton listing={listing} />}
      </div>
      <div className="listing-body p-5">
        {!detail && <h3 className="text-lg font-semibold"><Link className="hover:underline" to={`/properties/${listing._id}${portfolio ? window.location.search : ''}`}>{listing.title}</Link></h3>}
        {marketplace && !listing.isDemo && listing.isAvailable === true && <p className="listing-available">Available</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden="true" />{listing.location}</span>
          <span className="inline-flex items-center gap-1.5"><BedDouble size={15} aria-hidden="true" />{listing.roomType}</span>
        </div>
        <p className="mt-2 text-sm text-muted">{listing.genderPreference}</p>
        {!!listing.nearbyUniversities?.length && <p className="mt-2 text-sm break-words text-muted">Near {listing.nearbyUniversities.join(', ')}</p>}
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Amenities">
          {listing.amenities.map(amenity => <li className="rounded-md bg-brand-background px-2 py-1 text-xs text-brand-dark" key={amenity}>{amenity}</li>)}
        </ul>
        <p className="listing-rent mt-4 border-t border-line pt-4 text-lg font-semibold text-brand-dark">LKR {formatRent.format(listing.monthlyRent)} <span className="text-sm font-normal text-muted">/ month</span></p>
      </div>
    </article>
  )
}
