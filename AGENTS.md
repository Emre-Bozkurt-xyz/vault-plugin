# Vault plugin agent guide

The contract for every agent in this repo. Rules live here, not in vendor files
or private memory.

This is the plugin that connects Claude, Codex and Antigravity to Vault
(`https://vault.ems-place.com`): its MCP server, skills and one hook. Repo
`C:\Things\vault-plugin`. Vault itself is `C:\Things\vault`; the plan for this
repo and its open steps are there, in `docs/38_AGENT_PLUGIN_PLAN.md`. Hub:
`.kb/projects/Vault plugin`.

## 1. Start here

Read this file, `docs/STATUS.md`, then the plan. Before touching a manifest or
the hook, read `docs/CLIENTS.md`: the apps' documentation is wrong in places, and
that file says what was seen to work.

## 2. The one rule

**A skill teaches what is possible and what good looks like. How to use a tool
comes only from Vault's server**, which changes with every deploy.

So no tool names, parameters, extension action ids or block syntax in a skill or
in the hook's text. Say "read the guide on boards" or "show the moves before
making them". `npm run check` fails on anything that looks like one. If a skill
needs a fact the server does not give, add it to the server.

`write-notes` is also served by Vault, for apps without the plugin. After
changing it run `npm run server-guide`, which writes the copy in the Vault repo;
`npm run check` fails while the two differ.

Also:

- The user's own knowledge base rules outrank a skill. Say so where it matters.
- Codex shows a model only a skill's name, not its description, so a name must
  say what the skill is for. Antigravity does not add the plugin's name in
  front. Two or more plain words, starting with a verb.
- Descriptions say "Vault (vault.ems-place.com)" and when to use the skill. All
  of them together stay under 2,400 characters: every session pays for them.
- A skill earns its place in evals (plan §7). One that does no better than no
  plugin is rewritten or cut.

## 3. Files

`plugin.config.json` is the one place for names, texts, version and address.
`scripts/build.mjs` writes every manifest from it. Never edit a generated file
(`plugin.json`, `mcp.json`, `mcp_config.json`, `hooks.json`, `hooks/hooks.json`,
the `.claude-plugin`, `.antigravity-plugin` and `.agents` files). They are
committed, because apps install straight from git.

`name` (`vault`) and the marketplace name (`ems-place`) are permanent:
changing either breaks every install.

## 4. Done means verified

```
npm run build && npm run check && npm test && npm run clients && npm run seen
```

`seen` is the one that counts after a change to a manifest or the hook: it
records what reaches the model. With a local Vault running under
`MCP_DEV_USER_ID` (see Vault's `AGENTS.md` §5), `npm run seen -- --url
http://localhost:3000/api/mcp` also proves the connection.

After changing a skill, measure it: `node evals/run.mjs` asks the same things
with the plugin and with only its connection, against that local Vault (it also
needs `npm run collab` there), and `node evals/judge.mjs` compares the results
blind. These are real model calls on the user's plan, so run the cases that
matter (`--case a,b --runs 1`) while working and all of them at the end. Write a
skill against what goes wrong without it; what models already do well needs no
words. Never tune a skill to a case marked `heldOut`.

`clients` and `seen` use throwaway homes. Never install a test build into the
user's own apps, and never copy their credentials into a test.

## 5. Git and shipping

- Commit and push only when asked. A push to `main` is a release for anyone who
  updates, so raise `version` with every change users get; without it, apps keep
  the old copy.
- Short imperative subject; the body says why and how it was verified.

## 6. Ask first

A second hook, or one that does more than read the project's name; anything that
sends data anywhere; a dependency (there are none); renaming anything users type.

## 7. Docs

- `docs/STATUS.md`: a snapshot, overwritten, never a history.
- `docs/DECISIONS.md`: append-only, at most three sentences per row.
- `docs/CLIENTS.md`: what each app does, with the version and date it was seen.
- Progress is recorded only in the plan's "Open steps" table in the Vault repo.

Before reporting done, fix what your work made wrong in these, in the plan and in
the hub, and end your summary with `Docs: <files>` or `Docs: none (<reason>)`.
