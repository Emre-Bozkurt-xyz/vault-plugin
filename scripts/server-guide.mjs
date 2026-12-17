// Vault serves the write-notes advice to every connected app as its guide
// "writing-notes", so chats that cannot install the plugin get it too. The skill
// is the original; this writes Vault's copy.
//
//   node scripts/server-guide.mjs            write it into the Vault repo
//   node scripts/server-guide.mjs --check    fail if Vault's copy is out of date
//
// The Vault repo is expected beside this one, or at VAULT_REPO.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PLUGIN_DIR, ROOT } from "./build.mjs";
import { parseSkill } from "./skill-file.mjs";

const VAULT = path.resolve(process.env.VAULT_REPO ?? path.join(ROOT, "..", "vault"));
const TARGET = path.join(VAULT, "content", "agents", "writing-notes.md");
const SOURCE = `${PLUGIN_DIR}/skills/write-notes/SKILL.md`;

export function serverGuide() {
  const { body } = parseSkill(fs.readFileSync(path.join(ROOT, SOURCE), "utf8"));
  return `---
title: Writing notes
slug: writing-notes
category: For agents
order: 10
generated_from: vault-plugin ${SOURCE} (edit it there, then npm run server-guide)
---

${body.trim().replace(/^# .*$/m, "# Writing notes")}
`;
}

/** "same", "different", or null when there is no Vault repo here to compare with. */
export function serverGuideState() {
  if (!fs.existsSync(path.join(VAULT, "content", "docs"))) return null;
  if (!fs.existsSync(TARGET)) return "different";
  return fs.readFileSync(TARGET, "utf8").replace(/\r\n/g, "\n") === serverGuide() ? "same" : "different";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const state = serverGuideState();
  if (state === null) throw new Error(`No Vault repo at ${VAULT}. Set VAULT_REPO.`);
  if (process.argv.includes("--check")) {
    console.log(state === "same" ? "Vault's guide matches the skill." : "Vault's guide is out of date: npm run server-guide");
    process.exit(state === "same" ? 0 : 1);
  }
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, serverGuide());
  console.log(`Wrote ${TARGET}`);
}
