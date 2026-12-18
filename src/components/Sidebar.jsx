import { useRecon } from "../context/ReconContext";

const NAV_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9" y="2" width="5" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
        <rect x="2" y="9" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9" y="12" width="5" height="2" rx="1" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: "reconciliation",
    label: "Reconciliation Center",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 4h10M3 8h10M3 12h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="12.5" cy="12" r="1.5" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: "exceptions",
    label: "Exception Queue",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M8 2 1.8 13h12.4L8 2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M8 6.5v2.7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="8" cy="11.3" r="0.7" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: "audit",
    label: "Audit Trail",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 4.7V8l2.3 1.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export function Sidebar({ page, setPage, exceptionCount }) {
  const { operatorRole, setOperatorRole, policy, updatePolicy, resetAllData } = useRecon();

  const feeEnabled = policy.feeTolerancePct > 0;
  const windowEnabled = policy.dateWindowDays > 0;

  return (
    <aside className="sticky top-3 z-20 my-3 ml-3 hidden min-h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col self-start rounded-lg glass-panel-strong px-4 py-6 md:flex">
      <div className="mb-7 flex items-center gap-2.5 px-1">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-brand-400 to-brand-700 shadow-glow">
          <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
            <path d="M8 10h16M8 16h16M8 22h10" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <span className="block font-serif text-lg font-semibold leading-tight text-ink-900">ReconAI</span>
          <span className="block text-[10px] leading-tight text-ink-300">AI Finance Controller</span>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={`flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm transition-all ${
                active
                  ? "bg-gradient-to-r from-brand-500 to-brand-700 text-white shadow-glow"
                  : "text-ink-500 hover:bg-white/70 hover:text-ink-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className={active ? "text-white" : "text-ink-300"}>{item.icon}</span>
                {item.label}
              </span>
              {item.id === "exceptions" && exceptionCount > 0 && (
                <span
                  className={`rounded-full px-1.5 font-mono text-xs tabular ${
                    active ? "bg-white/25 text-white" : "bg-coral-50 text-coral-700"
                  }`}
                >
                  {exceptionCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 space-y-3 rounded-md border border-white/60 bg-white/45 p-3 text-xs">
        <div>
          <div className="mb-1 text-[11px] font-medium text-ink-500">Security role</div>
          <select
            value={operatorRole}
            onChange={(e) => setOperatorRole(e.target.value)}
            aria-label="Operator security role"
            className="glass-input w-full px-2 py-1.5 text-xs text-ink-900"
          >
            <option value="Senior Controller">Senior Controller (Full)</option>
            <option value="Finance Analyst">Finance Analyst (&lt; ₹50k)</option>
          </select>
        </div>

        <div className="space-y-1.5 border-t border-white/60 pt-2.5">
          <div className="text-[11px] font-medium text-ink-500">Auto-match policies</div>
          <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-ink-700">
            <span>Fee tolerance (2.5%)</span>
            <input
              type="checkbox"
              checked={feeEnabled}
              onChange={(e) => updatePolicy({ ...policy, feeTolerancePct: e.target.checked ? 2.5 : 0 })}
              className="h-3.5 w-3.5 rounded border-ink-200 text-brand-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-ink-700">
            <span>T+2 date window</span>
            <input
              type="checkbox"
              checked={windowEnabled}
              onChange={(e) => updatePolicy({ ...policy, dateWindowDays: e.target.checked ? 2 : 0 })}
              className="h-3.5 w-3.5 rounded border-ink-200 text-brand-500"
            />
          </label>
        </div>
      </div>

      <div className="mt-auto space-y-2 pt-4">
        <button
          type="button"
          onClick={resetAllData}
          className="glass-btn-secondary w-full py-1.5 text-xs font-medium"
        >
          Reset baseline batch
        </button>
        <div className="rounded-md border border-white/60 bg-white/40 px-3 py-2.5 text-[11px] leading-relaxed text-ink-300">
          Razorpay AI Buildathon · Track 04
        </div>
      </div>
    </aside>
  );
}
