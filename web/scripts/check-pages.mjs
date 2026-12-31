// Opens every page in a real Chrome and uses it as an owner would: with 3D graphics, without them, and while they are lost.
// Needs Chrome and `npm ci`, nothing else. All riders are made up. Run: npm run check-pages
// Some of it: ONLY='without 3D graphics, phone' or ONLY='shared link' npm run check-pages
// The live site after a deploy, only its public pages and nothing is changed: npm run check-live
// Another address: CHECK_URL=http://localhost:3005 npm run check-pages   Another Chrome: CHROME=/path/to/chrome
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PORT = 3017
const LIVE = process.argv.includes('--live')
const BASE = LIVE ? 'https://teamtracker-eosin.vercel.app' : process.env.CHECK_URL ?? `http://localhost:${PORT}`
if (!LIVE && !/^http:\/\/(localhost|127\.0\.0\.1):/.test(BASE)) throw new Error('Only for a website on this computer: it changes data')
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((p) => p && existsSync(p))
if (!CHROME) throw new Error('Chrome not found. Set CHROME to its path.')
const SHOTS = process.env.SHOTS // a folder for pictures of what failed, and of the last page of each part
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const SIZES = { computer: [1366, 768], phone: [390, 844] }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const failures = []
let checks = 0

/** Starts a Chrome of its own, so nobody's tabs or sign-ins are touched. */
async function chrome(graphics) {
  const dir = mkdtempSync(join(tmpdir(), 'pages-'))
  const flags = graphics ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-3d-apis']
  const app = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', ...(process.env.CI ? ['--no-sandbox'] : []), ...flags, 'about:blank'], { stdio: 'ignore' })
  const file = join(dir, 'DevToolsActivePort')
  for (let i = 0; i < 600 && !existsSync(file); i++) await wait(100) // a busy computer can need half a minute
  if (!existsSync(file)) {
    app.kill()
    throw new Error('Chrome did not start within a minute. This says nothing about the website.')
  }
  await wait(200)
  const [port, path] = readFileSync(file, 'utf8').split('\n')
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
  await new Promise((yes, no) => { ws.onopen = yes; ws.onerror = no })
  let id = 0
  const open = new Map()
  const heard = new Map()
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) {
      const { yes, no } = open.get(m.id)
      open.delete(m.id)
      if (m.error) no(new Error(m.error.message))
      else yes(m.result)
    } else heard.get(m.sessionId)?.(m)
  }
  const send = (method, params = {}, sessionId) => new Promise((yes, no) => {
    open.set(++id, { yes, no })
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })
  return {
    send, heard,
    async close() {
      const gone = new Promise((r) => app.once('exit', r))
      await send('Browser.close').catch(() => {})
      await Promise.race([gone, wait(3000)])
      app.kill()
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* Windows can hold a file a little longer */ }
    },
  }
}

/** One tab. `context` keeps its sign-in apart from the others. */
async function tab(browser, name, size) {
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)
  const errors = []
  let phase = ''
  browser.heard.set(sessionId, (m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text)
  })
  const [width, height] = SIZES[size]
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map((m) => send(m)))
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: size === 'phone' })
  if (LIVE) await send('Network.setBlockedURLs', { urls: ['*/_vercel/insights/*'] }) // not a visitor
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (size === 'phone') await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const run = async (code) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const t = {
    send, run, errors,
    /** Waits until the code gives something true, and says so when it never does. */
    async until(what, code, ms = 30_000) {
      phase = what
      checks++
      const end = Date.now() + ms
      for (;;) {
        const value = await run(`const found = ${code}; return found instanceof Node || found`).catch(() => null) // the page may be changing
        if (value) return value
        if (Date.now() > end) throw new Error(`never: ${what}`)
        await wait(150)
      }
    },
    /** Goes to an address, waiting for the page to come alive. */
    async go(path) {
      await send('Page.navigate', { url: BASE + path })
      await t.until(`${path} opens`, `location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete' && document.body.innerText.length > 40`)
      await wait(400)
    },
    async press(words) {
      await t.until(`a button "${words}"`, `[...document.querySelectorAll('button, label, a')].some((b) => ${words}.test(b.innerText))`)
      await run(`[...document.querySelectorAll('button, label, a')].find((b) => ${words}.test(b.innerText)).click()`)
      await wait(250)
      await t.fine(`after "${words}"`)
    },
    /** What must hold on every page at every moment. */
    async fine(when) {
      phase = when
      checks++
      const { dead, wide } = await run(`return { dead: /couldn.t load/.test(document.body.innerText), wide: document.documentElement.scrollWidth - innerWidth }`)
      if (dead) throw new Error(`the page is gone, ${when}`)
      if (wide > 1) throw new Error(`the page is ${wide} px too wide, ${when}`)
      if (errors.length) throw new Error(`${errors[0]}, ${when}`)
    },
    async shot(file) {
      if (!SHOTS) return
      const { data } = await send('Page.captureScreenshot')
      writeFileSync(join(SHOTS, `${file.replace(/\W+/g, '-')}.png`), Buffer.from(data, 'base64'))
    },
  }
  return { t, done: () => browser.send('Target.disposeBrowserContext', { browserContextId }), phase: () => phase, name }
}

// The simple map is one canvas, so its picture can be read: streets have many colours, an empty map has one
const COLOURS = `(() => { const c = document.querySelector('.flat-map canvas'); if (!c) return 0
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set()
  for (let i = 0; i < d.length; i += 404) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2])
  return seen.size })()`
/** The largest share of the picture in the grey of the country borders. */
const BORDER = `(() => { const c = document.querySelector('.flat-map canvas')
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0
  for (let i = 0; i < d.length; i += 4) if (d[i] === 179 && d[i + 1] === 179 && d[i + 2] === 179) n++
  return n / (d.length / 4) })()`

async function mapShows(t, simple) {
  if (simple) {
    await t.until('the simple map', `document.querySelector('.flat-map') && !document.querySelector('.no-map')`)
    await t.until('streets on the simple map', `${COLOURS} > 12`)
  } else await t.until('the map', `document.querySelector('canvas.maplibregl-canvas') && !document.querySelector('.flat-map')`)
  await t.fine('with the map')
}
const signIn = async (t) => {
  await t.go('/')
  await t.press('/Sign in to the preview/')
  await t.until('the riders', `document.querySelectorAll('.float.riders li').length > 3`)
}
const markers = `document.querySelectorAll('.marker').length`
const riderNamed = (name) => `[...document.querySelectorAll('.float.riders li button')].find((b) => b.innerText.includes(${JSON.stringify(name)}))`

const PARTS = {
  async 'public pages'(t, simple) {
    for (const path of ['/', '/about', '/privacy', '/get-app']) {
      await t.go(path)
      await t.fine(path)
    }
    await t.go('/share/not-a-real-link')
    await t.until('a wrong link says so', `/link has ended|Cannot reach/.test(document.body.innerText)`)
    await t.fine('with a wrong link')
    await t.go('/demo')
    await mapShows(t, simple)
    await t.until('riders on the demo', `${markers} > 0`)
    await t.press('/^Yesterday$/')
    await t.press('/^All$/')
    await t.press('/km[\\s\\S]*rides?$/')
    await t.press('/▶ Replay/')
    await t.until('the replay', `document.querySelector('.player')`)
    await t.press('/^Follow$/')
    await wait(1500)
    await t.fine('during the replay of the demo')
    await t.press('/^Close$/')
  },
  async 'map of the owner'(t, simple) {
    await signIn(t)
    await mapShows(t, simple)
    await t.until('riders on the map', `${markers} > 1`)
    const names = await t.run(`return [...document.querySelectorAll('.float.riders li b, .float.riders li strong')].map((b) => b.innerText).filter(Boolean)`)
    if (names.length < 4) throw new Error(`only ${names.length} riders in the list`)
    for (const name of names) {
      await t.run(`${riderNamed(name)}.click()`)
      await t.until(`the day of ${name}`, `document.querySelector('.float.journey')?.innerText.includes(${JSON.stringify(name)})`)
      await wait(300)
      await t.fine(`with ${name}`)
    }
    await t.run(`${riderNamed('Chinar')}.click()`)
    await t.press('/^Speed$/')
    await t.press('/^Route$/')
    await t.press('/^Arrows$/')
    await t.press('/^Start and end$/')
    await t.press('/Replay/')
    await t.until('the replay', `document.querySelector('.player')`)
    await t.press('/^Follow$/')
    await wait(1500)
    await t.until('the rider moves in the replay', `Number(document.querySelector('.player input').value) > 0`)
    await t.press('/^Pause$/')
    await t.press('/^Close$/')
  },
  async 'moving the map'(t, simple) {
    await signIn(t)
    await mapShows(t, simple)
    await t.until('riders on the map', `${markers} > 1`)
    const place = `[...document.querySelectorAll('.marker')].map((m) => { const b = m.getBoundingClientRect(); return [b.left, b.top] })`
    const box = await t.run(`const b = document.querySelector('.map').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]`)
    const [x, y] = [box[0] + box[2] / 2, box[1] + box[3] * 0.6]
    const moved = async (what, act) => {
      const before = JSON.stringify(await t.run(`return ${place}`))
      await act()
      await t.until(what, `JSON.stringify(${place}) !== ${JSON.stringify(before)}`, 5000)
      await wait(700)
      await t.fine(what)
    }
    const touch = await t.run('return innerWidth < 500')
    if (touch) {
      const fingers = (type, points) => t.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) })
      await moved('one finger moves the map', async () => {
        await fingers('touchStart', [[x, y]])
        for (let i = 1; i <= 6; i++) await fingers('touchMove', [[x + i * 8, y - i * 6]])
        await fingers('touchEnd', [])
      })
      await moved('two fingers zoom the map', async () => {
        await fingers('touchStart', [[x - 20, y], [x + 20, y]])
        for (let i = 1; i <= 8; i++) await fingers('touchMove', [[x - 20 - i * 8, y], [x + 20 + i * 8, y]])
        await fingers('touchEnd', [])
      })
    } else {
      const mouse = (type, px, py, more) => t.send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'left', buttons: 1, clickCount: 1, ...more })
      await moved('the mouse moves the map', async () => {
        await mouse('mousePressed', x, y)
        for (let i = 1; i <= 6; i++) await mouse('mouseMoved', x + i * 10, y - i * 8)
        await mouse('mouseReleased', x + 60, y - 48)
      })
      await moved('the wheel zooms the map', () => mouse('mouseWheel', x, y, { button: 'none', buttons: 0, deltaX: 0, deltaY: -240 }))
    }
    await moved('the plus button', () => t.run(`document.querySelector('.maplibregl-ctrl-zoom-in').click()`))
    for (let i = 0; i < 9; i++) { // out to where whole countries show
      await t.run(`document.querySelector('.maplibregl-ctrl-zoom-out').click()`)
      await wait(simple ? 500 : 200)
      if (simple) {
        const grey = await t.run(`return ${BORDER}`)
        checks++
        if (grey > 0.08) throw new Error(`country borders cover ${Math.round(grey * 100)}% of the map after ${i + 1} steps out`)
      }
    }
    await t.fine('far out')
  },
  async 'other pages of the owner'(t) {
    await signIn(t)
    for (const [words, path] of [['/^Summary$/', '/summary'], ['/^Riders$/', '/riders'], ['/^Map$/', '/']]) {
      await t.press(words)
      await t.until(path, `location.pathname === '${path}'`)
      await wait(700)
      await t.fine(path)
    }
    for (const path of ['/summary', '/riders']) {
      await t.go(path)
      await wait(700)
      await t.fine(`${path} opened directly`)
    }
  },
  async 'shared link'(t, simple) {
    await signIn(t)
    await t.run(`${riderNamed('Chinar')}.click()`)
    await t.press('/Share live location|New link/')
    const link = await t.until('a link', `document.querySelector('input[aria-label="Shared link"]')?.value`)
    await t.go(new URL(link).pathname)
    await mapShows(t, simple)
    await t.until('the rider on the shared map', `${markers} === 1`)
  },
  async 'no map service'(t) {
    await t.send('Network.setBlockedURLs', { urls: ['*openfreemap.org*'] })
    await signIn(t)
    await wait(3000)
    await t.fine('without the map service')
    await t.until('the hours still show', `/Worked/.test(document.querySelector('.float.journey')?.innerText)`)
  },
  async 'no internet for a while'(t) {
    await signIn(t)
    const offline = (on) => t.send('Network.emulateNetworkConditions', { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    await offline(true)
    await wait(7000)
    await t.fine('without internet')
    await t.until('the riders stay', `document.querySelectorAll('.float.riders li').length > 3`)
    await offline(false)
    await wait(6000)
    await t.fine('with internet again')
  },
}
/** Only where there are graphics to lose. */
const LOST = {
  async 'graphics lost, then back'(t) {
    await signIn(t)
    await mapShows(t, false)
    await t.until('riders on the map', `${markers} > 1`)
    await t.run(`${riderNamed('Chinar')}.click()`)
    await t.press('/Replay/')
    await t.run(`window.lost = document.querySelector('canvas.maplibregl-canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); lost.loseContext()`)
    await wait(400)
    await t.fine('just after the loss')
    await t.run('lost.restoreContext()')
    await t.until('riders on the map again', `${markers} > 1`)
    await t.fine('after the return')
  },
  async 'graphics lost for good'(t) {
    await signIn(t)
    await mapShows(t, false)
    await t.until('riders on the map', `${markers} > 1`)
    await t.run(`document.querySelector('canvas.maplibregl-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`)
    await wait(300)
    await t.press('/^Arrows$/')
    await mapShows(t, true)
    await t.until('riders on the simple map', `${markers} > 1`)
  },
}

async function check(browser, size, graphics) {
  const parts = { ...PARTS, ...(graphics ? LOST : {}) }
  for (const [part, steps] of Object.entries(parts)) {
    const name = `${graphics ? 'with' : 'without'} 3D graphics, ${size}: ${part}`
    if ((process.env.ONLY && !name.includes(process.env.ONLY)) || (LIVE && part !== 'public pages')) continue
    const { t, done } = await tab(browser, name, size)
    const start = Date.now()
    try {
      await steps(t, !graphics)
      await t.fine('at the end')
      console.log(`✔ ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)`)
    } catch (e) {
      const more = t.errors.find((x) => !e.message.includes(x))
      failures.push(name)
      console.log(`✖ ${name}\n    ${e.message}${more ? `\n    ${more}` : ''}`)
    }
    await t.shot(name).catch(() => {})
    await done()
  }
}

let server
if (!LIVE && !process.env.CHECK_URL) {
  const env = { ...process.env }
  delete env.DATABASE_URL // never the real riders
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', String(PORT), '-H', '127.0.0.1'], { env, stdio: 'ignore' })
}
const browsers = []
try {
  for (let i = 0; ; i++) {
    if (await fetch(BASE).then((r) => r.ok, () => false)) break
    if (i > 240) throw new Error('The website did not start')
    await wait(500)
  }
  // Every page is built on the first visit, so that waiting for it is not part of the checks
  for (const p of ['/', '/demo', '/about', '/privacy', '/get-app', '/summary', '/riders', '/share/x', '/api/team', '/api/demo/rides']) await fetch(BASE + p).catch(() => {})
  const only = process.env.ONLY ?? ''
  const needed = [true, false].filter((graphics) => !only.includes('3D graphics') || only.startsWith(graphics ? 'with 3D' : 'without 3D'))
  for (const graphics of needed) browsers.push(await chrome(graphics)) // one after the other, as each is slow to start
  await Promise.all(browsers.flatMap((b, i) => Object.keys(SIZES).map((size) => check(b, size, needed[i]))))
} finally {
  await Promise.all(browsers.map((b) => b.close()))
  server?.kill()
}
if (!checks) console.log('Nothing was checked. Does ONLY match a part?')
console.log(`\n${checks} checks, ${failures.length} parts failed`)
process.exit(failures.length || !checks ? 1 : 0)
