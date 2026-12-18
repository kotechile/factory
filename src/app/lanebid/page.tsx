import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { canonicalMetadata } from "@/lib/seo/canonical";
import { siteOrigin } from "@/lib/site-origin";
import LaneBidCalculator from "@/components/lanebid-calculator";
import { AgentSurfaceGuide } from "@/components/editorial/agent-surface-guide";
import { PrismSchematic } from "@/components/editorial/prism-schematic";
import ProductPricing from "@/components/product-pricing";
import {
  AmbientGrid,
  DeterminismPill,
  EditorialHero,
  HeroActions,
  HorizonStripe,
  ProductHeader,
} from "@/components/editorial/signature";
import { SUITE_PRO_MONTHLY_USD, lowestAgentRate } from "@/products/pricing";

export const metadata: Metadata = {
  ...canonicalMetadata("/lanebid"),
  title: "LaneBid — New-Account True Cost-per-Stop Pricer for Last-Mile Fleets",
  description:
    "Prices a new shipper account on both cost bases: what the stops cost added to the fleet as it runs today, and what they cost once the fleet is resized to carry them — the basis the fixed-fleet figure understates by 7.8x on average. The verdict is decided on the resized basis at the account's target margin, with the per-band breakdown and a portfolio guard for quotes that look acceptable one account at a time. Every figure is deterministic arithmetic — no model.",
};

const AGENT_FROM_USD = lowestAgentRate("lanebid");

const STAGES = [
  {
    name: "Two cost bases, both on the page",
    detail:
      "Incremental (spare capacity first, a full van day for every shift's worth of overflow) beside the fleet-resized basis (the vans this account needs from an empty yard). The 7.8x gap between them is the finding, not a rounding error.",
  },
  {
    name: "The verdict is decided on the resized basis",
    detail:
      "requiredRate = resizedPerStop × (1 + target margin). A quote that clears the incremental figure but misses the resized one declines — with the mislead factor naming exactly how far the flattering number was off.",
  },
  {
    name: "Per-band breakdown",
    detail:
      "Core, suburban and rural at the fixed planning speed table (20 / 35 / 55 mph): drive time out and back per stop, service time on site, and each band's share of the day's minutes and miles.",
  },
  {
    name: "Portfolio aggregation guard",
    detail:
      "Per-account incrementals must never be averaged: van days are consumed in whole shifts. The guard computes the combined fleet-resized basis over all accounts' stops, minutes and miles, and flags quotes that look acceptable alone but lose money on the combined basis.",
  },
];

export default function Page() {
  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <HorizonStripe domain="logistics" />

      <ProductHeader
        slug="lanebid"
        initials="LB"
        name="LaneBid"
        badge="LOGISTICS"
        tagline="New-account true cost-per-stop"
        billingLabel="Billing & Pricing"
        priceChip={`($${SUITE_PRO_MONTHLY_USD}/mo · from $${AGENT_FROM_USD.toFixed(2)}/call)`}
        assurance="Deterministic — no model"
      />

      <div className="relative flex-1">
        <AmbientGrid />

        <main className="mx-auto w-full max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
          <EditorialHero
            pill={
              <DeterminismPill
                primary="BROWSER-LOCAL DETERMINISTIC"
                secondary="TWO COST BASES · NO MODEL"
              />
            }
            title="What the new account really costs per stop — before you sign it"
            description={
              <>
                The same 20-stop account costs $0.70/stop added to the fleet you already run — and
                $5.51/stop once the fleet is resized to carry it. The locus.sh 2026 model puts that
                understatement at <strong className="text-foreground">7.8× on average</strong>, and
                it is how carriers win volume that loses money the day a van is added. LaneBid
                prices the account on both bases, decides the accept/decline verdict on the resized
                one at your target margin, shows the per-band breakdown, and guards the whole
                portfolio against the average-of-incrementals error. Every figure is{" "}
                <strong className="text-foreground">deterministic arithmetic</strong> on the fleet
                and account fields you declare — no model, no benchmark rate, nothing sent anywhere.
              </>
            }
            actions={
              <HeroActions
                primaryHref="#price"
                primaryLabel="Price an account free"
                secondaryHref="/billing"
                secondaryLabel="See pricing"
              />
            }
            artwork={
              <PrismSchematic
                kicker="The two bases that disagree"
                inputLabel="New account quote"
                inputDetail="stops/day by band · distance · quoted $/stop"
                transformLabel="Fleet: vans · utilization · costs"
                nodes={[
                  { label: "Incremental", value: "$2.85 / stop", color: "#0284C7" },
                  { label: "Fleet-resized", value: "$33.76 / stop", color: "#EA580C" },
                  { label: "Mislead factor", value: "11.8× understated", color: "#D97706" },
                  { label: "Required @ 30%", value: "$43.89 / stop", color: "#0F766E" },
                  { label: "Verdict", value: "DECLINE", color: "#B91C1C" },
                ]}
                netLabel="Quoted $3.50"
                netValue={"accepts on incremental\ndeclines on resized"}
                footnote="The schematic's figures are the worked sample; the calculator computes yours from the fleet and account fields you declare. Nothing is signed or filed on your behalf."
              />
            }
          />

          <div id="price" className="scroll-mt-20">
            <Suspense
              fallback={
                <div className="rounded-2xl border-0 bg-card p-4 shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-sm text-muted">Loading the calculator…</p>
                </div>
              }
            >
              <LaneBidCalculator />
            </Suspense>
          </div>

          <div className="mx-auto w-full max-w-4xl space-y-10">
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">
                Two bases, one verdict, one guard
              </h2>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STAGES.map((stage) => (
                  <li
                    key={stage.name}
                    className="rounded-xl border border-border/80 bg-card p-3 shadow-2xs"
                  >
                    <span className="block text-sm font-semibold text-foreground">{stage.name}</span>
                    <span className="mt-1 block text-xs text-muted">{stage.detail}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-subtle">
                The speed table is fixed and published (20 / 35 / 55 mph for core, suburban and
                rural), but every dollar input is yours: loaded driver cost, all-in vehicle cost,
                variable cost per mile, and the account&apos;s own stops, distances and service
                times by band. A field the engine cannot price is an explicit error naming the
                field — never a defaulted rate. This is a pricing decision aid, not a
                recommendation to sign: the resized basis is the number the fleet will actually
                carry.
              </p>
            </section>

            <AgentSurfaceGuide
              productSlug="lanebid"
              blurb="How an agent prices a new account. The tool takes declared fleet/account fields only — the pricing itself is this deterministic engine."
              tabs={[
                {
                  key: "browser",
                  label: "In-Browser WebMCP",
                  icon: null,
                  fileTitle: "agent-lanebid.ts",
                  meta: "W3C navigator.modelContext",
                  code: `// 1. In any browser with WebMCP support (auto-registered on page load):
const quote = await navigator.modelContext.executeTool("price_new_account", {
  fleet: { vans: 4, shiftMinutesPerVan: 480, currentUtilizationPct: 60,
           loadedDriverCostPerDay: 220, vehicleAllInPerDay: 120,
           variableCostPerMile: 0.55 },
  account: { name: "Acme Foods", quotedRatePerStop: 3.5, targetMarginPct: 30,
             stopsPerDay: { core: 12, suburban: 8, rural: 2 },
             avgDistanceMiles: { core: 2.5, suburban: 6, rural: 18 },
             serviceMinutesPerStop: { core: 18, suburban: 12, rural: 10 } },
});

console.log("Incremental:", quote.incrementalPerStop);   // 2.85
console.log("Resized:", quote.resizedPerStop);           // 33.76
console.log("Verdict:", quote.verdict);                  // "decline"`,
                },
                {
                  key: "curl",
                  label: "HTTP / cURL API",
                  icon: null,
                  fileTitle: "agent-lanebid.sh",
                  meta: "POST /api/agent/calculate",
                  code: `# 2. Direct HTTP / Metered Agent API call
curl -X POST ${siteOrigin()}/api/agent/calculate \\\\
  -H "Content-Type: application/json" \\\\
  -H "x-webmcp-tool: price_new_account" \\\\
  -H "x-customer-id: cus_OptionalStripeCustomerId" \\\\
  -d '{"fleet":{...},"account":{...}}'

# The portfolio guard is the same endpoint with a different tool selector:
#   x-webmcp-tool: aggregate_portfolio_quotes
#   -d '{"fleet":{...},"accounts":[{...},{...}]}'`,
                },
                {
                  key: "config",
                  label: "MCP Client Config",
                  icon: null,
                  fileTitle: "claude_desktop_config.json",
                  meta: "Standard MCP Server JSON",
                  code: `// 3. Desktop Agent Configuration (Cursor, Claude Desktop, Windsurf, Cline)
{
  "mcpServers": {
    "software-factory-tools": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-fetch",
        "${siteOrigin()}/.well-known/mcp.json"
      ]
    }
  }
}`,
                },
              ]}
              params={[
                {
                  name: "fleet",
                  requirement: "Required",
                  description: (
                    <>
                      The fleet as declared fields:{" "}
                      <span className="font-mono text-subtle">
                        vans · shiftMinutesPerVan · currentUtilizationPct (0–100) ·
                        loadedDriverCostPerDay · vehicleAllInPerDay · variableCostPerMile
                      </span>
                      . Costs in USD per van per day / per mile; the engine rejects a negative or
                      missing field by name.
                    </>
                  ),
                },
                {
                  name: "account",
                  requirement: "Required",
                  description: (
                    <>
                      The account:{" "}
                      <span className="font-mono text-subtle">
                        name · quotedRatePerStop · targetMarginPct · stopsPerDay · avgDistanceMiles
                        · serviceMinutesPerStop
                      </span>{" "}
                      — the three records keyed core/suburban/rural. A zero total across every band
                      is an explicit error, never an empty quote.
                    </>
                  ),
                },
              ]}
            />

            <ProductPricing slug="lanebid" />

            <p className="text-xs text-subtle">
              Agent surfaces: <code className="font-mono">price_new_account</code> and{" "}
              <code className="font-mono">aggregate_portfolio_quotes</code> are registered as WebMCP
              tools and advertised in{" "}
              <Link className="underline" href="/.well-known/mcp.json">
                /.well-known/mcp.json
              </Link>{" "}
              at ${AGENT_FROM_USD.toFixed(2)} per successful call. The tools are deterministic end
              to end: no extraction layer, no model key, no number that was not computed from the
              fields the caller declared.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
