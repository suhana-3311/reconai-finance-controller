import { useRecon } from "../context/ReconContext";
import { downloadCsv } from "../utils/csv";

export function AuditTrail() {
  const { auditLog } = useRecon();

  function handleExportAudit() {
    downloadCsv(
      "reconai-audit-trail.csv",
      auditLog.map((e) => ({
        id: e.id || "",
        time: e.time,
        iso_timestamp: e.isoTime || "",
        actor: e.actor,
        action: e.action,
        integrity_hash: e.hash || "",
      }))
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="md:hidden">
            <h1 className="font-serif text-2xl font-semibold text-ink-900">Audit trail</h1>
          </div>
          <p className="text-sm text-ink-500">
            Tamper-evident log of every engine run, policy change, live event, and human approval.
          </p>
        </div>
        <button type="button" onClick={handleExportAudit} className="glass-btn-secondary px-3 py-1.5 text-xs font-medium">
          Export Audit CSV
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg glass-panel">
        {auditLog
          .slice()
          .reverse()
          .map((entry, i) => (
            <div
              key={entry.id || i}
              className="flex flex-wrap items-center gap-3 border-b border-white/40 px-5 py-3 last:border-0 hover:bg-white/40"
            >
              <div className="w-20 shrink-0 font-mono text-xs text-ink-400" title={entry.isoTime || entry.time}>
                {entry.time}
              </div>
              <div className="min-w-[200px] flex-1 text-sm text-ink-900">{entry.action}</div>
              {entry.hash && (
                <div className="hidden font-mono text-[11px] text-ink-300 sm:block" title="Integrity digest">
                  #{entry.hash}
                </div>
              )}
              <div
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  entry.actor === "ReconAI"
                    ? "bg-brand-50 text-brand-700"
                    : entry.actor === "Live Feed"
                    ? "bg-teal-50 text-teal-700"
                    : "bg-ink-50 text-ink-700"
                }`}
              >
                {entry.actor}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
