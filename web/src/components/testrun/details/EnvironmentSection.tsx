import { EnvironmentPanel } from '../DataSetupSide'

/** The environment the run used, listed once. */
export function EnvironmentSection({ items }: { items: readonly { key: string; value: string }[] }) {
  return <EnvironmentPanel items={items} />
}
