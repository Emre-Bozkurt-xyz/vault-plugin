import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { CONFIG, PLUGIN_DIR, generatedFiles, staleFiles } from "../scripts/build.mjs";
import { checkSkills, serverKnowledgeIn } from "../scripts/check.mjs";
import { parseSkill } from "../scripts/skill-file.mjs";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-skills-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

test("committed manifests match the config", () => assert.deepEqual(staleFiles(), []));

test("every app gets the same name, version and address", () => {
  const files = generatedFiles({ ...CONFIG, version: "9.9.9", url: "https://example.test/mcp" });
  for (const file of ["plugin.json", ".claude-plugin/plugin.json", ".antigravity-plugin/plugin.json"]) {
    const manifest = files[`${PLUGIN_DIR}/${file}`];
    assert.equal(manifest.name, CONFIG.name);
    assert.equal(manifest.version, "9.9.9");
  }
  const addresses = JSON.stringify(files).match(/https:\/\/[^"]*\/mcp(?=")/g);
  assert.deepEqual(addresses, Array(3).fill("https://example.test/mcp"));
});

test("the open manifest keeps to the ten fields its version allows", () => {
  const allowed = ["$schema", "name", "version", "description", "author", "homepage", "repository", "license", "keywords", "extensions"];
  assert.deepEqual(Object.keys(generatedFiles()[`${PLUGIN_DIR}/plugin.json`]).filter((key) => !allowed.includes(key)), []);
});

test("what belongs to the server is caught in a skill", () => {
  const bad = "Call read_document.\nThen vault.tasks.addTask.\n:::pantry\nWrite :due[2026-01-01] and [[doc:abc]].";
  assert.deepEqual(serverKnowledgeIn(bad).map(({ line }) => line).sort(), [1, 2, 3, 4, 4]);
  assert.deepEqual(serverKnowledgeIn("Read the guide on boards first, at vault.ems-place.com."), []);
});

test("a skill must say what it is, when to use it, and fit", () => {
  const skill = (name, text) => {
    fs.mkdirSync(path.join(temp, name), { recursive: true });
    fs.writeFileSync(path.join(temp, name, "SKILL.md"), text);
  };
  skill("write-notes", "---\nname: write-notes\ndescription: Good notes in Vault. Use when writing one.\n---\nBody.\n");
  assert.deepEqual(checkSkills(temp).problems, []);

  skill("start", `---\nname: begin\ndescription: Helps.\n---\n${"line\n".repeat(130)}See references/more.md.\n`);
  const problems = checkSkills(temp).problems.join("\n");
  for (const expected of [/named "begin"/, /two or more words/, /say Vault/, /when to use it/, /131 lines/, /references\/more\.md/]) {
    assert.match(problems, expected);
  }
});

test("folded descriptions are read whole", () => {
  assert.equal(parseSkill("---\nname: a-b\ndescription: >-\n  One\n  two.\n---\nBody").fields.description, "One two.");
});
