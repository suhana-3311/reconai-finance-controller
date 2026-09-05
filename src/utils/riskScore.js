// Financial risk score (0-100) blends transaction size, exception type severity,
// and how long the exception has been open (simulated from the record's date).

const TYPE_WEIGHT = {
  "Missing in Bank": 0.9,
  "Unrecorded Receipt": 0.75,
  "Amount Mismatch": 0.6,
  "Duplicate": 0.5,
  "Needs Review": 0.45,
  Matched: 0,
};

function daysPending(dateStr) {
  const then = new Date(dateStr).getTime();
  const now = new Date(2026, 7, 28).getTime(); // fixed "today" for demo determinism
  return Math.max(0, Math.round((now - then) / (1000 * 60 * 60 * 24)));
}

function amountFactor(amount) {
  // Log-scaled so a ₹5L exception doesn't max the score against a ₹500 one at the same rate.
  const capped = Math.min(amount, 200000);
  return Math.log10(capped + 1) / Math.log10(200001);
}

export function scoreException(record) {
  if (record.status === "Matched") return { score: 0, priority: "None" };

  const typeWeight = TYPE_WEIGHT[record.status] ?? 0.4;
  const amtFactor = amountFactor(record.amount || 0);
  const pending = daysPending(record.date);
  const pendingFactor = Math.min(pending / 21, 1); // saturates at 3 weeks

  const raw = typeWeight * 55 + amtFactor * 35 + pendingFactor * 10;
  const score = Math.round(Math.min(100, raw));

  let priority = "Low";
  if (score >= 70) priority = "High";
  else if (score >= 40) priority = "Medium";

  return { score, priority, daysPending: pending };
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
  // Small amounts are easier to be confident about; very large ones nudge confidence down slightly.
  const sizePenalty = record.amount > 100000 ? 0.06 : 0;
  const pct = Math.round((base - sizePenalty) * 100);
  return {
    pct,
    needsHumanReview: pct < 65,
  };
}
