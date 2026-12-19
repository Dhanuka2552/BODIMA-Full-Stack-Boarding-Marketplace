import { createContext, useContext } from 'react'
import type { Listing } from '../data/listings'

export interface Activity {
  favorites: { id: string; property: Listing | null }[]
  recent: Listing[]
}

interface TenantActivity {
  data: Activity | null
  loading: boolean
  error: string
  pending: boolean
  feedback: { message: string; error: boolean } | null
  reload: () => void
  toggle: (id: string) => void
}

export const ActivityContext = createContext<TenantActivity | null>(null)
export const useActivity = () => useContext(ActivityContext)
