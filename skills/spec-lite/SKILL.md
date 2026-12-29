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
   - If risk, scope or evidence changes, reassess via `flow-router`. Keep the original permissions. Choose only the requested deliverable. Do not automatically interview, publish a spec or create tickets.
   - Use full analysis for any of these cases:
     - Touches **≥ 3 modules** or alters DB schema / public API contracts.
     - Requires **≥ 3 separate vertical tickets** or cross-repo coordination.
     - Has unresolved multi-role business policy conflicts.
   - For unresolved stakeholder questions consider `to-questionnaire`. For unclear direction consider `wayfinder`.

3. **Ask at most 3 high-leverage questions (1 turn)**
   - If unambiguous, ask **0** questions and proceed directly.
   - Otherwise, ask at most **3** concise multiple-choice questions in 1 turn (recommended option first).

4. **Emit 10-line Micro-Spec**
   - **Goal**: 1 sentence.
   - **Target Seams/Files**: exact paths.
   - **Non-Goals**: what we explicitly will not touch.
   - **Invariants**: what must remain true.
   - **Verification Command**: exact test/lint command (respecting `.agents/flow-project.md`).
   - **Window guidance**: Continue here by default. Use `flow-router` only if a handoff would help.
