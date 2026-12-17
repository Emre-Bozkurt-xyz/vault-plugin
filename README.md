# Vault plugin

Use [Vault](https://vault.ems-place.com), a place for Markdown notes and
documents, from Claude, Codex and Google Antigravity. One install brings:

- **The connection.** Your assistant can find, read, write and organize your
  documents, with your permissions and nobody else's.
- **Skills.** What is possible in Vault, and what a good note, folder or plan
  looks like. Start with the tour.
- **A nudge at the start of a session**, so a coding agent remembers that you
  may have notes on the project it has open.

> Early days. The skills so far:
>
> - `write-notes`: leaves notes that are found, trusted and quick to read
> - `take-the-tour`: looks at what you have and offers something useful to do

## Install

You need a Vault account. Each app opens a browser window to sign in the first
time.

**Claude Code**

```
claude plugin marketplace add Emre-Bozkurt-xyz/vault-plugin
claude plugin install vault@ems-place
```

Then run `/mcp` in a session and sign in to Vault.

**Codex**

```
codex plugin marketplace add Emre-Bozkurt-xyz/vault-plugin
codex plugin add vault@ems-place
```

Codex keeps a plugin's hooks off until you have looked at them: open `/hooks`
to turn on the session nudge. Everything else works without it.

**Google Antigravity**

```
agy plugin install https://github.com/Emre-Bozkurt-xyz/vault-plugin/tree/main/plugins/vault
```

Then ask: *"Give me a tour of my Vault."*

## What it can see

- Your assistant reaches Vault as you, through Vault's own sign-in. You can see
  every connected app, what it did last, and disconnect it in Vault under
  Settings → Connected apps.
- The session nudge is [one short script](plugins/vault/hooks/session-start.mjs).
  It reads the name of the git project you have open and tells your assistant.
  It opens no connection and writes no file. It needs Node.js; without it, the
  nudge is skipped.
- [Vault's privacy policy](https://vault.ems-place.com/privacy)

## Your own Vault server

Vault is self-hosted. To point the plugin at your server, fork this repo, change
`url` (and `name`) in `plugin.config.json`, and run `npm run build`.

## Working on it

`AGENTS.md` has the rules. There is nothing to install: Node 20 or later.

```
npm run build      write each app's files from plugin.config.json
npm run check      the rules, and that the files are up to date
npm test           unit tests
npm run clients    ask the Claude, Codex and Antigravity CLIs to accept it
npm run seen       record what Claude Code and Codex really send to a model
```

MIT licensed.
