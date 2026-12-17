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
