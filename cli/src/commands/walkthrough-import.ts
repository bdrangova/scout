// `scout walkthrough-import <out-dir>`: turns a record-walkthrough output folder into a Scout test-run session.
// The whole output folder is copied into the session's run folder as `walkthrough/` (the run folder lives in the session and
// moves with it when the session is archived, so a reference to the original folder would break). Every check step becomes a
// scenario; `test-run.json` is validated with the shared schema before it is written.
import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Command } from 'commander'
import { TestRunIndexSchema, type Capture, type EvidenceRef, type Scenario, type ScenarioStatus, type Step, type TestRunMode } from '@scout/shared'
import { z } from 'zod'
import { resolveHome } from '../store.ts'
import { initTestRunSession } from './init-test-run.ts'
import { checkRunIndexJson } from './run-index.ts'
import { indexSkeleton, readIndexFile, writeIndexFile } from './run-index-merge.ts'

const ResultStepSchema = z.object({
  step: z.number().int(),
  do: z.string(),
  say: z.string(),
  status: z.enum(['done', 'pass', 'fail', 'error']),
  detail: z.string().optional(),
})
type ResultStep = z.infer<typeof ResultStepSchema>

const ShotSchema = z.object({ file: z.string(), step: z.number().int(), say: z.string().optional(), marked: z.string().optional() })
type Shot = z.infer<typeof ShotSchema>

const ResultsFileSchema = z.object({ results: z.array(ResultStepSchema), shots: z.array(ShotSchema).default([]) })
type Side = z.infer<typeof ResultsFileSchema> & { /** Folder of the side below the walkthrough root, `run`, `before` or `after`. */ dir: string }

/** The folder name the output is copied to inside the run folder. */
const COPY_DIR = 'walkthrough'

export interface WalkthroughImportOptions {
  home: string
  /** The record-walkthrough output folder. */
  outDir: string
  /** A path inside the checkout the session belongs to. */
  repo: string
  session?: string | null
  title?: string | null
  feature?: string | null
  /** The mode a before-after recording gets: `change` (old against new, the default) or `fix`. */
  beforeAfterMode?: Extract<TestRunMode, 'fix' | 'change'>
  now?: Date
}

export interface WalkthroughImportResult {
  id: string
  url: string
  run: string
  scenarios: number
  mode: TestRunMode
  warnings: string[]
}

async function readSide(root: string, dir: string): Promise<Side | null> {
  let text: string
  try {
    text = await readFile(path.join(root, dir, 'results.json'), 'utf8')
  } catch {
    return null
  }
  const parsed = ResultsFileSchema.safeParse(JSON.parse(text))
  if (!parsed.success) throw new Error(`${path.join(root, dir, 'results.json')}: not a record-walkthrough results file (${parsed.error.issues[0]?.message ?? 'invalid'})`)
  return { ...parsed.data, dir }
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    (info) => info.isFile(),
    () => false,
  )
}

/** The first heading of `results.md`, which is the steps file's title. */
async function titleOf(root: string): Promise<string | null> {
  const text = await readFile(path.join(root, 'results.md'), 'utf8').catch(() => '')
  return /^#\s+(.+)$/m.exec(text)?.[1]?.trim() ?? null
}

/** Result steps cut into groups that each end at a check or an errored step; steps after the last one form a final group. */
function groupSteps(results: readonly ResultStep[]): { steps: ResultStep[]; ends: boolean }[] {
  const groups: { steps: ResultStep[]; ends: boolean }[] = []
  let pending: ResultStep[] = []
  for (const result of results) {
    pending.push(result)
    if (result.do === 'check' || result.status === 'error') {
      groups.push({ steps: pending, ends: true })
      pending = []
    }
  }
  if (pending.length > 0) groups.push({ steps: pending, ends: false })
  return groups
}

function stepOf(result: ResultStep): Step {
  if (result.status === 'error') return { label: result.say, action: result.say, observed: result.detail, result: 'fail' }
  if (result.do !== 'check') return { label: result.say, action: result.say }
  return { label: result.say, expected: result.say, observed: result.detail, result: result.status === 'pass' || result.status === 'fail' ? result.status : undefined }
}

function statusOf(group: { steps: ResultStep[]; ends: boolean }): ScenarioStatus {
  const last = group.steps.at(-1)
  if (!group.ends || last === undefined) return 'na'
  if (last.status === 'error') return 'blocked'
  return last.status === 'pass' ? 'pass' : last.status === 'fail' ? 'fail' : 'na'
}

interface BuildInput {
  main: Side
  /** The before side of a before-after recording; `main` is then the after side. */
  before: Side | null
  video: string | null
}

const refTo = (side: Side, file: string): string => `run:${COPY_DIR}/${side.dir}/${file}`

function capture(side: Side, shot: Shot): Capture {
  return shot.marked === undefined ? { image: refTo(side, shot.file) } : { image: refTo(side, shot.marked), cleanImage: refTo(side, shot.file) }
}

/** `path` is the marked copy when there is one, with `clean` the unmarked one; otherwise the plain screenshot. */
function evidenceOf(side: Side, shot: Shot): EvidenceRef {
  const caption = shot.say === undefined ? {} : { caption: shot.say }
  return shot.marked === undefined ? { path: refTo(side, shot.file), ...caption } : { path: refTo(side, shot.marked), clean: refTo(side, shot.file), ...caption }
}

function buildScenarios({ main, before, video }: BuildInput): Scenario[] {
  const groups = groupSteps(main.results)
  const hasBoundary = groups.some((group) => group.ends)
  const beforeByName = new Map((before?.shots ?? []).map((shot) => [path.basename(shot.file), shot]))
  let previousEnd = 0
  return groups.map((group, index): Scenario => {
    const last = group.steps.at(-1)
    const lastStep = last?.step ?? previousEnd
    const isLastGroup = index === groups.length - 1
    const shots = main.shots.filter((shot) => shot.step > previousEnd && (isLastGroup || shot.step <= lastStep))
    previousEnd = lastStep
    const steps = group.steps.map((result): Step => {
      const step = stepOf(result)
      const shot = before === null ? undefined : shots.find((candidate) => candidate.step === result.step)
      if (shot === undefined) return step
      const twin = beforeByName.get(path.basename(shot.file))
      return { ...step, ...(twin === undefined || before === null ? {} : { before: capture(before, twin) }), after: capture(main, shot) }
    })
    const evidence = {
      videos: index === 0 && video !== null ? [{ path: video, caption: before === null ? 'Walkthrough' : 'Before and after, side by side' }] : [],
      screenshots: before === null ? shots.map((shot) => evidenceOf(main, shot)) : [],
      data: [],
    }
    return {
      id: `S${index + 1}`,
      title: group.ends ? (last?.say ?? `Step ${index + 1}`) : hasBoundary ? 'Remaining steps' : 'Walkthrough',
      status: statusOf(group),
      steps,
      evidence,
      logs: [],
      links: { gaps: [], bugs: [] },
      ...(last?.status === 'error' && last.detail !== undefined ? { notes: last.detail } : {}),
      order: index,
    }
  })
}

export async function importWalkthrough(options: WalkthroughImportOptions): Promise<WalkthroughImportResult> {
  const root = path.resolve(options.outDir)
  const single = await readSide(root, 'run')
  const beforeSide = single === null ? await readSide(root, 'before') : null
  const afterSide = single === null ? await readSide(root, 'after') : null
  const pair = beforeSide !== null && afterSide !== null ? { before: beforeSide, after: afterSide } : null
  const main = single ?? pair?.after ?? null
  if (main === null) throw new Error(`${root} is not a record-walkthrough output folder (expected run/results.json, or before/results.json and after/results.json)`)
  if (main.results.length === 0) throw new Error(`${root}: the recording has no steps`)

  const videoFile = pair === null ? `run/walkthrough.mp4` : 'before-after.mp4'
  const video = (await exists(path.join(root, videoFile))) ? `run:${COPY_DIR}/${videoFile}` : null
  const scenarios = buildScenarios({ main, before: pair?.before ?? null, video })
  const mode: TestRunMode = pair === null ? 'test' : (options.beforeAfterMode ?? 'change')

  const title = options.title ?? (options.session === undefined || options.session === null ? ((await titleOf(root)) ?? 'Walkthrough') : null)
  const session = await initTestRunSession({ home: options.home, repo: options.repo, session: options.session ?? null, title, feature: options.feature ?? null, now: options.now })
  const copy = path.join(session.runPath, COPY_DIR)
  await rm(copy, { recursive: true, force: true })
  await mkdir(copy, { recursive: true })
  await cp(root, copy, { recursive: true })

  const nowIso = (options.now ?? new Date()).toISOString()
  const existing = await readIndexFile(session.runPath)
  if (existing.error !== null) throw new Error(existing.error)
  const base = existing.index ?? indexSkeleton({ runId: session.id, title: session.manifest.title, feature: session.manifest.run.feature, area: session.manifest.run.area }, nowIso)
  const published = typeof base['publishedBy'] === 'object' && base['publishedBy'] !== null ? (base['publishedBy'] as Record<string, unknown>) : {}
  const index = { ...base, title: session.manifest.title, mode, scenarios, updatedAt: nowIso, publishedBy: { ...published, run: { at: nowIso } } }
  const report = await checkRunIndexJson(session.runPath, index)
  if (report.errors.length > 0 || !TestRunIndexSchema.safeParse(index).success) {
    throw new Error(`the walkthrough does not make a valid test-run index, nothing was written:\n${report.errors.map((error) => `  ${error}`).join('\n')}`)
  }
  await writeIndexFile(session.runPath, index)
  return { id: session.id, url: session.url, run: session.runPath, scenarios: scenarios.length, mode, warnings: report.warnings }
}

interface Flags {
  repo?: string
  session?: string
  title?: string
  feature?: string
  mode?: string
  json?: boolean
}

export function registerWalkthroughImport(program: Command): void {
  program
    .command('walkthrough-import')
    .argument('<out-dir>', 'the record-walkthrough output folder')
    .description('Make a test-run session from a record-walkthrough recording (one scenario per check); prints the session link')
    .option('--repo <path>', 'a path inside the checkout the session belongs to (default: the current folder)')
    .option('--session <id>', 'put the recording into this live test-run session instead of creating one')
    .option('--title <text>', 'session title (default: the steps file title from results.md)')
    .option('--feature <name>', 'feature name')
    .option('--mode <mode>', 'before-after recordings: change (old against new, default) or fix', 'change')
    .option('--json', 'print the result as json')
    .action(async (outDir: string, flags: Flags) => {
      if (flags.mode !== 'change' && flags.mode !== 'fix') throw new Error(`--mode must be change or fix, got "${flags.mode}"`)
      const result = await importWalkthrough({
        home: resolveHome(),
        outDir,
        repo: path.resolve(flags.repo ?? '.'),
        session: flags.session ?? null,
        title: flags.title ?? null,
        feature: flags.feature ?? null,
        beforeAfterMode: flags.mode,
      })
      for (const warning of result.warnings) console.error(`warning: ${warning}`)
      console.log(flags.json === true ? JSON.stringify(result) : `${result.url}\n${result.scenarios} scenarios (${result.mode}), session ${result.id}`)
    })
}
