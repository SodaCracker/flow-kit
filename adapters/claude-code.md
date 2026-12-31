# Flow Kit for Claude Code

| Upstream instruction | Claude Code action |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Use the `Skill` tool or `/<x>` directly. For unlisted Matt skills, read `~/.flow-kit/vendor/flat/<x>/SKILL.md`. |
| pstack method | Read `~/.flow-kit/vendor/pstack/<x>/SKILL.md` directly. Use the local entry if missing. Respect host permissions and the user's choice of source. Default to Matt for high-risk TDD and full reviews. |
| `AskUserQuestion` | Native `AskUserQuestion` tool. |
| `/clear` | Prepare the Checkpoint Card before using `/clear`. Save the handoff only when authorized. |
| `/compact` | Native `/compact` or `handoff`. |
| Authorized delegation | Use available agent profiles and supported model aliases. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
