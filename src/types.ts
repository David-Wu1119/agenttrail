export type TraceEventType =
  | "prompt"
  | "model_call"
  | "tool_call"
  | "browser_action"
  | "policy_decision"
  | "file_access"
  | "network_access"
  | "command"
  | "approval"
  | "note";

export type TraceSeverity = "info" | "low" | "medium" | "high" | "critical";

export type TraceContext = {
  run_id: string;
  base_dir: string;
  run_dir: string;
  events_path: string;
  manifest_path: string;
};

export type TraceEventBase<
  T extends TraceEventType,
  P extends Record<string, unknown>,
> = {
  event_id: string;
  run_id: string;
  timestamp: string;
  type: T;
  severity: TraceSeverity;
  payload: P;
};

export type PromptEvent = TraceEventBase<
  "prompt",
  {
    prompt_hash?: string;
    prompt_path?: string;
    model?: string;
    preview?: string;
  }
>;

export type ModelCallEvent = TraceEventBase<
  "model_call",
  {
    provider?: string;
    model?: string;
    input_tokens?: number;
    output_tokens?: number;
    cost_usd?: number;
    latency_ms?: number;
    status?: "ok" | "error";
  }
>;

export type ToolCallEvent = TraceEventBase<
  "tool_call",
  {
    server?: string;
    tool: string;
    resource?: string;
    decision?: "allow" | "block" | "confirm" | "log_only";
    reason?: string;
  }
>;

export type BrowserActionEvent = TraceEventBase<
  "browser_action",
  {
    action_type: string;
    target?: string;
    decision?: "allow" | "block" | "confirm" | "log_only";
    reason?: string;
    risk?: string;
  }
>;

export type PolicyDecisionEvent = TraceEventBase<
  "policy_decision",
  {
    policy?: string;
    policy_hash?: string;
    decision: "allow" | "block" | "confirm" | "log_only";
    reason: string;
    resource?: string;
  }
>;

export type FileAccessEvent = TraceEventBase<
  "file_access",
  {
    path: string;
    operation: "read" | "write" | "delete" | "list";
    decision?: "allow" | "block";
  }
>;

export type NetworkAccessEvent = TraceEventBase<
  "network_access",
  {
    url: string;
    host?: string;
    decision?: "allow" | "block";
  }
>;

export type CommandEvent = TraceEventBase<
  "command",
  {
    command: string;
    cwd?: string;
    exit_code?: number | null;
    signal?: string | null;
    duration_ms?: number;
    stdout_preview?: string;
    stderr_preview?: string;
  }
>;

export type ApprovalEvent = TraceEventBase<
  "approval",
  {
    approver?: string;
    status: "requested" | "approved" | "rejected" | "expired";
    reason?: string;
  }
>;

export type NoteEvent = TraceEventBase<
  "note",
  {
    message: string;
    source?: string;
  }
>;

export type TraceEvent =
  | PromptEvent
  | ModelCallEvent
  | ToolCallEvent
  | BrowserActionEvent
  | PolicyDecisionEvent
  | FileAccessEvent
  | NetworkAccessEvent
  | CommandEvent
  | ApprovalEvent
  | NoteEvent;

export type TimelineItem = {
  index: number;
  timestamp: string;
  type: TraceEventType;
  severity: TraceSeverity;
  summary: string;
  event_id: string;
};

export type Timeline = {
  run_id: string;
  events: TimelineItem[];
  summary: {
    total_events: number;
    by_type: Partial<Record<TraceEventType, number>>;
    highest_severity: TraceSeverity;
  };
};

export type IncidentReport = {
  run_id: string;
  generated_at: string;
  severity: TraceSeverity;
  findings: string[];
  timeline: Timeline;
};

export type AgentTrailOptions = {
  baseDir?: string;
};

export type RunCommandOptions = AgentTrailOptions & {
  runId?: string;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
};
