# Page Override: Needs Attention — Human Decision Inbox (`attention`)

Overrides and specializes `design-system/MASTER.md` for the defining human decision triage experience.

## Design Philosophy
Needs Attention is **not** a noisy notification feed. It answers one question:
> *"What needs my involvement right now?"*

## Layout & Grouping
- Focused single-column centered reading width (`max-w-[920px]`) with generous vertical rhythm.
- Grouped by urgency tier rather than raw chronology:
  1. **Blocking Merge / Verification Failed** (CI failure, merge conflict, invalidated verification, changes requested).
  2. **Verification & Runtime Decisions Needed** (missing required verification, manual Windows runtime test required, unknown merge requirements, acceptance criteria pending decision).
  3. **Lifecycle & Sync Exceptions** (closed unmerged PR, stale GitHub observations, missing repo access).
- Related blockers on the same work item are consolidated into one crisp decision row (no duplicate alerts for the same PR/work item).

## Decision Row Anatomy
Each item communicates four facts at a glance:
- **What happened:** Crisp severity glyph + concise headline.
- **Why it matters:** One-line operational impact (e.g., *"Head commit `9d2a4e1` invalidated prior Windows runtime verification."*).
- **Affected scope:** Monospace `repository · PR #142 · Work Item Title`.
- **Available action:** Primary CTA (`Inspect Work Item`, `Open PR on GitHub`, `Refresh GitHub`, or in Demo mode, deterministic demo resolution triggers).

## Calm Empty State
When zero items require human involvement, display an understated confirmation panel explaining that all tracked work items have clear paths forward, with quick navigation back to the Board or New Idea.
