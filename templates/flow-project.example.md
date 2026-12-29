# Flow Kit Project Slot (`.agents/flow-project.md`)

Copy this file to `<repo>/.agents/flow-project.md` to bind project-specific trackers, verification gates, and high-risk paths without modifying `flow-kit`.

## Tracker & Docs
- **Tracker**: `Local Markdown (.scratch/tickets/)` (or `GitHub Issues` / `Feishu Base` / `Redmine`)
- **Spec / ADR Output**: `docs/design/` and `docs/adr/`
- **Glossary**: `GLOSSARY.md` (if present)

## Verification Gate
- **Pre-commit / Pre-PR Command**: `pnpm test` (replace with e.g. `pnpm verify:changed`)

## High-Risk Paths

Use `flow-router` for full analysis of the affected step. Keep existing permissions and model settings.

- `payment/`
- `auth/`
- `sql/`
- `migrations/`

## Skill Overrides & Upstream Exclusions
- overrides:
  - `triage`: `.agents/skills/triage/SKILL.md`
  - `pr`: `.agents/skills/create-pr/SKILL.md`
- excludeUpstream:
  - `pr`
  - `setup-matt-pocock-skills`
