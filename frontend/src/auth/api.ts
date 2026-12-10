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
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/auth/${path}`, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      signal: AbortSignal.timeout(10000),
      headers: body ? { 'Content-Type': 'application/json', 'X-Bodima-CSRF': '1' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new AuthError(0, 'Unable to reach BODIMA. Please try again.')
  }

  if (response.status === 204) return null
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new AuthError(response.status, problem?.error ?? 'Authentication is temporarily unavailable.')
  }
  const result: { user: User } = await response.json()
  return result.user
}
