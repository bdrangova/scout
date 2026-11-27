import { AsyncBoundary } from "@/components/common/AsyncBoundary";
import { cn } from "@/lib/utils";
import { useRunText } from "./useRunResource";

/** Pretty-prints JSON text; anything that does not parse is shown as it is. */
function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export interface DataJsonViewProps {
  sessionId: string;
  /** `alias:path` of the data file. */
  path: string;
  caption?: string;
  /** Fill the height the parent gives (the Review's Full view) instead of a 72-unit window. */
  fill?: boolean;
}

/** A scenario's data file, fetched and pretty printed. */
export function DataJsonView({ sessionId, path, caption, fill = false }: DataJsonViewProps) {
  const { data, error, loading, reload } = useRunText(sessionId, path);
  return (
    <figure data-slot="data-json" className={cn("m-0 flex min-w-0 flex-col gap-1.5", fill && "min-h-0 flex-1")}>
      <figcaption className="text-xs font-semibold text-ink-muted">
        {caption !== undefined && (
          <span className="text-ink">{caption} · </span>
        )}
        <span className="font-mono font-medium">{path}</span>
      </figcaption>
      <AsyncBoundary
        loading={loading}
        error={error}
        onRetry={reload}
        errorLabel="Couldn't load this file"
      >
        <pre className={cn("m-0 overflow-auto rounded-xl border-fine border-line bg-code p-3 font-mono text-xs leading-relaxed", fill ? "min-h-0 flex-1" : "max-h-72")}>
          {prettyJson(data ?? "")}
        </pre>
      </AsyncBoundary>
    </figure>
  );
}
