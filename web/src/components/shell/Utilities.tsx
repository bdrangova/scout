import { BookOpen, Keyboard, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/theme/ThemeToggle'
import { useAppShell } from './app-shell-context'
import { Hint } from '@/components/ui/hint'

const FLAT_ICON = 'size-8 rounded-lg border-transparent bg-transparent text-ink shadow-none hover:bg-hover hover:text-ink'

interface UtilitiesProps {
  /** The 48px strip: one icon per line. */
  compact?: boolean
  /** Layout classes of the row (the sidebar adds its top line and padding). */
  className?: string
  /** Called when Skills, Keyboard shortcuts or Settings is picked (the Scout menu closes itself before the dialog opens). */
  onPick?: () => void
}

/** Skills, Keyboard shortcuts, Settings and Theme: the bottom of the app sidebar and of a session's rail. */
export function Utilities({ compact = false, className, onPick }: UtilitiesProps) {
  const shell = useAppShell()
  const pick = (open: (() => void) | undefined) => () => {
    onPick?.()
    open?.()
  }
  return (
    <div className={cn('flex gap-1', compact ? 'flex-col items-center' : 'items-center justify-evenly', className)}>
      <Hint label="Skills" keys={<Kbd>?</Kbd>} side="right">
        <Button variant="ghost" size="icon-sm" aria-label="Skills" tip={false} onClick={pick(shell?.openSkills)} className={FLAT_ICON}>
          <BookOpen aria-hidden />
        </Button>
      </Hint>
      <Hint
        label="Keyboard shortcuts"
        side="right"
        keys={
          <KbdGroup>
            <Kbd>Ctrl</Kbd>
            <Kbd>?</Kbd>
          </KbdGroup>
        }
      >
        <Button variant="ghost" size="icon-sm" aria-label="Keyboard shortcuts" tip={false} onClick={pick(shell?.openHelp)} className={FLAT_ICON}>
          <Keyboard aria-hidden />
        </Button>
      </Hint>
      <Hint label="Settings" side="right">
        <Button variant="ghost" size="icon-sm" aria-label="Settings" tip={false} onClick={pick(shell?.openSettings)} className={FLAT_ICON}>
          <Settings aria-hidden />
        </Button>
      </Hint>
      <ThemeToggle className={cn(FLAT_ICON, 'shadow-none hover:bg-hover')} />
    </div>
  )
}
