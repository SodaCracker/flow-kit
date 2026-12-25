# Flow Kit Routing Matrix & Checkpoint Card Template

## Client Model-Tier Mapping

| Tier | Use When | Antigravity | Claude Code | Codex / ChatGPT |
|---|---|---|---|---|
| `🧠 深度推理档` (Deep) | `polite-xqc`, cross-module `grill-me` / `to-spec`, race/money bugs, high-risk `code-review` | `Carbon (Medium/High)` / `Neon` (Plan Mode) | `Opus` | `GPT-5 High` / `o3` |
| `⚡ 主力工程档` (Balanced) | Spec-locked slice coding (`tdd-lite` / `implement`), tests, `code-review-lite` | `Hydrogen (Medium/High)` (Execute Mode) | `Sonnet` | Codex default |
| `🪶 极速轻量档` (Fast) | Doc/KB sync, mechanical renames, log filtering, `flow-tour` | `Flash` / `Hydrogen (Low)` | `Haiku` | `mini` |

> **Rule (1 Chat = 1 Main Model)**: Do not manually switch models mid-chat (busts prompt cache and drags noisy history). Persist a pointer and open a new chat with the target tier (exceptions: harness-native Plan/Execute handoff or fresh subagents).

## Standard Checkpoint Card Template

Always render the metadata as normal Markdown and put **only** the starter prompt inside its own standalone ````text` fenced code block (no `>` prefix), so every chat UI renders a clean one-click Copy button:

---
🚦 **【阶段收口 · 建议新开对话】**
- **落盘产物**：`<file path or ticket URL>`
- **换窗标志**：✅ `<Mode Switch | Slice Closed | Pivot/Failed Loop | Smart Zone | Model Tier Switch>`
- **推荐模型**：`<🧠 深度推理档 | ⚡ 主力工程档 | 🪶 极速轻量档>`（`<client model hint>`）
- **新窗首句（点击右上角一键复制）**：

```text
读取 <file path>，执行 <next skill/slice>，完成后跑 <verify gate> 与 <review skill>。
```
