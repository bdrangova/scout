import { Markdown } from "@/components/common/Markdown";
import { CollapsibleRow } from "./CollapsibleRow";

/** The scenario's notes as a collapsed row; nothing when it has none. */
export function NotesRow({ notes }: { notes: string | undefined }) {
  if (notes === undefined || notes.trim() === "") return null;
  return (
    <CollapsibleRow title="Notes">
      <Markdown variant="untrusted" source={notes} />
    </CollapsibleRow>
  );
}
