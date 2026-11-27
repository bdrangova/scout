import { createContext, useContext } from 'react'
import type { SendReviewState } from '@/state/useSendReview'

/** The Send sheet's `?send=1`: present while the sheet is open (the page behind keeps its own route). */
export const SEND_PARAM = 'send'

/** The Send sheet of a test run shown inside a development session's Evidence tab (`?run-send=1`); the session's own sheet keeps `?send=1`. */
export const RUN_SEND_PARAM = 'run-send'

export interface SendContextValue {
  send: SendReviewState
  /** The sheet is open (`?send=1`). */
  open: boolean
  setOpen: (open: boolean) => void
}

export const SendContext = createContext<SendContextValue | null>(null)

/** The send flow and the sheet's open state; null outside a session shell. */
export function useSendSheet(): SendContextValue | null {
  return useContext(SendContext)
}
