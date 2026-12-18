// Writes every manifest the AI apps read from plugin.config.json, so a name,
// version or address is typed once.
//
//   node scripts/build.mjs                         write the generated files
//   node scripts/build.mjs --check                 fail if any is out of date
//   node scripts/build.mjs --url <mcp url> --out <dir>
//                                                  a copy for another server
//                                                  (a local one, or your own)
//
// Each app wants its own file. What was tested, and on which versions, is in
// docs/CLIENTS.md; read it before changing a format here.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.config.json"), "utf8"));
export const PLUGIN_DIR = `plugins/${CONFIG.name}`;

const SERVER = "vault";
const SCRIPT = "hooks/session-start.mjs";
const AGENT_PLUGINS = "https://agent-plugins.org/schemas/1.0.0";

/** Every generated file: repo-relative path to its JSON. */
export function generatedFiles(config = CONFIG) {
  const {
    name, displayName, version, description, shortDescription, url, homepage, repository,
    privacyPolicyUrl, termsOfServiceUrl, license, author, keywords, prompts, brandColor,
    onboardingSkill, marketplace,
  } = config;
  const identity = { name, version, description, author, homepage, repository, license, keywords };
  const source = `./${PLUGIN_DIR}`;

  return {
    // The open Agent Plugins format: Codex and ChatGPT, Cursor, Copilot, VS Code.
    // 1.0.0 on purpose: Codex 0.178 refuses 1.1.0.
    [`${PLUGIN_DIR}/plugin.json`]: {
      $schema: `${AGENT_PLUGINS}/plugin.schema.json`,
      ...identity,
      extensions: {
        "com.openai": {
          // Said outright: Codex 0.178 does not look for the default file when
          // this section is present, though its docs say it does.
          hooks: "./hooks/hooks.json",
          onboardingSkill: `./skills/${onboardingSkill}/SKILL.md`,
          interface: {
            displayName,
            shortDescription,
            longDescription: description,
            developerName: author.name,
            category: "Productivity",
            capabilities: ["Read", "Write"],
            websiteURL: homepage,
            privacyPolicyURL: privacyPolicyUrl,
            termsOfServiceURL: termsOfServiceUrl,
            defaultPrompt: prompts,
            brandColor,
            composerIcon: "./assets/icon.png",
            logo: "./assets/icon.png",
          },
        },
      },
    },
    [`${PLUGIN_DIR}/mcp.json`]: {
      $schema: `${AGENT_PLUGINS}/mcp.schema.json`,
      mcpServers: { [SERVER]: { type: "streamable-http", url } },
    },

    // Claude Code, Claude apps and Cowork. Only keys Claude knows: claude.ai
    // warns on every sync about any other (it did for an icon and the privacy
    // and terms links), though Claude Code's validator lets them pass.
    [`${PLUGIN_DIR}/.claude-plugin/plugin.json`]: {
      ...identity,
      displayName,
      mcpServers: { [SERVER]: { type: "http", url } },
    },

    // Google Antigravity. Its own files win over the open format above.
    [`${PLUGIN_DIR}/.antigravity-plugin/plugin.json`]: {
      $schema: "https://antigravity.google/schemas/v1/plugin.json",
      ...identity,
      displayName,
      logo: "assets/logo.svg",
      suggestedPrompts: prompts,
    },
    [`${PLUGIN_DIR}/mcp_config.json`]: { mcpServers: { [SERVER]: { serverUrl: url } } },

    // One script, started two ways. Claude Code and Codex share a file and both
    // set CLAUDE_PLUGIN_ROOT; Antigravity runs hooks from the plugin folder.
    [`${PLUGIN_DIR}/hooks/hooks.json`]: {
      hooks: {
        SessionStart: [
          {
            matcher: "startup|clear|compact",
            hooks: [
              {
                type: "command",
                command: `node "\${CLAUDE_PLUGIN_ROOT}/${SCRIPT}"`,
                timeout: 10,
              },
            ],
          },
        ],
      },
    },
    [`${PLUGIN_DIR}/hooks.json`]: {
      [name]: {
        SessionStart: [{ type: "command", command: `node ./${SCRIPT} antigravity`, timeout: 10 }],
      },
    },

    // The catalogs `plugin marketplace add` reads.
    ".claude-plugin/marketplace.json": {
      name: marketplace.name,
      description: marketplace.description,
      owner: { name: author.name },
      plugins: [{ name, source, description }],
    },
    ".agents/plugins/marketplace.json": {
      name: marketplace.name,
      interface: { displayName: marketplace.displayName },
      plugins: [
        {
          name,
          source: { source: "local", path: source },
          policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
          category: "Productivity",
        },
      ],
    },
  };
}

export const serialize = (value) => `${JSON.stringify(value, null, 2)}\n`;

/** Generated files whose content on disk differs, or that are missing. */
export function staleFiles(root = ROOT) {
  return Object.entries(generatedFiles())
    .filter(([file, value]) => {
      const full = path.join(root, file);
      return !fs.existsSync(full) || fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n") !== serialize(value);
    })
    .map(([file]) => file);
}

function write(root, files) {
  for (const [file, value] of Object.entries(files)) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, serialize(value));
  }
}

function main() {
  const argument = (flag) => {
    const at = process.argv.indexOf(flag);
    return at === -1 ? undefined : process.argv[at + 1];
  };
  const url = argument("--url");
  const out = argument("--out");

  if (process.argv.includes("--check")) {
    const stale = staleFiles();
    if (stale.length > 0) {
      console.error(`Out of date, run "npm run build":\n  ${stale.join("\n  ")}`);
      process.exit(1);
    }
    console.log("Generated files are up to date.");
    return;
  }

  if (url || out) {
    // Never into the repo: a local address must not end up in a commit.
    if (!url || !out) throw new Error("Pass --url and --out together.");
    new URL(url);
    const target = path.resolve(out);
    if (target === ROOT || target.startsWith(ROOT + path.sep)) throw new Error("--out must be outside the repo.");
    fs.cpSync(path.join(ROOT, "plugins"), path.join(target, "plugins"), { recursive: true });
    write(target, generatedFiles({ ...CONFIG, url }));
    console.log(`Wrote a copy for ${url} to ${target}`);
    return;
  }

  write(ROOT, generatedFiles());
  console.log(`Wrote ${Object.keys(generatedFiles()).length} files for ${CONFIG.name} ${CONFIG.version}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
