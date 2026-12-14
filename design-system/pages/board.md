# Page Override: Kanban Board (`board`)

Overrides and specializes `design-system/MASTER.md` for the flagship 6-stage lifecycle workspace.

## Layout Architecture
- **Desktop (`>= 1280px`):** Full horizontal 6-column lifecycle canvas (`Idea`, `Ready`, `Building`, `Verifying`, `Ready for Merge`, `Merged`) with `284px–304px` columns, `12px` column gutters, independent vertical column scrolling, and a single crisp top toolbar (`52px` height).
- **Tablet (`768px – 1279px`):** Collapsible sidebar drawer + horizontal snap-scrollable columns (`272px`) with stage count jump bar.
- **Mobile (`< 768px`, tested at `390px`):** Deliberate **Stage-Filtered Task List** — horizontal stage selector strip with live counts + vertical touch-friendly card list (zero horizontal page overflow, zero shrunken Kanban columns).

## Card Anatomy (Strict Density Budget)
Every card displays at most **4 structured rows**:
1. **Header:** Concise work item title (`max 2 lines`) + subtle priority indicator glyph (urgent/high only when elevated) + keyboard/context action trigger on hover/focus.
2. **Identity line:** Monospace `repository · PR #142` (or `repository · Local plan` when no PR is linked).
3. **Next Decision line (Hero signal):** Single high-clarity operational statement derived from actual domain state, e.g.:
   - `CI passed · Waiting for Windows runtime verification`
   - `CI failed · Inspect failing unit test run`
   - `New commit invalidated verification · Re-verify head`
   - `Ready to merge on GitHub · Open PR #148`
4. **Compact footer:** Verification pill summary (only when evidence exists or blocker is active) + subtle lifecycle provenance tag (`Planned` vs `PR-tracked` vs `Demo`) without rainbow pill noise.

## Lifecycle Visual Differentiation
- Columns `Idea`, `Ready`, `Building`, `Verifying`: accept valid local planning moves (clearly labeled `Planning` in column header tooltip).
- Columns `Ready for Merge` and `Merged`: **evidence-controlled** stages with subtle lock/shield indicator in live mode; dragging a card onto them in live mode explains why manual fabrication is blocked and never fakes readiness or merge state.
- Blockers stay on the card (red/amber left accent bar + blocker reason line), never exiled to a separate column.
