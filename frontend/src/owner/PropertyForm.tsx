import { ArrowLeft, ImagePlus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { apiBaseUrl } from '../data/api'
import { guestPreferences, roomTypes } from '../data/listings'
import { ownerRequest, type OwnedProperty, type PropertyDetails } from './api'

const maxImages = 6
const maxBytes = 4 * 1024 * 1024
const formats = ['image/jpeg', 'image/png', 'image/webp']

function FilePreview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const preview = URL.createObjectURL(file)
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  }, [file])
  return url ? <img className="owner-preview" src={url} alt={`Preview of ${file.name}`} /> : null
}

function Field({ label, name, initial = '', type = 'text', limit, required = true }: {
  label: string; name: string; initial?: string | number; type?: string; limit?: number; required?: boolean
}) {
  return (
    <label className="grid content-start gap-1.5 text-sm font-semibold">
      {label}
      <input className="auth-input font-normal" type={type} name={name} defaultValue={initial} maxLength={limit} required={required}
        min={type === 'number' ? (name === 'monthlyRent' ? 1 : 0) : undefined} max={type === 'number' ? 100000000 : undefined} />
    </label>
  )
}

export function PropertyForm({ property, onCancel, onSaved }: {
  property?: OwnedProperty; onCancel: () => void; onSaved: (message: string) => void
}) {
  const [existing, setExisting] = useState(property?.images ?? [])
  const [uploads, setUploads] = useState<{ id: string; file: File }[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function addImages(files: FileList | null) {
    if (!files?.length) return
    const selected = Array.from(files)
    if (selected.length + existing.length + uploads.length > maxImages) {
      setError('You can keep up to six images per property.')
    } else if (selected.some(file => !formats.includes(file.type) || file.size > maxBytes)) {
      setError('Choose JPEG, PNG, or WebP images up to 4 MB each.')
    } else {
      setError('')
      setUploads(current => [...current, ...selected.map(file => ({ id: crypto.randomUUID(), file }))])
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')
    if (import.meta.env.MODE !== 'portfolio' && !existing.length && !uploads.length) {
      setError('Add at least one property image.')
      return
    }

    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) ?? '')
    const list = (name: string) => value(name).split(',').map(item => item.trim()).filter(Boolean)
    const details: PropertyDetails = {
      title: value('title'), description: value('description'), address: value('address'), location: value('location'),
      monthlyRent: Number(value('monthlyRent')), securityDeposit: Number(value('securityDeposit')),
      roomType: value('roomType') as PropertyDetails['roomType'],
      genderPreference: value('genderPreference') as PropertyDetails['genderPreference'],
      amenities: list('amenities'), nearbyUniversities: list('nearbyUniversities'),
      contact: { name: value('contactName'), phone: value('contactPhone'), email: value('contactEmail') },
      isAvailable: value('availability') === 'available',
    }
    const body = new FormData()
    body.set('details', JSON.stringify(details))
    if (property) body.set('retain', JSON.stringify(existing.map(image => image.name)))
    uploads.forEach(({ file }) => body.append('images', file))

    setSaving(true)
    try {
      const saved = await ownerRequest<OwnedProperty>(property ? `/${property.id}` : '', property ? 'PATCH' : 'POST', body)
      onSaved(saved.status === 'pending' ? 'Property submitted for approval.' : 'Property updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save the property.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <button className="button button-outline mb-5" type="button" onClick={onCancel} disabled={saving}>
        <ArrowLeft size={17} aria-hidden="true" /> Back to dashboard
      </button>
      <h1 className="section-title">{property ? 'Edit property' : 'Add property'}</h1>
      <p className="mt-2 text-sm text-muted">{property ? 'Changes to listing details or photos require another review.' : 'Your listing will be pending approval after you submit it.'}</p>
      <form className="mt-6" onSubmit={submit} aria-busy={saving}>
        <fieldset className="grid gap-5" disabled={saving}>
          <section className="owner-panel-light" aria-labelledby="property-details-heading">
            <h2 id="property-details-heading" className="text-lg font-semibold">Property details</h2>
            <div className="owner-form-grid">
              <Field label="Title" name="title" initial={property?.title} limit={160} />
              <Field label="Location" name="location" initial={property?.location} limit={100} />
              <div className="sm:col-span-2"><Field label="Address" name="address" initial={property?.address} limit={250} /></div>
              <div className="grid gap-1.5 text-sm font-semibold sm:col-span-2">
                <label htmlFor="property-description">Description</label>
                <textarea id="property-description" className="auth-input min-h-26 py-2.5 font-normal" name="description" defaultValue={property?.description} maxLength={4000} required />
              </div>
              <Field label="Monthly rent (LKR)" name="monthlyRent" type="number" initial={property?.monthlyRent} />
              <Field label="Security deposit (LKR)" name="securityDeposit" type="number" initial={property?.securityDeposit ?? 0} />
              <div className="grid gap-1.5 text-sm font-semibold">
                <label htmlFor="property-room-type">Room type</label>
                <select className="auth-input font-normal" id="property-room-type" name="roomType" defaultValue={property?.roomType ?? roomTypes[0]}>
                  {roomTypes.map(type => <option key={type}>{type}</option>)}
                </select>
              </div>
              <div className="grid gap-1.5 text-sm font-semibold">
                <label htmlFor="property-gender">Gender preference</label>
                <select className="auth-input font-normal" id="property-gender" name="genderPreference" defaultValue={property?.genderPreference ?? 'Any gender'}>
                  {guestPreferences.map(preference => <option key={preference}>{preference}</option>)}
                </select>
              </div>
              <Field label="Facilities (comma separated)" name="amenities" initial={property?.amenities.join(', ')} limit={2100} required={false} />
              <Field label="Nearby universities (comma separated)" name="nearbyUniversities" initial={property?.nearbyUniversities.join(', ')} limit={2100} required={false} />
              <div className="grid gap-1.5 text-sm font-semibold">
                <label htmlFor="property-availability">Availability</label>
                <select className="auth-input font-normal" id="property-availability" name="availability" defaultValue={property?.isAvailable === false ? 'occupied' : 'available'}>
                  <option value="available">Available</option><option value="occupied">Occupied</option>
                </select>
              </div>
            </div>
          </section>
          <section className="owner-panel-light" aria-labelledby="property-contact-heading">
            <h2 id="property-contact-heading" className="text-lg font-semibold">Contact details</h2>
            <div className="owner-form-grid">
              <Field label="Contact name" name="contactName" initial={property?.contact?.name} limit={100} />
              <Field label="Contact phone" name="contactPhone" initial={property?.contact?.phone} type="tel" limit={25} />
              <Field label="Contact email (optional)" name="contactEmail" initial={property?.contact?.email} type="email" limit={254} required={false} />
            </div>
          </section>
          {import.meta.env.MODE === 'portfolio' ? <p>Demo listings use a sample photo. Uploads are disabled.</p> : <section className="owner-panel-light" aria-labelledby="property-photos-heading">
            <h2 id="property-photos-heading" className="text-lg font-semibold">Property photos</h2>
            <p id="photo-help" className="mt-1 text-sm text-muted">Add 1 to 6 JPEG, PNG, or WebP images, up to 4 MB each.</p>
            <label className="mt-4 grid gap-2 rounded-xl border border-dashed border-brand-primary bg-brand-background p-4 text-sm text-brand-dark">
              <span className="flex items-center gap-2 font-semibold"><ImagePlus size={19} aria-hidden="true" /> Choose images</span>
              <input type="file" className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2" accept={formats.join(',')} multiple aria-describedby="photo-help"
                onChange={event => { addImages(event.currentTarget.files); event.currentTarget.value = '' }} />
            </label>
            {(existing.length + uploads.length > 0) && (
              <ul aria-label="Image previews" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {existing.map((image, index) => <li className="relative" key={image.name}>
                  <img className="owner-preview" src={apiBaseUrl + image.src} alt={image.alt} />
                  <button className="owner-remove-photo" type="button" aria-label={`Remove existing image ${index + 1}`} onClick={() => setExisting(current => current.filter(item => item.name !== image.name))}><X size={17} aria-hidden="true" /></button>
                </li>)}
                {uploads.map(({ id, file }) => <li className="relative" key={id}>
                  <FilePreview file={file} />
                  <button className="owner-remove-photo" type="button" aria-label={`Remove ${file.name}`} onClick={() => setUploads(current => current.filter(item => item.id !== id))}><X size={17} aria-hidden="true" /></button>
                </li>)}
              </ul>
            )}
          </section>}
          {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="button button-primary disabled:opacity-60" type="submit">{saving ? 'Saving…' : property ? 'Save changes' : 'Submit property'}</button>
            <button className="button button-outline" type="button" onClick={onCancel}>Cancel</button>
          </div>
        </fieldset>
      </form>
    </div>
  )
}
