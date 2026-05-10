import { appendEvent } from "./store.js";
import type {
  AgentTrailOptions,
  ApprovalEvent,
  BrowserActionEvent,
  CommandEvent,
  FileAccessEvent,
  ModelCallEvent,
  NetworkAccessEvent,
  NoteEvent,
  PolicyDecisionEvent,
  PromptEvent,
  ToolCallEvent,
  TraceEvent,
} from "./types.js";

type WithoutGenerated<T extends TraceEvent> = Omit<
  T,
  "event_id" | "timestamp" | "type"
>;

export async function recordPrompt(
  event: WithoutGenerated<PromptEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "prompt" }, options);
}

export async function recordModelCall(
  event: WithoutGenerated<ModelCallEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "model_call" }, options);
}

export async function recordToolCall(
  event: WithoutGenerated<ToolCallEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "tool_call" }, options);
}

export async function recordBrowserAction(
  event: WithoutGenerated<BrowserActionEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "browser_action" }, options);
}

export async function recordPolicyDecision(
  event: WithoutGenerated<PolicyDecisionEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "policy_decision" }, options);
}

export async function recordFileAccess(
  event: WithoutGenerated<FileAccessEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "file_access" }, options);
}

export async function recordNetworkAccess(
  event: WithoutGenerated<NetworkAccessEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "network_access" }, options);
}

export async function recordCommand(
  event: WithoutGenerated<CommandEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "command" }, options);
}

export async function recordApproval(
  event: WithoutGenerated<ApprovalEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "approval" }, options);
}

export async function recordNote(
  event: WithoutGenerated<NoteEvent>,
  options?: AgentTrailOptions,
): Promise<TraceEvent> {
  return appendEvent({ ...event, type: "note" }, options);
}
