import { demoRequest } from '../data/simulation'
import { apiBaseUrl } from '../data/api'
import type { guestPreferences, roomTypes } from '../data/listings'

export interface PropertyDetails {
  title: string
  description: string
  address: string
  location: string
  monthlyRent: number
  securityDeposit: number
  roomType: typeof roomTypes[number]
  genderPreference: typeof guestPreferences[number]
  amenities: string[]
  nearbyUniversities: string[]
  contact: { name: string; phone: string; email?: string }
  isAvailable: boolean
}

export interface OwnedProperty extends PropertyDetails {
  id: string
  status: 'draft' | 'pending' | 'published' | 'rejected' | 'archived'
  rejectionReason?: string
  images: { name: string; alt: string; src: string }[]
}

export const statusLabels: Record<OwnedProperty['status'], string> = {
  pending: 'Pending approval', published: 'Approved', rejected: 'Rejected', draft: 'Draft', archived: 'Archived',
}

export interface DashboardData {
  stats: { total: number; available: number; occupied: number; pending: number }
  properties: OwnedProperty[]
}

export const ownerApiUrl = `${apiBaseUrl}/api/auth/owner/properties`

export async function ownerRequest<T>(path = '', method = 'GET', body?: FormData, signal?: AbortSignal): Promise<T> {
  if (import.meta.env.MODE === 'portfolio') return demoRequest("owner/properties" + path, method, body) as T
  const timeout = AbortSignal.timeout(method === 'GET' ? 10000 : 90000)
  const response = await fetch(`${ownerApiUrl}${path}`, {
    method, body, credentials: 'include',
    headers: method === 'GET' ? undefined : { 'X-Bodima-CSRF': '1' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) {
    const failure = await response.json().catch(() => null)
    throw new Error(failure?.error || 'The property request could not be completed.')
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
