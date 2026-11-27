import { useCallback, useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { DETAILS_PARAM } from '@/lib/run-details'
import { useSendReview } from '@/state/useSendReview'
import { RUN_SEND_PARAM, SEND_PARAM, SendContext, type SendContextValue } from './send-context'

/** The params a send leaves in the URL (`?pending=`, `?target=`) go away with the sheet. */
const SEND_STATE_PARAMS = ['pending', 'target']

/**
 * Owns the send flow once for the bar's Send button and the sheet, and the sheet's open state in the URL (`?send=1`).
 * For a code review or a PR review; needs the session and review contexts.
 */
export function SendProvider({ param = SEND_PARAM, children }: { param?: typeof SEND_PARAM | typeof RUN_SEND_PARAM; children: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const open = params.get(param) !== null
  const send = useSendReview(open)
  const setOpen = useCallback(
    (next: boolean) => {
      setParams(
        (current) => {
          const out = new URLSearchParams(current)
          if (next) {
            out.set(param, '1')
            // A test run's Run details sheet and the other Send sheet sit in the same place: one at a time.
            out.delete(DETAILS_PARAM)
            out.delete(param === SEND_PARAM ? RUN_SEND_PARAM : SEND_PARAM)
          }
          else for (const name of [param, ...SEND_STATE_PARAMS]) out.delete(name)
          return out
        },
        { replace: true },
      )
    },
    [param, setParams],
  )
  const value = useMemo<SendContextValue>(() => ({ send, open, setOpen }), [send, open, setOpen])
  return <SendContext.Provider value={value}>{children}</SendContext.Provider>
}
