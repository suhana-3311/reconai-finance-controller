// Financial risk score (0-100) blends transaction size, exception type severity,
// and real-time age (days pending since record date).

const TYPE_WEIGHT = {
  "Missing in Bank": 0.9,
  "Unrecorded Receipt": 0.75,
  "Amount Mismatch": 0.6,
  Duplicate: 0.5,
  "Needs Review": 0.45,
  Matched: 0,
};

export const DUAL_APPROVAL_THRESHOLD_INR = 50000;

function daysPending(dateStr) {
  if (!dateStr) return 0;
  const then = new Date(dateStr).getTime();
  if (Number.isNaN(then)) return 0;
  const now = Date.now();
  return Math.max(0, Math.round((now - then) / (1000 * 60 * 60 * 24)));
}

function amountFactor(amount) {
  // Log-scaled so a ₹5L exception doesn't max the score against a ₹500 one at the same rate.
  const capped = Math.min(Math.max(0, amount), 200000);
  return Math.log10(capped + 1) / Math.log10(200001);
}

export function scoreException(record) {
  if (record.status === "Matched") {
    return { score: 0, priority: "None", daysPending: 0, slaBreached: false, requiresDualApproval: false };
  }

  const typeWeight = TYPE_WEIGHT[record.status] ?? 0.4;
  const amtFactor = amountFactor(record.amount || 0);
  const pending = daysPending(record.date);
  const pendingFactor = Math.min(pending / 21, 1); // saturates at 3 weeks

  const raw = typeWeight * 55 + amtFactor * 35 + pendingFactor * 10;
  const score = Math.round(Math.min(100, raw));

  let priority = "Low";
  if (score >= 70) priority = "High";
  else if (score >= 40) priority = "Medium";

  return {
    score,
    priority,
    daysPending: pending,
    slaBreached: pending > 3,
    requiresDualApproval: (record.amount || 0) >= DUAL_APPROVAL_THRESHOLD_INR,
  };
}

const CONFIDENCE_BY_TYPE = {
  "Amount Mismatch": 0.9,
  Duplicate: 0.92,
  "Missing in Bank": 0.8,
  "Unrecorded Receipt": 0.78,
  "Needs Review": 0.55,
};

export function confidenceFor(record) {
  const base = CONFIDENCE_BY_TYPE[record.status] ?? 0.6;
  const sizePenalty = (record.amount || 0) > 100000 ? 0.06 : 0;
  const pct = Math.round((base - sizePenalty) * 100);
  return {
    pct,
    needsHumanReview: pct < 65,
  };
}
