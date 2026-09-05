// AI layer: turns a classified exception into a human-readable explanation,
// a probable root cause (with confidence), and a recommended next action.
//
// By default this runs a local heuristic generator so the app works with zero
// setup. To use a real model, set VITE_AI_PROVIDER + VITE_AI_API_KEY in a
// .env.local file (see README) and callAIProvider() will be used instead.

import { confidenceFor } from "../utils/riskScore";

const CAUSES = {
  "Amount Mismatch": [
    { cause: "Payment gateway fee deducted before settlement", weight: 0.7 },
    { cause: "Partial settlement — remaining balance pending", weight: 0.2 },
    { cause: "Data entry error on one side", weight: 0.1 },
  ],
  "Missing in Bank": [
    { cause: "Settlement still in transit (timing difference)", weight: 0.55 },
    { cause: "Payment failed silently at the gateway", weight: 0.3 },
    { cause: "Record was booked against the wrong period", weight: 0.15 },
  ],
  "Unrecorded Receipt": [
    { cause: "Accounting entry not yet posted", weight: 0.6 },
    { cause: "Receipt belongs to an invoice raised late", weight: 0.25 },
    { cause: "Misrouted from a different customer account", weight: 0.15 },
  ],
  Duplicate: [
    { cause: "Bank posted the same settlement batch twice", weight: 0.75 },
    { cause: "Retry after a timeout falsely re-triggered posting", weight: 0.25 },
  ],
  "Needs Review": [
    { cause: "Reference number reformatted by the bank's system", weight: 0.5 },
    { cause: "Settlement date shifted across a processing cutoff", weight: 0.35 },
    { cause: "Ambiguous match — needs manual confirmation", weight: 0.15 },
  ],
};

const ACTIONS = {
  "Amount Mismatch": "Verify the settlement report and gateway fee breakdown before closing.",
  "Missing in Bank": "Check the settlement schedule; escalate if unsettled beyond 3 business days.",
  "Unrecorded Receipt": "Confirm whether the matching accounting entry was posted.",
  Duplicate: "Flag the later entry for reversal and confirm with the bank statement.",
  "Needs Review": "Compare reference and date fields manually, then confirm the match.",
};

function fmtINR(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    n || 0
  );
}

function heuristicExplain(record) {
  const causes = CAUSES[record.status] || [{ cause: "Unclear — needs manual investigation", weight: 0.4 }];
  const confidence = confidenceFor(record);
  const action = ACTIONS[record.status] || "Escalate to the finance manager for manual review.";

  let narrative = "";
  if (record.status === "Amount Mismatch") {
    narrative = `${record.transaction_id} is unresolved because the company record shows ${fmtINR(
      record.company_amount
    )} while the bank settlement shows ${fmtINR(record.bank_amount)}, a difference of ${fmtINR(
      Math.abs(record.delta || 0)
    )}.`;
  } else if (record.status === "Missing in Bank") {
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} appears in company records but has no matching bank settlement yet.`;
  } else if (record.status === "Unrecorded Receipt") {
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} was settled by the bank but has no corresponding company record.`;
  } else if (record.status === "Duplicate") {
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} appears more than once in the bank feed for what looks like a single settlement.`;
  } else if (record.status === "Needs Review") {
    narrative = `${record.transaction_id} matches on amount but its reference or date differs slightly between sources, so it wasn't auto-closed.`;
  } else {
    narrative = `${record.transaction_id} matched cleanly across both sources.`;
  }

  return {
    narrative,
    causes: causes.map((c) => ({ cause: c.cause, confidencePct: Math.round(c.weight * 100) })),
    recommendedAction: action,
    aiConfidencePct: confidence.pct,
    needsHumanReview: confidence.needsHumanReview,
    source: "heuristic",
  };
}

async function callAIProvider(record) {
  const provider = import.meta.env.VITE_AI_PROVIDER;
  const apiKey = import.meta.env.VITE_AI_API_KEY;
  if (!provider || !apiKey) return null;

  const prompt = `You are a finance-operations assistant. A reconciliation exception was detected:
${JSON.stringify(record, null, 2)}
Explain briefly why it's unresolved, list up to 3 possible causes with rough confidence percentages, and recommend one next action. Respond as compact JSON: {"narrative": "...", "causes": [{"cause": "...", "confidencePct": 0}], "recommendedAction": "...", "aiConfidencePct": 0}`;

  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        }),
      });
      const data = await res.json();
      return { ...JSON.parse(data.choices[0].message.content), source: "openai" };
    }
    if (provider === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      const data = await res.json();
      const text = data.candidates[0].content.parts[0].text.replace(/```json|```/g, "").trim();
      return { ...JSON.parse(text), source: "gemini" };
    }
  } catch (err) {
    console.warn("AI provider call failed, falling back to heuristic:", err);
    return null;
  }
  return null;
}

export async function explainException(record) {
  const remote = await callAIProvider(record);
  return remote || heuristicExplain(record);
}

export function generateBriefing(metrics, topExceptions) {
  const top = topExceptions
    .slice(0, 3)
    .map((e) => e.transaction_id)
    .join(", ");
  return `ReconAI processed ${metrics.total} transactions. ${metrics.matchedCount} were reconciled automatically and ${
    metrics.exceptionCount
  } require attention. ${fmtINR(metrics.valueAtRisk)} is currently associated with unresolved exceptions.${
    top ? ` Review ${topExceptions.length > 1 ? "these first" : "this first"}: ${top}.` : ""
  }`;
}
