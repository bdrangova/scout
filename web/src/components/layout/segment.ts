/** One segment of the bar's title-and-tabs control: a button or link between two fine lines, quiet until hovered, inked when it is the open tab. */
export const SEGMENT_CLASS =
  'relative flex h-full shrink-0 items-center gap-1.5 border-l-fine border-line px-2.5 text-[13px] font-bold whitespace-nowrap text-hdr-chip-ink outline-none transition-colors hover:bg-hdr/45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus max-[520px]:px-2 [&_svg]:size-[15px] [&_svg]:shrink-0'

/** The control itself: one rounded box on the bar holding the title segment and the tabs. Clips its segments to its corners. */
export const TITLE_TABS_CLASS =
  'flex h-(--header-control-h) min-w-0 shrink items-stretch overflow-hidden rounded-(--header-control-r) border-fine border-line bg-hdr-chip text-hdr-chip-ink shadow-icon'
