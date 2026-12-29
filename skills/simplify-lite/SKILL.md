---
name: simplify-lite
description: Simplify changed code without changing behavior. Use for local cleanup, duplicated branches, redundant wrappers, debug leftovers or comments that repeat the code. 支持代码减负、精简和清理冗余注释。
---

# Simplify locally

1. Stay within the requested changes. For read-only work, give suggestions only. Reuse the diff, history, project rules and passing tests already inspected. If risk or scope grows, return to `flow-router`. Report broader opportunities separately.
2. Check for duplicate branches, redundant wrappers, unused code and temporary diagnostics. Confirm callers and side effects before deleting anything. Preserve public behavior, validation, error handling, ordering and compatibility.
3. Remove comments that only repeat the code. Preserve directives, public documentation and comments explaining why a constraint, workaround or exception exists. Leave uncertain cases alone.
4. Make the smallest justified edit when authorized. Skip cosmetic churn. After edits, rerun affected tests and required project checks before review. If verification fails, stop simplifying and diagnose the regression. If verification is unavailable, explain the gap.
