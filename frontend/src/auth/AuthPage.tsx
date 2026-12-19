import { ArrowRight, Eye, EyeOff, House } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import type { Registration } from './api'
import { useAuth } from './context'

function PasswordField({ id, label, registration }: { id: string; label: string; registration: boolean }) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label className="auth-label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} name={id} className="auth-input pr-14" type={visible ? 'text' : 'password'}
          autoComplete={registration ? 'new-password' : 'current-password'} minLength={registration ? 12 : undefined}
          maxLength={72} aria-describedby={registration && id === 'password' ? 'password-hint' : undefined} required />
        <button className="password-toggle" type="button" aria-controls={id} aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
      {registration && id === 'password' && <p id="password-hint" className="mt-1.5 text-xs text-muted">Use at least 12 characters.</p>}
    </div>
  )
}

export function AuthPage({ registration = false }: { registration?: boolean }) {
  const auth = useAuth()
  const location = useLocation()
  const from: unknown = location.state?.from
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  if (auth.user) {
    if (typeof from === 'string' && /^\/support(?:\?(property|conversation)=[a-f\d]{24})?$/i.test(from)) {
      return <Navigate to={from} replace />
    }
    if (typeof from === 'string' && (from === '/notifications' || /^\/messages(?:\/[a-f\d]{24})?$/i.test(from))) {
      return <Navigate to={from} replace />
    }
    if (auth.user.role === 'admin') return <Navigate to={typeof from === 'string' && from.startsWith('/admin/') ? from : '/admin'} replace />
    if (auth.user.role === 'tenant') {
      const returnTo = typeof from === 'string' && /^\/properties\/[a-f\d]{24}$/i.test(from) ? from : null
      return <Navigate to={returnTo ?? (from === '/tenant#saved' ? from : '/tenant')} replace />
    }
    return <Navigate to={import.meta.env.MODE === 'portfolio' || (from === '/owner' && auth.user.role === 'property_owner') ? '/owner' : '/account'} replace />
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) ?? '')
    const credentials = { email: value('email'), password: value('password') }
    const confirmPassword = value('confirmPassword')

    setError('')
    if (registration && credentials.password !== confirmPassword) {
      setError('Passwords must match.')
      return
    }

    setPending(true)
    try {
      if (registration) {
        await auth.register({ ...credentials, fullName: value('fullName'), phone: value('phone'), confirmPassword, role: value('role') as Registration['role'] })
      } else {
        await auth.login(credentials)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="bg-brand-background">
      <div className="auth-layout container-shell">
        <div className="auth-aside">
          <House size={28} aria-hidden="true" />
          <p className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Find your second home.</p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-blue-50">Your BODIMA account has a dedicated space for tenants and property owners.</p>
        </div>
        <div className="auth-card">
          <h1 className="section-title">{registration ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-2 text-sm text-muted">{registration ? 'Join BODIMA as a tenant or property owner.' : 'Log in to your BODIMA account.'}</p>
          {import.meta.env.MODE === 'portfolio' ? <div className="mt-6 grid gap-3">
            <p className="text-sm text-muted">Explore a fictional account. No credentials required.</p>
            {Object.entries({ tenant: 'Tenant', property_owner: 'Property Owner', admin: 'Administrator' }).map(([role, label]) =>
              <button key={role} className="button button-primary" disabled={auth.checking}
                onClick={() => void auth.login({ email: role, password: '' }).catch(() => setError('This demo user is suspended. Restore access in Administration.'))}>
                Continue as {label}
              </button>)}
            {error && <p role="alert">{error}</p>}
          </div> : <>
          <form className="mt-6 grid gap-4" onSubmit={submit} aria-busy={pending}>
            {registration && (
              <div>
                <label className="auth-label" htmlFor="fullName">Full name</label>
                <input className="auth-input" id="fullName" name="fullName" autoComplete="name" maxLength={100} required />
              </div>
            )}
            <div>
              <label className="auth-label" htmlFor="email">Email</label>
              <input className="auth-input" id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
            </div>
            {registration && (
              <div>
                <label className="auth-label" htmlFor="phone">Phone number</label>
                <input className="auth-input" id="phone" name="phone" type="tel" autoComplete="tel" maxLength={25} required />
              </div>
            )}
            <PasswordField id="password" label="Password" registration={registration} />
            {registration && (
              <>
                <PasswordField id="confirmPassword" label="Confirm password" registration />
                <div>
                  <label className="auth-label" htmlFor="role">Account type</label>
                  <select className="auth-input" id="role" name="role" defaultValue="" required>
                    <option value="" disabled>Choose an account type</option>
                    <option value="tenant">Tenant</option>
                    <option value="property_owner">Property owner</option>
                  </select>
                </div>
              </>
            )}
            {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
            <button className="button button-primary mt-1 w-full disabled:opacity-60" type="submit" disabled={pending || auth.checking}>
              {pending ? 'Please wait…' : registration ? 'Create account' : 'Log in'} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
          {!registration && location.search === '?changed=1' && <p role="status">Password updated. Sign in again.</p>}
          <Link className="mt-4 inline-block text-sm text-brand-accent underline" to={registration ? '/policies' : '/recovery'}>
            {registration ? 'Review draft policies and guidelines' : 'Forgot password?'}
          </Link></>}
          <p className="mt-5 text-sm text-muted">
            {registration ? 'Already have an account? ' : 'New to BODIMA? '}
            <Link className="font-semibold text-brand-accent underline underline-offset-4" to={registration ? '/login' : '/register'} state={location.state}>{registration ? 'Log in' : 'Create an account'}</Link>
          </p>
        </div>
      </div>
    </main>
  )
}
