---
name: flow-tour
description: Introduce Flow Kit with a three-minute tour, a read-only example or an installation check. Explain when to use Lite skills, switch models or start a new chat.
---

# Flow Tour

Choose the section that matches the request. Use examples from the user's work.

## Quick tour / 速览

1. Ask about the user's role if it is unclear.
2. Use `flow-router` to show how a direct edit, a routine task and a high-risk task differ.
3. Give three prompts the user can reuse. Explain when the Checkpoint Card recommends a new chat and how to choose a model.

## Read-only example / 只读演示

Ask for a short description of a real problem. A voice note is fine. Keep the exercise in chat. Do not edit files or write to external services.

1. For an open design question, use `polite-xqc` to draft a five-line brief. If the goal is clear, go straight to the next step.
2. Show how `spec-lite` would clarify the task with two questions.
3. Explain what to do next. Show a sample handoff only if `flow-router` recommends one.

## Installation check / 环境检查

Run `node bin/flow-kit.mjs doctor` or show the user how to run it. Report the installed skills, Matt and pstack revisions, index status and any skill conflicts in Antigravity, Codex and Claude Code. Keep the check read-only.
