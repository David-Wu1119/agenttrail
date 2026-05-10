import fs from "node:fs/promises";
import path from "node:path";
import { DEFAULT_BASE_DIR, readEvents } from "./store.js";
import type {
  AgentTrailOptions,
  IncidentReport,
  Timeline,
  TimelineItem,
  TraceEvent,
  TraceEventType,
  TraceSeverity,
} from "./types.js";

const SEVERITY_ORDER: TraceSeverity[] = [
  "info",
  "low",
  "medium",
  "high",
  "critical",
];

export async function buildTimeline(
  runId: string,
  options: AgentTrailOptions = {},
): Promise<Timeline> {
  const events = await readEvents(runId, options);
  const items: TimelineItem[] = events
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((event, index) => ({
      index: index + 1,
      timestamp: event.timestamp,
      type: event.type,
      severity: event.severity,
      summary: summarizeEvent(event),
      event_id: event.event_id,
    }));

  return {
    run_id: runId,
    events: items,
    summary: {
      total_events: items.length,
      by_type: countByType(events),
      highest_severity: highestSeverity(events.map((event) => event.severity)),
    },
  };
}

export async function generateIncidentReport(
  runId: string,
  options: AgentTrailOptions = {},
): Promise<IncidentReport> {
  const timeline = await buildTimeline(runId, options);
  const findings = timeline.events
    .filter(
      (item) =>
        item.severity === "high" ||
        item.severity === "critical" ||
        item.summary.includes("blocked") ||
        item.summary.includes("rejected") ||
        item.summary.includes("failed"),
    )
    .map(
      (item) =>
        `${item.timestamp} ${item.severity.toUpperCase()} ${item.summary}`,
    );

  return {
    run_id: runId,
    generated_at: new Date().toISOString(),
    severity: highestSeverity(timeline.events.map((event) => event.severity)),
    findings,
    timeline,
  };
}

export async function writeIncidentReport(
  runId: string,
  options: AgentTrailOptions & {
    format?: "markdown" | "json" | "html";
    out?: string;
  } = {},
): Promise<string> {
  const format = options.format ?? "markdown";
  const report = await generateIncidentReport(runId, options);
  const baseDir = options.baseDir ?? DEFAULT_BASE_DIR;
  const extension = format === "markdown" ? "md" : format;
  const outPath =
    options.out ?? path.join(baseDir, "runs", runId, `incident.${extension}`);
  const rendered =
    format === "json"
      ? `${JSON.stringify(report, null, 2)}\n`
      : format === "html"
        ? renderIncidentHtml(report)
        : renderIncidentMarkdown(report);
  await fs.writeFile(outPath, rendered, "utf8");
  return outPath;
}

export function renderTimelineMarkdown(timeline: Timeline): string {
  return [
    "# AgentTrail Timeline",
    "",
    `Run: ${timeline.run_id}`,
    "",
    ...timeline.events.map(
      (item) => `${item.index}. **${item.severity}** ${item.summary}`,
    ),
    "",
  ].join("\n");
}

export function renderIncidentMarkdown(report: IncidentReport): string {
  return [
    "# AgentTrail Incident Report",
    "",
    `Run: ${report.run_id}`,
    `Generated: ${report.generated_at}`,
    `Severity: ${report.severity}`,
    "",
    "## Findings",
    "",
    ...(report.findings.length
      ? report.findings.map((finding) => `- ${finding}`)
      : ["- No high-severity findings detected."]),
    "",
    "## Timeline",
    "",
    ...report.timeline.events.map(
      (item) => `${item.index}. **${item.severity}** ${item.summary}`,
    ),
    "",
  ].join("\n");
}

export function renderIncidentHtml(report: IncidentReport): string {
  const rows = report.timeline.events
    .map(
      (item) =>
        `<tr><td>${item.index}</td><td>${escapeHtml(item.timestamp)}</td><td>${escapeHtml(item.type)}</td><td>${escapeHtml(
          item.severity,
        )}</td><td>${escapeHtml(item.summary)}</td></tr>`,
    )
    .join("\n");
  const findings = report.findings.length
    ? report.findings
        .map((finding) => `<li>${escapeHtml(finding)}</li>`)
        .join("\n")
    : "<li>No high-severity findings detected.</li>";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AgentTrail Incident Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2rem; color: #111827; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #d1d5db; padding: 0.5rem; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; }
  </style>
</head>
<body>
  <h1>AgentTrail Incident Report</h1>
  <p><strong>Run:</strong> ${escapeHtml(report.run_id)}</p>
  <p><strong>Severity:</strong> ${escapeHtml(report.severity)}</p>
  <h2>Findings</h2>
  <ul>${findings}</ul>
  <h2>Timeline</h2>
  <table>
    <thead><tr><th>#</th><th>Timestamp</th><th>Type</th><th>Severity</th><th>Summary</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>
`;
}

export function summarizeEvent(event: TraceEvent): string {
  switch (event.type) {
    case "prompt":
      return `Prompt recorded${event.payload.model ? ` for ${event.payload.model}` : ""}${event.payload.prompt_path ? ` from ${event.payload.prompt_path}` : ""}`;
    case "model_call":
      return `Model call ${event.payload.provider ?? "provider"}/${event.payload.model ?? "model"} ${event.payload.status ?? "ok"}`;
    case "tool_call":
      return `Tool ${event.payload.server ? `${event.payload.server}.` : ""}${event.payload.tool} ${event.payload.decision ?? "called"}${
        event.payload.resource ? ` ${event.payload.resource}` : ""
      }`;
    case "browser_action":
      return `Browser ${event.payload.action_type} ${event.payload.decision ?? "observed"}${event.payload.target ? ` ${event.payload.target}` : ""}${
        event.payload.reason ? `: ${event.payload.reason}` : ""
      }`;
    case "policy_decision":
      return `Policy ${event.payload.decision === "block" ? "blocked" : event.payload.decision} ${event.payload.resource ?? "request"}: ${event.payload.reason}`;
    case "file_access":
      return `File ${event.payload.operation} ${event.payload.path}${event.payload.decision ? ` ${event.payload.decision}` : ""}`;
    case "network_access":
      return `Network access ${event.payload.url}${event.payload.decision ? ` ${event.payload.decision}` : ""}`;
    case "command":
      return `Command ${event.payload.command} ${event.payload.exit_code === undefined ? "started" : event.payload.exit_code === 0 ? "completed" : "failed"}`;
    case "approval":
      return `Approval ${event.payload.status}${event.payload.approver ? ` by ${event.payload.approver}` : ""}`;
    case "note":
      return `Note ${event.payload.message}`;
  }
}

function countByType(
  events: TraceEvent[],
): Partial<Record<TraceEventType, number>> {
  const counts: Partial<Record<TraceEventType, number>> = {};
  for (const event of events)
    counts[event.type] = (counts[event.type] ?? 0) + 1;
  return counts;
}

export function highestSeverity(severities: TraceSeverity[]): TraceSeverity {
  return severities.reduce<TraceSeverity>(
    (highest, current) =>
      SEVERITY_ORDER.indexOf(current) > SEVERITY_ORDER.indexOf(highest)
        ? current
        : highest,
    "info",
  );
}

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}
