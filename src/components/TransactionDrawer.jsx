import { useEffect, useState } from "react";
import { StatusBadge, PriorityDot } from "./StatusBadge";
import { AIExplanation } from "./AIExplanation";
import { useRecon } from "../context/ReconContext";

function fmtINR(n) {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

export function TransactionDrawer({ record, onClose }) {
  const { records, decide, canApproveRecord } = useRecon();
  const [policyErrorState, setPolicyErrorState] = useState({ key: null, msg: "" });

  useEffect(() => {
    if (!record) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [record, onClose]);

  if (!record) return null;

  const liveRecord = records.find((r) => r.key === record.key) || record;
  const decided = liveRecord.reviewStatus === "approved" || liveRecord.reviewStatus === "rejected";
  const approvalCheck = canApproveRecord(liveRecord);
  const policyError = policyErrorState.key === liveRecord.key ? policyErrorState.msg : "";

  function handleDecide(decision) {
    const res = decide(liveRecord, decision);
    if (res && !res.allowed) {
      setPolicyErrorState({ key: liveRecord.key, msg: res.reason });
      return;
    }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-lg animate-fade-in-up flex-col overflow-hidden border-l border-white/50 bg-white/85 shadow-glass-lg backdrop-blur-2xl">
        <div className="flex items-start justify-between border-b border-white/50 bg-white/50 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-lg font-semibold text-ink-900">
              {liveRecord.transaction_id}
              {liveRecord.manual && (
                <span className="rounded-full bg-teal-50 px-2 py-0.5 font-sans text-[10px] font-medium text-teal-700">
                  live / test
                </span>
              )}
            </div>
            <div className="mt-1 text-sm text-ink-500">
              {liveRecord.customer_name} · {liveRecord.source}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-300 hover:bg-white/60 hover:text-ink-900"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={liveRecord.status} />
            {liveRecord.status !== "Matched" && <PriorityDot priority={liveRecord.priority} />}
            {liveRecord.status !== "Matched" && (
              <span className="text-xs text-ink-500">
                Risk score <span className="font-mono font-semibold text-ink-900">{liveRecord.riskScore}</span>/100
              </span>
            )}
            {liveRecord.slaBreached && liveRecord.reviewStatus === "open" && (
              <span className="rounded-full bg-coral-50 px-2 py-0.5 text-[11px] font-medium text-coral-700">
                SLA &gt; 3d ({liveRecord.daysPending}d)
              </span>
            )}
          </div>

          {liveRecord.matchNote && (
            <div className="rounded-md border border-sage-200 bg-sage-50/80 px-3 py-2 text-xs text-sage-700">
              {liveRecord.matchNote}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 rounded-lg glass-panel p-4 text-sm">
            <div>
              <div className="text-xs text-ink-300">Company record</div>
              <div className="mt-1 font-mono text-base font-semibold tabular text-ink-900">
                {fmtINR(liveRecord.company_amount)}
              </div>
              <div className="mt-2 text-xs text-ink-500">Reference</div>
              <div className="font-mono text-xs text-ink-700">
                {liveRecord.company_reference || (liveRecord.status === "Unrecorded Receipt" ? "—" : liveRecord.reference_id)}
              </div>
              <div className="mt-2 text-xs text-ink-500">Date</div>
              <div className="font-mono text-xs text-ink-700">{liveRecord.company_date || (liveRecord.company_amount != null ? liveRecord.date : "—")}</div>
            </div>
            <div>
              <div className="text-xs text-ink-300">Bank record</div>
              <div className="mt-1 font-mono text-base font-semibold tabular text-ink-900">
                {fmtINR(liveRecord.bank_amount)}
              </div>
              <div className="mt-2 text-xs text-ink-500">Reference</div>
              <div className="font-mono text-xs text-ink-700">
                {liveRecord.bank_reference || (liveRecord.bank_amount != null ? liveRecord.reference_id : "—")}
              </div>
              <div className="mt-2 text-xs text-ink-500">Date</div>
              <div className="font-mono text-xs text-ink-700">{liveRecord.bank_date || (liveRecord.bank_amount != null ? liveRecord.date : "—")}</div>
            </div>
          </div>

          {liveRecord.duplicatePostings?.length > 1 && (
            <div className="rounded-lg glass-panel p-3.5 text-xs">
              <div className="mb-2 font-medium text-ink-700">
                Duplicate bank postings ({liveRecord.duplicatePostings.length})
              </div>
              <div className="space-y-1.5">
                {liveRecord.duplicatePostings.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded bg-white/60 px-2.5 py-1.5 font-mono">
                    <span>
                      #{idx + 1} · {p.reference_id}
                    </span>
                    <span>{p.date}</span>
                    <span className="font-semibold text-ink-900">{fmtINR(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {liveRecord.status !== "Matched" && <AIExplanation record={liveRecord} />}

          <div>
            <div className="mb-2 text-xs text-ink-500">Review history for this transaction</div>
            <div className="rounded-lg glass-panel px-3 py-2.5 text-sm text-ink-600">
              {decided
                ? `Marked ${liveRecord.reviewStatus} by ${liveRecord.reviewedBy || "Finance Manager"}${
                    liveRecord.reviewedAt ? ` at ${liveRecord.reviewedAt}` : ""
                  }.`
                : liveRecord.status === "Matched"
                ? "Auto-closed by the reconciliation engine — no review needed."
                : "Awaiting human review."}
            </div>
          </div>

          {!decided && liveRecord.status !== "Matched" && !approvalCheck.allowed && (
            <div className="rounded-md border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800">
              Security control: {approvalCheck.reason} Switch role to Senior Controller in the sidebar to approve.
            </div>
          )}

          {policyError && (
            <div className="rounded-md border border-coral-200 bg-coral-50 px-3 py-2 text-xs text-coral-700">
              {policyError}
            </div>
          )}
        </div>

        {liveRecord.status !== "Matched" && !decided && (
          <div className="sticky bottom-0 flex gap-3 border-t border-white/50 bg-white/80 px-6 py-4 backdrop-blur-xl">
            <button
              type="button"
              onClick={() => handleDecide("approved")}
              className="glass-btn-primary flex-1 py-2.5 text-sm font-medium"
            >
              Approve recommendation
            </button>
            <button
              type="button"
              onClick={() => handleDecide("rejected")}
              className="glass-btn-secondary flex-1 py-2.5 text-sm font-medium"
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
