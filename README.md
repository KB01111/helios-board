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

The GitHub adapter has no write, push, review submission, or merge endpoints. The optional coding queue below delegates a separately authorized task to Agent Cloud; GitHub remains the sole merge authority.

---

## Agent Cloud coding queue (opt-in)

Board owns intent and criteria. Agent Cloud owns workspace provisioning, coding harness, model credentials and turn execution. A Ready card remains local planning until you explicitly **Queue coding run → Confirm queue** in its detail panel. The saved task snapshot is then queued on the server, not in browser storage. The dispatcher waits for its one local slot, checks the authenticated Cloud readiness and owner workspace inventory, allocates a small Upstash Box, and submits a turn with its durable job ID as idempotency key. Settings shows the queue even when a card is closed or deleted. Queue status is not evidence; review and link the actual PR separately. No auto-merge, direct GitHub write API, or live demo calls are added.

### Prerequisites and free-only policy

1. Run the existing Agent Cloud **orchestrator**, not its separate Handoff Bridge. The API contract is [KB01111/helios-agent-cloud at 773e472](https://github.com/KB01111/helios-agent-cloud/tree/773e4723d8ecf7bfc0d63e72bac1d4b001f14c8e): `/readyz`, `/v1/workspaces`, and workspace-scoped `/turns` endpoints. Configure its Upstash default, real Box credentials, `SANDBOX_INIT_SCRIPT_PATH` for repository bootstrap, and an installed supported coding harness with a dedicated, restricted model API key. GitHub credentials used by the coding harness must be separate, scoped to approved repositories and protected branches; Board's GitHub adapter remains read-only. A task instruction is not an enforced GitHub permission boundary.
2. [Upstash Box Free](https://upstash.com/pricing/box) currently advertises 5 active CPU-hours/month in total and 10 concurrent boxes (not 5 hours per box). Model inference is separate BYOK usage. A free-tier plan and hard model spending limit must be confirmed by the operator. [Vercel Sandbox Hobby](https://vercel.com/docs/sandbox/pricing) is a future alternative with its own limits. Dokploy's [sandbox API](https://docs.dokploy.com/docs/api/sandbox) has no Agent Cloud driver in the checked revision; the existing Dokploy compose hosts the orchestrator, not a coding sandbox driver. This PR implements Upstash only, no automatic paid/fallback route.
3. Set `HELIOS_AGENT_CLOUD_URL` to the fixed trusted HTTPS origin and `HELIOS_AGENT_CLOUD_TOKEN` to a dedicated owner-scoped server credential, distinct from `HELIOS_API_AUTH_TOKEN`. `HELIOS_ALLOWED_REPOS` is mandatory. Store `HELIOS_AGENT_CLOUD_STATE_FILE` in an existing private persistent directory outside the repository and static assets (mode 0700 recommended). It contains task intents; keep it private and persistent. Start one Board server per queue file. The dispatcher takes an exclusive `.lock`; if a process crashes, verify it is stopped and reconcile existing labeled Cloud workspaces before manually removing only the stale lock. Do not delete the queue state. Changing the Cloud credential or connection configuration requires explicit operator reconciliation; the queue is bound to the configured connection. Set `HELIOS_AGENT_CLOUD_AGENT_KIND` to `codex` (default), `claude-code` or `opencode` according to the preconfigured Cloud model. Board never accepts a caller-selected harness, endpoint, model key or arbitrary sandbox configuration.
4. Confirm the account-level free-only policy and set **both** `HELIOS_AGENT_CLOUD_ENABLED=true` and `HELIOS_AGENT_CLOUD_FREE_ONLY=true` on the Board server. The default local allocation limit is three per UTC month; this is not CPU-time or model-token billing enforcement. Use downstream hard quotas; do not enable on an account with automatic paid overage. Export `.env` variables into the server process (or use `node --env-file=.env --import tsx server/index.ts`) and authenticate the Board session in Live Settings. The actual GitHub default branch must still match the queued snapshot at allocation. A local Ready card can be queued when the slot is busy, but the dispatcher waits for capacity and persists the intent before allocation.

### Lifecycle and limits

The dispatcher uses a single durable local queue, not a distributed provider lease. Cloud `/readyz` indicates credentials/configuration, not an actual remaining free quota, and owner workspace inventory is only a conservative occupancy signal. Capacity is shared safely only for this single Board process and owner account; other Cloud clients require a future atomic admission/lease API. No claims are made about global provider availability. Ambiguous workspace creation is reconciled with its unique label and never blindly recreated; turns use a stable idempotency key. A blocked job holds the local slot until reconciliation. Terminal runs are paused rather than destroyed, preserving unpushed changes; manually inspect the results and release the sandbox in Cloud when safe. The dispatcher stops admitting work when three Board sandboxes are retained. The requested five-minute sandbox timeout is not a verified hard Upstash runtime cap. The local queue is not an independent PR review or sandbox-verification report. An interrupted or unverified run must not become Ready for Merge.

Use the Agent Cloud control plane to resolve actual pending approvals and inspect remote runs. Each work-item ID is dispatched once; create a new Ready item for intentional reruns. Cancellation in Board applies only before allocation; allocated jobs require Cloud-side operation. Model API keys, Cloud bearer and GitHub coding credentials are never sent to or stored in the Board browser. A sandbox receives only the explicitly selected host-side credential references required for its chosen coding harness. A dedicated restricted key is essential because code in the sandbox can access credentials provisioned there. Production deployment, live credential configuration, and actual provider billing or agent execution must be verified by the operator; no live provider call is required for the local tests.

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
  agentCloud.ts          # Authenticated durable coding queue and Upstash dispatch via Agent Cloud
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
