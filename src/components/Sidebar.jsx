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
  return (
    <aside className="sticky top-3 z-20 my-3 ml-3 hidden w-60 shrink-0 flex-col self-start rounded-lg glass-panel-strong px-4 py-6 md:flex">
      <div className="mb-8 flex items-center gap-2.5 px-1">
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
                  className={`rounded-full px-1.5 text-xs tabular font-mono ${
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

      <div className="mt-auto rounded-md border border-white/60 bg-white/40 px-3 py-3 text-xs leading-relaxed text-ink-300">
        Razorpay AI Buildathon
        <br />
        Track 04 — AI Finance Controller
      </div>
    </aside>
  );
}
