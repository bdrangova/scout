import { type Mode } from "@scout/shared";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  MODE_PARAM,
  modeSearch,
  type ChangesMode,
  parseMode,
  toggledGridMode,
} from "@/lib/mode";
import { BLUEPRINT_FILE_PARAM, BLUEPRINT_SELECTION_PARAM } from "@/lib/blueprint";
import { changesModeOf } from "@/lib/changes-mode";
import { sessionFilesRoute } from "@/lib/paths";
import { useSessionContext } from "@/lib/session-context";
import { useHotkeys, type HotkeyHandlers } from "@/lib/useHotkeys";
import { useSendSheet } from "@/components/send/send-context";
import { useShellConfig, visibleSectionsOf } from "./shell-config";
import { useSidebar } from "./sidebar-context";

/**
 * Session-wide shortcuts: `B` hides and shows the rail, `1-n` jump to the kind's visible sections
 * (the tabs, in order; a test run has none), `4` opens and closes the Send sheet, `?` toggles the help; `S` (swipe) and `G` (grid) on the Changes page. On the Changes page `D`, `G` and `F` choose the Diagram, Grid and File views
 * (`S` is File too, except in the Diagram, where it selects). The Spec tab binds its own `G` and `F` (Grid, Full), like the Review page of a test run binds its card keys.
 */
export function SessionHotkeys({ onToggleHelp }: { onToggleHelp: () => void }) {
  const { sessionId, detail } = useSessionContext();
  const config = useShellConfig();
  const sheet = useSendSheet();
  const { toggle: toggleSidebar } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const base = `${config.basePath}/${encodeURIComponent(sessionId)}`;
  const filesBase = sessionFilesRoute(sessionId);
  const sections = visibleSectionsOf(config, detail);

  const section = (index: number) => () => {
    const name = sections[index];
    if (name) navigate(`${base}/${name}`);
  };

  const testRun = config.kind === "test-run";
  // Spec, Evidence, Findings and Summary bind `G` (Grid) and `F` (Full) themselves.
  const onOwnViews = !testRun && new RegExp(`^${base}/(spec|evidence|summary)(/|$)`).test(location.pathname);

  function switchMode(pick: (current: Mode) => Mode) {
    const next = pick(parseMode(searchParams.get(MODE_PARAM)));
    const pathname = location.pathname.startsWith(filesBase) ? location.pathname : filesBase;
    navigate(
      { pathname, search: modeSearch(searchParams, next) },
      { replace: true },
    );
  }

  const handlers: HotkeyHandlers = {
    toggleSidebar,
    // A test run is one page: only `4` (Send) is a number key there.
    ...(testRun ? {} : { section1: section(0), section2: section(1), section3: section(2), section5: section(4), section6: section(5) }),
    // A session has no fourth tab: `4` is Send, and so is `S`.
    section4: sheet ? () => sheet.setOpen(!sheet.open) : section(3),
    ...(sheet ? { toggleSend: () => sheet.setOpen(!sheet.open) } : {}),
    altHelp: onToggleHelp,
  };
  // The Changes page, and whether it shows the Diagram (which owns V, Esc and 0) with or without the picked files' cards over it (which own every key).
  const onChanges = !testRun && location.pathname.startsWith(filesBase);
  const filePath = onChanges ? decodeURIComponent(location.pathname.slice(filesBase.length + 1)) : "";
  const onDiagram = onChanges && changesModeOf(searchParams, filePath, sessionId) === "diagram";
  const diagramCards = onDiagram && searchParams.has(BLUEPRINT_FILE_PARAM);
  /** The Changes page in another view: the diagram has no file in its path, the other views get one from the page's redirect. */
  function showView(view: ChangesMode) {
    const params = new URLSearchParams(searchParams);
    params.delete(BLUEPRINT_FILE_PARAM);
    params.delete(BLUEPRINT_SELECTION_PARAM);
    navigate({ pathname: view === "diagram" ? filesBase : location.pathname, search: modeSearch(params, view) }, { replace: true });
  }
  if (config.hotkeys.modes && !onOwnViews) {
    // The cards over the diagram (`?file=`) keep every key to themselves: none may leave for another view.
    if (!diagramCards) {
      handlers.toggleGrid = () => switchMode(toggledGridMode);
      if (onChanges) {
        handlers.toggleDiagram = () => showView("diagram");
        handlers.toggleFile = () => showView("swipe");
      }
    }
  }
  useHotkeys(handlers);
  return null;
}
