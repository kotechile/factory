---
name: ui-component-standards
description: "Use when building factory UI components."
version: 1.0.0
license: MIT
platforms: [linux, macos, windows]
---

# SKILL: UI Component Standards

## 1. Objective
Standardize every UI surface so products ship accessible, responsive, and consistent out of the box.

## 2. Stack
- Next.js App Router + TypeScript
- Tailwind CSS (design tokens)
- Lucide Icons (never hand-drawn glyphs)
- React Flow for node-based visual charts

## 3. Editorial Signature & Aesthetic Excellence (Mandatory)
Every factory product must ship with an authentic, high-craft editorial engineering aesthetic. Plain, flat, or boxy MVPs fail inspection. Every product UI must incorporate the following signature elements (reference implementation: `/ledgerlink`):

1. **Architectural Horizon Stripe**:
   - A micro-height (`h-[3.5px] w-full`) geometric gradient runner along the top viewport edge directly above the navigation bar.
   - Tailored to the product's domain spectrum (e.g. electric financial: `#635BFF` via `#4338CA` to `#06B6D4`; logistics: `#EA580C` via `#D97706` to `#0284C7`; legal/compliance: `#4F46E5` via `#0284C7` to `#10B981`).

2. **Ambient Technical Grid Canvas**:
   - A faint, low-contrast mathematical dot-grid or ledger hairline grid across the top 240px–280px background behind the hero:
     `[background-image:radial-gradient(#CBD5E1_0.75px,transparent_0.75px)] [background-size:16px_16px] opacity-60`
   - Feathered downward into pure canvas background using a CSS mask gradient:
     `[mask-image:linear-gradient(to_bottom,black_60%,transparent_100%)]`

3. **Hero Visual Metaphor ("The Transformation Schematic")**:
   - Never leave the hero headline as bare text in a void. Beside or directly integrated with the headline, place a responsive vector schematic diagram (SVG) making the deterministic core tangible at a glance.
   - Show the incoming payload token (e.g. netted payout, raw EDI envelope, freight bill) passing through a glassmorphic prism, parser, or rule filter, fanning out into color-coded thread lines and categorized output nodes (Charges, Fees, Deductions, Balanced GL Net).
   - Ensure the arithmetic on the diagram nodes sums exactly (mathematical fidelity).

4. **Live Interactive Determinism Pill**:
   - The top hero badge must be an interactive status tag emphasizing browser-local execution:
     - Soft pulsing beacon dot (`#10B981` / emerald ping + static dot).
     - Monospaced font treatment (`font-mono text-xs`).
     - Explicit label: `BROWSER-LOCAL DETERMINISTIC` or `CLIENT-SIDE ENGINE`.
   - **Use the shared `<DeterminismPill>`** (`src/components/editorial/signature.tsx`), not a bespoke
     pill: the secondary half must use `EDITORIAL_MUTED_TEXT` (`#5B6B80`), never `#64748B` — see the
     2026-10-04 contrast entry in the resolved edge-cases below.

5. **Apple-Style Segmented Tab Switcher**:
   - Input mode switchers (e.g. JSON paste vs API key vs File upload) must use an Apple-style segmented control container (`bg-[#F1F5F9] p-1 rounded-xl shadow-inner border border-black/[0.04]`).
   - Active tabs use an elevated white surface (`bg-card text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.08)] font-semibold rounded-lg px-4 py-2`).
   - Never use standard flat underlined text links.
   - **Use the shared `<AppleSegmentedTabs>`** (`src/components/editorial/apple-segmented-tabs.tsx`).
     Inactive labels use `EDITORIAL_MUTED_TEXT` (`#5B6B80`) — slate-500 measures 4.34:1 on `#F1F5F9`
     and fails WCAG AA.

6. **IDE / Terminal Data Treatment**:
   - Raw code, JSON, XML, or structured text inputs must receive an authentic IDE/Terminal treatment:
     - Window chrome header bar with macOS control dots (`#EF4444`, `#F59E0B`, `#10B981`) and file title.
     - Top-right zero-egress badge: `CLIENT-SIDE ONLY • ZERO EGRESS` with `ShieldCheck` icon.
     - The chrome bar carries a real gap between the truncating file title and the badge group
       (`gap-3` on the header row, `min-w-0` + `truncate` on the title, `shrink-0` on the badge wrap).
       `justify-between` with no gap lets a long title's ellipsis land flush on the badge whenever two
       insets share one row at 1280px — the text is clipped, never overlapping, but at screenshot
       resolution it reads as a collision and the vision gate flags it (measured 0px on `/spendproof`,
       2026-10-17). Reserve the gap before shortening the file name.
     - Left-hand line number gutter (`01`, `02`, `03`...) in `text-muted/40 font-mono select-none`.
     - Soft cool-tint background (`bg-[#F8FAFC]` or `bg-background/80`).
   - **Use the shared `<IdeInset>` (read-only code) / `<IdeTextarea>` (editable raw input)** —
     `src/components/editorial/`. For an *editable* field this is chrome around the existing
     `<textarea>` (keeping its label, placeholder and behaviour), not a replacement for it.
   - **The gutter is `#5B6B80`, not `text-muted/40`**: muted at 40% composites to ≈#B1B8C1, a 1.91:1
     ratio, and axe fails it (this rule shipped a failing value — see the 2026-10-04 entry below).
   - **A scrollable code region needs its own focus stop** (`tabIndex={0}` + `role="region"` +
     `aria-label`), or axe fails `scrollable-region-focusable`: the snippet scrolls independently of
     the page, so a keyboard user must be able to reach it.

7. **Tactile CTAs**:
   - Primary action buttons must provide tactile feedback:
     - Active hover transform: `hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150`.
     - Multi-layer shadow with top inner highlight: `shadow-[0_2px_8px_rgba(79,70,229,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] hover:shadow-[0_4px_12px_rgba(79,70,229,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]`.

8. **Layered Ghost Border Elevation**:
   - Eliminate heavy, opaque 1px borders (`border-border`) around white cards.
   - Main surfaces and cards use pure white background (`bg-card`) with double hairline layered ghost shadows:
     `shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.04)] border-0 rounded-2xl`
   - Secondary summary metric cards use subtle backdrops (`bg-background/80 backdrop-blur-xs border border-border/80 shadow-2xs`).

9. **Design Token Discipline**:
   - Never use raw Tailwind color utilities in class names (e.g. `bg-slate-50`, `text-indigo-600`), which fail `scripts/check-design-tokens.mjs`.
   - Use semantic design tokens (`primary`, `accent`, `muted`, `subtle`, `border`, `card`, `background`, `foreground`, `success`, `destructive`, `warning`) or arbitrary hex brackets (`bg-[#F8FAFC]`, `text-[#047857]`).

10. **Product Accent Identity (directory card + product header)**:
   - Every product owns one hue in `PRODUCT_ACCENTS` (`src/components/editorial/signature.tsx`), keyed by
     **slug, not domain** — three of the six products are Finance, and a domain-keyed accent leaves them
     visually identical in a grid (the 2026-10-18 review found six white cards, one indigo).
   - `accent` is a **fill** only: the 3px card rule, the glyph tint, a chart node. `ink` is the only
     value a **label** may use, and it is the only value a filled tile may put white text on: painted
     white-on-`accent`, the initials tile measured 3.04:1 (#EA580C) and 3.42:1 (#059669) at 16px bold,
     and axe failed FacturGate and ParcelProof. Both hues clear 5.2:1+ as ink on white and on #F8FAFC.
   - The card rule is `linear-gradient(90deg, accent 0%, accent 72%, transparent)` — a fill that fades
     from its midpoint reads as a washed-out smudge on a 390px card.

11. **Hero Actions (the page's single ask)**:
   - `EditorialHero` renders an `actions` slot; the page supplies `<HeroActions>` (verb-first primary,
     one quiet secondary). A hero that states a claim and offers no action is a brochure: measured on the
     live deploy, SpendProof — a 1000-word page — had exactly one above-fold action and it was the billing
     link. The primary anchors to the calculator (`#audit` / `#check`), never to `/billing`.

## 4. Component rules
- Every reusable primitive lives in `src/components/ui/`.
- Use `clsx` + `tailwind-merge` via a `cn()` helper for conditional classes — never template-literal class soup.
- Buttons/inputs/cards/forms are variants of a single primitive, not ad-hoc divs.

## 5. Accessibility & contrast
- WCAG 2.1 AA contrast (≥4.5:1 body, ≥3:1 large text/UI).
- All interactive elements are keyboard-focusable with a visible focus ring.
- Labels are explicit; no placeholder-only inputs.
- `aria-*` on any icon-only control.

## 6. Responsive
- Mobile-first; use Tailwind `sm/md/lg` breakpoints.
- No fixed widths that break below a 360px viewport.

## 7. Dark mode
- Use CSS variables (`--foreground`, `--accent`, etc.) where possible; honor `prefers-color-scheme`.

## 8. Failure handling
- Toby flags contrast violations and non-reusable components in `self_improvement_eval.md`.
- **A product page with an IDE textarea must prerender it server-side.** `useSearchParams` inside a
  Suspense-wrapped client calculator renders the fallback (no `<textarea>`) during prerender, so the
  `text-geometry` IDE guard fails with "no textarea found" — the guard runs before any product
  setup. Read share links (`?inputs=…`) from `window.location.search` in a mount effect instead
  (deferred one tick — the hook lint rejects synchronous `setState` in an effect body), so SSR
  carries the worked sample. (LaneBid, 2026-12-14.)
- **The IdeTextarea gutter paints `rows + 4` window numbers inside a `rows`-tall box.** If the
  declared content exceeds `rows`, the window overflows (visually clipped, but its text runs still
  collide with whatever sits below the editor — the collision guard reads unclipped
  `getClientRects`). Size the field from the content: `rows={Math.max(rows, value.split("\n").length)}`.
- **A selected category count badge on the directory must clear 4.5:1.** White-on-`bg-white/20`
  over the primary reads 4.19:1 and fails axe; use `bg-black/25` (LaneBid build, 2026-12-14).

## 9. Automated enforcement (the quality gate)
Standards are enforced by `scripts/verify-build.sh`, which must pass before any push:
- `tsc --noEmit` — strict type checking.
- `eslint` — lint.
- `check:tokens` — design-token lint: raw Tailwind palette colors (e.g. `bg-blue-500`) are rejected; use tokens (`primary`, `accent`, `muted`, `border`, `card`, `destructive`, `success`, `warning`, `foreground`, `background`).
- `test` (vitest) — deterministic calc engines must ship known-answer test vectors in `src/lib/calc/*.test.ts`.
- `build` — production build.
- **`test:e2e` (Playwright)** — visual regression (`toHaveScreenshot`) + WCAG 2.1 AA accessibility (`@axe-core/playwright`).
- **`visual-qa` (vision model style review)** — sends rendered screenshots to a vision model for a style-guide review. The key/model/prompt live in Supabase `factory_config` (`supabase/schema.sql`), so they can be tuned without a redeploy. **The endpoint routes by model id (2026-11-20):** a `deepseek-*` id goes to `api.deepseek.com` with `deepseek_api_key`; any other id (today `z-ai/glm-5.3-flash`) goes to OpenRouter with `openrouter_api_key`. Never pair a model id with the wrong provider's endpoint — DeepSeek rejects a GLM id with a 400 and the gate dies. Transient upstream 5xx/429 are retried with backoff; a 4xx fails fast. **Token budget (2026-12-06): the reviewer is a thinking model — reasoning tokens count against `max_tokens`, and GLM's reasoning on a dense tile is unbounded.** On 11-25 tile `ffrproof-qa-1` burned the whole 4096 budget on reasoning and emitted no verdict (read as FAIL); the same tile did it again at 8192 on 12-06 (`reasoning_tokens` 8193, zero visible output, all 3 retries). `scripts/visual-qa.mjs` now sets the ceiling at 32768 — cost is per token actually generated, so an unused ceiling is free. **Never shrink this budget to save money, and if a tile ever hits `finishReason=length` at 32768, the fix is to shrink the tile or prompt, not raise the budget again.** **Every product surface is reviewed, not just the flagship, and each is reviewed as FULL-RESOLUTION TILES** (owner call, 2026-10-05): `scripts/visual-qa.mjs` holds `REVIEWED_PRODUCTS` and reviews every `test-results/<product>-qa-<n>.png` tile, and `tests/e2e/qa-screenshot.spec.ts` captures each product in its richest state as ≤6 viewport-height bands cut from the full-page render (assert-then-capture, so the capture itself fails loudly if the UI never reaches that state). A product passes only if every one of its tiles passes; when a product ships, add its capture *and* its name to that list in the same commit — a product with no tiles fails the step loudly rather than going silently unaudited. Tiles replaced one ~4×-downscaled full-page image per product, which the reviewer could not read (it hallucinated "text overlapping" on pages that measure clean, and truncated verdicts read as failures).

> **Route deletion leaves a stale route validator.** Deleting or renaming a route file (e.g. `src/app/api/*/route.ts`) does not regenerate the gitignored `.next/types/` files, so the next `tsc --noEmit` fails with `TS2307: Cannot find module '…/route.js'` from `.next/types/validator.ts`. This is a *stale build artifact*, not a code regression: `rm -rf .next/types` (or `.next`) and re-run — `next build` regenerates the validator from the live route tree. Rule: after deleting/renaming any route, clear `.next/types` before running `scripts/verify-build.sh`.

### Resolved edge-cases
- **2026-09-01 — `visual-qa` transient network timeout (endpoint).** The `visual-qa` gate makes a single `fetch` to `generativelanguage.googleapis.com` with a 10s timeout and no retry/backoff. A transient round-robin IP (`172.217.115.4:443`) was unreachable, surfacing `UND_ERR_CONNECT_TIMEOUT` and failing the entire gate even though every deterministic check (tsc / lint / tokens / test / build / e2e) had already passed. Re-run passed with model `gemini-3.1-pro-preview`. Lesson: distinguish a *network* failure (`fetch failed` / `UND_ERR_CONNECT_TIMEOUT`) from a *verdict* FAIL — retry with backoff before treating a timeout as a real style-guide failure.
- **2026-09-02 — `prefer-const` on mixed destructuring (build).** `eslint` fails the verify gate when a destructuring declares every binding with `let` while only some are reassigned. The new Stripe portal route (`src/app/api/portal/route.ts`) errored on `let { customerId, sessionId } = body` with `'sessionId' is never reassigned. Use 'const' instead` (line 72), because `customerId` is reassigned later but `sessionId` is only read. Fix: split the destructure so reassigned bindings use `let` and read-only bindings use `const` — `let { customerId } = body;` then `const { sessionId } = body;`. Applies to any destructured assignment (request bodies, props, config), not just this route.

- **2026-09-04 — `visual-qa` verdict FAIL: tab text cut off (layout).** The QuarterLine navigation tab bar used `overflow-x-auto` inside the 5-col results column; its four tabs (`Quarterly Estimates`, `SE & QBI Breakdown`, `23% Trap Checker`, `Scorecard (xx/100)`) exceed the column width at the desktop screenshot viewport, so the last tab clips at the right edge with no scroll affordance — Gemini flagged "tab text is cut off". Fix: replace `overflow-x-auto` with `flex-wrap` on the tab row (keep `whitespace-nowrap` on each button) so tabs wrap onto a second line instead of clipping. Lesson: for tab bars inside a fractional grid column, prefer wrapping over horizontal scroll — `overflow-x-auto` hides overflow with no visible affordance and reads as "cut off" to a vision reviewer.

- **2026-09-07 — E2E fails when an auth gate is added to a page (test).** Commit `a608eef` added a passcode gate to `/pressflow` (editorial factory) but did not update `tests/e2e/pressflow.spec.ts`, so the Playwright suite hit the locked "Editorial Factory" screen and failed on `heading "PressFlow"` / `button "Load Sample"`. Lesson: when any page adds an auth/SSO/passcode gate, update that page's E2E spec in the same commit to authenticate first — set the session cookie (`pressflow_auth` = `EDITORIAL_SECRET`) in `test.beforeEach` via `context.addCookies(...)` (or bypass the gate in the test env). Also keep assertions in sync with the rendered copy: commit `717eb78` had already relabeled the variant buttons ("⚡ Contrarian Hook", "📖 Story & Lessons") and replaced "Supabase + LinkedIn Engine", so the spec's stale strings also failed.

- **2026-09-07 — `visual-qa` false-positive FAIL: "zero padding" (endpoint).** Gemini (temperature 0) deterministically returned `FAIL: Urgent badge has zero horizontal padding` (then `wrapped tab rows have zero vertical gap`, then `installment amounts have zero right padding`) on an unchanged screenshot where the badge actually has ~6px of padding on each side and no content touches any border — confirmed by independent vision review. The `zero padding` sub-criterion in the GATE_PROMPT was the trigger; the vision model mis-judges fine padding on small pills at screenshot resolution. Fix: removed the padding sub-criterion from the gate (input/badge/card padding is already enforced by design tokens and asserted deterministically in `tests/e2e/qa-screenshot.spec.ts`) and kept overlap/collision as the spacing check. Also added retry-with-backoff (3 attempts) on a FAIL verdict in `scripts/visual-qa.mjs` — a genuine defect is re-flagged, a hallucinated one usually is not. Lesson: don't chase cosmetic CSS to appease a vision-model padding complaint; verify against the rendered screenshot first, and treat a single-shot vision FAIL as noisy.

- **2026-09-09 — E2E suite runs against a stale sibling-repo server on port 3000 (environment).** `scripts/verify-build.sh` failed 8/10 Playwright tests: `/` returned the title "PressFlow — Editorial Factory Studio & Verticals Engine" (not "Factory Showcase"), `/quarterline` returned an empty title, `/pressflow` returned `{"error":"Not found"}`, and the visual snapshot mismatched (1280×824 then 1280×4780 vs expected 1280×720). Root cause: `playwright.config.ts` sets `reuseExistingServer: !process.env.CI`, and a leftover `node site/server.mjs` from the sibling `/root/editorial-factory` project (started hours earlier in an IDE terminal) was squatting on port 3000 — Playwright silently reused *that* server instead of starting the freshly built `software-factory-core` app. Fix: before running verify-build, check `ss -tlnp | grep ':3000'`; if a process is listening, identify it with `ls -l /proc/<pid>/cwd` and kill any server that isn't this repo's own `next start` (especially `node site/server.mjs` from `/root/editorial-factory`). Re-run passed 10/10. Lesson: `reuseExistingServer` trusts *any* process bound to the baseURL port — never treat wrong-title / `{"error":"Not found"}` / snapshot-mismatch E2E failures as code regressions until you've ruled out a port squatter; confirm the listener's cwd belongs to this repo first. **Resolved (2026-09-09):** the e2e server was moved to a dedicated port so it no longer collides with the editorial-factory site — `playwright.config.ts` now uses `baseURL`/`url` = `http://127.0.0.1:3100` and `command` = `npm run start -- -p 3100`. The cross-factory collision is *prevented*, not just detected.

- **2026-09-12 — the gate ran against a workspace another session was still editing (environment).** The
  shared working tree of `software-factory-core` was left dirty (7 modified files, 2,267 insertions, plus
  an untracked `src/app/api/distribution/` route and `supabase/migrations/0003_distribution_tasks.sql`)
  by a concurrent Antigravity IDE session (`workspace_id file_root_software_factory_core`, server started
  02:11, file writes 02:20–02:23). `npm run lint` returned **exit 1** on that partial work
  (`react-hooks/set-state-in-effect`, `src/app/pressflow/page.tsx:316`), so `scripts/verify-build.sh`
  (`set -e`) aborts at step 2 and the Build Watchdog reports a red gate that has nothing to do with
  `main`. The same rewrite also removed copy that `tests/e2e/pressflow.spec.ts` asserts, and its data
  layer depends on a table (`public.distribution_tasks`) that does not exist in the deployed database.
  Rule: before running or interpreting `scripts/verify-build.sh`, **check `git status --short` first**.
  If the tree is dirty and the changes are not yours, a red gate is not a regression signal — record
  which paths are dirty and hand the decision back to the owner. Never `git stash`, revert, or
  `git add -A` another session's in-flight work, and never commit with a broad pathspec in a dirty tree
  (stage explicit paths only). Same discipline applies to concurrent `next dev`/`next build` runs in the
  shared directory: two writers on one node_modules/.next will produce flaky, unexplainable failures.
  **Follow-up (09-12 10:00 Build Watchdog run):** the same dirty tree was still failing `npm run lint`
  7.5 h later (IDE writes 02:20–02:23, server idle since) — "record and hand back" alone leaves the gate
  red indefinitely. Two additions to the rule. (1) To *conclusively* prove a dirty-tree failure is not a
  regression **without touching the live tree** (stashing is forbidden), verify `HEAD` in a detached
  worktree: `git worktree add --detach /tmp/sfc-head HEAD && ln -s "$PWD/node_modules" /tmp/sfc-head/node_modules`
  then `npm run lint` there (exit 0 ⇒ the commit is green and the failure is environment-only). Remove it
  with `git worktree remove --force`. (2) A dirty-tree blocker that *repeats across consecutive runs with
  the same paths* is an escalation to the owner (commit / revert / finish), not a fresh regression entry —
  do not re-log it as a new `build` error; flag it as a blocked `environment` state awaiting owner action.

- **2026-09-13 — `visual-qa` false-positive FAIL: "text overlapping in summary cards" (endpoint).** Gemini (`gemini-3.1-pro-preview`, temperature 0) returned `FAIL: text overlapping in summary cards (Gross/exp and Saves/taxes)` on all 3 retry attempts for an unchanged QuarterLine screenshot where every deterministic check (tsc / lint / tokens / 28 vitest / build / 9 e2e) had passed and the latest commit (`72f5951`) is docs-only. Playwright bounding-rect measurement of the rendered page shows **no** element overlaps or overflows its card: the two captions wrap cleanly to two lines inside the 152px-wide KPI cards (`xl:grid-cols-3` applied inside the `lg:col-span-5` summary column → 152px per card). `Gross $130,000 − $15,000 exp.` renders as line 1 `Gross $130,000` / line 2 `− $15,000 exp.` (right edge 873px vs card edge 912px); `Saves ~$3,994 in taxes` wraps the same way. Lesson: before chasing a "text overlapping / colliding" verdict, verify against the rendered DOM — measure `getBoundingClientRect()` of the flagged text runs and confirm no rect exceeds its card bounds and no two rects intersect. A vision model reads tight *wrapping* as *overlap*; the two are different, and only a true intersection/overflow warrants a CSS change. Secondary (genuine but non-blocking): the `xl:grid-cols-3` KPI layout is cramped — card-3's `$26,937` ends ~6px from its border, so longer formatted values (e.g. `$1,234,567`) *would* overflow the card. If a future flag names the large number rather than the caption, treat it as a real overflow (widen to `xl:grid-cols-1`, or clamp the title size) instead of re-running.

- **2026-09-18 — ParcelProof: `visual-qa` FAIL "a single sentence split across three columns", plus two tables that clipped their last column (build).** Three defects, three rules:
  1. **A flex container turns every inline child into its own column.** `<p className="flex …">` with an icon followed by *raw text + `<code>x</code>` + raw text* renders as three side-by-side flex items, so one sentence reads as three columns. Gemini flagged it and it was real. Rule: inside a `flex` row, wrap all running text in **one** child (`<span>…</span>`, inline `<code>`/`<strong>` stay inside it). An icon plus a bare text node is fine only because the text node is a single anonymous flex item — the moment you add an element mid-sentence, wrap.
  2. **A `w-full` table still overflows its card when its min-content width exceeds the container** — the browser then clips the last column instead of shrinking, and a clipped *number* in an audit reads as a hidden number. Measure it, don't eyeball it: `table.getBoundingClientRect().width` vs the wrapper's, and assert it (`tests/e2e/parcelproof-layout.spec.ts` is the standing guard). Fixes that actually work: `break-all` on long unbreakable tokens (tracking numbers, field paths), an explicit column width (`w-48`) on the mono column, and dropping a column that only repeats another.
  3. **For per-record detail (an audit ledger, a reconciliation list), prefer a labelled block per record over a wide table.** Nine columns cannot fit a 798px card; the same data as an 8-field `<dl>` grid per line wraps at any width, survives mobile, and can never hide a column. Reach for a table only when the column count is small and the values short.

- **2026-09-22 — CaseProof: adding a product fails the directory snapshot, and a repeated formatted
  number breaks a locator (test/build).** Three rules from one build:
  1. **Adding a product changes the directory page, so `landing.spec.ts`'s visual snapshot must be
     regenerated in the same commit** (`npx playwright test tests/e2e/landing.spec.ts
     --update-snapshots`) — and *reviewed*, not just accepted: open the new PNG and confirm the new
     card renders with its status badge and tool names. A snapshot updated without looking is a
     product nobody proof-read.
  2. **A formatted number that legitimately appears more than once breaks a strict-mode locator.** The
     audited payback ("41 months · 3.4 yr") renders in the verdict tile, in a driver row and in the
     comparison table, so `getByText(...)` throws a strict-mode violation. Scope the assertion
     (`.first()`, or a more specific role/region) instead of loosening the text.
  3. **Assert the string the report prints, not a rounded form of it.** `/peakFactor = 1\.4\b/` never
     matched because the engine publishes the solved crossing as `1.401`, and `\b` cannot match between
     two word characters.

- **2026-09-22 — CaseProof: no clock in the deterministic core (build).** The decision-pack CSV carried
  a `generated <ISO timestamp>` header, so two runs of the same case produced different bytes and the
  determinism test failed. An engine that must be reproducible *is* reproducible only if it reads no
  clock: the pack now carries the case's own provenance (label, tax year, cited rule source), and a
  date belongs in the filename or on the page, never inside the audited artifact.

- **2026-10-04 — `visual-qa` false-positive FAIL, 3rd occurrence of the wrap-as-overlap class, and the
  5-minute falsification recipe (endpoint).** `gemini-3.1-pro-preview` returned `FAIL: text overlapping
  in Pricing section description ("monthly" and "to" collide)` on ParcelProof — a surface the commit did
  not touch — on both attempts. Root cause of the class: the gate sends a FULL-PAGE screenshot, and the
  vision pipeline downscales it (1280×4732 → ~320 px wide), so the word spaces in 12 px type collapse and
  evenly spaced words read as colliding. **Falsify before touching CSS** — four checks, all cheap:
  (1) reproduce the captured state (the spec's own clicks), then walk
  `document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)` and compute each text node's
  `Range.getClientRects()`; report pairs intersecting by >2 px and elements with `scrollWidth >
  clientWidth`; a scrollable container (`max-h-96 overflow-y-auto`, `overflow-x-auto` table wrapper)
  reports *false* intersections because laid-out text extends past the clip — exclude it;
  (2) compare the flagged page's rendered visible text against the live (baseline) deploy — identical
  text means the flag cannot be this change's; (3) crop the flagged region of the saved PNG at native
  resolution and read it yourself; (4) compare against the pre-change tree if any doubt remains. All four
  said false positive here (0 collisions, 0 overflow, the paragraph is one 798×16 px line, visible text
  identical to the deployed `dd4b536`). Because the screenshot is byte-identical run to run, the
  3-attempt retry **cannot** clear a deterministic verdict — expect the gate to stay red on that image
  until the reviewer's input resolution changes. The structural fix (open, owner's call, since it changes
  a gate): review viewport-height tiles per screenshot instead of one downscaled full-page image. Never
  restyle a page to satisfy this verdict.

- **2026-10-04 — the Editorial Signature is now SHARED CODE, and three of its prescribed values were
  wrong (WCAG + layout).** `src/components/editorial/` holds the signature as primitives
  (`signature.tsx`: HorizonStripe / AmbientGrid / DeterminismPill / EditorialHero / GhostCard /
  TACTILE_CTA / ProductHeader; `apple-segmented-tabs.tsx`; `ide-inset.tsx` + `ide-textarea.tsx`;
  `prism-schematic.tsx`; `agent-surface-guide.tsx`), and ParcelProof, CaseProof and FacturGate now
  render from it. Measuring the three newer products against the archetype before the change showed
  0/9 of the signature markers on ParcelProof and CaseProof (and FacturGate on 3 of them via its own
  inline copies) — rule 9 was an instruction, not a fact about the tree. Three defects the axe/visual
  gates caught, all in markup copied verbatim from the archetype, which has **no axe test of its own**:
  1. **The prescribed secondary text failed WCAG AA on the surfaces it was prescribed for.** `#64748B`
     (slate-500) is 4.55:1 on the page (`#F8FAFC`) but **4.34:1 on `#F1F5F9`** (the segmented control)
     and 4.38:1 on the pill (`#F1F5F9/90`) — the ratio that matters, because that is where the pill and
     the tab labels sit. LedgerLink passes only because it is never axe-tested. One constant now:
     `EDITORIAL_MUTED_TEXT = "text-[#5B6B80]"` (≥5.0:1 on all three), used by the pill, the tabs and
     the gutter. The gutter rule above had the same class of bug: `text-muted/40` composites to ≈1.91:1.
     **Rule: pick a contrast target for the surface the text actually sits on, not for the page.**
  2. **`scrollable-region-focusable`**: a code snippet scrolls inside its own region, so the region
     needs `tabIndex={0}` + `role="region"` + `aria-label` or keyboard users cannot reach the content.
  3. **The parameter-card grid overflowed its own card** — a grid item's default `min-width` is
     min-content, so one long unbreakable monospace token (a CSV header list) pushed the grid wider
     than its container and spilled the description across the neighbouring column. Fix: `min-w-0` +
     `[overflow-wrap:anywhere]` on the item, `break-all` on the `<code>`. **This one was a TRUE
     positive reported by visual-qa** ("text overlapping in rate_card description") — falsified by
     measuring the DOM first (18 overflowing blocks; the guide Card 1014px inside an 896px box), which
     is the discipline the 09-04/09-13/09-14 entries above established for the opposite verdict.
  4. The hero schematic's node label and its right-aligned value collided on one baseline; they now
     stack in a single left-aligned column. Same "overlapping text" class, caught by reading the
     rendered capture rather than by the gate.
  Also: when a product's page copy changes, update its render spec in the same commit (the three
  products' specs asserted a name-as-heading that the Editorial hero replaces — the repo's own
  "keep assertions in sync with the rendered copy" rule, 2026-09-07).

- **2026-10-09 — `visual-qa` flagged three separate "text overlaps" classes on two products in one
  build, and ALL THREE were false positives settled by measurement.** SpendProof shipped the factory's
  first LLM/parse-backed product; the gate's first run flagged `spendproof-qa-4.png` ("placeholder text
  overlaps line numbers in text area"), the second flagged `spendproof-qa-3.png` ("'+$0.30' overlaps
  with 'unmatched' badge in the per-bucket trail row") **and** two CaseProof tiles it had passed the run
  before ("dashed line overlaps text 'basis' in schematic diagram", "text overlapping in IDE header").
  Measured on the rendered DOM at 1280×900 in each page's richest state: **315 measurable text runs on
  SpendProof, 665 on CaseProof, 353 on ParcelProof, 356 on FacturGate — 0 intersecting pairs, 0
  overflowing boxes.** The models' claims are structural impossibilities: a flex row with `gap-3` either
  fits or wraps (flex items cannot overlap), and the placeholder sits ~14px right of the gutter's
  divider. **Rule: this class is now measured in code, not by a model** —
  `tests/e2e/text-geometry.spec.ts` intersects every unclipped text run's client rects on all four
  product pages AND asserts the IDE field's text origin sits right of the gutter's content edge (the
  two classes above), with a vacuity guard so a page that stopped being measurable fails loudly. Two
  measurement traps it encodes: a `truncate` title or an `overflow-*` wrapper reports its UNCLIPPED
  layout, which invents intersections that are never painted (skip them), and `html`/`body` always
  report `scrollWidth > clientWidth`, which would skip the whole page. **A red vision verdict on this
  class is a re-run, not a restyle** — and the tiles are re-cut per run (band stride follows page
  height), so two runs of the "same" screenshot are not the same crop and the verdicts legitimately
  differ.

- **2026-10-11 — a section bolted onto an existing page re-invented the segmented control, and `/billing`'s
  axe test caught the contrast (WCAG).** The customer-service section was written with its own tab switcher
  (`bg-muted/40` container, inactive tab as `text-muted`); axe measured the inactive label at **3.78:1**
  (`#475569` on the composite `#b1b8c1`) against the 4.5:1 AA floor, and the /billing a11y test — the only
  place that page is tested — went red. The prescription already existed in §3.5: use the shared
  `AppleSegmentedTabs` (`EDITORIAL_MUTED_TEXT = text-[#5B6B80]`, ≥5.0:1 on the control's `#F1F5F9`). **Rule:
  the shared primitives are not only for product pages — any new section that lands on a page with an axe
  test must render its switcher, pill, gutter and hero from `src/components/editorial/`, or it will be the
  first thing the contrast rule finds.** Corollary to the 2026-10-04 entry: `bg-muted/40` composites to a
  colour *no* token was contrast-checked against, so "muted text on a tinted muted container" is a
  guaranteed failure — pick the pair, not just the foreground.

- **2026-10-05 — `visual-qa` truncated its own verdict, and a shrunken page hid a real defect (gate).**
  Two findings in one day, both from the same root: the reviewer's INPUT and its BUDGET.
  1. **The verdict was being cut off mid-sentence and read as a failure.** Thinking tokens count against
     `maxOutputTokens`: the model spent 1965 of a 2048 budget thinking about one dense full-page
     screenshot, so the answer sometimes arrived as a prose tail with no `PASS`/`FAIL` line — which the
     runner scored as a FAIL on a page that measures clean. Fixed by budgeting 4096 (2× the measured
     peak), retrying an *unrecognized* verdict as well as a FAIL (fail-closed unchanged), and logging
     `finishReason` + usage whenever a verdict is malformed. Recognise the signature: a verdict that
     starts mid-sentence, and `thoughtsTokenCount` ≈ the budget. **Budget is per-provider, not
     permanent:** the same truncation class returned on 2026-11-25 with `z-ai/glm-5.3-flash`
     (`ffrproof-qa-1`, `finishReason=length` at exactly 4096 completion tokens, all 3 attempts,
     no verdict line → scored FAIL with every deterministic step green). When the vision model
     changes, re-measure the peak and re-set the budget — `scripts/visual-qa.mjs` now budgets 8192.
  2. **The input was one ~4×-downscaled full-page image per product** (1280×6495 for ParcelProof), which
     the reviewer cannot read — the source of repeated "text overlapping" hallucination. It now reviews
     **full-resolution viewport-height tiles** (≤6 per product, cut from the full-page render so no band
     contains a scrolled sticky element twice). Owner call: *"approve tiles"*.
  Consequence, measured the same day: with legible tiles the gate immediately found a REAL defect the
  shrunken review had missed — CaseProof's payload caption ("vendor lines, buyer basis", 26 chars) overran
  its 146px card and the dashed beam leaving that card ran through the text. Fixed by wrapping
  caller-supplied captions to the card's usable width (`src/components/editorial/prism-caption.ts`, unit
  tested against both shipped captions) and **guarded deterministically**: `tests/e2e/schematic-collision.spec.ts`
  samples every connector path (`getPointAtLength` → `getScreenCTM`) against every label box and fails on any
  crossing — the guard was proven RED before the fix (28 of 241 samples inside the label) and GREEN after.
  With the geometry measured in code, the vision prompt no longer opines on "line near label" (a class it
  flagged as overlap twice); proximity is not overlap, and only the sampler decides.

- **2026-10-14 — the `visual-qa` step produced no verdict at all: the vision provider was degraded, and
  the step's silent-skip path let the build script print "Verification passed." without it (provider).**
  Three standalone runs, three infrastructure failures, zero verdicts: attempt 1 died after **300 s** with
  `UND_ERR_HEADERS_TIMEOUT` ("HTTP/2: headers timeout after 300000" — undici's default header budget; the
  script sets no per-request timeout), attempt 2 died in 86 s with **HTTP 502** from
  `generativelanguage.googleapis.com`, attempt 3 returned one tile (`facturgate-qa-4` FAIL on attempt 1,
  retry engaged) and then hung into the same 300 s headers timeout, at 7 m 58 s. Provider evidence,
  measured directly: `GET /v1beta/models` **200 in 0.18 s** (the key in `factory_config.gemini_api_key` is
  valid), a *minimal* `generateContent` ("reply with OK") **200 in 129.9 s**, and
  `thinkingConfig.thinkingBudget: 0` is rejected with *"This model only works in thinking mode"* — every
  gate call pays full thinking latency, so a 24-tile review at `TILE_CONCURRENCY=4` no longer fits the
  client's 5-minute header budget. **Rules.** (a) The telemetry-safe run recipe (dead Supabase address)
  makes this step print `SKIPPED — no Gemini key configured` and **exit 0**, so the build script's own
  "Verification passed." is not a visual verdict: a standalone `npm run visual-qa` against the real config
  is the only real read, and an aborted run must be reported as **inconclusive (provider)** — never as
  PASS, never as a defect. (b) Falsify by measurement before restyling: probe the provider directly
  (`models` list for key validity, then a *timed* minimal `generateContent` for latency), quote the
  measured number, and fall back to the deterministic guards the tiles are only a second opinion on
  (`tests/e2e` — axe, `schematic-collision`, `text-geometry`). (c) A lone FAIL verdict emitted by a
  provider that is 502-ing and timing out is not evidence: that same request's retry could not finish, and
  the flagged band (tile 4 of FacturGate: video frame, caption below it, agent-surface card, tab bar)
  reviewed by eye is clean. **Open fix (owner call):** give the gate a per-request timeout plus a bounded
  retry on 5xx / headers-timeout, and consider a faster tier for tile review, so a degraded provider ends
  as "inconclusive" instead of hanging the build path for eight minutes.

- **2026-10-17 — `visual-qa` FAIL on `spendproof-qa-1`: "text overlapping in IDE headers (file names
  run under zero egress badges)" — a REAL but purely cosmetic 0px gap, not an overlap.** The build gate
  (`scripts/verify-build.sh` on `65f3e25`) was green on every deterministic step — tsc, lint 3 warnings /
  0 errors, tokens, 26 verticals, recon cadence, 320 vitest tests, 49/49 pages, 88 Playwright tests — and
  went red only on this tile, twice, on the one screenshot where SpendProof shows its two records side by
  side. Measured on the rendered DOM at 1280×900: both chrome titles (`provider-invoice.csv`,
  `tagged-usage.csv`) are truncated (`scrollWidth` 140/112 vs `clientWidth` 95) and their clipped edge
  sits at **x=409 / x=817 — exactly the badge's left edge, gap 0.0px** on a 390px-wide card. The shared
  `<IdeInset>` header is `justify-between` with **no column gap**, so the ellipsis is painted flush
  against the badge pill; nothing overlaps glyph-for-glyph (`tests/e2e/text-geometry.spec.ts` passes all
  four products), which is why this class keeps coming back as a vision "overlap" that measurement calls
  clean. **Rule:** the header reserves `gap-3` between the truncating title and the `shrink-0` badge
  group (§3.6) — a truncated title must never be the thing that provides the separation. One-line change
  in `src/components/editorial/ide-inset.tsx` (and the same header copy in
  `src/components/ledgerlink-calculator.tsx:844`); it touches the shared primitive, so it needs the
  owner's go/no-go before the next push and a re-cut of any snapshot baseline afterward.

- **2026-10-19 — `visual-qa` FAIL on `parcelproof-qa-2`, three consecutive attempts (the fail-closed
  maximum): "text overlapping badge in Recovery summary, text overlapping button in Findings section" —
  a FALSE POSITIVE on a docs-and-skills-only commit.** Measured on the rendered page at 1280×900 in the
  audited state: the `3 flags` pill (x 976–1039, y 757.7–779.7) sits **14.0 px** right of the Recovery
  intro sentence's first line (ends x=962) and **4.0 px** below its second line; the `Download dispute
  CSV` button (x 854–1039) sits **44.0 px** right of the Findings intro line (ends x=810). A pairwise
  scan of **403** text runs against **32** buttons and **29** pills found **zero** intersecting rects,
  and `tests/e2e/text-geometry.spec.ts` was green on `/parcelproof` in the same run (96/96 e2e). What the
  reviewer sees is a right-aligned pill whose **box** spans the wrapped second line of the sentence beside
  it while the glyphs on that line end 569 px to its left — the wrap-as-overlap class for the sixth time.
  **Rule:** a wrapped intro sentence beside a right-aligned pill or action button is not an overlap;
  measure the clearance with `Range.getClientRects()` before touching CSS, and never restyle a page to
  satisfy a model verdict. The gate prompt now names this geometry (`scripts/visual-qa.mjs`
  `GATE_PROMPT`). Note the override path: `factory_config.visual_qa_prompt` in Supabase **replaces** the
  local prompt when present — check it before assuming a prompt edit took effect (it is absent today, so
  the local prompt is live).

- **2026-10-19 — RatchetProof: the vision gate named a NEW wording for the connector-near-label class, and the
  measurement again said noise.** `visual-qa` failed `ratchetproof-qa-1` with *"connector line strikes through
  'Carry-over' text in schematic diagram"* on a hero schematic rendered by the shared `PrismSchematic` (the same
  geometry four other products pass). Measured on the rendered SVG at 1280×900: 8 connector paths sampled at 1 px
  along their length put the nearest sample **9.3 px** from the nearest label's glyph box, with **0** samples
  inside any label; `tests/e2e/schematic-collision.spec.ts` (which samples `getPointAtLength` → `getScreenCTM`
  against every text rect) was green on `/ratchetproof` in the same run. The prompt's existing exclusions covered
  "dashed line overlaps text" and "connector lines overlap text in nodes" but not "strikes through". **Rules:**
  (a) a new phrasing of a class the guard decides is a prompt gap, not a page defect — quote the model's literal
  verdict string next to the guard that decides it, record the measurement, and land the prompt change as its own
  commit; (b) new product pages must be added to `REVIEWED_PRODUCTS`, the QA capture, `text-geometry` and
  `schematic-collision` in the same commit, or the gate is silent about them.
  **The same run then red a tile the diff cannot have touched** — `caseproof-qa-2`, "text on line 77 overflows the
  right edge of the code block", on an image that passed the previous run. Measured: the flagged element is the
  `Case (JSON)` textarea, `white-space: pre`, `overflow-x: auto`, clientWidth **754 px** vs scrollWidth **1545 px**,
  and **0** vertical clipping (scrollHeight == clientHeight == 1584). A long JSON line clipped at an editable IDE
  field's edge is the editor scrolling, not a layout defect; both phrasings are now excluded by name in the prompt
  with those numbers. Rule: when the same pixels pass and fail across runs, the verdict is variance — re-run after
  naming the class, never restyle the page.

- **2026-10-25 — the IDE gutter sized the row, so a long file stretched the page by 115,000 px (owner-reported).**
  The owner reported RatchetProof's launch video sitting "at the end of a very long list of numbers, several pages
  long". Measured on the live page: `document.documentElement.scrollHeight` **116,580 px**, the `#audit` block
  **113,165 px** of it, the launch-video section at **113,813 px** — about 196 screens. The culprit was the editor,
  not the report: `IdeTextarea` painted one `<div>` per line in the line-number gutter, in normal flow, and the
  `<textarea>` beside it (a stretch-aligned flex item) inherited that height — 5,765 lines ⇒ a 112,442 px field
  whose `scrollHeight == clientHeight`, i.e. it never scrolled at all. Note this is the same measurement recorded as
  "0 vertical clipping" and dismissed as variance in the 2026-10-19 entry above: a field that grows instead of
  scrolling reports no clipping, so **`scrollHeight == clientHeight` on a code field is a suspicion, not a pass.**
  Fix: the gutter is an out-of-flow scroller (`pointer-events-none absolute inset-y-0 left-0`, `aria-hidden`),
  clipped to the row; the textarea keeps its `rows` with `overflow-auto` and a `70vh` ceiling; a `5,765 lines`
  chip appears in the bar whenever `lineCount > rows` so a capped window cannot read as a truncated file.
  Measured after: document 4,338 px, `#audit` 923 px, editor 200 px scrolling 112,442 px of content, video at
  1,571 px.
  **Rule: any counter/gutter rendered next to a control must not participate in the control's height — either paint
  it out of flow or pin the row's height explicitly. A demo's page height must be bounded by the viewport, never by
  the fixture's line count.**

- **2026-10-30 — `visual-qa` FAIL on `ratchetproof-qa-5`: "text in the 'bills' parameter card overflows and
  is clipped at the right border" — the card was cut by the TILE, not by its own border.** All three attempts
  returned it (fail-closed maximum, temperature 0 on an unchanged page: `src/app/ratchetproof` last changed in
  `88c7292`, before the 10-28 and 10-29 runs that passed 30/30). The tile is a 1280×900 band and the band's
  bottom edge slices the JSON-schema `bills` parameter card roughly in half, so the reviewer described the
  image's own bottom cut as a right-border clip. Measured on the served page at 1280 px: all three parameter
  cards are **260 px** wide with `scrollWidth == clientWidth == 258`; `querySelectorAll('*')` inside each card
  returned **zero** rects outside the card's bounds; the page's `scrollWidth == clientWidth == 1265`; the long
  token list wraps by design (`month,period_start,period_end,printed_billed_demand_kw` breaks mid-token) and
  sits 13–17 px inside the border. `tests/e2e/text-geometry.spec.ts` was green on `/ratchetproof` in the same
  gate run (111/111 e2e).
  **Rules:** (a) a band capture that ends mid-card will keep producing "clipped" verdicts — read the flagged
  tile yourself and measure the flagged container (`scrollWidth` vs `clientWidth`, every child rect against the
  card's rect) before touching CSS; (b) never widen or restyle a card to satisfy a clipping verdict without a
  rect that crosses its border; (c) `GATE_PROMPT` now names this geometry (image-edge cut, tight wrap inside a
  bordered card) so the class cannot re-enter under a new wording.
  **The same day's second run proved the deeper pattern: the false positive ROTATES.** After the prompt named the card-edge
  class, `ratchetproof-qa-5` passed and two different tiles failed instead — `facturgate-qa-2` ("long URN text overlaps Copy
  button in section 4 header"; measured: the URN line's right edge **828 px**, the Copy button's left edge **840 px**, 12 px
  clear, no intersection) and `ratchetproof-qa-1` (the IDE-header class already excluded by name on 2026-10-17/19). Same pages,
  same pixels, green deterministic geometry specs in both runs. **Rule (d): when a re-run clears the named tile and reds a
  different one of an already-excluded class, the step is unreliable rather than the page being wrong — report it as a
  gate-reliability finding to the owner and do not keep adding wordings.**

- **2026-11-18 — `text-geometry` (e2e): a new product page must render an editable IDE field in its
  INITIAL state, or the deterministic guard fails with "no textarea found — the guard has nothing to
  measure" (build).** ClaimProof's first pass put the declared-fields `IdeTextarea` behind a non-default
  tab, so the page's initial (sample) state carried no `<textarea>` and `tests/e2e/text-geometry.spec.ts`
  went red on `/claimproof` before any vision tile ran. That guard's `count > 0` assertion is the
  vacuity check that keeps a page honest — it is not optional, and it measures the page AS LOADED, not
  after the setup clicks. Rule: whichever input a new product makes primary, the DEFAULT tab must
  include an editable IDE field (`IdeTextarea`), and the QA/e2e setup that reaches the audited state
  must do so from that default state. The same commit that adds the product must also add it to
  `REVIEWED_PRODUCTS` (scripts/visual-qa.mjs), the QA capture (tests/e2e/qa-screenshot.spec.ts),
  `text-geometry` and `schematic-collision` — a product added to none of them is silently unaudited
  (the 2026-10-19 rule), and a product whose textarea hides behind a tab fails the one guard that
  measures the editor.

- **2026-12-18 — LaneBid `visual-qa` FAIL: long verdict text in `PrismSchematic`'s `netValue` ran
  past the SVG's right edge and was clipped mid-word ("decli…") — SVG `<text>` does not wrap, so a
  monospace string longer than the (620 − x) viewBox budget just overflows silently (build).**
  Rule: any string rendered inside the schematic SVG must fit the character budget at its x offset
  (~29 monospace chars at x=436, fontSize 10.5). For longer verdicts, pass a `\n`-delimited
  `netValue` — `prism-schematic.tsx` now renders each line as a stacked `<tspan>` — instead of one
  long line, and never trust CSS wrapping to save text inside an `<svg>`.

### Design tokens
Single source of truth: `@theme` in `src/app/globals.css`. Agents use token classes (`bg-primary`, `text-muted`, `border-border`), never raw palette colors.

## 9. Executive PDF Document & Workpaper Standards (pdf-lib)
When generating paid audit workpapers, certificates, or executive exports:
- **Format**: Standard US Letter (612 × 792 pt).
- **Core Palette**:
  - Banner background: Dark navy (`#0f172a`, `rgb(0.06, 0.09, 0.16)`)
  - Accent color: Brand royal blue (`#2563eb`, `rgb(0.15, 0.39, 0.92)`)
  - Card background: Neutral light slate (`#f8fafc`, `rgb(0.96, 0.97, 0.98)`)
  - Borders: Clean subtle gray (`#e2e8f0`, `rgb(0.89, 0.91, 0.94)`)
  - Verified badges: Emerald green (`#059669`, `rgb(0.02, 0.59, 0.41)`)
- **Executive Header Visual Pattern**:
  1. **Top Accent Stripe**: 2.5–3pt brand accent line along the very top edge.
  2. **Brand Category Row**: Brand name (`QUARTERLINE`) in electric blue + `• OFFICIAL WORKPAPER` in muted slate.
  3. **Authoritative Title**: 18pt bold white with comfortable vertical breathing room (never horizontally squished with the brand name).
  4. **Statutory Subtitle**: 8.5pt regular font citing the exact governing legislation or regulatory authority.
  5. **Right-Side Certified Metadata Badge**: Boxed card on the top right displaying Period/Year, Issue Date, and a verified seal. *Important:* StandardFonts (Helvetica) in `pdf-lib` use WinAnsiEncoding and reject non-WinAnsi unicode symbols like `✓` (`0x2713`). Always draw icons via `page.drawLine()` vector strokes or use standard characters.
  6. **Bottom Separator Line**: 1.5pt dark stroke cleanly transitioning from the banner into the body.
- **Section Layout**:
  - Shaded section headers with dark navy title text.
  - Tabular key-value rows with subtle 0.5pt divider lines.
  - Prominent scorecard seal banner with penalty risk metrics.
- **Footer**:
  - Statutory disclaimer, generator attribution, and dynamic page numbering (`Page 1 of X`).
