import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

export async function verifyPremiumUI({ send, run, goto, see, click, fill, viewport, until }) {
  await send('Network.enable')
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.bodimaAudit = { lcp: 0, cls: 0, longTasks: 0, errors: [] };
    let shiftWindow = 0, firstShift = -Infinity, lastShift = -Infinity;
    const originalError = console.error;
    console.error = (...args) => { window.bodimaAudit.errors.push(args.map(String).join(' ')); originalError(...args); };
    window.addEventListener('error', event => window.bodimaAudit.errors.push(event.message || event.target.src), true);
    window.addEventListener('unhandledrejection', event => window.bodimaAudit.errors.push(String(event.reason)));
    for (const [type, callback] of [
      ['largest-contentful-paint', entry => window.bodimaAudit.lcp = entry.startTime],
      ['layout-shift', entry => {
        if (entry.hadRecentInput) return;
        const time = entry.startTime;
        if (time - lastShift >= 1000 || time - firstShift >= 5000) {
          firstShift = time;
          shiftWindow = 0;
        }
        lastShift = time;
        shiftWindow += entry.value;
        window.bodimaAudit.cls = Math.max(window.bodimaAudit.cls, shiftWindow);
      }],
      ['longtask', () => window.bodimaAudit.longTasks++]
    ]) new PerformanceObserver(list => list.getEntries().forEach(callback)).observe({ type, buffered: true });
  ` })

  await viewport(1440, 900, false)
  await goto('/')
  await see('Featured boardings')
  assert.equal(await run(() => document.title), 'BODIMA | Find your second home.')
  assert.equal(await run(() => document.querySelector('link[rel="icon"]')?.getAttribute('href')), '/favicon.svg')
  await run(() => Promise.all([
    document.fonts.ready, document.querySelector('.premium-hero-photo img').decode(),
  ]).then(() => true))
  await delay(500)
  await until(() => run(() => window.bodimaAudit?.lcp > 0), 'homepage LCP')
  const metrics = await run(() => ({
    ...window.bodimaAudit,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
  }))
  assert.ok(metrics.fcp > 0)
  assert.ok(metrics.cls < 0.1)
  assert.deepEqual(metrics.errors, [])
  delete metrics.errors
  console.log('LOCAL production build homepage metrics (ms; CLS unitless):', JSON.stringify(metrics))

  for (const width of [1920, 1440, 1280, 768, 390, 320]) {
    await viewport(width, 900, width < 768)
    const layout = await run(async () => {
      await document.fonts.ready
      const image = document.querySelector('.premium-hero-photo img')
      await image.decode()
      return {
        spacing: parseFloat(getComputedStyle(document.querySelector('#search')).marginTop),
        photo: image.naturalWidth,
        heading: document.querySelector('h1').getAttribute('aria-label'),
      }
    })
    assert.equal(layout.heading, 'Find Your Perfect Boarding Place')
    assert.ok(layout.photo > 0)
    assert.equal(layout.spacing, width >= 768 ? 36 : 22)
  }
  const contrast = await run(() => {
    const text = getComputedStyle(document.querySelector('.hero-typewriter')).color
    const rgb = text.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255)
    const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return 1.05 / (linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722 + 0.05)
  })
  assert.ok(contrast >= 4.5, 'royal blue headline contrast against white')

  const key = async (name, code, text) => {
    const params = { key: name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }
    await send('Input.dispatchKeyEvent', { ...params, type: 'keyDown', ...(text ? { text } : {}) })
    await send('Input.dispatchKeyEvent', { ...params, type: 'keyUp' })
  }
  const bounds = () => run(() => ['h1', '.premium-hero-photo', '.premium-hero-description', '.premium-hero-actions', '#search']
    .map(selector => document.querySelector(selector).getBoundingClientRect().toJSON()))
  await until(() => run(() => !!document.querySelector('.hero-typewriter [data-caret]')), 'typewriter caret')
  await run(() => document.querySelector('.hero-typewriter-toggle').focus())
  await key('Tab', 9)
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', modifiers: 8, windowsVirtualKeyCode: 9 })
  assert.equal(await run(() => getComputedStyle(document.activeElement).outlineStyle), 'solid')
  const before = await bounds()
  await key('Enter', 13, '\r')
  await until(() => run(() => document.querySelector('.hero-typewriter-toggle').ariaLabel === 'Resume headline animation'), 'keyboard pause')
  assert.ok(await run(() => !document.querySelector('.hero-typewriter [data-caret], .hero-typewriter [data-pending]')))
  await delay(200)
  assert.deepEqual(await bounds(), before)
  await key(' ', 32, ' ')
  await until(() => run(() => document.querySelector('.hero-typewriter-toggle').ariaLabel === 'Pause headline animation'), 'keyboard resume')

  await run(() => {
    const button = document.getElementById('menu-toggle')
    button.focus()
    button.click()
  })
  assert.equal(await run(() => document.getElementById('menu-toggle').getAttribute('aria-expanded')), 'true')
  await key('Escape', 27)
  await until(() => run(() => document.getElementById('menu-toggle').getAttribute('aria-expanded') === 'false'), 'Escape closes navigation')
  await viewport(1440, 900, false)
  await run(() => {
    window.previousHeader = document.querySelector('header')
    window.entryCount = 0
    const route = document.querySelector('.route-content')
    const animate = route.animate.bind(route)
    route.animate = (...args) => { window.entryCount++; return animate(...args) }
  })
  await fill({ '#search-location': 'Malabe' })
  await click('Search', '#search button')
  await until(() => run(() => new URLSearchParams(location.search).get('location') === 'Malabe'
    && location.hash === '#boardings'), 'home form navigation')
  assert.equal(await run(() => window.entryCount), 0)
  await click('Log in', '#main-navigation a')
  await see('Welcome back')
  await until(() => run(() => document.title === 'Sign in | BODIMA'), 'login page title')
  assert.equal(await run(() => window.entryCount), 1)
  assert.ok(await run(() => window.previousHeader === document.querySelector('header')))
  assert.equal(await run(() => document.querySelector('#main-navigation a[aria-current="page"]').pathname), '/login')
  await run(() => history.back())
  await see('Featured boardings')
  await run(() => history.forward())
  await see('Welcome back')
  assert.equal(await run(() => document.querySelector('#main-navigation a[aria-current="page"]').pathname), '/login')
  assert.deepEqual(await run(() => window.bodimaAudit.errors), [])

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await goto('/')
  await see('Featured boardings')
  assert.equal(await run(() => getComputedStyle(document.querySelector('.hero-typewriter-toggle')).display), 'none')
  assert.ok(await run(() => !document.querySelector('.hero-typewriter [data-caret]')))
  await send('Emulation.setEmulatedMedia', { features: [] })
  await send('Network.setCacheDisabled', { cacheDisabled: false })
  console.log('PASS Phase 11 browser: six viewport widths, hero image and search spacing, keyboard focus and pause/resume, stable hero bounds, mobile menu and Escape, route-only transitions, active links, browser history, reduced motion, and homepage runtime errors')
}
