import fs from "node:fs/promises";
import { recordBrowserAction } from "./recorders.js";
import type { AgentTrailOptions, TraceEvent } from "./types.js";

type BrowserGuardEvent = {
  timestamp?: string;
  action?: {
    type?: string;
    url?: string;
    selector?: string;
    text?: string;
    filePath?: string;
  };
  decision?: {
    action?: "allow" | "block" | "confirm" | "log_only";
    reason?: string;
    risk?: { category?: string; severity?: string; reason?: string };
  };
};

export async function importBrowserGuardEvents(
  runId: string,
  eventPath: string,
  options: AgentTrailOptions = {},
): Promise<TraceEvent[]> {
  const raw = await fs.readFile(eventPath, "utf8");
  const imported: TraceEvent[] = [];
  for (const line of raw.split("\n").filter(Boolean)) {
    const event = JSON.parse(line) as BrowserGuardEvent;
    const actionType = event.action?.type ?? "unknown";
    const target =
      event.action?.url ??
      event.action?.selector ??
      event.action?.text ??
      event.action?.filePath;
    const decision = event.decision?.action;
    const severity = normalizeSeverity(
      event.decision?.risk?.severity,
      decision,
    );
    imported.push(
      await recordBrowserAction(
        {
          run_id: runId,
          severity,
          payload: {
            action_type: actionType,
            target,
            decision,
            reason: event.decision?.reason,
            risk: event.decision?.risk?.category,
          },
        },
        options,
      ),
    );
  }
  return imported;
}

function normalizeSeverity(
  severity: string | undefined,
  decision: string | undefined,
) {
  if (
    severity === "critical" ||
    severity === "high" ||
    severity === "medium" ||
    severity === "low"
  )
    return severity;
  if (decision === "block") return "high";
  if (decision === "confirm") return "medium";
  return "info";
}
