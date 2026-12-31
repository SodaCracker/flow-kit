---
name: polite-xqc
description: Compare design options when direction is unclear, starting from scratch or facing an architecture or performance bottleneck. Use diagnosing-bugs for recurring failures.
---

# Polite xQc — Divergent Framing (No Code)

Break out of local-patch anchoring before converging. Accept messy, high-density inputs and force end-state architectural thinking without writing implementation code.

## Process

1. **Ingest messy dump without format friction**
   - Accept raw voice-to-text transcripts, rants, screenshots/recordings, or stack traces as-is.
   - Distill into three bullets: **(a) Core Outcome Desired**, **(b) Hidden Preferences**, **(c) Hard Invariants** (what must never break). Check `.agents/flow-project.md` if present.

2. **Refuse local micromanagement — propose 2 contrasting architectures**
   - **Option A (Radical / End-State)**: Unconstrained by existing file, table, or class boundaries (e.g., redesigning the data model or seam to eliminate an entire class of bugs).
   - **Option B (Pragmatic / Incremental)**: Smallest clean seam change that meets the bar without structural churn.

3. **Pre-flight adversarial self-review**
   - Critique your recommended option from a skeptical staff engineer's angle: list and resolve **3 concrete failure modes** (edge cases, migration/compat, performance/blast radius) before presenting the final recommendation.

4. **Hard stop before code — emit Direction Brief**
   - **Output zero implementation code.**
   - Within an active plan, return the options, tradeoffs, recommendation and risks with mitigations to that plan. Stop here. Let the planner record the user's decision.
   - For a standalone comparison use [brief-template.md](./references/brief-template.md). For analysis only, return it in chat. Save it to `.scratch/brief-<slug>.md` or the project's doc path only when authorized.
   - State the next skill from the brief. Keep this chat unless a handoff is warranted via `flow-router`.
