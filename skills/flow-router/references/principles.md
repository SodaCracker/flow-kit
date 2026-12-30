# Engineering decisions

Use only the row that answers the current decision. The keys below omit the upstream `principle-` prefix. They identify checks in this file, not skills to install. Project rules and the original authorization apply throughout.

| Decision | Check |
|---|---|
| experience-first | Start from the user's action and the result they can see. Test the awkward case as well as the common one. |
| foundational-thinking | Identify the actual constraint. Separate it from an assumption inherited from the current implementation. |
| attack-the-premise | If two fixes fail the same check, isolate the shared premise and test it before another fix. Escalate the first failed fix as usual. |
| fix-root-causes | Trace the first invalid transition. Repair its owner and reproduce the original symptom to verify the fix. |
| explain-the-number | Identify the limiting resource and units. Compare identical inputs and environments. Check warmup, noise and work skipped before claiming a gain. |
| redesign-from-first-principles | When workarounds recur, sketch the interface from the caller's needs and compare migration costs. |
| exhaust-the-design-space | Compare structurally different choices against the same failure cases. State which constraint rules each one out. |
| boundary-discipline | Validate external data at entry. Give internal consumers one checked representation. |
| model-the-domain | Replace conflicting flags with a model that excludes impossible states when it simplifies the callers. |
| type-system-discipline | Preserve useful distinctions through the public types. Narrow unknown input with evidence instead of a cast. |
| separate-before-serializing-shared-state | Identify competing writers. Separate independent state first. Serialize only operations that must share an invariant. |
| make-operations-idempotent | Replay a request after partial success. Check the durable result and external effects for duplicates. |
| subtract-before-you-add | Look for a redundant path or obsolete constraint to remove before introducing a new layer. |
| laziness-protocol | Try the existing seam first. Require a concrete second use or a simpler call site before generalizing. |
| minimize-reader-load | Keep the decision and its supporting facts together. Count the places a maintainer must inspect. |
| build-the-lever | For repeated manual work, identify one reusable check or operation and demonstrate it on a second case. |
| encode-lessons-in-structure | Turn a repeated mistake into a contract, test or tool that catches the next occurrence. |
| outcome-oriented-execution | Define the final observable state and remove temporary steps that serve no migration need. Preserve required compatibility. |
| sequence-verifiable-units | Order independent changes so each ends with a check of its own result. Verify before proceeding to dependent work. |
| migrate-callers-then-delete-legacy-apis | Inventory consumers, migrate and verify them, then check for indirect users before removing the old route. |
| test-behavior-not-implementation | Test a public result or effect with an independent expectation. A private refactor alone should leave the test green. |
| prove-it-works | Inspect the actual artifact or exercise the changed path. Report the result and any remaining uncertainty. |
| guard-the-context-window | Filter bulk output at the source. Reuse evidence and follow the local handoff rules before another large step. |
| never-block-on-the-human | Continue independent authorized work. Ask only for missing decisions or required permissions. Silence never grants approval. |
