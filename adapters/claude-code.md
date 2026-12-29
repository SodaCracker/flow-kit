# Flow Kit Harness Shim — Claude Code

| Upstream / Workflow Primitive | Claude Code Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Invoke `Skill` tool or `/<x>` directly; for unlisted Tier-2 upstream skills, read `~/.flow-kit/vendor/flat/<x>/SKILL.md`. |
| `AskUserQuestion` | Native `AskUserQuestion` tool. |
| `/clear` | Native `/clear` after persisting brief/spec/handoff to disk and emitting Checkpoint Card. |
| `/compact` | Native `/compact` or `handoff`. |
| Authorized delegation | Use available agent profiles and supported model aliases. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
