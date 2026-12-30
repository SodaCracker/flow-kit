---
name: why
description: Recover the reasons for a design, workaround, threshold or regression from historical evidence. 追溯历史原因、设计动机和取舍。
---

# Why

Keep the investigation read-only. Identify the exact behavior, symbol or decision and its current version. Use the project's VCS and the records available within scope.

1. Trace the introduction and later changes. For Git follow renames and search for the changed expression in history. For SVN follow copies and inspect the relevant revision diffs. Blame locates an edit, not its motivation.
2. Check what the authors recorded in the change, linked review, issue, design or measurement. Match dates and versions. Check rejected alternatives and evidence against the leading explanation. A later justification may differ from the original constraint.
3. Lead with the best-supported reason. Cite the revision and source for each claim. Separate documented intent, inference and unknowns. If the record is silent, say which evidence would settle it.

For a combined impact question, pass the same evidence and any assumption that may have expired to `blast-radius`.
