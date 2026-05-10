import { spawn } from "node:child_process";
import { createId } from "./ids.js";
import { redactText } from "./redact.js";
import { recordCommand } from "./recorders.js";
import { startTrace } from "./store.js";
import type { RunCommandOptions } from "./types.js";

export type RunCommandResult = {
  run_id: string;
  exit_code: number | null;
  signal: NodeJS.Signals | null;
  duration_ms: number;
  stdout: string;
  stderr: string;
};

export async function runCommand(
  command: string,
  options: RunCommandOptions = {},
): Promise<RunCommandResult> {
  const runId = options.runId ?? createId("run");
  const cwd = options.cwd ?? process.cwd();
  await startTrace(runId, options);
  await recordCommand(
    {
      run_id: runId,
      severity: "info",
      payload: { command, cwd },
    },
    options,
  );

  const started = Date.now();
  const result = await spawnShellCommand(command, {
    cwd,
    env: options.env,
    timeoutMs: options.timeoutMs,
  });
  const durationMs = Date.now() - started;
  const severity = result.exitCode === 0 ? "info" : "high";
  await recordCommand(
    {
      run_id: runId,
      severity,
      payload: {
        command,
        cwd,
        exit_code: result.exitCode,
        signal: result.signal,
        duration_ms: durationMs,
        stdout_preview: redactText(result.stdout, 2000),
        stderr_preview: redactText(result.stderr, 2000),
      },
    },
    options,
  );

  return {
    run_id: runId,
    exit_code: result.exitCode,
    signal: result.signal,
    duration_ms: durationMs,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function spawnShellCommand(
  command: string,
  options: { cwd: string; env?: NodeJS.ProcessEnv; timeoutMs?: number },
): Promise<{
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
}> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    const timer =
      options.timeoutMs && options.timeoutMs > 0
        ? setTimeout(() => {
            child.kill("SIGTERM");
          }, options.timeoutMs)
        : undefined;

    child.stdout?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stdout += text;
      process.stdout.write(text);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stderr += text;
      process.stderr.write(text);
    });
    child.on("error", (error) => {
      if (timer) clearTimeout(timer);
      reject(error);
    });
    child.on("close", (exitCode, signal) => {
      if (timer) clearTimeout(timer);
      resolve({ exitCode, signal, stdout, stderr });
    });
  });
}
