/**
 * The deterministic LaneBid engine.
 *
 * LaneBid answers one question for a small last-mile carrier: what does a new shipper
 * account actually cost per stop — on the fleet you run today (INCREMENTAL) and on the
 * fleet you would have to run to carry it (FLEET-RESIZED) — and does the quoted rate clear
 * it at the account's target margin? The locus.sh 2026 finding this product is built on is
 * that the two bases diverge by 7.8x on average (4.1x–14.1x across distance bands): the
 * fixed-fleet marginal figure routinely misprices work that loses money the day a van is
 * added. The engine computes BOTH, names the gap (the mislead factor), and decides the
 * accept/decline verdict on the resized basis — never on the flattering one.
 *
 * Per-day model, all deterministic:
 *   driveMinutes(band) = (2 × avgDistanceMiles / SPEED_MPH[band]) × 60   (out + back)
 *   stopMinutes(band)  = serviceMinutesPerStop[band] + driveMinutes
 *   (a) INCREMENTAL: minutes that fit inside the fleet's spare capacity cost only the
 *       account's own miles × the variable per-mile rate; every shift's worth of overflow
 *       minutes consumes a full van day (ceil(overflow / shiftMinutes) × van day cost).
 *   (b) FLEET-RESIZED: ceil(accountMinutes / shiftMinutes) van days + the account's miles.
 *   (c) misleadFactor = incrementalPerStop / resizedPerStop — how many times the fixed-fleet
 *       basis understates the true cost. requiredRate = resizedPerStop × (1 + targetMargin).
 *
 * PORTFOLIO AGGREGATION GUARD (PRD §2): per-account incremental per-stops must never be
 * averaged across accounts — van days are consumed in whole shifts, so the combined
 * fleet-resized basis is not the average of the parts. `lanebidAggregatePortfolio` returns
 * the combined basis and flags any account whose quote looks acceptable on its own
 * incremental math but sits below the combined resized basis.
 *
 * No I/O, no network, no LLM, no clock: the whole folder is fixture-testable offline.
 * Invalid input throws LaneBidInputError naming the field — there is no silent fallback
 * (factory rule 5).
 */

export const ENGINE_ID = "lanebid";
export const ENGINE_VERSION = "1.0.0";

/** Distance bands and their planning speeds (PRD §2's fixed speed table). */
export const SPEED_MPH = { core: 20, suburban: 35, rural: 55 } as const;
export type LaneBidBand = keyof typeof SPEED_MPH;
export const BANDS: readonly LaneBidBand[] = ["core", "suburban", "rural"];

export interface LaneBidFleet {
  vans: number;
  shiftMinutesPerVan: number;
  /** Current fleet utilization, 0–100 (percent of paid shift minutes carrying revenue). */
  currentUtilizationPct: number;
  /** Fully loaded driver cost per van per day (wages + burden), USD. */
  loadedDriverCostPerDay: number;
  /** All-in vehicle cost per van per day (financing/lease, insurance, depreciation, maintenance), USD. */
  vehicleAllInPerDay: number;
  /** Variable cost per mile (fuel, tires, wear), USD. */
  variableCostPerMile: number;
}

export interface LaneBidAccount {
  name: string;
  /** The rate the shipper has quoted, USD per stop. */
  quotedRatePerStop: number;
  /** The margin this account must clear, percent of the resized cost basis. */
  targetMarginPct: number;
  stopsPerDay: Record<LaneBidBand, number>;
  /** Average distance from the depot/footprint to a stop, miles, by band. */
  avgDistanceMiles: Record<LaneBidBand, number>;
  /** Minutes on site per stop (dock time, signature, unload), by band. */
  serviceMinutesPerStop: Record<LaneBidBand, number>;
}

export interface LaneBidInput {
  fleet: LaneBidFleet;
  account: LaneBidAccount;
}

export interface LaneBidBandRow {
  band: LaneBidBand;
  stops: number;
  driveMinutes: number;
  stopMinutes: number;
  bandMinutes: number;
  bandMiles: number;
}

export type LaneBidVerdict = "accept" | "decline";

export interface LaneBidQuote {
  engine: { id: string; version: string };
  account: { name: string; quotedRatePerStop: number; targetMarginPct: number };
  perBand: LaneBidBandRow[];
  totals: {
    totalStops: number;
    accountMinutes: number;
    accountMiles: number;
    spareMinutes: number;
    fittingMinutes: number;
    overflowMinutes: number;
    vansForAccount: number;
  };
  /** The fixed-fleet marginal basis — the flattering number. */
  incrementalPerStop: number;
  /** The fleet-resized basis — the number the verdict is decided on. */
  resizedPerStop: number;
  /** incremental / resized; null when the resized basis is zero (nothing to mislead about). */
  misleadFactor: number | null;
  requiredRate: number;
  verdict: LaneBidVerdict;
  summary: string;
  labels: string[];
  provenance: { computedBy: "deterministic-engine" };
}

/** Thrown on invalid input, with the field named — never a defaulted value (rule 5). */
export class LaneBidInputError extends Error {
  readonly ruleId: string;
  readonly fieldPath: string;

  constructor(ruleId: string, fieldPath: string, message: string) {
    super(message);
    this.name = "LaneBidInputError";
    this.ruleId = ruleId;
    this.fieldPath = fieldPath;
  }
}

/** Round a USD money figure to cents. The engine's only rounding: every money output is cents-exact. */
export function round2(value: number): number {
  if (!Number.isFinite(value)) {
    throw new LaneBidInputError("lb-not-finite", "value", `Expected a finite number, got ${value}.`);
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function requireFiniteNumber(value: number, fieldPath: string, what: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new LaneBidInputError("lb-field-not-number", fieldPath, `${what} must be a finite number.`);
  }
  return value;
}

function requireNonNegative(value: number, fieldPath: string, what: string): number {
  const finite = requireFiniteNumber(value, fieldPath, what);
  if (finite < 0) {
    throw new LaneBidInputError("lb-field-negative", fieldPath, `${what} cannot be negative (got ${finite}).`);
  }
  return finite;
}

export function validateFleet(fleet: LaneBidFleet): LaneBidFleet {
  if (!fleet || typeof fleet !== "object") {
    throw new LaneBidInputError("lb-fleet-missing", "fleet", "`fleet` is required: { vans, shiftMinutesPerVan, currentUtilizationPct, loadedDriverCostPerDay, vehicleAllInPerDay, variableCostPerMile }.");
  }
  const vans = requireFiniteNumber(fleet.vans, "fleet.vans", "vans");
  if (!Number.isInteger(vans) || vans < 1) {
    throw new LaneBidInputError("lb-vans-invalid", "fleet.vans", `vans must be a positive integer (got ${fleet.vans}).`);
  }
  const shift = requireFiniteNumber(fleet.shiftMinutesPerVan, "fleet.shiftMinutesPerVan", "shiftMinutesPerVan");
  if (shift <= 0) {
    throw new LaneBidInputError("lb-shift-invalid", "fleet.shiftMinutesPerVan", `shiftMinutesPerVan must be greater than zero (got ${shift}).`);
  }
  const util = requireFiniteNumber(fleet.currentUtilizationPct, "fleet.currentUtilizationPct", "currentUtilizationPct");
  if (util < 0 || util > 100) {
    throw new LaneBidInputError("lb-utilization-out-of-range", "fleet.currentUtilizationPct", `currentUtilizationPct must be between 0 and 100 (got ${util}).`);
  }
  return {
    vans,
    shiftMinutesPerVan: shift,
    currentUtilizationPct: util,
    loadedDriverCostPerDay: requireNonNegative(fleet.loadedDriverCostPerDay, "fleet.loadedDriverCostPerDay", "loadedDriverCostPerDay"),
    vehicleAllInPerDay: requireNonNegative(fleet.vehicleAllInPerDay, "fleet.vehicleAllInPerDay", "vehicleAllInPerDay"),
    variableCostPerMile: requireNonNegative(fleet.variableCostPerMile, "fleet.variableCostPerMile", "variableCostPerMile"),
  };
}

export function validateAccount(account: LaneBidAccount): LaneBidAccount {
  if (!account || typeof account !== "object") {
    throw new LaneBidInputError("lb-account-missing", "account", "`account` is required: { name, quotedRatePerStop, targetMarginPct, stopsPerDay, avgDistanceMiles, serviceMinutesPerStop }.");
  }
  if (typeof account.name !== "string" || !account.name.trim()) {
    throw new LaneBidInputError("lb-name-missing", "account.name", "`account.name` is required so the quote (and any portfolio flag) names what it priced.");
  }
  const stopsPerDay = {} as Record<LaneBidBand, number>;
  for (const band of BANDS) {
    stopsPerDay[band] = requireNonNegative(account.stopsPerDay?.[band], `account.stopsPerDay.${band}`, `stopsPerDay.${band}`);
  }
  const totalStops = BANDS.reduce((sum, band) => sum + stopsPerDay[band], 0);
  if (totalStops <= 0) {
    throw new LaneBidInputError("lb-zero-stops", "account.stopsPerDay", `The account carries ${totalStops} stops per day across all bands; there is nothing to price. Set at least one band's stopsPerDay above zero.`);
  }
  const avgDistanceMiles = {} as Record<LaneBidBand, number>;
  const serviceMinutesPerStop = {} as Record<LaneBidBand, number>;
  for (const band of BANDS) {
    avgDistanceMiles[band] = requireNonNegative(account.avgDistanceMiles?.[band], `account.avgDistanceMiles.${band}`, `avgDistanceMiles.${band}`);
    serviceMinutesPerStop[band] = requireNonNegative(account.serviceMinutesPerStop?.[band], `account.serviceMinutesPerStop.${band}`, `serviceMinutesPerStop.${band}`);
  }
  return {
    name: account.name.trim(),
    quotedRatePerStop: requireNonNegative(account.quotedRatePerStop, "account.quotedRatePerStop", "quotedRatePerStop"),
    targetMarginPct: requireNonNegative(account.targetMarginPct, "account.targetMarginPct", "targetMarginPct"),
    stopsPerDay,
    avgDistanceMiles,
    serviceMinutesPerStop,
  };
}

function bandGeometry(account: LaneBidAccount): { perBand: LaneBidBandRow[]; totalStops: number; accountMinutes: number; accountMiles: number } {
  const perBand: LaneBidBandRow[] = [];
  let totalStops = 0;
  let accountMinutes = 0;
  let accountMiles = 0;
  for (const band of BANDS) {
    const stops = account.stopsPerDay[band];
    const driveMinutes = (2 * account.avgDistanceMiles[band]) / SPEED_MPH[band] * 60;
    const stopMinutes = account.serviceMinutesPerStop[band] + driveMinutes;
    const bandMinutes = stops * stopMinutes;
    const bandMiles = stops * account.avgDistanceMiles[band];
    perBand.push({ band, stops, driveMinutes, stopMinutes, bandMinutes, bandMiles });
    totalStops += stops;
    accountMinutes += bandMinutes;
    accountMiles += bandMiles;
  }
  return { perBand, totalStops, accountMinutes, accountMiles };
}

/**
 * The per-account quote: both bases, the mislead factor, the margin-adjusted required rate
 * and the accept/decline verdict, with the per-band breakdown behind the numbers.
 */
export function priceLaneBidAccount(input: LaneBidInput): LaneBidQuote {
  const fleet = validateFleet(input.fleet);
  const account = validateAccount(input.account);

  const { perBand, totalStops, accountMinutes, accountMiles } = bandGeometry(account);
  const vanDayCost = fleet.loadedDriverCostPerDay + fleet.vehicleAllInPerDay;
  const milesCost = accountMiles * fleet.variableCostPerMile;

  // (a) Incremental basis on the fixed fleet: spare capacity first at $0 of fixed cost,
  // every overflow shift's worth consumes a whole van day.
  const spareMinutes = fleet.vans * fleet.shiftMinutesPerVan * (1 - fleet.currentUtilizationPct / 100);
  const fittingMinutes = Math.min(accountMinutes, spareMinutes);
  const overflowMinutes = Math.max(0, accountMinutes - spareMinutes);
  const incrementalVanDays = Math.ceil(overflowMinutes / fleet.shiftMinutesPerVan);
  const incrementalCost = milesCost + incrementalVanDays * vanDayCost;
  const incrementalPerStop = round2(round2(incrementalCost) / totalStops);

  // (b) Fleet-resized basis: the van days the account itself needs, from an empty yard.
  const vansForAccount = Math.ceil(accountMinutes / fleet.shiftMinutesPerVan);
  const resizedCost = vansForAccount * vanDayCost + milesCost;
  const resizedPerStop = round2(round2(resizedCost) / totalStops);

  const misleadFactor = resizedPerStop > 0 ? round2(incrementalPerStop / resizedPerStop) : null;
  const requiredRate = round2(resizedPerStop * (1 + account.targetMarginPct / 100));
  const verdict: LaneBidVerdict = account.quotedRatePerStop >= requiredRate ? "accept" : "decline";

  const labels = [
    `incremental=${incrementalPerStop.toFixed(2)}`,
    `resized=${resizedPerStop.toFixed(2)}`,
    `mislead=${misleadFactor === null ? "n/a" : misleadFactor.toFixed(2)}`,
    `required=${requiredRate.toFixed(2)}`,
    `overflowVanDays=${incrementalVanDays}`,
    `verdict=${verdict}`,
  ];
  const summary =
    `LaneBid v1 quote for ${account.name}: ${totalStops} stops/day cost ` +
    `$${incrementalPerStop.toFixed(2)}/stop added to today's fleet (spare ${Math.round(fittingMinutes)} of ${Math.round(spareMinutes)} spare minutes) ` +
    `but $${resizedPerStop.toFixed(2)}/stop once the fleet is resized (mislead ${misleadFactor === null ? "n/a" : `${misleadFactor.toFixed(2)}x`}). ` +
    `At a ${account.targetMarginPct}% target margin the account must pay at least $${requiredRate.toFixed(2)}/stop — ` +
    `the quoted $${account.quotedRatePerStop.toFixed(2)} is ${verdict === "accept" ? "accepted" : "declined"}.`;

  return {
    engine: { id: ENGINE_ID, version: ENGINE_VERSION },
    account: { name: account.name, quotedRatePerStop: account.quotedRatePerStop, targetMarginPct: account.targetMarginPct },
    perBand,
    totals: {
      totalStops,
      accountMinutes,
      accountMiles,
      spareMinutes,
      fittingMinutes,
      overflowMinutes,
      vansForAccount,
    },
    incrementalPerStop,
    resizedPerStop,
    misleadFactor,
    requiredRate,
    verdict,
    summary,
    labels,
    provenance: { computedBy: "deterministic-engine" },
  };
}

export interface LaneBidPortfolioFlag {
  account: string;
  quotedRatePerStop: number;
  /** The account's own incremental figure — the basis that makes the quote look acceptable. */
  incrementalPerStop: number;
  /** The combined portfolio's resized basis — the basis the quote actually has to clear. */
  combinedResizedPerStop: number;
  flagged: boolean;
}

export interface LaneBidPortfolioResult {
  combined: {
    totalStops: number;
    combinedMinutes: number;
    combinedMiles: number;
    vansForPortfolio: number;
    combinedResizedPerStop: number;
  };
  /** What averaging the per-account incrementals would have said — the number the guard exists to refute. */
  averageOfIncrementalPerStops: number;
  /** Why that average is invalid, and what the correct basis is. */
  invalidBecause: string;
  flags: LaneBidPortfolioFlag[];
  summary: string;
  labels: string[];
  provenance: { computedBy: "deterministic-engine" };
}

/**
 * PORTFOLIO AGGREGATION GUARD (PRD §2, the locus.sh table's own warning): increments across
 * accounts must not be summed into an average. Van days are consumed in whole shifts, so the
 * correct combined basis is the fleet-resized per-stop over all accounts' combined stops,
 * minutes and miles. An account flagged here quotes above its own incremental per-stop —
 * it looks acceptable on fixed-fleet marginal math — yet sits below the combined resized
 * basis, so it loses money once the fleet is resized.
 */
export function lanebidAggregatePortfolio(accounts: LaneBidAccount[], fleet: LaneBidFleet): LaneBidPortfolioResult {
  const checkedFleet = validateFleet(fleet);
  if (!Array.isArray(accounts) || accounts.length === 0) {
    throw new LaneBidInputError("lb-portfolio-empty", "accounts", "`accounts` must be a non-empty array of accounts to price; there is no portfolio to guard.");
  }
  // validateAccount normalizes (trims the name, coerces the band records), so every account the
  // flags name is the checked account, not the caller's raw object.
  const checkedAccounts = accounts.map((account) => validateAccount(account));

  let totalStops = 0;
  let combinedMinutes = 0;
  let combinedMiles = 0;
  let incrementalSum = 0;
  const flags: LaneBidPortfolioFlag[] = [];

  for (let index = 0; index < checkedAccounts.length; index++) {
    const account = checkedAccounts[index];
    const quote = priceLaneBidAccount({ fleet: checkedFleet, account });
    totalStops += quote.totals.totalStops;
    combinedMinutes += quote.totals.accountMinutes;
    combinedMiles += quote.totals.accountMiles;
    incrementalSum += quote.incrementalPerStop;

    flags.push({
      account: account.name,
      quotedRatePerStop: account.quotedRatePerStop,
      incrementalPerStop: quote.incrementalPerStop,
      combinedResizedPerStop: 0, // filled below once the combined basis is known
      flagged: false,
    });
  }

  const vanDayCost = checkedFleet.loadedDriverCostPerDay + checkedFleet.vehicleAllInPerDay;
  const vansForPortfolio = Math.ceil(combinedMinutes / checkedFleet.shiftMinutesPerVan);
  const combinedCost = vansForPortfolio * vanDayCost + combinedMiles * checkedFleet.variableCostPerMile;
  const combinedResizedPerStop = round2(round2(combinedCost) / totalStops);
  const averageOfIncrementalPerStops = round2(incrementalSum / checkedAccounts.length);

  let flaggedCount = 0;
  for (const flag of flags) {
    flag.combinedResizedPerStop = combinedResizedPerStop;
    const looksAcceptableIncrementally = flag.quotedRatePerStop >= flag.incrementalPerStop;
    const losesMoneyResized = flag.quotedRatePerStop < combinedResizedPerStop;
    flag.flagged = looksAcceptableIncrementally && losesMoneyResized;
    if (flag.flagged) flaggedCount++;
  }

  const invalidBecause =
    `Per-account incremental per-stops average ${`$${averageOfIncrementalPerStops.toFixed(2)}`}, but van days are consumed in whole ` +
    `shifts: the combined portfolio carries ${Math.round(combinedMinutes)} minutes on ${vansForPortfolio} van day(s), so the correct basis is ` +
    `$${combinedResizedPerStop.toFixed(2)}/stop — not the average of the parts. Summing (or averaging) per-account increments ` +
    `hides exactly the van day the overflow triggers, which is how a portfolio of 'acceptable' quotes loses money.`;

  const summary =
    `LaneBid v1 portfolio guard over ${checkedAccounts.length} account(s), ${totalStops} stops/day: combined fleet-resized basis ` +
    `$${combinedResizedPerStop.toFixed(2)}/stop (the incremental average would have said $${averageOfIncrementalPerStops.toFixed(2)}). ` +
    `${flaggedCount} of ${checkedAccounts.length} quote(s) clear their own incremental figure but sit below the combined resized basis and are flagged.`;

  return {
    combined: {
      totalStops,
      combinedMinutes,
      combinedMiles,
      vansForPortfolio,
      combinedResizedPerStop,
    },
    averageOfIncrementalPerStops,
    invalidBecause,
    flags,
    summary,
    labels: [
      `combinedResized=${combinedResizedPerStop.toFixed(2)}`,
      `incrementalAverage=${averageOfIncrementalPerStops.toFixed(2)}`,
      `portfolioVanDays=${vansForPortfolio}`,
      `flagged=${flaggedCount}`,
    ],
    provenance: { computedBy: "deterministic-engine" },
  };
}

export interface LaneBidScenario {
  key: string;
  label: string;
  input: LaneBidInput;
}

/**
 * The worked sample the page and the agent docs ship: a 22-stop grocery account quoted $3.50
 * against a 4-van fleet at 60% utilization. The fixed-fleet math flatters it at $2.85/stop;
 * the resized basis is $33.76/stop and the verdict declines.
 */
export const DEFAULT_LANE_BID_INPUT: LaneBidInput = {
  fleet: {
    vans: 4,
    shiftMinutesPerVan: 480,
    currentUtilizationPct: 60,
    loadedDriverCostPerDay: 220,
    vehicleAllInPerDay: 120,
    variableCostPerMile: 0.55,
  },
  account: {
    name: "Acme Foods — downtown grocery",
    quotedRatePerStop: 3.5,
    targetMarginPct: 30,
    stopsPerDay: { core: 12, suburban: 8, rural: 2 },
    avgDistanceMiles: { core: 2.5, suburban: 6, rural: 18 },
    serviceMinutesPerStop: { core: 18, suburban: 12, rural: 10 },
  },
};

export const LANE_BID_SCENARIOS: readonly LaneBidScenario[] = [{ key: "sample", label: "Worked sample — 22-stop grocery account", input: DEFAULT_LANE_BID_INPUT }];
