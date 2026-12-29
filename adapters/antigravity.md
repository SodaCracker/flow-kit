# Flow Kit Harness Shim — Antigravity

| Upstream / Workflow Primitive | Antigravity Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Read `<x>/SKILL.md` via `read_file` (check workspace `.agents/skills/`, `~/.gemini/config/plugins/*/skills/`, `~/.gemini/config/skills/`, and for Tier-2 upstream skills `<flow-kit>/.vendor/_flat/<x>/SKILL.md` or `~/.flow-kit/vendor/flat/<x>/SKILL.md`). |
| `AskUserQuestion` | Use `ask_question` for multi-option/multi-select divergence; plain concise text for simple yes/no. |
| `/clear` | Save brief/spec/handoff to disk and emit the `🚦 阶段收口 · 换窗路标` Checkpoint Card instructing the user to open a New Chat. |
| `/compact` | Suggest native `/compact` or write a portable handoff to `%TEMP%` (`/tmp`) via `handoff`. |
| Authorized delegation | Keep the active Orchestrator pair. Use an existing agent profile only if the client supports it. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
