# What each app does

Seen on the versions named here, on Windows, 2026-12-16 and 17. Where this
differs from an app's documentation, this is what happened. Check again after a
major update with `npm run clients` and `npm run seen`, and change the date.

| | Claude Code 2.1.351 | Codex 0.178.0 | Antigravity CLI 1.5.32 |
|---|---|---|---|
| Manifest | `.claude-plugin/plugin.json` | root `plugin.json`, Agent Plugins **1.0.0** | `.antigravity-plugin/plugin.json` |
| MCP server | in the manifest | `mcp.json` | `mcp_config.json` |
| Hooks | `hooks/hooks.json`, found by itself | `hooks/hooks.json`, only when the manifest names it | `hooks.json` |
| Hook's shell on Windows | Git Bash | PowerShell | `cmd.exe` |
| Plugin folder in a hook | `${CLAUDE_PLUGIN_ROOT}` | the same, filled in by Codex | the working directory |
| Skill the model sees | `vault:<name>` and description | `vault:<name>` **only** | `<name>` and description |
| Hook text reaches the model | seen | seen | seen, by asking it |
| Vault's tools reach the model | seen, local server | seen, local server | not seen yet |
| Installs from GitHub | seen | seen | validates from GitHub; not installed |
| Vault's sign-in | not tried yet | not tried yet | not tried yet |

## Differences that cost time

- **Codex refuses an Agent Plugins 1.1.0 manifest** with "missing or invalid
  plugin.json". The same package at 1.0.0 installs.
- **Codex does not find `hooks/hooks.json` by itself** when the manifest has a
  `com.openai` section, though its docs say it does. Without the `hooks` line
  nothing runs, and nothing says so.
- **Codex leaves out skill descriptions.** Its feature `omit_skill_descriptions`
  is on by default, so the name carries the meaning.
- **Codex keeps a plugin's hooks off** until the user trusts them in `/hooks`,
  and asks again when the script changes.
- **Antigravity reads the open format only behind flags**
  (`enable-agent-plugins-spec`), so it needs its own files. Its validator warns
  about the other apps' files; `scripts/clients.mjs` ignores those warnings.
- **OpenAI's public directory refuses packages with hooks** (from its docs). A
  submission needs a build without them.
- **Claude's chat app** loads the skills and the server and ignores hooks; a
  top-level `bin/` folder would block installing there (from its docs).
- Codex sends the git remote to the model provider by itself, so a project name
  in a recorded request does not prove the hook ran.
- **Codex drops an MCP server whose entry has an `extensions` section**, even the
  `com.openai` sign-in block OpenAI's docs ask for in submissions, and says
  nothing. `mcp.json` stays without one.
- **In chats** (from each app's docs, 2026-12-17; not tried): claude.ai takes the
  plugin from GitHub for the whole account, with its skills and connection.
  ChatGPT on the web can take a ZIP (`npm run zip`), depending on the plan. No
  hook runs in an ordinary chat, and ours has nothing to say outside a git
  project.
- **claude.ai warns about manifest keys it does not know** when it syncs a
  marketplace (seen 2026-12-17 for `icon`, `privacyPolicyUrl` and
  `termsOfServiceUrl`; it drops them and syncs anyway). `claude plugin validate`
  2.1.351 does not catch this, so the Claude manifest carries only `displayName`
  and the server beyond the shared fields.
- A plugin on a claude.ai account also syncs to Claude Code. With the same plugin
  installed there, Claude Code loads the installed one and leaves the other out.
