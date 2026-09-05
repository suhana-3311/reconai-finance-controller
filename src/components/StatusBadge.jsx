const STATUS_STYLES = {
  Matched: "bg-sage-50 text-sage-700 border-sage-200",
  "Amount Mismatch": "bg-amber-50 text-amber-700 border-amber-200",
  "Missing in Bank": "bg-coral-50 text-coral-700 border-coral-200",
  "Unrecorded Receipt": "bg-coral-50 text-coral-700 border-coral-200",
  Duplicate: "bg-teal-50 text-teal-700 border-teal-200",
  "Needs Review": "bg-ink-50 text-ink-700 border-ink-100",
};

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || "bg-ink-50 text-ink-700 border-ink-100";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm ${cls}`}
    >
      {status}
    </span>
  );
}

const PRIORITY_STYLES = {
  High: "text-coral-700",
  Medium: "text-amber-700",
  Low: "text-ink-500",
  None: "text-ink-300",
};

export function PriorityDot({ priority }) {
  const dotColor = {
    High: "bg-coral-500",
    Medium: "bg-amber-500",
    Low: "bg-ink-300",
    None: "bg-ink-100",
  }[priority || "None"];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${PRIORITY_STYLES[priority || "None"]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {priority}
    </span>
  );
}
