import { StatusBadge, PriorityDot } from "./StatusBadge";
import { AIExplanation } from "./AIExplanation";
import { useRecon } from "../context/ReconContext";

function fmtINR(n) {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

export function TransactionDrawer({ record, onClose }) {
  const { decide } = useRecon();
  if (!record) return null;

  const decided = record.reviewStatus === "approved" || record.reviewStatus === "rejected";

  return (
    <div className="fixed inset-0 z-30 flex justify-end">
      <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-lg animate-fade-in-up flex-col overflow-y-auto border-l border-white/50 bg-white/70 shadow-glass-lg backdrop-blur-2xl">
        <div className="flex items-start justify-between border-b border-white/50 bg-white/40 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-lg font-semibold text-ink-900">
              {record.transaction_id}
              {record.manual && (
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-sans font-medium text-teal-700">
                  test transaction
                </span>
              )}
            </div>
            <div className="mt-1 text-sm text-ink-500">
              {record.customer_name} · {record.source}
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-ink-300 hover:bg-white/60 hover:text-ink-900" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-6 px-6 py-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={record.status} />
            {record.status !== "Matched" && <PriorityDot priority={record.priority} />}
            {record.status !== "Matched" && (
              <span className="text-xs text-ink-500">
                Risk score <span className="font-mono font-semibold text-ink-900">{record.riskScore}</span>/100
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-lg glass-panel p-4 text-sm">
            <div>
              <div className="text-xs text-ink-300">Company record</div>
              <div className="mt-1 font-mono tabular text-ink-900">{fmtINR(record.company_amount)}</div>
              <div className="mt-2 text-xs text-ink-500">Reference</div>
              <div className="font-mono text-xs text-ink-700">{record.status === "Unrecorded Receipt" ? "—" : record.reference_id}</div>
            </div>
            <div>
              <div className="text-xs text-ink-300">Bank record</div>
              <div className="mt-1 font-mono tabular text-ink-900">{fmtINR(record.bank_amount)}</div>
              <div className="mt-2 text-xs text-ink-500">Date</div>
              <div className="font-mono text-xs text-ink-700">{record.date}</div>
            </div>
          </div>

          {record.status !== "Matched" && <AIExplanation record={record} />}

          <div>
            <div className="mb-2 text-xs text-ink-500">Review history for this transaction</div>
            <div className="rounded-lg glass-panel px-3 py-2 text-sm text-ink-500">
              {decided
                ? `Marked ${record.reviewStatus} by Finance Manager.`
                : record.status === "Matched"
                ? "Auto-closed by the reconciliation engine — no review needed."
                : "Awaiting review."}
            </div>
          </div>
        </div>

        {record.status !== "Matched" && !decided && (
          <div className="flex gap-3 border-t border-white/50 bg-white/40 px-6 py-4">
            <button
              onClick={() => {
                decide(record, "approved");
                onClose();
              }}
              className="glass-btn-primary flex-1 py-2 text-sm font-medium"
            >
              Approve recommendation
            </button>
            <button
              onClick={() => {
                decide(record, "rejected");
                onClose();
              }}
              className="glass-btn-secondary flex-1 py-2 text-sm font-medium"
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
