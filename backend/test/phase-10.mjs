import assert from 'node:assert/strict'
import { Types } from 'mongoose'
import { deliverQueuedNotifications } from '../dist/communication/delivery.js'
import { Notification } from '../dist/communication/models.js'
import { Inquiry } from '../dist/requests/models.js'

export async function verifyCommunication({ api, propertyId, tenantA, tenantB, tenantC, ownerA, ownerB, adminCookie, firstEmail, login }) {
  const notices = (cookie, status = 200, query = '') => api('/auth/notifications' + query, { cookie, status })
  const readNotice = (id, cookie, status = 204) => api('/auth/notifications/' + id + '/read', { cookie, method: 'PATCH', status })
  const readAll = cookie => api('/auth/notifications/read-all', { cookie, method: 'PATCH', status: 204 })
  const inquire = (cookie, message) => api('/auth/tenant/requests/inquiries/' + propertyId, { cookie, method: 'POST', body: { message }, status: 201 })
  const reply = (id, cookie) => api('/auth/owner/requests/inquiries/' + id, { cookie, method: 'PATCH', body: { response: 'Synthetic response.' }, status: 204 })
  const thread = (id, cookie, status = 200, query = '') => api('/auth/messages/' + id + query, { cookie, status })
  const send = (id, cookie, text, status = 201) => api('/auth/messages/' + id + '/messages', { cookie, method: 'POST', body: { text }, status })
  const readMessages = (id, cookie, ids, status = 204) => api('/auth/messages/' + id + '/read', { cookie, method: 'PATCH', body: { ids }, status })
  const inbox = (cookie, status = 200) => api('/auth/messages', { cookie, status })
  await notices(undefined, 401)
  await inbox(undefined, 401)
  await inbox(adminCookie, 403)

  const updateOne = Notification.updateOne
  let id
  let originalEvent
  Notification.updateOne = async () => { throw new Error('Simulated delivery failure') }
  try {
    id = (await inquire(tenantA, 'Synthetic notification recovery inquiry?')).data.id
    assert.equal((await thread(id, tenantA)).data.question, 'Synthetic notification recovery inquiry?')
    assert.equal(await deliverQueuedNotifications(), false)
    assert.equal((await notices(ownerA)).data.total, 0)
    const source = await Inquiry.findById(id).select('+notificationEvents').lean()
    originalEvent = source.notificationEvents[0]
    assert.equal(originalEvent.type, 'inquiry_received')
    await api('/auth/owner/properties/' + propertyId, { cookie: ownerA, method: 'DELETE', status: 503 })
    assert.equal((await api('/properties/' + propertyId)).data.acceptsRequests, true)
  } finally {
    Notification.updateOne = updateOne
  }

  assert.deepEqual(await Promise.all([deliverQueuedNotifications(), deliverQueuedNotifications()]), [true, true])
  const ownNotices = (await notices(ownerA)).data
  assert.equal((await notices(ownerB)).data.total, 0)
  assert.equal(ownNotices.items.filter(row => row._id === String(originalEvent._id)).length, 1)
  assert.equal(ownNotices.items.find(row => row._id === String(originalEvent._id)).href, '/messages/' + id)
  assert.equal((await notices(ownerA)).headers.get('cache-control'), 'no-store')
  await readNotice(originalEvent._id, ownerB, 404)
  await api('/auth/notifications/' + originalEvent._id + '/read', { cookie: ownerA, method: 'PATCH', status: 403, csrf: false })
  await readNotice(originalEvent._id, ownerA)
  // Re-present a delivered event to simulate a crash before the source acknowledgement.
  await Inquiry.collection.updateOne({ _id: new Types.ObjectId(id) }, { $push: { notificationEvents: originalEvent } })
  assert.equal(await deliverQueuedNotifications(), true)
  assert.equal(await Notification.countDocuments({ _id: originalEvent._id }), 1)
  assert.ok((await Notification.findById(originalEvent._id).lean()).readAt)
  const ownerRestart = (await login('owner@example.test')).cookie
  assert.equal((await notices(ownerRestart)).data.unread, ownNotices.unread - 1)
  await readAll(ownerRestart)
  assert.equal((await notices(ownerA)).data.unread, 0)
  assert.equal((await notices(ownerA, 400, '?page=bad')).status, 400)

  await thread(id, tenantB, 404)
  await thread(id, ownerB, 404)
  await thread(id, adminCookie, 403)
  await thread('invalid', ownerA, 400)
  await send(id, tenantB, 'Unrelated user', 404)
  await send(id, tenantA, 'Before initial reply', 409)
  await reply(id, ownerA)
  const conversation = (await thread(id, tenantA)).data
  assert.equal(conversation.reply, 'Synthetic response.')
  assert.ok(conversation.canSend)
  await send(id, tenantA, '  ', 400)
  await send(id, tenantA, 'x'.repeat(2001), 400)
  await send(id, tenantA, { $gt: '' }, 400)
  await readMessages(id, tenantA, [], 400)
  await readMessages(id, tenantA, [{ $gt: '' }], 400)
  const literal = 'This is literal <b>text</b>.'
  const firstOwnerMessage = (await send(id, ownerA, '   ' + literal + '  ')).data.id
  for (let i = 0; i < 11; i++) {
    await send(id, tenantA, 'Tenant message ' + i)
    await send(id, ownerA, 'Owner message ' + i)
  }
  await send(id, ownerA, 'Final pagination fixture.')
  const newest = (await thread(id, tenantA)).data
  assert.equal(newest.messages.length, 20)
  assert.ok(newest.next)
  const older = (await thread(id, tenantA, 200, '?before=' + newest.next)).data
  assert.equal(older.messages.length, 4)
  assert.equal(older.next, null)
  assert.equal(older.messages[0].text, literal)
  assert.equal(new Set([...newest.messages, ...older.messages].map(row => row.id)).size, 24)
  assert.equal((await inbox(tenantA)).data.unread, 13)
  assert.equal((await inbox(ownerB)).data.unread, 0)
  await readMessages(id, ownerA, [firstOwnerMessage])
  assert.equal((await inbox(tenantA)).data.unread, 13)
  await readMessages(id, tenantA, newest.messages.map(row => row.id))
  assert.equal((await inbox(tenantA)).data.unread, 2)
  await readMessages(id, tenantA, older.messages.map(row => row.id))
  const nextSession = (await login(firstEmail)).cookie
  assert.equal((await inbox(nextSession)).data.unread, 0)
  assert.equal((await thread(id, nextSession)).data.messages.length, 20)

  const spamId = (await inquire(tenantC, 'Synthetic rate-limit inquiry?')).data.id
  await reply(spamId, ownerA)
  for (let i = 0; i < 20; i++) await send(spamId, tenantC, 'Rate limit fixture ' + i)
  await send(spamId, tenantC, 'Over the limit', 429)
  assert.equal((await inbox(tenantB)).data.total, 0)
  await thread(spamId, ownerA, 404, '?before=' + firstOwnerMessage)
  assert.equal(await deliverQueuedNotifications(), true)

  const types = await Notification.distinct('type')
  assert.deepEqual(types.sort(), [
    'booking_accepted', 'booking_cancelled', 'booking_rejected', 'booking_requested', 'inquiry_received', 'inquiry_replied',
    'message_received', 'property_approved', 'property_rejected',
  ])
  const page1 = (await notices(tenantA)).data
  const page2 = (await notices(tenantA, 200, '?page=2')).data
  assert.equal(page1.items.length, 15)
  assert.ok(page2.items.length)
  assert.equal(new Set([...page1.items, ...page2.items].map(row => row._id)).size, page1.total)

  const bookingNotice = await Notification.findOne({ type: 'booking_requested', recipientId: originalEvent.recipientId }).lean()
  const bookingFilter = new URL(bookingNotice.href, 'http://localhost').searchParams
  assert.equal((await api('/auth/owner/requests/bookings?' + bookingFilter, { cookie: ownerA })).data.items.length, 1)
  assert.equal((await api('/auth/owner/requests/bookings?' + bookingFilter, { cookie: ownerB })).data.items.length, 0)
  const tenantBooking = [...page1.items, ...page2.items].find(row => row.href.startsWith('/tenant?booking='))
  assert.ok(tenantBooking)
  console.log('PASS phase 10: all notification types and scoped links, delivery failure recovery, concurrent deduplication, read persistence, message pagination, rate limits, validation, and participant isolation')

  return async ({ send: browser, run, goto, see, click, fill, login, logout, viewport, until }) => {
    await logout()
    await login(firstEmail)
    await see('Tenant dashboard')
    await viewport(320, 800, true)
    await until(() => run(() => {
      const button = document.querySelector('button[aria-label^="Notifications"]')
      if (!button || !button.getAttribute('aria-label').includes('unread')) return false
      button.click()
      return true
    }), 'notification bell with unread badge')
    await see('View all notifications')
    await viewport(320, 800, true)
    await run(() => document.querySelector('#notification-panel a[href="/notifications"]').focus())
    await browser('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await until(() => run(() => !document.querySelector('#notification-panel') && document.activeElement?.getAttribute('aria-label')?.startsWith('Notifications')), 'Escape closes panel and returns focus')
    await run(() => document.querySelector('button[aria-label^="Notifications"]').click())
    await click('View all notifications')
    await see('Mark all as read')
    await click('Mark as read', 'main button')
    await see('Mark all as read')
    await click('Mark all as read', 'main button')
    await until(() => run(() => [...document.querySelectorAll('main p')].some(row => row.innerText === '0 unread')), 'unread count cleared')
    await browser('Network.enable')
    await browser('Network.setBlockedURLs', { urls: ['*/api/auth/notifications?page=*'] })
    await goto('/notifications')
    await until(() => run(() => !!document.querySelector('main [role=alert]')), 'notification history network error')
    await browser('Network.setBlockedURLs', { urls: [] })
    await click('Try again', 'main button')
    await until(() => run(() => [...document.querySelectorAll('main p')].some(row => row.innerText === '0 unread')), 'notification history restored')
    await goto('/messages/' + id)
    await see('Owner message 10')
    await viewport(390, 844, true)
    await click('Older messages', 'main button')
    await see(literal)
    assert.equal(await run(() => document.querySelector('ol li b') === null), true)
    await click('Latest messages', 'main button')
    await see('Owner message 10')
    await fill({ 'main textarea': 'Browser follow-up message.' })
    await click('Send message')
    await see('Browser follow-up message.')
    assert.equal(await deliverQueuedNotifications(), true)
    await logout()
    await login('owner@example.test')
    await see('Your account')
    await goto('/messages/' + id)
    await see('Browser follow-up message.')
    await viewport(1366, 900, false)
    await fill({ 'main textarea': 'Browser owner response.' })
    await click('Send message')
    await see('Browser owner response.')
    await logout()
    await login(firstEmail)
    await see('Tenant dashboard')
    await goto('/messages/' + id)
    await see('Browser owner response.')
    await browser('Page.bringToFront')
    await until(() => run(() => !document.hidden), 'foreground conversation tab')
    await send(id, ownerA, 'Message delivered while the conversation was open.')
    await until(() => run(() => document.body.innerText.includes('Message delivered while the conversation was open.')),
      'message polling in the foreground', 200)
    await goto(tenantBooking.href)
    await see('Show all bookings')
    await until(() => run(() => document.querySelectorAll('#my-bookings article').length === 1), 'scoped booking link')
    console.log('PASS phase 10 browser: notification bell and keyboard focus, read actions and retry, two-way messaging, polling, paginated plain text, persisted history, and desktop, 390px and 320px layout')
  }
}
