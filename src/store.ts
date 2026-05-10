import fs from "node:fs/promises";
import path from "node:path";
import { createId } from "./ids.js";
import { redactValue } from "./redact.js";
import type {
  AgentTrailOptions,
  TraceContext,
  TraceEvent,
  TraceEventType,
} from "./types.js";

export const DEFAULT_BASE_DIR = ".agenttrail";
const LATEST_FILE = "latest";

export async function startTrace(
  runId: string,
  options: AgentTrailOptions = {},
): Promise<TraceContext> {
  validateRunId(runId);
  const baseDir = options.baseDir ?? DEFAULT_BASE_DIR;
  const runDir = path.join(baseDir, "runs", runId);
  const eventsPath = path.join(runDir, "events.jsonl");
  const manifestPath = path.join(runDir, "manifest.json");

  await fs.mkdir(runDir, { recursive: true });
  await fs
    .writeFile(
      manifestPath,
      `${JSON.stringify({ run_id: runId, created_at: new Date().toISOString(), events_path: eventsPath }, null, 2)}\n`,
      { flag: "wx" },
    )
    .catch((error: unknown) => {
      if (isNodeError(error) && error.code === "EEXIST") return;
      throw error;
    });
  await fs.appendFile(eventsPath, "", "utf8");
  await fs.writeFile(path.join(baseDir, LATEST_FILE), `${runId}\n`, "utf8");
  return {
    run_id: runId,
    base_dir: baseDir,
    run_dir: runDir,
    events_path: eventsPath,
    manifest_path: manifestPath,
  };
}

export async function appendEvent(
  event: Omit<TraceEvent, "event_id" | "timestamp">,
  options: AgentTrailOptions = {},
): Promise<TraceEvent> {
  validateRunId(event.run_id);
  validatePayload(event.type, event.payload);
  const context = await startTrace(event.run_id, options);
  const complete = {
    ...event,
    payload: redactValue(event.payload),
    event_id: createId("evt"),
    timestamp: new Date().toISOString(),
  } as TraceEvent;
  await fs.appendFile(
    context.events_path,
    `${JSON.stringify(complete)}\n`,
    "utf8",
  );
  return complete;
}

export async function readEvents(
  runId: string,
  options: AgentTrailOptions = {},
): Promise<TraceEvent[]> {
  const context = await startTrace(runId, options);
  const raw = await fs.readFile(context.events_path, "utf8");
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as TraceEvent);
}

export async function getLatestRunId(
  options: AgentTrailOptions = {},
): Promise<string> {
  const baseDir = options.baseDir ?? DEFAULT_BASE_DIR;
  const raw = await fs.readFile(path.join(baseDir, LATEST_FILE), "utf8");
  return raw.trim();
}

function validateRunId(runId: string): void {
  if (!/^[A-Za-z0-9_.:-]+$/.test(runId)) {
    throw new Error(
      "runId may only contain letters, numbers, dot, colon, underscore, and dash.",
    );
  }
}

function validatePayload(
  type: TraceEventType,
  payload: Record<string, unknown>,
): void {
  if (type === "tool_call" && typeof payload.tool !== "string")
    throw new Error("tool_call events require payload.tool.");
  if (type === "browser_action" && typeof payload.action_type !== "string") {
    throw new Error("browser_action events require payload.action_type.");
  }
  if (
    type === "policy_decision" &&
    (typeof payload.decision !== "string" || typeof payload.reason !== "string")
  ) {
    throw new Error(
      "policy_decision events require payload.decision and payload.reason.",
    );
  }
  if (
    type === "file_access" &&
    (typeof payload.path !== "string" || typeof payload.operation !== "string")
  ) {
    throw new Error(
      "file_access events require payload.path and payload.operation.",
    );
  }
  if (type === "network_access" && typeof payload.url !== "string")
    throw new Error("network_access events require payload.url.");
  if (type === "command" && typeof payload.command !== "string")
    throw new Error("command events require payload.command.");
  if (type === "approval" && typeof payload.status !== "string")
    throw new Error("approval events require payload.status.");
  if (type === "note" && typeof payload.message !== "string")
    throw new Error("note events require payload.message.");
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
