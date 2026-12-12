import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { accountRequest } from '../auth/api'
import { useAuth } from '../auth/context'

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' })

export function PropertyRequests({ id }: { id: string }) {
  const { user, checking } = useAuth()
  const [form, setForm] = useState<'booking' | 'inquiry' | null>(null)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<{ text: string; section: string } | null>(null)
  const [error, setError] = useState('')
  if (checking || (user && user.role !== 'tenant')) return null

  function open(next: typeof form) {
    setError('')
    setNotice(null)
    setForm(next)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || !form) return
    const data = new FormData(event.currentTarget)
    const message = String(data.get('message') ?? '')
    const booking = form === 'booking'
    setSending(true)
    setError('')
    try {
      await accountRequest(`tenant/requests/${booking ? 'bookings' : 'inquiries'}/${id}`, 'POST', booking ? {
        moveIn: data.get('moveIn'), durationMonths: Number(data.get('durationMonths')), message,
      } : { message })
      setForm(null)
      setNotice(booking
        ? { text: 'Booking request submitted. It is pending owner review.', section: 'my-bookings' }
        : { text: 'Inquiry sent to the property owner.', section: 'inquiries' })
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Your request could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="auth-card mt-5" aria-label="Contact the property owner">
      {user ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="button button-primary" disabled={sending} aria-expanded={form === 'booking'} onClick={() => open(form === 'booking' ? null : 'booking')}>Request Booking</button>
          <button type="button" className="button button-outline" disabled={sending} aria-expanded={form === 'inquiry'} onClick={() => open(form === 'inquiry' ? null : 'inquiry')}>Ask a question</button>
        </div>
      ) : <Link className="button button-primary" to="/login" state={{ from: `/properties/${id}` }}>Log in to book or inquire</Link>}
      {form && user && (
        <form key={form} className="mt-4" onSubmit={submit}>
          <fieldset className="grid gap-4" disabled={sending}>
            {form === 'booking' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="min-w-0 text-sm font-semibold">Preferred move-in date
                  <input className="auth-input mt-1 min-w-0 w-full" type="date" name="moveIn" min={dateFormat.format(new Date())} required />
                </label>
                <label className="min-w-0 text-sm font-semibold">Rental duration (months)
                  <input className="auth-input mt-1 w-full" type="number" name="durationMonths" min={1} max={24} step={1} required />
                </label>
              </div>
            )}
            <label className="text-sm font-semibold">{form === 'booking' ? 'Message (optional)' : 'Your question'}
              <textarea className="auth-input mt-1 w-full" name="message" rows={3} maxLength={form === 'booking' ? 1000 : 2000} required={form === 'inquiry'} />
            </label>
            {form === 'booking' && <p className="text-sm text-muted">The property owner can see your email after accepting your request.</p>}
            <button className="button button-primary justify-self-start disabled:opacity-60" type="submit">
              {sending ? 'Sending…' : form === 'booking' ? 'Send booking request' : 'Send inquiry'}
            </button>
          </fieldset>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-red-800" role="alert">{error}</p>}
      {notice && <p className="mt-3 text-sm" role="status">{notice.text} <Link className="underline" to={`/tenant#${notice.section}`}>View your dashboard</Link></p>}
    </section>
  )
}
