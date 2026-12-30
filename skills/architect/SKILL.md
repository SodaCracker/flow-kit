---
name: architect
description: Decide state ownership, interfaces and module boundaries before implementation. 划分模块职责、数据归属和接口边界。
---

# Architect

Keep design-only work read-only. Trace an actual caller through all affected systems. Identify who owns the authoritative data, who changes it and who only presents it. Respect the project's responsibility boundaries.

1. Sketch the smallest useful call site, the state it needs and the contract it exposes. For a substantive choice, compare two structurally different designs against the same scenarios. Include failure, migration or concurrent access where relevant.
2. Prefer one authority for each fact, one path for each operation and fewer assumptions at call sites. Show where validation lives and which changes would cross the boundary. Reconsider the boundary if multiple callers need the same workaround.
3. For a contested design, apply the arena method in this chat. Define observable acceptance criteria, evaluate candidates independently, pick a base and retest it against the strongest counterexample. Delegate only when authorized.
4. Recommend one design with its cost, the rejected tradeoff and a check that could disprove it. If implementation is in scope, keep the existing Lite or full implementation route and verify the contract through its callers.
