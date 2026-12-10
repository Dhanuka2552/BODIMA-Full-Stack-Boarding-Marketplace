import { ArrowDownRight, Building2, ClipboardList, Clock3, House, MapPin, Search, ShieldCheck, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'

const steps = [
  { icon: Search, title: 'Set your preferences', copy: 'Choose an area, budget and the kind of room you’re looking for.' },
  { icon: ClipboardList, title: 'Compare your options', copy: 'Review rent and amenities, then save the rooms you like.' },
  { icon: House, title: 'Plan a viewing', copy: 'Owner enquiries and viewing requests are planned for a later release.' },
]

const benefits = [
  { icon: Wallet, title: 'Budget with clarity', copy: 'Compare monthly rents in Sri Lankan rupees and filter by what you can afford.' },
  { icon: Clock3, title: 'Stay close to daily life', copy: 'Start with the neighbourhoods that suit your commute to campus or work.' },
  { icon: ShieldCheck, title: 'Safety features in development', copy: 'Listing checks and reporting tools are planned for future releases.' },
]

export function MarketplaceSections() {
  const { user } = useAuth()
  return (
    <>
      <section className="container-shell section-space" id="how-it-works" aria-labelledby="steps-heading">
        <h2 className="section-title" id="steps-heading">How it works</h2>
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

      <section className="bg-brand-background" aria-labelledby="why-heading">
        <div className="container-shell section-space">
          <h2 className="section-title" id="why-heading">Why choose BODIMA?</h2>
          <div className="mt-7 grid gap-6 md:grid-cols-3">
            {benefits.map(({ icon: Icon, title, copy }) => (
              <div key={title}>
                <Icon size={24} className="text-brand-accent" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-6 text-muted">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="owners" className="container-shell section-space" aria-labelledby="owner-heading">
        <div className="owner-panel">
          <div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-teal-100"><MapPin size={16} aria-hidden="true" />For property owners</span>
            <h2 className="section-title mt-3" id="owner-heading">Have a room to list?</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-teal-50">Property owners can submit boarding listings, upload room photos, and manage availability.</p>
            {user && user.role !== 'property_owner' ? (
              <a href="#boardings" className="button mt-6 bg-white text-brand-dark hover:bg-teal-50">Find boarding <ArrowDownRight size={16} aria-hidden="true" /></a>
            ) : (
              <Link to="/owner" className="button mt-6 bg-white text-brand-dark hover:bg-teal-50">Go to owner dashboard <ArrowDownRight size={16} aria-hidden="true" /></Link>
            )}
          </div>
          <Building2 className="hidden shrink-0 text-teal-200/70 sm:block" size={110} strokeWidth={1} aria-hidden="true" />
        </div>
      </section>
    </>
  )
}
