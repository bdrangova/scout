import { Navigate, RouterProvider, createBrowserRouter } from 'react-router'
import { DiffWorkerProvider } from './components/diff/DiffWorkerProvider'
import { AppShell } from './components/shell/AppShell'
import { SessionIndexRedirect } from './components/layout/SessionIndexRedirect'
import { TestRunIndexRedirect } from './components/layout/TestRunIndexRedirect'
import { Toaster } from './components/ui/sonner'
import { BlueprintRedirect } from './pages/BlueprintRedirect'
import { EvidencePage } from './pages/EvidencePage'
import { ExtrasRedirect } from './pages/ExtrasRedirect'
import { FilesPage } from './pages/FilesPage'
import { InboxPage } from './pages/InboxPage'
import { JournalRedirect } from './pages/JournalRedirect'
import { NotFoundPage } from './pages/NotFoundPage'
import { PendingPrPage } from './pages/PendingPrPage'
import { PrSummaryPage } from './pages/PrSummaryPage'
import { SessionLayout } from './pages/SessionLayout'
import { SpecPage } from './pages/SpecPage'
import { SubmitRedirect } from './pages/SubmitRedirect'
import { WorkPage } from './pages/WorkPage'
import { WorktreeDetailPage } from './pages/WorktreeDetailPage'
import { TestRunLayout } from './pages/TestRunLayout'
import { ReviewPage } from './pages/testrun/ReviewPage'
import { RunPageRedirect } from './pages/testrun/RunPageRedirect'

// Web routes from the contract: `/` (Work: every piece of work with its sessions; `?filter=needs-me|tests|archived`, `?q=`), `/s/:id/files`, `/s/:id/files/*path`,
// `/s/:id/evidence/*path?`, `/s/:id/spec` (every document: tickets, spec, extras, the agent's session notes; `?mode=grid`, `?doc=`).
// `/s/:id/files` is the Changes page (`?mode=diagram|grid|swipe`); the old `/s/:id/blueprint` redirects to its Diagram view.
// Send is a sheet over any page (`?send=1`): the old `/s/:id/submit` redirects to Changes with it open; `/s/:id/extras` and `/s/:id/journal` redirect to Spec.
// A PR review also has `/s/:id/summary` (only while it has a summary; no longer where it opens: sessions land on Changes).
// `/s/:id` itself redirects to the step the review should open on (lib/landing-section.ts).
// Inbox: `/pr` (other people's PRs waiting for you), `/pr/p/:id` (a not-started review; becomes `/s/:id` once started).
// Test runs: `/t/:id/review[/:scenarioId]` (the one page: `?mode=grid`, `?details=<section>` Run details, `?send=1` Send); `/t/:id` and the old
// `overview|gaps|data-setup|logs|submit` pages redirect to it with the matching sheet open. The old lists redirect
// to Work: `/d` and `/w` to `/`, `/t` to `/?filter=tests`.
// Work items: `/w/:id` (a worktree: its Start menu and sessions).
// All of them sit in `AppShell` (the app sidebar on the left, the optional Agent dock on the right).
// `/__kit` is the dev-only primitives gallery (web/src/pages/KitPage.tsx).
const router = createBrowserRouter([
  {
    // Every page sits in the app shell: sidebar, page, optional Agent dock.
    Component: AppShell,
    children: [
      { path: '/', Component: WorkPage },
      { path: '/w', element: <Navigate to="/" replace /> },
      { path: '/d', element: <Navigate to="/" replace /> },
      { path: '/w/:id', Component: WorktreeDetailPage },
      { path: '/pr', Component: InboxPage },
      { path: '/pr/p/:id', Component: PendingPrPage },
      { path: '*', Component: NotFoundPage },
      { path: '/t', element: <Navigate to="/?filter=tests" replace /> },
      ...(import.meta.env.DEV
        ? [{ path: '/__kit', HydrateFallback: () => null, lazy: async () => ({ Component: (await import('./pages/KitPage')).KitPage }) }]
        : []),
      {
        path: '/s/:id',
        Component: SessionLayout,
        children: [
          { index: true, Component: SessionIndexRedirect },
          { path: 'summary', Component: PrSummaryPage },
          { path: 'files', Component: FilesPage },
          { path: 'files/*', Component: FilesPage },
          { path: 'evidence', Component: EvidencePage },
          { path: 'evidence/*', Component: EvidencePage },
          { path: 'spec', Component: SpecPage },
          { path: 'extras', Component: ExtrasRedirect },
          { path: 'journal', Component: JournalRedirect },
          { path: 'blueprint', Component: BlueprintRedirect },
          { path: 'submit', Component: SubmitRedirect },
        ],
      },
      {
        path: '/t/:id',
        Component: TestRunLayout,
        children: [
          { index: true, Component: TestRunIndexRedirect },
          { path: 'review', Component: ReviewPage },
          { path: 'review/:scenarioId', Component: ReviewPage },
          { path: 'overview', element: <RunPageRedirect page="overview" /> },
          { path: 'gaps', element: <RunPageRedirect page="gaps" /> },
          { path: 'data-setup', element: <RunPageRedirect page="data-setup" /> },
          { path: 'logs', element: <RunPageRedirect page="logs" /> },
          { path: 'submit', element: <RunPageRedirect page="submit" /> },
        ],
      },
    ],
  },
])

export function App() {
  return (
    <DiffWorkerProvider>
      <RouterProvider router={router} />
      <Toaster position="bottom-center" />
    </DiffWorkerProvider>
  )
}
