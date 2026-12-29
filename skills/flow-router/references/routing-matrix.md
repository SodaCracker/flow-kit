# Model selection and handoff

Identify the running client from its session or tools. Installed clients and plugin paths do not identify it. Check the target's live choices once when needed. A main model picker and a delegation tool may expose different options. Never guess an ID, cross providers, or change defaults.

| Client | 🪶 极速轻量档 | ⚡ 主力工程档 | 🧠 深度推理档 |
|---|---|---|---|
| Antigravity | Helium / Hydrogen Low | Helium / Hydrogen Medium | Neon / Carbon High |
| Codex | Luna High | Sol Medium | Astra High |
| Claude Code | Haiku | Sonnet | Opus |

These are candidate families for a fresh context. Use only offered models and supported effort levels. Prefer the user's selection within a tier. If unavailable, choose a verified equivalent in this client that meets the quality bar. If unknown, inherit settings and give only the desired tier. Omit unsupported effort fields.

- Antigravity: check the visible picker or available `agy models` output. Respect an active Orchestrator planner/executor pair. Let the host dispatch. For custom agents use only existing profiles with supported tiers such as `inherit`, `flash` or `pro`. Never pass picker labels as agent IDs.
- Codex: check supported model and effort pairs via `list_agent_models` when exposed for delegation. Only use overrides on eligible fresh agents with permission.
- Claude Code: use available agent profiles and aliases from the current client. Use effort only where supported.

## When to hand off

Keep the current main model and effort throughout the chat, including retries and phase changes. A smaller remaining task alone never warrants a switch. More evidence, a stronger workflow or focused tests come first.

After summarizing, check before and after each subphase—and before large reads or verification—whether remaining context can hold the next step and its verification. Suggest a new chat once at a safe boundary if it still cannot fit, if the client shows `<= 30%` remaining with major work ahead, if no reading is visible after a large investigation and the next phase still needs large investigation, implementation or verification, if stale context causes repeated errors, or if the work genuinely needs another model. Finish only essential cleanup. Explain the reason, where work paused, any running tasks and remaining verification. Keep the current model and effort for a context-only handoff. Do not open a chat yourself.

For long writable tasks, keep one progress or handoff summary updated at key conclusions, permission changes, verified writes or subphase boundaries. Read-only tasks never write handoff files to disk; keep the summary in chat instead.

Give the card in the final reply and end the turn. Do not send it as a progress update or call tools after it. Resume in this chat only when the user explicitly asks to continue. Silence, a follow-up question alone and automatic context compaction do not resume the task.

When resuming after a handoff or automatic compaction, check the latest user instructions and authorization boundaries first. Verify each repo's branch, revision, worktree state, in-flight tasks and prior writes against actual state, treating current user instructions and live state as authoritative. Recheck only missing, changed or conflicting evidence, then continue from the first unfinished step without repeating writes or expanding authorization from the summary.

Use existing paths or a short summary. Preserve pending changes and permissions. Put the starter alone in a copyable block.

🚦 **【阶段收口 · 建议现在换窗】**
- **换窗原因**　<当前限制和预期收益>
- **暂停位置**　<已完成的工作、仍在运行的任务和待验证项>。如需在原窗继续，请回复「继续」。
- **新窗建议**　<客户端、已确认可用的模型和推理强度，或仅建议档位>
- **新窗首句**

```text
在 <项目和路径> 继续 <未完成目标>。已验证 <证据、改动和失败尝试>。遵守 <约束与授权范围>，下一步 <行动>，用 <验收方法> 验证。
```
