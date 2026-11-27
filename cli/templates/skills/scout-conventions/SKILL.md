---
name: scout-conventions
description: Internal conventions the other Scout skills read, not run by the user - how to write any text a reviewer reads (titles, captions, descriptions, notes, replies, journal entries) and the one question every Scout skill asks before it starts, with its --auto / SCOUT_HEADLESS=1 behaviour. The Scout skills load it before they write text or open with their step 0.
user-invocable: false
---
# Scout conventions

Two sections: "Writing for reviewers" (before writing any text a reviewer reads) and "Asking for choices" (step 0 and auto mode).

## Writing for reviewers

The reader is a person who did not see this conversation and often has not opened the code. They read on a card, between other cards. Write so they follow on first read.

### Always
- **Effect first.** Say what the user or the data sees, then why. "New equipment is saved with no type" beats "the form-change callback was never called".
- **Plain words.** Name code (functions, files, props) only when there is no other way to say where something is, and then once, in brackets. Filenames are fine when they help locate things.
- **Short sentences, one idea each.** No semicolons chaining facts. No internal shorthand ("PR 6/6", "base not rerun", "L3") without saying what it means.
- **What it means for them, then why.** A limitation, risk or caveat starts with what the reviewer should do with it.
- **Concrete.** Name the screen, the record, the value. "Open Library → Equipment → New" beats "navigate to /library/new".
- **No filler.** No restating the title, no "This PR…", no "Note that".

### By kind of text
- **Title** (finding, journal entry, PR): the effect people see, under 70 characters.
- **Expected / Actual:** mirror each other: same subject, same moment, so the difference jumps out.
- **Steps:** one action a person could repeat, in the app's own words.
- **Caption:** what the evidence shows, in a few words ("Type shows Physical before saving").
- **Evidence description:** two or three sentences: what is shown, which state, what to look at.
- **Summary bullets:** 2 to 6; lead with what changes for people who use the product, then what the reviewer should know (risky parts, what is left out, what the findings mean).
- **Resolution note:** what changed, where (`path:line`), how it was verified. A reply without a fix says why.
- **Reply on GitHub:** one or two sentences, written as the author: what you did, or why not.
- **Journal entry:** why, not what; the constraint behind it and what you rejected, in plain words. Detail that only makes sense in code terms goes in a last paragraph starting `**Technical detail:**`.

## Asking for choices

### Auto mode
With `--auto` in the arguments or `SCOUT_HEADLESS=1` set, never wait for user input: skip the question and take your own recommendations. When something is ambiguous, do the safe thing the calling skill names (leave a comment open with a specific question, decline with a question as the reason) instead of guessing.

### The question
Gather what the calling skill says to read first, work out a proposal for each of its choices, then ask once with AskUserQuestion:
- First question: "Use these recommendations?" with options "Accept all (Recommended)" and "Let me choose". Give both the same `preview`: every proposal on its own line, in the order the calling skill lists its choices.
- On "Accept all", use the proposals.
- On "Let me choose", ask the calling skill's questions. In each, the first option is your proposal, marked "(Recommended)", so accepting it takes one pick. At most 4 questions fit in one call; use a second call when there are more. Ask only what is unclear or what the calling skill lists; the user can always type their own answer under Other.
- Never ask about what the session or the arguments already fix (branch, base, ticket, run folder, flags given).

### After
Follow the answers in every later step. A part the user turned off is skipped without a placeholder, and the final report says what was skipped by choice.
