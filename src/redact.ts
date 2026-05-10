const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{12,}/g,
  /ghp_[A-Za-z0-9_]{12,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /xox[baprs]-[A-Za-z0-9-]{10,}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

const SENSITIVE_KEYS =
  /password|passwd|token|secret|api[_-]?key|authorization|cookie|private[_-]?key/i;

export function redactText(value: string, maxLength = 4000): string {
  let redacted = value;
  for (const pattern of SECRET_PATTERNS) {
    redacted = redacted.replace(pattern, "[redacted-secret]");
  }
  return redacted.length > maxLength
    ? `${redacted.slice(0, maxLength)}...[truncated:${redacted.length}]`
    : redacted;
}

export function redactValue(value: unknown): unknown {
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redactValue(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
        key,
        SENSITIVE_KEYS.test(key) ? "[redacted]" : redactValue(nested),
      ]),
    );
  }
  return value;
}
