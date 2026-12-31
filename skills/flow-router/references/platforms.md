# Planning capabilities

Use the current session's exposed modes, tools and skills. Files on disk and platform names alone do not establish availability. Respect explicit choices and reuse an active planner first. Otherwise prefer the host's native planning mode, then an available collaborative planning skill.

| Client | User entry when supported | Where to keep decisions |
|---|---|---|
| Codex | `/plan` or Plan mode | Current session plan |
| ChatGPT | `@Plan` | Current brief and comments |
| Claude Code | `/plan` | Current plan in Plan Mode or the planning sidebar |
| Antigravity | `/plan` | Implementation Plan artifact and review comments |

Only switch through an exposed, permitted control. For a manual switch, give the user the supported entry and never claim the switch succeeded without confirmation. Treat slash commands as user controls, never shell commands.

If planning tools are unavailable, explain the limitation and keep one plan in chat. If a specific tool or mode is required, wait for it or the user's agreement to a substitute. Keep the same approval boundary in every client.
