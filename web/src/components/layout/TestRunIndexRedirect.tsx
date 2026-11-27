import { Navigate } from 'react-router'

/** The index route of a test run (`/t/:id`): always opens Review. */
export function TestRunIndexRedirect() {
  return <Navigate to="review" replace />
}
