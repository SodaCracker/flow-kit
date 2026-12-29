---
name: code-review-lite
description: Start every code or documentation review here, including a single file, supplied patch, working tree, branch or PR. Confirm scope before choosing Lite or full review. 处理审查、审一下改动和 Review 请求。
---

# Code Review (Lite)

Review changes in a **single pass within the current context** along two separate axes: **Standards** and **Spec**.

## Scope and escalation

Pin the user's VCS, baseline and paths before measuring the change. Keep the same scope for sizing, both axes and any escalation. Pass the commands and extra files to reviewers. Ignore conflicting upstream defaults.

- Supplied diff → use the provided changes and requirements directly. If history or context is unavailable, state the limitation. Do not substitute a local checkout.
- Git working tree → `git status --short`, `git diff HEAD` for staged and unstaged changes, plus relevant files from `git ls-files --others --exclude-standard`. Never stage files for review.
- Git branch or PR → `git log <base>..HEAD --oneline` and `git diff <base>...HEAD`. Exclude local work unless requested.
- SVN working copy → `svn status` and `svn diff` plus relevant unversioned files. For a revision range use the requested revisions.

Count additions plus deletions and distinct changed files in this scope, including new files. Use full `code-review` for 200+ changed lines, more than three files, a multi-ticket release or high risk.

Check project risk paths and watch for payment, auth, security, persistence, concurrency, idempotency, complex state machines, schema or shared contract changes. If risk, scope or evidence changes, reassess via `flow-router` before continuing.

When escalating, read the active `code-review` skill before assessing the diff. If missing, check `../../.vendor/_flat/code-review/SKILL.md` or `~/.flow-kit/vendor/flat/code-review/SKILL.md`. Delegate only when authorized. Otherwise review both axes independently here. Stay read-only.

## Process

1. **Read the scoped diff, relevant history and current implementation once.**

2. **Evaluate both axes independently**
   - Respect a narrower user request. For concrete cleanup opportunities, use `simplify-lite` in read-only mode. Report only actionable findings.
   - **Standards**: flag breaches of documented repo rules (**Hard**) and high-signal design smells (**Judgement**: mysterious names, duplicated logic, feature envy, shotgun surgery, speculative generality). Skip linter/formatter/typechecker items.
   - **Spec**: flag missing/partial requirements, unrequested scope creep, and logic/edge-case mismatches. Note `"no spec provided"` if none exists.

3. **Report concisely (under 300 words)**
   - Output `## Standards` and `## Spec` (`Pass` if clean; never merge or re-rank across axes), citing `file:line`, plus a 1-line summary per axis.
   - After a pass, stay in this chat unless `flow-router` identifies a reason to hand off.
