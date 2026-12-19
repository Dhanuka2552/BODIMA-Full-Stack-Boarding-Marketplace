import { useEffect, useState } from 'react'
import { portfolio, demoAmenities } from '../data/demo'
import { apiBaseUrl } from '../data/api'

interface AmenityFiltersProps { selected: string[]; onChange: (values: string[]) => void }

export function AmenityFilters({ selected, onChange }: AmenityFiltersProps) {
  const [attempt, setAttempt] = useState(0)
  const [remote, setResult] = useState<{ attempt: number; options: string[] | null }>()
  const result = portfolio ? { attempt, options: demoAmenities } : remote
  const loaded = result?.attempt === attempt
  const options = new Map((result?.options ?? []).map(label => [label.toLowerCase(), label]))
  selected.forEach(label => options.set(label.toLowerCase(), label))

  useEffect(() => {
    if (portfolio) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
    fetch(`${apiBaseUrl}/api/properties/amenities`, { signal })
      .then(response => {
        if (!response.ok) throw new Error('Amenities could not load.')
        return response.json() as Promise<string[]>
      })
      .then(values => { if (!controller.signal.aborted) setResult({ attempt, options: values }) })
      .catch(() => { if (!controller.signal.aborted) setResult({ attempt, options: null }) })
    return () => controller.abort()
  }, [attempt])

  return (
    <fieldset className="min-w-0">
      <legend className="font-semibold">Amenities</legend>
      <p className="mt-1 text-xs text-muted">Choose up to 10. Results must include every amenity you select.</p>
      {!loaded && <p className="mt-2 text-sm text-muted" role="status">Loading amenities…</p>}
      {loaded && !result.options && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span role="alert">Amenities couldn’t load.</span>
          <button className="font-semibold text-brand-accent underline" type="button" onClick={() => setAttempt(current => current + 1)}>Retry amenities</button>
        </div>
      )}
      {loaded && result.options?.length === 0 && !options.size && <p className="mt-2 text-sm text-muted">No amenities are available to filter.</p>}
      {options.size > 0 && (
        <div className="mt-3 grid max-h-48 gap-x-4 gap-y-1 overflow-y-auto rounded-xl border border-line px-3 py-2 sm:grid-cols-2 lg:grid-cols-3">
          {[...options].map(([key, label]) => {
            const checked = selected.some(item => item.toLowerCase() === key)
            return (
              <label className="flex min-h-10 min-w-0 items-center gap-2 text-sm has-[:disabled]:opacity-60" key={key}>
                <input className="size-4 shrink-0 accent-brand-dark" type="checkbox" checked={checked} disabled={!checked && selected.length >= 10}
                  onChange={() => onChange(checked ? selected.filter(item => item.toLowerCase() !== key) : [...selected, label])} />
                <span className="break-words">{label}</span>
              </label>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}
