---
name: polite-xqc
description: Divergent first-principles framing and context de-noising before grill-me or spec-lite. Use when direction is unclear, starting 0-to-1 design, hitting architecture/performance dead-ends, or tackling recurring mystery bugs.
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

4. **Hard stop before code — emit Direction Brief + Checkpoint Card**
   - **Output zero implementation code.**
   - Format the chosen direction using [brief-template.md](./references/brief-template.md) (persist to `.scratch/brief-<slug>.md` or the project's doc path once the user picks a direction).
   - End with the `🚦 阶段收口 · 换窗路标` card routing next to `grill-me` (`🧠 深度推理档`) or `spec-lite` / `tdd-lite` (`⚡ 主力工程档`).
