// Asks each AI app's own CLI whether it accepts the plugin. Apps that are not
// installed are skipped, and said to be. Codex installs into a throwaway home,
// so nothing on this machine changes.
//
//   node scripts/clients.mjs [--require claude,codex]

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { CONFIG, PLUGIN_DIR, ROOT } from "./build.mjs";

const required = process.argv.includes("--require")
  ? process.argv[process.argv.indexOf("--require") + 1].split(",")
  : [];
let failed = false;

// A shell, because on Windows these CLIs are .cmd files. Arguments are ours.
function run(command, env = {}) {
  const result = spawnSync(command, { cwd: ROOT, shell: true, encoding: "utf8", env: { ...process.env, ...env } });
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}`.trim(), stdout: result.stdout };
}

function client(name, versionCommand, check) {
  const version = run(versionCommand);
  if (!version.ok) {
    console.log(`- ${name}: not installed, skipped`);
    if (required.includes(name)) failed = true;
    return;
  }
  const problem = check();
  console.log(`${problem ? "✗" : "✓"} ${name} ${version.stdout.trim().split("\n")[0]}${problem ? `\n${problem}` : ""}`);
  if (problem) failed = true;
}

client("claude", "claude --version", () => {
  for (const target of [PLUGIN_DIR, "."]) {
    const result = run(`claude plugin validate --strict "${target}"`);
    if (!result.ok) return result.output;
  }
  return null;
});

client("codex", "codex --version", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "codex-home-"));
  try {
    const env = { CODEX_HOME: home };
    const steps = [
      `codex plugin marketplace add "${ROOT}"`,
      `codex plugin add ${CONFIG.name}@${CONFIG.marketplace.name}`,
    ];
    for (const step of steps) {
      const result = run(step, env);
      if (!result.ok) return result.output;
    }
    const servers = run("codex mcp list", env);
    return servers.output.includes(CONFIG.url) ? null : `The MCP server is missing:\n${servers.output}`;
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

client("agy", "agy --version", () => {
  const result = run(`agy plugin validate --json "${PLUGIN_DIR}"`);
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    return result.output;
  }
  // Files meant for the other apps, which Antigravity says it ignores.
  const others = new Set(["plugin.json", "mcp.json", "hooks/hooks.json"]);
  const findings = report.findings.filter(
    ({ severity, file }) => severity === "error" || (severity === "warning" && !others.has(file)),
  );
  return findings.length > 0 ? JSON.stringify(findings, null, 2) : null;
});

process.exit(failed ? 1 : 0);
