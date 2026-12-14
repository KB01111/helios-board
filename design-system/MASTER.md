# Helios Board — Design System Master Specification

> **Tagline:** From intent to verified merge.
> **Philosophy:** Manage outcomes, not agents.
> **Source:** Synthesized from UI/UX Pro Max (`--design-system`, `ux`, `typography`, `color`, `style`, `web`, `shadcn`, `react`, `html-tailwind` queries) and refined for the Helios engineering control plane.

---

## 1. Visual Identity & Personality

Helios Board combines:
- **Linear's** precision, information density, and keyboard-first responsiveness.
- **ChatGPT's** calm visual hierarchy and low-friction natural-language intent capture.
- **Control-plane clarity** where the interface communicates the **next human decision**, not merely raw status badges.

Personality traits: **Calm · Precise · Technically sophisticated · Fast · Deliberate**.

### Strict Anti-Patterns (Forbidden)
- No emoji icons anywhere in UI chrome (Lucide SVG icons exclusively, consistent stroke width `1.75`).
- No decorative glassmorphism or rainbow gradients.
- No marketing-style hero headers inside the application workspace.
- No nested card-inside-card stacks or redundant pill badges.
- No layout-shifting hover scale transforms (`transform: scale(...)` on cards).
- No fake agent activity streams, placeholder KPI charts, or fabricated verification results.
- No status communicated by color alone (always pair with icon + concise text).

---

## 2. Color System & Design Tokens

A neutral **graphite & charcoal** foundation with a restrained **warm Helios solar-amber** accent. Both themes receive equal contrast engineering (WCAG 2.2 AA: ≥ 4.5:1 body text, ≥ 3:1 UI borders/icons).

### Dark Mode (Default)
| Token | Value | Role |
|---|---|---|
| `--helios-canvas` | `#0C0D10` | Application shell canvas |
| `--helios-sidebar` | `#111317` | Collapsible sidebar rail |
| `--helios-column` | `#13151A` | Kanban stage track background |
| `--helios-surface` | `#181B21` | Work item card & primary panels |
| `--helios-surface-hover` | `#1E222A` | Interactive card/row hover |
| `--helios-elevated` | `#222630` | Popovers, dialogs, command palette |
| `--helios-border` | `#252932` | Subtle structural divider (1px) |
| `--helios-border-strong` | `#343946` | Hover border & focused outlines |
| `--helios-text-primary` | `#F2F4F7` | Primary headings & card titles |
| `--helios-text-secondary` | `#9CA3B0` | Repo refs, explanations, descriptions |
| `--helios-text-muted` | `#6E7685` | Timestamps, kbd hints, inactive labels |
| `--helios-accent` | `#E59524` | Restrained warm Helios brand accent |
| `--helios-accent-foreground` | `#120C02` | High-contrast text on accent |
| `--helios-accent-muted` | `rgba(229, 149, 36, 0.14)` | Subtle accent surface tint |

### Light Mode
| Token | Value | Role |
|---|---|---|
| `--helios-canvas` | `#F6F6F3` | Warm alabaster graphite canvas |
| `--helios-sidebar` | `#EFEFEA` | Collapsible sidebar rail |
| `--helios-column` | `#ECECE7` | Kanban stage track background |
| `--helios-surface` | `#FFFFFF` | Work item card & primary panels |
| `--helios-surface-hover` | `#FAF9F6` | Interactive card/row hover |
| `--helios-elevated` | `#FFFFFF` | Popovers, dialogs, command palette |
| `--helios-border` | `#DFDFD8` | Subtle structural divider (1px) |
| `--helios-border-strong` | `#C7C7BE` | Hover border & focused outlines |
| `--helios-text-primary` | `#14161A` | Primary headings & card titles (16.2:1) |
| `--helios-text-secondary` | `#4A505C` | Repo refs, explanations (7.8:1) |
| `--helios-text-muted` | `#606775` | Timestamps, kbd hints (5.6:1) |
| `--helios-accent` | `#B45309` | Restrained warm Helios brand accent (5.0:1) |
| `--helios-accent-foreground` | `#FFFFFF` | Text on accent |
| `--helios-accent-muted` | `rgba(180, 83, 9, 0.10)` | Subtle accent surface tint |

### Semantic Status Palette (Sparingly Applied)
| Semantic Role | Dark FG | Dark Subtle BG | Light FG | Light Subtle BG |
|---|---|---|---|---|
| **Passed / Verified** | `#34D399` | `rgba(52, 211, 153, 0.12)` | `#15803D` | `rgba(21, 128, 61, 0.10)` |
| **Failed / Blocker** | `#F87171` | `rgba(248, 113, 113, 0.14)` | `#B91C1C` | `rgba(185, 28, 28, 0.10)` |
| **Warning / Stale / Pending** | `#FBBF24` | `rgba(251, 191, 36, 0.13)` | `#A16207` | `rgba(161, 98, 7, 0.11)` |
| **Info / Active / Running** | `#60A5FA` | `rgba(96, 165, 250, 0.13)` | `#1D4ED8` | `rgba(29, 78, 216, 0.10)` |
| **Merged** | `#C084FC` | `rgba(192, 132, 252, 0.13)` | `#7E22CE` | `rgba(126, 34, 206, 0.10)` |
| **Unknown / Unavailable** | `#8B93A3` | `rgba(139, 147, 163, 0.12)` | `#525866` | `rgba(82, 88, 102, 0.10)` |

---

## 3. Typography System

Informed by UI/UX Pro Max's **Developer Mono + Technical Sans** pairing:
- **UI Font (`--font-sans`):** `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Technical Metadata (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`

### Type Scale & Usage
| Role | Size / Line-Height | Weight | Tracking | Font |
|---|---|---|---|---|
| View Title | `18px / 24px` | `600` | `-0.02em` | Sans |
| Detail Title | `17px / 24px` | `600` | `-0.015em` | Sans |
| Section Heading | `13px / 18px` | `600` | `-0.005em` | Sans |
| Card Title | `13.5px / 19px` | `500` | `-0.005em` | Sans |
| Body Copy | `13.5px / 21px` | `400` | `0` | Sans |
| Secondary / Next Decision | `12.5px / 18px` | `400–500` | `0` | Sans |
| Technical Meta (PR, SHA, Branch, Kbd) | `11.5px / 16px` | `400–500` | `-0.01em` | Mono |
| Micro Label / Column Count | `11px / 14px` | `600` | `0.02em` | Mono / Sans |

---

## 4. Spacing, Radii & Elevation

- **Base Grid:** `4px` increments (`4, 8, 12, 16, 20, 24, 32px`).
- **Corner Radii:**
  - `--radius-xs`: `4px` (kbd caps, micro tags)
  - `--radius-sm`: `6px` (buttons, inputs, sidebar items)
  - `--radius-md`: `8px` (Kanban cards, compact panels)
  - `--radius-lg`: `12px` (dialogs, command palette, detail sheets)
- **Elevation:** Prefer crisp `1px` borders and subtle surface stepping over heavy blur shadows.
  - `--shadow-card`: `0 1px 2px rgba(0, 0, 0, 0.18)` (dark) / `0 1px 2px rgba(16, 24, 40, 0.05)` (light)
  - `--shadow-drag`: `0 14px 32px -6px rgba(0, 0, 0, 0.45), 0 0 0 1px var(--helios-accent)`
  - `--shadow-popover`: `0 12px 30px -8px rgba(0, 0, 0, 0.40)` (dark) / `0 12px 28px -8px rgba(15, 23, 42, 0.14)` (light)

---

## 5. Motion & Micro-Interaction Tokens

Using **Motion for React** (`motion/react`) with global `<MotionConfig reducedMotion="user">`:
- **Micro transitions (hover, focus, border):** `150ms cubic-bezier(0.2, 0, 0, 1)`
- **Panel / Sheet / Dialog entry:** `200ms cubic-bezier(0.16, 1, 0.3, 1)`
- **Panel exit:** `150ms cubic-bezier(0.4, 0, 1, 1)`
- **Layout / Kanban card spring:** `type: "spring", stiffness: 440, damping: 36, mass: 0.85`
- **Reduced motion:** Instant opacity fades (`duration: 0.01`), zero spatial travel.
- **No idle animations:** Only genuine live in-progress states (e.g., active CI pending or syncing) use subtle motion.

---

## 6. Accessibility & Keyboard Contract (WCAG 2.2 AA)

- Skip-to-content link at top of shell.
- Visible focus ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--helios-accent)] focus-visible:ring-offset-1`).
- Global command palette (`Ctrl+K` / `Cmd+K`), New Idea shortcut (`C`), Escape closes active modal/panel and restores focus.
- Keyboard-accessible stage move & reorder menu on every card (`Shift+Arrow` / card action menu).
- `aria-live="polite"` status announcer for stage moves, filter changes, and simulation events.
- Minimum `40px` touch targets on mobile web (`390px` viewport).

---

## 7. shadcn/ui Customization Policy

All UI primitives are discovered via **shadcn MCP** and installed into `src/components/ui/`, then skinned with Helios CSS custom properties so the application feels bespoke rather than default shadcn:
- Sidebar, Button, Dialog, Sheet, Command, Dropdown Menu, Context Menu, Popover, Tooltip, Select, Input, Textarea, Tabs, Badge, Checkbox, Separator, Scroll Area, Skeleton, Sonner (Toast), Collapsible, Table, Toggle Group.
- Custom domain components live in `src/features/` (Kanban cards, lifecycle rail, evidence cards, before/after comparison slider, human decision inbox).
