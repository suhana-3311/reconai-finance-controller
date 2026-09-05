import { useMemo, useState } from "react";
import { StatusBadge, PriorityDot } from "./StatusBadge";

function fmtINR(n) {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

const ALL_STATUSES = ["Matched", "Amount Mismatch", "Missing in Bank", "Unrecorded Receipt", "Duplicate", "Needs Review"];

export function ReconciliationTable({ records, onSelect, showFilters = true, showPriority = false }) {
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== "All" && r.status !== statusFilter) return false;
      if (search && !`${r.transaction_id} ${r.customer_name} ${r.source}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [records, statusFilter, search]);

  return (
    <div className="overflow-hidden rounded-lg glass-panel">
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/50 bg-white/30 px-4 py-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input px-2 py-1.5 text-xs text-ink-700"
          >
            <option value="All">All statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transaction, customer, or merchant…"
            className="glass-input min-w-[220px] flex-1 px-3 py-1.5 text-xs"
          />
          <span className="text-xs text-ink-300">
            {filtered.length} of {records.length}
          </span>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/50 text-xs text-ink-300">
              <th className="px-4 py-2 font-normal">Transaction</th>
              <th className="px-4 py-2 font-normal">Customer</th>
              <th className="px-4 py-2 font-normal">Amount</th>
              <th className="px-4 py-2 font-normal">Status</th>
              {showPriority && <th className="px-4 py-2 font-normal">Priority</th>}
              <th className="px-4 py-2 font-normal">Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr
                key={r.key}
                onClick={() => onSelect(r)}
                className="cursor-pointer border-b border-white/30 transition-colors last:border-0 hover:bg-brand-50/50"
              >
                <td className="px-4 py-2.5 font-mono text-xs text-ink-900">
                  {r.transaction_id}
                  {r.manual && (
                    <span className="ml-1.5 rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-sans text-teal-700">
                      test
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-ink-700">{r.customer_name}</td>
                <td className="px-4 py-2.5 font-mono tabular text-ink-900">{fmtINR(r.amount)}</td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={r.status} />
                </td>
                {showPriority && (
                  <td className="px-4 py-2.5">
                    <PriorityDot priority={r.priority} />
                  </td>
                )}
                <td className="px-4 py-2.5 font-mono text-xs text-ink-500">{r.date}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={showPriority ? 6 : 5} className="px-4 py-8 text-center text-sm text-ink-300">
                  No records match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
