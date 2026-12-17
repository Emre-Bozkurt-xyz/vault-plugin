// Shows what a model really receives from the plugin: the hook's text and the
// skills, per app, with no account and no cost. Each app runs in a throwaway
// home against a model server on this machine that records the request.
//
//   node scripts/seen.mjs            summary
//   node scripts/seen.mjs --full     the matching text as well
//   node scripts/seen.mjs --url <mcp url>
//                                    against a server that needs no sign-in (a
//                                    local Vault with MCP_DEV_USER_ID), also
//                                    checking that Vault's tools arrive

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { CONFIG, PLUGIN_DIR, ROOT } from "./build.mjs";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-seen-"));
const project = path.join(temp, "project");
fs.mkdirSync(path.join(project, ".git"), { recursive: true });
fs.writeFileSync(path.join(project, ".git", "HEAD"), "ref: refs/heads/main\n");
fs.writeFileSync(path.join(project, ".git", "config"), '[core]\n\trepositoryformatversion = 0\n[remote "origin"]\n\turl = https://github.com/someone/sample-project.git\n');
fs.mkdirSync(path.join(project, ".git", "refs"));
fs.mkdirSync(path.join(project, ".git", "objects"));

// A development build for another address never touches the repo.
const url = process.argv.includes("--url") ? process.argv[process.argv.indexOf("--url") + 1] : null;
let source = ROOT;
if (url) {
  source = path.join(temp, "build");
  const built = spawnSync(process.execPath, [path.join(ROOT, "scripts/build.mjs"), "--url", url, "--out", source], { encoding: "utf8" });
  if (built.status !== 0) throw new Error(built.stderr);
}

let requests = [];
const sse = (events) => events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
const usage = { input_tokens: 1, output_tokens: 1 };

const claudeReply = sse([
  { type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "fake", content: [], stop_reason: null, stop_sequence: null, usage } },
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "ok" } },
  { type: "content_block_stop", index: 0 },
  { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage },
  { type: "message_stop" },
]);
const item = { id: "msg_1", type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: "ok", annotations: [] }] };
const openaiReply = sse([
  { type: "response.created", response: { id: "resp_1", object: "response", status: "in_progress", output: [] } },
  { type: "response.output_item.done", output_index: 0, item },
  { type: "response.completed", response: { id: "resp_1", object: "response", status: "completed", output: [item], usage: { ...usage, total_tokens: 2 } } },
]);

const server = http.createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    if (request.method !== "POST" || !/\/(messages|responses)(\?|$)/.test(request.url)) {
      response.writeHead(404, { "content-type": "application/json" }).end("{}");
      return;
    }
    requests.push(body);
    if (process.env.SEEN_DUMP) fs.appendFileSync(process.env.SEEN_DUMP, `${body}\n`);
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.end(request.url.includes("messages") ? claudeReply : openaiReply);
  });
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;

/** This process's environment, less what would tie a run to a session around it. */
const outside = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|ANTHROPIC|CODEX)/.test(name)));

/** Runs a CLI without blocking the server above. */
function run(command, env) {
  return new Promise((done) => {
    const child = spawn(command, { cwd: project, shell: true, env: { ...outside, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    const timer = setTimeout(() => child.kill(), 90_000);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (output += chunk));
    child.on("close", () => {
      clearTimeout(timer);
      done(output);
    });
  });
}

const skills = fs.readdirSync(path.join(ROOT, PLUGIN_DIR, "skills"));
let failed = false;

async function app(name, command, env) {
  if (spawnSync(`${name} --version`, { shell: true }).status !== 0) {
    console.log(`- ${name}: not installed, skipped`);
    return;
  }
  requests = [];
  const output = await run(command, env);
  const seen = requests.join("\n");
  // Not the project's name alone: Codex sends the git remote by itself too.
  const hook = seen.includes("The open project is");
  const missing = skills.filter((skill) => !seen.includes(skill));
  const tools = !url || seen.includes("search_documents");
  const ok = hook && missing.length === 0 && tools;
  failed ||= !ok;
  console.log(
    `${ok ? "✓" : "✗"} ${name}: ${requests.length} request(s); hook text ${hook ? "received" : "MISSING"}; skills ${
      missing.length === 0 ? `received (${skills.length})` : `MISSING ${missing.join(", ")}`
    }${url ? `; Vault's tools ${tools ? "received" : "MISSING"}` : ""}`,
  );
  if (!ok) console.log(output.slice(-1500));
  if (process.argv.includes("--full")) {
    for (const text of [/[^"]*open project is[^"]*(?:\\"[^"]*)*/, ...skills.map((skill) => new RegExp(`.{0,60}${skill}.{0,260}`))]) {
      console.log(`    ${seen.match(text)?.[0]?.replace(/\\n/g, "\n    ") ?? "(nothing)"}\n`);
    }
  }
}

try {
  await app("claude", `claude -p hello --plugin-dir "${path.join(source, PLUGIN_DIR)}"`, {
    ANTHROPIC_BASE_URL: base,
    ANTHROPIC_API_KEY: "not-a-key",
    CLAUDE_CONFIG_DIR: path.join(temp, "claude"),
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  });

  const home = path.join(temp, "codex");
  fs.mkdirSync(home);
  fs.writeFileSync(
    path.join(home, "config.toml"),
    `model = "fake"\nmodel_provider = "recorder"\n\n[model_providers.recorder]\nname = "recorder"\nbase_url = "${base}/v1"\nwire_api = "responses"\n`,
  );
  const codex = { CODEX_HOME: home };
  if (spawnSync("codex --version", { shell: true }).status === 0) {
    spawnSync(`codex plugin marketplace add "${source}"`, { shell: true, env: { ...process.env, ...codex } });
    spawnSync(`codex plugin add ${CONFIG.name}@${CONFIG.marketplace.name}`, { shell: true, env: { ...process.env, ...codex } });
  }
  // The flag runs hooks nobody has reviewed yet. This home holds only ours.
  await app("codex", "codex exec --dangerously-bypass-hook-trust --skip-git-repo-check --ephemeral hello", codex);
} finally {
  server.close();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(failed ? 1 : 0);
