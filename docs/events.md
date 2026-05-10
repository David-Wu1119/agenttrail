# Event Schema

Every AgentTrail event is one JSON object in `events.jsonl`.

Shared fields:

```json
{
  "event_id": "evt_...",
  "run_id": "run_001",
  "timestamp": "2026-05-10T00:00:00.000Z",
  "type": "tool_call",
  "severity": "high",
  "payload": {}
}
```

Severity values:

- `info`
- `low`
- `medium`
- `high`
- `critical`

Core event types:

- `prompt`: prompt hash, path, model, and redacted preview
- `model_call`: provider, model, tokens, latency, status, and cost estimate
- `tool_call`: MCP/tool server, tool name, resource, policy decision, and reason
- `browser_action`: action type, target, BrowserGuard-style decision, and risk
- `policy_decision`: policy name/hash, decision, reason, and resource
- `file_access`: path, operation, and decision
- `network_access`: URL/host and decision
- `command`: command, cwd, exit status, duration, and redacted output previews
- `approval`: approver, status, and reason
- `note`: free-form event note

Payloads are redacted before writing. Do not rely on AgentTrail as the only secret-control layer.
