# Decisions

Append-only, at most three sentences per row. Decisions about the plugin as a
whole are in the Vault repo: `docs/DECISIONS.md` and `docs/38_AGENT_PLUGIN_PLAN.md`.

| Date | Decision | Why |
|---|---|---|
| 2026-12-17 | Manifests are generated from `plugin.config.json` and committed. | Five formats repeat the same name, version and address, and apps install from git, with no build step. |
| 2026-12-17 | No dependencies, not even for tests. | The hook runs on users' machines, and a small package is easy to review before trusting it. |
| 2026-12-17 | The root manifest uses Agent Plugins 1.0.0, with app-specific files beside it. | Codex 0.178 refuses 1.1.0 and Antigravity reads the open format only behind a flag (`docs/CLIENTS.md`). |
| 2026-12-17 | The marketplace is named `ems-place`. | It is permanent, and leaves room for plugins of other apps on that domain. Chosen while building, not yet reviewed by Emre. |
| 2026-12-17 | The plugin's id is `vault`, installed as `vault@ems-place`. It was `ems-vault` for its first hours, before anything was published. | Emre's choice: the marketplace name already says whose it is. |
| 2026-12-17 | Skills are measured against the plugin's connection alone, with checks on the notes that result, a blind judge and cases held out from tuning. | The eval tool's own baseline removes Vault altogether, which would only show that having it helps. |
| 2026-12-17 | `write-notes` drops an old value from a note but keeps the reason it changed. The blind judge would keep both. | Vault keeps every version, and an old date in a note can be read as the current one. Chosen while building, not yet reviewed by Emre. |
| 2026-12-17 | Vault's server serves `write-notes` as its guide `writing-notes`, generated from the skill; `npm run check` fails when the two differ. | Emre mostly uses general chats, and not every app takes a plugin. The skill stays the original, since it is what the evals cover. |
| 2026-12-17 | On news in passing, offer to update the note instead of doing it. The rule lives in Vault's instructions, so the skill's description no longer mentions news. | Emre's choice, for every connected assistant. With both, the plugin talked about notes in small talk. |
