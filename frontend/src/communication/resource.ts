import { useCallback, useEffect, useState } from 'react'
import { accountRequest } from '../auth/api'

export function useCommunicationResource<T>(path: string, interval = 0) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ path: string; attempt: number; data?: T; error?: string }>()
  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    let loading = false

    function onVisibilityChange() {
      window.clearTimeout(timer)
      if (!document.hidden && !loading) void load()
    }

    async function load() {
      loading = true
      try {
        const result = await accountRequest<T>(path, 'GET', undefined, controller.signal)
        if (result && !controller.signal.aborted) setState({ path, attempt, data: result })
      } catch (error) {
        if (!controller.signal.aborted) setState(previous => ({
          path, attempt, data: previous?.path === path ? previous.data : undefined,
          error: error instanceof Error ? error.message : 'Unable to load this information.',
        }))
      } finally {
        loading = false
        if (interval && !document.hidden && !controller.signal.aborted) {
          timer = window.setTimeout(load, interval)
        }
      }
    }

    void load()
    if (interval) document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      if (interval) document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [path, interval, attempt])

  const current = state?.path === path ? state : undefined
  const reload = useCallback(() => setAttempt(value => value + 1), [])
  return {
    data: current?.data,
    error: current?.attempt === attempt ? current.error : undefined,
    loading: current?.attempt !== attempt && !current?.data,
    reload,
  }
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  unread: number
}

export const formatTimestamp = (value: string) => new Date(value).toLocaleString('en-LK', {
  timeZone: 'Asia/Colombo', dateStyle: 'medium', timeStyle: 'short',
})
