# Flow Kit — Adaptive Engineering Workflow

1. **Adaptive Routing (Clarity · Blast Radius · Risk)**:
   - Unclear direction / 0→1 / architecture bottleneck / recurring mystery bug → run `polite-xqc` first (no code).
   - Alignment: ≤ 2 files & no schema/contract change → `spec-lite`; cross-module / schema / multi-role ambiguity → upstream `grill-me` → `to-spec` → `to-tickets` (foggy mega-scope → `wayfinder`; external stakeholder gaps → `to-questionnaire`).
   - Build: standard slice → `tdd-lite`; money/auth/state-machine/concurrency or ≥ 3 parallel tickets → upstream `tdd` / `implement-spec`.
   - Debug: start `diagnosing-bugs-lite`; escalate immediately to upstream `diagnosing-bugs` if hypothesis #1 fails or bug is flaky/concurrent.
   - Review: < 200 LOC, ≤ 3 files & non-high-risk → `code-review-lite`; otherwise upstream `code-review` (2 fresh read-only subagents: Standards + Spec).
2. **Cross-Harness Shim**: Translate upstream Claude-isms natively: `Skill` tool → resolve active top-level skills first; for unlisted upstream skills, read `../../.vendor/_flat/<skill>/SKILL.md` (or `~/.flow-kit/vendor/flat/<skill>/SKILL.md`); `/clear` → save artifact/handoff to disk + emit Checkpoint Card; `AskUserQuestion` → native structured question tool (`ask_question`) or concise numbered prompt; parallel subagents → `invoke_subagent` (or isolated sequential sections if unavailable).
3. **Project Slot**: Obey `.agents/flow-project.md` in the workspace when present (tracker, verification command, high-risk paths, skill overrides); otherwise default to local Markdown + Git.
4. **Checkpoint Card (`🚦 阶段收口 · 换窗路标`)**: At any **New-Chat Signal** (1. Direction/Spec persisted & shifting to implementation; 2. One vertical ticket/slice committed & reviewed; 3. ≥ 2 failed hypotheses / pivot; 4. Context > ~15 files or ~15 turns), append the Checkpoint Card stating: persisted file pointer, whether/why to open a new chat, recommended **Model Tier** (`🧠 深度推理档` / `⚡ 主力工程档` / `🪶 极速轻量档`), and a copy-paste starter prompt for the next window.
