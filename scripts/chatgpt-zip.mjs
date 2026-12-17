// Packs the plugin for ChatGPT on the web ("Add ZIP file" on its Plugins page):
// the connection and the skills, without the hook, which OpenAI refuses in an
// uploaded package and which has nothing to read in a chat anyway.
//
//   node scripts/chatgpt-zip.mjs      writes dist/vault-chatgpt-<version>.zip

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { CONFIG, PLUGIN_DIR, ROOT, generatedFiles, serialize } from "./build.mjs";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vault-zip-"));
const files = generatedFiles();
const manifest = files[`${PLUGIN_DIR}/plugin.json`];
const servers = files[`${PLUGIN_DIR}/mcp.json`];

delete manifest.extensions["com.openai"].hooks;
const { origin } = new URL(CONFIG.url);
for (const server of Object.values(servers.mcpServers)) {
  // An uploaded package has to say how to sign in (OpenAI's packaging docs).
  server.extensions = {
    "com.openai": {
      auth: {
        type: "oauth",
        authorizationUrl: `${origin}/oauth/authorize`,
        tokenUrl: `${origin}/oauth/token`,
        registrationUrl: `${origin}/oauth/register`,
        client: { mode: "dcr" },
      },
    },
  };
}

fs.writeFileSync(path.join(folder, "plugin.json"), serialize(manifest));
fs.writeFileSync(path.join(folder, "mcp.json"), serialize(servers));
for (const part of ["skills", "assets"]) fs.cpSync(path.join(ROOT, PLUGIN_DIR, part), path.join(folder, part), { recursive: true });

const out = path.join(ROOT, "dist", `${CONFIG.name}-chatgpt-${CONFIG.version}.zip`);
fs.mkdirSync(path.dirname(out), { recursive: true });
// Windows ships a tar that writes ZIP files; elsewhere use zip.
const entries = ["plugin.json", "mcp.json", "skills", "assets"];
const packed =
  process.platform === "win32"
    ? spawnSync(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-c", "-f", out, ...entries], { cwd: folder, encoding: "utf8" })
    : spawnSync("zip", ["-q", "-r", out, ...entries], { cwd: folder, encoding: "utf8" });
if (packed.status !== 0) throw new Error(packed.stderr || "Could not write the ZIP.");
console.log(`Wrote ${out}`);
