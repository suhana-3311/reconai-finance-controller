// AI layer: turns a classified exception into a human-readable explanation,
// a probable root cause (with confidence), and a recommended next action.
//
// Production security: prefer VITE_AI_PROXY_URL (a server-side proxy that keeps
// API keys off the browser). Client-side keys are only for local development and
// PII (customer names) is redacted before any remote call.

import { confidenceFor } from "../utils/riskScore";

const explanationCache = new Map();
const REQUEST_TIMEOUT_MS = 8000;

const CAUSES = {
  "Amount Mismatch": [
    { cause: "Payment gateway fee (MDR + GST) deducted before settlement", weight: 0.7 },
    { cause: "Partial settlement — remaining balance pending", weight: 0.2 },
    { cause: "Data entry error on one side", weight: 0.1 },
  ],
  "Missing in Bank": [
    { cause: "Settlement still in transit (T+1 / T+2 timing difference)", weight: 0.55 },
    { cause: "Payment failed silently or held at the gateway", weight: 0.3 },
    { cause: "Record was booked against the wrong period", weight: 0.15 },
  ],
  "Unrecorded Receipt": [
    { cause: "Accounting entry not yet posted in ERP", weight: 0.6 },
    { cause: "Receipt belongs to an invoice raised late", weight: 0.25 },
    { cause: "Misrouted from a different customer account", weight: 0.15 },
  ],
  Duplicate: [
    { cause: "Bank posted the same settlement batch twice", weight: 0.75 },
    { cause: "Retry after a gateway timeout re-triggered posting", weight: 0.25 },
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

function maskName(name) {
  if (!name) return "Redacted";
  return String(name)
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? "*" : `${part[0]}${"*".repeat(Math.min(part.length - 1, 4))}`))
    .join(" ");
}

function redactRecordForAI(record) {
  return {
    transaction_id: record.transaction_id,
    status: record.status,
    amount: record.amount,
    company_amount: record.company_amount,
    bank_amount: record.bank_amount,
    delta: record.delta,
    currency: record.currency,
    company_date: record.company_date || record.date,
    bank_date: record.bank_date,
    customer_masked: maskName(record.customer_name),
    source: record.source,
    riskScore: record.riskScore,
    priority: record.priority,
    daysPending: record.daysPending,
  };
}

function heuristicExplain(record) {
  const causes = CAUSES[record.status] || [{ cause: "Unclear — needs manual investigation", weight: 0.4 }];
  const confidence = confidenceFor(record);
  const action = ACTIONS[record.status] || "Escalate to the finance manager for manual review.";

  let narrative = "";
  if (record.status === "Amount Mismatch") {
    const pct = record.company_amount ? ((Math.abs(record.delta || 0) / record.company_amount) * 100).toFixed(2) : null;
    narrative = `${record.transaction_id} is unresolved because the company record shows ${fmtINR(
      record.company_amount
    )} while the bank settlement shows ${fmtINR(record.bank_amount)}, a difference of ${fmtINR(
      Math.abs(record.delta || 0)
    )}${pct ? ` (${pct}%)` : ""}.`;
  } else if (record.status === "Missing in Bank") {
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} appears in company records (${record.date}) but has no matching bank settlement yet.`;
  } else if (record.status === "Unrecorded Receipt") {
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} was settled by the bank but has no corresponding company record.`;
  } else if (record.status === "Duplicate") {
    const count = record.duplicatePostings?.length || 2;
    narrative = `${record.transaction_id} for ${fmtINR(record.amount)} appears ${count} times in the bank feed for a single company settlement.`;
  } else if (record.status === "Needs Review") {
    narrative = `${record.transaction_id} matches on amount (${fmtINR(record.amount)}) but its reference or date differs between sources (${record.company_date || record.date} vs ${record.bank_date || "—"}), so it wasn't auto-closed.`;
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

function validateRemotePayload(parsed) {
  if (!parsed || typeof parsed !== "object" || typeof parsed.narrative !== "string") return null;
  const causes = Array.isArray(parsed.causes) ? parsed.causes.slice(0, 3) : [];
  const pct = Number(parsed.aiConfidencePct);
  return {
    narrative: parsed.narrative,
    causes,
    recommendedAction: String(parsed.recommendedAction || "Review manually before closing."),
    aiConfidencePct: Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : 75,
    needsHumanReview: Number.isFinite(pct) ? pct < 65 : true,
  };
}

async function callAIProvider(record) {
  const proxyUrl = import.meta.env.VITE_AI_PROXY_URL;
  const provider = import.meta.env.VITE_AI_PROVIDER;
  const apiKey = import.meta.env.VITE_AI_API_KEY;
  if (!proxyUrl && (!provider || !apiKey)) return null;

  const safeRecord = redactRecordForAI(record);
  const prompt = `You are a finance-operations assistant. A reconciliation exception was detected:
${JSON.stringify(safeRecord, null, 2)}
Explain briefly why it's unresolved, list up to 3 possible causes with rough confidence percentages, and recommend one next action. Respond as compact JSON: {"narrative": "...", "causes": [{"cause": "...", "confidencePct": 0}], "recommendedAction": "...", "aiConfidencePct": 0}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (proxyUrl) {
      const res = await fetch(proxyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record: safeRecord }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Proxy HTTP ${res.status}`);
      const parsed = validateRemotePayload(await res.json());
      return parsed ? { ...parsed, source: "proxy" } : null;
    }

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      const parsed = validateRemotePayload(JSON.parse(data?.choices?.[0]?.message?.content || "{}"));
      return parsed ? { ...parsed, source: "openai" } : null;
    }

    if (provider === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: controller.signal,
        }
      );
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const text = rawText.replace(/```json|```/g, "").trim();
      const parsed = validateRemotePayload(JSON.parse(text));
      return parsed ? { ...parsed, source: "gemini" } : null;
    }
  } catch (err) {
    console.warn("AI provider call failed, falling back to heuristic:", err);
    return null;
  } finally {
    clearTimeout(timer);
  }
  return null;
}

export async function explainException(record) {
  const cacheKey = `${record.key}:${record.status}:${record.amount}`;
  if (explanationCache.has(cacheKey)) {
    return explanationCache.get(cacheKey);
  }
  const remote = await callAIProvider(record);
  const result = remote || heuristicExplain(record);
  explanationCache.set(cacheKey, result);
  return result;
}

export function generateBriefing(metrics, topExceptions) {
  const top = topExceptions
    .slice(0, 3)
    .map((e) => e.transaction_id)
    .join(", ");
  return `ReconAI processed ${metrics.total} transactions (${metrics.matchRate.toFixed(1)}% matched). ${
    metrics.matchedCount
  } reconciled automatically and ${metrics.exceptionCount} require attention. ${fmtINR(
    metrics.valueAtRisk
  )} is currently associated with unresolved exceptions.${
    top ? ` Priority review: ${top}.` : ""
  }`;
}
