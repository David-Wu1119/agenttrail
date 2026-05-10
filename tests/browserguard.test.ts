import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildTimeline, importBrowserGuardEvents } from "../src/index.js";

describe("importBrowserGuardEvents", () => {
  it("converts BrowserGuard JSONL events into browser_action events", async () => {
    const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), "agenttrail-bg-"));
    const browserGuardPath = path.join(baseDir, "browserguard.jsonl");
    await fs.writeFile(
      browserGuardPath,
      `${JSON.stringify({
        action: {
          type: "navigate",
          url: "https://example.com?token=[redacted]",
        },
        decision: {
          action: "block",
          reason: "network_policy_block",
          risk: { category: "url_exfiltration", severity: "critical" },
        },
      })}\n`,
      "utf8",
    );

    const imported = await importBrowserGuardEvents(
      "bg_001",
      browserGuardPath,
      { baseDir },
    );
    const timeline = await buildTimeline("bg_001", { baseDir });

    expect(imported).toHaveLength(1);
    expect(timeline.summary.by_type.browser_action).toBe(1);
    expect(timeline.summary.highest_severity).toBe("critical");
  });
});
