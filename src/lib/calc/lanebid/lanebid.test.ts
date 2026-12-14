import { describe, expect, it } from "vitest";

import {
  ENGINE_ID,
  ENGINE_VERSION,
  DEFAULT_LANE_BID_INPUT,
  LaneBidInputError,
  lanebidAggregatePortfolio,
  priceLaneBidAccount,
  round2,
  type LaneBidAccount,
  type LaneBidFleet,
  type LaneBidInput,
} from "./index";

/**
 * Known-answer vectors. Every expected number is hand-computed in the comment beside its
 * assertion — the model is simple enough to do arithmetic on paper, and the vectors exist so a
 * future edit cannot quietly change what a stop costs.
 *
 * Constants used throughout: SPEED_MPH = { core: 20, suburban: 35, rural: 55 };
 * driveMinutes(band) = (2 × distance / speed) × 60.
 */

const FLEET_EMPTY_SPARE: LaneBidFleet = {
  vans: 1,
  shiftMinutesPerVan: 480,
  currentUtilizationPct: 50, // spare = 1 × 480 × 0.5 = 240 minutes
  loadedDriverCostPerDay: 200,
  vehicleAllInPerDay: 100, // van day = $300
  variableCostPerMile: 0.5,
};

function coreOnlyAccount(overrides: Partial<LaneBidAccount> = {}): LaneBidAccount {
  return {
    name: "Test account",
    quotedRatePerStop: 0,
    targetMarginPct: 0,
    stopsPerDay: { core: 8, suburban: 0, rural: 0 },
    avgDistanceMiles: { core: 2, suburban: 0, rural: 0 },
    serviceMinutesPerStop: { core: 15, suburban: 0, rural: 0 },
    ...overrides,
  };
}

describe("LaneBid engine — known-answer vectors", () => {
  it("prices an account that fits entirely inside the fleet's spare capacity (incremental = miles only)", () => {
    // V1 — fits spare:
    //   core: drive = (2 × 2 mi / 20 mph) × 60 = 12 min → stopMinutes = 15 + 12 = 27
    //   accountMinutes = 8 × 27 = 216 ≤ spare 240 → overflow = 0, no van day consumed
    //   accountMiles = 8 × 2 = 16 → miles cost = 16 × $0.50 = $8.00
    //   incrementalCost = $8.00 → incrementalPerStop = 8.00 / 8 = $1.00
    //   resized: vansForAccount = ceil(216 / 480) = 1 → cost = 1 × $300 + $8 = $308
    //   resizedPerStop = 308 / 8 = $38.50
    //   mislead = 1.00 / 38.50 = 0.0259… → 0.03 (2 dp)
    const quote = priceLaneBidAccount({ fleet: FLEET_EMPTY_SPARE, account: coreOnlyAccount() });

    expect(quote.engine).toEqual({ id: ENGINE_ID, version: ENGINE_VERSION });
    expect(quote.totals.accountMinutes).toBeCloseTo(216, 6);
    expect(quote.totals.spareMinutes).toBeCloseTo(240, 6);
    expect(quote.totals.overflowMinutes).toBe(0);
    expect(quote.totals.vansForAccount).toBe(1);
    expect(quote.incrementalPerStop).toBe(1);
    expect(quote.resizedPerStop).toBe(38.5);
    expect(quote.misleadFactor).toBe(0.03);
    expect(quote.perBand).toEqual([
      { band: "core", stops: 8, driveMinutes: 12, stopMinutes: 27, bandMinutes: 216, bandMiles: 16 },
      { band: "suburban", stops: 0, driveMinutes: 0, stopMinutes: 0, bandMinutes: 0, bandMiles: 0 },
      { band: "rural", stops: 0, driveMinutes: 0, stopMinutes: 0, bandMinutes: 0, bandMiles: 0 },
    ]);
  });

  it("charges a full van day for every shift's worth of overflow minutes", () => {
    // V2 — overflow triggers a van:
    //   fleet at 100% utilization → spare = 2 × 480 × 0 = 0 minutes
    //   core: drive = (2 × 3 / 20) × 60 = 18 → stopMinutes = 7 + 18 = 25
    //   accountMinutes = 10 × 25 = 250, all of it overflow
    //   incrementalVanDays = ceil(250 / 480) = 1 → 1 × $300 = $300
    //   accountMiles = 10 × 3 = 30 → miles cost = 30 × $0.50 = $15
    //   incrementalCost = $315 → 315 / 10 = $31.50 per stop
    //   resized: ceil(250 / 480) = 1 van day → $300 + $15 = $315 → $31.50 per stop
    //   With zero spare capacity the two bases coincide: mislead = 1.00
    const quote = priceLaneBidAccount({
      fleet: { ...FLEET_EMPTY_SPARE, vans: 2, currentUtilizationPct: 100 },
      account: coreOnlyAccount({
        stopsPerDay: { core: 10, suburban: 0, rural: 0 },
        avgDistanceMiles: { core: 3, suburban: 0, rural: 0 },
        serviceMinutesPerStop: { core: 7, suburban: 0, rural: 0 },
      }),
    });

    expect(quote.totals.spareMinutes).toBe(0);
    expect(quote.totals.overflowMinutes).toBeCloseTo(250, 6);
    expect(quote.totals.vansForAccount).toBe(1);
    expect(quote.incrementalPerStop).toBe(31.5);
    expect(quote.resizedPerStop).toBe(31.5);
    expect(quote.misleadFactor).toBe(1);
  });

  it("decides the verdict on the resized basis at the target margin — threshold is inclusive", () => {
    // V3 — threshold accept/decline, from V1's resized basis:
    //   requiredRate = $38.50 × (1 + 20/100) = $46.20
    //   quoted $46.20 ≥ $46.20 → ACCEPT (the threshold is inclusive);
    //   quoted $46.19 < $46.20 → DECLINE; quoted $1.00 (the incremental figure!) → DECLINE
    const input: LaneBidInput = { fleet: FLEET_EMPTY_SPARE, account: coreOnlyAccount({ targetMarginPct: 20 }) };
    expect(priceLaneBidAccount(input).requiredRate).toBe(46.2);
    expect(priceLaneBidAccount({ ...input, account: { ...input.account, quotedRatePerStop: 46.2 } }).verdict).toBe("accept");
    expect(priceLaneBidAccount({ ...input, account: { ...input.account, quotedRatePerStop: 46.19 } }).verdict).toBe("decline");
    // The whole point of the product: a quote AT the incremental basis looks cheap and still declines.
    const incrementalQuote = priceLaneBidAccount({ ...input, account: { ...input.account, quotedRatePerStop: 1 } });
    expect(incrementalQuote.verdict).toBe("decline");
    expect(incrementalQuote.summary).toContain("declined");
  });

  it("computes a three-band breakdown with the fixed speed table", () => {
    // V4 — per-band geometry (fleet spare 5 × 480 × 0.8 = 1920 minutes; everything fits):
    //   core:    drive = (2 × 2 / 20) × 60 = 12      → stopMinutes = 27 → 5 × 27 = 135 min,  10 mi
    //   suburban: drive = (2 × 5 / 35) × 60 = 120/7 ≈ 17.142857 → stopMinutes = 10 + 120/7 ≈ 27.142857
    //            → 4 × 27.142857 = 108.571429 min, 20 mi
    //   rural:   drive = (2 × 20 / 55) × 60 = 480/11 ≈ 43.636364 → stopMinutes ≈ 53.636364
    //            → 1 × 53.636364 ≈ 53.636364 min, 20 mi
    //   accountMinutes ≈ 135 + 108.571429 + 53.636364 ≈ 297.207792 (fits 1920 spare → no van day)
    //   accountMiles = 50 → miles cost = 50 × $0.50 = $25 → incrementalPerStop = 25 / 10 = $2.50
    //   resized: ceil(297.207792 / 480) = 1 → $300 + $25 = $325 → 325 / 10 = $32.50
    const quote = priceLaneBidAccount({
      fleet: { ...FLEET_EMPTY_SPARE, vans: 5, currentUtilizationPct: 20 },
      account: {
        name: "Mixed bands",
        quotedRatePerStop: 5,
        targetMarginPct: 0,
        stopsPerDay: { core: 5, suburban: 4, rural: 1 },
        avgDistanceMiles: { core: 2, suburban: 5, rural: 20 },
        serviceMinutesPerStop: { core: 15, suburban: 10, rural: 10 },
      },
    });

    expect(quote.perBand[0]).toMatchObject({ band: "core", driveMinutes: 12, stopMinutes: 27, bandMinutes: 135, bandMiles: 10 });
    expect(quote.perBand[1].driveMinutes).toBeCloseTo(120 / 7, 6);
    expect(quote.perBand[1].bandMinutes).toBeCloseTo(4 * (10 + 120 / 7), 6);
    expect(quote.perBand[2].driveMinutes).toBeCloseTo(480 / 11, 6);
    expect(quote.totals.accountMinutes).toBeCloseTo(135 + 4 * (10 + 120 / 7) + 10 + 480 / 11, 6);
    expect(quote.totals.accountMiles).toBe(50);
    expect(quote.incrementalPerStop).toBe(2.5);
    expect(quote.resizedPerStop).toBe(32.5);
  });

  it("runs the portfolio aggregation guard: the combined resized basis flags quotes that look fine on incremental math", () => {
    // V5 — aggregate guard. Fleet: 2 vans, 480-min shifts, 68.75% utilization →
    //   spare = 960 × 0.3125 = EXACTLY 300 minutes: one account fits, two do not.
    //   Two identical accounts, core only: drive = (2 × 2 / 20) × 60 = 12 → stopMinutes = 18 + 12 = 30
    //   each: 10 stops × 30 = 300 minutes — exactly the spare capacity → 0 overflow minutes
    //   → incremental = 20 miles × $0.50 = $10 → $1.00/stop each.
    //   Combined: 600 minutes → overflow 300 → 1 extra van day; and the combined resized basis
    //   ceil(600 / 480) = 2 van days → $600 + (40 mi × $0.50) = $620 → 620 / 20 stops = $31.00/stop.
    //   (Two half-shifts do not add to one van day; the van-day quantum is why the average lies.)
    //   Averaging the per-account incrementals says $1.00 — the invalid figure.
    //   A $1.00 quote: $1.00 ≥ $1.00 own-incremental (looks fine) but $1.00 < $31.00 → FLAGGED.
    const fleet: LaneBidFleet = {
      vans: 2,
      shiftMinutesPerVan: 480,
      currentUtilizationPct: 68.75,
      loadedDriverCostPerDay: 200,
      vehicleAllInPerDay: 100,
      variableCostPerMile: 0.5,
    };
    const account = (name: string, quoted: number): LaneBidAccount => ({
      name,
      quotedRatePerStop: quoted,
      targetMarginPct: 0,
      stopsPerDay: { core: 10, suburban: 0, rural: 0 },
      avgDistanceMiles: { core: 2, suburban: 0, rural: 0 },
      serviceMinutesPerStop: { core: 18, suburban: 0, rural: 0 },
    });

    const result = lanebidAggregatePortfolio([account("A", 1), account("B", 1)], fleet);

    expect(result.combined.totalStops).toBe(20);
    expect(result.combined.combinedMinutes).toBeCloseTo(600, 6);
    expect(result.combined.combinedMiles).toBe(40);
    expect(result.combined.vansForPortfolio).toBe(2);
    expect(result.combined.combinedResizedPerStop).toBe(31);
    expect(result.averageOfIncrementalPerStops).toBe(1);
    expect(result.invalidBecause).toContain("1.00");
    expect(result.invalidBecause).toContain("31.00");
    for (const flag of result.flags) {
      expect(flag.incrementalPerStop).toBe(1);
      expect(flag.combinedResizedPerStop).toBe(31);
      expect(flag.flagged).toBe(true);
    }
    // Sanity: pricing each account alone gives the same $0.50 incremental the guard used.
    expect(priceLaneBidAccount({ fleet, account: account("A", 1) }).incrementalPerStop).toBe(1);
  });

  it("does NOT flag a quote that clears the combined resized basis", () => {
    // V6 — the guard's complement: same fleet and account shape as V5 (combined basis $31.00);
    // a $40.00 quote clears it, so no flag.
    const fleet: LaneBidFleet = {
      vans: 2,
      shiftMinutesPerVan: 480,
      currentUtilizationPct: 68.75,
      loadedDriverCostPerDay: 200,
      vehicleAllInPerDay: 100,
      variableCostPerMile: 0.5,
    };
    const result = lanebidAggregatePortfolio(
      [
        {
          name: "Well-priced",
          quotedRatePerStop: 40,
          targetMarginPct: 0,
          stopsPerDay: { core: 10, suburban: 0, rural: 0 },
          avgDistanceMiles: { core: 2, suburban: 0, rural: 0 },
          serviceMinutesPerStop: { core: 18, suburban: 0, rural: 0 },
        },
      ],
      fleet,
    );
    expect(result.combined.combinedResizedPerStop).toBe(31);
    expect(result.flags[0].flagged).toBe(false);
  });

  it("throws LaneBidInputError naming the field on every invalid input — no silent fallbacks", () => {
    const base: LaneBidInput = { fleet: FLEET_EMPTY_SPARE, account: coreOnlyAccount({ quotedRatePerStop: 5 }) };
    const expectError = (mutate: (input: LaneBidInput) => void, fieldPath: string) => {
      const input: LaneBidInput = JSON.parse(JSON.stringify(base));
      mutate(input);
      try {
        priceLaneBidAccount(input);
        throw new Error(`expected a throw for ${fieldPath}`);
      } catch (error) {
        expect(error).toBeInstanceOf(LaneBidInputError);
        const err = error as LaneBidInputError;
        expect(err.fieldPath).toBe(fieldPath);
        expect(err.message.length).toBeGreaterThan(10);
      }
    };

    expectError((i) => (i.fleet.vans = 0), "fleet.vans");
    expectError((i) => (i.fleet.vans = 1.5), "fleet.vans");
    expectError((i) => (i.fleet.shiftMinutesPerVan = 0), "fleet.shiftMinutesPerVan");
    expectError((i) => (i.fleet.currentUtilizationPct = -1), "fleet.currentUtilizationPct");
    expectError((i) => (i.fleet.currentUtilizationPct = 101), "fleet.currentUtilizationPct");
    expectError((i) => (i.fleet.loadedDriverCostPerDay = -200), "fleet.loadedDriverCostPerDay");
    expectError((i) => (i.fleet.vehicleAllInPerDay = -1), "fleet.vehicleAllInPerDay");
    expectError((i) => (i.fleet.variableCostPerMile = -0.5), "fleet.variableCostPerMile");
    expectError((i) => (i.account.name = "  "), "account.name");
    expectError((i) => (i.account.stopsPerDay.core = -1), "account.stopsPerDay.core");
    expectError((i) => (i.account.avgDistanceMiles.core = -2), "account.avgDistanceMiles.core");
    expectError((i) => (i.account.serviceMinutesPerStop.core = -15), "account.serviceMinutesPerStop.core");
    expectError((i) => (i.account.quotedRatePerStop = -5), "account.quotedRatePerStop");
    expectError((i) => (i.account.targetMarginPct = -10), "account.targetMarginPct");

    // Zero total stops across every band → nothing to price.
    const zeroStops: LaneBidInput = JSON.parse(JSON.stringify(base));
    zeroStops.account.stopsPerDay = { core: 0, suburban: 0, rural: 0 };
    expect(() => priceLaneBidAccount(zeroStops)).toThrow(/nothing to price/);

    // The portfolio guard validates too: an empty account list is an explicit failure.
    expect(() => lanebidAggregatePortfolio([], FLEET_EMPTY_SPARE)).toThrow(LaneBidInputError);
    expect(() => lanebidAggregatePortfolio([coreOnlyAccount()], { ...FLEET_EMPTY_SPARE, vans: 0 })).toThrow(
      /positive integer/,
    );
  });

  it("rounds every money output to cents and prices the shipped worked sample", () => {
    // Worked sample (the page's default): 4 vans, 480-min shifts, 60% utilization
    //   spare = 4 × 480 × 0.40 = 768 minutes.
    //   core: drive = (2 × 2.5 / 20) × 60 = 15 → stopMinutes 33 → 12 × 33 = 396 min, 30 mi
    //   suburban: drive = (2 × 6 / 35) × 60 ≈ 20.571429 → stopMinutes ≈ 32.571429 → 8 × ≈ 260.571429 min, 48 mi
    //   rural: drive = (2 × 18 / 55) × 60 ≈ 39.272727 → stopMinutes ≈ 49.272727 → 2 × ≈ 98.545455 min, 36 mi
    //   totalMinutes ≈ 755.116883 (fits 768 spare → no van day), miles = 114
    //   incremental = 114 × $0.55 = $62.70 → 62.70 / 22 = $2.85/stop
    //   resized: ceil(755.116883 / 480) = 2 van days → 2 × $340 = $680 + $62.70 = $742.70
    //   → 742.70 / 22 = $33.759… → $33.76/stop
    //   requiredRate @30% = 33.76 × 1.3 = $43.888 → $43.89; quoted $3.50 → DECLINE
    const quote = priceLaneBidAccount(DEFAULT_LANE_BID_INPUT);
    expect(quote.totals.totalStops).toBe(22);
    expect(quote.totals.accountMinutes).toBeCloseTo(755.116883, 5);
    expect(quote.totals.accountMiles).toBe(114);
    expect(quote.incrementalPerStop).toBe(2.85);
    expect(quote.resizedPerStop).toBe(33.76);
    expect(quote.misleadFactor).toBe(0.08);
    expect(quote.requiredRate).toBe(43.89);
    expect(quote.verdict).toBe("decline");
    for (const key of ["incrementalPerStop", "resizedPerStop", "requiredRate"] as const) {
      expect(round2(quote[key])).toBe(quote[key]);
    }
  });
});
