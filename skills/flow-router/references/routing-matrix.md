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

After summarizing, check whether remaining context can hold the next step and its verification. If it still cannot, stale context causes repeated errors, or the work genuinely needs another model, suggest a new chat once at a safe boundary. Explain the gain against lost context. Keep the current model for a context-only handoff. Do not interrupt useful work or open a chat yourself. If the user stays, continue under current settings and state any verification gap.

Use existing paths or a short summary. Preserve pending changes and permissions. Put the starter alone in a copyable block.

🚦 **【阶段收口 · 建议新开对话】**
- **换窗原因**　<当前限制和预期收益>
- **新窗建议**　<客户端、已确认可用的模型和推理强度，或仅建议档位>
- **新窗首句**

```text
在 <项目和路径> 继续 <未完成目标>。已验证 <证据、改动和失败尝试>。遵守 <约束与授权范围>，下一步 <行动>，用 <验收方法> 验证。
```
