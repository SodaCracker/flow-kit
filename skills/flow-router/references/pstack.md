# Additional pstack methods

Flow Kit adapts selected methods from [Lauren Tan's pstack 0.15.51](https://github.com/cursor/plugins/tree/af458a9b16b38f5777f6961c27cd628910380dfa/pstack) under the [MIT license](pstack-LICENSE). This includes the five direct skills, the [engineering decisions](principles.md) and the methods below. Use the relevant section inside the current task. Do not start another router, change models, write files or contact services solely because a method mentions them.

## Explain and resume

- `teach` — Start with one user-visible example. Trace it with `how`, explain the surprising step, and use `why` only when motivation matters. End with a prediction the reader can check. Keep an explicitly requested Matt teaching session on its own route.
- `bro` — Restate the previous answer in plain language. Keep the conclusion, the reason and any condition that changes it.
- `recall` — Bound the topic, workspace and time range. Reconcile available conversation decisions and the authorized handoff with current files, VCS and task state. Report discrepancies, unresolved items and the first unfinished check. Never scan unrelated conversations or resume paused work on a recall request.

## Write and implement

- `technical-writing` — Choose one reader goal. Teach with a worked example, guide with ordered actions and observable outcomes, document an interface with inputs and failure cases, or explain the reasoning behind a choice. Preserve exact identifiers. Apply local language rules. Use `unslop` for editing or formal prose.
- `typescript-best-practices` — Follow the package's compiler settings and public types. Check untrusted inputs at the boundary, narrow unions exhaustively and preserve inference. Avoid assertions that mask missing data. Verify affected callers with the project's type check and behavior tests.

## Design and verify

- `arena` — For a contested choice, define the same artifact, constraints and acceptance checks for every candidate. Compare distinct solutions independently. Challenge the preferred one with the strongest rejected case. Keep only improvements that pass the checks. Stay in this chat unless delegation is authorized.
- `benchmark-checklist` — Define the workload, baseline, metric and units before measuring. Repeat under comparable conditions, check output equivalence, report spread and identify the bottleneck. Separate measured effects from hypotheses.
- `create-verification-skill` / `maintain-verification-skill` — When asked for repeatable project verification, start with a real failure. Record prerequisites, a minimal input, the command, expected output and cleanup. Prove the check rejects the broken case and accepts the fixed case when execution is authorized. Reuse the existing project test or skill if it covers that boundary.
