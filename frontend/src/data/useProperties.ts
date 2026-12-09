import { useEffect, useState } from 'react'
import type { Filters, Listing } from './listings'

type RequestState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; listings: Listing[] }

const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '')

export function useProperties(filters: Filters, attempt: number): RequestState {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString()
  const url = `${baseUrl}/api/properties${query ? `?${query}` : ''}`
  const [result, setResult] = useState<{ url: string; attempt: number; state: RequestState }>()

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])

    async function load() {
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) throw new Error('Unable to load properties')
        const listings: Listing[] = await response.json()
        if (!controller.signal.aborted) setResult({ url, attempt, state: { status: 'success', listings } })
      } catch {
        if (!controller.signal.aborted) setResult({ url, attempt, state: { status: 'error' } })
      }
    }

    void load()
    return () => controller.abort()
  }, [url, attempt])

  return result?.url === url && result.attempt === attempt ? result.state : { status: 'loading' }
}
