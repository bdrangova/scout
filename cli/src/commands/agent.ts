// `scout listen <id>` and `scout answer <id>`: the agent's side of the live line with the dashboard (see shared/src/schemas/agent.ts).
// `listen` is meant to run as a background command: it waits (writing a heartbeat so the page shows "listening"), and exits with the
// next request printed. The agent handles it, records the answer with `answer`, and starts `listen` again.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Command } from 'commander'
import { AGENT_HEARTBEAT_MS, AGENT_REQUESTS_FILE, AGENT_STATE_FILE, AgentRequestsSchema, AgentStateSchema, openAgentRequests } from '@scout/shared'
import type { AgentClient, AgentRequest, AgentRequests, AgentState } from '@scout/shared'
import { anchorLabel, currentProposal } from '@scout/shared'
import { readReport } from '@scout/shared/pr-review/report'
import { readResolutions, readReview } from '../sessions.ts'
import { manifestExists, resolveHome, sessionDir, writeJsonAtomic } from '../store.ts'

const POLL_MS = 1_000

async function readJson<T>(file: string, parse: (value: unknown) => T): Promise<T | null> {
  try {
    return parse(JSON.parse(await readFile(file, 'utf8')))
  } catch {
    return null
  }
}

export async function readRequests(dir: string): Promise<AgentRequests | null> {
  return readJson(path.join(dir, AGENT_REQUESTS_FILE), (v) => AgentRequestsSchema.parse(v))
}

export async function readState(dir: string, id: string): Promise<AgentState> {
  return (await readJson(path.join(dir, AGENT_STATE_FILE), (v) => AgentStateSchema.parse(v))) ?? { sessionId: id, listeningAt: null, working: null, client: null, seenSentAt: null, answers: {} }
}

async function writeState(dir: string, state: AgentState): Promise<void> {
  await writeJsonAtomic(path.join(dir, AGENT_STATE_FILE), state)
}

/** The client the agent runs in, from Claude Code's `CLAUDE_CODE_ENTRYPOINT` (`claude-desktop`, `cli`, `claude-vscode`, …). */
export function clientOf(entrypoint: string | undefined): AgentClient | null {
  if (entrypoint === undefined || entrypoint === '') return null
  const value = entrypoint.toLowerCase()
  if (value.includes('desktop')) return 'desktop'
  if (value === 'cli' || value.endsWith('-cli')) return 'cli'
  if (value.includes('vscode') || value.includes('jetbrains') || value.includes('ide')) return 'ide'
  return 'other'
}

async function sessionFolder(home: string, id: string): Promise<string> {
  const dir = sessionDir(home, id)
  if (!(await manifestExists(dir))) throw new Error(`session ${id} not found under ${home} (no manifest.json)`)
  return dir
}

/**
 * A reply to a PR-review finding: the finding, the suggested comment as it stands now (the reviewer may have edited it), the
 * conversation so far, and how to answer with or without a revised suggestion.
 */
export async function describeFindingRequest(dir: string, request: AgentRequest & { finding: string }, redelivered: boolean): Promise<string> {
  const [review, report, requests, state] = await Promise.all([readReview(dir), readReport(dir).catch(() => null), readRequests(dir), readState(dir, '')])
  const id = review?.sessionId ?? path.basename(dir)
  const finding = report?.findings.find((f) => f.id === request.finding)
  const wording = finding && report && review ? currentProposal(report, finding, review).body : finding?.body
  const earlier = (requests?.requests ?? []).filter((r) => r.finding === request.finding && r.id !== request.id && r.cancelledAt === null && Date.parse(r.at) <= Date.parse(request.at))
  const quote = (text: string) => text.split('\n').map((line) => `> ${line}`).join('\n')
  return [
    `# Scout request ${request.id} (reply on finding ${request.finding})${redelivered ? ' — handed out again: it was taken but never answered' : ''}`,
    '',
    'The reviewer replied to one of your PR-review findings. Answer them, and when they ask for a change (or are right), revise the suggested comment.',
    '',
    finding ? `Finding ${finding.id} [${finding.severity}] ${finding.title} — ${finding.path} ${anchorLabel(finding.anchor)}` : `Finding ${request.finding} (not in the current report)`,
    '',
    'Suggested comment as it stands (the reviewer may have edited it):',
    wording ? quote(wording) : '> (none)',
    ...earlier.flatMap((r) => ['', `Reviewer: ${r.text}`, `You: ${state.answers[r.id]?.text ?? '(no answer)'}`]),
    '',
    'Reviewer now:',
    quote(request.text),
    '',
    `Answer with: scout answer ${id} --request ${request.id} --text "<short reply to them>"`,
    `To also replace the suggested comment, add --wording "<the whole new comment>" (or --wording-from <file>). It goes in at once; they can undo it.`,
    `Then wait for the next one: scout listen ${id} (in the background).`,
  ].join('\n')
}

/** What the agent needs to act: the request, my comment and where it sits, and its own earlier reply. */
export async function describeRequest(dir: string, request: AgentRequest, redelivered: boolean): Promise<string> {
  if (request.finding !== undefined) return describeFindingRequest(dir, { ...request, finding: request.finding }, redelivered)
  const [review, resolutions] = await Promise.all([readReview(dir), readResolutions(dir)])
  const comment = review?.comments.find((c) => c.id === request.comment)
  const reply = request.comment === undefined ? undefined : resolutions?.comments[request.comment]
  const target = comment ? `${comment.target.kind}${comment.target.ref ? ` ${comment.target.ref}` : ''}${comment.target.anchor ? `:${comment.target.anchor.line}` : ''}` : 'unknown'
  const ask = {
    ask: `The reviewer asks a question about comment ${request.comment}: answer it.`,
    explain: `The reviewer asks you to explain your reply on comment ${request.comment} more clearly: answer with a plainer, shorter explanation.`,
    rephrase: `The reviewer asks for better wording of their comment ${request.comment}: answer with the rewritten comment only (same meaning, clearer, their voice).`,
    finding: '',
  }[request.kind]
  return [
    `# Scout request ${request.id} (${request.kind})${redelivered ? ' — handed out again: it was taken but never answered' : ''}`,
    '',
    ask,
    ...(request.text ? ['', `Question: ${request.text}`] : []),
    '',
    `Comment ${request.comment} on ${target}:`,
    comment ? comment.body.split('\n').map((line) => `> ${line}`).join('\n') : '> (comment not found)',
    ...(reply ? ['', `Your reply so far (${reply.status}): ${reply.note}`] : []),
    '',
    `Answer with: scout answer ${review?.sessionId ?? path.basename(dir)} --request ${request.id} --text "<answer>"`,
    `Then wait for the next one: scout listen ${review?.sessionId ?? path.basename(dir)} (in the background).`,
  ].join('\n')
}

export interface ListenOptions {
  home: string
  id: string
  /** Give up after this long (ms) and exit 3; default never. */
  timeoutMs?: number
  now?: () => Date
  sleep?: (ms: number) => Promise<void>
  /** Stops the wait from outside (tests, signals). */
  signal?: AbortSignal
}

export type ListenResult = { request: AgentRequest; redelivered: boolean; text: string } | { sent: string; text: string } | null

/** What `scout listen` prints for a new Submit: the agent applies it like a pasted /scout-apply-review. */
export function describeSend(id: string, sentAt: string): string {
  return [
    `# Scout: new review sent (${sentAt})`,
    '',
    `The reviewer pressed Send. Apply it now: follow /scout-apply-review ${id} (read its feedback with scout feedback ${id}).`,
    `When done, wait for the next one: scout listen ${id} (in the background).`,
  ].join('\n')
}

/**
 * Waits for the next open request and takes it. An open request the agent took before but never answered comes back first
 * (a lost wake-up is replayed). Writes a heartbeat while waiting; null on timeout or abort (the heartbeat is cleared).
 */
export async function listen(options: ListenOptions): Promise<ListenResult> {
  const now = options.now ?? (() => new Date())
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const dir = await sessionFolder(options.home, options.id)
  const client = clientOf(process.env['CLAUDE_CODE_ENTRYPOINT'])
  const started = now().getTime()
  let beat = 0
  while (true) {
    const [requests, state, review] = await Promise.all([readRequests(dir), readState(dir, options.id), readReview(dir)])
    const sentAt = review?.sent?.at ?? null
    // The first listen only notes the last Submit (written with the first heartbeat): one sent before the agent listened was pasted by hand.
    if (state.seenSentAt === null) {
      state.seenSentAt = sentAt
    } else if (sentAt !== null && Date.parse(sentAt) > Date.parse(state.seenSentAt)) {
      await writeState(dir, { ...state, client: client ?? state.client, listeningAt: null, seenSentAt: sentAt, working: { request: 'send', since: now().toISOString() } })
      return { sent: sentAt, text: describeSend(options.id, sentAt) }
    }
    const open = openAgentRequests(requests, state)
    const next = open.find((r) => r.id === state.working?.request) ?? open[0]
    if (next) {
      const redelivered = state.working?.request === next.id
      await writeState(dir, { ...state, client: client ?? state.client, listeningAt: null, working: { request: next.id, since: now().toISOString() } })
      return { request: next, redelivered, text: await describeRequest(dir, next, redelivered) }
    }
    const t = now().getTime()
    if (options.signal?.aborted || (options.timeoutMs !== undefined && t - started >= options.timeoutMs)) {
      await writeState(dir, { ...state, listeningAt: null })
      return null
    }
    if (t - beat >= AGENT_HEARTBEAT_MS) {
      // Nothing taken is pending any more: the agent is free.
      await writeState(dir, { ...state, client: client ?? state.client, listeningAt: now().toISOString(), working: state.working && open.some((r) => r.id === state.working?.request) ? state.working : null })
      beat = t
    }
    await sleep(POLL_MS)
  }
}

export interface AnswerOptions {
  home: string
  id: string
  request: string
  text: string
  /** For a reply on a finding: the revised suggested comment. */
  wording?: string
  now?: Date
}

export async function answer(options: AnswerOptions): Promise<AgentState> {
  const dir = await sessionFolder(options.home, options.id)
  const requests = await readRequests(dir)
  const found = requests?.requests.find((r) => r.id === options.request)
  if (!found) throw new Error(`no request ${options.request} in session ${options.id}`)
  if (options.text.trim() === '') throw new Error('the answer is empty')
  if (options.wording !== undefined && found.kind !== 'finding') throw new Error('--wording is only for a reply on a finding')
  if (options.wording !== undefined && options.wording.trim() === '') throw new Error('the new wording is empty')
  const state = await readState(dir, options.id)
  const next: AgentState = {
    ...state,
    working: state.working?.request === found.id ? null : state.working,
    answers: { ...state.answers, [found.id]: { text: options.text.trim(), ...(options.wording !== undefined ? { wording: options.wording.trim() } : {}), at: (options.now ?? new Date()).toISOString() } },
  }
  await writeState(dir, next)
  return next
}

export function registerAgent(program: Command): void {
  program
    .command('listen')
    .argument('<id>', 'session id')
    .option('--timeout <minutes>', 'give up after this many minutes (exit 3); default: wait until a request comes')
    .description('Wait for the next request from the dashboard (ask, explain, rephrase, a reply on a finding), print it and exit. Run it in the background.')
    .action(async (id: string, flags: { timeout?: string }) => {
      const controller = new AbortController()
      const stop = () => controller.abort()
      process.once('SIGINT', stop)
      process.once('SIGTERM', stop)
      const timeoutMs = flags.timeout === undefined ? undefined : Number(flags.timeout) * 60_000
      if (timeoutMs !== undefined && !(timeoutMs > 0)) throw new Error('--timeout needs a number of minutes')
      const result = await listen({ home: resolveHome(), id, signal: controller.signal, ...(timeoutMs !== undefined ? { timeoutMs } : {}) })
      if (result === null) {
        console.log(controller.signal.aborted ? 'Stopped listening.' : 'No request came in time. Run scout listen again to keep waiting.')
        process.exitCode = 3
        return
      }
      console.log(result.text)
    })

  program
    .command('answer')
    .argument('<id>', 'session id')
    .requiredOption('--request <id>', 'the request id, e.g. q3')
    .option('--text <text>', 'the answer (for a rephrase: the new wording only)')
    .option('--from <file>', 'read the answer from a file instead of --text')
    .option('--wording <text>', 'for a reply on a PR-review finding: the revised suggested comment (replaces the current one)')
    .option('--wording-from <file>', 'read the revised suggested comment from a file')
    .description('Answer a dashboard request; it shows in the comment or finding thread at once')
    .action(async (id: string, flags: { request: string; text?: string; from?: string; wording?: string; wordingFrom?: string }) => {
      const text = flags.from ? await readFile(path.resolve(flags.from), 'utf8') : flags.text
      if (text === undefined) throw new Error('answer needs --text or --from')
      const wording = flags.wordingFrom ? await readFile(path.resolve(flags.wordingFrom), 'utf8') : flags.wording
      await answer({ home: resolveHome(), id, request: flags.request, text, ...(wording !== undefined ? { wording } : {}) })
      console.log(`${flags.request}: answered${wording !== undefined ? ' with new wording' : ''}`)
    })
}
