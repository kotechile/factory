# Weekly Recon Rescan — 2026-12-07 (VERTICAL_A: healthcare_rcm, VERTICAL_B: agriculture_eudr)

Gate: `generation_gate.py --mode software` → GENERATION OK (exit 0).
Rotation check: neither vertical is among the last two declared (enterprise_ai_finops,
energy_interval_data, both 2026-11-23). healthcare_rcm was the least-recently-scanned
row (2026-09-28); agriculture_eudr (2026-10-12) carried the nearest dated trigger
(EUDR application for large/medium operators, 2026-12-30).

## VERTICAL_A — healthcare_rcm (re-scan, 2nd)

**Verdict: stays retired — no build.** No new candidate ≥60.

In-window signal (30-day window from 2026-11-07):
- CMS-0057-F operative wave is now live in 2026: payers must give a **specific reason**
  for every prior-authorization denial (previously vague "not medically necessary"),
  and have published PA approval/denial/turnaround metrics on public sites since
  2026-03-31. Prior-auth denials reported up ~31% YoY into 2026.
- Demand remains the loudest of any vertical scanned (1–3% of net patient revenue lost
  to underpayments), but the drop reasons from 2026-09-28 all still hold:
  - **Free incumbents unchanged**: free X12 835 parsers, the AMA Claims Workflow
    Assistant, the payer's own new public PA metrics pages, and the practice system's
    contract-variance reporting cover the self-serve layer. The only new content in
    window was AI-vendor marketing (Nirmitee, MDeRCM) for sales-led enterprise engines —
    not a free layer change.
  - **Rule 1**: the recovery layer is a human chase.
  - **Channel rule**: still no editorial vertical, no owned audience.
- Queries that would have changed the verdict (none did): ERA/835 underpayment audit
  tooling, CMS/payer policy changes Nov–Dec 2026, contract-variance engine launches.

New runner-up observed, not scored ≥60: a payer-denial-reason library tool (aggregating
the now-specific PA denial reasons per payer into upstream workflow fixes) — this is the
2026-09-28 "payer prior-auth metric aggregator" (55) idea updated by CMS-0057-F; still
fails the channel rule and the free-incumbent rule (the payer sites are the data source
and are free).

## VERTICAL_B — agriculture_eudr (re-scan, 2nd; CanopyProof PRD open at the approve gate)

**Verdict: WEAKENED — the PRD's free-incumbent table (§4) is stale.** Score if rebuilt
from the narrowed slice: ~65 (was 79). Recommendation below.

In-window signal:
- The **single-file layer is now free and crowded.** Since the 2026-10-12 scan, at least
  three no-account, browser-side free tools cover convert + validate + fix + screen:
  - DDSpass (free, no account, nothing uploaded): Excel/CSV/KML/Shapefile→TRACES GeoJSON,
    error repair, JRC-2020 forest / tree-cover-loss / daily deforestation-alert screen
    per plot, DDS checklist. Verified against TRACES build 8.2.0.2.
  - RestorationScope EUDR plot-file checker (free, browser-side): converts and fixes to
    File Description v1.5, plain-language fix list, flags >4 ha point plots.
  - Silvatrace free GeoJSON validator (spec v1.5), plus trst01/ddspass filing guides.
  This eats everything CanopyProof's original front door did: the parse-and-validate
  conversion step is commoditised **including** the deforestation screen.
- Urgency confirmed: 30 Dec 2026 application for large/medium operators (23 days out);
  micro/small 30 Jun 2027; downstream duties start 30 Dec 2026 regardless of supplier
  size; "treat missing supplier data as a stop-ship risk from 30 December" is the
  in-window guidance (iCustoms, Trusty 10-week checklist, complyfort).
- What the free layer still does NOT do (the surviving unowned slice):
  **buyer-side portfolio audit across suppliers** — overlap/duplication between
  different suppliers' plot sets, declared-vs-computed area, yield plausibility, and
  the supplier fix-request pack. The free tools are per-file and per-plot.

**Recommendation:** the PRD should not be approved as written (its conversion front door
is now free). Two options for the owner:
1. **Narrow and re-cut** CanopyProof to the portfolio-audit slice only (tool class stays
   LLM/parse-backed, $1.50/call band vs measured ≈$0.18; re-measure on a live supplier
   pack) — score ~65, still clears the 3× rule but no longer the 79 of the original scan.
2. **Drop** the PRD and retire the vertical until a dated trigger resets it.

Channel caveat unchanged: no dedicated editorial vertical for the buyer; nearest owned
channels are the sourcing/import-ops verticals (adjacent, not native).

## Cadence record

`last_scanned` updated to 2026-12-07 for both rows in this run, so the newest scan date
carries two verticals and `scripts/check-recon-cadence.mjs` passes.
