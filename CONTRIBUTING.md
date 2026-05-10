# Contributing

AgentTrail contributions should preserve local-first behavior, deterministic reports, and conservative evidence handling.

## Local Setup

```bash
corepack enable
pnpm install
pnpm check
```

## Pull Request Expectations

- Add or update tests for event schema, report, CLI, or importer changes.
- Keep traces local by default.
- Redact secrets before writing events.
- Do not infer intent in reports unless it is explicit in recorded evidence.
- Document new event payload fields in `docs/events.md`.

## Release Checklist

```bash
pnpm typecheck
pnpm test
pnpm build
npm pack --dry-run
```
