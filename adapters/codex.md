# Flow Kit Harness Shim — Codex / ChatGPT

| Upstream / Workflow Primitive | Codex / ChatGPT Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Invoke `$<x>` or read `~/.codex/skills/<x>/SKILL.md` / plugin skill path; for unlisted Tier-2 upstream `mattpocock` skills, read `~/.flow-kit/vendor/mattpocock-skills/skills/*/<x>/SKILL.md`. |
| `AskUserQuestion` | Ask concise numbered questions (1 decision per turn, recommended option first). |
| `/clear` | Persist brief/spec/handoff to disk and emit Checkpoint Card instructing user to start `/new` (New Thread). |
| `/compact` | Use `$handoff` to write a portable summary to `%TEMP%` (`/tmp`) before starting `/new`. |
| Parallel subagents | Dispatch parallel subagents if enabled; otherwise produce strictly isolated sequential sections (`## Standards`, then `## Spec`). |
| Model Tier → `🧠 深度推理档` | `GPT-5 High` / `o3` |
| Model Tier → `⚡ 主力工程档` | Codex default engineering model |
| Model Tier → `🪶 极速轻量档` | `mini` |
