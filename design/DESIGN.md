# DESIGN.md – Design Guidelines for the TeamSuiteLite Web UI

This document captures the visual design rules extracted from the existing CSS and HTML markup. It serves as a reference for developers and designers to keep the UI consistent.

---

## 1. Color System

The site defines a set of CSS custom properties (`--brand-primary`, `--brand-primary-hover`, …) under the `:root` selector, and dark‑mode overrides inside `@media (prefers-color-scheme: dark)`. All components should use these variables instead of hard‑coded colors.

| Variable | Light Theme | Dark Theme |
|---|---|---|
| `--brand-primary` | `#003087` | `#7396ee` |
| `--brand-primary-hover` | `#002569` | `#89a8f2` |
| `--brand-primary-pressed` | `#001d52` | `#6084e0` |
| `--brand-primary-subtle` | `#e5eaf3` | `#1c2740` |
| `--brand-primary-60` | `#6680b5` | `#48619e` |
| `--brand-primary-40` | `#99a9cb` | `#34486f` |
| `--brand-primary-20` | `#ccd2e1` | `#232f49` |
| `--brand-accent` | `#ff5620` | `#ff7849` |
| `--brand-accent-subtle` | `#ffe5dc` | `#3a1b10` |
| `--support-teal` | `#077780` | `#2fa7a0` |
| `--canvas` | `#fff` | `#0c0f16` |
| `--surface` | `#f7f8fa` | `#12161f` |
| `--surface-raised` | `#fff` | `#191e28` |
| `--surface-sunken` | `#ebebee` | `#090b11` |
| `--border` | `#dde1e8` | `#242b38` |
| `--border-strong` | `#c5cbd6` | `#333c4b` |
| `--text-primary` | `#001a4a` | `#f3f5f9` |
| `--text-secondary` | `#4b5468` | `#aab3c4` |
| `--text-tertiary` | `#8a92a3` | `#7a8494` |
| `--text-on-brand` | `#fff` | `#0b0e14` |
| `--success` | `#0e8052` | `#34d399` |
| `--warning` | `#b86e00` | `#fbbf24` |
| `--danger` | `#c8102e` | `#f87171` |
| `--info` | `#0066b3` | `#56b8f5` |
| `--shadow-*` | Light shadows (very subtle) | Dark shadows (`rgba(0,0,0,0.1…)`) |

> **Usage** – Apply colors via the variables, for example `color: var(--brand-primary);` or `background: var(--surface-sunken);`.

## 2. Typography

- Base font family is defined as `var(--font)`, which resolves to `"Nexa", "Segoe UI", system-ui, -apple-system, sans-serif`.
- Body text: `font: 400 14px/22px var(--font);` – 14 px size, 22 px line‑height, normal weight.
- Headings:
  - `.heading-xl` – 30 px, weight 700, line‑height 38 px.
  - `.heading-lg` – 24 px, weight 700, line‑height 32 px.
  - `.heading-md` – 20 px, weight 600, line‑height 28 px.
  - `.heading-sm` – 16 px, weight 600, line‑height 24 px.
- Small body text (`.body-sm`): 13 px / 20 px.
- Caption text (`.caption`): 12 px / 16 px, weight 500.
- Overline (`.overline`): 11 px, uppercase, weight 700, color `var(--text-tertiary)`.
- Code snippets (`.md code`): `background: var(--surface-sunken);`, font‑family `JetBrains Mono, ...`, 12 px.

## 3. Layout & Grid System

- The main app uses CSS Grid:
  ```css
  .app { grid-template-rows: 64px 1fr; grid-template-columns: 256px minmax(0,1fr); }
  ```
  - Topbar is 64 px high and spans the full width.
  - Sidebar width is 256 px (collapsible to 64 px on narrow screens).
- Responsive breakpoints:
  - `@media (width<=1023px)`: sidebar becomes a top navigation bar, grid switches to a single column.
  - `@media (width<=767px)`: form fields and certain components shrink, font sizes stay the same but layout stacks vertically.
  - `@media (width<=600px)`: modal dialogs become full‑width, UI elements reduce padding.
- Spacing uses a spacing scale of `4px` increments (e.g., `gap: 8px`, `padding: 12px`).

## 4. Core Components

### 4.1 Buttons (`.btn`)
- Base: `height: 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--radius-md); font: 600 14px var(--font);`
- Variants:
  - `.btn-primary`: background `var(--brand-primary)`, text `var(--text-on-brand)`, box‑shadow `var(--shadow-xs)`. Hover uses `--brand-primary-hover` and `--shadow-sm`. Active uses `--brand-primary-pressed`.
  - `.btn-secondary`: background `var(--surface-raised)`, border `1px solid var(--border)`, text `var(--text-primary)`. Hover uses `--surface-sunken` and `--border-strong`.
  - `.btn-ghost`, `.btn-danger` are transparent with colored text and hover backgrounds.
- Small variant `.btn-sm` reduces height to `32px` and font size to `13px`.
- Icon‑only variant `.btn-icon` fixes width to `32px`.

### 4.2 Form Elements (`.input`, `select.input`, `textarea.input`)
- Base styling: `border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--canvas); height: 40px; color: var(--text-primary); font: 400 14px var(--font); padding: 0 12px`.
- Focus state adds `border-color: var(--brand-primary); box-shadow: 0 0 0 3px var(--brand-primary-subtle); outline: none;`.
- Disabled state (`:disabled`) reduces opacity.
- Small variant `.input-sm` – height `32px`, font `13px`.

### 4.3 Tables
- General table styling (`table`): `border-collapse: collapse; width: 100%`.
- Header (`th`): background `var(--surface-sunken)`, uppercase, height `40px`, padding `0 14px`, font-size `12px`, color `var(--text-secondary)`.
- Cells (`td`): top border `1px solid var(--border)`, height `48px`, padding `0 14px`.
- Row hover: `background: var(--surface-sunken)`.
- Numeric cells (`td.num, th.num`): right‑aligned with tabular‑nums.
- Sticky header: `position: sticky; top: 0`.

### 4.4 Modals (`.modal`)
- Centered overlay (`.backdrop`) with `background: var(--backdrop)` and blur.
- Modal container: `background: var(--surface-raised); border-radius: var(--radius-xl); max-width: 520px; max-height: calc(100dvh - 32px); box-shadow: var(--shadow-xl); padding: 28px; animation: .2s ease-out modal-in;`.
- Variants:
  - `.modal.wide` – max‑width `760px`.
  - `.modal.xwide` – max‑width `1040px`.
- Header (`.modal-head`) aligns title and close button.

### 4.5 Cards (`.card`)
- Background `var(--surface-raised)`, border `1px solid var(--border)`, border‑radius `var(--radius-lg)`, shadow `var(--shadow-sm)`, padding `24px` (compact version `16px`).

### 4.6 Badges (`.badge` family)
- Rounded pill (`border-radius: 9999px`).
- Color variants use the same palette (e.g., `.badge-success` uses `--success`).
- Example: `<span class="badge badge-danger">Yüksek</span>`.

### 4.7 Navigation (`.nav-group`, `.nav-item`)
- Sidebar background `var(--surface)`, right border `1px solid var(--border)`.
- Nav items have height `36px`, padding `0 12px`, font `13px / 600`, color `var(--text-secondary)`.
- Hover: `background: var(--surface-sunken); color: var(--text-primary);`.
- Active (`.nav-item.active`): background `var(--brand-primary-subtle)`, text `var(--brand-primary)`, left indicator via pseudo‑element.
- Collapsible groups use `<details>` with a chevron that rotates.

### 4.8 Topbar (`.topbar`)
- Height `64px`, sticky at top, background `var(--canvas)`, bottom border `1px solid var(--border)`.
- Logo uses `--brand-primary` color.

## 5. Dark‑Mode Support

All custom properties are overridden inside `@media (prefers-color-scheme: dark)`. The overrides replace the light palette with darker surfaces and brighter accent colors. Components automatically adapt because they reference the variables.

## 6. Accessibility & Focus Management

- Focus‑visible outlines are defined for interactive elements (`:focus-visible`) using a solid `2px` ring of `var(--brand-primary)` with an offset.
- Buttons and form controls have sufficient contrast against their backgrounds (checked against WCAG AA).
- Interactive icons (e.g., chevrons) are hidden from screen readers (`aria-hidden="true"`).
- All form inputs have associated `<label>` elements.

## 7. Utility Classes

- `.muted` – sets `color: var(--text-secondary)`.
- `.tertiary` – sets `color: var(--text-tertiary)`.
- `.mono` – enables tabular numbers via `font-variant-numeric: tabular-nums`.
- `.overline`, `.caption`, `.body-sm` – typographic helpers.
- `.grid` utilities (`.stats`, `.section`, etc.) use CSS Grid with responsive `repeat(auto-fit, minmax(...))` patterns.

---

### How to Use This Document
1. **Add a new component** – reference the appropriate CSS variable for colors and spacing.
2. **Change a theme color** – update the variable definition in the `:root` block (light) and its counterpart in the dark‑mode media query.
3. **Responsive tweaks** – add or modify breakpoints using the existing `@media (width<=…)` patterns.
4. **Maintain consistency** – always use the utility classes (`.btn-primary`, `.input`, `.badge-*`) instead of custom inline styles.

---

*This file was generated programmatically from the current stylesheet and markup; keep it in sync with future CSS changes.*