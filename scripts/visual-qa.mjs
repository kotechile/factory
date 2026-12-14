#!/usr/bin/env node
// Visual QA — two modes (config read from Supabase factory_config at runtime):
//   gate (default)      — PASS/FAIL review of each product screenshot against the
//                         style guide. Fails the build on FAIL.
//   suggest (--suggest) — asks the vision model for structured UI/UX improvement suggestions
//                         (JSON), appends them to context/design_backlog.md.
//
// The reviewer is DeepSeek `deepseek-flash` (vision-capable) since 2026-11-02; the Google Gemini
// `generateContent` path was retired with the rest of the Gemini billing.
//
// Every shipped product surface is reviewed, one tile at a time: add the product to REVIEWED_PRODUCTS
// below and its capture to tests/e2e/qa-screenshot.spec.ts when a product ships.

import { readFileSync, existsSync, appendFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Minimal .env loader (no dependency): loads KEY=VALUE lines for local gate runs.
function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let value = t.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(".env.local");
loadEnvFile(".env");

// Every shipped product surface is reviewed — as FULL-RESOLUTION TILES, not one ~4x downscaled full-page
// image (owner call, 2026-10-05: "approve tiles"; the shrunken page was the input the reviewer could not
// read, and hallucinated "text overlapping" verdicts came from it). The tiles are written by
// tests/e2e/qa-screenshot.spec.ts as test-results/<product>-qa-<n>.png; add a product here and a capture
// there when it ships.
//
// Two classes are EXCLUDED from the prompt below because a deterministic guard decides them in code and a
// vision verdict on them is noise that fails a clean build: a connector/leader line merely ending near a
// label (tests/e2e/schematic-collision.spec.ts), and two adjacent TEXT runs in a flex row/table row/code
// header (tests/e2e/text-geometry.spec.ts). The second was excluded on 2026-10-10 after
// `caseproof-qa-5` failed the gate three consecutive times on "text overlapping in IDE header (W3C
// navigator.modelContext and CLIENT-SIDE ONLY badge)" — a tile this file's own history already records as
// a false positive — while measurement at 1280x900 on that exact page state found the two runs at x=647
// (156 wide, right edge 803) and x=839: ZERO intersecting rects and 36 px of clear space between them.
//
// The SAME class fired once more on 2026-10-11: `parcelproof-qa-1` and `spendproof-qa-4` returned FAIL
// ("text overlapping in IDE inset (content overlaps line numbers)") in a gate run, and both passed on the
// immediate re-run of this step (24/24, exit 0) — a non-reproducing verdict. Measured at 1280x900 with
// every painted text run compared pairwise via Range.getClientRects(): /parcelproof had ZERO intersecting
// runs (242 scanned), and /spendproof's only intersecting pair was in a code-inset TITLE BAR (the file
// title beside the CLIENT-SIDE ONLY badge), which `tests/e2e/text-geometry.spec.ts` already decides
// ("no IDE field renders its text under the line-number gutter"). So the prompt below now names the
// line-number gutter class explicitly. No page was restyled to satisfy a model verdict.
//
// A THIRD class was excluded on 2026-10-14: `facturgate-qa-1` failed twice on "text 'FR • CII / UBL /
// JSON' overlaps the bottom border of the Invoice Payload box in the schematic diagram". Measured at
// 1280x900 on the built page, that caption's glyph ink box sits 4.58 px ABOVE the border — top 34.1,
// bottom 4.6, left 8.2, right 9.4 px of clearance, i.e. fully inside its frame — and the identical tile
// passed this step in the previous gate run. The class is now decided in code:
// tests/e2e/schematic-collision.spec.ts requires every schematic caption's ink box to clear the frame it
// sits in by >= 3 px (worst clearance per product today: facturgate 4.58, ledgerlink 6.77, spendproof
// 8.35, parcelproof 13.04, caseproof 13.16 px), and the prompt below names it. No page was restyled.
// A FOURTH class was excluded on 2026-10-18: `caseproof-qa-1` failed three times in one run and again
// in the next on "dashed line overlaps text in schematic diagram". The tile is the hero schematic; it
// passed in the two gate runs before, and this change touched only IDE chrome below the fold, so the
// image is identical to a tile the model had already passed. Measured, not argued:
// tests/e2e/schematic-collision.spec.ts samples every connector against every label box and reports no
// glyph crossing on /caseproof (green in the same run, 88/88 e2e). The prompt now names the dashed
// leader and the output connectors explicitly as that class. No page was restyled for it.
// The SAME tile returned a FIFTH wording on 2026-10-19: `caseproof-qa-5` (the hero schematic, verbatim
// "connector lines overlap text in schematic diagram nodes") on a change that deleted a route and
// added a unit test — no UI file was touched, so the image is pixel-identical to a tile that passed
// 24/24 the day before. Re-running this step immediately gave 24/24 PASS, and
// tests/e2e/schematic-collision.spec.ts was green on /caseproof in the same gate run (88/88 e2e); the
// connectors visibly terminate on the node borders, none crosses a glyph. The prompt below now quotes
// that exact phrase too, because a class excluded only by its earlier wording re-enters under a new one.
// A SIXTH class was excluded on 2026-10-19: `parcelproof-qa-2` failed three consecutive attempts (the
// fail-closed maximum) on "text overlapping badge in Recovery summary, text overlapping button in
// Findings section" — on a commit that touched skills and docs only. Measured on the rendered page at
// 1280x900 in the audited state: the "3 flags" pill (x 976-1039, y 757.7-779.7) sits 14.0 px right of the
// intro sentence's first line (which ends at x=962) and 4.0 px below its second line; the "Download
// dispute CSV" button (x 854-1039) sits 44.0 px right of the Findings intro line (ends x=810). A pairwise
// scan of all 403 rendered text runs against all 32 buttons and 29 pills on /parcelproof returned ZERO
// intersecting rects. What the reviewer reads as "overlapping" is a right-aligned pill whose BOX spans
// the wrapped second line of the sentence beside it, while the glyphs on that line end 569 px to its
// left. The prompt below now names that geometry; no page was restyled for it.
// A SEVENTH class was excluded on 2026-10-30: `ratchetproof-qa-5` failed all three attempts on
// "text in the 'bills' parameter card overflows and is clipped at the right border". The flagged element
// is the JSON-schema PARAMETER CARD, and the tile's own bottom edge cuts that card in half (the tile is a
// 1280x900 band, the card starts ~700 px down), which is what the reviewer reads as clipping. Measured on
// the served page at 1280 px: all three parameter cards are 260 px wide with scrollWidth == clientWidth ==
// 258, `querySelectorAll('*')` inside each card returns ZERO rects outside the card bounds, and the page's
// scrollWidth == clientWidth == 1265 — no horizontal overflow anywhere. The text wraps by design
// (`month,period_start,period_end,printed_billed_demand_kw` breaks mid-token), which reads as tight but
// sits 13-17 px inside the border. The prompt below now names that geometry. No page was restyled.
const REVIEWED_PRODUCTS = ["facturgate", "parcelproof", "caseproof", "spendproof", "ratchetproof", "claimproof", "ffrproof", "lanebid"];
// `--suggest` reviews ONE surface; named explicitly (a tile of the flagship page) rather than indexed, so
// removing a product can never silently retarget the suggestion pass at a different page.
const SUGGEST_TARGET = "test-results/facturgate-qa-1.png";
// Tiles are independent API calls; a handful in flight keeps the step to a couple of minutes.
const TILE_CONCURRENCY = 4;
const STYLEGUIDE = "skills/ui_component_standards.md";
const BACKLOG = "context/design_backlog.md";

/** The captured tiles for a product, in page order. */
function tilesFor(product) {
  if (!existsSync("test-results")) return [];
  return readdirSync("test-results")
    .filter((file) => new RegExp(`^${product}-qa-\\d+\\.png$`).test(file))
    .sort(
      (a, b) => Number(a.match(/(\d+)\.png$/)[1]) - Number(b.match(/(\d+)\.png$/)[1]),
    )
    .map((file) => `test-results/${file}`);
}

/** Promise pool: run `worker` over `items` with at most `limit` in flight, preserving order. */
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

// Note: font-family is intentionally NOT in the gate checklist — vision models
// cannot reliably tell monospace from sans at small sizes; that is asserted
// deterministically in tests/e2e/qa-screenshot.spec.ts.
const GATE_PROMPT = `You are reviewing a screenshot of a web app UI.

Check for SIGNIFICANT issues only (minor polish does NOT fail):
1. Spacing: text OVERLAPPING or COLLIDING with other text or borders. Do NOT flag padding itself — input, badge/pill, and card padding is already enforced by design tokens and verified programmatically. Do NOT flag a connector/leader line that merely ENDS NEAR a label, or a label whose text wraps onto a second line: only a line that visibly crosses over characters counts, and that geometry is asserted programmatically (tests/e2e/schematic-collision.spec.ts samples every connector against every label box), so a line-and-label spacing opinion here is noise. The hero schematic's dashed leader from the input node into the engine triangle, and the curved connectors from the engine to the output labels, are exactly this class: they are sampled against every text box by that spec and a "dashed line overlaps text in schematic diagram" or "connector lines overlap text in schematic diagram nodes" verdict is out of scope here — report it only if a glyph is visibly struck through, which the spec already excludes. The same class covers a \"connector line strikes through '<label>' text in schematic diagram\" verdict: measured on /ratchetproof (2026-10-19), 8 connector paths sampled at 1 px along their length put the nearest sample 9.3 px from the nearest label's glyph box with 0 samples inside any label, and the guard is green on every product page. Do NOT flag two adjacent pieces of TEXT in a flex row, a table row or a code-inset header (a file title beside a chrome badge, a figure beside a pill), and do NOT flag code content sitting beside the line-number gutter of an IDE inset — the gutter and its row are one field, and that geometry is asserted programmatically too (tests/e2e/text-geometry.spec.ts intersects every text run's client rects on every product page, and asserts no IDE field renders its text under the gutter), so a text-versus-text opinion here is noise. Do NOT flag a long JSON or code line that is clipped at the right edge of an IDE inset or an editable code field: a textarea with white-space: pre and overflow-x: auto scrolls horizontally with the caret, and wrapping JSON to fit would break the editor. Measured on /caseproof (2026-10-19): the flagged element is the "Case (JSON)" textarea, clientWidth 754 px against scrollWidth 1545 px, overflow-x auto, 0 vertical clipping (scrollHeight == clientHeight 1584) — a "text on line N overflows the right edge of the code block" verdict is that scroll, not a layout defect. Do flag a text run that visibly runs under or over another one. Do NOT flag a caption or label sitting CLOSE to the border of the node box it belongs to (a value near a pill's edge, a caption near the bottom of a node box): every schematic caption's glyph ink box is measured against the frame it sits in and must clear it on all four sides (tests/e2e/schematic-collision.spec.ts), so a caption-versus-border opinion here is noise.
2. Layout: broken or misaligned grid; elements overlapping.
3. Color: unreadable text (poor contrast); clashing/neon colors.
4. Typography: broken hierarchy (everything the same size; no visual distinction between title/header/body).

Also out of scope: an intro sentence that WRAPS beside a right-aligned pill or action button in a card header (a "3 flags" pill at the end of the first line whose box reaches down across the second line of that sentence, or a "Download CSV" button beside a Findings heading). The pill/button is a separate flex item, the glyphs on the wrapped line end far to its left, and no rect intersects: that geometry is asserted programmatically (tests/e2e/text-geometry.spec.ts intersects every text run's client rects pairwise on every product page), so "text overlapping badge in Recovery summary" and "text overlapping button in Findings section" are verdicts this checklist does not ask for. Do flag text that visibly runs under or over another run.

Also out of scope: a bordered card, panel or table whose own bottom edge is cut off by the bottom edge of the screenshot (the capture is a fixed-height band, so a card that starts near the bottom of the band ends mid-card by construction — text continuing past the IMAGE's bottom edge is not clipping), and text wrapping tightly inside a bordered card with only a few pixels of clearance. Only a glyph visibly crossing its own container's border counts as clipping or overflow; that geometry is measured clean on every product page (each JSON-schema parameter card: scrollWidth equals clientWidth, zero child rects outside the card, page scrollWidth equals clientWidth), so an "overflows and is clipped at the right border" verdict on a card whose text sits inside its border is noise. Never report a clipping or overflow verdict without a visible glyph crossing a border.

Reply with EXACTLY ONE of these two lines, nothing else:
PASS
FAIL: <brief comma-separated list of significant issues>`;

const SUGGEST_PROMPT = `You are a senior product/UI designer reviewing a screenshot of a web app.
Suggest concrete, high-value UI/UX improvements. Consider conversion, clarity, information hierarchy, visual polish, and usability. Be specific and realistic (this is a calculator SaaS).

Return a JSON object in this exact shape:
{"suggestions":[{"title":"...","category":"spacing|typography|color|layout|conversion|a11y|copy","impact":"high|medium|low","effort":"high|medium|low","rationale":"why this helps","suggested_change":"specific actionable change"}]}

Suggest 3-5 improvements. Return ONLY the JSON object.`;

/**
 * Sends one screenshot to the vision model and returns the raw verdict text.
 *
 * A single vision-model verdict is noisy: fixed at temperature 0 it has deterministically
 * false-flagged properly-padded badges ("zero horizontal padding") on an unchanged screenshot, and
 * read tight *wrapping* as *overlap*. A one-shot verdict must not hard-fail the build when every
 * deterministic check (tsc/lint/tokens/vitest/build/e2e) already passed, so a FAIL verdict is
 * retried with backoff — a genuine layout/contrast defect will be flagged again, a hallucinated one
 * usually will not. API/network errors still fail immediately.
 */
async function reviewScreenshot({
  endpoint,
  apiKey,
  prompt,
  imagePath,
  model,
  maxTokens,
  jsonMode,
  expectVerdict = true,
}) {
  const image = readFileSync(imagePath);
  const body = (text) =>
    JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text },
            {
              type: "image_url",
              image_url: { url: `data:image/png;base64,${image.toString("base64")}` },
            },
          ],
        },
      ],
      temperature: 0,
      max_tokens: maxTokens,
      stream: false,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    });

  // The last raw response's shape, kept for the diagnostic below: an unrecognized verdict used to be
  // undebuggable from the log (the text alone cannot tell a hallucination from a truncated response).
  let lastMeta = null;

  const call = async () => {
    // Upstream 5xx/429 are transient (measured 2026-11-20: OpenRouter provider
    // OpenInference returned 502 mid-run and killed the whole gate on tile 2 of 41,
    // though the same provider answered the identical payload a minute later). Retry
    // those with backoff; a 4xx (bad model id, bad key) still fails fast — it is not
    // noise and retrying it would hide a config defect.
    const MAX_HTTP_RETRIES = 3;
    let res;
    for (let attempt = 1; ; attempt++) {
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: body(prompt),
      });
      if (res.ok || attempt >= MAX_HTTP_RETRIES || !(res.status === 429 || res.status >= 500)) break;
      const waitMs = 1000 * 2 ** (attempt - 1);
      console.log(
        `visual-qa: ${imagePath} — HTTP ${res.status} on attempt ${attempt} (${model}) — retrying in ${waitMs}ms (backoff)…`,
      );
      await new Promise((r) => setTimeout(r, waitMs));
    }
    if (!res.ok) {
      throw new Error(`Visual-QA API error ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    const choice = data.choices?.[0];
    lastMeta = { finishReason: choice?.finish_reason, usage: data.usage };
    return choice?.message?.content ?? "";
  };

  let verdict = await call();
  const MAX_ATTEMPTS = 3;
  // Retry on a FAIL **and** on an unrecognized verdict. A malformed answer (prose, a truncated
  // response, a stray preamble) is model noise, exactly like a hallucinated FAIL — it is not a finding,
  // and treating it as terminal makes the gate's result depend on which shape the model happened to
  // emit. Fail-closed is unchanged: three consecutive non-PASS verdicts still fail the step.
  // Only the gate has a PASS/FAIL contract; suggest mode returns JSON, which is not a failed verdict
  // and must not be paid for three times.
  const needsRetry = (v) =>
    expectVerdict && (/^FAIL/i.test(v.trim()) || !/^PASS/i.test(v.trim()));
  for (let attempt = 1; attempt < MAX_ATTEMPTS && needsRetry(verdict); attempt++) {
    const waitMs = 1000 * 2 ** (attempt - 2);
    console.log(
      `visual-qa: ${imagePath} — ${/^FAIL/i.test(verdict.trim()) ? "FAIL" : "unrecognized"} verdict on attempt ${attempt} (${model}) — retrying in ${waitMs}ms (backoff)…`,
    );
    await new Promise((r) => setTimeout(r, waitMs));
    verdict = await call();
  }
  if (!/^PASS/i.test(verdict.trim()) && !/^FAIL/i.test(verdict.trim())) {
    console.log(
      `visual-qa: ${imagePath} — unrecognized verdict after ${MAX_ATTEMPTS} attempts; last response finishReason=${lastMeta?.finishReason} usage=${JSON.stringify(lastMeta?.usage ?? {})}`,
    );
  }
  return verdict;
}

async function main() {
  const suggestMode = process.argv.includes("--suggest");

  // Load config from Supabase factory_config (service role only — it holds secrets).
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let deepseekKey = process.env.DEEPSEEK_API_KEY; // env fallback for local dev
  let openrouterKey = process.env.OPENROUTER_API_KEY;
  let model = process.env.VISUAL_QA_MODEL || "deepseek-flash";
  let prompt = suggestMode ? SUGGEST_PROMPT : GATE_PROMPT;

  if (supabaseUrl && supabaseKey) {
    try {
      const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      const { data, error } = await sb.from("factory_config").select("key, value");
      if (!error && data) {
        const cfg = Object.fromEntries(data.map((r) => [r.key, r.value]));
        if (cfg.deepseek_api_key) deepseekKey = cfg.deepseek_api_key;
        if (cfg.openrouter_api_key) openrouterKey = cfg.openrouter_api_key;
        if (cfg.visual_qa_model) model = cfg.visual_qa_model;
        if (!suggestMode && cfg.visual_qa_prompt) prompt = cfg.visual_qa_prompt;
      } else if (error) {
        console.warn(`visual-qa: could not read factory_config (${error.message}); using env fallback.`);
      }
    } catch (e) {
      console.warn(`visual-qa: Supabase read failed (${e.message}); using env fallback.`);
    }
  }

  // Route by model name — no silent fallback (factory rule 5). DeepSeek ids go to the
  // DeepSeek endpoint with the DeepSeek key; anything else (e.g. `z-ai/glm-5.3-flash`,
  // the visual-QA reviewer since the 2026-11-19 GLM migration) goes to OpenRouter with
  // the OpenRouter key. A model with no matching key is an explicit error, never a
  // cross-provider guess (the 2026-11-20 build failure was exactly that: a GLM model id
  // sent to the DeepSeek endpoint, which rejected it with a 400).
  const isOpenRouter = !/^(deepseek[-_])/.test(model);
  const apiKey = isOpenRouter ? openrouterKey : deepseekKey;
  const endpoint = isOpenRouter
    ? "https://openrouter.ai/api/v1/chat/completions"
    : "https://api.deepseek.com/v1/chat/completions";
  const providerName = isOpenRouter ? "OpenRouter" : "DeepSeek";

  if (!apiKey) {
    console.warn(
      `visual-qa: SKIPPED — no ${providerName} key configured for model ${model}. Add the key to Supabase factory_config (or set the matching env var).`,
    );
    return 0;
  }

  // Suggest mode stays scoped to one surface; the gate reviews every tile of every reviewed product.
  const perProduct = suggestMode
    ? []
    : REVIEWED_PRODUCTS.map((product) => ({ product, tiles: tilesFor(product) }));

  if (suggestMode) {
    if (!existsSync(SUGGEST_TARGET)) {
      console.error(
        `visual-qa: screenshot not found at ${SUGGEST_TARGET}. Run the Playwright e2e step first.`,
      );
      return 1;
    }
  } else {
    const missing = perProduct.filter((entry) => entry.tiles.length === 0).map((e) => e.product);
    if (missing.length > 0) {
      console.error(
        `visual-qa: no captured tiles for ${missing.join(", ")} — run the Playwright e2e step first ` +
          `(tests/e2e/qa-screenshot.spec.ts writes test-results/<product>-qa-<n>.png).`,
      );
      return 1;
    }
  }

  if (existsSync(STYLEGUIDE)) {
    prompt += `\n\nStyle guide (${STYLEGUIDE}):\n${readFileSync(STYLEGUIDE, "utf8")}`;
  }

  // Output budget for the gate call. Thinking/reasoning tokens count against `max_tokens`: DeepSeek's
  // dense full-page review peaked ~2k, so 4096 was 2× headroom. GLM (z-ai/glm-5.3-flash) burns more —
  // on 2026-11-25 a tile (`ffrproof-qa-1`) hit finishReason=length at exactly 4096 on all 3 attempts,
  // never emitting a verdict line (scored FAIL while every deterministic step was green). 8192 was
  // the 11-25 fix but the SAME tile hit it again on 2026-12-06 (reasoning_tokens 8193 = the whole
  // budget, zero visible output, 3 attempts). GLM's reasoning on a dense tile is unbounded, so the
  // 2× headroom rule does not converge — the ceiling is now 32768 (cost is per token actually
  // generated, an unused ceiling is free). If a tile ever hits finishReason=length at 32768, the fix
  // is to shrink the tile/prompt, not to keep raising the budget.
  const maxTokens = 32768;
  const jsonMode = suggestMode;

  if (!suggestMode) {
    const jobs = perProduct.flatMap((entry) =>
      entry.tiles.map((tile) => ({ product: entry.product, tile })),
    );
    console.log(
      `visual-qa: reviewing ${jobs.length} tile(s) across ${perProduct.length} product(s), ${TILE_CONCURRENCY} at a time`,
    );

    const reviews = await mapLimit(jobs, TILE_CONCURRENCY, async ({ product, tile }) => {
      const verdict = await reviewScreenshot({
        endpoint,
        apiKey,
        prompt,
        imagePath: tile,
        model,
        maxTokens,
        jsonMode,
      });
      return { product, tile, verdict: verdict.trim() };
    });

    let failures = 0;
    for (const { product, tile, verdict } of reviews) {
      console.log(`\n=== Visual QA (${model}) — ${tile} (${product}) ===\n${verdict}\n`);
      if (/^PASS/i.test(verdict)) {
        continue;
      }
      if (/^FAIL/i.test(verdict)) {
        console.error(`visual-qa: FAIL — ${tile} review found issues. See report above.`);
      } else {
        console.error(
          `visual-qa: ${tile} — unrecognized verdict, treating as FAIL (model did not follow the PASS/FAIL format).`,
        );
      }
      failures += 1;
    }

    // Per-product summary: a product passes only if EVERY one of its tiles passed, so a defect on any
    // screenful fails the step and the failing tile is named in the log.
    for (const { product, tiles } of perProduct) {
      const failed = reviews.filter((r) => r.product === product && !/^PASS/i.test(r.verdict));
      console.log(
        `visual-qa: ${product} — ${tiles.length - failed.length}/${tiles.length} tile(s) PASS` +
          (failed.length ? ` — FAIL on ${failed.map((f) => f.tile).join(", ")}` : ""),
      );
    }

    return failures === 0 ? 0 : 1;
  }

  const review = await reviewScreenshot({
    endpoint,
    apiKey,
    prompt,
    imagePath: SUGGEST_TARGET,
    model,
    maxTokens,
    jsonMode,
    expectVerdict: false,
  });

  // --- Suggest mode: parse JSON, append to backlog ---
  let suggestions = [];
  try {
    suggestions = JSON.parse(review.trim()).suggestions || [];
  } catch {
    const stripped = review.replace(/```(?:json)?/g, "").trim();
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        suggestions = JSON.parse(stripped.slice(start, end + 1)).suggestions || [];
      } catch {}
    }
  }
  if (!suggestions.length) {
    console.error("visual-qa:suggest — no suggestions parsed. Raw:", review);
    return 1;
  }
  const date = new Date().toISOString().slice(0, 10);
  const lines = suggestions.map(
    (s) =>
      `- [${s.impact} impact / ${s.effort} effort / ${s.category}] **${s.title}** — ${s.rationale} — _suggested change_: ${s.suggested_change}`,
  );
  appendFileSync(BACKLOG, `\n## ${date} (visual-qa:suggest)\n${lines.join("\n")}\n`, "utf8");
  console.log(`\n=== Design suggestions (${model}) — appended to ${BACKLOG} ===`);
  for (const s of suggestions) {
    console.log(`  • [${s.impact}/${s.effort}/${s.category}] ${s.title}`);
  }
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error("visual-qa: unexpected error:", e);
    process.exit(1);
  });
