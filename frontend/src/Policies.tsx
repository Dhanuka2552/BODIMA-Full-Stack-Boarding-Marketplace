import { Link } from 'react-router-dom'

const drafts = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'BODIMA uses your account details, a session cookie and security counters to operate the service. We store saved and recent listings, requests, messages, reports and support decisions. Passwords are stored as hashes.',
      'Published descriptions and photos are visible to visitors. Owners see booking details and may receive contact details for accepted bookings. In-app conversations are limited to participants. Administrators can review support requests and reports. Authorized operators and infrastructure providers may have technical access to stored information.',
      'Keep identity documents, financial information and private contact details out of public listings. You can request account deletion in Your account. Shared history and backups need separate review. Retention periods and external privacy contacts are awaiting approval.',
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    paragraphs: [
      'Use accurate information, keep credentials private and list only accommodation you have permission to offer. Check booking status before making arrangements.',
      'Review does not guarantee ownership, safety or availability. Inspect the accommodation and agree on charges, deposits, duration and house rules directly. BODIMA does not process rent or deposits.',
      'Eligibility, dispute procedures and the effective date remain subject to owner review.',
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    paragraphs: [
      'Use current photographs and describe rent, charges, occupancy and restrictions accurately. Update availability when it changes.',
      'Do not impersonate people, harass or discriminate, post misleading listings, share private messages publicly or ask for passwords and verification codes.',
      'Stop a suspicious exchange. Preserve the listing link, date and relevant details. Report it from the listing, conversation or support page. Remove unrelated personal data first.',
    ],
  },
}

export function Policies({ section }: { section?: keyof typeof drafts }) {
  const draft = section && drafts[section]
  return <main id="main-content" tabIndex={-1} className="container-shell section-space">
    <div className="auth-card mx-auto max-w-2xl">
      <h1 className="section-title">{draft ? draft.title : 'Policies and guidelines'}</h1>
      <p className="my-4 rounded-xl bg-brand-background p-4 font-semibold text-brand-dark">Draft for owner and legal review. Not yet approved for public launch.</p>
      {draft && draft.paragraphs.map(text => <p key={text} className="mb-4 leading-7">{text}</p>)}
      <nav aria-label="Policies and help" className="grid gap-3 text-brand-accent underline">
        {Object.entries(drafts).map(([key, value]) => <Link key={key} to={'/' + key}>{value.title}</Link>)}
        <Link to="/support">Support and reports</Link>
      </nav>
    </div>
  </main>
}
