---
name: flow-router
description: Workflow GPS, Lite-vs-Full complexity router, New-Chat detector, and Model-Tier recommender. Use when deciding which skill to run next, whether to open a new chat, or which model tier to select.
---

# Flow Router — Workflow GPS & Checkpoint Rules

Route tasks cleanly across the adaptive pipeline:
`[polite-xqc (optional)] → [spec-lite | grill-me + to-spec + to-tickets] → [tdd-lite | tdd + implement-spec] → [code-review-lite | code-review] → [Checkpoint Card / handoff]`

## 1. Quick Routing Rules

- **Unclear direction / 0→1 / architecture bottleneck / recurring mystery bug** → `polite-xqc` first (no code).
- **Small scoped task** (≤ 2 files, no schema/contract change) → `spec-lite` → `tdd-lite` → `code-review-lite`.
- **Complex / High-Risk task** (≥ 3 modules, schema/API change, money/auth/concurrency, or ≥ 200 LOC) → upstream `grill-me` → `to-spec` → `to-tickets` → `tdd` / `implement-spec` → `code-review` (resolve unlisted upstream skills from `../../.vendor/_flat/<skill>/SKILL.md` or `~/.flow-kit/vendor/flat/<skill>/SKILL.md`).
- **Project overrides**: Check `.agents/flow-project.md` if present before routing.

## 2. Five New-Chat Signals (`🚦 阶段收口 · 换窗路标`)

Recommend opening a new chat whenever ANY of these 5 signals triggers (stay in current window for small unambiguous single-slice runs):
1. **Mode Switch**: Direction/Spec persisted to disk and shifting from divergent/alignment mode to deterministic coding.
2. **Slice Closed**: One vertical ticket/slice is implemented, reviewed, and committed; moving to the next ticket.
3. **Pivot / Failed Loop**: ≥ 2 failed hypotheses or a direction pivot polluted the context with dead-end logs.
4. **Smart Zone Budget**: > ~15 files read or > ~15 turns elapsed in the current window.
5. **Model Tier Switch (1 Chat = 1 Main Model)**: Moving between tiers (e.g., `⚡ → 🧠` after a failed debug/escalation, or `🧠 → ⚡` entering coding) requires persisting a brief/handoff and opening a new chat. Never manually switch the main model mid-conversation (it invalidates prompt cache and feeds noisy history to the new model). Exceptions: harness-native Plan/Execute handoff or fresh-context subagents.

## 3. Three Model Tiers & Checkpoint Card

Consult [routing-matrix.md](./references/routing-matrix.md) for the exact client-to-model mapping (`Antigravity`, `Claude Code`, `Codex`) and copy-paste **Checkpoint Card** template:
- `🧠 深度推理档` (Deep): `polite-xqc`, cross-module `grill-me` / `to-spec`, complex concurrency/money debugging, high-risk `code-review`.
- `⚡ 主力工程档` (Balanced): deterministic slice coding (`tdd-lite` / `implement`), standard tests, `code-review-lite`.
- `🪶 极速轻量档` (Fast): doc/KB sync, mechanical refactors, log triage, `flow-tour`.
