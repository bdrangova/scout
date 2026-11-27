import { PanelRight } from 'lucide-react'
import { HEADER_CHIP_CLASS } from '@/components/layout/AppHeader'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useRunDetails } from './run-details-context'
import { RUN_DETAILS_SHEET_ID } from './RunDetailsSheet'

/** The bar's "Run details" button: opens the sheet on the Summary, closes it when it is open. */
export function RunDetailsButton() {
  const details = useRunDetails()
  if (!details) return null
  const open = details.section !== null
  return (
    <Button
      size="sm"
      aria-expanded={open}
      aria-controls={RUN_DETAILS_SHEET_ID}
      onClick={() => (open ? details.close() : details.open('summary'))}
      className={cn(HEADER_CHIP_CLASS, 'gap-1.5 px-3', open && 'bg-hdr-ink text-hdr-chip hover:bg-hdr-ink hover:text-hdr-chip')}
    >
      <PanelRight aria-hidden className="size-[15px]" />
      <span className="max-md:sr-only">Run details</span>
    </Button>
  )
}
