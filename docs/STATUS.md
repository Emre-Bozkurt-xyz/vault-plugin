# Status

A snapshot. Overwrite lines; history is `git log`. Last updated: 2026-12-17.

## What exists

- The package for Claude, Codex and Antigravity, generated from one config.
- The session-start hook.
- One skill, `take-the-tour` (a first draft, not yet through evals).
- Checks: the rules, unit tests, each app's own validator, and a recorder that
  shows what Claude Code and Codex send to a model.

## Next

The plan's open steps (Vault repo, `docs/38_AGENT_PLUGIN_PLAN.md`): finish step 1
below, then `write-notes` and the eval setup, then the other four skills.

## Waiting on Emre

- Publish the repo on GitHub (public).
- Sign in to Vault once from each app with the plugin installed. Antigravity's
  CLI is not signed in to Google on this laptop, so its hook has been loaded but
  not seen reaching a model.

## Known issues

- CI has not run yet; it starts with the first push.
