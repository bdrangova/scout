import type { DataSetup } from '@scout/shared'
import { useMemo } from 'react'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel'
import { buildBands } from '../data-setup-bands'
import { BandCard } from '../DataSetupBands'
import { NotesPanel, SnapshotPanel } from '../DataSetupSide'
import { StepsTable } from '../storyboard/StepsTable'

/** How the data was set up: every step with its evidence, the test data, the snapshot path to copy and the deviations the run recorded. */
export function DataSection({ sessionId, setup }: { sessionId: string; setup: DataSetup }) {
  const bands = useMemo(() => buildBands(setup.steps, setup.videos, setup.screenshots), [setup])
  return (
    <div className="flex flex-col gap-4">
      {bands.map((band) => (
        <BandCard key={band.key} sessionId={sessionId} band={band} />
      ))}
      {setup.steps.length > 0 && (
        <Panel>
          <PanelHeader>
            <PanelTitle>Test data</PanelTitle>
          </PanelHeader>
          <PanelBody>
            <StepsTable steps={setup.steps} />
          </PanelBody>
        </Panel>
      )}
      {setup.snapshotPath !== undefined && <SnapshotPanel path={setup.snapshotPath} />}
      {setup.notes !== undefined && <NotesPanel markdown={setup.notes} />}
    </div>
  )
}
