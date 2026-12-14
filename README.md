<img src="assets/icon.svg" width="56" height="56" alt="Helios Board logo">

# Helios Board

**From intent to verified merge.**  
*Manage outcomes, not agents.*

Helios Board is the human control plane for autonomous software development — a calm, keyboard-first web workspace that surfaces **the next human decision** rather than raw status noise (for example: `CI passed · Waiting for Windows runtime verification`).

---

## Highlights

- **Flagship 6-Stage Lifecycle Board:** `Idea → Ready → Building → Verifying → Ready for Merge → Merged` with fluid drag-and-drop (`dnd-kit`), keyboard-accessible movement, and strict evidence-controlled stage protection (`Ready for Merge` and `Merged` cannot be manually fabricated).
- **Needs Attention (Human Decision Inbox):** Consolidates blockers by urgency tier (`Blocking Merge & Verification Failures`, `Verification & Human Decisions Needed`, `Lifecycle & Sync Exceptions`) and automatically resolves items when their underlying condition clears.
- **Work Item Workspace & Visual Verification:** Contextual right-hand desktop panel / full-screen mobile view with editable objectives, acceptance criteria distinguishing `[Manual: Checked]` from `[Evidence Verified]`, commit-SHA-bound evidence records, and an interactive Before/After visual comparison slider (clearly labeled `DEMO SAMPLE ARTIFACT`).
- **Pull Request Inbox:** Discover, filter, inspect, and link PRs (or create tracked work items from PRs with duplicate prevention) while keeping GitHub as the sole merge authority.
- **Global Command Palette (`Ctrl/Cmd + K`) & New Idea Composer (`C`):** Progressive-disclosure natural-language idea capture and fast keyboard navigation.
- **Equal Light & Dark Themes:** Neutral graphite/charcoal dark mode and warm alabaster light mode with a restrained warm Helios solar-amber accent, engineered for WCAG 2.2 AA contrast.
- **Deliberate Mobile Web Experience:** Stage-filtered task list and full-screen details tested at `390px` with zero horizontal page overflow.

---

## Installation

**Prerequisites:** Node.js `>= 20` and npm `>= 10`.

```bash
npm install
```

---

## Development Commands

```bash
# Start Vite frontend dev server (http://localhost:5173)
npm run dev

# Start optional minimal read-only GitHub server adapter (http://127.0.0.1:8787)
npm run dev:server

# Type checking, linting, unit/integration tests, and Playwright E2E
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

---

## Production Build & Start Commands

```bash
# Type-check and build optimized production bundle into dist/
npm run build

# Preview frontend statically
npm run preview

# Serve built dist/ + minimal read-only /api/github/* adapter on PORT (default 8787)
npm start
```

---

## Demo Mode Instructions

Helios Board opens immediately in **Demo Workspace** with zero external credentials required:

1. Explore realistic Helios projects (`Helios Desktop`, `Helios Agent Cloud`, `Helios PR Agent`, `Helios Board`) covering all lifecycle scenarios (new idea, ready, draft PR building, failed CI, invalidated commit verification, missing Windows runtime verification, merge conflict, unknown merge requirements, closed unmerged PR, ready for merge, and confirmed merged PR).
2. Open any PR-linked work item and switch to the **Pull Request** tab to access clearly labeled **Demo Simulation Controls** (`Simulate CI failure`, `Simulate CI rerun`, `Simulate new commit`, `Simulate verification pass`, `Simulate GitHub merge`).
3. Switch to **Settings** to reset the demo workspace (`Reset Demo Workspace`), toggle the `+200 Benchmark Items` dataset, or switch to the isolated **Live Workspace**.
4. Locally authored ideas, criteria, ordering, and preferences are stored only in this browser under isolated versioned namespaces (`helios-board:v1:demo` and `helios-board:v1:live`).

---

## Minimal Read-Only GitHub Integration Setup

All GitHub credentials stay strictly server-side. Never expose tokens in `VITE_*` variables or browser storage.

1. Copy `.env.example` to `.env` (gitignored):
   ```bash
   cp .env.example .env
   ```
2. Configure server-side environment variables:
   - `GITHUB_TOKEN`: Read-only GitHub Personal Access Token or GitHub App Installation Token.
   - `HELIOS_ALLOWED_REPOS`: Comma-separated allowlist of `owner/repo` repositories (any repo outside this list is rejected with `403`).
   - `HELIOS_API_AUTH_TOKEN`: Shared session bearer secret required by `/api/github/*` (unauthenticated requests are rejected with `401`).
3. Start the server (`npm run dev:server` in dev or `npm start` in production), switch Helios Board to **Live Workspace**, and authenticate in **Settings** (session bearer is held in memory only and cleared on logout/disconnect).

### Minimum Required GitHub Permissions (Strictly Read-Only)

- **Metadata:** Read-only
- **Pull requests:** Read-only
- **Checks:** Read-only
- **Commit statuses:** Read-only
- **Contents:** Read-only *(optional, only if reading repository policy metadata)*

No write, push, review submission, or merge endpoints exist. GitHub remains the sole merge authority.

---

## Architecture Overview

```text
src/
  app/                   # Root Router, QueryClient, MotionConfig, TooltipProvider
  components/
    ui/                  # 25 shadcn/ui primitives customized to Helios design tokens
    layout/              # AppShell (collapsible desktop sidebar + mobile sheet), HeliosMark
    motion/              # Motion for React spring & easing tokens (prefers-reduced-motion aware)
  domain/
    types.ts             # Canonical domain types & Zod schemas
    readiness/           # Pure, independently testable readiness, invalidation & attention engine
  features/
    board/               # 6-stage Kanban, dnd-kit drag-and-drop, mobile stage list, toolbar
    work-items/          # New Idea composer, contextual detail workspace, criteria checklist
    attention/           # Needs Attention human decision inbox
    pull-requests/       # Pull Request Inbox with link/create & duplicate protection
    verification/        # Evidence matrix + interactive Before/After visual comparison panel
    command-palette/     # Ctrl/Cmd+K global command palette
    settings/            # Theme, density, workspace mode, GitHub session, capability matrix
  integrations/
    contracts/           # Narrow future contracts for Symphony / Agent Cloud / PR Agent
    demo/                # Deterministic demo seed, simulator & 200-item benchmark generator
    github/              # Browser read-only client adapter (no secrets in bundle/storage)
  persistence/           # Versioned, strictly isolated localStorage persistence with rollback
  store/                 # Zustand workspace store
server/
  githubAdapter.ts       # Minimal authenticated read-only GitHub adapter (Node HTTP)
  index.ts               # Production static + /api server
design-system/
  MASTER.md              # Global design system tokens, typography, motion, accessibility
  pages/                 # Page-specific overrides (board.md, work-item.md, attention.md)
tests/
  unit/                  # Domain readiness, invalidation & attention tests
  integration/           # GitHub adapter security/fixtures + store persistence/isolation tests
  e2e/                   # Playwright E2E, mobile overflow, screenshot & video capture
artifacts/
  screenshots/           # Verified browser screenshots across viewports & themes
  recordings/            # Real browser interaction recording (.webm)
```

---

## Design System Documentation

Established using **UI/UX Pro Max** and implemented with customized **shadcn/ui** primitives:

- [design-system/MASTER.md](design-system/MASTER.md) — Global visual identity, graphite/alabaster & warm Helios amber tokens, IBM Plex Sans + JetBrains Mono typography, motion timings, and WCAG 2.2 AA accessibility rules.
- [design-system/pages/board.md](design-system/pages/board.md) — Kanban density budget & lifecycle stage rules.
- [design-system/pages/work-item.md](design-system/pages/work-item.md) — Contextual detail panel & visual verification spec.
- [design-system/pages/attention.md](design-system/pages/attention.md) — Human decision inbox urgency grouping.

---

## Future Integration Contracts (OpenAI Symphony Preparation)

`src/integrations/contracts/index.ts` defines narrow TypeScript boundaries (`WorkItemRepository`, `TrackerIntegration`, `AgentExecutionProvider`, `ExecutionObservation`, `VerificationProvider`, `HumanDecisionRequest`, `ProviderCapabilities`, `GitHubIntegrationAdapter`, `PersistenceAdapter`) prepared for future **Helios Agent Cloud** (OpenAI Symphony-based orchestration) and **Helios PR Agent** (independent verification & Visual Intelligence) without coupling the frontend to Elixir, Codex App Server, or any specific agent runtime.

---

## Known Limitations

- **Live GitHub Credentials:** Live GitHub sync requires running the local server adapter with valid `GITHUB_TOKEN`, `HELIOS_ALLOWED_REPOS`, and `HELIOS_API_AUTH_TOKEN` environment variables; without them, live integration remains unconfigured and clearly reported as offline.
- **Browser-Local Persistence:** Locally authored work items, criteria, and demo changes are stored in the current browser's `localStorage` and are not synced across devices.
- **No Agent Orchestration or Automated Merge:** Agent scheduling (Symphony / Agent Cloud), live visual diff generation (PR Agent), and GitHub write/merge actions are intentionally out of scope for this iteration.
