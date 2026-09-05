// Knowledge + reasoning layer for the "Ask ReconAI" assistant.
// Two kinds of questions are handled:
//  1) Project / how-to questions ("what is this app", "how is risk scored")
//     — answered from the FAQ knowledge base below.
//  2) Live data questions ("how many exceptions", "show TX0007")
//     — answered by reading the current metrics/exceptions/records from context.
// Nothing here calls a network model — it's a fast, deterministic assistant
// that always has an answer, which matters for a live demo.

function fmtINR(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    n || 0
  );
}

const FAQ = [
  {
    keywords: ["what is reconai", "what is this app", "what is this project", "about reconai", "about this project", "what does reconai do", "purpose of this"],
    answer:
      "ReconAI is an AI-assisted financial reconciliation agent. It compares your company-side records against bank-side records, auto-matches everything that agrees, and for the rest, scores the financial risk and explains the likely cause with a recommended next action — with a human approve/reject step and a full audit trail. It was built for the Razorpay AI Buildathon, Track 04: AI Finance Controller.",
  },
  {
    keywords: ["tech stack", "built with", "which framework", "what framework", "technology used"],
    answer:
      "It's a React + Vite front end styled with Tailwind CSS, charts via Recharts, and CSV parsing via PapaParse. There's no backend for this build — matching runs entirely in the browser, and the AI explanation layer falls back to a local heuristic when no API key is configured (OpenAI or Gemini can be plugged in via .env.local).",
  },
  {
    keywords: ["how does matching work", "how does reconciliation work", "matching engine", "matching logic", "how are transactions matched", "reconciliation logic", "how does the engine work"],
    answer:
      "The matching engine (utils/reconcile.js) is pure rule-based logic, deliberately not AI, so it stays reliable and auditable: same ID + same amount → Matched; same ID, different amount → Amount Mismatch; a company record with no bank posting → Missing in Bank; a bank posting with no company record → Unrecorded Receipt; the same ID posted twice on the bank side → Duplicate; amount matches but the reference or date drifted → Needs Review.",
  },
  {
    keywords: ["matched", "amount mismatch", "missing in bank", "unrecorded receipt", "duplicate", "needs review", "what does .* mean", "status mean", "statuses"],
    answer:
      "The six statuses: Matched (both sides agree, auto-closed), Amount Mismatch (same transaction, different amount), Missing in Bank (in company records but no bank settlement yet), Unrecorded Receipt (bank settled it but it's not booked in company records), Duplicate (the bank posted the same settlement twice), and Needs Review (amount matches but the reference or date drifted slightly).",
  },
  {
    keywords: ["risk score", "how is risk calculated", "priority calculated", "how is priority", "risk formula"],
    answer:
      "Risk score (0–100) blends three things: the exception type's severity weight, the transaction size (log-scaled so a ₹5L case doesn't dwarf a ₹500 one), and how many days the exception has been pending (saturating at 3 weeks). Scores of 70+ are High priority, 40–69 are Medium, and below that is Low.",
  },
  {
    keywords: ["ai confidence", "confidence score", "how confident", "human review threshold"],
    answer:
      "Each AI explanation carries a confidence percentage based on the exception type (e.g. duplicates are easy to be confident about, ambiguous 'Needs Review' cases less so), nudged down slightly for very large amounts. Anything under 65% confidence is automatically flagged for mandatory human review instead of an automated recommendation.",
  },
  {
    keywords: ["add transaction", "add a transaction", "test transaction", "how do i test", "how to test", "add my own", "create a transaction", "simulate a transaction"],
    answer:
      "Click \"Add test transaction\" (top-right of any page). Fill in a company-side amount and, optionally, a bank-side amount/reference — or use one of the preset buttons to instantly try a Matched, Amount Mismatch, Missing in Bank, Duplicate, or Needs Review scenario. It runs through the exact same reconciliation and risk-scoring logic as the real batch, updates the KPIs and charts immediately, and gets logged to the audit trail.",
  },
  {
    keywords: ["approve", "reject", "how do i review", "review a transaction", "human in the loop", "how to decide"],
    answer:
      "Click any row to open its detail drawer — it shows the side-by-side company vs. bank amounts and the AI explanation. For open exceptions you'll see \"Approve recommendation\" and \"Reject\" buttons; whichever you choose is written to the Audit Trail immediately.",
  },
  {
    keywords: ["audit trail", "audit log", "what is the audit"],
    answer:
      "The Audit Trail page lists every decision, in order — both automatic ones from the reconciliation engine and manual approve/reject decisions or test transactions you add. Nothing is deleted or overwritten, so it doubles as a compliance-friendly history of the batch.",
  },
  {
    keywords: ["pages", "sections", "navigate", "what can i do here", "features", "what can you do", "help me", "capabilities"],
    answer:
      "There are four sections: Dashboard (daily briefing, KPIs, charts, top exceptions), Reconciliation Center (every record from the batch, filterable), Exception Queue (only unresolved records sorted by risk, plus a Reviewed list), and Audit Trail (the full decision history). You can also add a test transaction from any page, and ask me anything about the data or the app itself.",
  },
  {
    keywords: ["real bank", "razorpay integration", "live bank feed", "production ready", "is this connected to a real bank"],
    answer:
      "Not by design for this build — there's no real bank/Razorpay integration, authentication, or accounting backend. The brief was to use AI for reasoning and explanation, not for the arithmetic itself, so matching stays deterministic and the AI layer only explains and recommends.",
  },
  {
    keywords: ["data come from", "sample data", "where is the data", "60 transactions", "how many records", "csv"],
    answer:
      "The batch is 60 synthetic transactions (42 exact matches, 6 amount mismatches, 5 missing-in-bank, 3 duplicates, 4 needs-review) generated by scripts/generateData.mjs. PapaParse is already included as a dependency if you want to swap in a real CSV upload.",
  },
  {
    keywords: ["who built", "buildathon", "hackathon", "razorpay ai buildathon", "track 04"],
    answer:
      "This was built for the Razorpay AI Buildathon, Track 04: \"AI Finance Controller.\"",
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
  const q = query.toLowerCase();

  if (/^(hi|hello|hey|yo|sup)\b/.test(q.trim())) {
    return "Hey! I'm the ReconAI assistant — ask me about the reconciliation data (risk, exceptions, a transaction ID) or how the app itself works.";
  }
  if (q.includes("thank")) {
    return "Anytime — happy to dig into another transaction or explain any part of the flow.";
  }

  if ((q.includes("how much") || q.includes("total")) && q.includes("risk")) {
    return `${fmtINR(metrics.valueAtRisk)} is currently associated with unresolved exceptions, across ${metrics.exceptionCount} records.`;
  }
  if (q.includes("match rate") || (q.includes("how many") && q.includes("match"))) {
    return `${metrics.matchedCount} of ${metrics.total} records matched automatically — a ${metrics.matchRate.toFixed(1)}% match rate.`;
  }
  if (q.includes("high-risk") || q.includes("high risk")) {
    const high = exceptions.filter((e) => e.priority === "High");
    return high.length
      ? `${high.length} high-risk transaction${high.length > 1 ? "s" : ""}: ${high
          .slice(0, 6)
          .map((e) => e.transaction_id)
          .join(", ")}${high.length > 6 ? ", …" : ""}.`
      : "No transactions are currently flagged as high risk.";
  }
  if (q.includes("how many exception") || (q.includes("open") && q.includes("exception"))) {
    const open = exceptions.filter((e) => e.reviewStatus === "open");
    return `There are ${exceptions.length} exceptions in total, ${open.length} still open and awaiting review.`;
  }
  if (q.includes("most frequent") || q.includes("most common")) {
    const counts = {};
    exceptions.forEach((e) => (counts[e.status] = (counts[e.status] || 0) + 1));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return top ? `"${top[0]}" is the most frequent exception type, with ${top[1]} case${top[1] > 1 ? "s" : ""}.` : "No exceptions recorded right now.";
  }
  if (q.includes("investigate first") || q.includes("what should i") || q.includes("what should i do") || q.includes("start with")) {
    const first = exceptions[0];
    return first
      ? `Start with ${first.transaction_id} — ${first.status}, risk score ${first.riskScore}/100 (${first.priority} priority).`
      : "Nothing urgent — no open exceptions right now.";
  }
  if (q.includes("duplicate")) {
    const dups = exceptions.filter((e) => e.status === "Duplicate");
    return dups.length
      ? `${dups.length} duplicate posting${dups.length > 1 ? "s" : ""} found: ${dups.map((d) => d.transaction_id).join(", ")}.`
      : "No duplicate postings in the current batch.";
  }

  const idMatch = query.match(/TX[-\s]?\d{3,5}/i);
  if (idMatch) {
    const id = idMatch[0].replace(/[\s-]/g, "").toUpperCase();
    const rec = records.find((r) => r.transaction_id.toUpperCase() === id);
    if (!rec) return `I can't find ${id} in the current batch — check the Reconciliation Center for the full list.`;
    if (rec.status === "Matched") return `${rec.transaction_id} is Matched — ${fmtINR(rec.amount)}, auto-closed, no action needed.`;
    return `${rec.transaction_id} is unresolved — classified as "${rec.status}", risk score ${rec.riskScore}/100 (${rec.priority} priority), ${fmtINR(rec.amount)}. Open it from the table to see the full AI explanation.`;
  }

  return null;
}

export function answerQuery(query, ctx) {
  const dataAnswer = answerDataQuery(query, ctx);
  if (dataAnswer) return dataAnswer;

  const faqAnswer = matchFAQ(query);
  if (faqAnswer) return faqAnswer;

  return "I can help with the data (try \"how much is at risk\", \"show me high-risk transactions\", or a transaction ID like TX0007) or the app itself (try \"how does matching work\", \"how is risk scored\", or \"how do I add a test transaction\"). What would you like to know?";
}

export const SUGGESTED_QUESTIONS = [
  "How much money is at risk?",
  "Show me high-risk transactions",
  "What should I investigate first?",
  "How does the matching engine work?",
  "How do I add a test transaction?",
];
