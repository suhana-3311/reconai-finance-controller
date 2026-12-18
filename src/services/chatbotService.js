// Knowledge + reasoning layer for the "Ask ReconAI" assistant.
// Answers both live data queries (from context) and project/how-to questions instantly.

function fmtINR(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    n || 0
  );
}

const FAQ = [
  {
    keywords: ["what is reconai", "what is this app", "what is this project", "about reconai", "about this project", "what does reconai do", "purpose of this"],
    answer:
      "ReconAI is an AI-assisted financial reconciliation controller. It compares company ERP records against bank/gateway settlements, auto-matches compliant items, scores financial risk, explains exceptions with confidence percentages, and enforces human review with a full audit trail.",
  },
  {
    keywords: ["tech stack", "built with", "which framework", "what framework", "technology used"],
    answer:
      "Built with React 19, Vite, Tailwind CSS, Recharts, and PapaParse for CSV ingestion. Matching runs deterministically with configurable fee and date-window policies, state persists locally in the browser, and AI explanations support a secure backend proxy or local heuristic fallback.",
  },
  {
    keywords: ["how does matching work", "how does reconciliation work", "matching engine", "matching logic", "how are transactions matched", "reconciliation logic", "how does the engine work"],
    answer:
      "The matching engine (utils/reconcile.js) uses deterministic rules: same ID + amount + reference/date → Matched; different amount → Amount Mismatch (unless within your enabled gateway fee tolerance); no bank posting → Missing in Bank; no company entry → Unrecorded Receipt; repeated bank ID → Duplicate; reference/date drift → Needs Review.",
  },
  {
    keywords: ["matched", "amount mismatch", "missing in bank", "unrecorded receipt", "duplicate", "needs review", "what does .* mean", "status mean", "statuses"],
    answer:
      "Six statuses: Matched (auto-closed), Amount Mismatch (company vs bank amount differs), Missing in Bank (no bank settlement yet), Unrecorded Receipt (bank settled without ERP entry), Duplicate (multiple bank postings for one ID), and Needs Review (reference or date drifted).",
  },
  {
    keywords: ["risk score", "how is risk calculated", "priority calculated", "how is priority", "risk formula"],
    answer:
      "Risk score (0–100) blends exception severity, log-scaled transaction value, and real-time days pending (saturating at 21 days). 70+ is High priority, 40–69 is Medium, below 40 is Low. Items ≥ ₹50,000 require Senior Controller / Dual Approval.",
  },
  {
    keywords: ["csv", "upload", "import", "export", "real data", "live sync", "real time"],
    answer:
      "Click \"Import CSV\" in the top bar to upload real Company & Bank CSV/JSON files (or download sample CSVs), or toggle \"Live Sync\" to stream real-time simulated settlement events. You can also export reconciled records or the audit log as formula-safe CSVs.",
  },
  {
    keywords: ["security", "role", "dual approval", "controller", "pii", "api key"],
    answer:
      "ReconAI enforces role-based controls (Analyst vs. Senior Controller), requires Senior Controller sign-off for items ≥ ₹50,000, sanitizes CSV exports against formula injection, redacts customer names before external AI calls, and supports a backend AI proxy URL so API keys never live in browser code.",
  },
  {
    keywords: ["add transaction", "add a transaction", "test transaction", "how do i test", "how to test", "add my own", "create a transaction", "simulate a transaction"],
    answer:
      "Click \"Add test transaction\" in the top bar, choose a preset or enter company/bank values, and run reconciliation. It updates KPIs, charts, exceptions, and the audit trail immediately.",
  },
  {
    keywords: ["approve", "reject", "how do i review", "review a transaction", "human in the loop", "how to decide"],
    answer:
      "You can approve/reject directly from the inline action buttons on open exception rows, select multiple rows for bulk approval, or click any row to inspect the full side-by-side comparison and AI explanation in the drawer.",
  },
  {
    keywords: ["audit trail", "audit log", "what is the audit"],
    answer:
      "The Audit Trail records every batch ingestion, live event, policy change, approval, and rejection with UTC timestamps and operator roles, and can be exported to CSV.",
  },
];

function matchFAQ(query) {
  const q = query.toLowerCase();
  let best = null;
  let bestHits = 0;
  for (const entry of FAQ) {
    let hits = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) hits += kw.split(" ").length;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = entry;
    }
  }
  return bestHits > 0 ? best.answer : null;
}

function answerDataQuery(query, { metrics, exceptions, records }) {
  const q = query.toLowerCase().trim();

  if (/^(hi|hello|hey|yo|sup)\b/.test(q)) {
    return "Hi! Ask me about the live batch (risk, SLA breaches, transaction IDs, customer names) or how to use CSV import, Live Sync, and security controls.";
  }
  if (q.includes("thank")) {
    return "Anytime — happy to inspect another transaction or policy rule.";
  }

  if ((q.includes("how much") || q.includes("total")) && q.includes("risk")) {
    return `${fmtINR(metrics.valueAtRisk)} is currently at risk across ${metrics.exceptionCount} exceptions (${fmtINR(metrics.valueMatched)} matched).`;
  }
  if (q.includes("value matched") || q.includes("how much matched")) {
    return `${fmtINR(metrics.valueMatched)} has been automatically reconciled across ${metrics.matchedCount} transactions.`;
  }
  if (q.includes("match rate") || (q.includes("how many") && q.includes("match"))) {
    return `${metrics.matchedCount} of ${metrics.total} records matched automatically — a ${metrics.matchRate.toFixed(1)}% match rate.`;
  }
  if (q.includes("high-risk") || q.includes("high risk")) {
    const high = exceptions.filter((e) => e.priority === "High" && e.reviewStatus === "open");
    return high.length
      ? `${high.length} open high-risk transaction${high.length > 1 ? "s" : ""}: ${high
          .slice(0, 6)
          .map((e) => e.transaction_id)
          .join(", ")}${high.length > 6 ? ", …" : ""}.`
      : "No open transactions are currently flagged as high risk.";
  }
  if (q.includes("sla") || q.includes("overdue")) {
    const breached = exceptions.filter((e) => e.slaBreached && e.reviewStatus === "open");
    return breached.length
      ? `${breached.length} open exception${breached.length > 1 ? "s have" : " has"} exceeded the 3-day SLA: ${breached
          .slice(0, 5)
          .map((e) => e.transaction_id)
          .join(", ")}.`
      : "No open exceptions are past the 3-day SLA.";
  }
  if (q.includes("approved") || q.includes("reviewed")) {
    const reviewed = exceptions.filter((e) => e.reviewStatus !== "open");
    return `${reviewed.length} exception${reviewed.length === 1 ? " has" : "s have"} been reviewed so far.`;
  }
  if (q.includes("how many exception") || (q.includes("open") && q.includes("exception"))) {
    const open = exceptions.filter((e) => e.reviewStatus === "open");
    return `There are ${exceptions.length} exceptions in total, with ${open.length} still open and awaiting review.`;
  }
  if (q.includes("most frequent") || q.includes("most common")) {
    const counts = {};
    exceptions.forEach((e) => (counts[e.status] = (counts[e.status] || 0) + 1));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return top ? `"${top[0]}" is the most frequent exception type (${top[1]} cases).` : "No exceptions recorded right now.";
  }
  if (q.includes("investigate first") || q.includes("what should i") || q.includes("start with")) {
    const first = exceptions.find((e) => e.reviewStatus === "open");
    return first
      ? `Start with ${first.transaction_id} (${first.customer_name}) — ${first.status}, risk score ${first.riskScore}/100 (${first.priority} priority, ${fmtINR(first.amount)}).`
      : "All exceptions are reviewed — nothing open right now.";
  }
  if (q.includes("duplicate")) {
    const dups = exceptions.filter((e) => e.status === "Duplicate");
    return dups.length
      ? `${dups.length} duplicate posting${dups.length > 1 ? "s" : ""} found: ${dups.map((d) => d.transaction_id).join(", ")}.`
      : "No duplicate postings in the current batch.";
  }

  const idMatch = query.match(/(?:TX|IMP|LIVE)(?:[-\s]?[A-Z0-9]+)+/i);
  if (idMatch) {
    const id = idMatch[0].replace(/\s+/g, "").toUpperCase();
    const rec = records.find((r) => r.transaction_id.toUpperCase() === id);
    if (!rec) return `I can't find ${id} in the current batch — check the Reconciliation Center for the full list.`;
    if (rec.status === "Matched") return `${rec.transaction_id} (${rec.customer_name}) is Matched — ${fmtINR(rec.amount)}, auto-closed.`;
    return `${rec.transaction_id} (${rec.customer_name}) is "${rec.status}" (${rec.reviewStatus}), risk ${rec.riskScore}/100 (${rec.priority}), ${fmtINR(rec.amount)}.`;
  }

  return null;
}

export function answerQuery(query, ctx) {
  const dataAnswer = answerDataQuery(query, ctx);
  if (dataAnswer) return dataAnswer;

  const faqAnswer = matchFAQ(query);
  if (faqAnswer) return faqAnswer;

  return "Try asking about live metrics (\"how much is at risk\", \"SLA breaches\", \"TX0007\") or features (\"how does CSV import work\", \"security controls\", \"matching engine\").";
}

export const SUGGESTED_QUESTIONS = [
  "How much money is at risk?",
  "Show me high-risk transactions",
  "What should I investigate first?",
  "How does CSV import work?",
  "What security controls are active?",
];
