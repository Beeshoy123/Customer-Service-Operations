# CSS Map and Audit

**Audited:** 2026-11-30
**Scope:** All four `.css` files under `src/`, their import order, related class usage, and the approved visual guidance in [`docs/frontend-design.md`](./frontend-design.md).
**Evidence:** `read` means inspected source; `ran` means a command or browser check was executed. No CSS was changed.

## Stylesheet map

| Load order | File | Owner and purpose |
|---:|---|---|
| 1 | [`src/styles/index.css`](../src/styles/index.css) | Global reset, base typography, root colors, dashboard design tokens, headings, and page defaults. Imported first by [`src/main.tsx`](../src/main.tsx#L3). |
| 2 | [`src/styles/dashboard.css`](../src/styles/dashboard.css) | Original dashboard base styles, shared widgets, legacy header/modal styles, scrollbar rules, and hand-written utility classes. Imported by [`src/main.tsx`](../src/main.tsx#L7). |
| 3 | [`src/styles/layout.css`](../src/styles/layout.css) | Current shell and component styling: sidebar, header, KPI strip, tabs, tables, outliers, reports, menus, and modals. Imported last by [`src/main.tsx`](../src/main.tsx#L9), so later same-specificity rules override earlier rules. |
| Local | [`src/features/dashboard/upload/ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css) | Import screen, file selection and mapping review, progress animation, and small-screen rules. Imported by [`ImportLanding.tsx`](../src/features/dashboard/upload/ImportLanding.tsx). |

### Main section map

| Stylesheet | Main areas |
|---|---|
| [`index.css`](../src/styles/index.css) | `:root` generic and `--cso-*` tokens; dark-scheme override; box sizing; `html`, `body`, `#root`; heading and code defaults. |
| [`dashboard.css`](../src/styles/dashboard.css) | Dashboard base and older widgets in one compressed rule line; utilities begin at the `UTILITIES` heading. |
| [`layout.css`](../src/styles/layout.css) | App shell and sidebar; entrance motion; workspace header and search; KPI cards; viewport-height layout and scrolling; tab controls and tables; empty states, outliers, scan cards, reports; icons, menus, detail modals, and Data Assistant. |
| [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css) | Dark import surface; dropzone and file list; account and mapping choices; import progress; animated orb; reduced-motion and narrow-screen rules. |

## Tokens and cascade

- The dashboard palette is defined in [`index.css`](../src/styles/index.css#L18) as `--cso-base`, `--cso-forest`, `--cso-forest-deep`, `--cso-mint`, `--cso-peach`, the three `--cso-tint-*` colors, glass, radii, shadows, text colors, and ring colors.
- Generic root tokens (`--text`, `--bg`, `--accent`, etc.) remain alongside the dashboard tokens. The `prefers-color-scheme: dark` block changes those generic tokens, while the dashboard palette remains light. `color-scheme: light dark` is also set on `:root` in [`index.css`](../src/styles/index.css#L58).
- [`dashboard.css`](../src/styles/dashboard.css) includes broad utility classes and some unscoped selectors. [`layout.css`](../src/styles/layout.css) intentionally redefines shared selectors such as `.analyst-dashboard`, `.main-workspace`, `.stats-row`, `.roster-table`, and `.main-modal`; keep the import order in [`main.tsx`](../src/main.tsx) in mind before changing either file.
- Current stacking levels include sidebar `60`, sidebar edge button `61`, header `20`, narrow search `30`, column menu `100`, tab menu `120`, modal backdrop `90`, and import review overlay `300`.

## Responsive and scrolling behavior

- Main shell: viewport-height dashboard and workspace; workspace scrolls when needed, with tab content and tables owning their own scroll areas.
- Breakpoints found: height `560px`; widths `1320px`, `1024px`, `900px`, `850px`, `760px`, and `640px`.
- `ran`: `python tools/e2e_page_layout.py` passed **85/85** checks with fake data at `1366x768`, `1920x1080`, and `1024x768`. It checked page overflow, panel/table scrolling, sticky headers, and key layout interactions. It did not assess every color, focus state, or animation.
- `ran`: `npm run build` passed and emitted `57.93 kB` of CSS (`12.40 kB` gzip). Vite also reported a JavaScript chunk-size warning; that is separate from CSS parsing.

## Audit findings

1. **High - reduced-motion support is incomplete.** [`layout.css`](../src/styles/layout.css#L221) gates its shell animations behind `prefers-reduced-motion: no-preference`, but other animation rules do not. [`dashboard.css`](../src/styles/dashboard.css#L15) defines the spinning loader, and its utility section defines `.animate-slide-down` at [`dashboard.css`](../src/styles/dashboard.css#L57); [`layout.css`](../src/styles/layout.css#L856) also animates `.icon-spin`. [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css#L157) animates the countdown and [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css#L185) an indefinitely moving orb. Its reduced-motion block at [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css#L195) only disables the mapping-review animations. This contradicts the rule in [`docs/frontend-design.md`](./frontend-design.md) that all motion respects reduced-motion settings. Evidence: `read`.

2. **High - focus rings are too faint on light surfaces.** Several light controls use `--cso-mint` for their focus outline, including the KPI switch at [`layout.css`](../src/styles/layout.css#L527), segmented buttons at [`layout.css`](../src/styles/layout.css#L714), standard buttons at [`layout.css`](../src/styles/layout.css#L722), and scan cards at [`layout.css`](../src/styles/layout.css#L835). A local contrast calculation measured `#7be0b0` at **1.60:1 against white** and **1.38:1 against the mint-grey base**, below the commonly used 3:1 focus-indicator contrast target. The same color measures 5.99:1 against forest green, so the issue is specifically the light backgrounds. Evidence: `ran` (contrast calculation) and `read` (rule locations).

3. **Medium - the import dropzone has no visible keyboard-focus style.** [`ImportLanding.tsx`](../src/features/dashboard/upload/ImportLanding.tsx#L311) makes the dropzone a keyboard-operable `role="button"` with `tabIndex={0}`. [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css#L50) styles its hover and drag states, but has no `:focus-visible` rule. Keyboard users may not be able to tell when it is focused. Evidence: `read`.

4. **Low - stale CSS and a no-op rule remain.** A text search of TS/TSX found no use for old top-bar families such as `.top-navbar`, `.header-info`, `.tab-dropdown-*`, or `.glass-panel` in [`dashboard.css`](../src/styles/dashboard.css#L15); the current shell uses `.floor-header` in [`layout.css`](../src/styles/layout.css#L597). The same scan found candidates from earlier card layouts, including `.metric-card` and `.kpi-tile*`. Treat these as removal candidates only: dynamic class construction can evade a text search. [`layout.css`](../src/styles/layout.css#L458) also contains an empty `.analyst-dashboard { }` rule and a responsive `!important` on `.main-workspace` padding at [`layout.css`](../src/styles/layout.css#L459). Evidence: `read`.

5. **Review - the import screen uses a separate visual system.** [`ImportLanding.css`](../src/features/dashboard/upload/ImportLanding.css) uses a charcoal background with gold and blue accents and many fixed 10-13px labels rather than the shared `--cso-*` palette. This may be intentional, but it does not match the light-mint direction in [`docs/frontend-design.md`](./frontend-design.md). Confirm the desired direction before restyling it. Evidence: `read`.

6. **Review - global dark-mode settings may affect native controls.** [`index.css`](../src/styles/index.css#L58) enables both light and dark color schemes and changes generic root colors for dark OS settings at [`index.css`](../src/styles/index.css#L71), while the dashboard itself stays on the light `--cso-*` palette. A dark-preference browser pass was not run, so any mismatch in native controls remains unverified. Evidence: `read`.

## Suggested order if fixes are approved

1. Respect reduced-motion settings across all animation rules.
2. Use a stronger focus color on light surfaces and add a visible focus style to the import dropzone.
3. Run a static CSS-usage check before deleting old selectors; then remove confirmed dead rules and the empty selector.
4. Decide whether the import screen should keep its distinct dark palette.
5. Verify native control appearance with light and dark browser preferences.
