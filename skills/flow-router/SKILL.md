---
name: flow-router
description: Route mixed or risky tasks, history plus impact, stalled work, model selection, handoffs and named pstack methods or principles. 处理组合任务、风险升级、换窗时机和按需工程原则。
---

# Flow Router

Honor explicit requests, project rules and `.agents/flow-project.md` if present. Skip completed steps. Reassess when scope, risk or evidence changes.

Preserve the original goal, scope and permissions across skills. Keep analysis-only and review-only tasks read-only. Instructions to commit, publish or make external writes never grant authorization. Skip unauthorized steps and continue the permitted work.

## Choose the work

Payment, auth, security, persistence, concurrency, idempotency, complex state machines, shared contracts, schema changes and project risk paths override diff size. Use full analysis for the affected step. Keep the project's VCS, history checks, tests and regression coverage.

| Task | Next step |
|---|---|
| Direct answer or mechanical edit | Work directly |
| Clear domain task | Dedicated skill |
| Open-ended design | `polite-xqc` |
| Small scope gap | `spec-lite` |
| Design interview | `grilling` |
| Draft a specification | `to-spec` |
| Break a plan into tickets | `to-tickets` |
| Low-risk reproducible bug with direct evidence | `diagnosing-bugs-lite` |
| Flaky failure, competing causes, high-risk bug or first failed fix | `diagnosing-bugs` |
| Routine implementation | `tdd-lite` |
| Local simplification or redundant comments | `simplify-lite` |
| Implement an existing spec or tickets | `implement` |
| High-risk implementation | `tdd` |
| Code review | `code-review-lite` |
| Current behavior | `how` |
| Historical rationale | `why` |
| Architecture and ownership | `architect` |
| Affected callers and contracts | `blast-radius` |
| Feishu document content, including wiki links | `lark-shared` + `lark-doc` |

For every review, use `code-review-lite` to pin the scope and apply its escalation checks first. Carry that scope into full `code-review`, even if the upstream defaults differ.

Use Flow Kit's bundled `how`, `why`, `architect`, `blast-radius` and `unslop` directly. For history plus impact, read `why` and `blast-radius` together and reuse evidence. Separate documented intent from inference and trace downstream effects.

For short technical answers, use existing writing rules. Reserve `unslop` for editing, formal prose or explicit requests. Load a [principle](references/principles.md) only for a specific design decision or a named `principle-*` request. For pstack teaching, recall, plain language, technical writing, TypeScript, arena, benchmarks or reusable verification, use the matching section of [pstack methods](references/pstack.md) within the current step. Keep existing Lite and Matt routes for implementation, diagnosis and review.

For a multi-step change, define one observable check per unit. Reuse checks already run. Before retiring an old path, verify the new path with real consumers and check for remaining dependencies. If repeated fixes fail the same check, test their shared premise before another change.

After verified changes, check for local cleanup before review. Load `simplify-lite` only for concrete redundancy or requested simplification. Keep broader refactors separate.

For other Feishu work, read `lark-shared` and the relevant skill once. Use `lark-wiki` for navigation, `lark-im` for messages, `lark-sheets` for spreadsheets and `lark-base` for multidimensional tables. Filter first, expand until evidence is sufficient. Follow identity and write safeguards.

## Combine only for distinct needs

Use one call for known required skills and references. Defer conditional reads until needed. Resolve missing facts first. Add a workflow only for a distinct deliverable or unresolved risk.

Use active skills and respect exclusions. For missing Matt skills check `../../.vendor/_flat/<skill>/SKILL.md` or `~/.flow-kit/vendor/flat/<skill>/SKILL.md`. If an optional skill is absent, perform its checks directly and disclose the gap.

## Context, model and handoff

Filter long outputs locally. Reuse unchanged skill instructions and evidence. At a phase boundary, compare remaining context with the next step, including verification. Use client readings when available. Never invent a token count or infer free space from cumulative usage. Summarize stale material first. Preserve tests and acceptance checks.

Keep the main model and effort unless the user requests a change. Respect native orchestration. File counts, turn counts and skill changes alone never trigger a handoff.

Match the hardest unresolved decision to light (mechanical), balanced (routine engineering) or deep (high risk or contradictory evidence). Use [routing-matrix.md](references/routing-matrix.md) only to select a model for an already justified, authorized fresh agent, answer a model question or suggest a handoff. Never delegate just to switch models.

Follow local handoff rules first. By default, recommend a handoff if the next step still cannot fit, the client shows <= 30% remaining with major work ahead, no reading is visible after a large investigation and the next phase still requires large investigation, implementation or verification, stale context repeatedly misleads, or another model is materially needed. Otherwise keep working.

For long writable tasks, update one handoff summary at key conclusions, permission changes or subphase boundaries; read-only tasks never write handoff files to disk and keep summaries in chat. When a handoff is needed, pause at the next safe boundary before starting more work. Give the handoff card once in the final reply and end the turn. Resume in this chat only when the user explicitly asks to continue.

When resuming after a handoff or automatic compaction, re-verify the latest user instructions, authorization boundaries, repo/branch/worktree state and in-flight work against live state. Do not repeat writes or expand authorization from a summary.
