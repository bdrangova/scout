import { useNavigate, useSearchParams } from 'react-router'
import { ListPageHeader } from '@/components/common/ListPageHeader'
import { useAppShell } from '@/components/shell/app-shell-context'
import { useRefreshOnSettingsSaved } from '@/components/shell/useRefreshOnSettingsSaved'
import { ArchivedList } from '@/components/sessions/ArchivedList'
import { ErrorState, ListNote, LoadingState } from '@/components/sessions/SessionListStates'
import { SessionsBar } from '@/components/sessions/SessionsBar'
import { Notice } from '@/components/ui/notice'
import { Button } from '@/components/ui/button'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { WorkListRow } from '@/components/worktrees/WorkListRow'
import { NoFoldersState } from '@/components/worktrees/WorktreeStates'
import { useWork } from '@/hooks/useWork'
import { useDocumentTitle, PAGE_TAB_TITLE } from '@/lib/document-title'
import { otherKindRoute } from '@/lib/paths'
import { useHotkeys } from '@/lib/useHotkeys'
import { matchesWorkFilter, matchesWorkSearch, parseWorkFilter, WORK_FILTERS } from '@/lib/work'

/** `/`: Work. One row per piece of work (a repository and branch) with the sessions that hang off it as chips; the main checkouts are pinned first. The filter and the search are in the URL. */
export function WorkPage() {
  const work = useWork()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const openSettings = useAppShell()?.openSettings
  useDocumentTitle(PAGE_TAB_TITLE.work)
  useRefreshOnSettingsSaved(work.refresh)
  useHotkeys({ toggleKind: () => navigate(otherKindRoute('work')) })

  const filter = parseWorkFilter(params.get('filter'))
  const query = params.get('q') ?? ''
  function setParam(name: 'filter' | 'q', value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === '' || (name === 'filter' && value === 'all')) next.delete(name)
        else next.set(name, value)
        return next
      },
      { replace: true },
    )
  }

  const archivedView = filter === 'archived'
  const visible = work.rows.filter((row) => matchesWorkFilter(row, filter) && matchesWorkSearch(row, query))
  const folders = work.data?.folders ?? []
  const searching = query.trim() !== ''

  return (
    <div data-page="work" className="flex min-h-screen flex-col">
      <SessionsBar />

      <main className="flex flex-1 flex-col px-6 pt-7 pb-14">
        <div className="mx-auto flex w-full max-w-[1300px] flex-col gap-[18px]">
          <ListPageHeader
            title="Work"
            start={
              <Segmented variant="pills" aria-label="Work filter">
                {WORK_FILTERS.map((option) => (
                  <SegmentedItem key={option.id} pressed={filter === option.id} count={work.counts[option.id]} reserveCount onClick={() => setParam('filter', option.id)}>{option.label}</SegmentedItem>
                ))}
              </Segmented>
            }
            refresh={{ busy: work.busy, label: 'Refresh work', onClick: work.refresh }}
            search={{ query, onQuery: (value) => setParam('q', value), label: 'Search work', placeholder: 'Search work…', title: 'Search by title, ticket, branch, folder or author' }}
          />

          {work.error ? (
            <ErrorState message={`Couldn't load the work: ${work.error.message}`} onRetry={work.refresh} />
          ) : archivedView ? (
            <ArchivedList
              items={work.archived.filter((item) => matchesWorkSearch({ search: `${item.title} ${item.repo.branch ?? ''} ${item.tickets.map((ticket) => ticket.key).join(' ')}`.toLowerCase() }, query))}
              emptyMessage={searching ? 'No archived sessions match your search.' : undefined}
              error={work.archivedError}
              onUnarchive={work.unarchive}
              onDeleted={work.hideArchived}
              reload={work.reloadArchived}
            />
          ) : work.loading ? (
            <LoadingState label="Loading work…" rows={5} />
          ) : (
            <>
              {work.data?.errors.map((entry) => <Notice key={entry.folder} tone="warn" className="self-start">Can't read {entry.folder}: {entry.error}</Notice>)}
              {folders.length === 0 && work.rows.length === 0 ? (
                <NoFoldersState onOpenSettings={() => openSettings?.()} />
              ) : (
                <>
                  {folders.length === 0 && (
                    <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      No worktree folders yet: only work with a session shows here.
                      <Button variant="link" onClick={() => openSettings?.()} className="text-xs">Add folders in Settings</Button>
                    </p>
                  )}
                  <ul aria-label="Work" className="m-0 flex list-none flex-col gap-3 p-0">
                    {visible.map((row) => <WorkListRow key={row.key} row={row} onDisposed={work.refresh} />)}
                    {visible.length === 0 && <ListNote>{searching ? 'No work matches your search.' : filter === 'needs-me' ? 'Nothing needs you right now.' : filter === 'development' ? 'No development work yet.' : filter === 'tests' ? 'No test runs yet.' : filter === 'pr-reviews' ? 'No PR reviews yet.' : filter === 'merged' ? 'No merged work. Merged PRs show here, ready to clean up.' : 'No work yet.'}</ListNote>}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
