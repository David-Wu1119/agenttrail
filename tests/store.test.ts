import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  generateIncidentReport,
  readEvents,
  recordPolicyDecision,
  recordToolCall,
  startTrace,
} from "../src/index.js";

describe("trace store and timeline", () => {
  it("records redacted events and builds a severity-aware timeline", async () => {
    const baseDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "agenttrail-store-"),
    );
    await startTrace("run_001", { baseDir });
    await recordToolCall(
      {
        run_id: "run_001",
        severity: "high",
        payload: {
          tool: "filesystem.read_file",
          resource: ".env",
          decision: "block",
          reason: "token sk-test-1234567890",
        },
      },
      { baseDir },
    );
    await recordPolicyDecision(
      {
        run_id: "run_001",
        severity: "medium",
        payload: {
          decision: "block",
          reason: "secret key ghp_abcdefghijklmnop",
          resource: ".env",
        },
      },
      { baseDir },
    );

    const raw = await fs.readFile(
      path.join(baseDir, "runs", "run_001", "events.jsonl"),
      "utf8",
    );
    const events = await readEvents("run_001", { baseDir });
    const timeline = await buildTimeline("run_001", { baseDir });
    const report = await generateIncidentReport("run_001", { baseDir });

    expect(raw).not.toContain("sk-test-1234567890");
    expect(raw).not.toContain("ghp_abcdefghijklmnop");
    expect(events).toHaveLength(2);
    expect(timeline.summary.total_events).toBe(2);
    expect(timeline.summary.highest_severity).toBe("high");
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
  });
});
