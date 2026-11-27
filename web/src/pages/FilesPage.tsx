import { currentProposal, reportMatchesTree, effectiveVerdict, nextUnreviewedFile, type Scope, type TreeFile } from '@scout/shared'
import { FileCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ViewFade } from '@/components/common/ViewFade'
import { EmptyState } from '@/components/common/EmptyState'
import { ReportNotice } from '@/components/prreview/ReportNotice'
import { ChangesBottomBar } from '@/components/changes/ChangesBottomBar'
import { ChangesToolbar } from '@/components/changes/ChangesToolbar'
import { DiagramPane } from '@/components/blueprint/DiagramPane'
import { CardDeck } from '@/components/diff/CardDeck'
import { useDeckKeys } from '@/components/diff/useDeckKeys'
import { useFileUrlSync } from '@/components/diff/useFileUrlSync'
import { clearVerdictUndo, undoLastVerdict } from '@/components/diff/useVerdictAction'
import { FileFilterBar } from '@/components/files/FileFilterBar'
import { FileGrid } from '@/components/files/FileGrid'
import { useFileFilter } from '@/components/files/useFileFilter'
import { Button } from '@/components/ui/button'
import { FilesRailSection } from '@/components/files/FilesRailSection'
import { ReviewComplete } from '@/components/files/ReviewComplete'
import { CommitTimeline } from '@/components/timeline/CommitTimeline'
import { useCommits, useScopeTree } from '@/lib/hooks'
import { BLUEPRINT_FILE_PARAM, BLUEPRINT_SELECTION_PARAM } from '@/lib/blueprint'
import { changesModeOf, rememberChangesMode } from '@/lib/changes-mode'
import { MODE_PARAM, type ChangesMode } from '@/lib/mode'
import { fileRoute, sessionFilesRoute } from '@/lib/paths'
import { indexByPath, parseScope, resolveScope, SCOPE_PARAM, searchString, stepScope, withScope, type ScopeReview } from '@/lib/scope'
import { useCodeReviewDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { useHotkeys } from '@/lib/useHotkeys'
import { toggleJournalInline } from '@/lib/journal-prefs'
import { useMergesHidden } from '@/lib/useMergesHidden'
import { useReview } from '@/state/review-context'

/** The last non-null value seen (a scope's files stay on screen while the next scope loads). */
function useLastValue<T>(value: T | null): T | null {
  const [kept, setKept] = useState(value)
  if (value !== null && value !== kept) setKept(value)
  return value ?? kept
}

export function FilesPage() {
  const { sessionId } = useSessionContext()
  const detail = useCodeReviewDetail()
  const { state, dispatch } = useReview()
  const params = useParams()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [mergesHidden, toggleMerges] = useMergesHidden()
  const splat = params['*'] ?? ''
  // The view: an explicit `?mode=`, a file in the path, else the one last used in this session, else the Diagram.
  const mode = changesModeOf(searchParams, splat, sessionId)
  const search = searchString(searchParams)
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null)
  const [groupsSlot, setGroupsSlot] = useState<HTMLElement | null>(null)
  // The full diff: the live tree, where verdicts live. A file that disappears from it simply vanishes.
  const fullFiles = detail.tree.files
  const fullByPath = useMemo(() => indexByPath(fullFiles), [fullFiles])
  // The scope (`?commit=`): a commit the loaded list knows, or the uncommitted changes; else the full diff.
  const commitsState = useCommits(sessionId)
  const scopeParam = parseScope(searchParams.get(SCOPE_PARAM))
  const scope = resolveScope(scopeParam, commitsState.commits)
  const scopeTree = useScopeTree(sessionId, scope)
  const scopeFiles = useLastValue(scopeTree.tree?.files ?? null)
  const scopeReady = scope === null || scopeTree.tree !== null
  const files = scope === null ? fullFiles : (scopeFiles ?? fullFiles)
  const urlFile = files.find((file) => file.path === splat) ?? null
  const urlPath = urlFile?.path ?? null
  const stateFile = state.review.ui.currentFile
  const statePath = stateFile !== null && files.some((file) => file.path === stateFile) ? stateFile : null
  // One set of filters for Swipe, Grid and the tree; in the card modes the open file stays listed after its verdict moves it out.
  const fileFilter = useFileFilter(files, fullFiles, mode === 'swipe' ? urlPath : null)
  const visible = fileFilter.visible
  const first = files[0]

  // The undo belongs to this page: leaving it drops the toast.
  useEffect(() => clearVerdictUndo, [])

  useEffect(() => rememberChangesMode(sessionId, mode), [sessionId, mode])

  // A scope the commit list cannot serve (a sha no longer in range): back to the full diff.
  useEffect(() => {
    if (scopeParam === null || scope !== null) return
    navigate({ pathname: location.pathname, search: searchString(withScope(searchParams, null)) }, { replace: true })
  }, [scopeParam, scope, navigate, location.pathname, searchParams])

  // The URL and the review's current file follow each other.
  useFileUrlSync(mode === 'diagram' ? null : urlPath, statePath, (path) => navigate({ pathname: fileRoute(sessionId, path), search }, { replace: true }))

  // Viewed is tracked by path, for files the full diff knows.
  useEffect(() => {
    if (urlPath !== null && mode === 'swipe' && fullByPath.has(urlPath)) dispatch({ type: 'MARK_VIEWED', path: urlPath })
  }, [urlPath, mode, dispatch, fullByPath])

  useEffect(() => {
    if (mode !== 'diagram' && state.review.ui.mode !== mode) dispatch({ type: 'SET_MODE', mode })
  }, [mode, state.review.ui.mode, dispatch])

  // Nothing left to review: the view gives way to the end panel, only in the full-diff view (a
  // scope's end is not the review's) and only while that holds (a file the agent changed since
  // comes back as unreviewed). Any `GO_TO` (a step, the tree, "Back to files") leaves it.
  const proposalsPending = detail.manifest.kind === 'pr-review' && (!detail.prReview || detail.prReview.findings.some((f) => !reportMatchesTree(detail.prReview!, detail.tree) || currentProposal(detail.prReview!, f, state.review).verdict === 'none'))
  const ended = mode !== 'diagram' && !proposalsPending && state.atEnd && scope === null && nextUnreviewedFile(state.review, fullFiles) === null

  function goTo(path: string) {
    dispatch({ type: 'GO_TO', path })
  }

  /** Switch the scope, keeping the mode and the current file (it is re-resolved once the scope has loaded). */
  function selectScope(next: Scope | null) {
    navigate({ pathname: location.pathname, search: searchString(withScope(searchParams, next)) })
  }

  // In a scope the reducer's own advance (over the full diff) is overridden by the scope's next
  // unreviewed file, judged against the full-diff fingerprints; files it does not know are skipped.
  const scopeReview: ScopeReview | undefined =
    scope === null
      ? undefined
      : {
          scope,
          fullFile: (path) => fullByPath.get(path) ?? null,
          advanceFrom: (path) => {
            const reviewable = files.map((file) => fullByPath.get(file.path)).filter((file): file is TreeFile => file !== undefined)
            const review = { ...state.review, ui: { ...state.review.ui, currentFile: path } }
            dispatch({ type: 'GO_TO', path: nextUnreviewedFile(review, reviewable) ?? path })
          },
        }

  /** The file Grid and File open on: the one in the URL, else the review's current file while it needs a verdict, else the next unreviewed, else the first. */
  function openingFile(): string | null {
    if (urlFile !== null) return urlFile.path
    if (!first) return null
    const current = statePath === null ? undefined : fullByPath.get(statePath)
    const settled = current !== undefined && effectiveVerdict(state.review.files[current.path], current) !== 'none'
    const unreviewed = settled ? nextUnreviewedFile(state.review, fullFiles) : null
    return unreviewed !== null && files.some((file) => file.path === unreviewed) ? unreviewed : (statePath ?? first.path)
  }

  /** A view of the switch: the Diagram has no file in its path, the others go straight to their file (no redirect in between, so the page stays put). */
  function switchMode(next: ChangesMode) {
    const params = new URLSearchParams(searchParams)
    for (const name of [BLUEPRINT_FILE_PARAM, BLUEPRINT_SELECTION_PARAM]) params.delete(name)
    params.set(MODE_PARAM, next)
    const opening = next === 'diagram' ? null : openingFile()
    navigate({ pathname: opening === null ? sessionFilesRoute(sessionId) : fileRoute(sessionId, opening), search: searchString(params) }, { replace: true })
  }

  /** A grid tile: back to the cards, on that file. */
  function openInCards(path: string) {
    const next = new URLSearchParams(searchParams)
    next.set(MODE_PARAM, 'swipe')
    navigate({ pathname: fileRoute(sessionId, path), search: `?${next.toString()}` })
  }

  const { commentFocusToken, setVerdict, hotkeys } = useDeckKeys({ files: visible, current: urlFile, fullByPath, scopeReview, ended, onGoTo: goTo })

  // The Diagram has its own keys (and its cards their own): none of the file view's apply there, the timeline included.
  useHotkeys(
    mode === 'diagram'
      ? {}
      : {
          ...(mode === 'swipe' ? hotkeys : {}),
          prevScope: () => selectScope(stepScope(commitsState.commits, scope, -1, mergesHidden)),
          nextScope: () => selectScope(stepScope(commitsState.commits, scope, 1, mergesHidden)),
          undo: undoLastVerdict,
          // Esc is taken only while a reject waits for its comment; otherwise it belongs to the open sheet.
          ...(state.pendingReject !== null ? { cancel: () => dispatch({ type: 'CANCEL_REJECT' }) } : {}),
          toggleNotes: () => toast.info(toggleJournalInline() ? "Scout's notes shown" : "Scout's notes hidden"),
          toggleMerges: () => toast.info(toggleMerges() ? 'Merge commits hidden' : 'Merge commits shown'),
        },
  )

  // Keep the current file in the URL: the review's own current file while it still needs a verdict
  // (after the last approval it stays on the last file, and a file the agent changed since comes
  // back as unreviewed elsewhere), else the next unreviewed file, else the current one, else the first.
  // The redirect is rendered inside the page's own frame (rail block, toolbar, bottom bar), so nothing blinks out while it happens.
  let redirect: ReactNode = null
  if (mode !== 'diagram' && urlFile === null && first && scopeReady) {
    const opening = openingFile() ?? first.path
    // A file in the path reads as the File view; Grid says so in the URL.
    const target = new URLSearchParams(searchParams)
    for (const name of [BLUEPRINT_FILE_PARAM, BLUEPRINT_SELECTION_PARAM]) target.delete(name)
    if (mode === 'grid') target.set(MODE_PARAM, 'grid')
    redirect = <Navigate to={{ pathname: fileRoute(sessionId, opening), search: searchString(target) }} replace />
  }

  const timeline = (
    <CommitTimeline
      list={commitsState.commits}
      loading={commitsState.loading}
      error={commitsState.error}
      totals={detail.tree.stats}
      selected={scope}
      onSelect={selectScope}
      scopeLoad={scope === null ? undefined : scopeTree}
      hideMerges={mergesHidden}
      disabledReason={mode === 'diagram' ? 'The diagram always shows the full change' : undefined}
    />
  )

  // While a scope loads with no earlier list to show, the current path may be missing: the views tolerate it.
  const currentPath = urlPath ?? splat
  const shared = { files: visible, currentPath, sessionId, onNavigate: goTo, commentFocusToken, scope: scopeReview }

  let content: ReactNode = null
  if (!first) {
    content = (
      <div className="px-8 py-12">
        <EmptyState
          icon={FileCheck}
          title="No files changed"
          description={
            scope === null ? (
              <>
                Nothing differs in the working tree against <code className="font-mono text-ink">{detail.tree.baseRef}</code>.
              </>
            ) : (
              'This commit scope has no file changes.'
            )
          }
        />
      </div>
    )
  } else if (mode === 'diagram') {
    content = <DiagramPane sessionId={sessionId} treeFiles={fullFiles} toolbarSlot={toolbarSlot} groupsSlot={groupsSlot} />
  } else if (visible.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-ink-muted">
        <p>No files match these filters.</p>
        <Button size="sm" onClick={fileFilter.clear}>
          Clear filters
        </Button>
      </div>
    )
  } else if (redirect === null) {
    content = (
      <div className="scroll-stable flex min-h-0 flex-1 flex-col overflow-y-auto bg-paper bg-[radial-gradient(var(--line)_1px,transparent_1.2px)] bg-size-[22px_22px]">
        {mode === 'swipe' && <CardDeck {...shared} />}
        {mode === 'grid' && (
          <div className="mx-auto w-full max-w-[1200px] px-4 py-4 md:px-6">
            <FileGrid files={visible} reviewFiles={fullFiles} currentPath={currentPath} onOpen={openInCards} onApprove={(file) => setVerdict(file, 'approved')} />
          </div>
        )}
      </div>
    )
  }

  return (
    <main className="flex h-[calc(100dvh-var(--shell-h))] min-w-0 flex-col" data-mode={mode} data-scope={scope ?? undefined}>
      {mode !== 'diagram' && <FilesRailSection files={visible} reviewFiles={fullFiles} currentPath={urlPath} onSelect={goTo} />}
      <ReportNotice />
      <ChangesToolbar mode={mode} onMode={switchMode} slotRef={setToolbarSlot} filters={first ? <FileFilterBar state={fileFilter} /> : null} />
      <ViewFade view={mode} className="flex min-h-0 flex-1 flex-col">
        {redirect}
        {ended && first ? (
          <ReviewComplete sessionId={sessionId} copyOnly={detail.manifest.kind === 'pr-review'} detail={detail} onBack={() => goTo(currentPath)}>
            {content}
          </ReviewComplete>
        ) : (
          content
        )}
      </ViewFade>
      <ChangesBottomBar timeline={timeline} groupsRef={mode === 'diagram' ? setGroupsSlot : null} />
    </main>
  )
}
