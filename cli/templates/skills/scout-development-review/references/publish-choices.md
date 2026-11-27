# Publish: step 0, the choices

Step 0 of the publish flow in `SKILL.md`. Follow `/scout-conventions` (Asking for choices): one "Use these recommendations?" question, then these questions only on "Let me choose".

Before running anything else, work out your proposal for each choice. Base: the session's base, or the default base. Ticket: from the arguments, the branch name or the conversation. Mode: refresh when a session for this branch exists, else new. Spec documents: the plan or spec files you worked from. Evidence: the user-visible changes you would capture. Extras: what you would add. Journal: the files you would summarise and the decisions you would log. The preview lists base, session mode, Jira, spec files, evidence, extras, journal and PR description. On "Let me choose", ask in two calls:
- Call 1:
  - **Base branch:** your proposal, plus one likely alternative.
  - **Session:** refresh only what changed, full rewrite (`--full`), or a new session (`--new`). Ask this only when a session exists.
  - **Jira:** fetch a snapshot of <KEY>, link only (`# KEY` and the URL), or no Jira. Name the key in the question so the user can correct it.
  - **Spec documents** (multiSelect): one option per candidate file, so the user picks which to include. The first option is "Recommended set: <file names> (Recommended)", which takes every recommended file in one pick; the single files follow. Find candidates first: the plan and spec files you worked from in this conversation (including Claude plan files outside the repo), `.md` files under `plans/`, `docs/` or `specs/` that mention the ticket key or the changed areas, and design artifact HTML you used. Label each option with the file name and describe it with its first heading, its path and why you recommend it or not. Order the recommended files first and mark them "(Recommended)". With more than 3 single files, show the 3 best; the user can name others under Other. Picking none means no spec documents.
- Call 2:
  - **Evidence:** capture or refresh what you proposed (named briefly), screenshots only, or none.
  - **Extras** (multiSelect): one option per explainer or diagram you would add (for example "Component graph (components.mmd)"), plus any existing `.md` or `.html` in the repo or conversation that would help the reviewer, described the same way as the spec candidates, again led by a "Recommended set" option. Picking none means no extras.
  - **Journal:** fill the gaps (summaries for files without one, decisions not yet logged), summaries only, or leave it alone.
  - **PR description:** write or update it, or leave it alone.
- Leave out a question the arguments already answer (`--base`, `--ticket`, `--full`, `--new`). A part the user turned off is not listed under "Not captured".
