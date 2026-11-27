import { RailSection } from './RailSlot'

/**
 * The rail's block while the page behind it is still loading what it lists: a heading row and a few list rows at their real size, quiet shapes with no
 * text, so the rail has its final layout from the first frame and the list fills in without anything around it moving.
 */
export function RailSkeleton() {
  return (
    <RailSection>
      <div aria-hidden data-slot="rail-skeleton" className="flex min-h-0 flex-1 flex-col px-2.5 pt-3.5">
        <div className="mb-2.5 flex h-7 shrink-0 items-center gap-2 pl-1">
          <span className="h-[21px] w-20 rounded-sm bg-sunken" />
          <span className="h-5 w-7 rounded-full bg-sunken" />
        </div>
        <div className="flex flex-col gap-0.5">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} className="h-8 rounded-[10px] bg-sunken/60" />
          ))}
        </div>
      </div>
    </RailSection>
  )
}
