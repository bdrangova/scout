# The test-run index

How a feature-test run becomes the Scout dashboard page `/t/<id>`: the run folder inside the Scout session, the `test-run.json` index, its path refs and roots, which stage owns which keys, copying the plan and bugs in, and how to write a patch. Read it before reading or writing a run (every stage, the scenario recording and `/scout-apply-review` on a test run do).

## Where a run lives
A run belongs to a Scout test-run session and lives in its folder, never in the repository: `scout path <id> run` prints it (it moves with the session when the session is archived). `/scout-full-test` opens the session:
`scout init --kind test-run --repo "$(git rev-parse --show-toplevel)" --title "<title>" --agent-session "${CLAUDE_SESSION_ID}" --format json` (`--session <id>` reuses an existing run). Note `id`, `url` and `run`; the dashboard page is `/t/<id>`. The session is linked to the checkout given as `--repo`: run it from the same checkout (or the same repository and branch) as the branch's development session, and the run also shows in that session's Evidence tab.

The stages take the session id. Given a run folder instead, the id is the name of the folder above `run/`.

## The run folder
`steps.md`, `logs/`, `scenarios/s<N>-<slug>/{videos,screenshots,data}`, `data-setup/{videos,screenshots}`, optional `db-snapshots/`, plus copies of the plan (`plan/test-plan.md`) and of bugs (`bugs/<slug>/`). Copy files in only with:
- `scout run-file add <id> plan <file>`: the test plan, always stored as `plan/test-plan.md`.
- `scout run-file add <id> bug <folder>`: a bug folder from the repository, stored as `bugs/<folder name>/`.
- `scout run-file refresh <id>`: copy every recorded source again when it changed.
Bugs found by the run itself are written straight into `bugs/<slug>/`.

## The index
The dashboard shows the run from `<run>/test-run.json`. Three stages of `/scout-full-test` fill it in, each owning some keys and leaving every other key exactly as it is:
- stage `plan` (`references/test-plan.md`, owner `plan`): title, feature, area, the scenario skeleton with steps, the plan panels.
- stage `data` (`references/data-setup.md`, owner `data-setup`): `dataSetup` (Run details > Data setup).
- stage `run` (`references/test-run.md`, owner `run`): per-scenario status, layers, step results, evidence, logs, gaps, bugs, the results panels, and for a before / after run its `mode` (`fix`, `change`, `feature`, `test`), `base` / `branch` (the checkouts the sides came from) and each step's `before` / `after` captures (`{ image?, cleanImage?, video?, caption? }`, refs like the evidence paths). `plan` may set `mode` too.

The dashboard reads the run folder live. A reviewer's verdict on a scenario is pinned to its evidence list and step text, so changed evidence shows as "updated since your verdict".

## Paths
Paths inside the index are refs, `alias:relative/path`, where the alias is a key of `roots`. Roots are `{ "run": ".", "plan": "plan", "bugs": "bugs" }`: every root and every ref stays inside the run folder (no `/` at the start, no `..`). Examples: `run:scenarios/s1-truncation/videos/test-1-truncation-1.mp4`, `plan:test-plan.md`, `bugs:contact-risk-raw-json/contact-risk-raw-json.md`. A before / after capture is such a ref too, e.g. `run:scenarios/s1-save/captures/save-before.png`.

## Screenshots keep both copies
Evidence items are `{ path, clean?, caption?, layer?, atSec? }`: `path` is the marked screenshot, `clean` the same screenshot without marks (the unmarked original saved in `raw/` beside it). Step captures use `image` (marked) and `cleanImage` (unmarked). Always fill both when the `raw/` original exists; `scout run-index scan` does it for evidence. Both files are referenced, so both are checked and copied with the run.

## Rules
- Write the index only with `scout run-index merge "<run>" --owner <owner> --from <patch.json>`, the patch in your scratch folder, never in the run folder. It keeps every key the owner does not own, refuses keys it does not own, sets `updatedAt` and `publishedBy.<owner>`, validates, and writes nothing when there are errors. Fix the patch and rerun on errors; read the warnings and fix missing files that are your mistake (wrong path, wrong alias).
- Never edit `test-run.json` by hand. Never commit or stage anything, never touch application code.
- Do not invent content. Report only what the plan and the run's files say.
- Put the `hashes` from `scout run-index scan "<run>" --owner <owner> --json` in every patch, so the next publish knows what changed.
- `scout run-index show "<run>" --format brief` prints the index as it is now.
