# Vault

Work in your [Vault](https://vault.ems-place.com) notes from your AI assistant:
find, write, organize and plan in Markdown documents, with a knowledge base all
your assistants share.

Includes the connection to Vault, skills that show what is possible there, and a
short reminder at the start of a session that you may have notes on the project
you have open.

## Set up

1. Install the plugin and sign in to Vault when your app asks. You need a Vault
   account.
2. Ask: *"Give me a tour of my Vault."*

In Codex, open `/hooks` once to allow the session reminder. It needs Node.js;
everything else works without it.

## Privacy

Your assistant acts with your own Vault permissions, and you can disconnect it
in Vault under Settings → Connected apps. The reminder reads the name of the
open git project on your machine; it sends nothing and writes nothing. See
[Vault's privacy policy](https://vault.ems-place.com/privacy).
