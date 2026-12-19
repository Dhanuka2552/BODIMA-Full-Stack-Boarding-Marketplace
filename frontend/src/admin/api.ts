import { demoRequest } from '../data/simulation'
import { useEffect, useState } from 'react'
import type { Role } from '../auth/api'
import { apiBaseUrl } from '../data/api'
import type { OwnedProperty, PropertyDetails } from '../owner/api'

export type PropertyStatus = OwnedProperty['status']
export { statusLabels } from '../owner/api'
export { roleLabels } from '../auth/api'

export interface AdminUser {
  _id: string
  fullName: string
  email: string
  phone: string
  role: Role
  createdAt: string
}

export interface AdminPropertySummary {
  _id: string
  title: string
  location: string
  status: PropertyStatus
  isAvailable: boolean
  isDemo: boolean
}

export type AdminProperty = AdminPropertySummary & Omit<PropertyDetails, 'address' | 'contact'> & {
  address?: string
  contact?: PropertyDetails['contact']
  owner: AdminUser | null
  images: { src: string; alt: string }[]
  revision: number
  rejectionReason?: string
  reviewedAt?: string
}

export interface PageData<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface AdminStats {
  users: number
  tenants: number
  propertyOwners: number
  totalProperties: number
  pending: number
  approved: number
  rejected: number
  available: number
  occupied: number
}

const adminApi = `${apiBaseUrl}/api/auth/admin`

export async function adminRequest<T>(path: string, signal?: AbortSignal, decision?: {
  action: 'approve' | 'reject'; revision: number; reason?: string
}): Promise<T> {
  if (import.meta.env.MODE === 'portfolio') return demoRequest("admin" + path, decision ? "PATCH" : "GET", decision) as T
  const timeout = AbortSignal.timeout(10000)
  const response = await fetch(adminApi + path, {
    credentials: 'include',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    method: decision ? 'PATCH' : 'GET',
    headers: decision ? { 'Content-Type': 'application/json', 'X-Bodima-CSRF': '1' } : undefined,
    body: decision ? JSON.stringify(decision) : undefined,
  })
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.error || 'BODIMA could not complete this request.')
  }
  return response.json()
}

type RequestState<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }

export function useAdminData<T>(path: string) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ path: string; attempt: number; state: RequestState<T> }>()
  const state: RequestState<T> = result?.path === path && result.attempt === attempt ? result.state : { status: 'loading' }

  useEffect(() => {
    const controller = new AbortController()
    adminRequest<T>(path, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ path, attempt, state: { status: 'ready', data } })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ path, attempt, state: {
        status: 'error', message: error instanceof Error ? error.message : 'The dashboard could not load.',
      } })
    })
    return () => controller.abort()
  }, [path, attempt])

  return { state, reload: () => setAttempt(current => current + 1) }
}
