function isEditable(element: EventTarget | null): boolean {
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable) return true
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * True when a key press should be left to a text field instead of a page hotkey. A listener on
 * `window` sees an event from inside a shadow root (the diff viewer) retargeted to the shadow host,
 * so when the event's `composedPath` is given every element on it is checked, not just `target`.
 */
export function isTypingTarget(target: EventTarget | null, path: readonly EventTarget[] = []): boolean {
  return isEditable(target) || path.some(isEditable)
}

export interface HotkeyEntry {
  keys: string[]
  description: string
}

export interface HotkeyGroup {
  title: 'Navigation' | 'Verdicts' | 'Tabs' | 'Views' | 'Compare' | 'Video'
  entries: HotkeyEntry[]
}

/** Which shortcut list to show: the list pages' (Work, Inbox, a work item), or the open session's by kind. */
export type HotkeyScope = 'app' | 'code-review' | 'pr-review' | 'test-run'

/** What every page has: the Scout menu or app sidebar (`W`), the Agent dock, the two help dialogs. */
function sharedNavigation(w: string): HotkeyEntry[] {
  return [
    { keys: ['W'], description: w },
    { keys: ['E'], description: 'Show / hide the Agent dock' },
    { keys: ['Ctrl', '?'], description: 'Show keyboard shortcuts' },
    { keys: ['?'], description: 'Show skills' },
  ]
}

const SESSION_W = 'Open the Scout menu (Work, Inbox)'

function verdictKeys(item: string): HotkeyEntry[] {
  return [
    { keys: ['A'], description: `Approve the ${item}; again to clear` },
    { keys: ['X', 'R'], description: `Reject the ${item} with a comment; again to clear` },
    { keys: ['C'], description: 'Write a comment' },
    { keys: ['Z'], description: 'Undo the last verdict' },
    { keys: ['⌘', 'Enter'], description: 'Add the comment' },
    { keys: ['Esc'], description: 'Cancel a pending reject; close a sheet' },
  ]
}

const VIDEO_KEYS: HotkeyGroup = {
  title: 'Video',
  entries: [
    { keys: ['Space'], description: 'Play / pause' },
    { keys: ['M'], description: 'Comment at the current time' },
  ],
}

/** The Tabs group: `1-n` jump to the visible tabs (none for a test run, which has one page). */
function tabsGroup(tabLabels: readonly string[]): HotkeyGroup[] {
  if (tabLabels.length < 2) return []
  return [{ title: 'Tabs', entries: [{ keys: ['1', '…', String(tabLabels.length)], description: `Jump to ${tabLabels.join(', ')}` }] }]
}

/** The list pages: Work, Inbox, a work item, a not-started PR review. */
function appGroups(): readonly HotkeyGroup[] {
  return [
    {
      title: 'Navigation',
      entries: [{ keys: ['T'], description: 'Switch between Work and Inbox' }, { keys: ['B'], description: 'Show / hide the sidebar' }, ...sharedNavigation('Show / hide the sidebar (same as B)')],
    },
  ]
}

/** A development session or a PR review: the Changes page's keys, the Spec / Evidence / Findings views, the verdicts. */
function reviewGroups(scope: 'code-review' | 'pr-review', tabLabels: readonly string[]): readonly HotkeyGroup[] {
  const pr = scope === 'pr-review'
  return [
    {
      title: 'Navigation',
      entries: [
        { keys: ['←', '→'], description: pr ? 'Previous / next file, finding or document' : 'Previous / next file, document or capture' },
        { keys: ['[', ']'], description: 'Previous / next commit (Grid and File)' },
        { keys: ['H'], description: 'Show / hide merge commits (Grid and File)' },
        { keys: ['B'], description: 'Show / hide the sidebar' },
        { keys: ['S', '4'], description: pr ? 'Open / close the Copy review comments sheet' : 'Open / close the Send sheet' },
        ...sharedNavigation(SESSION_W),
      ],
    },
    { title: 'Verdicts', entries: verdictKeys(pr ? 'file or suggested comment' : 'file') },
    ...tabsGroup(tabLabels),
    {
      title: 'Views',
      entries: [
        { keys: ['D'], description: 'Changes: Diagram' },
        { keys: ['G'], description: pr ? 'Grid; again to go back (Changes, Summary, Findings)' : 'Grid; again to go back (Changes, Spec, Evidence)' },
        { keys: ['F'], description: pr ? 'File (Changes) or Full (Summary, Findings)' : 'File (Changes) or Full (Spec, Evidence)' },
        { keys: ['V'], description: 'Diagram: select files' },
        { keys: ['N'], description: "Show / hide Scout's notes in the diff" },
      ],
    },
    VIDEO_KEYS,
  ]
}

/** A test run's one page, Review: scenarios with their evidence, Grid | Full, the compare modes of a before / after step. */
function testRunGroups(): readonly HotkeyGroup[] {
  return [
    {
      title: 'Navigation',
      entries: [
        { keys: ['J', 'K'], description: 'Next / previous scenario (also ↓ ↑)' },
        { keys: ['←', '→'], description: 'Previous / next evidence' },
        { keys: ['B'], description: 'Show / hide the sidebar' },
        { keys: ['S', '4'], description: 'Open / close the Send sheet' },
        ...sharedNavigation(SESSION_W),
      ],
    },
    { title: 'Verdicts', entries: verdictKeys('scenario') },
    {
      title: 'Views',
      entries: [
        { keys: ['G'], description: 'Grid; again to go back' },
        { keys: ['F'], description: 'Full: one scenario large' },
      ],
    },
    {
      title: 'Compare',
      entries: [
        { keys: ['1'], description: 'Before / after side by side' },
        { keys: ['2'], description: 'Wipe: drag the divider' },
        { keys: ['3'], description: 'Blink: one image at a time' },
        { keys: ['B'], description: 'In Blink: flip before / after' },
      ],
    },
    { title: 'Video', entries: [{ keys: ['Space'], description: 'Play / pause' }] },
  ]
}

/** The shortcut list of a page: `tabLabels` are the session's tabs in order (the `1-n` keys); ignored by the list pages and a test run. */
export function hotkeyGroupsFor(scope: HotkeyScope, tabLabels: readonly string[] = []): readonly HotkeyGroup[] {
  if (scope === 'app') return appGroups()
  if (scope === 'test-run') return testRunGroups()
  return reviewGroups(scope, tabLabels)
}
