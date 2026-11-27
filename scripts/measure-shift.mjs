// Measures layout shift and long frames of the Scout web UI during page and view transitions.
//
// How to run (the fixture server must be up, on its own ports, and never next to another Playwright run):
//   SCOUT_PORT=4805 WEB_PORT=4806 FIXTURE_HOME=/tmp/scout-store npm run dev:fixtures      # a store built with `FIXTURE_OUT=... npx tsx scripts/make-fixture.ts`
//   node scripts/measure-shift.mjs [--base http://127.0.0.1:4806] [--viewport 1440x900] [--dark] [--only text] [--json out.json]
//
// For every transition it samples the bounding box of the persistent landmarks (session bar and its tabs, rail, edge handle, page toolbar,
// content start, bottom bar, app sidebar) before the action, on every animation frame during it and after it settles. A landmark "shifts"
// by the largest of: its before/after difference, and how far a frame strayed from both ends (a jump that comes back). A landmark that is
// there before and after but missing in a frame is counted as a flash. Also reported: layout-shift entries (PerformanceObserver) and
// frames longer than 50 ms. `--first-load` rows load the page cold and measure against its final layout.
/* global document, window, HTMLElement -- the callbacks passed to page.evaluate run in the browser */
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : (args[i + 1] ?? fallback)
}
const BASE = flag('base', 'http://127.0.0.1:4806')
const [VW, VH] = flag('viewport', '1440x900').split('x').map(Number)
const DARK = args.includes('--dark')
const ONLY = flag('only', '')
const JSON_OUT = flag('json', '')
const SLOW = Number(flag('slow', '0'))
// `--font-delay ms`: font files arrive that late, so the swap lands after the first paint (the fallback has to hold the layout).
const FONT_DELAY = Number(flag('font-delay', '0'))

/** In-page landmark finders. Each returns an element (or null); the rect is read every frame. */
const LANDMARKS = {
  bar: `document.querySelector('[data-slot=session-bar]')`,
  titleTabs: `document.querySelector('[data-slot=title-tabs]')`,
  tab1: `document.querySelector('nav[aria-label=Sections] > a:nth-child(1)')`,
  tab2: `document.querySelector('nav[aria-label=Sections] > a:nth-child(2)')`,
  tab3: `document.querySelector('nav[aria-label=Sections] > a:nth-child(3)')`,
  progress: `document.querySelector('[data-slot=bar-progress]')`,
  send: `document.querySelector('[data-slot=send-split]')`,
  appSidebar: `document.querySelector('nav[aria-label=App]')`,
  rail: `document.querySelector('#session-rail')`,
  edge: `document.querySelector('[data-slot=edge-handle]')`,
  railBadge: `document.querySelector('#session-rail [data-slot=badge], #session-rail [data-slot=rail-skeleton] > div > span:last-child')`,
  railTitle: `(() => { const b = document.querySelector('#session-rail [data-slot=badge], #session-rail [data-slot=rail-skeleton] > div > span:last-child'); return b ? b.previousElementSibling : null })()`,
  railRow: `(() => { const b = document.querySelector('#session-rail [data-slot=badge], #session-rail [data-slot=rail-skeleton] > div > span:last-child'); if (!b) return null; const bottom = b.getBoundingClientRect().bottom; const rows = [...document.querySelectorAll('#session-rail :is([role=treeitem],li,[role=row],[role=option],a[href])')].filter((e) => e.getBoundingClientRect().top > bottom + 2 && e.getBoundingClientRect().height > 0); return rows.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] ?? null })()`,
  toolbar: `document.querySelector('main [role=toolbar]')`,
  toolbarFirst: `document.querySelector('main [role=toolbar] > :first-child')`,
  content: `(() => { const t = document.querySelector('main [role=toolbar]'); return t ? t.nextElementSibling : document.querySelector('main > :first-child') })()`,
  main: `document.querySelector('main')`,
  listTitle: `document.querySelector('[data-page] main h1')`,
  listTitleBox: `document.querySelector('[data-page] main h1')`,
  workPillFirst: `document.querySelector('[aria-label="Work filter"] > button:first-of-type')`,
  barTitle: `document.querySelector('[data-slot=title-tabs] h1, [data-slot=title-tabs] [data-slot=title]')`,
  search: `document.querySelector('main label')`,
  listFirst: `document.querySelector('main ul[aria-label=Work] > li, main section h2')`,
  bottomBar: `document.querySelector('[data-slot=changes-bottom-bar]')`,
  dock: `document.querySelector('aside[aria-label=Agent]')`,
  // What sits beside a count that arrives late: the last Work pill, the Work refresh button and search, the Changes filter group's end.
  workPillLast: `document.querySelector('[aria-label="Work filter"] > button:last-of-type')`,
  workRefresh: `document.querySelector('main button[aria-label^=Refresh]')`,
  filtersLast: `document.querySelector('[aria-label="Show files"] > button:last-of-type')`,
  fileTypes: `document.querySelector('main button[aria-label^="File types"]')`,
}

const PROBE = `
(() => {
  const L = {${Object.entries(LANDMARKS)
    .map(([k, v]) => `${JSON.stringify(k)}: () => ${v}`)
    .join(',')}}
  const snap = () => {
    const out = {}
    for (const [k, f] of Object.entries(L)) {
      let el = null
      try { el = f() } catch { el = null }
      if (!el) { out[k] = null; continue }
      const r = el.getBoundingClientRect()
      out[k] = r.width === 0 && r.height === 0 ? null : [r.x, r.y, r.width, r.height]
    }
    return out
  }
  // The rail's list rows: how many there are, whether the skeleton shows, and how many rows are elements never seen before (a remount).
  const ROWS = '#session-rail :is([role=treeitem],[role=row],[role=option],li,a[href],button)'
  const railState = () => {
    const rows = [...document.querySelectorAll(ROWS)].filter((e) => e.getBoundingClientRect().height > 0)
    let fresh = 0
    for (const e of rows) { if (!e.__seen) { fresh++; e.__seen = true } }
    // The faintest a row is drawn (its own opacity times its ancestors' inside the rail): a row fading in counts as not there yet.
    let faint = 1
    for (const e of rows) {
      let o = 1
      for (let n = e; n && n.id !== 'session-rail'; n = n.parentElement) o *= Number(getComputedStyle(n).opacity)
      faint = Math.min(faint, o)
    }
    return [rows.length, document.querySelector('#session-rail [data-slot=rail-skeleton]') ? 1 : 0, fresh, Math.round(faint * 100) / 100]
  }
  window.__railPrime = railState
  const state = { frames: [], long: 0, shifts: [], running: false, last: 0, t0: 0 }
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) state.shifts.push({ v: e.value, t: e.startTime, ri: e.hadRecentInput }) }).observe({ type: 'layout-shift', buffered: true })
  } catch {}
  const tick = (now) => {
    if (!state.running) return
    if (state.last && now - state.last > 50) state.long++
    state.last = now
    const f = snap(); f.t = now; f.rail = railState(); state.frames.push(f)
    requestAnimationFrame(tick)
  }
  window.__probe = {
    snap,
    start() { state.frames = []; state.long = 0; state.shifts = []; state.running = true; state.last = 0; state.t0 = performance.now(); requestAnimationFrame(tick) },
    stop() { state.running = false; return { frames: state.frames, long: state.long, shifts: state.shifts.filter((s) => s.t >= state.t0 - 1) } },
    allShifts() { return state.shifts },
  }
})()
`

/** Which of x, y, width, height count for a landmark whose size legitimately differs from page to page. */
const MASK = { toolbarFirst: [0, 1], railTitle: [0, 1], railBadge: [1], railRow: [0], content: [0, 1, 2], main: [0, 1, 2], appSidebar: [1, 3], listFirst: [0, 1], search: [0, 1], listTitle: [0, 1] }
let currentName = ''
const dist = (a, b) => Math.max(...a.map((v, i) => ((MASK[currentName] ?? [0, 1, 2, 3]).includes(i) ? Math.abs(v - b[i]) : 0)))

/** shift of one landmark: its before/after difference, or the largest stray of a frame from both ends. */
function measure(before, after, frames, { ignore }) {
  const rows = []
  for (const name of Object.keys(LANDMARKS)) {
    if (ignore?.test(name)) continue
    currentName = name
    const b = before?.[name] ?? null
    const a = after[name]
    let shift = 0
    let kind = ''
    let flashes = 0
    if (b && a) {
      shift = dist(b, a)
      kind = 'moved'
    }
    const refs = [b, a].filter(Boolean)
    if (refs.length === 2) {
      for (const f of frames) {
        const r = f[name]
        if (!r) {
          flashes++
          continue
        }
        const stray = Math.min(...refs.map((x) => dist(x, r)))
        if (stray > shift) {
          shift = stray
          kind = 'jump'
        }
      }
    } else if (refs.length === 1 && !before) {
      // first load: strays from the final layout once the landmark has appeared
      let seen = false
      for (const f of frames) {
        const r = f[name]
        if (!r) {
          if (seen) flashes++
          continue
        }
        seen = true
        const stray = dist(a, r)
        if (stray > shift) {
          shift = stray
          kind = 'late'
        }
      }
    }
    rows.push({ name, shift, kind, flashes })
  }
  return rows
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const sessions = await (await fetch(`${BASE}/api/sessions`)).json()
  const pick = (re) => sessions.find((s) => re.test(s.id))?.id
  const DEV = pick(/rich-spec/)
  const RUN = pick(/demo-15267/)
  const PR = pick(/polish-pr-review/)
  if (!DEV || !RUN || !PR) throw new Error('fixture sessions missing')

  const browser = await chromium.launch()
  let ctx = null
  let page = null
  /** A clean browser context per measurement, so remembered state (folded sidebar, hidden rail) never leaks from one to the next. */
  const fresh = async () => {
    if (ctx) await ctx.close()
    ctx = await browser.newContext({ viewport: { width: VW, height: VH }, colorScheme: DARK ? 'dark' : 'light' })
    await ctx.addInitScript(PROBE)
    await ctx.addInitScript(`try { localStorage.setItem('scout:theme', '${DARK ? 'dark' : 'light'}') } catch {}`)
    page = await ctx.newPage()
    if (FONT_DELAY > 0) await page.route('**/*.woff2', async (route) => { await sleep(FONT_DELAY); await route.continue() })
  }
  const results = []

  const open = async (url, ready) => {
    await page.goto(`${BASE}${url}`)
    await page.locator(ready).first().waitFor({ state: 'visible', timeout: 30000 })
    await sleep(900)
  }
  const tab = (name) => page.locator('nav[aria-label=Sections]').getByRole('link', { name: new RegExp(`^${name}`) }).click()
  const seg = (group, button) => page.getByRole('group', { name: group }).getByRole('button', { name: button }).click()

  /** Runs `action` between two snapshots, sampling each frame. */
  async function run(name, setup, action, opts = {}) {
    if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return
    try {
      await fresh()
      await setup()
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      const before = await page.evaluate(() => window.__probe.snap())
      await page.evaluate(() => window.__probe.start())
      await action()
      await sleep(opts.settle ?? 900)
      const after = await page.evaluate(() => window.__probe.snap())
      const { frames, long, shifts } = await page.evaluate(() => window.__probe.stop())
      const rows = measure(before, after, frames, opts)
      record(name, rows, long, shifts)
    } catch (err) {
      console.log(`!! ${name}: ${String(err).split('\n')[0]}`)
      results.push({ name, error: String(err).split('\n')[0] })
    }
  }

  /** Cold load: probe from the first script, compare to the final layout. */
  async function load(name, url, ready, opts = {}) {
    if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return
    try {
      await fresh()
      await page.goto(`${BASE}${url}`, { waitUntil: 'commit' })
      await page.evaluate(() => window.__probe.start())
      await page.locator(ready).first().waitFor({ state: 'visible', timeout: 30000 })
      await sleep(1500)
      const after = await page.evaluate(() => window.__probe.snap())
      const { frames, long, shifts } = await page.evaluate(() => window.__probe.stop())
      // How long the page's chrome takes to arrive: the gap between the first and the last landmark showing up (a bar or rail popping in late).
      const chrome = ['bar', 'send', 'rail', 'toolbar', 'bottomBar', 'appSidebar', 'listTitle', 'listFirst'].filter((k) => after[k])
      const seen = chrome.map((k) => frames.find((f) => f[k])?.t ?? null).filter((t) => t !== null)
      const t0 = Math.min(...seen)
      const spread = seen.length ? Math.round(Math.max(...seen) - t0) : 0
      opts = { ...opts, order: chrome.map((k) => [k, frames.find((f) => f[k])?.t]).filter(([, t]) => t !== undefined).sort((a, b) => a[1] - b[1]).map(([k, t]) => `${k}@${Math.round(t - t0)}`).join(' ') }
      record(name, measure(null, after, frames, { ignore: /^(main|content)$/, ...opts }), long, shifts, spread, opts.order)
    } catch (err) {
      console.log(`!! ${name}: ${String(err).split('\n')[0]}`)
      results.push({ name, error: String(err).split('\n')[0] })
    }
  }

  /** Rail rows through a transition the destination of which was already loaded once: frames with no rows or the skeleton, and rows that were rebuilt. */
  async function rail(name, setup, action) {
    if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return
    try {
      await fresh()
      await setup()
      await page.evaluate(() => window.__railPrime())
      // `--slow ms`: every API answer after the setup takes that long, so a rail that waits for fresh data shows it.
      if (SLOW > 0) await page.route('**/api/**', async (route) => { await sleep(SLOW); await route.continue() })
      await page.evaluate(() => window.__probe.start())
      await action()
      await sleep(900)
      const { frames } = await page.evaluate(() => window.__probe.stop())
      const settled = frames.at(-1)?.rail[0] ?? 0
      const floor = Math.min(settled, frames[0]?.rail[0] ?? 0)
      // A dip: a frame with fewer rows than both the first and the last frame show (rows gone for a moment).
      const faintFloor = Math.min(frames[0]?.rail[3] ?? 1, frames.at(-1)?.rail[3] ?? 1) - 0.05
      const empty = frames.filter((f) => f.rail[0] < floor || f.rail[3] < faintFloor).length
      const skeleton = frames.filter((f) => f.rail[1] === 1).length
      const remounted = frames.reduce((n, f) => n + f.rail[2], 0)
      const last = frames.at(-1)?.rail[0] ?? 0
      if (args.includes('--trace')) console.log(name, frames.map((f) => `${f.rail[0]}${f.rail[1] ? 's' : ''}`).join(' '))
      railResults.push({ name, frames: frames.length, empty, skeleton, remounted, rowsAfter: last })
    } catch (err) {
      railResults.push({ name, error: String(err).split('\n')[0] })
    }
  }
  const railResults = []

  function record(name, rows, long, shifts, spread = 0, order = '') {
    const worst = rows.reduce((m, r) => (r.shift > m.shift ? r : m), { shift: 0, name: '-', kind: '' })
    const flashes = rows.filter((r) => r.flashes > 0).map((r) => `${r.name}x${r.flashes}`)
    const ls = shifts.reduce((s, e) => s + e.v, 0)
    results.push({
      name,
      max: Math.round(worst.shift * 10) / 10,
      worst: worst.shift >= 1 ? `${worst.name} (${worst.kind})` : '',
      over1: rows.filter((r) => r.shift >= 1).map((r) => `${r.name}:${Math.round(r.shift)}`),
      flashes,
      ls: shifts.length,
      lsFree: shifts.filter((e) => !e.ri).length,
      lsValue: Math.round(ls * 1000) / 1000,
      long,
      spread,
      order,
    })
  }

  const D = `/s/${DEV}`
  const RUNPATH = `/t/${RUN}/review`
  const PRP = `/s/${PR}`
  const TB = 'main [role=toolbar]'
  const specUrl = `${D}/spec`
  const filesUrl = (mode) => `${D}/files?mode=${mode}`
  const evUrl = (mode) => `${D}/evidence?mode=${mode}`

  // --- Development session: tab to tab (all six directions)
  const tabs = [
    ['Spec', specUrl, TB],
    ['Changes', filesUrl('grid'), TB],
    ['Evidence', evUrl('full'), TB],
  ]
  for (const [from, fromUrl, fromReady] of tabs)
    for (const [to] of tabs) {
      if (from === to) continue
      await run(`dev tab ${from} -> ${to}`, () => open(fromUrl, fromReady), () => tab(to))
    }

  // --- inside Changes
  await run('changes Grid -> Diagram', () => open(filesUrl('grid'), TB), () => seg('Changes view', 'Diagram'))
  await run('changes Diagram -> Grid', () => open(filesUrl('diagram'), TB), () => seg('Changes view', 'Grid'))
  await run('changes Grid -> File', () => open(filesUrl('grid'), TB), () => seg('Changes view', 'File'))
  await run('changes File -> Grid', () => open(filesUrl('swipe'), TB), () => seg('Changes view', 'Grid'))
  await run('changes File -> Diagram', () => open(filesUrl('swipe'), TB), () => seg('Changes view', 'Diagram'))
  await run('changes Diagram -> File', () => open(filesUrl('diagram'), TB), () => seg('Changes view', 'File'))
  await run('changes File next file (ArrowRight)', () => open(filesUrl('swipe'), TB), () => page.keyboard.press('ArrowRight'))
  await run('changes File previous file (ArrowLeft)', async () => { await open(filesUrl('swipe'), TB); await page.keyboard.press('ArrowRight'); await sleep(900) }, () => page.keyboard.press('ArrowLeft'))
  await run('changes timeline scope Full -> commit', () => open(filesUrl('grid'), TB), async () => { await page.locator('[data-slot=changes-bottom-bar] ul button').nth(1).click() })
  await run('changes status filter Approved', () => open(filesUrl('grid'), TB), () => page.getByRole('button', { name: /^Approved/ }).first().click())

  // --- inside Evidence
  await run('evidence Grid -> Full', () => open(evUrl('grid'), TB), () => seg('Evidence view', 'Full'))
  await run('evidence Full -> Grid', () => open(evUrl('full'), TB), () => seg('Evidence view', 'Grid'))
  await run('evidence next capture (ArrowRight)', () => open(evUrl('full'), TB), () => page.keyboard.press('ArrowRight'))
  await run('evidence previous capture (ArrowLeft)', async () => { await open(evUrl('full'), TB); await page.keyboard.press('ArrowRight'); await sleep(900) }, () => page.keyboard.press('ArrowLeft'))

  // --- inside Spec
  await run('spec Grid -> Full', () => open(`${specUrl}?mode=grid`, TB), () => seg('Spec view', 'Full'))
  await run('spec Full -> Grid', () => open(specUrl, TB), () => seg('Spec view', 'Grid'))
  await run('spec next document (ArrowRight)', () => open(specUrl, TB), () => page.keyboard.press('ArrowRight'))
  await run('spec document via rail click', () => open(specUrl, TB), () => page.locator('#session-rail [data-slot=rail-item]').nth(1).click())

  // --- Evidence: Captures vs a Test run (linked runs)
  await run('evidence captures -> test run', async () => {
    const trial = pick(/qi-15531-trial-bar-polish/)
    await open(`/s/${trial}/evidence`, TB)
  }, () => page.locator('#session-rail button:has([data-slot=run-mode])').first().click())

  // --- PR review
  const prTabs = ['Changes', 'Findings']
  for (const from of prTabs)
    for (const to of prTabs) {
      if (from === to) continue
      await run(`pr tab ${from} -> ${to}`, () => open(from === 'Changes' ? `${PRP}/files?mode=grid` : `${PRP}/evidence`, 'main'), () => tab(to))
    }
  await run('pr Summary -> Changes', () => open(`${PRP}/summary`, 'main'), () => tab('Changes'))
  await run('pr Changes -> Summary', () => open(`${PRP}/files?mode=grid`, 'main'), () => tab('Summary'))
  await run('pr Findings Swipe -> Grid', () => open(`${PRP}/evidence?mode=swipe`, 'main'), () => page.getByRole('link', { name: 'Grid', exact: true }).click())
  await run('pr Findings Grid -> Swipe', () => open(`${PRP}/evidence?mode=grid`, 'main'), () => page.getByRole('link', { name: 'Full', exact: true }).click())

  // --- Test run
  await run('run Review Grid -> Full', () => open(`${RUNPATH}?mode=grid`, TB), () => seg('Scenario view', 'Full'))
  await run('run Review Full -> Grid', () => open(`${RUNPATH}?mode=full`, TB), () => seg('Scenario view', 'Grid'))
  await run('run open Run details', () => open(`${RUNPATH}?mode=full`, TB), () => page.getByRole('button', { name: /Run details/ }).click())
  await run('run close Run details', () => open(`${RUNPATH}?mode=full&details=summary`, TB), () => page.keyboard.press('Escape'))
  await run('run open Send sheet', () => open(`${RUNPATH}?mode=full`, TB), () => page.getByRole('button', { name: /^Send/ }).first().click())
  await run('run next scenario (ArrowDown)', () => open(`${RUNPATH}?mode=full`, TB), () => page.keyboard.press('ArrowDown'))

  // --- Send sheet on a development session
  await run('dev open Send sheet', () => open(filesUrl('grid'), TB), () => page.getByRole('button', { name: /^Send/ }).first().click())
  await run('dev close Send sheet', () => open(`${filesUrl('grid')}&send=1`, TB), () => page.keyboard.press('Escape'))

  // --- Rail, dock, menus
  await run('rail hide (edge handle)', () => open(filesUrl('grid'), TB), () => page.locator('[data-slot=edge-handle]').click(), { ignore: /^(rail|railBadge|railTitle|railRow|main|content|firstText|toolbar|toolbarFirst|bottomBar|edge|filtersLast|fileTypes)$/ })
  await run('rail show (edge handle)', async () => { await open(filesUrl('grid'), TB); await page.keyboard.press('b'); await sleep(900) }, () => page.locator('[data-slot=edge-handle]').click(), { ignore: /^(rail|railBadge|railTitle|railRow|main|content|firstText|toolbar|toolbarFirst|bottomBar|edge|filtersLast|fileTypes)$/ })
  await run('rail hide (key B)', () => open(filesUrl('grid'), TB), () => page.keyboard.press('b'), { ignore: /^(rail|railBadge|railTitle|railRow|main|content|firstText|toolbar|toolbarFirst|bottomBar|edge|filtersLast|fileTypes)$/ })
  await run('dock open (key E)', () => open(filesUrl('grid'), TB), () => page.keyboard.press('e'), { ignore: /^(dock|main|content|toolbar|toolbarFirst|bottomBar|send|progress|bar|titleTabs|tab1|tab2|tab3|listTitle|search|listFirst|filtersLast|fileTypes)$/ })
  await run('dock close (key E)', async () => { await open(filesUrl('grid'), TB); await page.keyboard.press('e'); await sleep(900) }, () => page.keyboard.press('e'), { ignore: /^(dock|main|content|toolbar|toolbarFirst|bottomBar|send|progress|bar|titleTabs|tab1|tab2|tab3|listTitle|search|listFirst|filtersLast|fileTypes)$/ })
  await run('Scout menu open', () => open(filesUrl('grid'), TB), () => page.getByRole('button', { name: /Scout menu|Open Scout menu/i }).first().click())
  await run('title details popover open', () => open(filesUrl('grid'), TB), () => page.locator('[data-slot=session-title]').click())
  await run('Send caret menu open', () => open(filesUrl('grid'), TB), () => page.getByRole('button', { name: /More actions/ }).click())

  // --- Rail rows when the destination was already loaded in this visit (client-side navigation, no reload).
  const warm = (destUrl, destReady, back) => async () => { await open(destUrl, destReady); await back(); await sleep(700) }
  await rail('rail Evidence -> Changes', warm(filesUrl('grid'), TB, () => tab('Evidence')), () => tab('Changes'))
  await rail('rail Changes -> Evidence', warm(evUrl('full'), TB, () => tab('Changes')), () => tab('Evidence'))
  await rail('rail Spec -> Changes', warm(filesUrl('grid'), TB, () => tab('Spec')), () => tab('Changes'))
  await rail('rail Changes -> Spec', warm(specUrl, TB, () => tab('Changes')), () => tab('Spec'))
  await rail('rail Evidence -> Changes (diagram)', warm(filesUrl('diagram'), TB, () => tab('Evidence')), () => tab('Changes'))
  await rail('rail Spec -> Changes (diagram)', warm(filesUrl('diagram'), TB, () => tab('Spec')), () => tab('Changes'))
  await rail('rail Grid -> Diagram', warm(filesUrl('diagram'), TB, () => seg('Changes view', 'Grid')), () => seg('Changes view', 'Diagram'))
  await rail('rail Diagram -> Grid', warm(filesUrl('grid'), TB, () => seg('Changes view', 'Diagram')), () => seg('Changes view', 'Grid'))
  await rail('rail Grid -> File', warm(filesUrl('swipe'), TB, () => seg('Changes view', 'Grid')), () => seg('Changes view', 'File'))
  await rail('rail File -> Grid', warm(filesUrl('grid'), TB, () => seg('Changes view', 'File')), () => seg('Changes view', 'Grid'))
  await rail('rail Diagram -> File', warm(filesUrl('swipe'), TB, () => seg('Changes view', 'Diagram')), () => seg('Changes view', 'File'))
  await rail('rail File -> Diagram', warm(filesUrl('diagram'), TB, () => seg('Changes view', 'File')), () => seg('Changes view', 'Diagram'))

  // The same, with the destination never loaded in this visit (the first look: the rail may show its skeleton, never nothing).
  const cold = (srcUrl) => () => open(srcUrl, TB)
  await rail('rail cold Evidence -> Changes', cold(evUrl('full')), () => tab('Changes'))
  await rail('rail cold Changes -> Evidence', cold(filesUrl('grid')), () => tab('Evidence'))
  await rail('rail cold Spec -> Changes', cold(specUrl), () => tab('Changes'))
  await rail('rail cold Changes -> Spec', cold(filesUrl('grid')), () => tab('Spec'))
  await rail('rail cold Grid -> Diagram', cold(filesUrl('grid')), () => seg('Changes view', 'Diagram'))
  await rail('rail cold Diagram -> Grid', cold(filesUrl('diagram')), () => seg('Changes view', 'Grid'))
  await rail('rail cold Diagram -> File', cold(filesUrl('diagram')), () => seg('Changes view', 'File'))
  await rail('rail cold File -> Diagram', cold(filesUrl('swipe')), () => seg('Changes view', 'Diagram'))

  // --- List pages
  const LIST = 'main'
  await run('Work -> Inbox', () => open('/', 'main a, main button'), () => page.getByRole('link', { name: /Inbox/ }).first().click())
  await run('Inbox -> Work', () => open('/pr', 'main'), () => page.getByRole('link', { name: /^Work/ }).first().click())
  for (const f of ['Needs me', 'Test runs', 'Archived', 'All'])
    await run(`work filter ${f}`, () => open('/', 'main a, main button'), () => page.getByRole('group').getByRole('button', { name: new RegExp(`^${f}`) }).first().click())
  await run('work type in search', () => open('/', 'main a, main button'), async () => { await page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first().pressSequentially('trial', { delay: 40 }) })
  await run('app sidebar fold (edge handle)', () => open('/', LIST), () => page.locator('[data-slot=edge-handle]').click(), { ignore: /^(appSidebar|edge|main|content|firstText|bar|send|dock|workPillLast|workRefresh)$/ })
  await run('app sidebar unfold (edge handle)', async () => { await open('/', LIST); await page.locator('[data-slot=edge-handle]').click(); await sleep(900) }, () => page.locator('[data-slot=edge-handle]').click(), { ignore: /^(appSidebar|edge|main|content|firstText|bar|send|dock|workPillLast|workRefresh)$/ })
  await run('app sidebar View more', () => open('/', LIST), () => page.locator('nav[aria-label=App]').getByRole('button', { name: /View more/ }).first().click())

  // --- First loads (cold)
  await load('load Work', '/', 'main a, main button')
  await load('load Inbox', '/pr', 'main')
  await load('load dev Spec', specUrl, TB)
  await load('load dev Changes grid', filesUrl('grid'), TB)
  await load('load dev Changes file', filesUrl('swipe'), TB)
  await load('load dev Changes diagram', filesUrl('diagram'), TB)
  await load('load dev Evidence', evUrl('full'), TB)
  await load('load PR Changes', `${PRP}/files?mode=grid`, 'main')
  await load('load PR Findings', `${PRP}/evidence`, 'main')
  await load('load run Review', `${RUNPATH}?mode=full`, TB)

  await browser.close()

  const pad = (s, n) => String(s).padEnd(n)
  console.log(`\n${VW}x${VH} ${DARK ? 'dark' : 'light'}  ${BASE}`)
  console.log(`${pad('transition', 44)} ${pad('max px', 7)} ${pad('LS#', 4)} ${pad('free', 4)} ${pad('LSval', 6)} ${pad('long', 5)} ${pad('arrive ms', 9)} worst / others >=1px / flashes`)
  for (const r of results) {
    if (r.error) console.log(`${pad(r.name, 44)} ERROR ${r.error}`)
    else console.log(`${pad(r.name, 44)} ${pad(r.max, 7)} ${pad(r.ls, 4)} ${pad(r.lsFree, 4)} ${pad(r.lsValue, 6)} ${pad(r.long, 5)} ${pad(r.spread, 9)} ${r.worst} ${r.over1.join(' ')} ${r.order} ${r.flashes.length ? 'FLASH ' + r.flashes.join(' ') : ''}`)
  }
  if (railResults.length) {
    console.log('\nrail rows (destination already loaded once): frames with fewer rows than the first and the last frame / with the skeleton / rows rebuilt over the transition')
    for (const r of railResults) console.log(r.error ? `${pad(r.name, 30)} ERROR ${r.error}` : `${pad(r.name, 30)} frames ${pad(r.frames, 4)} empty ${pad(r.empty, 3)} skeleton ${pad(r.skeleton, 3)} remounted ${pad(r.remounted, 3)} rows after ${r.rowsAfter}`)
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 1))
}

await main()
