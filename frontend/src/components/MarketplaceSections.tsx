import { ArrowRight, Building2, ClipboardList, House, MessageCircle, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'

const steps = [
  { icon: Search, title: 'Set your preferences', copy: 'Choose an area, budget and the kind of room you’re looking for.' },
  { icon: ClipboardList, title: 'Compare your options', copy: 'Review rent and amenities, then save the rooms you like.' },
  { icon: MessageCircle, title: 'Contact the owner', copy: 'Ask a question or send a booking request when you find a place that fits.' },
]

const benefits = [
  { icon: House, title: 'For tenants', copy: 'Compare monthly rents in LKR, shortlist your favourites, and follow up with owners in one place.' },
  { icon: Building2, title: 'For property owners', copy: 'Submit room photos and details, manage availability, and keep track of bookings and inquiries from your dashboard.' },
]

export function MarketplaceSections() {
  const { user } = useAuth()
  return (
    <>
      <section className="container-shell section-space premium-how" id="how-it-works" data-premium-reveal aria-labelledby="steps-heading">
        <h2 className="section-title" id="steps-heading">How BODIMA works</h2>
        <ol className="mt-7 grid gap-4 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, copy }) => (
            <li className="info-card" key={title}>
              <Icon className="icon-tile" size={44} aria-hidden="true" />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="premium-benefits" data-premium-reveal aria-labelledby="why-heading">
        <div className="container-shell section-space">
          <h2 className="section-title" id="why-heading">Why choose BODIMA?</h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {benefits.map(({ icon: Icon, title, copy }) => (
              <div className="info-card" key={title}>
                <Icon className="icon-tile" size={44} aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="owners" className="container-shell section-space" data-premium-reveal aria-labelledby="owner-heading">
        <div className="owner-panel">
          <div>
            <h2 className="section-title" id="owner-heading">Have a room to list?</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-muted">Put your boarding in front of students and professionals searching nearby.</p>
            {user && user.role !== 'property_owner' ? (
              <a href="#boardings" className="button button-primary mt-6">Find boarding <ArrowRight size={16} aria-hidden="true" /></a>
            ) : (
              <Link to="/owner" className="button button-primary mt-6">{user ? 'Go to owner dashboard' : 'List your property'} <ArrowRight size={16} aria-hidden="true" /></Link>
            )}
          </div>
          <Building2 className="premium-owner-icon hidden shrink-0 sm:block" size={112} strokeWidth={1.1} aria-hidden="true" />
        </div>
      </section>
    </>
  )
}
