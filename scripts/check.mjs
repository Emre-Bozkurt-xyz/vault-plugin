// The rules that keep the plugin true and cheap (AGENTS.md, "The one rule"):
//
// - Generated files match plugin.config.json.
// - Skills and the hook teach what is possible and what good looks like. How to
//   use a tool comes from Vault's server, which changes with every deploy, so
//   naming a tool, an action or a block's syntax here is an error.
// - Every session pays for the skill descriptions, so they have a budget.

import fs from "node:fs";
import path from "node:path";

import { PLUGIN_DIR, ROOT, staleFiles } from "./build.mjs";

/** About 600 tokens for all descriptions together. */
export const DESCRIPTION_BUDGET = 2_400;
export const MAX_BODY_LINES = 120;

/** Text that belongs to the server, with why it may not be copied here. */
const SERVER_KNOWLEDGE = [
  [/\b[a-z]+(?:_[a-z0-9]+)+\b/g, "looks like a tool or parameter name"],
  [/\bvault\.[a-z]+\.[A-Za-z]+\b/g, "is an extension action id"],
  [/^\s*:::+\s*\w+/gm, "is a block's syntax"],
  [/:[a-z]+\[[^\]\n]*\]/g, "is an inline directive's syntax"],
  [/!?\[\[(?:doc|asset):/g, "is link or embed syntax"],
];

export function serverKnowledgeIn(text) {
  return SERVER_KNOWLEDGE.flatMap(([pattern, why]) =>
    [...text.matchAll(pattern)].map((match) => ({
      line: text.slice(0, match.index).split("\n").length,
      problem: `"${match[0].trim()}" ${why}; describe it in words, the server has the exact form`,
    })),
  );
}

/** Frontmatter (single-line or folded values) and body of a SKILL.md. */
export function parseSkill(source) {
  const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;
  const fields = {};
  let key = null;
  for (const line of match[1].split("\n")) {
    const field = line.match(/^([a-zA-Z-]+):\s*(.*)$/);
    if (field) {
      key = field[1];
      fields[key] = /^[>|]-?$/.test(field[2]) ? "" : field[2];
    } else if (key) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    }
  }
  return { fields, body: match[2] };
}

function markdownFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(full) : entry.name.endsWith(".md") ? [full] : [];
  });
}

export function checkSkills(skillsDir) {
  const problems = [];
  const relative = (file) => path.relative(ROOT, file).replace(/\\/g, "/");
  let descriptions = 0;

  for (const name of fs.readdirSync(skillsDir)) {
    const file = path.join(skillsDir, name, "SKILL.md");
    const report = (problem, line) => problems.push(`${relative(file)}${line ? `:${line}` : ""} ${problem}`);
    if (!fs.existsSync(file)) {
      report("is missing");
      continue;
    }
    const skill = parseSkill(fs.readFileSync(file, "utf8"));
    if (!skill) {
      report("has no frontmatter");
      continue;
    }

    const { name: declared, description = "" } = skill.fields;
    // Antigravity does not prefix skills with the plugin's name, so a name must
    // stand on its own beside every other plugin's.
    if (declared !== name) report(`is named "${declared}", not "${name}" like its folder`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(name)) report("needs a name of two or more words, joined by hyphens");
    if (!/\bVault\b/.test(description)) report("should say Vault in its description, or it triggers for any notes app");
    if (!/\bUse\b/.test(description)) report("should say when to use it in its description");
    if (description.length > 1_024) report("has a description over 1,024 characters");
    descriptions += name.length + description.length;

    const lines = skill.body.trim().split("\n").length;
    if (lines > MAX_BODY_LINES) report(`has ${lines} lines; move detail to references/ (at most ${MAX_BODY_LINES})`);

    for (const [, target] of skill.body.matchAll(/\b(references\/[\w./-]+\.md)\b/g)) {
      if (!fs.existsSync(path.join(skillsDir, name, target))) report(`points to ${target}, which does not exist`);
    }
  }

  if (descriptions > DESCRIPTION_BUDGET) {
    problems.push(`Skill descriptions take ${descriptions} characters of every session; the budget is ${DESCRIPTION_BUDGET}.`);
  }

  for (const file of markdownFiles(skillsDir)) {
    for (const { line, problem } of serverKnowledgeIn(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"))) {
      problems.push(`${relative(file)}:${line} ${problem}`);
    }
  }

  return { problems, descriptions };
}

async function main() {
  const { problems, descriptions } = checkSkills(path.join(ROOT, PLUGIN_DIR, "skills"));
  const stale = staleFiles().map((file) => `${file} is out of date: run "npm run build"`);
  const { contextFor } = await import(new URL(`../${PLUGIN_DIR}/hooks/session-start.mjs`, import.meta.url));
  const hook = serverKnowledgeIn(contextFor("example")).map(({ problem }) => `The hook's text: ${problem}`);

  const all = [...stale, ...problems, ...hook];
  if (all.length > 0) {
    console.error(all.join("\n"));
    process.exit(1);
  }
  console.log(`Rules hold. Skill descriptions: ${descriptions} of ${DESCRIPTION_BUDGET} characters.`);
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/check.mjs")) await main();
