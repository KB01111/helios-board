# Page Override: Work Item Detail Workspace (`work-item`)

Overrides and specializes `design-system/MASTER.md` for contextual work item inspection.

## Presentation Mode
- **Desktop (`>= 1024px`):** Right-anchored contextual workspace panel (`min 520px`, `max 640px`, `42vw`) that slides in cleanly while keeping the board visible and preserving scroll position, filters, and triggering card focus on close.
- **Mobile (`< 1024px`):** Dedicated full-screen route/surface with sticky back header and safe-area bottom spacing.
- **Addressability:** Opaque work item IDs in URL (`/board/item/:workItemId`) with explicit banner notice if a locally persisted item is unavailable in the current browser storage.

## Section Hierarchy
1. **Top Context Bar:** Opaque ID (`HL-4821`), repository, lifecycle stage badge, copy link, and contextual demo simulation menu (explicitly tagged `Demo Simulation` — never rendered in live mode).
2. **Next Required Decision Banner:** Calm, bordered callout showing the exact computed next action and active blocker (if any), with direct action button (e.g., `Open PR on GitHub`, `Resolve Blocker`, `Link PR`).
3. **Structured Tabs:**
   - **Overview & Criteria:** Inline-editable title, objective, natural-language description, priority, planning stage selector, and Acceptance Criteria checklist clearly separating `[Manual check]` vs `[Independently verified]`.
   - **Verification:** Structured evidence matrix grouped by check category (CI, Unit, Integration, Code Review, External Findings, Sandbox, Windows Runtime, Visual Regression, Accessibility) with explicit status taxonomy (`passed`, `failed`, `pending`, `stale`, `blocked`, `unknown`, `unavailable`), commit SHA binding, observation timestamp, and interactive **Before/After Visual Comparison** (side-by-side + accessible range slider + desktop/mobile preview tabs, labeled `Demo Sample Artifact`).
   - **Pull Request:** Live/demo PR telemetry (number, draft status, head -> base branches, short SHA, author, checks, review state, merge readiness rationale, link/unlink controls, direct GitHub link).
   - **Activity:** Compact chronological timeline of actual local & provider events only.
