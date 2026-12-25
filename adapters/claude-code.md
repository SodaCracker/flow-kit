# Flow Kit Harness Shim — Claude Code

| Upstream / Workflow Primitive | Claude Code Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Invoke `Skill` tool or `/<x>` directly; for unlisted Tier-2 upstream `mattpocock` skills, read `~/.flow-kit/vendor/mattpocock-skills/skills/*/<x>/SKILL.md`. |
| `AskUserQuestion` | Native `AskUserQuestion` tool. |
| `/clear` | Native `/clear` after persisting brief/spec/handoff to disk and emitting Checkpoint Card. |
| `/compact` | Native `/compact` or `handoff`. |
| Parallel subagents | Native parallel `Agent` / subagent tool calls. |
| Model Tier → `🧠 深度推理档` | `Opus` |
| Model Tier → `⚡ 主力工程档` | `Sonnet` |
| Model Tier → `🪶 极速轻量档` | `Haiku` |
