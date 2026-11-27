# Blueprint

A UML-style diagram of a session's change that the reviewer walks through: packages (folders) first, then file boxes listing the declarations the diff touched, with "extends" and "leans on" arrows. Scout computes all of it from the code and the diff: no agent, no skill. Since the UX step 2a the Blueprint is the **Diagram view of the Changes tab** (Changes has Diagram | Grid | File views of the same files); there is no Blueprint tab, and `/s/:id/blueprint` redirects to `/s/:id/files?mode=diagram`, keeping `view` and `at` (an old `?file=` opens that file in the File view; `?file=` with `?sel=` stays on the diagram). The diagram is the map to walk through first, and the default for a session never opened before.

Decisions (user, 2026-11-13):
- No agent judgement: packages are plain folders (no named groups).
- Free-form canvas: pan, zoom, drag boxes; the arrangement is saved per session and per diagram.
- Tab order (2026-11-21, step 2b): Spec, Changes, Evidence plus the bar's Send button and sheet (a PR review: Summary, Changes, Findings); before that Spec, Extras, Evidence, Changes, Submit, and before that Spec, Extras, Evidence, Blueprint, Files, Submit. Extras and the Journal are documents of Spec, Submit is the Send sheet; `/s/:id/journal` and `/s/:id/submit` redirect.
- Clicking a file box opens that file in the Changes page's File view (2026-11-21; before, the cards opened over the diagram on a dark scrim). The picked files' "View all" is the one case that still opens the cards over the diagram (see Interactions). The File view knows nothing of the diagram: there is no diagram-limited file list and no way-back line there, and a leftover `?bp=` in an old link is ignored.
- Boxes carry their review state as a wash over the whole box. A file: green = approved, red = rejected, grey = open comments but no verdict. A package or group gets no wash until every file in it has a verdict; then red when any file is rejected, else green (2026-11-13: comments alone no longer colour a package, and the dashed border on commented boxes is gone). Open comments also show as a count chip on the box.
- The rail outline of packages folds per package and all at once, filters by name, and follows the rail-wide "only commented" switch (packages holding files with open comments). Fold state is not saved.
- Development and PR-review sessions; not test runs. JS / JSX / TS / TSX get members and arrows; other files are plain boxes.
- Prototype this came from: `design/review-explore/` (Blueprint view).

## Interactions

Decisions (user, 2026-11-13). Three things on the Diagram view, in folder and group views alike:

- **Opening a file** (2026-11-21): a plain click on a file box (its header, or a declaration row, which opens at that line) opens that file in the File view (`/s/:id/files/<path>?mode=swipe`); the diagram's `at` / `view` stay in the URL, so `D` or the Diagram button returns to the same diagram (zoom, pan and arrangement are saved per diagram). Package and group boxes still open their diagram. Ctrl / Cmd + click does nothing special.
- **Cards over the diagram** (only for "View all" of the picked files): the same deck the File view shows, stacked (the current card with the next ones behind it), straight on a flat dark scrim over the diagram, with no window or frame around the cards (no shadow, no blur): drag or buttons or A / X to approve or reject, arrows and arrow keys to move, C to comment, unified / split, Scout's notes, line comments, and the position "3 / 12". It is the real review state. A slim label names "N selected files". Deciding a card moves on to the next one and does not close; after the last one the deck stays on it. Close with a click on the scrim, Esc, or the corner button; the diagram is exactly as it was (same pan and zoom, select mode and picks) and the boxes show their new washes. While the cards are open the canvas does not pan or zoom and ignores its keys (Esc, 0, S), and the page's view keys (D, G, F) wait; the card keys work, and typing in a comment box does not trigger them. The URL carries `?file=<path>&sel=<key>` (opening adds a history entry, moving between cards replaces it, closing removes both, Back closes) so a reload reopens the same card; an unknown file, unreadable picks or a `?file=` without `?sel=` just drop the parameters.
- **Select mode**: a "Select" pill in the floating canvas toolbar, or the `V` key, or Shift + click on a box. Esc leaves it (Esc closes the cards first, then leaves select mode, then goes up a level). In select mode boxes are not draggable and a click anywhere on a box picks or unpicks it instead of opening anything; panning and zooming still work. A package or group box picks all the files inside it and shows a minus when only some are picked. Picked boxes get a thick outline and a filled check badge on the top-left corner, the others are dimmed and show an empty checkbox, so it is obvious what can be picked. The picks are kept while you move between diagrams, so files can be collected across packages, and forgotten when select mode ends. They are not in the URL.
- **Action bar**: only in select mode, pinned to the bottom centre of the canvas, clear of the canvas toolbar at its top right. "N selected" (files, not boxes), then View all, Approve all, Select all (every file of the diagram on screen, added to the picks), Deselect all and Done. View all, Approve all and Deselect all are off at zero.
  - *View all* opens the cards over the diagram for exactly the picked files, in the diagram's reading order for the ones on this diagram and then the rest by path. The URL adds `&sel=<key>` next to `?file=`; the list itself is saved in sessionStorage under `scout:bp-sel:<sessionId>:<key>`. If the key cannot be read (a new tab, cleared storage) or none of its files are in the change any more, the cards are not opened and the parameters are dropped. Select mode and the picks are still there when the cards close.
  - *Approve all* approves every picked file that is not approved yet (rejected ones become approved) with no confirmation, then clears the picks and says "Approved N files" with an Undo for about four seconds; Undo puts every file back to the verdict it had. Select mode stays on.
- **Choosing the arrows** (user, 2026-11-16): the legend's "extends" and "leans on" entries are switches (2026-11-21: the legend sits behind a "?" on the canvas toolbar, in a popover that stays open while its switches are used). Switching one off hides that kind of arrow and nothing else: the boxes keep their places (the automatic layout still reads every link), and hovering a box only lights up the arrows still shown. An arrow between two packages counts as "extends" when any link behind it is an inheritance link, so it goes with that switch. The choice is remembered per session in the browser (localStorage, both kinds on by default), not in the saved layout.
- **Hiding boxes** (user, 2026-11-16, for big boards mixing groups and many loose files): switches in the legend popover, looking like the arrow switches (an icon and a word, struck through when off). *Approved* hides every box that is fully approved (a package only once all its files are). *Files* hides the loose file boxes and leaves the packages or groups; offered only where a diagram has both. *Only unlinked* (user, same day: "if it's clicked show only unlinked") is a filter rather than a show/hide entry: on, it leaves only the boxes no arrow touches, of either kind and whatever the arrow switches say; offered only where the diagram has arrows and some box without any. Hidden boxes keep their place, so the rest of the board does not move and showing them again restores it exactly; their arrows are hidden with them; Fit frames what is left; "Select all" picks only what is shown; the number hidden is the tooltip of that part of the legend. The box a diagram is drawn around is never hidden. The cards opened from a box still step through every file of the diagram, hidden or not (otherwise approving a card with "Approved" on would pull it out from under the reviewer). Remembered per session in the browser, nothing hidden by default.

## Contract (`shared/src/schemas/blueprint.ts`, `shared/src/blueprint/ids.ts`)

- `Blueprint { fingerprint, files: BlueprintFile[] }`, one `BlueprintFile { path, kind, analyzed, members[], imports[], extends[] }` per file of the full working tree. `imports` / `extends` only name other changed files.
- `BlueprintLayout` = `review/blueprint.json` (`BLUEPRINT_LAYOUT_FILE`), dashboard-owned: `diagrams[diagramId] = { positions[boxKey] = {x,y}, viewport? }`.
- Ids: diagram `pkg:<dir>` (`pkg:` = whole change) or `around:<path>`; box `dir:<dir>` or `file:<path>` (`blueprintDiagramId`, `parseBlueprintDiagramId`, `blueprintBoxKey`, `parseBlueprintBoxKey`).
- Event `blueprint-layout.updated { sessionId }` when the layout file changes on disk (not for the server's own writes).

## API

| Route | Response |
|---|---|
| `GET /api/sessions/:id/blueprint` | `BlueprintResponse` (`{ blueprint: null }` for a test run). Cached per session by `WorkingTree.fingerprint`. |
| `GET /api/sessions/:id/blueprint/layout` | `BlueprintLayoutResponse` |
| `PUT /api/sessions/:id/blueprint/layout` | body `PutBlueprintLayoutRequest { diagram, layout \| null }`: replaces that one diagram (null removes it); `PutBlueprintLayoutResponse { updatedAt }`. No conflict errors: last write per diagram wins. |

## Pure helpers (`shared/src/blueprint/`, browser-safe, re-exported from `shared/src/index.ts`)

```ts
// tree.ts
interface BlueprintPackage { dir: string; name: string; packages: BlueprintPackage[]; files: string[]; allFiles: string[] }
buildBlueprintTree(paths: string[]): BlueprintPackage            // root has dir ''
findBlueprintPackage(root: BlueprintPackage, dir: string): BlueprintPackage | null

// model.ts
interface BlueprintBox { key: string; ref: BlueprintBoxRef; name: string; files: string[]; layer: number;
  usedByOutside: number; extendedByOutside: number; usesOutside: number }
interface BlueprintArrow { from: string; to: string; count: number; extends: boolean }   // from = the dependent box, to = what it leans on
interface BlueprintDiagram { id: string; ref: BlueprintDiagramRef; title: string; boxes: BlueprintBox[]; arrows: BlueprintArrow[]; center: string | null }
buildBlueprintDiagram(blueprint: Blueprint, root: BlueprintPackage, ref: BlueprintDiagramRef): BlueprintDiagram | null
blueprintDiagramFiles(diagram: BlueprintDiagram): string[]

// layout.ts
layoutBlueprint(diagram: BlueprintDiagram, sizes: Record<string, { w: number; h: number }>,
  options: { maxRowWidth: number; gapX?: number; gapY?: number }): Record<string, BlueprintPoint>
```

Rules:
- **Tree**: folders of the changed paths. A folder with one sub-package and at most 2 files of its own merges with it (`name` becomes `a/b`, `dir` the deeper one; its own files stay as direct files). A folder holding 2 files or fewer in total dissolves into its parent. A folder holding 14 files or fewer in total is flat (every file direct, no sub-packages). `dir` is always the real folder path; `name` is relative to the parent package. The root skips leading single-folder chains the same way (its `dir` stays `''`).
- **Diagram for a package**: one box per sub-package and per direct file. Arrows aggregate file-level imports between two different boxes (`count` = number of file-level links, `extends` if any of them is an inheritance link). Links to changed files outside the diagram are only counted on the box (`usedByOutside`, `extendedByOutside`, `usesOutside`).
- **Diagram around a file**: boxes = the files it imports, the file itself (`center`), and the files that import it (those that extend it first, then by path). Only arrows touching the centre.
- **Layers**: `layer` 0 = leans on no other box in the diagram, otherwise 1 + the deepest layer it leans on (cycles broken by ignoring the edge that closes them); `-1` = no arrows at all in this diagram. Around a file: imports 0, centre 1, importers 2.
- **Reading order** (`boxes` order, and `blueprintDiagramFiles`): by layer ascending (unlinked last), within a layer by position under what it leans on, then by path. `blueprintDiagramFiles` returns the direct file boxes' paths in that order; when the diagram has no file boxes, every file inside its boxes, box by box.
- **Layout**: one row band per layer, foundations on top, each band wrapped to `maxRowWidth` and centred; unlinked boxes in a wrapped grid below. Deterministic for the same input.

## Server analysis (`server/src/blueprint/`)

- Parser: the `typescript` compiler API, syntax only (`ts.createSourceFile`), for `.js .jsx .ts .tsx .mjs .cjs .mts .cts`.
- Imports: static `import … from`, `export … from`, `require('…')`, `import('…')` with a string literal. Relative specifiers resolve against the file; other specifiers through the `compilerOptions.paths` / `baseUrl` of the nearest `tsconfig.json` or `jsconfig.json` above the file (then every other such config in the repo, as a fallback for test folders). Candidates: exact, then `.ts .tsx .js .jsx .mjs .cjs`, then a `.js` specifier with `.ts` / `.tsx` / `.jsx`, then `/index.*`. Only hits on other changed files are kept. Deleted files have no imports.
- Extends: `class X extends Y` (also `Mod.Y`) where `Y` is bound by an import that resolved to a changed file.
- Members: top-level functions, classes, class members, arrow-function consts, types, interfaces and enums, with their line ranges on the new side and on the base side. Present only on the new side = added; only on the base side = removed; on both and overlapping an added or deleted patch line = changed. A class counts as changed only when a changed line falls outside its members.
- Kind: from the path (`.feature` scenario; test folders and `.test.` / `.spec.` test; stylesheets style; json / yaml / sh config; `_page` / `/pages/` page; `use_*` / `useX` / `/hooks/` hook; `types` types; helper / utils / constants / mapping; `.tsx` / `.jsx` component; else module).

## Logical groups (optional, agent judgement)

Decisions (user, 2026-11-13): folders stay the free default. On demand, from the Diagram view, the reviewer asks the session's agent to group the change one of three ways: `feature` (what the change does), `layer` (foundations first, then what builds on them, pages, tests), `priority` (fixed top groups "Read carefully", "Repeated pattern", "Mechanical or generated"; the agent sub-groups inside). One type per request. The agent decides whether a group gets sub-groups (at most 3 levels). No editing of groups in the dashboard. Development and PR-review sessions (2026-11-13: PR reviews added; both main skills take `--groups <type[,type]>` to group right after publishing). Files changed after a grouping land in an "Ungrouped" box and the view says it is out of date, with a way to ask again. Story mode is still out.

Scout starts no agent: like Send, the page copies a slash command (`/scout-development-review groups <sessionId> <type>`) for the reviewer to run in the session (formerly the skill `scout-blueprint-groups`; the procedure is `references/blueprint-groups.md` of `scout-development-review`). It has the agent read `scout groups context` and save with `scout groups set`.

- Contract: `shared/src/schemas/blueprint-groups.ts`. File `review/groups.json` (`BLUEPRINT_GROUPS_FILE`), agent-owned: `BlueprintGroups { schemaVersion: 1, sessionId, updatedAt, groupings: { feature?, layer?, priority? } }`, each `BlueprintGrouping { createdAt, groups: BlueprintGroup[] }`, `BlueprintGroup { id (slug), name, purpose, files[], groups? }`.
- Helpers (`shared/src/blueprint/groups.ts`): `buildBlueprintGroupTree(type, grouping, paths)` turns a grouping into the same `BlueprintPackage` tree folders use, with made-up folder paths under `@<type>` (`@feature/top-bar`), so diagrams, saved positions (`pkg:@feature/top-bar`), the rail outline and the Files page scope (`?bp=`) all work unchanged; it also returns `ungrouped`, `gone`, `stale`. `checkBlueprintGroups(type, groups, paths)` is the validation `scout groups set` applies. `blueprintGroupingOfDir(dir)` tells a group path from a real folder. A package may carry `purpose`.
- API: `GET /api/sessions/:id/blueprint/groups` -> `BlueprintGroupsResponse` (`{ groups: null }` when absent or invalid, and for a test run). Event `blueprint-groups.updated { sessionId }` when the file changes.
- CLI: `scout groups context [<id>] [--repo <path>]` prints what the agent needs (changed files with sizes and status, Scout's one-line journal summary per file, existing groupings); `scout groups set <type> [<id>] [--repo <path>] --from <file.json>` validates (`BlueprintGroupsInputSchema`, `checkBlueprintGroups` against the session's changed files; every changed file must be in a group) and replaces that one grouping, atomically.
- Web: the Changes bottom bar has a "Group by" switch Folders | Feature | Layer | Priority, shown in the Diagram view only (`?view=`; absent = folders). A view without a grouping shows how to ask for it (the command, copied). A stale grouping shows a notice with the same command.


## Where it lives now (UX step 2a, 2026-11-21)

- Page: `web/src/pages/FilesPage.tsx` (the Changes page) renders `components/blueprint/DiagramPane.tsx` for `?mode=diagram`. The page toolbar row holds the view switch and, in Diagram, `DiagramPath` (breadcrumb and counts); the floating `CanvasToolbar` on the canvas holds zoom, fit (`0`; it leaves the top 76px free so the top-right boxes stay clear of this toolbar), Tidy up, Select and the legend popover; the bottom bar holds the "Group by" switch and the (disabled) commit timeline. Which view opens: explicit `?mode=`, a file deep link (File), the view last used in this session (`scout:changes-mode:<sessionId>`), else Diagram.
- Keys on Changes: `D` diagram, `G` grid, `F` file; in the diagram `V` selects (`S` opens Send everywhere), `0` fits, Esc leaves select mode then goes up a level.
