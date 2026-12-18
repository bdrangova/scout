import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { TestRunIndexSchema, type TestRunIndex } from '@scout/shared'
import { gitText } from '@scout/shared/git/run'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { initTestRunSession } from './init-test-run.ts'
import { importWalkthrough } from './walkthrough-import.ts'

const GIT_ENV = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@e.x', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@e.x' }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const NOW = new Date('2026-12-18T09:00:00.000Z')

interface Result {
  step: number
  do: string
  say: string
  status: 'done' | 'pass' | 'fail' | 'error'
  detail?: string
  at: number
}
interface ShotRec {
  file: string
  step: number
  say: string
  marked?: string
}

let home: string
let repo: string
let out: string

beforeEach(async () => {
  home = await realpath(await mkdtemp(path.join(os.tmpdir(), 'scout-wt-')))
  repo = path.join(home, 'checkout')
  await mkdir(repo, { recursive: true })
  await gitText(repo, ['init', '-q', '-b', 'main'], { env: GIT_ENV })
  out = path.join(home, 'out')
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

/** Writes one side (`run`, `before` or `after`) of a fake record-walkthrough output, with a tiny PNG per shot. */
async function writeSide(dir: string, results: Result[], shots: ShotRec[], video = true): Promise<void> {
  const side = path.join(out, dir)
  await mkdir(path.join(side, 'screenshots'), { recursive: true })
  for (const shot of shots) {
    await writeFile(path.join(side, shot.file), PNG)
    if (shot.marked !== undefined) {
      await mkdir(path.dirname(path.join(side, shot.marked)), { recursive: true })
      await writeFile(path.join(side, shot.marked), PNG)
    }
  }
  if (video) await writeFile(path.join(side, 'walkthrough.mp4'), 'mp4')
  await writeFile(path.join(side, 'results.json'), JSON.stringify({ variant: dir, url: 'http://localhost:3000', results, shots }))
}

async function writeTitle(title: string): Promise<void> {
  await mkdir(out, { recursive: true })
  await writeFile(path.join(out, 'results.md'), `# ${title}\n\nbody\n`)
}

const STEPS: Result[] = [
  { step: 1, do: 'goto', say: 'Open the orders page', status: 'done', at: 0.5 },
  { step: 2, do: 'click', say: 'Click New order', status: 'done', at: 2 },
  { step: 3, do: 'check', say: 'The form opens', status: 'pass', detail: 'as expected', at: 3 },
  { step: 4, do: 'fill', say: 'Type a name', status: 'done', at: 4 },
  { step: 5, do: 'click', say: 'Click Save', status: 'done', at: 5 },
  { step: 6, do: 'check', say: 'The Saved message shows', status: 'fail', detail: 'not as expected', at: 6 },
]

async function readIndex(run: string): Promise<TestRunIndex> {
  return TestRunIndexSchema.parse(JSON.parse(await readFile(path.join(run, 'test-run.json'), 'utf8')))
}

async function importOut(extra: Partial<Parameters<typeof importWalkthrough>[0]> = {}): ReturnType<typeof importWalkthrough> {
  return importWalkthrough({ home, outDir: out, repo, now: NOW, ...extra })
}

describe('walkthrough-import', () => {
  it('makes one scenario per check, with the marked copy as evidence and the clean copy beside it', async () => {
    await writeTitle('Saving an order')
    await writeSide(
      'run',
      STEPS,
      [
        { file: 'screenshots/01-form-opens.png', step: 3, say: 'The form opens', marked: 'screenshots-marked/01-form-opens.png' },
        { file: 'screenshots/02-saved-message.png', step: 6, say: 'The Saved message shows', marked: 'screenshots-marked/02-saved-message.png' },
      ],
    )
    const result = await importOut()
    expect(result).toMatchObject({ scenarios: 2, mode: 'test', warnings: [] })
    expect(result.url).toBe(`http://scout.localhost:4546/t/${result.id}`)
    const index = await readIndex(result.run)
    expect(index.title).toBe('Saving an order')
    expect(index.mode).toBe('test')
    expect(index.scenarios.map((s) => [s.id, s.title, s.status])).toEqual([
      ['S1', 'The form opens', 'pass'],
      ['S2', 'The Saved message shows', 'fail'],
    ])
    expect(index.scenarios[0]?.steps?.map((s) => s.label)).toEqual(['Open the orders page', 'Click New order', 'The form opens'])
    expect(index.scenarios[1]?.steps?.map((s) => s.label)).toEqual(['Type a name', 'Click Save', 'The Saved message shows'])
    expect(index.scenarios[1]?.steps?.at(-1)).toMatchObject({ result: 'fail', observed: 'not as expected' })
    expect(index.scenarios[0]?.evidence.screenshots).toEqual([
      { path: 'run:walkthrough/run/screenshots-marked/01-form-opens.png', clean: 'run:walkthrough/run/screenshots/01-form-opens.png', caption: 'The form opens' },
    ])
    // The video is attached once, to the first scenario.
    expect(index.scenarios[0]?.evidence.videos.map((v) => v.path)).toEqual(['run:walkthrough/run/walkthrough.mp4'])
    expect(index.scenarios[1]?.evidence.videos).toEqual([])
    await stat(path.join(result.run, 'walkthrough', 'run', 'screenshots-marked', '02-saved-message.png'))
  })

  it('uses the clean screenshot as the evidence path when there are no marks, and falls back to one Walkthrough scenario without checks', async () => {
    await writeSide(
      'run',
      [
        { step: 1, do: 'goto', say: 'Open the page', status: 'done', at: 1 },
        { step: 2, do: 'shot', say: 'The page', status: 'done', at: 2 },
      ],
      [{ file: 'screenshots/01-the-page.png', step: 2, say: 'The page' }],
      false,
    )
    const result = await importOut()
    const index = await readIndex(result.run)
    expect(index.title).toBe('Walkthrough')
    expect(index.scenarios).toHaveLength(1)
    expect(index.scenarios[0]).toMatchObject({ title: 'Walkthrough', status: 'na' })
    expect(index.scenarios[0]?.steps).toHaveLength(2)
    expect(index.scenarios[0]?.evidence.screenshots).toEqual([{ path: 'run:walkthrough/run/screenshots/01-the-page.png', caption: 'The page' }])
    expect(index.scenarios[0]?.evidence.videos).toEqual([])
  })

  it('turns an errored step into a blocked scenario with the error as notes', async () => {
    await writeSide(
      'run',
      [
        { step: 1, do: 'goto', say: 'Open the page', status: 'done', at: 1 },
        { step: 2, do: 'click', say: 'Click Save', status: 'error', detail: 'Timeout 10000ms exceeded', at: 12 },
      ],
      [{ file: 'screenshots/01-error-step-2.png', step: 2, say: 'Error: Timeout 10000ms exceeded' }],
    )
    const index = await readIndex((await importOut({ title: 'Broken run' })).run)
    expect(index.title).toBe('Broken run')
    expect(index.scenarios).toHaveLength(1)
    expect(index.scenarios[0]).toMatchObject({ title: 'Click Save', status: 'blocked', notes: 'Timeout 10000ms exceeded' })
    expect(index.scenarios[0]?.evidence.screenshots).toHaveLength(1)
  })

  it('keeps steps after the last check as a separate scenario with no verdict', async () => {
    await writeSide('run', [...STEPS, { step: 7, do: 'click', say: 'Click Close', status: 'done', at: 7 }], [])
    const index = await readIndex((await importOut()).run)
    expect(index.scenarios.map((s) => [s.title, s.status])).toEqual([
      ['The form opens', 'pass'],
      ['The Saved message shows', 'fail'],
      ['Remaining steps', 'na'],
    ])
  })

  it('pairs before and after screenshots by file name in before-after mode', async () => {
    await writeTitle('Order form fix')
    await writeSide('before', STEPS.map((s) => (s.do === 'check' ? { ...s, status: 'fail' as const } : s)), [{ file: 'screenshots/01-form-opens.png', step: 3, say: 'The form opens', marked: 'screenshots-marked/01-form-opens.png' }], false)
    await writeSide('after', STEPS.map((s) => (s.do === 'check' ? { ...s, status: 'pass' as const } : s)), [
      { file: 'screenshots/01-form-opens.png', step: 3, say: 'The form opens', marked: 'screenshots-marked/01-form-opens.png' },
      { file: 'screenshots/02-saved.png', step: 6, say: 'Saved' },
    ], false)
    await writeFile(path.join(out, 'before-after.mp4'), 'mp4')
    const result = await importOut({ beforeAfterMode: 'fix' })
    expect(result.mode).toBe('fix')
    const index = await readIndex(result.run)
    expect(index.mode).toBe('fix')
    expect(index.scenarios.map((s) => s.status)).toEqual(['pass', 'pass'])
    const checks = index.scenarios.map((s) => s.steps?.at(-1))
    expect(checks[0]?.before).toEqual({ image: 'run:walkthrough/before/screenshots-marked/01-form-opens.png', cleanImage: 'run:walkthrough/before/screenshots/01-form-opens.png' })
    expect(checks[0]?.after).toEqual({ image: 'run:walkthrough/after/screenshots-marked/01-form-opens.png', cleanImage: 'run:walkthrough/after/screenshots/01-form-opens.png' })
    // No before twin: the step is new on the branch.
    expect(checks[1]?.before).toBeUndefined()
    expect(checks[1]?.after).toEqual({ image: 'run:walkthrough/after/screenshots/02-saved.png' })
    expect(index.scenarios[0]?.evidence.screenshots).toEqual([])
    expect(index.scenarios[0]?.evidence.videos.map((v) => v.path)).toEqual(['run:walkthrough/before-after.mp4'])
  })

  it('adds to an existing test-run session, replacing the scenarios and keeping its title', async () => {
    const first = await initTestRunSession({ home, repo, title: 'Existing run', feature: 'orders', now: NOW })
    await writeSide('run', STEPS, [{ file: 'screenshots/01-form-opens.png', step: 3, say: 'The form opens' }])
    const result = await importOut({ session: first.id })
    expect(result.id).toBe(first.id)
    expect(result.run).toBe(first.runPath)
    const index = await readIndex(first.runPath)
    expect(index).toMatchObject({ title: 'Existing run', feature: 'orders', mode: 'test' })
    expect(index.scenarios).toHaveLength(2)
    // Importing again replaces the copied folder and the scenarios.
    await importOut({ session: first.id })
    expect((await readIndex(first.runPath)).scenarios).toHaveLength(2)
  })

  it('refuses a folder that is not a walkthrough output and writes nothing', async () => {
    await mkdir(out, { recursive: true })
    await expect(importOut()).rejects.toThrow('not a record-walkthrough output folder')
    await writeSide('run', [], [])
    await expect(importOut()).rejects.toThrow('no steps')
    await writeFile(path.join(out, 'run', 'results.json'), '{"results": 3}')
    await expect(importOut()).rejects.toThrow('not a record-walkthrough results file')
  })
})
