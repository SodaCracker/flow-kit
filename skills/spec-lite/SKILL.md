---
name: spec-lite
description: Lightweight 1-turn alignment and 10-line micro-spec for small or well-scoped tasks. Use when requirements are mostly clear and touch at most 2 files without schema or public contract changes.
---

# Spec (Lite)

Fast, single-turn alignment and micro-spec for small/medium scoped changes.

## Process

1. **Inspect target seam & project slot**
   - Read the relevant target files and `.agents/flow-project.md` (plus `GLOSSARY.md` if present).

2. **Auto-escalation check**
   - Escalate immediately to upstream `grill-me` → `to-spec` → `to-tickets` (or `to-questionnaire` for external stakeholder gaps; `wayfinder` if fog-bound) whenever ANY applies:
     - Touches **≥ 3 modules** or alters DB schema / public API contracts.
     - Requires **≥ 3 separate vertical tickets** or cross-repo coordination.
     - Has unresolved multi-role business policy conflicts.
   - **Upstream Resolution**: Read `../../.vendor/mattpocock-skills/skills/{engineering,productivity,misc}/<skill>/SKILL.md` (fallback: `~/.flow-kit/vendor/mattpocock-skills/skills/*/<skill>/SKILL.md` or installed client skill path).

3. **Ask at most 3 high-leverage questions (1 turn)**
   - If unambiguous, ask **0** questions and proceed directly.
   - Otherwise, ask at most **3** concise multiple-choice questions in 1 turn (recommended option first).

4. **Emit 10-line Micro-Spec**
   - **Goal**: 1 sentence.
   - **Target Seams/Files**: exact paths.
   - **Non-Goals**: what we explicitly will not touch.
   - **Invariants**: what must remain true.
   - **Verification Command**: exact test/lint command (respecting `.agents/flow-project.md`).
   - **Window guidance**: If context is still clean (< 5 files read, 1–2 turns), state `是否换窗：⚡ 无需换窗，可直接在本窗进入 tdd-lite`. Otherwise emit `🚦 阶段收口 · 换窗路标` recommending `⚡ 主力工程档`.
