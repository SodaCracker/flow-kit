---
name: code-review-lite
description: Single-pass two-axis code review (Standards + Spec) without subagents. Use when reviewing a small diff, branch, PR, or work-in-progress changes.
---

# Code Review (Lite)

Review changes in a **single pass within the current context** along two separate axes: **Standards** and **Spec**.

## Auto-Escalation Check

Inspect `git status --short` and `git diff --stat` first. Escalate to upstream `code-review` (2 parallel fresh read-only subagents) whenever ANY applies:
- Diff is **≥ 200 LOC** or touches **> 3 modules**.
- Touches **High-Risk Paths** (payment, auth, DDL/migrations, security, or paths in `.agents/flow-project.md`).
- Preparing a multi-ticket release.
- **Upstream Resolution**: Read `../../.vendor/mattpocock-skills/skills/engineering/code-review/SKILL.md` (fallback: `~/.flow-kit/vendor/mattpocock-skills/skills/*/code-review/SKILL.md` or installed client skill path).

## Process

1. **Read the diff and context once**
   - Uncommitted work: `git status --short` + `git diff HEAD` (plus untracked task files) without staging.
   - Branch/commit range: `git log <base>..HEAD --oneline` + `git diff <base>...HEAD`.

2. **Evaluate both axes independently**
   - **Standards**: flag breaches of documented repo rules (**Hard**) and high-signal design smells (**Judgement**: mysterious names, duplicated logic, feature envy, shotgun surgery, speculative generality). Skip linter/formatter/typechecker items.
   - **Spec**: flag missing/partial requirements, unrequested scope creep, and logic/edge-case mismatches. Note `"no spec provided"` if none exists.

3. **Report concisely (under 300 words)**
   - Output `## Standards` and `## Spec` (`Pass` if clean; never merge or re-rank across axes), citing `file:line`, plus a 1-line summary per axis.
   - If the slice passes review, append `🚦 阶段收口 · 换窗路标` before moving to the next ticket.
