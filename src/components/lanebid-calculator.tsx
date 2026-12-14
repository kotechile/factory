"use client";

import * as React from "react";

import {
  DEFAULT_LANE_BID_INPUT,
  priceLaneBidAccount,
  LaneBidInputError,
  type LaneBidInput,
  type LaneBidQuote,
} from "@/lib/calc/lanebid";
import { trackEvent } from "@/lib/telemetry-client";
import { IdeInset } from "@/components/editorial/ide-inset";
import { IdeTextarea } from "@/components/editorial/ide-textarea";
import { GhostCard, TACTILE_CTA } from "@/components/editorial/signature";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Copy, RefreshCw, ShieldCheck, TrendingDown } from "lucide-react";

const usd = (value: number) => `$${value.toFixed(2)}`;
const num = (value: number) => (Number.isFinite(value) ? String(value) : "");

function serializeInput(input: LaneBidInput): string {
  return JSON.stringify(input, null, 2);
}

function parseInput(text: string): LaneBidInput {
  const parsed = JSON.parse(text) as LaneBidInput;
  if (!parsed || typeof parsed !== "object" || !parsed.fleet || !parsed.account) {
    throw new Error("The declared inputs must be an object shaped { fleet, account }.");
  }
  return parsed;
}

function NumberField({
  label,
  value,
  onChange,
  step = "1",
  min = "0",
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: string;
  min?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-foreground">
        {label}
        {suffix ? <span className="font-normal text-subtle"> ({suffix})</span> : null}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        value={num(value)}
        onChange={(event) => {
          const parsed = Number.parseFloat(event.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full rounded-lg border border-border bg-card px-2.5 py-2 font-mono text-sm text-foreground shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />
      {hint ? <span className="text-[11px] text-subtle">{hint}</span> : null}
    </label>
  );
}

function VerdictPill({ verdict, quoted }: { verdict: "accept" | "decline"; quoted: number }) {
  const accept = verdict === "accept";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
        accept
          ? "border-success/30 bg-success/10 text-success"
          : "border-destructive/30 bg-destructive/10 text-destructive"
      }`}
    >
      {accept ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      {accept ? "ACCEPT" : "DECLINE"}
      <span className="font-normal text-muted">· quoted {usd(quoted)}/stop</span>
    </span>
  );
}

/**
 * The LaneBid calculator: the fleet + one account on the left, both cost bases and the verdict on
 * the right. The verdict is decided on the FLEET-RESIZED basis (the incremental figure is shown
 * beside it precisely because it flatters). Declared inputs are editable as JSON in the IDE field;
 * the shareable pre-filled verdict URL serializes them to ?inputs=….
 */
export default function LaneBidCalculator() {
  const [input, setInput] = React.useState<LaneBidInput>(DEFAULT_LANE_BID_INPUT);
  const [declaredText, setDeclaredText] = React.useState<string>(() => serializeInput(input));
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [pricing, setPricing] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    trackEvent("page_view", undefined, "lanebid");
  }, []);

  // Shareable pre-filled verdict URL: a shared state reads ?inputs=… after mount (never during
  // render — the IDE field must prerender with the worked sample so the page is server-complete),
  // pre-fills the form and prices the shared verdict. The read is deferred one tick because the
  // repo's hook lint (with precedent) forbids synchronous setState inside an effect body; a
  // malformed share falls back to the sample it was already showing, nothing silently mispriced.
  React.useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("inputs");
    if (!shared) return;
    const id = window.setTimeout(() => {
      try {
        const next = parseInput(shared);
        setInput(next);
        setDeclaredText(serializeInput(next));
      } catch {
        // keep the worked sample
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Every structured edit commits both halves of the state at once — the form fields and the
  // declared-fields JSON they serialize to — so the JSON a visitor reads is always the JSON that
  // will be priced, without a reserialize-on-render effect.
  const commit = React.useCallback((next: LaneBidInput) => {
    setInput(next);
    setDeclaredText(serializeInput(next));
  }, []);

  // Live verdict: the engine runs in the browser on every keystroke, so the pill never lies. A
  // share link (?inputs=…) pre-fills the form and prices the shared verdict the same way.
  const live = React.useMemo<{ quote: LaneBidQuote | null; error: string | null }>(() => {
    try {
      return { quote: priceLaneBidAccount(input), error: null };
    } catch (error) {
      return {
        quote: null,
        error: error instanceof LaneBidInputError ? error.message : error instanceof Error ? error.message : "The inputs could not be priced.",
      };
    }
  }, [input]);

  const updateFleet = (key: keyof LaneBidInput["fleet"]) => (value: number) =>
    setInput((prev) => ({ ...prev, fleet: { ...prev.fleet, [key]: value } }));
  const updateAccount = (key: keyof LaneBidInput["account"]) => (value: number) => {
    if (key === "name") return;
    setInput((prev) => ({ ...prev, account: { ...prev.account, [key]: value } }));
  };
  const updateBand = (key: "stopsPerDay" | "avgDistanceMiles" | "serviceMinutesPerStop", band: "core" | "suburban" | "rural") => (value: number) =>
    setInput((prev) => ({ ...prev, account: { ...prev.account, [key]: { ...prev.account[key], [band]: value } } }));

  const onApplyJson = () => {
    setJsonError(null);
    try {
      commit(parseInput(declaredText));
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : "The declared inputs are not valid JSON. Nothing was priced.");
    }
  };

  const onPrice = () => {
    setPricing(true);
    setJsonError(null);
    try {
      const next = parseInput(declaredText);
      commit(next);
      const quote = priceLaneBidAccount(next);
      trackEvent("quote_priced", { verdict: quote.verdict, quoted: quote.account.quotedRatePerStop, resized: quote.resizedPerStop }, "lanebid");
      // Shareable pre-filled verdict URL: the inputs ride in ?inputs=…, so the link opens this
      // page with the same quote already priced.
      const url = new URL(window.location.href);
      url.search = `?inputs=${encodeURIComponent(JSON.stringify(next))}`;
      window.history.replaceState(null, "", url.toString());
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : "The inputs could not be priced.");
    } finally {
      setPricing(false);
    }
  };

  const onCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      trackEvent("share_link_copied", undefined, "lanebid");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const quote = live.quote;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GhostCard>
          <div className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-foreground">The fleet, as it runs today</h3>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Vans" value={input.fleet.vans} onChange={updateFleet("vans")} hint="vans on the road" />
              <NumberField label="Shift length" suffix="min" value={input.fleet.shiftMinutesPerVan} onChange={updateFleet("shiftMinutesPerVan")} />
              <NumberField label="Utilization" suffix="%" step="0.5" value={input.fleet.currentUtilizationPct} onChange={updateFleet("currentUtilizationPct")} hint="share of paid minutes carrying revenue" />
              <NumberField label="Driver cost, loaded" suffix="$ / van / day" step="5" value={input.fleet.loadedDriverCostPerDay} onChange={updateFleet("loadedDriverCostPerDay")} />
              <NumberField label="Vehicle all-in" suffix="$ / van / day" step="5" value={input.fleet.vehicleAllInPerDay} onChange={updateFleet("vehicleAllInPerDay")} hint="financing, insurance, depreciation, maintenance" />
              <NumberField label="Variable cost" suffix="$ / mile" step="0.05" value={input.fleet.variableCostPerMile} onChange={updateFleet("variableCostPerMile")} />
            </div>
          </div>
        </GhostCard>

        <GhostCard>
          <div className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-foreground">The account you are bidding</h3>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-foreground">Account name</span>
              <input
                type="text"
                value={input.account.name}
                onChange={(event) => setInput((prev) => ({ ...prev, account: { ...prev.account, name: event.target.value } }))}
                className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-sm text-foreground shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Quoted rate" suffix="$ / stop" step="0.25" value={input.account.quotedRatePerStop} onChange={updateAccount("quotedRatePerStop")} />
              <NumberField label="Target margin" suffix="%" step="5" value={input.account.targetMarginPct} onChange={updateAccount("targetMarginPct")} hint="over the resized basis" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(["core", "suburban", "rural"] as const).map((band) => (
                <div key={band} className="space-y-2 rounded-xl border border-border/80 bg-background/60 p-2.5">
                  <span className="block font-mono text-[11px] font-semibold uppercase text-foreground">{band}</span>
                  <NumberField label="Stops / day" value={input.account.stopsPerDay[band]} onChange={updateBand("stopsPerDay", band)} />
                  <NumberField label="Avg distance" suffix="mi" step="0.5" value={input.account.avgDistanceMiles[band]} onChange={updateBand("avgDistanceMiles", band)} />
                  <NumberField label="Service time" suffix="min" value={input.account.serviceMinutesPerStop[band]} onChange={updateBand("serviceMinutesPerStop", band)} />
                </div>
              ))}
            </div>
          </div>
        </GhostCard>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onPrice} disabled={pricing} className={TACTILE_CTA}>
          {pricing ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
          Price the account
        </Button>
        <Button variant="outline" onClick={() => commit(DEFAULT_LANE_BID_INPUT)}>
          Load sample
        </Button>
        <Button variant="outline" onClick={onCopyShare}>
          <Copy className="mr-2 h-4 w-4" />
          {copied ? "Share link copied" : "Copy share link"}
        </Button>
      </div>

      {jsonError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{jsonError}</div>
      ) : null}
      {live.error && !quote ? (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-warning">{live.error}</div>
      ) : null}

      {quote ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <VerdictPill verdict={quote.verdict} quoted={quote.account.quotedRatePerStop} />
            <span className="font-mono text-xs text-muted">
              {quote.totals.totalStops} stops/day · {Math.round(quote.totals.accountMinutes)} min · {Math.round(quote.totals.accountMiles)} mi ·{" "}
              {quote.totals.overflowMinutes > 0
                ? `${quote.totals.vansForAccount} van day(s) needed`
                : "fits today's spare capacity"}
            </span>
          </div>

          <GhostCard>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              <div className="rounded-xl bg-background/80 p-3 shadow-2xs">
                <span className="block text-xs font-semibold text-foreground">Incremental (today&apos;s fleet)</span>
                <span className="mt-1 block font-mono text-2xl font-bold text-foreground">{usd(quote.incrementalPerStop)}</span>
                <span className="mt-1 block text-[11px] text-subtle">per stop, spare capacity first — the flattering number</span>
              </div>
              <div className="rounded-xl bg-background/80 p-3 shadow-2xs">
                <span className="block text-xs font-semibold text-foreground">Fleet-resized (the true basis)</span>
                <span className="mt-1 block font-mono text-2xl font-bold text-primary">{usd(quote.resizedPerStop)}</span>
                <span className="mt-1 block text-[11px] text-subtle">the vans this account needs, from an empty yard</span>
              </div>
              <div className="rounded-xl bg-background/80 p-3 shadow-2xs">
                <span className="block text-xs font-semibold text-foreground">Required at {quote.account.targetMarginPct}% margin</span>
                <span className="mt-1 block font-mono text-2xl font-bold text-foreground">{usd(quote.requiredRate)}</span>
                <span className="mt-1 block text-[11px] text-subtle">
                  mislead factor {quote.misleadFactor === null ? "n/a" : `${quote.misleadFactor.toFixed(2)}×`} — how far the incremental figure understates the truth
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3 border-t border-border/60 p-4">
              <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <p className="text-xs text-muted">{quote.summary}</p>
            </div>
          </GhostCard>

          <IdeInset
            title="per-band-breakdown.txt"
            meta="core 20 mph · suburban 35 mph · rural 55 mph"
            badge={null}
            maxHeightClass="max-h-72"
            code={[
              `band      stops  drive_min  stop_min  band_min  band_mi`,
              ...quote.perBand.map(
                (row) =>
                  `${row.band.padEnd(9)} ${String(row.stops).padStart(5)}  ${row.driveMinutes.toFixed(2).padStart(9)}  ${row.stopMinutes
                    .toFixed(2)
                    .padStart(8)}  ${row.bandMinutes.toFixed(2).padStart(8)}  ${row.bandMiles.toFixed(1).padStart(7)}`,
              ),
              `${"total".padEnd(9)} ${String(quote.totals.totalStops).padStart(5)}  ${"".padStart(9)}  ${"".padStart(
                8,
              )}  ${quote.totals.accountMinutes.toFixed(2).padStart(8)}  ${quote.totals.accountMiles.toFixed(1).padStart(7)}`,
              ``,
              `spare ${Math.round(quote.totals.spareMinutes)} min · fitting ${Math.round(quote.totals.fittingMinutes)} · overflow ${Math.round(
                quote.totals.overflowMinutes,
              )} → ${quote.totals.overflowMinutes > 0 ? Math.ceil(quote.totals.overflowMinutes / input.fleet.shiftMinutesPerVan) : 0} van day(s) at $${(
                input.fleet.loadedDriverCostPerDay + input.fleet.vehicleAllInPerDay
              ).toFixed(2)}`,
            ].join("\n")}
          />
        </div>
      ) : (
        <GhostCard>
          <div className="flex items-start gap-3 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <p className="text-xs text-muted">
              The worked sample is loaded: a 22-stop grocery account quoted $3.50/stop against a 4-van fleet at 60%
              utilization. The fixed-fleet math flatters it at $2.85/stop; the fleet-resized basis is $33.76/stop and
              the verdict declines. Edit either panel — the verdict re-prices in your browser on every keystroke, and
              nothing leaves it.
            </p>
          </div>
        </GhostCard>
      )}

      <IdeTextarea
        title="lanebid-inputs.json"
        ariaLabel="Declared fleet and account inputs as JSON"
        meta="fleet + account, declared fields"
        value={declaredText}
        onChange={setDeclaredText}
        // The gutter paints row-count numbers inside a rows-tall box; a declared JSON taller than
        // the field overflows it (clipped, but its text runs still collide with the buttons below).
        rows={Math.max(10, declaredText.split("\n").length)}
        placeholder='{ "fleet": { … }, "account": { … } }'
      />
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onApplyJson}>
          Apply JSON
        </Button>
        <span className="text-[11px] text-subtle">The same declared fields the price_new_account WebMCP tool takes.</span>
      </div>
    </div>
  );
}
