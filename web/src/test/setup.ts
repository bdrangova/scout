import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearAssignedPrsCache } from '@/hooks/useAssignedPrs'
import { clearAsyncCache } from '@/lib/cached-async'

afterEach(() => {
  cleanup()
  // The PR list is cached across visits; each test starts without it.
  clearAssignedPrsCache()
  clearAsyncCache()
  // View choices are remembered in localStorage (Changes, Spec, Evidence, Review, Findings); each test starts with none.
  window.localStorage.clear()
})
