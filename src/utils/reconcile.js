// Deterministic rule-based reconciliation engine.
// AI is deliberately NOT used here — matching and arithmetic must be reliable and auditable.

const REF_SUFFIX_PATTERN = /-[A-Z]$/;

function normalizeAmount(value) {
  return Math.round(Number(value) * 100) / 100;
}

function normalizeRef(ref) {
  return String(ref).replace(REF_SUFFIX_PATTERN, "").trim().toUpperCase();
}

/**
 * Reconciles company-side records against bank-side records.
 * Returns one row per unique transaction_id with a classification, plus
 * duplicate rows surfaced individually so they can be reviewed.
 */
export function reconcile(companyRecords, bankRecords) {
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
      // Same id appears more than once on the bank side — duplicate settlement.
      // Surfaced as a single exception row so batch totals reflect unique transactions;
      // the individual duplicate postings are kept for the detail view.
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

    if (companyAmount !== bankAmount) {
      results.push(classify(company, bank, "Amount Mismatch"));
      continue;
    }

    const refsMatch = normalizeRef(company.reference_id) === normalizeRef(bank.reference_id);
    const datesMatch = company.date === bank.date;

    if (refsMatch && datesMatch) {
      results.push(classify(company, bank, "Matched"));
    } else {
      results.push(classify(company, bank, "Needs Review"));
    }
  }

  // Bank records with an id that never appeared on the company side ("unrecorded receipts").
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
    date: company?.date || bank?.date,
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
 * Classifies a single user-entered transaction using the same rules as the
 * batch engine above, so the "Add / Test transaction" feature exercises the
 * real reconciliation logic rather than a separate demo path.
 */
export function classifyManual(input) {
  const {
    transaction_id,
    customer_name,
    date,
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

  const refCompany = reference_id ? normalizeRef(reference_id) : null;
  const refBank = bank_reference_id ? normalizeRef(bank_reference_id) : refCompany;

  let status;
  if (!hasCompany && hasBank) {
    status = "Unrecorded Receipt";
  } else if (!hasBank) {
    status = "Missing in Bank";
  } else if (duplicate) {
    status = "Duplicate";
  } else if (companyAmount !== bankAmount) {
    status = "Amount Mismatch";
  } else if (refCompany && refBank && refCompany !== refBank) {
    status = "Needs Review";
  } else {
    status = "Matched";
  }

  const delta = companyAmount != null && bankAmount != null ? normalizeAmount(companyAmount - bankAmount) : null;
  const amount = companyAmount ?? bankAmount ?? 0;

  return {
    key: `MANUAL-${transaction_id}-${Date.now()}`,
    transaction_id,
    reference_id: reference_id || bank_reference_id || "—",
    date,
    customer_name: customer_name || "Manual test entry",
    source: source || "Manual entry",
    currency,
    company_amount: companyAmount,
    bank_amount: bankAmount,
    amount,
    delta,
    status,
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
