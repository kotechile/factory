import {
  type SelfEmployment2026Input,
  type SelfEmployment2026Output,
} from "@/lib/calc/selfEmployment2026";
import type { EinvoiceReport, VatIdCheck } from "@/lib/calc/einvoice";
import type { CsvAuditResult, WeightResolution } from "@/lib/calc/parcelaudit";
import type {
  ReconcileStripePayoutInput,
  StripeReconOutput,
} from "@/lib/calc/stripeRecon";
import type { WebMCPToolDefinition } from "./types";

/** name/description/JSON-Schema of a tool, without its runtime handler. */
export type WebMCPToolSummary = Pick<
  WebMCPToolDefinition,
  "name" | "description" | "parameters"
>;



/**
 * Routes a browser WebMCP tax tool through the metered /api/agent/calculate path so the
 * agent tier is metered (track("agent_query") + Stripe metered usage) instead of computing
 * purely client-side. This is a server-backed call: a failure surfaces an explicit error
 * (no silent client-side fallback).
 */
async function runMeteredAgentCalculation(
  toolName: string,
  params: SelfEmployment2026Input,
): Promise<SelfEmployment2026Output> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent calculation failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: SelfEmployment2026Output;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent calculation failed: invalid response");
  }
  return json.data;
}


/**
 * WebMCP tool: calculate_qbi_deduction
 * Evaluates 2026 Section 199A Qualified Business Income deduction under OBBBA (Pub. L. 119-21).
 */
export const calculateQbiDeductionTool: WebMCPToolDefinition<
  SelfEmployment2026Input,
  {
    qualifiedBusinessIncome: number;
    qbiRate: number;
    qbiDeduction: number;
    qbiTaxSavings: number;
    isSstb: boolean;
    qbiPhaseRatio: number;
    w2UbiaLimit: number;
    trapCheck: SelfEmployment2026Output["trapCheck"];
    taxableIncomeBeforeQbi: number;
    taxYear: number;
  }
> = {
  name: "calculate_qbi_deduction",
  description:
    "Calculates the exact 2026 Section 199A QBI deduction under enacted law (OBBBA Pub. L. 119-21 at 20% rate, Rev. Proc. 2025-32 thresholds $201,750/$403,500, and SSTB/W-2/UBIA limits).",
  parameters: {
    type: "object",
    properties: {
      grossIncome: {
        type: "number",
        description: "Gross Schedule C / 1099 revenue.",
      },
      businessExpenses: {
        type: "number",
        description: "Deductible business expenses.",
      },
      filingStatus: {
        type: "string",
        description: "Filing status: 'single', 'married_filing_jointly', 'married_filing_separately', 'head_of_household'.",
        enum: ["single", "married_filing_jointly", "married_filing_separately", "head_of_household"],
      },
      isSstb: {
        type: "boolean",
        description: "Whether the business is a Specified Service Trade or Business (law, health, consulting, financial services, etc.).",
      },
      w2WagesPaidByBusiness: {
        type: "number",
        description: "W-2 wages paid by the business to employees for W-2/UBIA limitation.",
      },
      ubia: {
        type: "number",
        description: "Unadjusted basis immediately after acquisition of qualified business property.",
      },
      w2Wages: {
        type: "number",
        description: "Individual's outside W-2 wages.",
      },
      retirementContributions: {
        type: "number",
        description: "Deductible SEP-IRA / Solo 401(k) contributions.",
      },
      sehi: {
        type: "number",
        description: "Self-employed health insurance deduction.",
      },
      otherTaxableIncome: {
        type: "number",
        description: "Other taxable income impacting overall taxable income threshold.",
      },
    },
    required: ["grossIncome"],
  },
  handler: async (params: SelfEmployment2026Input) => {
    const result = await runMeteredAgentCalculation("calculate_qbi_deduction", params);
    return {
      qualifiedBusinessIncome: result.qualifiedBusinessIncome,
      qbiRate: result.qbiRate,
      qbiDeduction: result.qbiDeduction,
      qbiTaxSavings: result.qbiTaxSavings,
      isSstb: result.isSstb,
      qbiPhaseRatio: result.qbiPhaseRatio,
      w2UbiaLimit: result.w2UbiaLimit,
      trapCheck: result.trapCheck,
      taxableIncomeBeforeQbi: result.taxableIncomeBeforeQbi,
      taxYear: result.taxYear,
    };
  },
};

/**
 * WebMCP tool: calculate_quarterly_estimate
 * Computes 2026 SE tax, income tax, and quarterly estimated tax payments (including Q3 Sept 15 deadline).
 */
export const calculateQuarterlyEstimateTool: WebMCPToolDefinition<
  SelfEmployment2026Input,
  {
    netBusinessProfit: number;
    totalSelfEmploymentTax: number;
    federalIncomeTax: number;
    totalTaxLiability: number;
    overallEffectiveRate: number;
    estimatedPayments: SelfEmployment2026Output["estimatedPayments"];
    scorecard: SelfEmployment2026Output["scorecard"];
    taxYear: number;
  }
> = {
  name: "calculate_quarterly_estimate",
  description:
    "Computes 2026 self-employment tax, progressive income tax, and quarterly estimated tax installments with safe-harbor protection (highlighting Q3 Sept 15 deadline).",
  parameters: {
    type: "object",
    properties: {
      grossIncome: {
        type: "number",
        description: "Gross Schedule C / 1099 revenue.",
      },
      businessExpenses: {
        type: "number",
        description: "Deductible business expenses.",
      },
      filingStatus: {
        type: "string",
        description: "Filing status: 'single', 'married_filing_jointly', 'married_filing_separately', 'head_of_household'.",
        enum: ["single", "married_filing_jointly", "married_filing_separately", "head_of_household"],
      },
      priorYearAgi: {
        type: "number",
        description: "2025 Prior-year Adjusted Gross Income (AGI) for safe-harbor calculation.",
      },
      priorYearTax: {
        type: "number",
        description: "2025 Prior-year total tax liability for safe-harbor rule (100% or 110%).",
      },
      w2Wages: {
        type: "number",
        description: "W-2 wages received (reduces available Social Security $184,500 wage base).",
      },
      age: {
        type: "number",
        description: "Age of taxpayer (evaluates $6,000 OBBBA senior deduction if 65+).",
      },
      isTippedOccupation: {
        type: "boolean",
        description: "Flag for tipped occupation under OBBBA 'No Tax on Tips'.",
      },
      qualifiedTips: {
        type: "number",
        description: "Qualified tips eligible for up to $25k deduction.",
      },
    },
    required: ["grossIncome"],
  },
  handler: async (params: SelfEmployment2026Input) => {
    const result = await runMeteredAgentCalculation("calculate_quarterly_estimate", params);
    return {
      netBusinessProfit: result.netBusinessProfit,
      totalSelfEmploymentTax: result.totalSelfEmploymentTax,
      federalIncomeTax: result.federalIncomeTax,
      totalTaxLiability: result.totalTaxLiability,
      overallEffectiveRate: result.overallEffectiveRate,
      estimatedPayments: result.estimatedPayments,
      scorecard: result.scorecard,
      taxYear: result.taxYear,
    };
  },
};

/**
 * Registers a WebMCP tool on navigator.modelContext in browser runtime.
 */
export function registerWebMCPTool<
  TInput = Record<string, unknown>,
  TOutput = unknown,
>(tool: WebMCPToolDefinition<TInput, TOutput>): boolean {
  if (typeof window === "undefined" || !navigator.modelContext?.registerTool) {
    return false;
  }

  try {
    navigator.modelContext.registerTool({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      handler: async (params: Record<string, unknown>) => {
        return await tool.handler(params as TInput);
      },
    });
    return true;
  } catch (error) {
    console.error(`Failed to register WebMCP tool: ${tool.name}`, error);
    return false;
  }
}



/**
 * LedgerLink WebMCP tool: reconcile_stripe_payout
 * Decomposes a netted Stripe payout into GL journal lines that sum to the payout
 * net exactly. Routes through the metered /api/agent/calculate path.
 */
async function runLedgerlinkAgentCalculation(
  params: ReconcileStripePayoutInput,
): Promise<StripeReconOutput> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": "reconcile_stripe_payout",
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent calculation failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: StripeReconOutput;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent calculation failed: invalid response");
  }
  return json.data;
}

export const reconcileStripePayoutTool: WebMCPToolDefinition<
  ReconcileStripePayoutInput,
  StripeReconOutput
> = {
  name: "reconcile_stripe_payout",
  description:
    "Reconciles a netted Stripe payout into categorized GL journal lines that sum to the payout net exactly (Σ net == payout.amount). Accepts a customer read-only Stripe restricted key or a pasted Stripe JSON export; never uses the factory account.",
  parameters: {
    type: "object",
    properties: {
      account_id: {
        type: "string",
        description: "Stripe account id whose payout is being reconciled.",
      },
      period: {
        type: "string",
        description:
          "Payout period, e.g. '2026-08' or a Stripe created range 'start:end'.",
      },
      payout_id: {
        type: "string",
        description: "Optional specific Stripe payout id to reconcile.",
      },
      stripe_restricted_key: {
        type: "string",
        description:
          "Customer read-only Stripe restricted key (rk_…). Required unless export_json is supplied.",
      },
      export_json: {
        type: "string",
        description:
          "Pasted/uploaded Stripe JSON export (payout + balance_transactions). Required unless stripe_restricted_key is supplied.",
      },
    },
    required: ["account_id", "period"],
  },
  handler: async (params: ReconcileStripePayoutInput) => {
    return await runLedgerlinkAgentCalculation(params);
  },
};

/**
 * FacturGate (EU e-invoice) tools. Like LedgerLink these are server-backed metered calls: the
 * browser tool posts to /api/agent/calculate, which runs the deterministic engine, records the
 * agent_query event and reports metered usage. A failure surfaces an explicit error — there is no
 * client-side fallback that would hide a rejection.
 */
async function runFacturgateAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface ValidateEinvoiceParams {
  /** An existing CII / UBL 2.1 document to validate as-is. */
  xml?: string;
  /** Canonical invoice model as a JSON string: { seller, buyer, invoice }. */
  invoice?: string;
  target_country?: string;
  target_format?: string;
}

export interface ConvertInvoiceToFacturxParams {
  /** Canonical invoice model as a JSON string: { seller, buyer, invoice }. */
  invoice: string;
  target_country?: string;
  target_format?: string;
}

export interface CheckEuVatIdParams {
  vat_id: string;
  country: string;
}

export const validateEinvoiceTool: WebMCPToolDefinition<ValidateEinvoiceParams, EinvoiceReport> = {
  name: "validate_einvoice",
  description:
    "Pre-send compliance gate for EU e-invoices (EN 16931 + CIUS-FR): returns the exact findings (rule id, severity, field path, fix) with blocking vs advisory severity, a 0-100 readiness score, and the totals reconciliation with the drift delta. Accepts a canonical invoice model or an existing CII/UBL 2.1 document. No rule is reported as passing unless it is implemented (see coverage).",
  parameters: {
    type: "object",
    properties: {
      xml: {
        type: "string",
        description:
          "An existing CII (CrossIndustryInvoice) or UBL 2.1 Invoice document to validate as-is. Supply this or `invoice`.",
      },
      invoice: {
        type: "string",
        description:
          "Canonical invoice model as a JSON string: { seller, buyer, invoice, targetFormat, targetCountry }.",
      },
      target_country: {
        type: "string",
        description:
          "Rule set / rounding regime to validate against. Defaults to FR (CIUS-FR overlay).",
        enum: ["FR", "PL", "BE", "DE"],
      },
      target_format: {
        type: "string",
        description: "Artifact the document is destined for. Defaults to facturx.",
        enum: ["facturx", "cii", "ubl"],
      },
    },
    required: [],
  },
  handler: (params) => runFacturgateAgentCall<EinvoiceReport>("validate_einvoice", params),
};

export const convertInvoiceToFacturxTool: WebMCPToolDefinition<
  ConvertInvoiceToFacturxParams,
  EinvoiceReport
> = {
  name: "convert_invoice_to_facturx",
  description:
    "Converts a canonical invoice model into a compliant artifact at the EN 16931 profile (CII/Factur-X body or UBL 2.1 with the Peppol BIS 3.0 ProfileID), returning the corrected XML, the change list (every finding with its rule id and fix) and the reconciled totals. Refuses to emit a document that has blocking findings or an unmappable field.",
  parameters: {
    type: "object",
    properties: {
      invoice: {
        type: "string",
        description:
          "Canonical invoice model as a JSON string: { seller, buyer, invoice, targetFormat, targetCountry }.",
      },
      target_country: {
        type: "string",
        description: "Rule set / rounding regime for the emitted document. Defaults to FR.",
        enum: ["FR", "PL", "BE", "DE"],
      },
      target_format: {
        type: "string",
        description: "facturx (default, CII at EN 16931), cii (standalone CII) or ubl (UBL 2.1).",
        enum: ["facturx", "cii", "ubl"],
      },
    },
    required: ["invoice"],
  },
  handler: (params) => runFacturgateAgentCall<EinvoiceReport>("convert_invoice_to_facturx", params),
};

export const checkEuVatIdTool: WebMCPToolDefinition<CheckEuVatIdParams, VatIdCheck> = {
  name: "check_eu_vat_id",
  description:
    "Checks an EU VAT identifier offline: national format and (where implemented) the published checksum — FR VAT-key formula, DE MOD 11,10, BE mod 97, PL NIP, NL mod 11, IT Luhn. Reports formatValid/checksumValid explicitly and never claims a VIES status it did not query. An unknown country is a failure, not a pass.",
  parameters: {
    type: "object",
    properties: {
      vat_id: {
        type: "string",
        description: "The VAT identifier as written, e.g. 'FR83404833048' or 'BE 0123.456.749'.",
      },
      country: {
        type: "string",
        description: "ISO 3166-1 alpha-2 country code of the identifier (e.g. FR, DE, BE, PL, NL).",
      },
    },
    required: ["vat_id", "country"],
  },
  handler: (params) => runFacturgateAgentCall<VatIdCheck>("check_eu_vat_id", params),
};

/**
 * ParcelProof (carrier invoice audit) tools. Server-backed and metered like LedgerLink/FacturGate:
 * the browser tool posts to /api/agent/calculate so the deterministic engine runs in-process on the
 * server, the agent_query event is recorded and metered usage is reported. A failure surfaces an
 * explicit error carrying the rule id — there is no client-side fallback.
 */
async function runParcelproofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface AuditCarrierInvoiceParams {
  /** Shipment records CSV: order_id,tracking,carrier,service,ship_date,length,width,height,actual_weight_lb,zone,… */
  shipment_records: string;
  /** Carrier invoice lines CSV: tracking,invoice_date,carrier,service,billed_weight_lb,zone,base_charge_usd,surcharges,total_usd */
  invoice_lines: string;
  /** Optional contract rate card CSV: carrier,service,zone,min_weight_lb,max_weight_lb,rate_usd */
  rate_card?: string;
  /** "Today" for the dispute clock, ISO 8601. Defaults to the server's UTC date when omitted. */
  as_of_date?: string;
  /** Optional carrier filter (ups | fedex | usps); other lines are reported out-of-scope, not skipped. */
  carrier?: string;
  /**
   * Optional pricing basis when no rate card is supplied. `observed-bracket` prices a line from the
   * charge the carrier itself billed for that whole-pound weight in the same carrier/service/zone lane
   * on the same invoice — an observation, never an interpolated rate.
   */
  pricing_basis?: "contract-rate-card" | "observed-bracket";
}

export interface ComputeBillableWeightParams {
  carrier: string;
  service: string;
  /** ISO 8601 ship date — the divisor depends on it (USPS 166 → 139 on 2026-07-12). */
  ship_date: string;
  length: number;
  width: number;
  height: number;
  actual_weight_lb: number;
}

export const auditCarrierInvoiceTool: WebMCPToolDefinition<
  AuditCarrierInvoiceParams,
  CsvAuditResult
> = {
  name: "audit_carrier_invoice",
  description:
    "Audits a UPS/FedEx/USPS parcel invoice against the shipment records behind it: recomputes billable weight per line from the carrier × service × ship-date divisor (USPS 166 → 139 on 2026-07-12) with the round-up rule and cubic-inch thresholds, re-evaluates accessorial eligibility (AHS-Dimension, AHS-Weight, oversize, residential, address correction) naming the trigger that failed, checks the service-commitment refund and the per-line dispute window (UPS ≈30 / FedEx ≈21 days), and returns a per-line recovery ledger plus a dispute CSV. A line whose amount cannot be proven is reported unverifiable, never guessed.",
  parameters: {
    type: "object",
    properties: {
      shipment_records: {
        type: "string",
        description:
          "Shipment records as CSV text: order_id,tracking,carrier,service,ship_date,length,width,height,actual_weight_lb,zone,declared_value_usd,residential,address_correction,promised_date,delivered_at",
      },
      invoice_lines: {
        type: "string",
        description:
          "Carrier invoice lines as CSV text: tracking,invoice_date,carrier,service,billed_weight_lb,zone,base_charge_usd,surcharges,total_usd (surcharges as code:amount pairs separated by ';').",
      },
      rate_card: {
        type: "string",
        description:
          "Your contract rate card as CSV text: carrier,service,zone,min_weight_lb,max_weight_lb,rate_usd. Omit it and every line is reported unverifiable-rate (the weight proof still holds) instead of being priced from a guessed rate.",
      },
      as_of_date: {
        type: "string",
        description:
          "ISO 8601 date used as 'today' for the dispute clock and money-back windows. Defaults to the server's UTC date.",
      },
      carrier: {
        type: "string",
        description: "Optional carrier filter.",
        enum: ["ups", "fedex", "usps"],
      },
      pricing_basis: {
        type: "string",
        description:
          "Only used when no rate card is supplied. Omit it and no line is priced. 'observed-bracket' prices each line from the charge the carrier itself billed for the same whole-pound weight in the same carrier/service/zone lane on the same invoice — an observation, never an interpolated rate; a lane with no homogeneous observation stays unpriced.",
        enum: ["contract-rate-card", "observed-bracket"],
      },
    },
    required: ["shipment_records", "invoice_lines"],
  },
  handler: (params) => runParcelproofAgentCall<CsvAuditResult>("audit_carrier_invoice", params),
};

export const computeBillableWeightTool: WebMCPToolDefinition<
  ComputeBillableWeightParams,
  WeightResolution
> = {
  name: "compute_billable_weight",
  description:
    "Computes the billable weight a UPS/FedEx/USPS domestic parcel shipment incurs: max(actual, ceil(L)×ceil(W)×ceil(H)/divisor) with the divisor resolved by carrier × service × ship date (USPS 166 before 2026-07-12, then 139; UPS/FedEx 139) and the carrier's cubic-inch threshold applied (FedEx Ground / USPS: only above 1,728 cu in). Returns the divisor used, whether dimensional weight applied, the rounded dimensions and the billing basis. Use it to quote landed cost correctly; an unmapped service or an out-of-range ship date is an explicit error, never a default divisor.",
  parameters: {
    type: "object",
    properties: {
      carrier: {
        type: "string",
        description: "Carrier the parcel ships on.",
        enum: ["ups", "fedex", "usps"],
      },
      service: {
        type: "string",
        description: "Service level, which selects the divisor table entry.",
        enum: [
          "ups_ground",
          "ups_air",
          "ups_express_saver",
          "fedex_ground",
          "fedex_home_delivery",
          "fedex_express",
          "usps_ground_advantage",
          "usps_priority_mail",
          "usps_priority_mail_express",
          "usps_parcel_select",
        ],
      },
      ship_date: {
        type: "string",
        description: "ISO 8601 ship date (YYYY-MM-DD): the divisor in force depends on it.",
      },
      length: { type: "number", description: "Package length in inches (fractions round up)." },
      width: { type: "number", description: "Package width in inches (fractions round up)." },
      height: { type: "number", description: "Package height in inches (fractions round up)." },
      actual_weight_lb: { type: "number", description: "Scale weight in pounds." },
    },
    required: ["carrier", "service", "ship_date", "length", "width", "height", "actual_weight_lb"],
  },
  handler: (params) => runParcelproofAgentCall<WeightResolution>("compute_billable_weight", params),
};

/**
 * CaseProof (buyer-side warehouse-automation case audit) tools. Server-backed and metered like the
 * others: the browser tool posts the case to /api/agent/calculate, which validates it, runs the
 * deterministic engine in-process, records the agent_query event and reports metered usage. A case
 * the engine cannot audit comes back as an explicit error carrying the rule id — there is no
 * client-side fallback and no partially-audited case.
 */
async function runCaseProofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface CaseProofAgentParams {
  /**
   * The case as a JSON string: `{ baseline, finance, options[], label?, quoteCsv? }`. The shape is
   * documented in `src/lib/calc/caseproof/types.ts`; an unreadable case is an explicit error naming
   * the field, never a default.
   */
  case: string;
}

export const auditAutomationCaseTool: WebMCPToolDefinition<CaseProofAgentParams, unknown> = {
  name: "audit_automation_case",
  description:
    "Audits a warehouse-automation business case from the buyer's side: re-runs the vendor's own quoted numbers through the same engine as the buyer's, prices labour at the fully loaded rate (payroll burden, benefits, overtime premium, turnover replacement), adds the cost lines a quote omits (integration, facility work, maintenance, training, ramp and downtime at the contracted availability), applies §179 then bonus depreciation by tax year, and returns payback in months, IRR, NPV at the hurdle rate, the break-even of every assumption the case depends on, the inputs that moved the vendor's number, and the ranked list to confirm in writing. A cost line the case does not state is reported unstated and blocks a pass verdict — nothing is defaulted.",
  parameters: {
    type: "object",
    properties: {
      case: {
        type: "string",
        description:
          "The case as a JSON string: { baseline: { ordersPerDay, linesPerOrder, operatingDaysPerYear, shifts, staffByFunction[], hourlyWage, paidHoursPerFtePerYear, payrollBurdenPct?, benefitsPct?, overtimeHoursPerWeek?, turnoverPct?, costPerHireCents?, errorRatePct?, costPerErrorCents?, peakFactor?, vendorAssumedHourlyRate? }, finance: { horizonYears, hurdleRatePct, taxRatePct, inServiceTaxYear, section179ElectionCents?, financingRatePct?, financingMonths? }, options: [{ id, vendor, model: capex|lease|raas, capex?, lease?, raas?, integrationCostCents?, facilityCostCents?, trainingCostCents?, softwareAnnualCents?, maintenancePctOfCapex?, maintenanceAnnualCents?, labourImpact: { fteRemoved, disposition: cash_out|redeploy, rampMonths }, errorReductionPct?, throughputClaim?: { picksPerHour, basis, availabilityPct? }, vendorClaim?, quoteCsv? }] }. Money is integer cents; percentages are percentage points.",
      },
    },
    required: ["case"],
  },
  handler: (params) => runCaseProofAgentCall<unknown>("audit_automation_case", params),
};

export const compareAutomationBidsTool: WebMCPToolDefinition<CaseProofAgentParams, unknown> = {
  name: "compare_automation_bids",
  description:
    "Normalizes 2–3 competing warehouse-automation bids onto one after-tax cash model — a capex purchase, a lease and a per-unit subscription can be ranked side by side — and returns the NPV ranking at the buyer's hurdle rate, the cost per order and per line for each bid, the point at which the ranking flips as the peak-season premium, the maintenance load or the hurdle rate moves, and the sensitivity grid (volume −10/−20/−30%, capex +15%, maintenance +25%). A ranking that flips inside a scenario is reported as such.",
  parameters: {
    type: "object",
    properties: {
      case: {
        type: "string",
        description:
          "The case as a JSON string with 2 or 3 bids in `options` (same shape as audit_automation_case). Each bid may carry the vendor's quote line items as CSV in `quoteCsv`.",
      },
    },
    required: ["case"],
  },
  handler: (params) => runCaseProofAgentCall<unknown>("compare_automation_bids", params),
};

export const afterTaxPaybackTool: WebMCPToolDefinition<CaseProofAgentParams, unknown> = {
  name: "after_tax_payback",
  description:
    "The after-tax payback primitive for one automation bid: payback in months measured from the t=0 outlay, NPV at the buyer's hurdle rate, IRR, the upfront outlay, and the depreciation schedule by tax year (§179 with its phase-out, then bonus depreciation, then straight-line). Use it when you only need the tax timing and the payback, not the full assumption audit.",
  parameters: {
    type: "object",
    properties: {
      case: {
        type: "string",
        description:
          "The case as a JSON string with exactly one bid in `options`; the first bid is used (same shape as audit_automation_case).",
      },
    },
    required: ["case"],
  },
  handler: (params) => runCaseProofAgentCall<unknown>("after_tax_payback", params),
};

/**
 * SpendProof (AI provider invoice ↔ tagged-usage reconciliation) tool.
 *
 * Server-backed and metered like the others, but this one is the factory's FIRST LLM/parse-backed
 * tool: the invoice arrives as a document and the extraction layer in front of the engine reads it
 * into the declared field set. That layer needs a model key and a document-parse key from the deploy
 * env; with neither present the call fails loudly (503) instead of arriving as a fabricated field or
 * a degraded substitute (rule 5). No number in the report comes from the model.
 */
async function runSpendProofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface ReconcileAiInvoiceParams {
  /**
   * The provider invoice, as the document text (PDF text layer, HTML or CSV export). The extraction
   * layer reads it into the declared field set {provider, period, service, model, quantity,
   * unit_price, amount, sku}; every field is labelled extracted/unreadable/unstated.
   */
  invoice: string;
  /** Your tagged-usage ledger as CSV text: bucket,service,model,sku,quantity,timestamp */
  ledger: string;
  /** Optional reconciliation tolerance in basis points of the invoice total (default 50 = 0.5%). */
  tolerance_bps?: number;
}

export const reconcileAiInvoiceTool: WebMCPToolDefinition<ReconcileAiInvoiceParams, unknown> = {
  name: "reconcile_ai_invoice",
  description:
    "Reconciles an AI provider invoice against the organization's own tagged-usage ledger: every line is recomputed from the ledger at the rate the invoice ITSELF declares, each variance is classified as rounding, a period-boundary overlap, missing or late usage, untagged spend or a mid-period rate change, and a clean close is withheld whenever a bucket does not reconcile or usage carries no tag. The invoice document is read as DECLARED fields only (a model may read the document; no number in the report comes from it) — a field it is unsure of, or an unreadable region, blocks the verdict instead of being estimated.",
  parameters: {
    type: "object",
    properties: {
      invoice: {
        type: "string",
        description:
          "The provider invoice as document text (PDF text layer, HTML or CSV export). Read into the declared field set {provider, period, service, model, quantity, unit_price, amount, sku}; every field is labelled extracted/unreadable/unstated and a non-extracted field withholds the verdict.",
      },
      ledger: {
        type: "string",
        description:
          "Your tagged-usage ledger as CSV text: bucket,service,model,sku,quantity,timestamp. A blank bucket is the unattributed case and blocks a clean close rather than being dropped.",
      },
      tolerance_bps: {
        type: "number",
        description:
          "Reconciliation tolerance in basis points of the invoice total. Defaults to 50 (0.5%), the practitioner threshold this product publishes.",
      },
    },
    required: ["invoice", "ledger"],
  },
  handler: (params) => runSpendProofAgentCall<unknown>("reconcile_ai_invoice", params),
};

async function runRatchetProofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface AuditDemandBillingParams {
  /** The meter export: `meter_id,interval_start_utc,kw` CSV, a wide export, or Green Button XML. */
  interval: string;
  /** The declared tariff clause set as JSON, or the tariff's document text for the extraction path. */
  tariff: string;
  /** The bills as CSV, or the bills' document text for the extraction path. */
  bills: string;
  /** Prior months' peaks, most recent first, ending at the month before the interval data begins. */
  seed_history?: { month: string; peak_kw: number }[];
}

export const auditDemandBillingTool: WebMCPToolDefinition<AuditDemandBillingParams, unknown> = {
  name: "audit_demand_billing",
  description:
    "Reconstructs a commercial electric account's billed demand from its own interval data and the filed tariff, and prices the ratchet: every meter aligned onto one grid and summed per coincident interval (a site peak exists only in the sum), the peak searched only in the days and hours the tariff bills, then billed = max(month peak, ratchet % × the highest peak in an explicit lookback, contract minimum). Returns the per-month variance against the printed bill, the interval that set the floor with the loads that stacked into it, the carry-over dollars, and the saving from shaving that interval. Every figure is computed by the deterministic engine; a document reader may fill DECLARED fields only, and an unreadable or unstated clause blocks that month rather than being defaulted.",
  parameters: {
    type: "object",
    properties: {
      interval: {
        type: "string",
        description:
          "The meter export as CSV (meter_id,interval_start_utc,kw), a wide export (# meters/# start/# interval_minutes), or Green Button XML. Derived demand must be an integer number of milli-kW internally; mixed 15/30-minute granularity and any gap are refused, never interpolated.",
      },
      tariff: {
        type: "string",
        description:
          "The tariff clause set as JSON ({ field: { value, provenance, page, quote } }), or the tariff's document text for the extraction path. A clause that is not 'extracted' blocks the month it affects.",
      },
      bills: {
        type: "string",
        description:
          "The bills as CSV (month,period_start,period_end,printed_billed_demand_kw,printed_demand_rate_usd_per_kw,printed_ratchet_line) or the bills' document text. The printed billed demand is the evidence under audit and is never derived from the tariff.",
      },
      seed_history: {
        type: "array",
        description:
          "Prior months' peaks, most recent first, ending at the month before the interval data begins: [{ month: 'YYYY-MM', peak_kw: number }]. A short or gapped history blocks the month it cannot price.",
        items: { type: "object" },
      },
    },
    required: ["interval", "tariff", "bills"],
  },
  handler: (params) => runRatchetProofAgentCall<unknown>("audit_demand_billing", params),
};

async function runClaimProofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface AuditWarrantyRemittanceParams {
  /** The vendored schedule to audit against, e.g. "truemfg@2022-06". */
  schedule: string;
  /** The filed claim: declared-fields JSON, or the claim document's text for the extraction path. */
  claim: string;
  /** The payment: declared-fields JSON, or the remittance / payment-advice document's text. */
  remittance: string;
}

export const auditWarrantyRemittanceTool: WebMCPToolDefinition<
  AuditWarrantyRemittanceParams,
  unknown
> = {
  name: "audit_warranty_remittance",
  description:
    "Audits a manufacturer warranty labour claim against the vendored, version-stamped payment schedule: re-derives the allowed hours per repair code (with the multiple-repair increment and the travel rule) and the per-claim fee caps, then compares each line (labour, parts, fees, travel) against what the remittance actually paid, returning per-line variance with the schedule version and page cited, the blocked-line count, a stale-schedule flag and a resubmission summary. The claim and remittance are read as DECLARED fields only — a repair code outside the schedule table is reported unstated and blocks the line, and no number in the report comes from a model.",
  parameters: {
    type: "object",
    properties: {
      schedule: {
        type: "string",
        description:
          "The vendored schedule slug to audit against (e.g. \"truemfg@2022-06\"). An unknown slug is an explicit 400, never a default.",
      },
      claim: {
        type: "string",
        description:
          "The filed claim: declared-fields JSON ({ claimId: {value,provenance}, model, serial, serviceDate, laborRateCentsPerHour, repairs[], partsCents, travel, fees, ... } — money in integer cents, time in tenths of an hour) or the claim document's text for the extraction path.",
      },
      remittance: {
        type: "string",
        description:
          "The payment: declared-fields JSON ({ payment: { laborCents, partsCents, travelCents, fees } }) or the remittance / payment-advice document's text. The paid amounts are the evidence under audit and are never derived.",
      },
    },
    required: ["schedule", "claim", "remittance"],
  },
  handler: (params) => runClaimProofAgentCall<unknown>("audit_warranty_remittance", params),
};

async function runFfrProofAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface AuditFederalFinancialReportParams {
  /**
   * The full composite as a JSON string: { report, awardTerms, drawdown, glCsv, budgetCsv,
   * priorReport? } — money in integer cents, percentages in basis points. The GL export and
   * approved budget are CSV text parsed deterministically; only the award terms and drawdown
   * statement are read by the extraction layer on the document path.
   */
  declared: string;
}

export const auditFederalFinancialReportTool: WebMCPToolDefinition<
  AuditFederalFinancialReportParams,
  unknown
> = {
  name: "audit_federal_financial_report",
  description:
    "Runs the SF-425 Federal Financial Report pre-flight: cross-foots the four published line identities (10c = 10a − 10b, 10g = 10e + 10f, 10h = 10d − 10g, 10k = 10i − 10j), reconciles 10a/10b to the federal payment system's drawdown statement to the cent, tests the recipient match and the final-report zero rules, checks the budget variance against the prior-approval threshold the award's own terms state (unstated when they do not), and catches period-vs-cumulative and double-counted dollars — every finding with its form line and source page. The award terms and drawdown statement are read as DECLARED fields only — a field the terms do not state blocks the check that depends on it, and no number in the report comes from a model. Nothing is filed or certified for the recipient.",
  parameters: {
    type: "object",
    properties: {
      declared: {
        type: "string",
        description:
          "The full composite as a JSON string: { report: { cashReceiptsCents, cashDisbursementsCents, cashOnHandCents, totalFederalAwardCents, federalExpendituresCents, unliquidatedObligationsCents, federalShareCents, unobligatedBalanceCents, requiredRecipientShareCents, recipientShareProvidedCents, remainingRecipientShareCents, periodEnd, isFinal }, awardTerms: { awardId, authorizedFederalAmountCents, periodOfPerformance:{start,end}, requiredMatchPercentBps, reportingFrequency, priorApprovalThresholdBps, agencyLineInstructions } (each field { value, provenance, page, quote }), drawdown: { totalReceiptsCents, totalDisbursementsCents, subaccounts[] }, glCsv: 'category,actual_usd…', budgetCsv: 'category,approved_usd…', priorReport?: <report> }. Money is integer cents; percentages are integer basis points.",
      },
    },
    required: ["declared"],
  },
  handler: (params) => runFfrProofAgentCall<unknown>("audit_federal_financial_report", params),
};

/**
 * LaneBid (last-mile cost-per-stop pricing) tools. Deterministic-only: the engine takes structured
 * fleet/account fields, so there is no extraction layer. Server-backed and metered like the others:
 * the browser tool posts to /api/agent/calculate, which runs the deterministic engine in-process,
 * records the agent_query event and reports metered usage. An invalid field is an explicit 400
 * carrying the rule id — there is no client-side fallback.
 */
async function runLaneBidAgentCall<TResult>(toolName: string, params: unknown): Promise<TResult> {
  const response = await fetch("/api/agent/calculate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webmcp-tool": toolName,
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Agent call failed (${response.status}): ${text}`);
  }
  const json = (await response.json()) as {
    success?: boolean;
    data?: TResult;
    error?: string;
  };
  if (!json?.success || !json?.data) {
    throw new Error(json?.error || "Agent call failed: invalid response");
  }
  return json.data;
}

export interface PriceNewAccountParams {
  /**
   * The fleet: { vans, shiftMinutesPerVan, currentUtilizationPct (0–100), loadedDriverCostPerDay,
   * vehicleAllInPerDay, variableCostPerMile } — costs in USD per day / per mile.
   */
  fleet: {
    vans: number;
    shiftMinutesPerVan: number;
    currentUtilizationPct: number;
    loadedDriverCostPerDay: number;
    vehicleAllInPerDay: number;
    variableCostPerMile: number;
  };
  /**
   * The account: { name, quotedRatePerStop, targetMarginPct, stopsPerDay, avgDistanceMiles,
   * serviceMinutesPerStop } — the three band records keyed core/suburban/rural.
   */
  account: {
    name: string;
    quotedRatePerStop: number;
    targetMarginPct: number;
    stopsPerDay: { core: number; suburban: number; rural: number };
    avgDistanceMiles: { core: number; suburban: number; rural: number };
    serviceMinutesPerStop: { core: number; suburban: number; rural: number };
  };
}

export const priceNewAccountTool: WebMCPToolDefinition<PriceNewAccountParams, unknown> = {
  name: "price_new_account",
  description:
    "Prices a new shipper account for a small last-mile fleet on both cost bases: the incremental cost of adding the account's stops to the fleet as it runs today (spare capacity first at the per-mile cost only, a full van day for every shift's worth of overflow minutes) and the fleet-resized cost of the vans the account itself needs. Returns both per-stop figures, the mislead factor between them, the margin-adjusted required rate, an accept/decline verdict decided on the resized basis, and the per-band breakdown (core/suburban/rural at the fixed speed table). Deterministic — no model.",
  parameters: {
    type: "object",
    properties: {
      fleet: {
        type: "object",
        description:
          "The fleet: { vans, shiftMinutesPerVan, currentUtilizationPct (0–100), loadedDriverCostPerDay, vehicleAllInPerDay, variableCostPerMile } — money in USD per van per day, mileage in USD per mile.",
      },
      account: {
        type: "object",
        description:
          "The account: { name, quotedRatePerStop, targetMarginPct, stopsPerDay, avgDistanceMiles, serviceMinutesPerStop } — the three band records keyed core/suburban/rural; distances in miles, times in minutes per stop.",
      },
    },
    required: ["fleet", "account"],
  },
  handler: (params) => runLaneBidAgentCall<unknown>("price_new_account", params),
};

export interface AggregatePortfolioQuotesParams {
  /** The same `fleet` object as price_new_account. */
  fleet: PriceNewAccountParams["fleet"];
  /** Two or more accounts, each shaped like price_new_account's `account`. */
  accounts: PriceNewAccountParams["account"][];
}

export const aggregatePortfolioQuotesTool: WebMCPToolDefinition<AggregatePortfolioQuotesParams, unknown> = {
  name: "aggregate_portfolio_quotes",
  description:
    "The portfolio aggregation guard for LaneBid: computes the combined fleet-resized per-stop over all accounts' combined stops, minutes and miles — never the average of the per-account incremental figures (van days are consumed in whole shifts, so the average of the parts is invalid) — and flags any account whose quoted rate sits at or above its own incremental per-stop but below the combined resized basis: a quote that looks acceptable on fixed-fleet marginal math but loses money once the fleet is resized. Deterministic — no model.",
  parameters: {
    type: "object",
    properties: {
      fleet: {
        type: "object",
        description: "The fleet (same shape as price_new_account).",
      },
      accounts: {
        type: "array",
        description:
          "The accounts to guard, each shaped like price_new_account's `account` (name, quotedRatePerStop, targetMarginPct, and the three band records).",
        items: { type: "object" },
      },
    },
    required: ["fleet", "accounts"],
  },
  handler: (params) => runLaneBidAgentCall<unknown>("aggregate_portfolio_quotes", params),
};

/**
 * Canonical surface of the factory's WebMCP tools — name, description and JSON Schema.
 *
 * Single source of truth: the agent allowlist (./agentTools.ts) and the published
 * agent-discovery listing (./manifest.ts) both read from it, so a tool name can never be
 * advertised or accepted without a real definition here. Add a tool by adding its
 * definition above and listing it here + in src/products/registry.ts.
 *
 * Order matters for one thing only: `DEFAULT_AGENT_TOOL` is the first ADVERTISED tool in this list,
 * so a new tool is appended (never prepended) unless the default is meant to move.
 */
export const WEBMCP_TOOL_SUMMARIES: WebMCPToolSummary[] = [
  calculateQbiDeductionTool,
  calculateQuarterlyEstimateTool,
  reconcileStripePayoutTool,
  validateEinvoiceTool,
  convertInvoiceToFacturxTool,
  checkEuVatIdTool,
  auditCarrierInvoiceTool,
  computeBillableWeightTool,
  auditAutomationCaseTool,
  compareAutomationBidsTool,
  afterTaxPaybackTool,
  reconcileAiInvoiceTool,
  auditDemandBillingTool,
  auditWarrantyRemittanceTool,
  auditFederalFinancialReportTool,
  priceNewAccountTool,
  aggregatePortfolioQuotesTool,
].map(({ name, description, parameters }) => ({ name, description, parameters }));

/**
 * Registers all factory WebMCP tools in the current browser session.
 */
export function registerDefaultWebMCPTools(): void {
  registerWebMCPTool(calculateQbiDeductionTool);
  registerWebMCPTool(calculateQuarterlyEstimateTool);
  registerWebMCPTool(reconcileStripePayoutTool);
  registerWebMCPTool(validateEinvoiceTool);
  registerWebMCPTool(convertInvoiceToFacturxTool);
  registerWebMCPTool(checkEuVatIdTool);
  registerWebMCPTool(auditCarrierInvoiceTool);
  registerWebMCPTool(computeBillableWeightTool);
  registerWebMCPTool(auditAutomationCaseTool);
  registerWebMCPTool(compareAutomationBidsTool);
  registerWebMCPTool(afterTaxPaybackTool);
  registerWebMCPTool(reconcileAiInvoiceTool);
  registerWebMCPTool(auditDemandBillingTool);
  registerWebMCPTool(auditWarrantyRemittanceTool);
  registerWebMCPTool(auditFederalFinancialReportTool);
  registerWebMCPTool(priceNewAccountTool);
  registerWebMCPTool(aggregatePortfolioQuotesTool);
}



