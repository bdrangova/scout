import { ScoutMascot } from '@/components/brand/Scout';
import { ArrowLeftIcon, SendIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useSendSheet } from "@/components/send/send-context";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "@/components/ui/panel";

export interface ScenarioCompleteProps {
  /** Leave the end state and return to the current scenario. */
  onBack: () => void;
  /** The current view (Full or Grid), kept behind the panel, blurred and inert. */
  children: ReactNode;
}

/**
 * The end of the scenario review, the counterpart of the file review's `ReviewComplete`: the view stays on screen but
 * blurred and out of reach (inert, hidden from assistive tech), under a centered panel that opens the Send sheet.
 */
export function ScenarioComplete({ onBack, children }: ScenarioCompleteProps) {
  const sheet = useSendSheet();
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-paper" data-review-complete>
      <div inert aria-hidden className="pointer-events-none flex min-h-0 flex-1 scale-[1.02] flex-col blur-[7px] select-none">
        {children}
      </div>
      <div aria-hidden className="absolute inset-0 bg-sunken/55" />
      <section aria-labelledby="review-complete-title" className="absolute inset-0 flex items-center justify-center p-6">
        <Panel className="w-full max-w-[460px]">
          <PanelHeader className="min-h-[52px] justify-center">
            <PanelTitle id="review-complete-title" className="text-lg">
              Review complete
            </PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col items-center gap-5 px-7 pt-[26px] pb-[22px]">
            <ScoutMascot mode="ready" />
            <Notice tone="ok" data-status="ready">
              Every scenario has a verdict
            </Notice>
            <Button variant="primary" disabled={sheet === null} onClick={() => sheet?.setOpen(true)}>
              <SendIcon aria-hidden />
              Send
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Back to scenarios" onClick={onBack} className="text-ink-muted shadow-none hover:text-ink">
              <ArrowLeftIcon aria-hidden />
            </Button>
          </PanelBody>
        </Panel>
      </section>
    </div>
  );
}
