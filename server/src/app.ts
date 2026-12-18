import express from 'express'
import type { ErrorRequestHandler, Express, Request, Response } from 'express'
import type { ApiError } from '@scout/shared'
import type { Config } from './config.ts'
import type { GhRunner } from './github/gh.ts'
import { StoreEventBus } from './events.ts'
import { artifactsRouter } from './routes/artifacts.ts'
import { eventsRouter } from './routes/events.ts'
import { filesRouter } from './routes/files.ts'
import { githubRouter } from './routes/github.ts'
import { githubImageRouter } from './routes/github-image.ts'
import { healthRouter } from './routes/health.ts'
import { prReviewRouter } from './routes/pr-review.ts'
import { blueprintRouter } from './routes/blueprint.ts'
import { agentRouter } from './routes/agent.ts'
import { journalRouter } from './routes/journal.ts'
import { prCommentsRouter } from './routes/pr-comments.ts'
import { reviewRouter } from './routes/review.ts'
import { runFilesRouter } from './routes/run-files.ts'
import { scopesRouter } from './routes/scopes.ts'
import { sendRouter } from './routes/send.ts'
import { sessionsRouter } from './routes/sessions.ts'
import { settingsRouter } from './routes/settings.ts'
import { worktreesRouter } from './routes/worktrees.ts'
import { localOnly } from './security.ts'
import { webAppRouter } from './web-app.ts'
import { SseRegistry } from './sse.ts'
import { Store } from './store/index.ts'
import type { StoreOptions } from './store/index.ts'
import { StoreWatcher } from './watcher.ts'
import type { WatcherOptions } from './watcher.ts'

function statusOf(err: unknown): number {
  if (err && typeof err === 'object') {
    for (const key of ['status', 'statusCode'] as const) {
      const value = (err as Record<string, unknown>)[key]
      if (typeof value === 'number' && value >= 400 && value <= 599) return value
    }
  }
  return 500
}

/**
 * Every error thrown or rejected inside a route ends up here (Express 5 forwards rejected
 * promises) and is answered as an `ApiError` JSON body. Throw an `Error` with a numeric
 * `status` (or `statusCode`) property to pick the HTTP status; an optional `reason` string
 * property is copied into the body.
 */
const errorHandler: ErrorRequestHandler = (err: unknown, _req: Request, res: Response, _next) => {
  const status = statusOf(err)
  const message = err instanceof Error ? err.message : String(err)
  const body: ApiError = { error: status === 500 ? 'internal server error' : message }
  const reason = err && typeof err === 'object' ? (err as { reason?: unknown }).reason : undefined
  if (typeof reason === 'string') body.reason = reason
  if (status === 500) console.error(err)
  if (res.headersSent) {
    res.end()
    return
  }
  res.status(status).json(body)
}

/** Everything a running app owns; `closeApp` tears it down. */
export interface AppServices {
  config: Config
  store: Store
  bus: StoreEventBus
  watcher: StoreWatcher
  sse: SseRegistry
}

/** Test hooks: quicker watchers and tree debounce. */
export interface AppOverrides {
  watcher?: WatcherOptions
  trees?: StoreOptions['trees']
  scopes?: StoreOptions['scopes']
  log?: (message: string) => void
  /** The `gh` runner behind the GitHub routes (default: the real CLI). */
  gh?: GhRunner
}

export function createApp(config: Config, overrides: AppOverrides = {}): Express {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', localOnly(config.dashboardUrl))
  app.use(express.json({ limit: '5mb' }))

  const bus = new StoreEventBus()
  const store = new Store(config.home, { bus, ...(overrides.trees ? { trees: overrides.trees } : {}), ...(overrides.scopes ? { scopes: overrides.scopes } : {}), ...(overrides.log ? { log: overrides.log } : {}) })
  const watcher = new StoreWatcher(store, bus, { ...(overrides.log ? { log: overrides.log } : {}), ...overrides.watcher })
  const sse = new SseRegistry()
  const services: AppServices = { config, store, bus, watcher, sse }
  app.locals.services = services
  // The tree cache is only correct while the repos are watched, so watching starts with the app.
  watcher.start()

  const api = express.Router()
  api.use(healthRouter(config))
  api.use(sessionsRouter(store))
  api.use(filesRouter(store))
  api.use(scopesRouter(store))
  api.use(artifactsRouter(store))
  api.use(runFilesRouter(store))
  api.use(reviewRouter(store))
  api.use(agentRouter(store))
  api.use(prCommentsRouter(store))
  api.use(githubImageRouter())
  api.use(journalRouter(store))
  api.use(blueprintRouter(store))
  api.use(prReviewRouter(store, overrides.gh))
  api.use(settingsRouter(config.home))
  api.use(githubRouter({ home: config.home, store, ...(overrides.gh ? { gh: overrides.gh } : {}) }))
  api.use(worktreesRouter(config.home, store, bus))
  api.use(sendRouter({ store, dashboardUrl: config.dashboardUrl }))
  api.use(eventsRouter({ bus, watcher, sse }))
  app.use('/api', api)

  app.use('/api', (req: Request, res: Response) => {
    const body: ApiError = { error: `no route for ${req.method} ${req.originalUrl}` }
    res.status(404).json(body)
  })
  if (config.webDir !== null) app.use(localOnly(config.dashboardUrl), webAppRouter(config.webDir))
  app.use(errorHandler)
  return app
}

export function appServices(app: Express): AppServices {
  const services = app.locals.services as AppServices | undefined
  if (!services) throw new Error('app was not created by createApp')
  return services
}

/** Ends open SSE streams, stops the watchers and the tree cache. */
export async function closeApp(app: Express): Promise<void> {
  const { sse, watcher, store } = appServices(app)
  sse.closeAll()
  await watcher.close()
  store.close()
}
