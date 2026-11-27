import { useNavigate } from 'react-router'
import { useAppShell } from '@/components/shell/app-shell-context'
import { InboxList } from '@/components/pr/InboxList'
import { SessionsBar } from '@/components/sessions/SessionsBar'
import { useDocumentTitle, PAGE_TAB_TITLE } from '@/lib/document-title'
import { otherKindRoute } from '@/lib/paths'
import { useHotkeys } from '@/lib/useHotkeys'

/** `/pr`: the Inbox, other people's PRs waiting for your review. Starting one opens its not-started page (`/pr/p/:id`). */
export function InboxPage() {
  const navigate = useNavigate()
  // Saving Settings in the app shell remounts the list, so it reloads with the new repos and teams.
  const settingsVersion = useAppShell()?.settingsVersion ?? 0
  useDocumentTitle(PAGE_TAB_TITLE.inbox)
  useHotkeys({ toggleKind: () => navigate(otherKindRoute('inbox')) })
  return (
    <div data-page="inbox" className="flex min-h-screen flex-col">
      <SessionsBar />
      <main className="flex flex-1 flex-col px-6 pt-7 pb-14">
        <div className="mx-auto flex w-full max-w-[1300px] flex-col">
          <InboxList key={settingsVersion} />
        </div>
      </main>
    </div>
  )
}
