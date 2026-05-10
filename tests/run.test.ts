import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildTimeline, runCommand } from "../src/index.js";

describe("runCommand", () => {
  it("records command start and completion events", async () => {
    const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), "agenttrail-run-"));
    const result = await runCommand('node -e "console.log(42)"', {
      runId: "cmd_001",
      baseDir,
    });
    const timeline = await buildTimeline("cmd_001", { baseDir });

    expect(result.exit_code).toBe(0);
    expect(result.stdout.trim()).toBe("42");
    expect(timeline.summary.by_type.command).toBe(2);
    expect(
      timeline.events.some((event) => event.summary.includes("completed")),
    ).toBe(true);
  });
});
