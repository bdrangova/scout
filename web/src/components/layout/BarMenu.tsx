import type { PrReviewStatus } from '@scout/shared'
import { Archive, ChevronDown, CircleCheck, ExternalLink, GitPullRequest, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { DeleteSessionDialog } from '@/components/sessions/DeleteSessionDialog'
import { isTestRunDetail } from '@/lib/detail-kind'
import { WORK_ROUTE } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { HEADER_CHIP_CLASS } from './AppHeader'
import { safePrUrl } from './pr-url'
import { useShellConfig } from './shell-config'
import { useArchiveSession } from './useArchiveSession'
import { PrReviewStatusItems } from '@/components/pr/PrReviewStatusMenu'
import { useSetPrReviewStatus } from '@/hooks/useSetPrReviewStatus'

/** The PR review's status items; Approved closes the review and goes back to the list. */
function PrStatusItems({ id, current, listPath }: { id: string; current: PrReviewStatus; listPath: string }) {
  const navigate = useNavigate()
  const { busy, set } = useSetPrReviewStatus(id, () => void navigate(listPath))
  return (
    <>
      <PrReviewStatusItems current={current} busy={busy} onSet={(status) => void set(status)} />
    </>
  )
}

/**
 * The caret of the bar's Send split button, the "More actions" menu: the session's state and its end of life. Mark as done (Development), the review status (PR reviews; Approved closes it), Archive (a toast offers Undo)
 * and Delete (for good, after a confirmation, then back to the list). Below 520px it also holds the PR link. Work, Skills, Keyboard shortcuts and Theme live in the Scout menu at the bar's far left.
 */
export function BarMenu() {
  const { detail } = useSessionContext()
  const config = useShellConfig()
  const { archiving, archive } = useArchiveSession(detail.manifest.id, WORK_ROUTE)
  const pr = isTestRunDetail(detail) ? null : (detail.pr ?? null)
  const prHref = pr ? safePrUrl(pr.url) : null
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const noun = config.kind === 'test-run' ? 'test run' : config.kind === 'pr-review' ? 'PR review' : 'session'
  return (
    <>
      <Menu>
        <MenuTrigger render={<Button size="sm" title="More actions" aria-label="More actions" tipSide="bottom" className={cn(HEADER_CHIP_CLASS, 'w-7 px-0 max-[520px]:w-6 aria-expanded:bg-hdr-ink aria-expanded:text-hdr-chip')} />}>
          <ChevronDown aria-hidden className="size-3.5" />
        </MenuTrigger>
        <MenuContent align="end">
          {pr && prHref && (
            <MenuItem className="min-[521px]:hidden" render={<a href={prHref} target="_blank" rel="noopener noreferrer" />}>
              <GitPullRequest aria-hidden />
              PR #{pr.number} on GitHub
              <ExternalLink aria-hidden className="ml-auto" />
            </MenuItem>
          )}
          {config.kind === 'code-review' && (
            <MenuItem disabled={archiving} onClick={() => void archive(true)}>
              <CircleCheck aria-hidden />
              Mark as done
            </MenuItem>
          )}
          {config.kind === 'pr-review' && <PrStatusItems id={detail.manifest.id} current={isTestRunDetail(detail) ? 'in-progress' : (detail.prStatus ?? 'in-progress')} listPath={WORK_ROUTE} />}
          {config.kind !== 'test-run' && <MenuSeparator />}
          <MenuItem disabled={archiving} onClick={() => void archive()}>
            <Archive aria-hidden />
            {`Archive ${noun}`}
          </MenuItem>
          <MenuItem disabled={archiving} onClick={() => setDeleting(true)} className="text-red">
            <Trash2 aria-hidden />
            {`Delete ${noun}…`}
          </MenuItem>
        </MenuContent>
      </Menu>
      <DeleteSessionDialog id={detail.manifest.id} title={detail.manifest.title} open={deleting} onOpenChange={setDeleting} onDeleted={() => void navigate(WORK_ROUTE)} />
    </>
  )
}
