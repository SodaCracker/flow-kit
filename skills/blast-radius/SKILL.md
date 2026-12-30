---
name: blast-radius
description: Trace effects beyond a diff and check the assumption that makes the change safe. 评估影响范围、隐式依赖与回归风险。
---

# Blast radius

Keep analysis-only and review-only requests read-only. Preserve the supplied diff, VCS range and review scope. When reviewing, follow `code-review-lite` first. Reuse any trace and historical evidence already collected.

1. Identify the changed behavior, including deleted paths. Complete the sentence “This change is safe only if …” with a falsifiable condition. Pick the smallest input or event sequence that could break it.
2. Follow a change from producer to consumer and observable failure. Check beyond symbol references where relevant. Look at persisted data, old readers, configuration, reflection, lifecycle order, retries and the installed dependency version or patch.
3. Try to disprove the condition. Distinguish a source citation, a traced unreachable path, an executed check and a reproduction in the running system. Explain which evidence rules out each plausible failure.
4. During authorized implementation or verification, run a focused check against the real code. Reuse a test or add a minimal failing assertion within the allowed scope. Report the input, expected result, command and observed result. For read-only work use existing evidence only. If proof is missing, mark the claim **unverified** and give the smallest discriminating test and expected result.

Report confirmed risks by consequence and likelihood, with affected consumers and evidence. Separate ruled-out concerns and open checks. Do not turn a missing reference or passing unrelated suite into a safety claim.
