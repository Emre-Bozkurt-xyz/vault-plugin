// Tells the agent which project is open, the one thing Vault's server cannot
// know, so it thinks to look for notes about it.
//
// It reads this session's folder name and the git remote's name, both from
// disk. It opens no connection, starts no program and writes no file. Outside
// a git repository, or if anything goes wrong, it says nothing.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The nearest folder at or above `start` that holds a `.git`. */
function repositoryRoot(start) {
  for (let folder = path.resolve(start); ; folder = path.dirname(folder)) {
    if (fs.existsSync(path.join(folder, ".git"))) return folder;
    if (path.dirname(folder) === folder) return null;
  }
}

/** Where the repository keeps its config; `.git` is a file in a worktree. */
function gitFolder(root) {
  const entry = path.join(root, ".git");
  if (fs.statSync(entry).isDirectory()) return entry;
  const target = fs.readFileSync(entry, "utf8").match(/^gitdir:\s*(.+)$/m)?.[1]?.trim();
  if (!target) return null;
  const folder = path.resolve(root, target);
  const common = path.join(folder, "commondir");
  return fs.existsSync(common) ? path.resolve(folder, fs.readFileSync(common, "utf8").trim()) : folder;
}

/**
 * A name fit to put in front of a model: a repository can be called anything,
 * so keep to plain characters and a short length.
 */
function plain(name) {
  const cleaned = name.replace(/\.git$/i, "");
  return /^[\w.-]{1,60}$/.test(cleaned) && /\w/.test(cleaned) ? cleaned : null;
}

/** The project's name: its remote's, which is the same on every machine, else its folder's. */
export function projectName(cwd) {
  const root = repositoryRoot(cwd);
  if (!root) return null;
  const config = path.join(gitFolder(root) ?? "", "config");
  const remotes = fs.existsSync(config) ? fs.readFileSync(config, "utf8") : "";
  // Only the last part of the address: the rest can carry an account or a token.
  const remote = remotes.match(/\[remote "origin"\][^[]*?^\s*url\s*=\s*(\S+)\s*$/m)?.[1];
  return plain(remote?.split(/[/:\\]/).pop() ?? "") ?? plain(path.basename(root));
}

export function contextFor(project) {
  return [
    `The open project is "${project}". The user's Vault may have notes on it: their knowledge base usually keeps one per project, with its status, decisions and where things are.`,
    "Look there before work that depends on the project's history or on how the user likes things done. Skip it for work the code alone answers.",
    "When the user decides something that later sessions will need, write it back to that note, following the knowledge base's own rules.",
  ].join("\n");
}

async function main() {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const event = JSON.parse(input);
  const cwd = event.cwd || event.workspacePaths?.[0];
  const project = cwd ? projectName(cwd) : null;
  if (!project) return null;

  const context = contextFor(project);
  return process.argv[2] === "antigravity"
    ? { injectSteps: [{ systemMessage: { systemMessage: context } }] }
    : { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const answer = await main().catch(() => null);
  // Antigravity wants an object every time; the others take silence.
  if (answer || process.argv[2] === "antigravity") console.log(JSON.stringify(answer ?? {}));
}
