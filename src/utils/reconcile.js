// Deterministic rule-based reconciliation engine.
// AI is deliberately NOT used here — matching and arithmetic must be reliable and auditable.

const REF_SUFFIX_PATTERN = /-[A-Z]$/;

export function normalizeAmount(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function normalizeRef(ref) {
  if (ref == null) return "";
  return String(ref).replace(REF_SUFFIX_PATTERN, "").trim().toUpperCase();
}

function dateDiffDays(a, b) {
  if (!a || !b) return Infinity;
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a === b ? 0 : Infinity;
  return Math.abs(Math.round((ta - tb) / (1000 * 60 * 60 * 24)));
}

/**
 * Reconciles company-side records against bank-side records.
 * Supports configurable policy tolerances for real-time auto-reconciliation:
 * - feeTolerancePct: e.g. 2.5 allows bank settlements slightly lower due to MDR/gateway fees
 * - dateWindowDays: e.g. 2 allows T+1/T+2 settlement date drift across cutoffs
 */
export function reconcile(companyRecords, bankRecords, options = {}) {
  const { feeTolerancePct = 0, dateWindowDays = 0 } = options;
  const bankById = new Map();
  const bankCounts = new Map();

  for (const rec of bankRecords) {
    bankCounts.set(rec.transaction_id, (bankCounts.get(rec.transaction_id) || 0) + 1);
    if (!bankById.has(rec.transaction_id)) {
      bankById.set(rec.transaction_id, []);
    }
    bankById.get(rec.transaction_id).push(rec);
  }

  const companyIds = new Set(companyRecords.map((r) => r.transaction_id));
  const results = [];

  for (const company of companyRecords) {
    const bankMatches = bankById.get(company.transaction_id) || [];
    const bankCount = bankCounts.get(company.transaction_id) || 0;

    if (bankCount === 0) {
      results.push(classify(company, null, "Missing in Bank"));
      continue;
    }

    if (bankCount > 1) {
      results.push(
        classify(company, bankMatches[0], "Duplicate", {
          duplicatePostings: bankMatches,
        })
      );
      continue;
    }

    const bank = bankMatches[0];
    const companyAmount = normalizeAmount(company.amount);
    const bankAmount = normalizeAmount(bank.amount);
    const delta = normalizeAmount(companyAmount - bankAmount);

    if (companyAmount !== bankAmount) {
      // Optional policy rule: auto-match small gateway fee deductions (bank < company within %)
      const withinFeeTolerance =
        feeTolerancePct > 0 &&
        delta > 0 &&
        companyAmount > 0 &&
        (delta / companyAmount) * 100 <= feeTolerancePct;

      if (!withinFeeTolerance) {
        results.push(classify(company, bank, "Amount Mismatch"));
        continue;
      }

      const refsMatch = normalizeRef(company.reference_id) === normalizeRef(bank.reference_id);
      const diffDays = dateDiffDays(company.date, bank.date);
      const datesMatch = diffDays <= dateWindowDays;

      if (refsMatch && datesMatch) {
        results.push(
          classify(company, bank, "Matched", {
            matchNote: `Auto-matched within ${feeTolerancePct}% gateway fee tolerance (fee: ₹${delta})`,
          })
        );
      } else {
        results.push(classify(company, bank, "Needs Review"));
      }
      continue;
    }

    const refsMatch = normalizeRef(company.reference_id) === normalizeRef(bank.reference_id);
    const diffDays = dateDiffDays(company.date, bank.date);
    const datesMatch = diffDays <= dateWindowDays;

    if (refsMatch && datesMatch) {
      results.push(
        classify(
          company,
          bank,
          "Matched",
          diffDays > 0 ? { matchNote: `Auto-matched within T+${diffDays} settlement window` } : {}
        )
      );
    } else {
      results.push(classify(company, bank, "Needs Review"));
    }
  }

  for (const bank of bankRecords) {
    if (!companyIds.has(bank.transaction_id)) {
      results.push(classify(null, bank, "Unrecorded Receipt"));
    }
  }

  return results;
}

function classify(company, bank, status, extra = {}) {
  const amount = company?.amount ?? bank?.amount ?? 0;
  const bankAmount = bank?.amount;
  const companyAmount = company?.amount;
  const delta =
    companyAmount != null && bankAmount != null
      ? normalizeAmount(companyAmount) - normalizeAmount(bankAmount)
      : null;

  return {
    key: `${company?.transaction_id || bank?.transaction_id}-${status}-${extra.duplicateIndex || 0}`,
    transaction_id: company?.transaction_id || bank?.transaction_id,
    reference_id: company?.reference_id || bank?.reference_id,
    company_reference: company?.reference_id ?? null,
    bank_reference: bank?.reference_id ?? null,
    date: company?.date || bank?.date,
    company_date: company?.date ?? null,
    bank_date: bank?.date ?? null,
    customer_name: company?.customer_name || bank?.customer_name,
    source: company?.source || bank?.source,
    currency: company?.currency || bank?.currency || "INR",
    company_amount: companyAmount ?? null,
    bank_amount: bankAmount ?? null,
    amount,
    delta,
    status,
    ...extra,
  };
}

/**
 * Classifies a single user-entered or live-streamed transaction using the same rules
 * as the batch engine, including date-window checks and existing-ID collision detection.
 */
export function classifyManual(input, existingRecords = [], options = {}) {
  const { feeTolerancePct = 0, dateWindowDays = 0 } = options;
  const {
    transaction_id,
    customer_name,
    date,
    bank_date,
    source,
    currency = "INR",
    reference_id,
    bank_reference_id,
    company_amount,
    bank_amount,
    duplicate,
  } = input;

  const hasCompany = company_amount !== "" && company_amount != null;
  const hasBank = bank_amount !== "" && bank_amount != null;

  const companyAmount = hasCompany ? normalizeAmount(company_amount) : null;
  const bankAmount = hasBank ? normalizeAmount(bank_amount) : null;
  const effectiveBankDate = bank_date || date;

  const refCompany = reference_id ? normalizeRef(reference_id) : null;
  const refBank = bank_reference_id ? normalizeRef(bank_reference_id) : refCompany;

  const idCollision = existingRecords.some(
    (r) => r.transaction_id?.toUpperCase() === String(transaction_id).trim().toUpperCase() && r.bank_amount != null
  );

  let status;
  let matchNote;
  if (!hasCompany && hasBank) {
    status = "Unrecorded Receipt";
  } else if (!hasBank) {
    status = "Missing in Bank";
  } else if (duplicate || (idCollision && hasBank)) {
    status = "Duplicate";
  } else if (companyAmount !== bankAmount) {
    const delta = normalizeAmount(companyAmount - bankAmount);
    const withinFee =
      feeTolerancePct > 0 && delta > 0 && companyAmount > 0 && (delta / companyAmount) * 100 <= feeTolerancePct;
    if (withinFee && (!refCompany || !refBank || refCompany === refBank) && dateDiffDays(date, effectiveBankDate) <= dateWindowDays) {
      status = "Matched";
      matchNote = `Auto-matched within ${feeTolerancePct}% gateway fee tolerance (fee: ₹${delta})`;
    } else {
      status = "Amount Mismatch";
    }
  } else if ((refCompany && refBank && refCompany !== refBank) || dateDiffDays(date, effectiveBankDate) > dateWindowDays) {
    status = "Needs Review";
  } else {
    status = "Matched";
  }

  const delta = companyAmount != null && bankAmount != null ? normalizeAmount(companyAmount - bankAmount) : null;
  const amount = companyAmount ?? bankAmount ?? 0;

  return {
    key: `MANUAL-${transaction_id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    transaction_id,
    reference_id: reference_id || bank_reference_id || "—",
    company_reference: reference_id || null,
    bank_reference: hasBank ? bank_reference_id || reference_id || null : null,
    date,
    company_date: hasCompany ? date : null,
    bank_date: hasBank ? effectiveBankDate : null,
    customer_name: customer_name || "Manual test entry",
    source: source || "Manual entry",
    currency,
    company_amount: companyAmount,
    bank_amount: bankAmount,
    amount,
    delta,
    status,
    matchNote,
    manual: true,
  };
}

export function computeMetrics(results) {
  const total = results.length;
  const matched = results.filter((r) => r.status === "Matched");
  const exceptions = results.filter((r) => r.status !== "Matched");

  const matchRate = total === 0 ? 0 : (matched.length / total) * 100;
  const valueMatched = matched.reduce((sum, r) => sum + (r.amount || 0), 0);
  const valueAtRisk = exceptions.reduce((sum, r) => sum + (r.amount || 0), 0);

  const byType = {};
  for (const r of exceptions) {
    byType[r.status] = (byType[r.status] || 0) + 1;
  }

  return {
    total,
    matchedCount: matched.length,
    exceptionCount: exceptions.length,
    matchRate,
    valueMatched,
    valueAtRisk,
    byType,
  };
}
