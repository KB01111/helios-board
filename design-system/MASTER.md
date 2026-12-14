# Helios Board — Design System Master Specification

> **Tagline:** From intent to verified merge.
> **Philosophy:** Manage outcomes, not agents.
> **Direction:** ChatGPT-grade matte neutral surfaces paired with a deep cobalt blue accent, crisp **Phosphor Icons**, and Impeccable distillation (zero clutter, zero left-stripe card bars, zero eyebrow kickers, zero nested cards).

---

## 1. Visual Identity & Personality

Helios Board combines:
- **ChatGPT's** calm, matte neutral hierarchy (`#212121` canvas, `#171717` sidebar, `#2A2A2A` cards, whisper-quiet hairlines, soft rounded geometry).
- **Linear's** keyboard-first speed, scannable typography, and precision metadata.
- **Control-plane clarity** where every card surfaces the **next human decision** alongside a segmented verification evidence micro-bar.

Personality traits: **Calm · Distilled · Precise · Fast · Deliberate**.

### Strict Craft Floor (Non-Negotiable)
- **Icons:** Exclusively `@phosphor-icons/react` (`regular`, `duotone`, `fill`, `bold` weights) wrapped in a unified `IconContext.Provider`. Zero emoji or unicode symbols standing in for icons.
- **No one-sided colored border stripes** down the side of rounded cards. Semantic state is carried cleanly by leading Phosphor status icons and segmented verification micro-bars.
- **No uppercase eyebrow/kicker labels** above section headings.
- **No nested cards inside cards** and no redundant double headers.
- **No decorative glassmorphism, rainbow gradients, or fake agent metrics.**
- **No status communicated by color alone** (always paired with icon + concise text).

---

## 2. Color System & Design Tokens

Matte neutral **ChatGPT charcoal (dark)** and **studio white (light)** foundations with a restrained **deep cobalt / navy blue** accent. Both themes meet WCAG 2.2 AA contrast.

### Dark Mode (Default — ChatGPT Matte Charcoal)
| Token | Value | Role |
|---|---|---|
| `--helios-canvas` | `#212121` | Main workspace surface |
| `--helios-sidebar` | `#171717` | Collapsible navigation rail |
| `--helios-column` | `#1B1B1B` | Borderless Kanban stage lane |
| `--helios-surface` | `#2A2A2A` | Kanban cards, inputs & elevated blocks |
| `--helios-surface-hover` | `#323232` | Interactive hover surface |
| `--helios-elevated` | `#2F2F2F` | Popovers, dialogs, command palette |
| `--helios-border` | `rgba(255, 255, 255, 0.08)` | Whisper hairline divider |
| `--helios-border-strong` | `rgba(255, 255, 255, 0.15)` | Hover border & focus outline |
| `--helios-text-primary` | `#ECECEC` | Headings & card titles |
| `--helios-text-secondary` | `#B4B4B4` | Explanations, descriptions, PR refs |
| `--helios-text-muted` | `#989898` | Keys, counts, timestamps |
| `--helios-accent` | `#1D4ED8` | Primary deep-blue CTA fill |
| `--helios-accent-hover` | `#1E40AF` | Primary deep-blue CTA hover |
| `--helios-accent-foreground` | `#FFFFFF` | Text on deep-blue CTA |
| `--helios-accent-ink` | `#60A5FA` | Accessible cobalt text/icons/focus ring on dark |
| `--helios-accent-muted` | `rgba(29, 78, 216, 0.20)` | Subtle cobalt wash |

### Light Mode (ChatGPT Studio White)
| Token | Value | Role |
|---|---|---|
| `--helios-canvas` | `#FFFFFF` | Main workspace surface |
| `--helios-sidebar` | `#F9F9F9` | Collapsible navigation rail |
| `--helios-column` | `#F4F4F4` | Borderless Kanban stage lane |
| `--helios-surface` | `#FFFFFF` | Kanban cards & elevated blocks |
| `--helios-surface-hover` | `#F7F7F8` | Interactive hover surface |
| `--helios-border` | `rgba(13, 13, 13, 0.08)` | Whisper hairline divider |
| `--helios-border-strong` | `rgba(13, 13, 13, 0.16)` | Hover border & focus outline |
| `--helios-text-primary` | `#0D0D0D` | Headings & card titles |
| `--helios-text-secondary` | `#4A4A4A` | Explanations & descriptions |
| `--helios-text-muted` | `#686868` | Keys, counts, timestamps |
| `--helios-accent` | `#1E3A8A` | Deep navy-blue CTA fill |
| `--helios-accent-hover` | `#172554` | Deep navy-blue CTA hover |
| `--helios-accent-ink` | `#1D4ED8` | Accessible cobalt text/icons/focus ring on light |

---

## 3. Typography & Radii

- **UI Font (`--font-sans`):** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` with `tabular-nums` globally enabled.
- **Technical Metadata (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` strictly for work item keys (`HL-142`), PR numbers (`#142`), commit SHAs, branches, and keyboard shortcuts.
- **Radii:** Soft ChatGPT radii — `rounded-2xl` (`16px`) for cards, lanes, dialogs, and popovers; `rounded-xl` (`12px`) for sidebar nav items and inputs; `rounded-full` for primary CTA pills, search bars, and semantic badges.

---

## 4. Card Signature Pattern

Every Kanban card is distilled to pure signal:
1. **Top Meta:** Quiet `HL-142 · repo` mono label + Phosphor priority glyph only when Urgent/High + hover-only drag handle (`DotsSixVertical`) and action menu (`DotsThree`).
2. **Title:** `13.5px` medium crisp title (`line-clamp-2`) in a generous `268px–272px` lane.
3. **Next Decision:** Single leading Phosphor semantic icon paired with poised neutral copy (no screaming colored paragraphs).
4. **Signal Footer (conditional):** Only rendered when a PR or verification signal exists — sleek PR `#142` chip + segmented verification evidence micro-bar + tabular tally (`3/4`, `2 failed`, `4 stale`).
