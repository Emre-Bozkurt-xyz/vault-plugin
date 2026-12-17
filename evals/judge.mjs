// A blind second opinion on a saved run: which notes would this person rather
// have? The judge sees the request and two results, A and B, never which had
// the skills. Each pair is judged twice with the order swapped, and counts only
// when both agree, so a taste for "the first one" cancels out.
//
//   node evals/judge.mjs [results file] [--model opus]
//
// The judge runs with no tools, no settings and no MCP servers.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { cases } from "./cases.mjs";

const folder = path.join(import.meta.dirname, "results");
const at = process.argv.indexOf("--model");
const model = at === -1 ? "opus" : process.argv[at + 1];
const file = process.argv[2]?.endsWith(".json")
  ? process.argv[2]
  : fs.readdirSync(folder).filter((name) => name.endsWith(".json")).sort().at(-1);
const { results } = JSON.parse(fs.readFileSync(path.join(folder, file), "utf8"));
const empty = fs.mkdtempSync(path.join(os.tmpdir(), "judge-"));

const show = (result) =>
  result.written.length === 0
    ? "(nothing was changed)"
    : result.written.map((note) => `=== ${note.path} ===\n${note.markdown}`).join("\n\n");

function ask(test, first, second) {
  const prompt = `Someone keeps their notes in an app where documents are Markdown, sit in folders, link to each other as [[...]], and have properties in a --- block (a summary shown in search, tags). A "- [ ]" line is a task, and :due[date] puts it on their calendar.

They asked their assistant this:
<request>
${test.prompt}
</request>

The notes they already had:
<before>
${test.seed.map(([where, markdown]) => `=== ${where} ===\n${markdown}`).join("\n\n")}
</before>

Two assistants did it. These are the notes each one wrote or changed:
<A>
${show(first)}
</A>
<B>
${show(second)}
</B>

You are that person, opening these in three months. Which would you rather have? Weigh, in this order: is anything wrong, lost or made up; can I find it and does it fit with my other notes; does it read quickly, with the point first; is there padding or decoration I did not need. Do not prefer one for being longer or more elaborate.

Answer with one line of JSON and nothing else: {"better": "A" or "B" or "same", "why": "<one sentence>"}`;
  const run = spawnSync(`claude -p --model ${model} --setting-sources "" --strict-mcp-config --tools "" --no-session-persistence`, {
    shell: true, cwd: empty, input: prompt, encoding: "utf8",
  });
  const answer = run.stdout.match(/\{[\s\S]*\}/)?.[0];
  if (!answer) throw new Error(`No verdict: ${run.stdout}${run.stderr}`);
  return JSON.parse(answer);
}

const tally = { full: 0, bare: 0, same: 0 };
for (const test of cases) {
  for (const full of results.filter((result) => result.case === test.name && result.arm === "full")) {
    const bare = results.find((result) => result.case === test.name && result.arm === "bare" && result.run === full.run);
    if (!bare) continue;
    const one = ask(test, full, bare);
    const two = ask(test, bare, full);
    const votes = [{ A: "full", B: "bare", same: "same" }[one.better], { A: "bare", B: "full", same: "same" }[two.better]];
    const verdict = votes[0] === votes[1] ? votes[0] : "same";
    tally[verdict] += 1;
    console.log(`${test.name} #${full.run}: ${verdict}${votes[0] === votes[1] ? "" : ` (split: ${votes.join(", ")})`}\n    ${one.why}\n    ${two.why}`);
  }
}
console.log(`\nWith skills better: ${tally.full}; connection only better: ${tally.bare}; no clear winner: ${tally.same}`);
fs.rmdirSync(empty);
