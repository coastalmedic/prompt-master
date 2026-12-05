# Prompt Master

Rewrites your rough prompt into a clearer, better-structured one before you send it.

Type a rough draft in the prompt box, then press **✨ Prompt Master** in the band just above the prompt (or run `/prompt-master`). The draft is replaced with an improved version that keeps your intent, facts, code and constraints, makes the goal explicit, and asks for assumptions where something is ambiguous. Review it and send. Didn't like it? Press **↩ Undo** to get your original back.

The rewrite uses one Sonnet call through your own session, so it counts toward your session cost.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install prompt-master --marketplace coastalmedic/prompt-master
```

Answer `y` to add the marketplace, then pick the **user** scope so it loads in every session.

From a shell:

```bash
claude plugin install prompt-master --marketplace coastalmedic/prompt-master
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `coastalmedic/prompt-master`, then Add plugin.

This repository is private, so the install needs a GitHub login on your machine (an SSH key, or `gh auth login` then `gh auth setup-git`).
