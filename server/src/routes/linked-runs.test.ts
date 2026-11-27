import fs from 'node:fs/promises'
import path from 'node:path'
import { TestRunSummarySchema } from '@scout/shared'
import type { TestRunManifest } from '@scout/shared'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import { closeApp } from '../app.ts'
import { FIXTURE_SESSION_ID, TEST_RUN_SESSION_ID, appFor, createFixtureStore } from '../testing/fixture-store.ts'
import type { FixtureStore } from '../testing/fixture-store.ts'
import { sameWork } from '../worktrees/linked-runs.ts'

const SECOND_RUN_ID = '20260104-1200-testrun-bbbb'

describe('GET /sessions/:id/test-runs and /workspace', () => {
  let store: FixtureStore
  let app: Express
  let manifestFile: string
  let original: string

  beforeAll(async () => {
    store = await createFixtureStore({ testRun: true })
    if (!store.testRun) throw new Error('no test run')
    manifestFile = path.join(store.testRun.dir, 'manifest.json')
    original = await fs.readFile(manifestFile, 'utf8')
    app = appFor(store.home)
  })
  afterAll(async () => {
    await closeApp(app)
    await store.cleanup()
  })

  async function pointRunAt(repo: string) {
    const manifest = JSON.parse(original) as TestRunManifest
    await fs.writeFile(manifestFile, `${JSON.stringify({ ...manifest, run: { ...manifest.run, repo } }, null, 2)}\n`)
  }

  it('lists nothing while the run works in another checkout', async () => {
    const res = await request(app).get(`/api/sessions/${FIXTURE_SESSION_ID}/test-runs`)
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('lists the runs of the same folder, newest first, with counts and mode', async () => {
    await pointRunAt(store.repo.repo)
    const second = JSON.parse(original) as TestRunManifest
    const secondDir = path.join(store.home, 'sessions', SECOND_RUN_ID)
    await fs.cp(store.testRun?.dir ?? '', secondDir, { recursive: true })
    await fs.writeFile(
      path.join(secondDir, 'manifest.json'),
      `${JSON.stringify({ ...second, id: SECOND_RUN_ID, title: 'Second run', createdAt: '2026-01-04T12:00:00.000Z', updatedAt: '2026-01-04T12:00:00.000Z', run: { ...second.run, repo: store.repo.repo } }, null, 2)}\n`,
    )
    const fresh = appFor(store.home)
    try {
      const res = await request(fresh).get(`/api/sessions/${FIXTURE_SESSION_ID}/test-runs`)
      expect(res.status).toBe(200)
      const runs = (res.body as unknown[]).map((item) => TestRunSummarySchema.parse(item))
      expect(runs.map((run) => run.id)).toEqual([SECOND_RUN_ID, TEST_RUN_SESSION_ID])
      expect(runs[0]?.counts).toMatchObject({ scenarios: 3, pass: 1, fail: 1, gap: 1 })
    } finally {
      await closeApp(fresh)
    }
  })

  it('names the development session of a run, and none for a run elsewhere', async () => {
    const fresh = appFor(store.home)
    try {
      const res = await request(fresh).get(`/api/sessions/${TEST_RUN_SESSION_ID}/workspace`)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ id: FIXTURE_SESSION_ID, title: 'Fixture session' })
      expect((await request(fresh).get(`/api/sessions/${FIXTURE_SESSION_ID}/workspace`)).body).toBeNull()
    } finally {
      await closeApp(fresh)
    }
  })

  it('is empty for a test run, and 404 for an unknown session', async () => {
    const fresh = appFor(store.home)
    try {
      expect((await request(fresh).get(`/api/sessions/${TEST_RUN_SESSION_ID}/test-runs`)).body).toEqual([])
      expect((await request(fresh).get('/api/sessions/20260101-0000-nope-0000/test-runs')).status).toBe(404)
    } finally {
      await closeApp(fresh)
    }
  })
})

describe('sameWork', () => {
  const at = (cwd: string, mainRepo: string | null, branch: string | null) => ({ cwd, mainRepo, branch })
  it('matches the same folder, or the same repository on the same branch', () => {
    expect(sameWork(at('/a', null, null), at('/a', null, null))).toBe(true)
    expect(sameWork(at('/repo', '/repo', 'qi-1'), at('/wt/qi-1', '/repo', 'qi-1'))).toBe(true)
  })
  it('keeps other branches, other repositories and folders git cannot read apart', () => {
    expect(sameWork(at('/repo', '/repo', 'main'), at('/wt/qi-1', '/repo', 'qi-1'))).toBe(false)
    expect(sameWork(at('/a', '/a', 'qi-1'), at('/b', '/b', 'qi-1'))).toBe(false)
    expect(sameWork(at('/a', null, 'qi-1'), at('/b', null, 'qi-1'))).toBe(false)
    expect(sameWork(at('/a', '/r', null), at('/b', '/r', null))).toBe(false)
  })
})
