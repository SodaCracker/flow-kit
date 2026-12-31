---
name: diagnosing-bugs-lite
description: One pass for low-risk reproducible bugs with direct evidence. For high risk, flaky timing, competing causes or a failed fix, go directly to diagnosing-bugs.
---

# Diagnosing Bugs (Lite)

For analysis-only requests, keep the investigation read-only and stop after reporting the cause, evidence and regression checks.

## Process

1. **Locate root cause from direct evidence**
   - Trace the stack trace, error message, or failing assertion directly to the offending seam and state the exact cause in one sentence.
   - Run at most **1** targeted probe command when static evidence leaves two plausible causes.
   - If temporary logs are unavoidable, tag every line with `[DEBUG-fix]` at the single separating boundary. Redact secrets as `<REDACTED>`.

2. **Escalate when evidence changes**
   - At any step, if risk, scope or evidence changes, reassess via `flow-router`. Preserve existing permissions and evidence.
   - For high risk, flaky or timing-dependent failures, unresolved competing causes or the first failed fix, start full `diagnosing-bugs` before another fix. Stay in this chat by default.

3. **Fix and verify in one pass**
   - When authorized, apply the minimal fix at the fault source, add a regression assertion at the nearest clean public seam, run verification once to confirm green, and remove all `[DEBUG-...]` lines.
   - After a verified fix, use `simplify-lite` only if there is concrete redundancy in the change. Rerun affected tests after any cleanup.
