# Flow Kit Harness Shim — Antigravity

| Upstream / Workflow Primitive | Antigravity Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Read `<x>/SKILL.md` via `read_file` (check workspace `.agents/skills/`, `~/.gemini/config/plugins/*/skills/`, `~/.gemini/config/skills/`, and for Tier-2 upstream skills `<flow-kit>/.vendor/mattpocock-skills/skills/*/<x>/SKILL.md` or `~/.flow-kit/vendor/mattpocock-skills/skills/*/<x>/SKILL.md`). |
| `AskUserQuestion` | Use `ask_question` for multi-option/multi-select divergence; plain concise text for simple yes/no. |
| `/clear` | Save brief/spec/handoff to disk and emit the `🚦 阶段收口 · 换窗路标` Checkpoint Card instructing the user to open a New Chat. |
| `/compact` | Suggest native `/compact` or write a portable handoff to `%TEMP%` (`/tmp`) via `handoff`. |
| Parallel subagents | Use `invoke_subagent` (`research` for read-only audit/review, `self` for isolated implementation). |
| Model Tier → `🧠 深度推理档` | `Carbon (Medium/High)` or `Neon` (or native Plan Mode planning turn). |
| Model Tier → `⚡ 主力工程档` | `Hydrogen (Medium/High)` (native Plan Mode execution turn). |
| Model Tier → `🪶 极速轻量档` | `Flash` / `Hydrogen (Low)`. |
