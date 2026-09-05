import { useRecon } from "../context/ReconContext";

export function AuditTrail() {
  const { auditLog } = useRecon();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="md:hidden">
        <h1 className="font-serif text-2xl font-semibold text-ink-900">Audit trail</h1>
      </div>
      <p className="text-sm text-ink-500">Every decision ReconAI or a reviewer made, in order.</p>

      <div className="mt-6 overflow-hidden rounded-lg glass-panel">
        {auditLog
          .slice()
          .reverse()
          .map((entry, i) => (
            <div key={i} className="flex gap-4 border-b border-white/40 px-5 py-3 last:border-0 hover:bg-white/40">
              <div className="w-14 shrink-0 font-mono text-xs text-ink-300">{entry.time}</div>
              <div className="flex-1 text-sm text-ink-900">{entry.action}</div>
              <div
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                  entry.actor === "ReconAI"
                    ? "bg-brand-50 text-brand-700"
                    : entry.actor === "You (test)"
                    ? "bg-teal-50 text-teal-700"
                    : "bg-ink-50 text-ink-500"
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
