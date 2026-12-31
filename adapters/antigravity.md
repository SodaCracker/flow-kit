# Flow Kit for Antigravity

| Upstream instruction | Antigravity action |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Use `read_file` to read `<x>/SKILL.md` from `.agents/skills/`, `~/.gemini/config/plugins/*/skills/` or `~/.gemini/config/skills/`. For Matt skills, also check `<flow-kit>/.vendor/_flat/<x>/SKILL.md` or `~/.flow-kit/vendor/flat/<x>/SKILL.md`. |
| pstack method | Read `~/.flow-kit/vendor/pstack/<x>/SKILL.md` directly. Use the local entry if missing. Respect host permissions and the user's choice of source. Default to Matt for high-risk TDD and full reviews. |
| `AskUserQuestion` | Use `ask_question` for multiple choices. Ask yes or no questions in plain text. |
| `/clear` | Save an authorized handoff. For read-only tasks, keep it in chat. Use the Checkpoint Card to explain how to start a new chat. |
| `/compact` | Suggest `/compact`. When authorized, use `handoff` to save a summary to `%TEMP%` or `/tmp`. |
| Authorized delegation | Keep the active Orchestrator pair. Use an existing agent profile only if the client supports it. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
