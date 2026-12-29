# Flow Kit Harness Shim — Codex / ChatGPT

| Upstream / Workflow Primitive | Codex / ChatGPT Equivalent |
|---|---|
| `Call the Skill tool with "<x>"` / `/<x>` | Invoke `$<x>` or read `~/.codex/skills/<x>/SKILL.md` / plugin skill path; for unlisted Tier-2 upstream skills, read `~/.flow-kit/vendor/flat/<x>/SKILL.md`. |
| `AskUserQuestion` | Ask concise numbered questions (1 decision per turn, recommended option first). |
| `/clear` | Persist brief/spec/handoff to disk and emit Checkpoint Card instructing user to start `/new` (New Thread). |
| `/compact` | Use `$handoff` to write a portable summary to `%TEMP%` (`/tmp`) before starting `/new`. |
| Authorized delegation | Use supported overrides only for a fresh agent. Otherwise inherit. |
| Model selection | Keep the session stable. See [client tiers and handoff](../skills/flow-router/references/routing-matrix.md). |
