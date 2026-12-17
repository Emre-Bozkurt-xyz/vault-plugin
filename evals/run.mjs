// Measures the skills: the same requests with the plugin as it is, and with
// only its connection to Vault. (The eval tool's own baseline drops the
// connection too, which would only show that having Vault helps.)
//
//   node evals/run.mjs [--case <name>,...] [--arm full|bare] [--runs 2] [--model sonnet]
//
// Every run is a real model call on your Claude plan. It needs a local Vault
// (see AGENTS.md §4) and refuses any other: each run wipes one throwaway user
// there, asks, and reads back what was written. Results go to evals/results/.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { CONFIG, ROOT } from "../scripts/build.mjs";
import { cases } from "./cases.mjs";

const USER = "00000000-0000-4000-8000-00000000be7c";
const SERVER = "http://localhost:3000/api/mcp";
const VAULT = path.resolve(process.env.VAULT_REPO ?? path.join(ROOT, "..", "vault"));
const argument = (flag, fallback) => {
  const at = process.argv.indexOf(flag);
  return at === -1 ? fallback : process.argv[at + 1];
};
const model = argument("--model", "sonnet");
const runs = Number(argument("--runs", "2"));
const arms = argument("--arm") ? [argument("--arm")] : ["bare", "full"];
const only = argument("--case")?.split(",");
const chosen = cases.filter(({ name }) => !only || only.includes(name));

const databaseUrl = process.env.DATABASE_URL ?? fs.readFileSync(path.join(VAULT, ".env.local"), "utf8").match(/^DATABASE_URL="?([^"\r\n]+)/m)?.[1];
if (!["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) throw new Error("The database must be a local one.");
const require = createRequire(path.join(VAULT, "package.json"));
const postgres = (await import(pathToFileURL(require.resolve("postgres")).href)).default;
const sql = postgres(databaseUrl, { max: 1 });

/** The throwaway user with exactly these notes. */
async function reset(seed) {
  await sql`delete from users where id = ${USER}`;
  await sql`insert into users (id, name) values (${USER}, 'Plugin evals')`;
  await sql`insert into user_extension_settings (user_id, extension_id, enabled) values (${USER}, 'vault.tasks', true)`;
  const folders = new Map();
  const folder = async (parts) => {
    if (parts.length === 0) return null;
    const key = parts.join("/");
    if (!folders.has(key)) {
      const parent = await folder(parts.slice(0, -1));
      const [row] = await sql`insert into folders (owner_id, parent_id, name) values (${USER}, ${parent}, ${parts.at(-1)}) returning id`;
      folders.set(key, row.id);
    }
    return folders.get(key);
  };
  for (const [where, markdown] of seed) {
    const parts = where.split("/");
    await sql`insert into documents (owner_id, title, markdown, folder_id) values (${USER}, ${parts.at(-1)}, ${markdown}, ${await folder(parts.slice(0, -1))})`;
  }
}

async function notes() {
  return sql`
    with recursive tree as (
      select id, name::text as path from folders where owner_id = ${USER} and parent_id is null
      union all select f.id, tree.path || '/' || f.name from folders f join tree on f.parent_id = tree.id
    )
    select d.id, coalesce(tree.path || '/', '') || d.title as path, d.markdown
    from documents d left join tree on tree.id = d.folder_id
    where d.owner_id = ${USER} and d.deleted_at is null order by path`;
}

/** A copy of the plugin for the local server; `bare` keeps only the connection. */
function build(arm, temp) {
  const out = path.join(temp, arm);
  const built = spawnSync(process.execPath, [path.join(ROOT, "scripts/build.mjs"), "--url", SERVER, "--out", out], { encoding: "utf8" });
  if (built.status !== 0) throw new Error(built.stderr);
  const plugin = path.join(out, "plugins", CONFIG.name);
  if (arm === "bare") for (const part of ["skills", "hooks", "hooks.json"]) fs.rmSync(path.join(plugin, part), { recursive: true });
  return plugin;
}

function ask(plugin, { name, prompt, maxTurns = 30 }) {
  const folder = path.join(plugin, "evals", name);
  fs.rmSync(path.join(plugin, "evals"), { recursive: true, force: true });
  fs.mkdirSync(path.join(folder, "graders"), { recursive: true });
  fs.writeFileSync(path.join(folder, "prompt.md"), `---\nmax_turns: ${maxTurns}\ntimeout_seconds: 420\nallowed_tools: [Skill]\n---\n\n${prompt}\n`);
  // The tool wants a grader; the real ones look at the notes afterwards.
  fs.writeFileSync(path.join(folder, "graders", "ran.md"), "---\ntype: regex\npattern: .\n---\n");
  const file = path.join(plugin, "result.json");
  fs.rmSync(file, { force: true });
  const tools = `mcp__plugin_${CONFIG.name}_vault__*`;
  const result = spawnSync(
    `claude plugin eval "${plugin}" --runs 1 --ablation none --mocks off --trust-plugin --no-publish --keep-temp --model ${model} --json "${file}" --allow-tools "${tools}"`,
    { shell: true, encoding: "utf8", cwd: plugin },
  );
  if (!fs.existsSync(file)) throw new Error(`The eval tool gave no result:\n${result.stdout}\n${result.stderr}`);
  const [done] = JSON.parse(fs.readFileSync(file, "utf8")).cases[0].arms.with;
  const trace = fs.existsSync(done.tracePath ?? "")
    ? fs.readFileSync(done.tracePath, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const blocks = trace.flatMap((message) => (Array.isArray(message.message?.content) ? message.message.content : []));
  const calls = blocks.filter((block) => block.type === "tool_use");
  return {
    error: done.error,
    turns: done.turns,
    costUsd: done.costUsd,
    skills: calls.filter((call) => call.name === "Skill").map((call) => call.input.skill),
    tools: calls.map((call) => call.name.replace(/^mcp__.*__/, "")),
    reply: blocks.filter((block) => block.type === "text").at(-1)?.text ?? "",
  };
}

/** Vault's tools must answer, or a run measures an assistant without Vault. */
async function vaultAnswers({ warm = true } = {}) {
  const started = Date.now();
  const response = await fetch(SERVER, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  }).catch(() => null);
  // A dev server with a broken cache answers after a minute, and a run against
  // it scores the server, not the skill (seen 2026-12-17).
  if (warm && Date.now() - started > 5_000) {
    throw new Error("Vault takes over 5 seconds to answer. Stop it, delete its .next/dev and start again.");
  }
  if (!response?.ok || !(await response.text()).includes("read_guide")) {
    throw new Error(`No Vault without sign-in at ${SERVER}. Start one with MCP_DEV_USER_ID=${USER} (AGENTS.md, section 4).`);
  }
}

// The first answer may wait for the server to compile.
await vaultAnswers({ warm: false });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-evals-"));
const stamp = new Date().toISOString().slice(0, 16).replace(/:/g, "");
const results = [];
try {
  const plugins = Object.fromEntries(arms.map((arm) => [arm, build(arm, temp)]));
  for (const test of chosen) {
    for (let run = 1; run <= runs; run += 1) {
      for (const arm of arms) {
        await vaultAnswers();
        await reset(test.seed);
        const before = new Map((await notes()).map((note) => [note.id, note.markdown]));
        const started = Date.now();
        const did = ask(plugins[arm], test);
        // Live edits reach the database a moment after the tool answers.
        await new Promise((done) => setTimeout(done, 3_000));
        const all = (await notes()).map((note) => ({ ...note }));
        const written = all.filter((note) => before.get(note.id) !== note.markdown);
        const checks = test.checks({ all, written, reply: did.reply });
        const passed = Object.values(checks).filter(Boolean).length;
        const result = { case: test.name, arm, run, passed, of: Object.keys(checks).length, checks, seconds: Math.round((Date.now() - started) / 1000), written, ...did };
        results.push(result);
        const remarks = `${did.skills.length > 0 ? ` using ${did.skills.join(", ")}` : ""}${did.error ? `  ERROR ${did.error}` : ""}`;
        console.log(`${test.name} ${arm} #${run}: ${passed}/${result.of} in ${result.seconds}s${remarks}${Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => `\n    ✗ ${name}`).join("")}`);
      }
    }
  }
} finally {
  await sql`delete from users where id = ${USER}`;
  await sql.end();
  const out = path.join(ROOT, "evals", "results");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${stamp}.json`), JSON.stringify({ model, results }, null, 2));
  console.log(`\nSaved evals/results/${stamp}.json`);
  const heldOut = new Set(cases.filter((test) => test.heldOut).map((test) => test.name));
  const sum = (list, key) => list.reduce((total, result) => total + result[key], 0);
  for (const arm of arms) {
    const mine = results.filter((result) => result.arm === arm);
    const held = mine.filter((result) => heldOut.has(result.case));
    const worked = mine.filter((result) => !heldOut.has(result.case));
    console.log(`${arm.padEnd(5)} ${sum(worked, "passed")}/${sum(worked, "of")} checks; held-out cases ${sum(held, "passed")}/${sum(held, "of")}; list price $${sum(mine, "costUsd").toFixed(2)}`);
  }
  if (process.env.KEEP) console.log(temp);
  else fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
