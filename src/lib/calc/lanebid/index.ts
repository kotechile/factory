/**
 * LaneBid engine entry points. Deterministic-only: no extraction layer sits in front of this
 * engine (the tool takes structured fleet/account fields), so there is nothing here to read a
 * document — the whole folder is fixture-testable offline.
 */
export {
  BANDS,
  DEFAULT_LANE_BID_INPUT,
  ENGINE_ID,
  ENGINE_VERSION,
  LANE_BID_SCENARIOS,
  SPEED_MPH,
  LaneBidInputError,
  lanebidAggregatePortfolio,
  priceLaneBidAccount,
  round2,
  validateAccount,
  validateFleet,
} from "./engine";
export type {
  LaneBidAccount,
  LaneBidBand,
  LaneBidBandRow,
  LaneBidFleet,
  LaneBidInput,
  LaneBidPortfolioFlag,
  LaneBidPortfolioResult,
  LaneBidQuote,
  LaneBidScenario,
  LaneBidVerdict,
} from "./engine";
