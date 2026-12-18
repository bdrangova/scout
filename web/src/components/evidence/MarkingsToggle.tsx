import { Highlighter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMarkingsShown } from '@/lib/view-prefs'
import { cn } from '@/lib/utils'

/** Shows or hides the verdict marks on screenshots that have a clean copy; the choice is remembered and applies to every screenshot. */
export function MarkingsToggle({ className }: { className?: string }) {
  const [shown, setShown] = useMarkingsShown()
  return (
    <Button
      size="sm"
      aria-pressed={shown}
      title={shown ? 'Hide the pass/fail marks' : 'Show the pass/fail marks'}
      className={cn('h-8 gap-1.5 rounded-md px-2.5 text-xs shadow-icon', shown ? 'bg-yellow text-on-yellow hover:bg-yellow' : 'hover:bg-yellow hover:text-on-yellow', className)}
      onClick={() => setShown(!shown)}
    >
      <Highlighter aria-hidden className="size-3.5" />
      Markings {shown ? 'on' : 'off'}
    </Button>
  )
}
