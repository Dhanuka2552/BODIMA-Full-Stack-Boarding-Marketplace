import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { accountRequest } from './api'
import { useAuth } from './context'

export function ActionForm({ children, label, submit, after }: {
  children: ReactNode
  label: string
  submit: (data: FormData) => Promise<string>
  after?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const message = await submit(new FormData(form))
      form.reset()
      setSuccess(message)
      after?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.')
    } finally { setBusy(false) }
  }
  return <form onSubmit={handle} className="mt-4 grid gap-4">
    {children}
    <button type="submit" className="button button-primary disabled:opacity-60" disabled={busy}>{busy ? 'Please wait…' : label}</button>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <p role="status" className="text-sm text-brand-dark">{success}</p>
  </form>
}

export function CurrentPassword() {
  return <label className="auth-label">Current password
    <input className="auth-input" name="currentPassword" type="password" autoComplete="current-password" required maxLength={72} />
  </label>
}

function NewPassword() {
  return <>
    <label className="auth-label">New password (at least 12 characters)
      <input className="auth-input" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
    </label>
    <label className="auth-label">Confirm new password
      <input className="auth-input" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
    </label>
  </>
}

export function SecuritySettings() {
  const { user } = useAuth()
  return <section className="mt-7 border-t border-line pt-5">
    <h2 className="text-lg font-semibold">Account security</h2>
    <p className="mt-2 text-sm text-muted">Changing your password signs you out on all devices.</p>
    <ActionForm label="Change password" submit={async data => {
      await accountRequest('security/password', 'POST', Object.fromEntries(data))
      window.location.replace('/login?changed=1')
      return 'Password changed. Sign in again.'
    }}>
      <CurrentPassword /><NewPassword />
    </ActionForm>
    {user?.role !== 'admin' && <details className="mt-4">
      <summary className="cursor-pointer font-semibold">Request account deletion</summary>
      <p className="mt-2 text-sm text-muted">An administrator will review your request. Your account, booking history and messages stay intact during review. You can withdraw an open request in Support.</p>
      <ActionForm label="Submit deletion request" submit={async data => {
        await accountRequest('security/deletion', 'POST', { currentPassword: data.get('currentPassword'), confirm: data.has('confirm') })
        return 'Request submitted for review. Your account is still active.'
      }}>
        <CurrentPassword />
        <label className="text-sm"><input type="checkbox" name="confirm" required /> I confirm that I want to request deletion.</label>
      </ActionForm>
    </details>}
    <Link to="/support" className="mt-4 inline-block text-brand-accent underline">Support and request history</Link>
  </section>
}

export function RecoveryPage() {
  const [available, setAvailable] = useState<boolean>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    accountRequest<{ available: boolean }>('recovery', 'GET', undefined, abort.signal)
      .then(value => { if (!abort.signal.aborted) setAvailable(!!value?.available) })
      .catch(() => { if (!abort.signal.aborted) setFailed(true) })
    return () => abort.abort()
  }, [attempt])
  return <main className="container-shell section-space" id="main-content" tabIndex={-1}>
    <div className="auth-card mx-auto max-w-xl">
      <h1 className="section-title">Password recovery</h1>
      {failed ? <div role="alert">Recovery status unavailable. <button className="button button-outline" onClick={() => { setFailed(false); retry(attempt + 1) }}>Try again</button></div>
        : available === undefined ? <p role="status">Checking recovery options…</p>
        : !available ? <p className="my-4 text-muted">Recovery email is unavailable in this version. No code will be sent. If you are still signed in, you can change your password in <Link to="/account" className="underline">Your account</Link> with your current password.</p>
        : <>
          <ActionForm label="Request a code" submit={async data => {
            await accountRequest('recovery/request', 'POST', Object.fromEntries(data))
            return 'If the account is eligible, recovery instructions will be sent.'
          }}>
            <label className="auth-label">Account email<input className="auth-input" autoComplete="email" type="email" name="email" required /></label>
          </ActionForm>
          <h2 className="mt-6 font-semibold">Use your latest code within 15 minutes</h2>
          <ActionForm label="Reset password" submit={async data => {
            await accountRequest('recovery/reset', 'POST', Object.fromEntries(data))
            window.location.replace('/login?changed=1')
            return 'Password reset. Please sign in.'
          }}>
            <label className="auth-label">Recovery email<input className="auth-input" autoComplete="email" type="email" name="email" required /></label>
            <label className="auth-label">One-time code<input className="auth-input" type="password" autoComplete="one-time-code" name="token" required /></label>
            <NewPassword />
          </ActionForm>
        </>}
      <Link to="/login" className="text-brand-accent underline">Back to login</Link>
    </div>
  </main>
}
