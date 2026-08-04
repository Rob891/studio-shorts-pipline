import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const next = resolve(root, "node_modules", ".bin", "next");
const uvicorn = resolve(root, "voice-service", ".venv", "bin", "uvicorn");

for (const [name, executable] of [["Next.js", next], ["Kokoro voice", uvicorn]]) {
  if (!existsSync(executable)) {
    console.error(`${name} is not installed at ${executable}`);
    process.exit(1);
  }
}

const children = [
  spawn(uvicorn, ["app.main:app", "--reload", "--port", "8000"], {
    cwd: resolve(root, "voice-service"),
    env: { ...process.env, PYTORCH_ENABLE_MPS_FALLBACK: "1" },
    stdio: "inherit",
  }),
  spawn(next, ["dev", ...process.argv.slice(2)], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  }),
];

let stopping = false;

function stop(signal = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(signal));
}

for (const child of children) {
  child.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
    stop();
  });
  child.on("exit", (code, signal) => {
    if (!stopping) {
      process.exitCode = code ?? (signal ? 1 : 0);
      stop();
    }

    if (children.every((process) => process.exitCode !== null || process.signalCode !== null)) {
      process.exit();
    }
  });
}
