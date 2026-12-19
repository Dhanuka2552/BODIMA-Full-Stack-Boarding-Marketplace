import { useEffect, useState } from 'react'
import { apiBaseUrl } from './api'
import type { Listing } from './listings'
import { searchParams, type SearchState } from './search'

interface PropertyPage {
  items: Listing[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export type PropertyRequest =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: PropertyPage }

export function useProperties(state: SearchState, attempt: number): PropertyRequest {
  const query = searchParams(state)
  query.set('page', String(state.page))
  const url = `${apiBaseUrl}/api/properties?${query}`
  const [result, setResult] = useState<{ url: string; attempt: number; state: PropertyRequest }>()

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])

    async function load() {
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) {
          const problem = response.status === 400 ? await response.json().catch(() => null) : null
          throw new Error(problem?.error || 'Listings couldn’t load. Please try again.')
        }
        const page: PropertyPage = await response.json()
        if (!Array.isArray(page.items)) throw new Error('Listings couldn’t load. Please try again.')
        if (!controller.signal.aborted) setResult({ url, attempt, state: { status: 'success', data: page } })
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error && error.name === 'Error' ? error.message : 'Listings couldn’t load. Please try again.'
          setResult({ url, attempt, state: { status: 'error', message } })
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [url, attempt])

  return result?.url === url && result.attempt === attempt ? result.state : { status: 'loading' }
}
