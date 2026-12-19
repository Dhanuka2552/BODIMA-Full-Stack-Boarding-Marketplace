import { rooms, lookup, type Room } from './demo'
import type { Role } from '../auth/api'
import type { Notice } from '../communication/notificationContext'
import type { PropertyDetails } from '../owner/api'

const now = () => new Date().toISOString()
const key = () => crypto.randomUUID().replaceAll('-', '').slice(0, 24)

function scenario() {
  function person(role: Role, fullName: string) {
    const id = key()
    return { role, fullName, id, _id: id, phone: '0000000000', email: role + '@example.invalid', createdAt: now(), suspended: false }
  }
  const tenant = person('tenant', 'Nethmi Fernando')
  const owner = person('property_owner', 'Kavindi Silva')
  const users = [tenant, owner, person('admin', 'Amal Perera')]
  let user: typeof tenant | undefined
  const favorites = new Set<string>()
  let recent: string[] = []
  const notices: (Notice & { role: Role })[] = []
  function notify(role: Role, title: string, description: string, href: string) {
    notices.unshift({ role, title, description, href, createdAt: now(), _id: key() })
  }

  const pendingId = key()
  const sample = structuredClone(rooms[0])
  rooms.push({ ...rooms[1], title: 'Garden studio near Colombo Fort', id: pendingId, _id: pendingId, status: 'pending' })
  const cases = [{ _id: key(), kind: 'support', details: 'How can I change my move-in date?', status: 'open',
    requester: tenant.fullName, createdAt: now(), propertyId: '', inquiryId: '', response: '' }]

  function booking(room: Room, moveIn: string, durationMonths: number, message: string) {
    const end = new Date(moveIn)
    const day = end.getUTCDate()
    end.setUTCMonth(end.getUTCMonth() + durationMonths, 1)
    end.setUTCMonth(end.getUTCMonth() + 1, 0)
    end.setUTCDate(Math.min(day, end.getUTCDate()))
    return { id: key(), roomId: room.id, propertyTitle: room.title, createdAt: now(), status: 'pending',
      moveIn, durationMonths, moveOut: end.toISOString().slice(0, 10), message, rejectionReason: '', tenant: { name: tenant.fullName } }
  }
  const bookings = [booking(rooms[2], new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), 6, 'I start classes next month.')]
  function inquiry(room: Room, message: string) {
    const id = key()
    return { id, _id: id, roomId: room.id, propertyTitle: room.title, message, createdAt: now(), response: '', respondedAt: '',
      messages: [] as { id: string; text: string; sender: Role; createdAt: string; readAt?: string }[] }
  }
  const threads = [inquiry(rooms[0], 'Is there a desk and reliable Wi-Fi for online lectures?')]
  notify('property_owner', 'New inquiry', rooms[0].title, '/messages/' + threads[0].id)
  notify('tenant', 'Booking submitted', rooms[2].title, '/tenant#my-bookings')

  function dispatch(path: string, method: string, body?: object): unknown {
    const [route, query] = path.split('?')
    const [scope, resource, id, action] = route.split('/')
    const params = new URLSearchParams(query)
    function page<T>(rows: T[]) {
      const page = Number(params.get('page')) || 1
      return { page, pageSize: 10, total: rows.length, items: rows.slice(page * 10 - 10, page * 10) }
    }
    const input = body as Record<string, string> | undefined
    const field = (name: string) => input?.[name] ?? ''
    if (route === 'login') {
      user = users.find(u => u.role === field('email') && !u.suspended)
      if (!user) throw new Error('Suspended')
    }
    if (route === 'logout') user = undefined
    if (['login', 'me', 'logout'].includes(route)) return { user }
    const role = user?.role
    if (!role || (scope === 'admin' && role !== 'admin') || (scope === 'owner' && role !== 'property_owner') ||
      (scope === 'tenant' && role !== 'tenant')) throw new Error('Choose the corresponding demo role.')
    const peer = role === 'tenant' ? 'property_owner' : 'tenant'
    if (scope === 'notifications') {
      const rows = notices.filter(n => n.role === role)
      if (method === 'PATCH') rows.filter(n => resource === 'read-all' || resource === n._id).forEach(n => n.readAt = now())
      return { ...page(rows), unread: rows.filter(n => !n.readAt).length }
    }
    if (resource === 'cases' || scope === 'cases') {
      if (scope === 'admin' && id) {
        const row = cases.find(c => c._id === id)!
        row.status = field('status')
        row.response = field('response')
        notify(row.requester === tenant.fullName ? 'tenant' : 'property_owner', 'Support update', row.response, '/support')
      } else if (method === 'POST') {
        const kind = field('kind')
        cases.unshift({ _id: key(), kind, createdAt: now(), status: 'open', requester: user!.fullName, response: '',
          details: field('details'), propertyId: kind === 'property' ? field('reference') : '', inquiryId: kind === 'user' ? field('reference') : '' })
        notify('admin', 'New support case', kind, '/admin/cases')
      }
      return page(cases.filter(c => scope === 'admin' || c.requester === user!.fullName))
    }
    const room = rooms.find(r => r.id === id)
    const available = rooms.filter(r => r.isAvailable).length
    const count = (status: string) => rooms.filter(r => r.status === status).length
    const stats = { available, occupied: rooms.length - available, pending: count('pending') }
    if (scope === 'admin') {
      if (resource === 'stats') return { ...stats, users: users.length, tenants: 1, propertyOwners: 1,
        totalProperties: rooms.length, approved: count('published'), rejected: count('rejected') }
      if (resource === 'users') {
        const target = users.find(u => u.id === id && u.role !== 'admin')
        if (target && method === 'PATCH') target.suspended = !target.suspended
        return page(users.filter(u => (!params.has('role') || u.role === params.get('role')) &&
          (u.fullName + ' ' + u.email).toLowerCase().includes(params.get('search')?.toLowerCase() ?? '')))
      }
      if (!id) return page(rooms.filter(r => !params.has('status') || r.status === params.get('status')))
      if (!room) throw new Error('Listing unavailable')
      if (action === 'review' && room.status === 'pending') {
        room.status = field('action') === 'approve' ? 'published' : 'rejected'
        room.rejectionReason = field('reason')
        notify('property_owner', 'Listing ' + room.status, room.title, '/owner')
      }
      return { ...room, owner, isDemo: false }
    }
    if (route === 'tenant/activity') return {
      favorites: [...favorites].map(id => ({ id, property: lookup(id) ?? null })),
      recent: recent.map(lookup).filter(Boolean),
    }
    if (resource === 'favorites') return method === 'DELETE' ? favorites.delete(id) : favorites.add(id)
    if (resource === 'recent') return recent = [id, ...recent.filter(item => item !== id)].slice(0, 10)
    if (resource === 'properties') {
      if (method === 'GET') return { properties: rooms, stats: { ...stats, total: rooms.length } }
      if (method === 'DELETE' && room) return rooms.splice(rooms.indexOf(room), 1)
      const details: PropertyDetails = JSON.parse(String((body as FormData).get('details')))
      const newId = key()
      const saved = room ?? { ...sample, id: newId, _id: newId }
      const review = !room || Object.entries(details).some(([k, v]) => k !== 'isAvailable' &&
        JSON.stringify(room[k as keyof PropertyDetails]) !== JSON.stringify(v))
      Object.assign(saved, details)
      if (review) {
        saved.status = 'pending'
        saved.rejectionReason = ''
        notify('admin', 'Listing awaiting review', saved.title, '/admin/properties/' + saved.id)
      }
      if (!room) rooms.unshift(saved)
      return saved
    }
    if (role === 'admin') throw new Error('Private conversation')
    if (id === 'bookings') {
      const canAccept = (b: typeof bookings[number]) => !!lookup(b.roomId) && !bookings.some(other =>
        other.roomId === b.roomId && other.status === 'accepted' && b.moveIn < other.moveOut && b.moveOut > other.moveIn)
      if (method === 'GET') return { ...page(bookings.filter(b => !params.has('booking') || b.id === params.get('booking'))
        .map(b => ({ ...b, canAccept: canAccept(b) }))),
        counts: Object.fromEntries(['pending', 'accepted', 'rejected', 'cancelled'].map(s => [s, bookings.filter(b => b.status === s).length])) }
      const target = lookup(action)
      if (target) bookings.unshift(booking(target, field('moveIn'), Number(field('durationMonths')), field('message')))
      const row = target ? bookings[0] : bookings.find(b => b.id === action)!
      if (!target) {
        if (row.status !== 'pending' || (field('action') === 'accept' && !canAccept(row))) throw new Error('Unavailable dates')
        row.status = role === 'tenant' ? 'cancelled' : field('action') === 'accept' ? 'accepted' : 'rejected'
        row.rejectionReason = field('reason')
      }
      notify(peer, 'Booking ' + row.status, row.propertyTitle, (peer === 'tenant' ? '/tenant' : '/owner') + '?booking=' + row.id)
      return row
    }
    if (id === 'inquiries' || scope === 'messages') {
      const unread = (t: typeof threads[number]) => t.messages.filter(m => m.sender !== role && !m.readAt).length
      if (scope === 'messages' ? !resource : !action) return { ...page(threads.map(t => ({ ...t, unread: unread(t) }))),
        unread: threads.reduce((sum, t) => sum + unread(t), 0) }
      const target = scope === 'tenant' && lookup(action)
      if (target) threads.unshift(inquiry(target, field('message')))
      const thread = target ? threads[0] : threads.find(t => t.id === (action || resource))
      if (!thread) throw new Error('Conversation unavailable')
      if (id === 'read') thread.messages.filter(m => m.sender !== role && !m.readAt).forEach(m => m.readAt = now())
      else if (method !== 'GET') {
        if (scope === 'owner') {
          thread.response = field('response')
          thread.respondedAt = now()
        } else if (!target) thread.messages.push({ sender: role, text: field('text'), createdAt: now(), id: key() })
        notify(peer, 'New message', thread.propertyTitle, '/messages/' + thread.id)
      }
      const propertyExists = rooms.some(r => r.id === thread.roomId)
      return { ...thread, question: thread.message, reply: thread.response, propertyExists, unread: unread(thread),
        canReply: propertyExists && role === 'property_owner' && !thread.response, canSend: propertyExists && !!thread.response,
        messages: thread.messages.map(m => ({ ...m, mine: m.sender === role })) }
    }
    throw new Error('Unavailable in demo')
  }
  return dispatch
}

let simulate: ReturnType<typeof scenario> | undefined
export function demoRequest(path: string, method = 'GET', body?: object) {
  simulate ??= scenario()
  return structuredClone(simulate(path, method, body))
}
