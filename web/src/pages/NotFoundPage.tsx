import { NotFoundState } from '@/components/common/NotFoundState'
import { SessionsBar } from '@/components/sessions/SessionsBar'
import { WORK_ROUTE } from '@/lib/paths'

/** Any address that matches no page: one way back, to Work (the list pages' bar and sidebar are around it). */
export function NotFoundPage() {
  return (
    <div data-page="not-found" className="flex min-h-screen flex-col">
      <SessionsBar />
      <main className="flex flex-1 flex-col px-6 pt-7 pb-14">
        <div className="mx-auto flex w-full max-w-[1300px] flex-col">
          <NotFoundState title="This page doesn't exist" description="The address may be old or mistyped." backTo={WORK_ROUTE} backLabel="Work" />
        </div>
      </main>
    </div>
  )
}
