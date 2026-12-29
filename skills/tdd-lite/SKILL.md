---
name: tdd-lite
description: Coarse-grained test-first workflow (one batch red run, one batch green run). Use when implementing features or fixes test-first on standard slices.
---

# TDD (Lite)

Pragmatic behavior-focused TDD in **two test runs** (batch red → batch green) instead of micro-sliced multi-turn loops.

## Auto-Escalation Check

Check `.agents/flow-project.md` if present. For payment, auth, security, persistence, concurrency, idempotency, complex state machines, schema changes, shared contracts or project risk paths, use full `tdd`. If risk, scope or evidence changes, reassess via `flow-router`. Preserve existing permissions.

## Rules

1. **Test behavior at public seams**
   - Assert observable outputs/effects through the public interface using project domain terms (`GLOSSARY.md` / `AGENTS.md`). Ask only if the public boundary itself is ambiguous.
   - Keep expected values independent of the implementation (concrete literals/examples; never recompute with production formulas).
   - Use real local collaborators; mock only external I/O, network, clock, or randomness boundaries.

2. **Two-run Red → Green cycle**
   - **Batch Red (1 run)**: write focused tests covering happy path and key edge cases, then run the target test file **once** to confirm failure on the missing behavior.
   - **Batch Green (1 run)**: implement the clean solution in one pass, then run the target test file + project verification command (from `.agents/flow-project.md` if present) **once** to confirm all pass.
   - On the first failed Green run, preserve the evidence and use `flow-router` to start full `diagnosing-bugs` before another fix. An expected Red failure is part of the test cycle.

3. **Close the slice**
   - After Green, check the changed code for duplication, temporary diagnostics and redundant comments. Use `simplify-lite` only for concrete cleanup. Reverify any edits before review.
   - Use `code-review-lite` to determine the review scope and depth. Keep the same chat unless the next ticket needs a handoff via `flow-router`.
