import { CircleCheck, File, type LucideIcon, Unlink } from 'lucide-react'
import type { ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import type { ArrowKind, ArrowKindsShown, BoxHide, BoxHides } from '@/lib/blueprint-arrow-prefs'
import { cn } from '@/lib/utils'

export interface BlueprintLegendProps {
  /** Which kinds of arrow are drawn; the legend's two arrow entries switch them. */
  arrows: ArrowKindsShown
  onToggleArrow: (kind: ArrowKind) => void
  /** The box switches this diagram offers (a switch that would do nothing here is left out), which are on, and how many boxes they hide. */
  hideOptions: readonly BoxHide[]
  hides: BoxHides
  hidden: number
  onToggleHide: (hide: BoxHide) => void
}

/** A legend entry that is also a switch: pressed = shown on the diagram; off = struck through and faded. */
function LegendToggle({ name, label, shown, onToggle, children }: { name: string; label: string; shown: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={`Show ${name}`}
      title={`${shown ? 'Hide' : 'Show'} ${name}`}
      onClick={onToggle}
      className={cn('-mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 hover:bg-sunken hover:text-ink', !shown && 'line-through opacity-45')}
    >
      {children}
      {label}
    </button>
  )
}

const HIDE_ENTRY: Record<Exclude<BoxHide, 'unlinked'>, { label: string; name: string; icon: LucideIcon }> = {
  approved: { label: 'approved', name: 'the fully approved boxes', icon: CircleCheck },
  files: { label: 'files', name: 'the loose files next to the packages', icon: File },
}

/** Not a show/hide entry but a filter: pressed = only the boxes no arrow touches are left. Lit when on, plain when off. */
function OnlyUnlinked({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Only the boxes no arrow touches"
      title={on ? 'Show every box again' : 'Show only the boxes no arrow touches'}
      onClick={onToggle}
      className={cn('-mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 hover:bg-sunken hover:text-ink', on && 'bg-ink font-bold text-paper hover:bg-ink hover:text-paper')}
    >
      <Unlink aria-hidden className="size-3.5" />
      only unlinked
    </button>
  )
}

function Legend({ arrows, onToggleArrow, hideOptions, hides, hidden, onToggleHide }: BlueprintLegendProps) {
  return (
    <div role="group" aria-label="Legend" className="flex flex-col gap-2.5 text-xs text-ink-muted">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <LegendToggle name={'the "extends" arrows'} label="extends" shown={arrows.extends} onToggle={() => onToggleArrow('extends')}>
          <svg width="34" height="12" aria-hidden className="overflow-visible">
            <path d="M2 6H24" fill="none" stroke="var(--ink)" strokeWidth="1.5" opacity=".5" />
            <path d="M24 1L34 6L24 11Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </LegendToggle>
        <LegendToggle name={'the "leans on" arrows'} label="leans on" shown={arrows.uses} onToggle={() => onToggleArrow('uses')}>
          <svg width="34" height="12" aria-hidden className="overflow-visible">
            <path d="M2 6H30" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" opacity=".5" />
            <path d="M26 1L33 6L26 11" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </LegendToggle>
      </div>
      {hideOptions.length > 0 && (
        <span role="group" aria-label="Boxes shown" title={hidden > 0 ? `${hidden} ${hidden === 1 ? 'box' : 'boxes'} hidden` : undefined} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {hideOptions.map((hide) => {
            if (hide === 'unlinked') return <OnlyUnlinked key={hide} on={hides.unlinked} onToggle={() => onToggleHide(hide)} />
            const { label, name, icon: Icon } = HIDE_ENTRY[hide]
            return (
              <LegendToggle key={hide} name={name} label={label} shown={!hides[hide]} onToggle={() => onToggleHide(hide)}>
                <Icon aria-hidden className="size-3.5" />
              </LegendToggle>
            )
          })}
        </span>
      )}
      <span className="inline-flex items-center gap-x-2 font-mono text-[13px] font-bold">
        <span role="img" aria-label="+ added" title="+ a declaration the change added" className="cursor-help text-green">
          +
        </span>
        <span role="img" aria-label="− removed" title="− a declaration the change removed" className="cursor-help text-red">
          −
        </span>
        <span role="img" aria-label="~ changed" title="~ a declaration the change edited" className="cursor-help">
          ~
        </span>
      </span>
    </div>
  )
}

/** The legend behind a small "?" on the canvas: its arrow and box switches still work, the popover stays open while they are used. */
export function BlueprintLegend(props: BlueprintLegendProps) {
  return (
    <Popover>
      <PopoverTrigger render={<Button size="icon-sm" variant="ghost" aria-label="Legend" title="Legend and what to show" />}>
        <span aria-hidden className="text-[14px] font-bold">
          ?
        </span>
      </PopoverTrigger>
      <PopoverContent aria-label="Legend" className="w-auto max-w-80">
        <Legend {...props} />
      </PopoverContent>
    </Popover>
  )
}
