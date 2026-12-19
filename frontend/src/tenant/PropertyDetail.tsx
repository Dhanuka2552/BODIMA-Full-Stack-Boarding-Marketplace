import { lookup } from '../data/demo'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { accountRequest } from '../auth/api'
import { ListingCard } from '../components/ListingCard'
import { apiBaseUrl } from '../data/api'
import type { Listing } from '../data/listings'
import { PropertyRequests } from '../requests/PropertyRequests'
import { FavoriteFeedback } from './FavoriteControls'
import { useActivity } from './activity'

type Property = Listing & { description?: string; acceptsRequests?: boolean }

export function PropertyDetail() {
  const { id } = useParams()
  const reloadActivity = useActivity()?.reload
  const [property, setProperty] = useState<Property>()
  const [error, setError] = useState<{ message: string; retry: boolean }>()
  const [historyError, setHistoryError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
        const room = import.meta.env.MODE === 'portfolio' && lookup(id)
        const response = import.meta.env.MODE === 'portfolio'
          ? room ? Response.json(room) : new Response(null, { status: 404 })
          : await fetch(`${apiBaseUrl}/api/properties/${encodeURIComponent(id ?? '')}`, { signal })
        if (controller.signal.aborted) return
        if ([400, 404].includes(response.status)) {
          setError({ message: 'This property is no longer available.', retry: false })
          return
        }
        if (!response.ok) throw new Error()
        const result: Property = await response.json()
        if (!controller.signal.aborted) setProperty(result)
      } catch {
        if (!controller.signal.aborted) setError({ message: 'The property could not be loaded.', retry: true })
      }
    }
    void load()
    return () => controller.abort()
  }, [id, attempt])

  useEffect(() => {
    if (!property || !reloadActivity) return
    let active = true
    accountRequest(`tenant/recent/${property._id}`, 'POST').then(reloadActivity).catch(() => {
      if (active) setHistoryError('This view could not be added to your recent history.')
    })
    return () => { active = false }
  }, [property, reloadActivity])

  return (
    <main id="main-content" tabIndex={-1} className="container-shell section-space">
      <Link className="button button-outline mb-5" to="/#boardings">Back to boardings</Link>
      {!property && !error && <p role="status">Loading property…</p>}
      {error && <div><p role="alert">{error.message}</p>{error.retry && <button className="button button-outline mt-3" onClick={() => {
        setError(undefined)
        setAttempt(current => current + 1)
      }}>Try again</button>}</div>}
      {property && <div className="max-w-2xl">
        <h1 className="section-title mb-4">{property.title}</h1>
        <ListingCard listing={property} detail />
        {property.description && <p className="mt-4 whitespace-pre-line leading-7">{property.description}</p>}
        <FavoriteFeedback showLoadError />
        {historyError && <p className="mt-3 text-sm" role="alert">{historyError}</p>}
        {property.acceptsRequests && <PropertyRequests id={property._id} />}
        <Link className="mt-5 inline-block text-sm text-brand-accent underline" to={'/support?property=' + property._id}>Report this listing</Link>
      </div>}
    </main>
  )
}
