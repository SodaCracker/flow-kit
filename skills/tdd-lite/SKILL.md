---
name: tdd-lite
description: Coarse-grained test-first workflow (one batch red run, one batch green run). Use when implementing features or fixes test-first on standard slices.
---

# TDD (Lite)

Pragmatic behavior-focused TDD in **two test runs** (batch red → batch green) instead of micro-sliced multi-turn loops.

## Auto-Escalation Check

Escalate to upstream slice-by-slice `tdd` (and `implement-spec` if multi-ticket) when touching:
- Money/accounting, auth/permissions, complex state machines, or concurrency/idempotency.
- Any path listed under `High-Risk Paths` in `.agents/flow-project.md`.
- **Upstream Resolution**: Read `../../.vendor/mattpocock-skills/skills/{engineering,productivity,misc}/<skill>/SKILL.md` (fallback: `~/.flow-kit/vendor/mattpocock-skills/skills/*/<skill>/SKILL.md` or installed client skill path).

## Rules

1. **Test behavior at public seams**
   - Assert observable outputs/effects through the public interface using project domain terms (`GLOSSARY.md` / `AGENTS.md`). Ask only if the public boundary itself is ambiguous.
   - Keep expected values independent of the implementation (concrete literals/examples; never recompute with production formulas).
   - Use real local collaborators; mock only external I/O, network, clock, or randomness boundaries.

2. **Two-run Red → Green cycle**
   - **Batch Red (1 run)**: write focused tests covering happy path and key edge cases, then run the target test file **once** to confirm failure on the missing behavior.
   - **Batch Green (1 run)**: implement the clean solution in one pass, then run the target test file + project verification command (from `.agents/flow-project.md` if present) **once** to confirm all pass.
   - If Batch Green fails twice, stop guessing and escalate to `diagnosing-bugs-lite` or upstream `tdd`.

3. **Close the slice**
   - Pair with `code-review-lite` (or upstream `code-review` if escalated). Once committed/done, emit `🚦 阶段收口 · 换窗路标` before starting the next ticket.
