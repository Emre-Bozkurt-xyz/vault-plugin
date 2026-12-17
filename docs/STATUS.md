# Status

A snapshot. Overwrite lines; history is `git log`. Last updated: 2026-12-17.

## What exists

- The package for Claude, Codex and Antigravity, generated from one config.
- The session-start hook.
- Two skills. `write-notes` is measured: on 2026-12-17, two runs of eight cases
  with Sonnet, 72 of 72 checks and 30 of 30 on held-out cases, against 62 and 16
  with the connection alone; a blind judge preferred it 9 to 3, with 4 ties. One
  line on summaries was added after that run and checked on three cases.
  `take-the-tour` is a first draft with no cases yet.
- Vault serves the same advice as a guide. With it and no plugin, 71 of 72 checks
  and 18 of 30 held out (2026-12-17). What the plugin still adds is noticing that
  news in a chat makes a note out of date: all 12 misses are that one case.
- The eval runner, its cases and the blind judge (`evals/`).
- Checks: the rules, unit tests, each app's own validator, and a recorder that
  shows what Claude Code and Codex send to a model.

## Next

The plan's open steps (Vault repo, `docs/38_AGENT_PLUGIN_PLAN.md`): finish step 1
below, then cases for the tour, then the other four skills.

## Waiting on Emre

- Sign in to Vault once from each app with the plugin installed.

## Known issues

- `write-notes` was measured with Claude only. Codex and Antigravity receive it,
  but how well their models follow it has not been tried.
- The eval tool leaves its sandboxes in the temp folder (`claude-eval-*`).
