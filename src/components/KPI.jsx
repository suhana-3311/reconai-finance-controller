const ACCENTS = {
  ink: { bar: "from-ink-700 to-ink-900", chip: "bg-ink-50 text-ink-700" },
  brand: { bar: "from-brand-400 to-brand-700", chip: "bg-brand-50 text-brand-700" },
  teal: { bar: "from-teal-500 to-teal-700", chip: "bg-teal-50 text-teal-700" },
  coral: { bar: "from-coral-500 to-coral-700", chip: "bg-coral-50 text-coral-700" },
  amber: { bar: "from-amber-500 to-amber-700", chip: "bg-amber-50 text-amber-700" },
  sage: { bar: "from-sage-500 to-sage-700", chip: "bg-sage-50 text-sage-700" },
};

export function KPI({ label, value, sub, accent = "ink" }) {
  const tone = ACCENTS[accent] || ACCENTS.ink;

  return (
    <div className="group relative overflow-hidden rounded-lg glass-panel px-4 py-3.5 transition-transform hover:-translate-y-0.5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${tone.bar}`} />
      <div className="text-xs text-ink-500">{label}</div>
      <div className="mt-1.5 font-mono text-2xl font-semibold tabular text-ink-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink-500">{sub}</div>}
    </div>
  );
}
