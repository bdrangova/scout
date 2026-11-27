import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'

interface NotFoundStateProps {
  /** What is gone, as a sentence: "This PR review isn't here any more". */
  title: string
  /** Why or what to do; one short line. */
  description?: string
  /** Where "Back to …" leads and its name (Work, Inbox). */
  backTo: string
  backLabel: string
}

/** The one "this is gone" state of the list-level pages (a removed work item or PR review, an address that matches no page): a dashed panel with one way back. */
export function NotFoundState({ title, description = 'It may have been removed.', backTo, backLabel }: NotFoundStateProps) {
  return (
    <Panel className="items-center gap-2 border-dashed px-6 py-14 text-center">
      <p className="m-0 text-base font-bold">{title}</p>
      <p className="m-0 text-[13px] text-ink-muted">{description}</p>
      <Link to={backTo} className={buttonVariants({ size: 'sm' })}>
        Back to {backLabel}
      </Link>
    </Panel>
  )
}
