---
name: how
description: Trace current runtime behavior and data flow from source. 解释运行流程、调用链、状态变化和实际执行路径。
---

# How

Keep an investigation read-only. Work in this chat by default. Use the supplied artifact or the target project's current implementation. State any assumption that changes the answer.

1. Start at the actual entry point. Follow one concrete input through dispatch, state reads and writes, and the observable result. Name the owner of each important transition.
2. Check the branch that changes the answer. Look for defaults, configuration, cache hits, callbacks, cancellation or failure when relevant. Show what happens on a second call if state persists.
3. Explain the mechanism in execution order. Cite decisive locations and flag the easiest wrong assumption. Distinguish observed behavior from a path inferred from source. State what you could not inspect.

Use `why` only for a question about intent or history. Reuse this trace if the user also asks about design or impact.
