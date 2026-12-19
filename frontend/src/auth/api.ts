import { demoRequest } from '../data/simulation'
import { apiBaseUrl } from '../data/api'

export type Role = 'tenant' | 'property_owner' | 'admin'
export const roleLabels: Record<Role, string> = { tenant: 'Tenant', property_owner: 'Property owner', admin: 'Administrator' }

export interface User {
  id: string
  fullName: string
  email: string
  phone: string
  role: Role
}

export interface Credentials {
  email: string
  password: string
}

export interface Registration extends Credentials {
  fullName: string
  phone: string
  confirmPassword: string
  role: Exclude<Role, 'admin'>
}

export class AuthError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function authRequest(path: string, body?: object): Promise<User | null> {
  const result = await accountRequest<{ user: User }>(path, body ? 'POST' : 'GET', body)
  return result?.user ?? null
}

export async function accountRequest<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T | null> {
  if (import.meta.env.MODE === 'portfolio') return demoRequest(path, method, body) as T
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/auth/${path}`, {
      method,
      credentials: 'include',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
      headers: method === 'GET' ? undefined : {
        'X-Bodima-CSRF': '1',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new AuthError(0, 'Unable to reach BODIMA. Please try again.')
  }

  if (response.status === 204) return null
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new AuthError(response.status, problem?.error ?? 'The account request could not be completed.')
  }
  return response.json()
}
