---
name: flow-router
description: Route ambiguous, mixed or stalled work, collaborative plans, history plus impact, model selection and handoffs. Clear single high-risk implementations use `tdd` directly. Complex diagnosis uses `diagnosing-bugs` directly. 组合任务、协作规划、选模型和换窗。
---

# Flow Router

Honor the user's workflow, project rules and `.agents/flow-project.md`. Preserve goals, scope and permissions. Keep analysis-only and review-only tasks read-only. Skill steps to commit, publish or make external writes never grant authorization.

Skip Lite and this router for clear single high-risk implementations (`tdd`) or complex diagnosis (`diagnosing-bugs`). For mixed or uncertain tasks, route each distinct need below. Reassess changed scope, risk or evidence. Payment, auth, security, persistence, concurrency, idempotency, complex state machines, shared contracts, schema changes and project risk paths override diff size.

| Task | Next step |
|---|---|
| Direct answer or mechanical edit | Work directly |
| Clear domain task | Dedicated skill |
| Collaborative planning, active Plan mode or execution handoff | [Plan workflow](references/planning.md) |
| Open-ended design | `polite-xqc` |
| Small scope gap | `spec-lite` |
| Design interview | `grilling` |
| Draft a specification | `to-spec` |
| Break a plan into tickets | `to-tickets` |
| Flaky failure, timing issue, competing causes, high-risk bug or first failed fix | `diagnosing-bugs` |
| Low-risk reproducible bug with direct evidence | `diagnosing-bugs-lite` |
| High-risk implementation | `tdd` |
| Routine implementation | `tdd-lite` |
| Local simplification or redundant comments | `simplify-lite` |
| Implement an existing spec or tickets | `implement` |
| Code review | `code-review-lite` |
| Current behavior | `how` |
| Historical rationale | `why` |
| Architecture and ownership | `architect` |
| Affected callers and contracts | `blast-radius` |
| Feishu document content, including wiki links | `lark-shared` + `lark-doc` |

For every review start with `code-review-lite` before inspecting changes. Preserve scope through escalation. For history plus impact read `why` and `blast-radius` together, reuse evidence and distinguish intent from inference.

Honor active plans and approval pauses. Discussing Plan does not activate it. Comparisons and plan-and-execute requests follow ordinary routes. Investigate facts first. Use one round of `spec-lite` for small gaps. Recommend collaborative planning if interdependent user decisions remain. Risk alone never requires approval.

Batch in one call all known skills and references. Reuse completed work. Prefer installed Matt skills, then `../../.vendor/_flat/<skill>/SKILL.md` or `~/.flow-kit/vendor/flat/<skill>/SKILL.md`. Disclose missing optional skills and perform their checks directly.
- Read `~/.flow-kit/vendor/pstack/<skill>/SKILL.md` directly for `how` (behavior), `why` (history), `architect` (ownership), `blast-radius` (impact) and `unslop` (editing). Skip local wrappers unless unavailable. Honor an explicit source. Choose one provider per skill. Use Matt for `tdd`, complex diagnosis and full reviews. For `teach`, use pstack to explain existing work and Matt for ongoing lessons. Keep host rules and model. Delegation requires explicit authorization.
- Use local writing rules for technical answers. Reserve `unslop` for editing, formal prose or explicit requests. Load a [principle](references/principles.md) for a specific decision or named request. Consult [pstack methods](references/pstack.md) only as needed.
- For Feishu read `lark-shared` and the relevant skill. Use `lark-doc` for wiki content and `lark-wiki` for navigation. Respect identity and write safeguards.
- Preserve VCS, history checks and tests. Verify each unit. Check real consumers before retiring paths. After repeated failures test shared assumptions. Clean concrete redundancy before review and retest.

## Context and handoff

Follow local rules first. Filter outputs. At phase boundaries and before large reads compare remaining context with the next step including verification. Summarize first. Never invent token counts or infer capacity from cumulative usage. File or turn counts and skill changes alone never trigger handoff.

Keep the main model and effort. Respect host orchestration. Never delegate to switch models. Use [routing-matrix.md](references/routing-matrix.md) for authorized model selection, model questions or handoff details. Recommend handoff for insufficient space, <= 30% remaining with major work ahead, consecutive large phases without a reading, repeatedly misleading context or a necessary model change.

Update one summary for long writable tasks. Read-only tasks never write handoff files. Pause safely before new work. Give the card once in the final reply and end the turn. Resume in this chat only when the user explicitly asks to continue.

On resumption or compaction verify instructions, permissions, repository, branch, changes, prior writes and running tasks. Never repeat writes or expand permissions from a summary.
