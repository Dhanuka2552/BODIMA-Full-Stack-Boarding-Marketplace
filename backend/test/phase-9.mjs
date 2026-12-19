import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, readdir, rmdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { createApp } from '../dist/app.js'
import { User, AuthSession } from '../dist/auth/user.js'
import { hashPassword } from '../dist/auth/password.js'
import { Property } from '../dist/property.js'
import { Booking, Inquiry } from '../dist/requests/models.js'
import { Message, Notification } from '../dist/communication/models.js'
import { bookingInput, today } from '../dist/requests/validation.js'
import { demoProperties } from '../dist/seed-data.js'

const database = 'bodima_phase9_test_' + randomUUID().replaceAll('-', '')
const standalone = process.argv.includes('--isolated')
const phase12 = process.argv.includes('--phase-12')
const existingUploads = resolve(process.env.PROPERTY_UPLOAD_DIR || 'uploads/properties')
const temporaryPhase8 = 'bodima_phase8_97aa2331234d46aeb9c3170dca1da174'
const existing = standalone ? null : new mongoose.mongo.MongoClient(
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 5000 },
)
const uploads = await mkdtemp(resolve('dist/phase9-photos-'))
process.env.PROPERTY_UPLOAD_DIR = uploads
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.NODE_ENV = 'development'
delete process.env.APP_ORIGINS

const password = randomUUID()
const origin = 'http://localhost:5173'
const tenant = '/auth/tenant/requests'
const owner = '/auth/owner/requests'
const ownerProperties = '/auth/owner/properties'
const admin = '/auth/admin'
const dateAfter = days => new Date(Date.parse(today()) + days * 86_400_000).toISOString().slice(0, 10)
const request = { moveIn: dateAfter(7), durationMonths: 2, message: '  A synthetic booking.  ' }
let listener
let baseline

async function snapshot() {
  const snapshots = {}
  for (const name of phase12 ? ['bodima', temporaryPhase8] : ['bodima']) {
    const db = existing.db(name)
    const available = await db.listCollections({}, { nameOnly: true }).toArray()
    const durable = available.map(item => item.name).filter(item => item !== 'auth_sessions')
    for (const collection of durable) {
      const digest = createHash('sha256')
      let count = 0
      for await (const document of db.collection(collection).find({}, { raw: true }).sort({ _id: 1 })) {
        digest.update(document)
        count++
      }
      snapshots[name + '/' + collection] = { count, digest: digest.digest('hex') }
    }
  }
  if (phase12) {
    const entries = await readdir(existingUploads, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    snapshots.uploads = {}
    for (const entry of entries.filter(entry => entry.isFile())) {
      snapshots.uploads[entry.name] = createHash('sha256').update(await readFile(resolve(existingUploads, entry.name))).digest('hex')
    }
  }
  return snapshots
}

async function api(path, { cookie, method = 'GET', body, status, csrf = true, site = origin, raw = false } = {}) {
  const headers = { Origin: site }
  if (cookie) headers.Cookie = cookie
  if (method !== 'GET' && csrf) headers['X-Bodima-CSRF'] = '1'
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    if (!raw) body = JSON.stringify(body)
  }
  const response = await fetch('http://127.0.0.1:' + listener.address().port + '/api' + path, { headers, method, body })
  const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : await response.arrayBuffer()
  if (status !== null) assert.equal(response.status, status ?? 200, method + ' ' + path + ' ' + (data?.error ?? ''))
  return { data, status: response.status, headers: response.headers, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

const register = (email, role = 'tenant', status = 201) => api('/auth/register', {
  method: 'POST', status, body: { email, role, fullName: 'Fixture Account', phone: '0712345678', password, confirmPassword: password },
})
const login = (email, status = 200) => api('/auth/login', { method: 'POST', status, body: { email, password } })
const logout = cookie => api('/auth/logout', { method: 'POST', cookie, status: 204, body: {} })

try {
  if (existing) {
    await existing.connect()
    baseline = await snapshot()
  }
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName: database, serverSelectionTimeoutMS: 5000 })
  await Promise.all([Property.init(), User.init(), AuthSession.init(), Booking.init(), Inquiry.init(), Message.init(), Notification.init()])
  listener = await new Promise((ready, fail) => {
    const server = createApp().listen(0, '127.0.0.1', () => ready(server))
    server.once('error', fail)
  })
  assert.equal((await api('/health')).data.database, 'connected')
  for (let i = 0; i < 2; i++) {
    for (const row of demoProperties) await Property.updateOne({ demoSeedKey: row.demoSeedKey }, { $setOnInsert: row }, { upsert: true })
  }
  const demos = (await api('/properties')).data
  assert.equal(demos.length, 6)
  const [demo, secondDemo] = demos
  const demoDetail = (await api('/properties/' + demo._id)).data
  assert.equal(demoDetail.acceptsRequests, false)
  assert.ok(demoDetail.images.length)
  assert.equal((await api('/properties?page=2&limit=2')).data.items.length, 2)
  const rent = async sort => (await api('/properties?sort=' + sort)).data.map(item => item.monthlyRent)
  const ascending = demos.map(item => item.monthlyRent).sort((a,b) => a-b)
  assert.deepEqual(await rent('price-low'), ascending)
  assert.deepEqual(await rent('price-high'), ascending.toReversed())
  assert.equal((await rent('newest')).length, 6)
  assert.equal((await api('/properties?budget=24000')).data.length, demos.filter(row => row.monthlyRent <= 24000).length)
  assert.equal((await api('/properties?q=SLIIT&location=Malabe&minRent=20000&maxRent=25000&roomType=Private+room&genderPreference=Women+only&amenities=Wi-Fi&amenities=Study+desk')).data.length, 1)
  assert.ok((await api('/properties/amenities')).data.includes('Wi-Fi'))
  for (const q of ['page=0','unknown=x','minRent=30&maxRent=20','location=a&location=b']) await api('/properties?' + q, {status:400})
  await api('/properties', {site:'https://fixture.invalid',status:403})
  console.log('PASS phases 1–3 and 7: health, demo fixtures, public detail and search, filters, sorts, pagination, validation and CORS')

  const firstEmail = 'first@example.test'
  const first = await register(firstEmail)
  if (phase12) {
    await (await import('./phase-12.mjs')).verifySecurity({ api, first, firstEmail, password })
  }
  let tenantA = first.cookie
  const tenantB = (await register('second@example.test')).cookie
  const ownerA = (await register('owner@example.test','property_owner')).cookie
  const ownerB = (await register('second-owner@example.test','property_owner')).cookie
  await register('forbidden@example.test','admin',400)
  await register(firstEmail,'tenant',409)
  await login('missing@example.test',401)
  await User.create({fullName:'Fixture Admin',email:'admin@example.test',phone:'0712345678',role:'admin',passwordHash:await hashPassword(password)})
  const adminCookie = (await login('admin@example.test')).cookie
  assert.match(first.headers.get('set-cookie'), /Path=\/api\/auth.*HttpOnly.*SameSite=Strict/)
  await api('/auth/owner', {cookie:tenantA,status:403})
  await api('/auth/owner', {cookie:ownerA})
  await api('/auth/me', {status:401})

  const listing = {
    title:'Fixture Boarding', description:'Synthetic boarding listing.', address:'Fixture Road', location:'Malabe',
    monthlyRent:24000, securityDeposit:24000, roomType:'Private room', genderPreference:'Any gender',
    amenities:['Wi-Fi'], nearbyUniversities:['SLIIT'], isAvailable:true, contact:{name:'Fixture Owner',phone:'0712345678'},
  }
  const png = await sharp({ create:{ width:16,height:16,channels:3,background:'#aabbcc' } }).png().toBuffer()
  const form = (details, upload = false) => {
    const multipart = new FormData()
    multipart.set('details', JSON.stringify(details))
    if (upload) multipart.set('images', new Blob([png],{type:'image/png'}), 'fixture.png')
    return multipart
  }
  if (phase12) {
    for (const [bytes, type, status] of [
      [png, 'text/plain', 415],
      [png, 'image/jpeg', 415],
      [Buffer.alloc(4 * 1024 * 1024 + 1), 'image/png', 413],
    ]) {
      const invalid = form(listing)
      invalid.set('images', new Blob([bytes], { type }), 'invalid-fixture')
      await api(ownerProperties, { cookie: ownerA, method: 'POST', status, body: invalid })
    }
    assert.deepEqual(await readdir(uploads), [])
    console.log('PASS Phase 12: unsupported or mismatched upload types, oversized uploads and no leftover files')
  }
  const owned = (await api(ownerProperties, {cookie:ownerA,method:'POST',status:201,body:form(listing,true)})).data
  const propertyId = owned.id
  const ownerProperty = ownerProperties + '/' + propertyId
  const publicProperty = '/properties/' + propertyId
  const photo = owned.images[0].src.slice(4)
  const review = async (action,status=200) => {
    const path=admin+'/properties/'+propertyId
    const {revision}=(await api(path,{cookie:adminCookie})).data
    return api(path+'/review',{cookie:adminCookie,method:'PATCH',status,body:{action,revision,reason:'Synthetic reason'}})
  }
  const updatedListing = {...listing,monthlyRent:25000}
  const updateListing = body => api(ownerProperty,{cookie:ownerA,method:'PATCH',body:form(body)})
  const book = (cookie, status = 201, body = request, id = propertyId) => api(tenant+'/bookings/'+id,{cookie,method:'POST',status,body})
  const decide = (id, action, status = 204, cookie = ownerA, reason) => api(owner+'/bookings/'+id,{cookie,method:'PATCH',status,body:{action,reason}})
  const cancel = (id,cookie=tenantA,status=204) => api(tenant+'/bookings/'+id+'/cancel',{cookie,method:'POST',status})
  const inquire = (cookie, message, status=201, id=propertyId) => api(tenant+'/inquiries/'+id,{cookie,method:'POST',status,body:{message}})
  const reply = (id, cookie, response, status=204) => api(owner+'/inquiries/'+id,{cookie,method:'PATCH',status,body:{response}})
  try {
    assert.equal(owned.status,'pending')
    await api(ownerProperty,{cookie:ownerB,status:404})
    await api(ownerProperties,{cookie:tenantA,status:403})
    await api(photo,{cookie:ownerA})
    await api(publicProperty,{status:404})
    await book(tenantA,404)
    await inquire(tenantA,'Pending listing?',404)
    await api(admin+'/stats',{cookie:ownerA,status:403})
    assert.equal((await api(admin+'/properties?status=pending',{cookie:adminCookie})).data.total,1)
    assert.equal((await api(admin+'/users?role=tenant',{cookie:adminCookie})).data.total,2)
    await review('reject')
    assert.equal((await api(ownerProperty,{cookie:ownerA})).data.rejectionReason,'Synthetic reason')
    assert.equal((await updateListing(updatedListing)).data.status,'pending')
    await review('approve')
    await review('approve',409)
    const detail = (await api(publicProperty)).data
    assert.equal(detail.acceptsRequests,true)
    assert.ok(!('ownerId' in detail) && !('contact' in detail) && !('address' in detail))
    await api(detail.images[0].src.slice(4))
    console.log('PASS phases 4–6: auth and role checks, owner upload and CRUD, admin review, photo access, public visibility and privacy')

    const favorites = '/auth/tenant/favorites/'
    const recent = '/auth/tenant/recent/'
    const getActivity = async cookie => (await api('/auth/tenant/activity',{cookie})).data
    await Promise.all([1,2].map(()=>api(favorites+demo._id,{cookie:tenantA,method:'POST',status:204})))
    for(const item of [demo,secondDemo,demo]) await api(recent+item._id,{cookie:tenantA,method:'POST',status:204})
    await api('/auth/tenant/profile',{cookie:tenantA,method:'PATCH',body:{fullName:'  Fixture Updated  ',email:firstEmail,phone:'071 222 3333'}})
    await logout(tenantA)
    await api('/auth/tenant/activity',{cookie:tenantA,status:401})
    tenantA=(await login(firstEmail)).cookie
    assert.equal((await api('/auth/tenant/profile',{cookie:tenantA})).data.user.fullName,'Fixture Updated')
    assert.deepEqual((await getActivity(tenantA)).favorites.map(item=>item.id),[demo._id])
    assert.deepEqual((await getActivity(tenantA)).recent.map(item=>item._id),[demo._id,secondDemo._id])
    assert.deepEqual(await getActivity(tenantB),{favorites:[],recent:[]})
    const firstProfile = (await api('/auth/tenant/profile', { cookie: tenantA })).data.user
    const secondProfile = (await api('/auth/tenant/profile?userId=' + firstProfile.id, { cookie: tenantB })).data.user
    assert.notEqual(secondProfile.id, firstProfile.id)
    assert.equal(secondProfile.email, 'second@example.test')
    assert.deepEqual((await api('/auth/tenant/activity?userId=' + firstProfile.id, { cookie: tenantB })).data,
      { favorites: [], recent: [] })
    console.log('PASS phase 8: normalized profiles, favorite deduplication, history order, session persistence and tenant isolation')

    await api(tenant+'/bookings',{status:401})
    await api(tenant+'/inquiries',{cookie:ownerA,status:403})
    await api(owner+'/bookings',{cookie:adminCookie,status:403})
    await api(owner+'/inquiries',{cookie:tenantB,status:403})
    await api(tenant+'/bookings?'+new URLSearchParams([['page','1'],['page','2']]),{cookie:tenantA,status:400})
    await api(tenant+'/bookings/'+propertyId,{cookie:tenantA,method:'POST',status:403,csrf:false,body:request})
    await api(tenant+'/bookings/'+propertyId,{cookie:tenantA,method:'POST',status:400,raw:true,body:'{'})
    await api(tenant+'/bookings/'+propertyId,{cookie:tenantA,method:'POST',status:413,body:{message:'x'.repeat(9000)}})
    for(const body of [{moveIn:dateAfter(-1)},{moveIn:dateAfter(366)},{moveIn:'2027-02-30'},{durationMonths:0},{durationMonths:25},{durationMonths:'2'},{tenantId:'other'},{message:'\u0000'}]){
      await book(tenantA,400,{...request,...body})
    }
    await book(tenantA,400,request,'invalid-id')
    await book(tenantA,404,request,demo._id)
    await inquire(tenantA,' ',400)
    await inquire(tenantA,'x'.repeat(2001),400)
    const competing = await Promise.all(Array.from({length:8},()=>book(tenantA,null)))
    assert.deepEqual(competing.map(result=>result.status).sort(),[201,409,409,409,409,409,409,409])
    const firstBooking=competing.find(result=>result.status===201).data.id
    const secondBooking=(await book(tenantB)).data.id
    await cancel(firstBooking,tenantB,404)
    await decide(firstBooking,'accept',404,ownerB)
    assert.equal((await api(owner+'/bookings',{cookie:ownerB})).data.total,0)
    const ownerList=await api(owner+'/bookings',{cookie:ownerA})
    assert.equal(ownerList.headers.get('cache-control'),'no-store')
    assert.equal(ownerList.data.counts.pending,2)
    assert.ok(ownerList.data.items.every(row=>row.tenant?.name && !row.tenant.email && !row.reservedDays))
    assert.equal((await api(tenant+'/bookings',{cookie:tenantA})).data.items.length,1)
    assert.equal((await api(tenant+'/bookings',{cookie:tenantB})).data.items.length,1)
    const accept = await Promise.all([decide(firstBooking,'accept',null),decide(secondBooking,'accept',null)])
    assert.deepEqual(accept.map(result=>result.status).sort(),[204,409])
    const accepted=accept[0].status===204 ? firstBooking : secondBooking
    const pending=accepted===firstBooking ? secondBooking : firstBooking
    const acceptedCookie=accepted===firstBooking ? tenantA : tenantB
    const pendingCookie=accepted===firstBooking ? tenantB : tenantA
    await book(acceptedCookie,409)
    await cancel(accepted,acceptedCookie,409)
    await decide(accepted,'reject',409)
    await decide(pending,'decline',400)
    await decide(pending,'reject',204,ownerA,'  Synthetic reason.  ')
    const newBooking=(await book(pendingCookie)).data.id
    const race=await Promise.all([cancel(newBooking,pendingCookie,null),decide(newBooking,'reject',null)])
    assert.deepEqual(race.map(result=>result.status).sort(),[204,409])
    const cancellable=(await book(pendingCookie)).data.id
    await cancel(cancellable,pendingCookie)
    const bookingDates=bookingInput(request)
    const adjacent=(await book(pendingCookie,201,{...request,moveIn:bookingDates.moveOut})).data.id
    await decide(adjacent,'accept')
    assert.equal((await api(ownerProperty,{cookie:ownerA})).data.isAvailable,true)
    const acceptedList=(await api(owner+'/bookings',{cookie:ownerA})).data
    assert.equal(acceptedList.counts.accepted,2)
    assert.ok(acceptedList.items.filter(row=>row.status==='accepted').every(row=>row.tenant.email.endsWith('@example.test')))
    assert.ok(acceptedList.items.some(row=>row.status==='rejected' && row.rejectionReason==='Synthetic reason.'))
    assert.ok(acceptedList.items.some(row=>row.status==='cancelled'))
    const oldCookie=tenantA
    await logout(oldCookie)
    await api(tenant+'/bookings',{cookie:oldCookie,status:401})
    tenantA=(await login(firstEmail)).cookie
    assert.ok((await api(tenant+'/bookings',{cookie:tenantA})).data.counts.accepted)
    console.log('PASS phase 9 bookings: validation, CSRF, role and ownership isolation, concurrent duplicates, conflicting acceptance, adjacent ranges, atomic status transitions, persistence and owner-controlled occupancy')

    const inquiry=(await inquire(tenantA,'  Is there a desk?  ')).data.id
    await reply(inquiry,ownerB,'Yes',404)
    await reply(inquiry,ownerA,' ',400)
    const replies=await Promise.all([reply(inquiry,ownerA,'Yes.',null),reply(inquiry,ownerA,'There is.',null)])
    assert.deepEqual(replies.map(result=>result.status).sort(),[204,409])
    const history=(await api(tenant+'/inquiries',{cookie:tenantA})).data.items
    assert.equal(history[0].message,'Is there a desk?')
    assert.ok(['Yes.','There is.'].includes(history[0].response))
    assert.deepEqual((await api(tenant+'/inquiries',{cookie:tenantB})).data.items,[])
    assert.deepEqual((await api(owner+'/inquiries',{cookie:ownerB})).data.items,[])
    const lateInquiry=(await inquire(tenantA,'Can I visit?')).data.id
    // Use a newly eligible third tenant so a historical accepted request cannot block this fixture.
    const tenantC=(await register('third@example.test')).cookie
    const pendingAvailability=(await book(tenantC)).data.id
    assert.equal((await updateListing({...updatedListing,isAvailable:false})).data.status,'published')
    if(process.argv.includes('--phase-10')) {
      assert.equal((await api('/auth/messages/'+inquiry,{cookie:tenantA})).data.canSend,true)
      const threadPath = '/auth/messages/' + inquiry
      assert.equal((await api(threadPath, { cookie: ownerA })).data.id, inquiry)
      for (const cookie of [tenantB, ownerB]) {
        assert.equal((await api('/auth/messages', { cookie })).data.total, 0)
        await api(threadPath, { cookie, status: 404 })
        await api(threadPath + '/messages', { method: 'POST', cookie, status: 404, body: { text: 'Outside participant' } })
      }
      assert.deepEqual((await api(threadPath, { cookie: tenantA })).data.messages, [])
      console.log('PASS participant-only inquiry and conversation access for two owners and two tenants')
    }
    await api(publicProperty,{status:404})
    await book(tenantC,404)
    await inquire(tenantA,'Occupied listing?',404)
    await decide(pendingAvailability,'accept',409)
    assert.equal((await updateListing({...updatedListing,monthlyRent:26000})).data.status,'pending')
    await decide(pendingAvailability,'accept',409)
    await book(tenantC,404)
    if(process.argv.includes('--browser') || process.argv.includes('--phase-10')){
      await updateListing({...updatedListing,monthlyRent:26000})
      await review('approve')
      let verifyCommunication
      if(process.argv.includes('--phase-10')){
        verifyCommunication=await (await import('./phase-10.mjs')).verifyCommunication({
          api, propertyId, tenantA, tenantB, tenantC, ownerA, ownerB, adminCookie, firstEmail, login,
        })
      }
      if(process.argv.includes('--browser')){
        await (await import('./phase-9-browser.mjs')).runBrowser({
          apiPort: listener.address().port, password, propertyId, moveIn: dateAfter(180), verifyCommunication,
          verifyPremium: phase12,
        })
        if (phase12) {
          const browserTenant = await User.findOne({ email: 'browser@example.test' }).orFail()
          const rows = await Booking.find({ propertyId, tenantId: browserTenant._id }).lean()
          assert.deepEqual(rows.map(row => row.status).sort(), ['accepted', 'cancelled'])
          console.log('PASS Phase 12: both browser booking outcomes persisted in MongoDB')
        }
      }
    }
    await api(ownerProperty,{cookie:ownerA,method:'DELETE',status:204})
    await api(publicProperty,{status:404})
    await book(tenantC,404)
    await decide(pendingAvailability,'accept',409)
    await decide(pendingAvailability,'reject')
    await reply(lateInquiry,ownerA,'The listing has closed.')
    assert.ok((await api(tenant+'/inquiries',{cookie:tenantA})).data.items.some(item=>item.response==='The listing has closed.'))
    if(process.argv.includes('--phase-10')) {
      const thread = (await api('/auth/messages/'+lateInquiry,{cookie:tenantA})).data
      assert.equal(thread.propertyExists,false)
      assert.equal(thread.canSend,false)
      assert.equal(thread.reply,'The listing has closed.')
      await api('/auth/messages/'+lateInquiry+'/messages',{cookie:tenantA,method:'POST',status:409,body:{text:'A follow-up'}})
      console.log('PASS phase 10: private conversations remain accessible for occupied properties, and deleted properties keep read-only follow-up history')
    }
    assert.ok((await api(owner+'/bookings',{cookie:ownerA})).data.total >= 5)
    assert.equal((await api('/properties')).data.length,6)
    console.log('PASS phase 9 inquiries and availability: scoped messages and durable replies, one concurrent reply, occupied and unpublished listing checks, deleted listing history')
  } finally {
    if(await Property.exists({_id:propertyId})) await api(ownerProperty,{cookie:ownerA,method:'DELETE',status:204})
  }
} finally {
  try {
    if(listener?.listening) await new Promise(done=>listener.close(done))
    if(mongoose.connection.readyState===1){
      assert.equal(mongoose.connection.name, database)
      assert.match(database,/^bodima_phase9_test_[a-f0-9]{32}$/)
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    }
    await rmdir(uploads)
    if(baseline){
      assert.deepEqual(await snapshot(),baseline)
      console.log(phase12
        ? 'PASS existing BODIMA and Phase 8 temporary durable records and BODIMA uploads: counts and SHA-256 digests unchanged'
        : 'PASS existing BODIMA durable records: counts and SHA-256 digests unchanged')
    }
  } finally {
    await existing?.close()
  }
}
