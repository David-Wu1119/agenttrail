# AgentTrail

AgentTrail is a local-first flight recorder for AI agent runs. It records prompts, model calls, tool calls, browser actions, files, network requests, command execution, policy decisions, and approvals into a local JSONL trace, then reconstructs timelines and incident reports.

It is built for developers debugging Claude Code, MCP tools, browser agents, OpenAI Agents SDK workflows, LangGraph jobs, CI agents, and custom automation.

## Install

From GitHub today:

```bash
pnpm add github:David-Wu1119/agenttrail
```

After npm publishing:

```bash
pnpm add agenttrail
```

For local development:

```bash
corepack enable
pnpm install
pnpm check
```

## CLI Quickstart

Record a command:

```bash
agenttrail run --run-id auth-fix -- npm test
```

Record a manual tool event:

```bash
agenttrail record \
  --run-id auth-fix \
  --type tool_call \
  --severity high \
  --data '{"tool":"filesystem.read_file","resource":".env","decision":"block","reason":"sensitive file"}'
```

Inspect the timeline:

```bash
agenttrail timeline --run-id auth-fix
```

Generate reports:

```bash
agenttrail incident --run-id auth-fix --format markdown
agenttrail incident --run-id auth-fix --format html
agenttrail export --run-id auth-fix --format json
```

Create a deterministic demo run:

```bash
agenttrail demo
agenttrail open --run-id demo
```

## SDK Quickstart

```ts
import { buildTimeline, recordToolCall, startTrace } from "agenttrail";

await startTrace("run_001");

await recordToolCall({
  run_id: "run_001",
  severity: "high",
  payload: {
    tool: "filesystem.read_file",
    resource: ".env",
    decision: "block",
    reason: "sensitive file",
  },
});

const timeline = await buildTimeline("run_001");
console.log(timeline.summary.highest_severity);
```

## BrowserGuard Ingestion

AgentTrail can ingest BrowserGuard JSONL audit logs:

```bash
agenttrail import-browserguard \
  --run-id browser-demo \
  --path .browserguard/events.jsonl
```

Imported events become `browser_action` events in the AgentTrail timeline.

## Event Types

- `prompt`
- `model_call`
- `tool_call`
- `browser_action`
- `policy_decision`
- `file_access`
- `network_access`
- `command`
- `approval`
- `note`

## Security Boundary

AgentTrail is an evidence recorder, not a sandbox. It only records events routed through its SDK, CLI, or importers. It does not prevent agent actions by itself and does not upload traces.

See [Threat Model](docs/threat-model.md).

## Development

```bash
corepack enable
pnpm install
pnpm typecheck
pnpm test
pnpm build
npm pack --dry-run
```

## License

MIT
