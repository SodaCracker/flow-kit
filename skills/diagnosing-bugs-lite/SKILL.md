---
name: diagnosing-bugs-lite
description: Lightweight root-cause bug fix in a single pass. Use when the user asks to debug or fix a bug, error, failing test, or regression.
---

# Diagnosing Bugs (Lite)

Fast, evidence-first debugging in a single context without heavy reproduction harnesses.

## Process

1. **Locate root cause from direct evidence**
   - Trace the stack trace, error message, or failing assertion directly to the offending seam and state the exact cause in one sentence.
   - Run at most **1** targeted probe command when static evidence leaves two plausible causes.
   - If temporary logs are unavoidable, tag every line with `[DEBUG-fix]` at the single separating boundary. Redact secrets as `<REDACTED>`.

2. **Strict anti-thrashing escalation**
   - **STOP immediately** and escalate to upstream `diagnosing-bugs` (emitting `🚦 阶段收口 · 换窗路标` with `🧠 深度推理档` if logs polluted context) whenever ANY occurs:
     - Static + 1-probe evidence still leaves **≥ 3 competing hypotheses**.
     - The bug is **flaky, timing-dependent, or a race condition**.
     - **Your first fix attempt fails verification** (never guess patch #2 blindly).
   - **Upstream Resolution**: Read `../../.vendor/mattpocock-skills/skills/engineering/diagnosing-bugs/SKILL.md` (fallback: `~/.flow-kit/vendor/mattpocock-skills/skills/*/diagnosing-bugs/SKILL.md` or installed client skill path).

3. **Fix and verify in one pass**
   - Apply the minimal fix at the fault source, add a regression assertion at the nearest clean public seam, run verification once to confirm green, and remove all `[DEBUG-...]` lines.
