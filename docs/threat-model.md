# Threat Model

AgentTrail records local evidence for AI agent runs. It is designed to answer: what happened, what was touched, what was blocked, what failed, and what evidence can be exported after an incident.

## In Scope

- Local JSONL trace storage
- Prompt, model, tool, browser, file, network, command, policy, approval, and note events
- Redaction of common secret patterns and sensitive object keys
- Timeline reconstruction
- Markdown, JSON, and HTML incident reports
- BrowserGuard JSONL import

## Out of Scope

- Sandboxing or blocking actions
- Operating-system level syscall capture
- Full network packet capture
- Automatic browser instrumentation beyond imported BrowserGuard events
- Tamper-proof storage
- Cloud-hosted trace collection
- Identity, authorization, or long-term retention governance

## Failure Modes

- Agents can bypass AgentTrail if host applications do not route events through the SDK or CLI.
- Redaction is best-effort and may miss unknown secret formats.
- Local traces can be modified by a user or process with filesystem access.
- Command recording captures stdout and stderr previews, not full terminal state.
- Incident reports summarize evidence; they should not infer intent beyond recorded events.

Treat AgentTrail as a local forensic aid, not a compliance certification.
