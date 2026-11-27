import { MoreHorizontal } from 'lucide-react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { Link } from 'react-router'
import { Hint } from '@/components/ui/hint'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { tagVariants } from '@/components/ui/tag'
import type { WorkChip } from '@/lib/work'
import { cn } from '@/lib/utils'

/** Chips shown on a row before the rest go into a "+N" menu. */
const SHOWN = 4

const CHIP = (chip: WorkChip) => cn(tagVariants({ tone: chip.tone, size: 'sm' }), 'shrink-0 cursor-pointer no-underline hover:bg-hover hover:underline focus-visible:underline')

function Chip({ chip }: { chip: WorkChip }) {
  const stop = { onClick: (event: MouseEvent) => event.stopPropagation(), onKeyDown: (event: KeyboardEvent) => event.stopPropagation() }
  if (chip.to !== null) {
    const label = chip.sessionTitle === null ? `Open ${chip.text}` : <span className="flex flex-col"><span>{chip.sessionTitle}</span><span className="font-medium opacity-80">Open {chip.text}</span></span>
    return <Hint label={label}><Link to={chip.to} className={CHIP(chip)} data-chip={chip.kind} {...stop}>{chip.text}</Link></Hint>
  }
  if (chip.href !== null) return <Hint label={`${chip.text} on GitHub`}><a href={chip.href} target="_blank" rel="noreferrer" className={CHIP(chip)} data-chip={chip.kind} {...stop}>{chip.text}</a></Hint>
  return <span className={cn(tagVariants({ tone: chip.tone, size: 'sm' }), 'shrink-0')} data-chip={chip.kind}>{chip.text}</span>
}

/** What hangs off a piece of work: each chip opens its session (a PR chip opens GitHub). Past four, the rest sit in a "+N" menu. */
export function WorkChips({ chips }: { chips: readonly WorkChip[] }) {
  if (chips.length === 0) return null
  const shown = chips.slice(0, SHOWN)
  const rest = chips.slice(SHOWN)
  return (
    <ul aria-label="Sessions" className="m-0 flex min-w-0 list-none flex-wrap items-center justify-end gap-1.5 p-0 max-md:justify-start">
      {shown.map((chip) => <li key={chip.key} className="contents"><Chip chip={chip} /></li>)}
      {rest.length > 0 && (
        <li className="contents" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
          <Menu>
            <MenuTrigger render={<button type="button" aria-label={`${rest.length} more sessions`} className={cn(tagVariants({ size: 'sm' }), 'shrink-0 cursor-pointer hover:bg-hover')} />}>
              <MoreHorizontal aria-hidden />+{rest.length}
            </MenuTrigger>
            <MenuContent align="end">
              {rest.map((chip) => (
                <MenuItem key={chip.key} className="h-auto min-h-8 py-1" render={chip.to !== null ? <Link to={chip.to} /> : <a href={chip.href ?? undefined} target="_blank" rel="noreferrer" />}>
                  <span className="flex min-w-0 flex-col">
                    <span>{chip.text}</span>
                    {chip.sessionTitle !== null && <span className="max-w-64 truncate text-xs font-medium text-ink-muted">{chip.sessionTitle}</span>}
                  </span>
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </li>
      )}
    </ul>
  )
}
