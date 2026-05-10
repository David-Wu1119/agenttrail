# Security Policy

AgentTrail is security-sensitive evidence tooling. Do not publish exploit details for unfixed vulnerabilities in public issues.

## Supported Versions

During the `0.x` phase, only the latest `main` branch and latest published package are supported.

## Reporting a Vulnerability

Use GitHub Security Advisories when available. If private reporting is unavailable, open a minimal public issue asking for a disclosure channel without including exploit details.

A useful report includes:

- AgentTrail version or commit
- Minimal reproduction
- Expected event or report behavior
- Actual event or report behavior
- Whether the issue is trace loss, redaction failure, crash, or incorrect severity
- Logs with secrets removed

## Non-Goals

AgentTrail is not a sandbox and does not prevent actions by itself. A host application that never calls AgentTrail is outside AgentTrail's enforcement boundary.
