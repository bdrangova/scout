# Capture evidence

`/run-app capture <what to capture> --session <id> [--as <existing name>] [--record video|screenshots]`: capture screenshots or a video of a user-visible change from the running app and add them to a Scout session as evidence with a caption and description, noting which repository files each capture covers. `scout-development-review` and `scout-apply-review` call it. For reproducing a reported problem use `references/reproduce.md` instead.

## Rules
- Start the app with the app steps of `SKILL.md` and record as their `Record:` line says. Never skip a capture because the dev server was not running.
- Capture into your scratch folder, never into the repository. Add files only with `scout artifact add|remove`, never by hand.
- Captions and descriptions follow `/scout-conventions` (Skill tool, "Writing for reviewers"). Read `references/verdict-highlights.md` and, for video, `references/recording.md`, and follow them.

## Steps
1. **Capture.** Screenshots with `mcp__playwright__browser_take_screenshot` (absolute `filename`), or a Playwright Test spec with `use: { screenshot: 'on', video: 'on' }` and `outputDir` set to the scratch folder (`npx playwright test <spec>`). Name files descriptively (`trial-bar-admin.png`).
2. **Add.** `scout artifact add <id> evidence <file> --caption "<one sentence>" --description "<two or three sentences: what is shown, which state, what to look at>" --order <n>`. To replace a capture, pass `--as <its current name>`: the same name keeps the reviewer's comments attached; update the caption and description when they no longer match. Remove one with `scout artifact remove <id> evidence <name>`.
3. **Coverage.** For each capture, note the repository files it covers (the components, pages, styles and data behind what it shows) and return them as `{ "<evidence name>": ["<repo path>", …] }`, so the caller can log them.
4. **Report** the files added, replaced or removed and anything you could not capture, with the reason.
