import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { accountRequest } from '../auth/api'
import { ActivityContext, type Activity } from './activity'

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Activity | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const saving = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    accountRequest<Activity>('tenant/activity', 'GET', undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result)
    }).catch((problem: Error) => {
      if (!controller.signal.aborted) setError(problem.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [attempt])

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setAttempt(current => current + 1)
  }, [])

  async function toggle(id: string) {
    if (!data || loading || error || saving.current) return
    const saved = data.favorites.some(entry => entry.id === id)
    saving.current = true
    setPending(true)
    setFeedback(null)
    try {
      await accountRequest(`tenant/favorites/${id}`, saved ? 'DELETE' : 'POST')
      setFeedback({ message: saved ? 'Property removed from Saved.' : 'Property added to Saved.', error: false })
    } catch (problem) {
      setFeedback({ message: problem instanceof Error ? problem.message : 'Could not update Saved.', error: true })
    } finally {
      saving.current = false
      setPending(false)
      reload()
    }
  }

  return <ActivityContext.Provider value={{ data, loading, error, pending, feedback, reload, toggle }}>{children}</ActivityContext.Provider>
}
