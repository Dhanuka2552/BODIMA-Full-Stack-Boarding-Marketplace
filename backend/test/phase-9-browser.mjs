import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

async function until(check, label, attempts = 100) {
  for (let i = 0; i < attempts; i++) {
    if (await check()) return
    await delay(100)
  }
  throw new Error('Browser check timed out: ' + label)
}

export async function runBrowser({ apiPort, password, propertyId, moveIn, verifyCommunication, verifyPremium, portfolio }) {
  const origin = 'http://127.0.0.1:5173'
  const frontend = resolve('../frontend')
  const root = resolve('dist')
  const profile = await mkdtemp(resolve(root, 'phase9-chrome-'))
  assert.equal(dirname(profile), root)
  const browser = process.env.PHASE9_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  const viteBin = resolve(frontend, 'node_modules/vite/bin/vite.js')
  const childEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|PATHEXT|HOME|USERPROFILE|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|LOCALAPPDATA|APPDATA|LANG|DISPLAY|XDG_RUNTIME_DIR)$/i.test(key)))
  const viteOptions = {
    cwd: frontend, env: { ...childEnv, VITE_API_BASE_URL: 'http://127.0.0.1:' + apiPort }, windowsHide: true,
  }
  let vite
  let chrome
  let socket
  try {
    const outDir = resolve(profile, 'frontend')
    if (verifyPremium) {
      const build = spawn(process.execPath, [viteBin, 'build', '--outDir', outDir, '--logLevel', 'error'],
        { ...viteOptions, stdio: 'inherit' })
      const [code] = await once(build, 'exit')
      assert.equal(code, 0, 'Build with the isolated API base URL')
    }
    const preview = verifyPremium ? ['preview', '--outDir', outDir] : []
    if (!portfolio) {
      vite = spawn(process.execPath, [viteBin, ...preview, '--host', '127.0.0.1', '--port', '5173', '--strictPort'],
        { ...viteOptions, stdio: 'ignore' })
      await until(async () => {
        if (vite.exitCode !== null) throw new Error('Disposable Vite server could not start on 127.0.0.1:5173.')
        return fetch(origin).then(response => response.ok).catch(() => false)
      }, 'Vite startup')
    }
    chrome = spawn(browser, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
      '--user-data-dir=' + profile, 'about:blank',
    ], { env: childEnv, windowsHide: true, stdio: 'ignore' })
    let chromeError
    chrome.on('error', error => { chromeError = error })
    let port
    await until(async () => {
      if (chromeError) throw chromeError
      port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]
      return port
    }, 'Chrome startup')
    const targets = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json())
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
    await once(socket, 'open', { signal: AbortSignal.timeout(15000) })
    let sequence = 0
    const responses = new Map()
    socket.addEventListener('close', () => {
      for (const pending of responses.values()) pending.reject(new Error('Chrome disconnected'))
      responses.clear()
    })
    socket.addEventListener('message', ({ data }) => {
      const frame = JSON.parse(data)
      if (frame.method === 'Page.javascriptDialogOpening') void send('Page.handleJavaScriptDialog', { accept: true })
      const pending = responses.get(frame.id)
      if (!pending) return
      clearTimeout(pending.timer)
      responses.delete(frame.id)
      if (frame.error) pending.reject(new Error(frame.error.message))
      else pending.resolve(frame.result)
    })
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        if (socket.readyState !== WebSocket.OPEN) return reject(new Error('Chrome unavailable'))
        const id = ++sequence
        const timer = setTimeout(() => {
          responses.delete(id)
          reject(new Error('Chrome command timed out: ' + method))
        }, 30000).unref()
        responses.set(id, { resolve, reject, timer })
        socket.send(JSON.stringify({ id, method, params }))
      })
    }
    async function run(fn, ...args) {
      const result = await send('Runtime.evaluate', {
        expression: '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')', awaitPromise: true, returnByValue: true,
      })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'Browser script failed.')
      return result.result.value
    }
    const see = text => until(() => run(value => document.body?.innerText.includes(value), text), text)
    const goto = path => send('Page.navigate', { url: origin + path })
    const click = (label, selector = 'button, a') => until(() => run((text, css) => {
      const node = [...document.querySelectorAll(css)].find(element => element.textContent.trim() === text && !element.disabled)
      if (!node) return false
      node.click()
      return true
    }, label, selector), label)
    const fill = fields => run(data => {
      for (const [selector, value] of Object.entries(data)) {
        const input = document.querySelector(selector)
        const prototype = Object.getPrototypeOf(input)
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }, fields)
    const viewport = async (width, height, mobile) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
      await until(() => run(expected => innerWidth === expected && document.documentElement.scrollWidth === document.documentElement.clientWidth, width),
        width + 'px viewport without horizontal overflow')
    }
    if (portfolio) {
      await send('Page.enable')
      await portfolio({ run, send, click, fill, see, viewport, until })
      return
    }
    const logout = async () => {
      await click('Log out')
      await see('Featured boardings')
    }
    const login = async email => {
      await goto('/login')
      await see('Welcome back')
      await fill({ '#email': email, '#password': password })
      await click('Log in', 'button[type=submit]')
    }
    const fixtureEmail = 'browser@example.test'
    await send('Page.enable')
    await send('Page.bringToFront')
    console.log('Local Chromium browser: %s (%s)', browser, (await send('Browser.getVersion')).product)
    if (verifyPremium) {
      await (await import('./phase-12-browser.mjs')).verifyPremiumUI({ send, run, goto, see, click, fill, viewport, until })
      await goto('/recovery')
      await see('Recovery email is unavailable')
      for (const path of ['/privacy', '/terms', '/guidelines']) {
        await goto(path)
        await until(() => run(value => location.pathname === value && document.querySelector('main h1') &&
          document.querySelector('main').innerText.includes('Draft for owner'), path), 'policy ' + path)
      }
    }
    await goto('/')
    await see('Find your')
    await see('Featured boardings')
    await goto('/properties/' + propertyId)
    await see('Log in to book or inquire')
    await click('Log in to book or inquire')
    await click('Create an account')
    await see('Create your account')
    await fill({ '#fullName': 'Browser Fixture', '#email': fixtureEmail, '#phone': '0712345678', '#password': password, '#confirmPassword': password, '#role': 'tenant' })
    await click('Create account', 'button[type=submit]')
    await see('Request Booking')
    await click('Request Booking')
    await viewport(390, 844, true)
    await viewport(320, 800, true)
    await fill({ 'input[name=moveIn]': moveIn, 'input[name=durationMonths]': '1', 'textarea[name=message]': 'Browser cancellation.' })
    await click('Send booking request')
    await see('It is pending owner review.')
    await click('View your dashboard')
    await see('My Bookings')
    await see('Browser cancellation.')
    await click('Cancel request')
    await see('Booking request cancelled.')
    await goto('/properties/' + propertyId)
    await click('Request Booking')
    await fill({ 'input[name=moveIn]': moveIn, 'input[name=durationMonths]': '1', 'textarea[name=message]': 'Browser acceptance.' })
    await click('Send booking request')
    await see('It is pending owner review.')
    await click('Ask a question')
    await fill({ 'textarea[name=message]': 'Browser inquiry?' })
    await click('Send inquiry')
    await see('Inquiry sent to the property owner.')
    await logout()
    await login('owner@example.test')
    await see('Your account')
    await click('Owner dashboard')
    await see('Booking Requests')
    await see('Browser acceptance.')
    await viewport(320, 800, true)
    await until(() => run(() => {
      const article = [...document.querySelectorAll('#booking-requests article')].find(row => row.innerText.includes('Browser acceptance.'))
      const button = [...(article?.querySelectorAll('button') ?? [])].find(item => item.textContent.trim() === 'Accept' && !item.disabled)
      button?.click()
      return !!button
    }), 'accept browser booking')
    await see('Booking request accepted.')
    await see('Browser inquiry?')
    await run(() => {
      const article = [...document.querySelectorAll('article')].find(element => element.textContent.includes('Browser inquiry?'))
      const input = article.querySelector('textarea[name=response]')
      input.value = 'Browser response.'
      article.querySelector('form').requestSubmit()
    })
    await see('Response sent.')
    await viewport(1366, 900, false)
    await logout()
    await login(fixtureEmail)
    await see('My Bookings')
    await see('Browser response.')
    assert.ok(await run(() => [...document.querySelectorAll('#my-bookings article')].some(row => row.innerText.includes('Accepted') && row.innerText.includes('Browser acceptance.'))))
    assert.ok(await run(() => [...document.querySelectorAll('#my-bookings article')].some(row => row.innerText.includes('Cancelled') && row.innerText.includes('Browser cancellation.'))))
    await viewport(390, 844, true)
    await send('Network.enable')
    await send('Network.setBlockedURLs', { urls: ['*/api/auth/tenant/requests/bookings?*', '*/api/auth/tenant/requests/inquiries?*'] })
    await goto('/tenant')
    const sections = ['#my-bookings', '#inquiries']
    await until(() => run(ids => ids.every(id => document.querySelector(id + ' [role=alert]')), sections), 'history load errors')
    await send('Network.setBlockedURLs', { urls: [] })
    for (const id of sections) await click('Try again', id + ' button')
    await see('Browser acceptance.')
    await see('Browser response.')
    assert.ok(await run(ids => ids.every(id => !document.querySelector(id + ' [role=alert]')), sections))
    console.log('PASS browser desktop, 390px and 320px: guest redirect, registration, booking cancellation and acceptance, inquiry response, persisted history, and retry after request failures')
    if (verifyCommunication) await verifyCommunication({ send, run, goto, see, click, fill, login, logout, viewport, until })
    if (verifyPremium) {
      await goto('/support?property=' + propertyId)
      await see('Your requests')
      await viewport(320, 800, true)
      const labelled = () => run(() => [...document.querySelectorAll('main input, main select, main textarea')]
        .every(el => el.labels?.length > 0))
      assert.ok(await labelled())
      const tree = await send('Accessibility.getFullAXTree')
      assert.ok(tree.nodes.some(node => node.role?.value === 'textbox' && node.name?.value?.includes('What happened?')))
      assert.ok(tree.nodes.some(node => node.role?.value === 'button' && node.name?.value === 'Send request'))
      await fill({ 'main textarea': 'Isolated listing review request' })
      await click('Send request', 'main button')
      await see('Request received')
      await see('Isolated listing review request')
      await goto('/account')
      await see('Account security')
      await click('Request account deletion', 'main summary')
      assert.ok(await labelled())
      await fill({ 'details input[name=currentPassword]': password })
      await run(() => document.querySelector('details input[type=checkbox]').click())
      await click('Submit deletion request', 'details button')
      await see('Your account is still active')
      await goto('/support')
      await see('Confirm withdrawal')
      await run(() => document.querySelector('article input[type=checkbox]').click())
      await click('Withdraw deletion request', 'article button')
      await see('Deletion request withdrawn')
      await viewport(1280, 900, false)
      await logout()
      await login('admin@example.test')
      await see('Overview')
      await goto('/admin/cases')
      await see('Isolated listing review request')
      await viewport(768, 900, false)
      assert.ok(await labelled())
      await fill({ 'main select': 'resolved', 'main textarea': 'Reviewed', 'main input[name=currentPassword]': password })
      await click('Confirm decision', 'main button')
      await see('Decision recorded')
      await see('No cases on this page')
      console.log('PASS browser draft policies, recovery notice, form labels, reports, deletion withdrawal and admin resolution')
    }
  } finally {
    socket?.close()
    for (const child of [chrome, vite]) {
      if (child?.pid && child.exitCode === null) {
        const done = once(child, 'exit')
        child.kill()
        await done
      }
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
