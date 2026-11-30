Finished work was removed on 2026-11-30; see git history.

# Suggestions: Customer-Service-Operations

This file lists current open work and reference notes only.

Evidence: **ran** = a command or test was executed; **read** = source, tests, or scripts were inspected without running the relevant behavior.
Size: **S** = under an hour; **M** = several hours; **L** = a day or more.

---

## 📌 Note to any AI assistant working on this repo (read before doing anything)

The owner (Beeshoy) is a call-center team leader and a **beginner at coding**. He wants this app built *for* him, step by step, without being overwhelmed. These are his standing rules. Follow them in every chat.

**How to talk to him**

| Rule | In practice |
|---|---|
| Brief and direct | Short replies. Tables and small diagrams instead of paragraphs. |
| Visual first | Lead with a diagram, table or example, then explain in a few lines. |
| One idea at a time | Never dump many rules or many changes at once. When teaching, give one small practice question after each idea. |
| Plain words | Explain jargon the first time. Say "browser storage", not only "localStorage". |
| Numbers, not adjectives | Show before/after numbers. Mark each claim **ran** (you executed it) or **read** (code only). |
| Honest | Give honest feedback on what already exists before proposing new work. Admit mistakes plainly. |

**How to change the code**

1. **Propose first, wait for his OK.** No code changes before he approves. One checklist step at a time.
2. **Confirm data and math first.** Test with real-scale data (300K+ rows) in a real browser, not only mocks or unit tests.
3. **Edit the existing code. Do not rebuild.** No rewrites he didn't ask for.
4. **UI:** follow `docs/frontend-design.md` (light mint look, his choice on 2026-11-09), keep color-coding. Never design without confirmation: show an HTML mock-up first.
5. **Mapping and alias fixes go only in `importPolicy.ts`** (the repo's standing rule, full text in the Reference section below).
6. **Before every commit run** `npx tsc -b`, `npm test`, `npm run lint` and `npm run build`.
7. **Commit straight to `main`. No branches, no pull requests** (his decision). One commit per step. Tick that step's `[ ]` box in this file in the same commit.
8. If a step changes the plan, update this file and say so.

**Safety (this repo is PUBLIC)**

- Never commit real agent data: no CSV, XLSX or XLS files, no real names, IDs or screenshots of real data. Use fake names only.
- Never commit secrets, keys or tokens. Never ask him to paste a token into a chat.
- Do not put his employer's name or account details in the repo.
- Agent-level attendance, AUX and sales data must stay on his PC: no cloud upload, and AI calls stay off by default.
- If `git push` fails, attach the repo with push access and tell him plainly. Do not work around it.

**Traps already found (do not repeat them)**

- Count columns must stay counts. Dividing them by row count broke handoffs and resolve metrics (steps 1–2).
- Merge by agent + date only. Extra columns such as supervisor in the merge key stop files from merging.
- A missing value is not 0. Keep it null.
- Dates: his timezone is Africa/Cairo. Month labels like `Sep 2026` must not land on Aug 31. Day-first dates (DD/MM) are normal for him.
- Do not invent numbers (the old "5% of calls = surveys" rule).

---

## Missing

| Gap | Why it matters | Size | Evidence |
|---|---|---:|---|
| Folder-based import and refresh: the app can manually add workbooks, but has no folder picker, remembered folder permission, change polling, or automatic refresh. | New exports still need a manual add; the app cannot watch a folder. | L | read |
| Complete Sales, Absenteeism, AUX, and floor/month data: agent/day Phone Lines (`phoneAdds`) already exists, but general Sales, floor/month Sales and VOC, and absence/AUX records are not fully modeled. Rows without an agent name are skipped. | These measures cannot yet be compared and rolled up in the views you need. | L | read |
| Realistic hand-off and phone-line validation: fake floor data has transfer logs and hand-off unit tests exist, but no imported answer-key check covers both hand-offs and `phoneAdds`; the fake floor fixture has no phone-line column. | Incorrect counts could pass unit tests without being caught across import and merge. | M | read |
| Live date warning and choice: the parser detects clear day/month order, but the live import has no warning for ambiguous or mixed dates and no question when a sheet name gives a month without a year. | A guessed date can put a row in the wrong day or month. | M | read |
| AI direction: AI requests are disabled in code, while the README still describes browser calls to Claude's API. | Privacy behavior and the written instructions disagree; a lasting AI approach is undecided. | M | read |
| 2HR from count-only files: a total-contact count without a pass count or a reported percentage leaves the 2HR result blank. | The dashboard cannot show this KPI from all supported exports. | M | read |

## Priority board

Open work only, ordered by risk to the numbers first, then by effort. Size: S under an hour, M several hours, L a day or more.

| Rank | Open work | Why it matters | Size | Evidence |
|---:|---|---|---:|---|
| 1 | - [ ] Restore the live Dates warning, per-sheet day/month choice, and missing-year question. | Prevent dates being silently assigned to the wrong day or month. | M | read |
| 2 | - [ ] Define how 2HR is calculated when an export supplies counts but no pass count or percentage. | The current result is blank for count-only input; do not invent a rate. | M | read |
| 3 | - [ ] Choose a default for conflicting rate values across files; preserve explicit account choices. | AHT, VXS, and similar results can depend on upload order and the saved rate setting. | M | read |
| 4 | - [ ] Add the exact `Calls Handle Time` alias and per-file recipes; known files should not need a mapping prompt. | The fake-data browser test showed a new column opens manual review. | M | ran |
| 5 | - [ ] Detect pivot exports and explain that they need a supported detail export. | No dedicated pivot detector was found; warn before treating a pivot as ordinary input. | S | read |
| 6 | - [ ] Test imported hand-off and Phone Lines totals against fake answer keys across multiple files. | Existing hand-off unit tests do not validate the full import/merge path or Phone Lines. | M | read |
| 7 | - [ ] Add floor/month Sales and VOC records, daily Absenteeism/AUX, and a defined absent-day rule; preserve floor rows without agent names. | Current validation drops nameless rows and the model is centered on agent/day records. | L | read |
| 8 | - [ ] Add hand-calculated tests for weighted satisfaction, trend values (flat/rising/falling/single point), and search/name helpers. | Tests cover trend labels and hand-offs, but not these calculation edges or search/name helpers. | S | read |
| 9 | - [ ] Decide how Repeated Offenders should handle historical targets. | Past months currently use today's target rules. | M | read |
| 10 | - [ ] Import the V3 quarter workbooks and confirm the Trends heatmap shows values. | The earlier fake-data heatmap was empty; the V3 workbooks have not been checked in the app. | M | read |
| 11 | - [ ] Measure import responsiveness with 300K fake rows in a real browser. | A Node timing does not show whether Chrome pauses while importing. | M | read |
| 12 | - [ ] Add the folder picker, local folder handle, refresh of changed/new files, and per-file status. | This is the main step toward reading and refreshing a folder without repeated manual uploads. | L | read |
| 13 | - [ ] Decide the long-term AI approach and correct the README description. | AI is hard-disabled now; do not enable network calls until the privacy and product choice is clear. | M | read |
| 14 | - [ ] Confirm company policy before building a Google Sheets reader. | Agent-level data must not be sent to a sheet or service without approval. | M | read |
| 15 | - [ ] Build the combined floor/month/agent view, action queue, data health, trend/sparkline, daily drill-down, and four domain tiles/colors. | These are the remaining dashboard views and visual goals; present an HTML mock-up and get approval first. | L | read |
| 16 | - [ ] Add removable search-term chips and an honest loading state; replace the remaining month-status check/cross glyphs with icons. | The search currently shows only a general filtered chip, and the KPI summary has no resolving state. | M | read |
| 17 | - [ ] Clean up type and UI debt: nine `@ts-nocheck` files, `DashboardContext` typed as `any`, the dead account branch, render-time ref write, import cancellation on unmount, the unused `handleAutomaticFileUpload` entry point, unsupported utility classes, and chart-date work if profiling shows a cost. | These gaps weaken type checks or leave unclear code paths; handle incrementally and measure before optimizing. | M | read |

## Decisions needed

- **Rate merging:** should the default be newer file wins, or should the current account-selected calculation remain? Evidence: read. No behavior change is proposed here.
- **AI:** keep it disabled, remove the AI screens, or choose a safe opt-in design? Evidence: read. No AI request should be enabled before this decision.
- **Google Sheets:** does company policy allow agent-level data in Sheets? Evidence: read. Confirm before implementing a reader.

## Reference: rules and map for anyone touching the code

### STANDING RULE: mapping fixes always go in `importPolicy.ts` only

> **This rule applies to ALL future mapping-related bugs, forever. Any AI model working on this codebase must read this before touching any import-related code.**

When a dashboard metric (handoffs, 2HR, 3DR, CSAT, AHT, or any other field) shows incorrect values (zero, null, or wrong numbers) after an import, the **first and default assumption** must be that the column alias list is incomplete or wrong.

**The principle.** This dashboard is designed to work with files from **many different source systems**: Verizon-style exports, third-party workforce management tools, custom Excel trackers, etc. Every system names its columns differently. The mapping layer (`importPolicy.ts`) is the single correct place to handle that variation.

**Do not fix mapping problems by:**
- Changing calculation logic in `helpers.ts`
- Changing how values are stored in `applyBatchImport` (`batchImport.ts`)
- Changing value normalization in `schemaNormalizer.ts`
- Adding special-case logic anywhere in the dashboard rendering or aggregation pipeline

**Always fix mapping problems by:**
- Adding missing column name aliases to the relevant field's `aliases` array in `FIELD_ALIASES` inside `src/features/dashboard/import/importPolicy.ts`
- Removing ambiguous aliases that are shared between two fields (they cause silent overwrites in the lookup map)
- Adding or correcting token hints in `HEADER_TOKEN_HINTS` in the same file
- Updating `PAIRED_COUNT_FIELDS` if a pass/count column pair is not being detected

**Why only `importPolicy.ts`.** Generic normalization, import, and aggregation code should not contain source-specific header names. Put vendor-specific aliases in `importPolicy.ts`; if evidence shows a generic calculation or storage behavior is wrong, investigate that behavior separately rather than hiding it with a header-specific workaround.

**Checklist before any mapping fix**
1. Identify the exact column header string as it appears in the uploaded file (case-sensitive, including spaces and symbols).
2. Run the header through `normalizeHeader()` mentally (lowercase, strip non-alphanumeric to spaces, trim) and check if the result matches any existing alias in `FIELD_ALIASES` for the target field.
3. If it does not match, add it to the `aliases` array of the correct field.
4. Check that the same normalized string is NOT already listed in another field's aliases. If it is, remove it from the wrong field first.
5. If the header is ambiguous (e.g. "Repeat Rate" could be 2HR or 3DR), add the disambiguating version ("2HR Repeat Rate", "3DR Repeat Rate") and remove the ambiguous form from both.
6. Run the existing import tests to confirm no regressions.

### Code map

| File or folder | Use |
|---|---|
| `src/features/dashboard/import/importPolicy.ts` | Column aliases, header hints, and import-field mapping. Put mapping fixes here. |
| `src/features/dashboard/import/types.ts` | Source of truth for normalized import fields. |
| `src/features/dashboard/import/workbookWorker.ts` | Excel parsing and import work in a Web Worker. |
| `src/features/dashboard/import/validation.ts` | Validates imported rows; rows without an agent name or date are skipped with a warning. |
| `src/features/dashboard/import/mergeData.ts` | Merges imported rows by agent and date and applies the selected rate policy. |
| `src/features/dashboard/dayRecord.ts`, `src/features/dashboard/batchImport.ts` | Builds and merges saved agent-day records. |
| `src/features/dashboard/hooks.ts`, `state.ts`, `persistence.ts`, `idbStore.ts` | Dashboard state, import wiring, and browser persistence. |
| `src/features/dashboard/helpers.ts`, `metrics.ts`, `repeatOffenders.ts` | Aggregation helpers, dashboard metrics, and the Repeated Offenders rule. |
| `src/features/dashboard/views/` | Header, tabs, and modals. |
| `src/styles/index.css`, `layout.css`, `dashboard.css` | Shared tokens and dashboard styles. |
| `src/features/dashboard/aiSwitch.ts`, `aiSwitch.test.ts` | AI safety switch and tests. |
| `docs/frontend-design.md` | Approved light-mint visual direction and mock-up prompts. |

### Fake-data tools

#### Floor-scale CSV fixtures

Run `node tools/make-fake-floor.mjs` from the repository root after installing dependencies. It writes the ignored `fake-floor-2026Q3/` folder with synthetic agent, supervisor, and floor data, including transfer logs, sales, VOC, absenteeism, AUX, pivot exports, and answer keys. Use the answer keys to check imported totals. Names and IDs are invented. Do not commit generated files.

#### V3 quarter workbooks

Run `python tools/make-fake-quarter.py` from the repository root with `openpyxl` installed. It writes the ignored `_V3.xlsx` workbooks into `test-data/fake-quarter/`. The fixtures use invented names and IDs. Do not commit generated workbooks or any real agent data.
