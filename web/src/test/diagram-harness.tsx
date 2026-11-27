import { useState } from 'react'
import { DiagramPane } from '@/components/blueprint/DiagramPane'
import { SESSION_ID } from '@/test/fixtures'
import { useSessionContext } from '@/lib/session-context'
import { isTestRunDetail } from '@/lib/detail-kind'

/** The Changes page's Diagram view on its own: the pane with the two slots (toolbar row, bottom bar) the page would give it. */
export function DiagramHarness() {
  const { detail } = useSessionContext()
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null)
  const [groupsSlot, setGroupsSlot] = useState<HTMLElement | null>(null)
  if (isTestRunDetail(detail)) return null
  return (
    <>
      <div ref={setToolbarSlot} data-testid="toolbar-slot" />
      <div ref={setGroupsSlot} data-testid="groups-slot" />
      <DiagramPane sessionId={SESSION_ID} treeFiles={detail.tree.files} toolbarSlot={toolbarSlot} groupsSlot={groupsSlot} />
    </>
  )
}
