---
name: flow-tour
description: Interactive 3-minute onboarding tour and read-only sandbox walkthrough for newcomers learning the flow-kit workflow, Lite-vs-Full routing, new-chat signals, and model tiers.
---

# Flow Tour — 3-Minute Interactive Onboarding

Help newcomers understand and immediately use `flow-kit` without jargon or risk to real files. Keep explanations concrete, concise, and tailored to the user's role.

## Three Modes (Pick Based on User Intent)

### Mode 1: 3-Minute Quick Overview (`速览`)
1. Identify or ask the user's role (`开发` / `产品·设计` / `运营·测试`).
2. Show the 4-brick pipeline tailored to their role:
   - `polite-xqc` (想不清楚/卡死时先破局，不写代码) → `spec-lite` / `grill-me` (对齐边界) → `tdd-lite` / `tdd` (写测试和代码) → `code-review-lite` / `code-review` (双轴审查).
3. Give **3 copy-paste starter prompts** for their daily work and explain how to read the `🚦 阶段收口 · 换窗路标` card (when to open a new chat + which of the 3 model tiers to pick).

### Mode 2: Read-Only Sandbox Walkthrough (`沙盒带练`)
- Invite the user to drop any 1-sentence real problem or messy voice note.
- Run a **strictly read-only** 3-step live simulation (make **zero** file edits and **zero** external writes):
  1. `[导览旁白]` Explain why we start with `polite-xqc` (or skip straight to `spec-lite` if already clear), and produce a 5-line mini-brief.
  2. `[导览旁白]` Run a 2-question `spec-lite` alignment simulation.
  3. `[导览旁白]` Emit the final `🚦 阶段收口 · 换窗路标` card showing why to open a new window and which model tier fits next.

### Mode 3: Environment Checkup (`环境体检`)
- Run or guide `node bin/flow-kit.mjs doctor` (read-only) to inspect installed `flow-kit` bricks, `mattpocock/skills` upstream coverage, and any colliding/shadowed skills across Antigravity, Codex, and Claude Code.
