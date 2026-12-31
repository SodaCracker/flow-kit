# Flow Kit for Codex / ChatGPT

| Upstream instruction | Codex / ChatGPT action |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Use `$<x>` or read the plugin file or `~/.codex/skills/<x>/SKILL.md`. For unlisted Matt skills, read `~/.flow-kit/vendor/flat/<x>/SKILL.md`. |
| pstack method | Read `~/.flow-kit/vendor/pstack/<x>/SKILL.md` directly. Use the local entry if missing. Respect host permissions and the user's choice of source. Default to Matt for high-risk TDD and full reviews. |
| `AskUserQuestion` | Ask one numbered question per decision. Put the recommended option first. |
| `/clear` | Save an authorized handoff. For read-only tasks, keep it in chat. Use the Checkpoint Card to explain how to start a new thread with `/new`. |
| `/compact` | When authorized, use `$handoff` to save a summary to `%TEMP%` or `/tmp` before starting `/new`. |
| Authorized delegation | Use supported overrides only for a fresh agent. Otherwise inherit. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
