import type { PackHelpEntry } from '@scout/shared'

export interface SkillGroup {
  title: string
  skills: readonly { command: string; when: string }[]
}

/** The installed skills (cli/templates/skills) per tab, in run order. Registered packs add their own (`withPackHelp`). */
export const SKILL_GROUPS: readonly SkillGroup[] = [
  {
    title: 'Worktrees',
    skills: [
      { command: 'Settings', when: 'Pick the folders Scout scans for worktrees.' },
    ],
  },
  {
    title: 'Development',
    skills: [
      { command: '/scout-development-review', when: 'Work done. Opens or refreshes the session.' },
      { command: '/scout-development-review journal', when: 'Why the code is the way it is, as notes next to the diff.' },
      { command: '/scout-development-review jira <KEY>', when: 'Ticket into the session spec. The publish flow does it too.' },
      { command: '/scout-development-review groups <id> <type>', when: "Group a change's files logically for the Changes tab, Diagram view (asked from the Diagram's Group by switch)" },
      { command: '/scout-apply-review <id>', when: 'After Send. Fixes code, answers comments.' },
      { command: '/scout-pr-comments <id>', when: 'GitHub PR comments to handle. Apply review calls it too.' },
      { command: '/run-app', when: 'Needs the app up. The skills call it too.' },
      { command: '/run-app reproduce <what>', when: 'Reproduce a reported problem, or verify a fix, with evidence.' },
      { command: '/run-app capture <what> --session <id>', when: 'Screenshots or video into the session.' },
      { command: '/open-pr', when: 'Write the description, commit, push, open the PR. Apply review calls it on approve.' },
      { command: '/open-pr --description-only', when: 'Write or update just the PR description.' },
    ],
  },
  {
    title: 'Test runs',
    skills: [
      { command: '/scout-walkthrough <what to show>', when: 'Quick: record a walkthrough (each check a scenario, marked and clean screenshots, a video) and review it as a test run.' },
      { command: '/scout-full-test <feature>', when: 'Full: plan, test data, every scenario recorded in the browser (asks: new worktree or here), then publishes the run.' },
      { command: '/scout-full-test plan <id>', when: 'Republish the plan.' },
      { command: '/scout-full-test data <id>', when: 'Republish the data setup.' },
      { command: '/scout-full-test run <id>', when: 'Republish the results.' },
      { command: '/scout-apply-review <id>', when: 'After Send. Answers, re-runs.' },
    ],
  },
  {
    title: 'PR reviews',
    skills: [{ command: '/scout-pr-review <PR url>', when: 'Asks: new worktree or here. Summary, tags, Jira, findings + repro. Nothing posted to GitHub.' }],
  },
]

/** Pack entries go first in a group of the same title (case-insensitive); other groups are added at the end. */
export function withPackHelp(groups: readonly SkillGroup[], entries: readonly PackHelpEntry[]): SkillGroup[] {
  const result = groups.map((g) => ({ ...g, skills: [...g.skills] }))
  for (const entry of entries) {
    const skill = { command: entry.command, when: entry.when }
    const group = result.find((g) => g.title.toLowerCase() === entry.group.toLowerCase())
    if (group === undefined) result.push({ title: entry.group, skills: [skill] })
    else if (!group.skills.some((s) => s.command === entry.command)) group.skills = [...group.skills.filter((s) => s.command.startsWith('/')), skill, ...group.skills.filter((s) => !s.command.startsWith('/'))]
  }
  return result
}
