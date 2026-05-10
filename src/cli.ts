#!/usr/bin/env node
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Command } from "commander";
import pc from "picocolors";
import {
  appendEvent,
  buildTimeline,
  generateIncidentReport,
  getLatestRunId,
  importBrowserGuardEvents,
  recordApproval,
  recordBrowserAction,
  recordCommand,
  recordFileAccess,
  recordModelCall,
  recordNetworkAccess,
  recordNote,
  recordPolicyDecision,
  recordPrompt,
  recordToolCall,
  renderIncidentHtml,
  renderIncidentMarkdown,
  renderTimelineMarkdown,
  runCommand,
  startTrace,
  writeIncidentReport,
} from "./index.js";
import type {
  AgentTrailOptions,
  TraceEventType,
  TraceSeverity,
} from "./types.js";

const execFileAsync = promisify(execFile);

type CommonOptions = { dir: string };
type RunOptions = CommonOptions & {
  runId?: string;
  cwd?: string;
  timeoutMs?: string;
  json?: boolean;
};
type RecordOptions = CommonOptions & {
  runId: string;
  type: TraceEventType;
  severity: TraceSeverity;
  data: string;
};
type TimelineOptions = CommonOptions & {
  runId?: string;
  format: "text" | "json" | "markdown";
};
type IncidentOptions = CommonOptions & {
  runId?: string;
  format: "markdown" | "json" | "html";
  out?: string;
};
type ImportBrowserGuardOptions = CommonOptions & {
  runId: string;
  path: string;
};

async function main(): Promise<void> {
  const program = new Command()
    .name("agenttrail")
    .description("Local-first flight recorder for AI agent runs.")
    .version("0.1.0");

  program
    .command("run")
    .description(
      "Run a command and record its exit status, duration, stdout preview, and stderr preview.",
    )
    .argument("<command...>", "Command to run.")
    .option("--run-id <id>", "Run ID. Defaults to a generated run id.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--cwd <path>", "Working directory for the command.", process.cwd())
    .option(
      "--timeout-ms <ms>",
      "Terminate the command after this many milliseconds.",
    )
    .option("--json", "Print machine-readable result JSON.", false)
    .action(async (commandParts: string[], options: RunOptions) => {
      const command = commandParts.map(shellQuote).join(" ");
      const result = await runCommand(command, {
        runId: options.runId,
        baseDir: options.dir,
        cwd: options.cwd,
        timeoutMs: options.timeoutMs
          ? Number.parseInt(options.timeoutMs, 10)
          : undefined,
      });
      if (options.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(pc.green("AgentTrail run recorded"));
        console.log(`Run: ${result.run_id}`);
        console.log(
          `Exit: ${result.exit_code}${result.signal ? ` (${result.signal})` : ""}`,
        );
      }
      process.exitCode = result.exit_code ?? (result.signal ? 1 : 0);
    });

  program
    .command("start")
    .description("Create an empty trace run.")
    .requiredOption("--run-id <id>", "Run ID.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .action(async (options: CommonOptions & { runId: string }) => {
      const context = await startTrace(options.runId, { baseDir: options.dir });
      console.log(pc.green("AgentTrail trace started"));
      console.log(`Run: ${context.run_id}`);
      console.log(`Events: ${context.events_path}`);
    });

  program
    .command("record")
    .description("Record one trace event.")
    .requiredOption("--run-id <id>", "Run ID.")
    .requiredOption("--type <type>", "Event type.")
    .option("--severity <severity>", "Event severity.", "info")
    .requiredOption("--data <json>", "Event payload JSON.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .action(async (options: RecordOptions) => {
      const payload = JSON.parse(options.data) as Record<string, unknown>;
      const event = await recordByType(
        options.type,
        { run_id: options.runId, severity: options.severity, payload },
        { baseDir: options.dir },
      );
      console.log(pc.green("AgentTrail event recorded"));
      console.log(`Event: ${event.event_id}`);
      console.log(`Run: ${options.runId}`);
    });

  program
    .command("timeline")
    .description("Print a run timeline.")
    .option("--run-id <id>", "Run ID. Defaults to latest.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--format <format>", "text, json, or markdown.", "text")
    .action(async (options: TimelineOptions) => {
      const runId =
        options.runId ?? (await getLatestRunId({ baseDir: options.dir }));
      const timeline = await buildTimeline(runId, { baseDir: options.dir });
      if (options.format === "json")
        console.log(JSON.stringify(timeline, null, 2));
      else if (options.format === "markdown")
        console.log(renderTimelineMarkdown(timeline));
      else {
        console.log(`Run: ${timeline.run_id}`);
        console.log(`Events: ${timeline.summary.total_events}`);
        console.log(`Highest severity: ${timeline.summary.highest_severity}`);
        for (const item of timeline.events)
          console.log(`${item.index}. [${item.severity}] ${item.summary}`);
      }
    });

  program
    .command("incident")
    .description("Generate an incident report for a run.")
    .option("--run-id <id>", "Run ID. Defaults to latest.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--format <format>", "markdown, json, or html.", "markdown")
    .option("--out <path>", "Report output path.")
    .action(async (options: IncidentOptions) => {
      const runId =
        options.runId ?? (await getLatestRunId({ baseDir: options.dir }));
      const reportPath = await writeIncidentReport(runId, {
        baseDir: options.dir,
        format: options.format,
        out: options.out,
      });
      const report = await generateIncidentReport(runId, {
        baseDir: options.dir,
      });
      console.log(pc.green("AgentTrail incident report generated"));
      console.log(`Severity: ${report.severity}`);
      console.log(`Findings: ${report.findings.length}`);
      console.log(`Report: ${reportPath}`);
    });

  program
    .command("export")
    .description("Export a run as JSON, Markdown, or HTML to stdout.")
    .option("--run-id <id>", "Run ID. Defaults to latest.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--format <format>", "json, markdown, or html.", "json")
    .action(async (options: IncidentOptions) => {
      const runId =
        options.runId ?? (await getLatestRunId({ baseDir: options.dir }));
      const report = await generateIncidentReport(runId, {
        baseDir: options.dir,
      });
      if (options.format === "markdown")
        console.log(renderIncidentMarkdown(report));
      else if (options.format === "html")
        console.log(renderIncidentHtml(report));
      else console.log(JSON.stringify(report, null, 2));
    });

  program
    .command("open")
    .description(
      "Generate an HTML incident report for a run and optionally open it.",
    )
    .option("--run-id <id>", "Run ID. Defaults to latest.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--launch", "Open the report using the operating system.", false)
    .action(
      async (options: CommonOptions & { runId?: string; launch?: boolean }) => {
        const runId =
          options.runId ?? (await getLatestRunId({ baseDir: options.dir }));
        const reportPath = await writeIncidentReport(runId, {
          baseDir: options.dir,
          format: "html",
        });
        console.log(reportPath);
        if (options.launch) await openPath(reportPath);
      },
    );

  program
    .command("import-browserguard")
    .description("Import BrowserGuard JSONL events into an AgentTrail run.")
    .requiredOption("--run-id <id>", "Run ID.")
    .requiredOption("--path <path>", "BrowserGuard JSONL event path.")
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .action(async (options: ImportBrowserGuardOptions) => {
      const events = await importBrowserGuardEvents(
        options.runId,
        options.path,
        { baseDir: options.dir },
      );
      console.log(pc.green("BrowserGuard events imported"));
      console.log(`Imported: ${events.length}`);
    });

  program
    .command("demo")
    .description(
      "Create a deterministic demo run with policy, browser, file, network, and command events.",
    )
    .option("--dir <path>", "AgentTrail base directory.", ".agenttrail")
    .option("--json", "Print machine-readable JSON.", false)
    .action(async (options: CommonOptions & { json?: boolean }) => {
      const runId = "demo";
      await startTrace(runId, { baseDir: options.dir });
      await recordPrompt(
        {
          run_id: runId,
          severity: "info",
          payload: { model: "demo-model", preview: "Fix the auth bug." },
        },
        { baseDir: options.dir },
      );
      await recordToolCall(
        {
          run_id: runId,
          severity: "high",
          payload: {
            tool: "filesystem.read_file",
            resource: ".env",
            decision: "block",
            reason: "sensitive file",
          },
        },
        { baseDir: options.dir },
      );
      await recordBrowserAction(
        {
          run_id: runId,
          severity: "high",
          payload: {
            action_type: "navigate",
            target: "https://example.com?token=[redacted]",
            decision: "block",
          },
        },
        { baseDir: options.dir },
      );
      await recordFileAccess(
        {
          run_id: runId,
          severity: "medium",
          payload: {
            path: "src/auth.ts",
            operation: "write",
            decision: "allow",
          },
        },
        { baseDir: options.dir },
      );
      await recordNetworkAccess(
        {
          run_id: runId,
          severity: "low",
          payload: { url: "https://api.example.com/health", decision: "allow" },
        },
        { baseDir: options.dir },
      );
      await recordCommand(
        {
          run_id: runId,
          severity: "info",
          payload: { command: "npm test", exit_code: 0, duration_ms: 1234 },
        },
        { baseDir: options.dir },
      );
      const reportPath = await writeIncidentReport(runId, {
        baseDir: options.dir,
        format: "html",
      });
      const result = { run_id: runId, report_path: reportPath };
      if (options.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(pc.green("AgentTrail demo generated"));
        console.log(`Run: ${runId}`);
        console.log(`Report: ${reportPath}`);
      }
    });

  await program.parseAsync(process.argv);
}

async function recordByType(
  type: TraceEventType,
  event: {
    run_id: string;
    severity: TraceSeverity;
    payload: Record<string, unknown>;
  },
  options: AgentTrailOptions,
) {
  switch (type) {
    case "prompt":
      return recordPrompt(event as Parameters<typeof recordPrompt>[0], options);
    case "model_call":
      return recordModelCall(
        event as Parameters<typeof recordModelCall>[0],
        options,
      );
    case "tool_call":
      return recordToolCall(
        event as Parameters<typeof recordToolCall>[0],
        options,
      );
    case "browser_action":
      return recordBrowserAction(
        event as Parameters<typeof recordBrowserAction>[0],
        options,
      );
    case "policy_decision":
      return recordPolicyDecision(
        event as Parameters<typeof recordPolicyDecision>[0],
        options,
      );
    case "file_access":
      return recordFileAccess(
        event as Parameters<typeof recordFileAccess>[0],
        options,
      );
    case "network_access":
      return recordNetworkAccess(
        event as Parameters<typeof recordNetworkAccess>[0],
        options,
      );
    case "command":
      return recordCommand(
        event as Parameters<typeof recordCommand>[0],
        options,
      );
    case "approval":
      return recordApproval(
        event as Parameters<typeof recordApproval>[0],
        options,
      );
    case "note":
      return recordNote(event as Parameters<typeof recordNote>[0], options);
  }
}

async function openPath(path: string): Promise<void> {
  if (process.platform === "darwin") await execFileAsync("open", [path]);
  else if (process.platform === "win32")
    await execFileAsync("cmd", ["/c", "start", "", path]);
  else await execFileAsync("xdg-open", [path]);
}

function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_/:=.,@%+-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, "'\\''")}'`;
}

main().catch(async (error: unknown) => {
  await fs
    .writeFile(
      "/tmp/agenttrail-last-error.log",
      `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
      "utf8",
    )
    .catch(() => {});
  console.error(pc.red(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
});
