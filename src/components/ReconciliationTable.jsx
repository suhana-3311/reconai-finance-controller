import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { StatusBadge, PriorityDot } from "./StatusBadge";
import { useRecon } from "../context/ReconContext";
import { downloadCsv } from "../utils/csv";

function fmtINR(n) {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

const ALL_STATUSES = ["Matched", "Amount Mismatch", "Missing in Bank", "Unrecorded Receipt", "Duplicate", "Needs Review"];
const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1, None: 0 };

export function ReconciliationTable({
  records,
  onSelect,
  showFilters = true,
  showPriority = false,
  enableActions = false,
  exportName = "reconai-records.csv",
}) {
  const { decide, bulkDecide } = useRecon();
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [sortBy, setSortBy] = useState({ key: showPriority ? "priority" : "date", dir: "desc" });
  const [pageSize, setPageSize] = useState(25);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [feedback, setFeedback] = useState("");
  const searchRef = useRef(null);

  useEffect(() => {
    if (!showFilters) return undefined;
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFilters]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter !== "All" && r.status !== statusFilter) return false;
      if (q && !`${r.transaction_id} ${r.customer_name} ${r.source} ${r.reference_id || ""}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortBy.dir === "asc" ? 1 : -1;
      if (sortBy.key === "amount") return ((a.amount || 0) - (b.amount || 0)) * mul;
      if (sortBy.key === "priority") return ((PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0)) * mul;
      const av = String(a[sortBy.key] || "");
      const bv = String(b[sortBy.key] || "");
      return av.localeCompare(bv) * mul;
    });
  }, [records, statusFilter, deferredSearch, sortBy]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(pageIndex, totalPages - 1);
  const visible = useMemo(() => {
    if (pageSize === 0) return filtered;
    const start = safePage * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageSize, safePage]);

  const openVisible = useMemo(() => visible.filter((r) => r.status !== "Matched" && r.reviewStatus === "open"), [visible]);

  function toggleSort(key) {
    setSortBy((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  }

  function toggleSelect(key) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSelectAll() {
    if (openVisible.length === 0) return;
    const allSelected = openVisible.every((r) => selectedKeys.has(r.key));
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const r of openVisible) {
        if (allSelected) next.delete(r.key);
        else next.add(r.key);
      }
      return next;
    });
  }

  function handleInlineDecision(e, record, decision) {
    e.stopPropagation();
    const res = decide(record, decision);
    if (res && !res.allowed) {
      setFeedback(res.reason);
      setTimeout(() => setFeedback(""), 4000);
    }
  }

  function handleBulk(decision) {
    const targets = filtered.filter((r) => selectedKeys.has(r.key));
    const res = bulkDecide(targets, decision);
    setSelectedKeys(new Set());
    if (res.blockedCount > 0) {
      setFeedback(`Updated ${res.updated}; ${res.blockedCount} ≥ ₹50,000 skipped (requires Senior Controller).`);
      setTimeout(() => setFeedback(""), 4500);
    }
  }

  function handleExport() {
    downloadCsv(
      exportName,
      filtered.map((r) => ({
        transaction_id: r.transaction_id,
        reference_id: r.reference_id,
        customer_name: r.customer_name,
        source: r.source,
        company_amount: r.company_amount ?? "",
        bank_amount: r.bank_amount ?? "",
        delta: r.delta ?? "",
        status: r.status,
        priority: r.priority,
        risk_score: r.riskScore,
        review_status: r.reviewStatus,
        date: r.date,
      }))
    );
  }

  const sortArrow = (key) => (sortBy.key === key ? (sortBy.dir === "asc" ? " ↑" : " ↓") : "");

  return (
    <div className="overflow-hidden rounded-lg glass-panel">
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/50 bg-white/35 px-4 py-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageIndex(0);
            }}
            aria-label="Filter by status"
            className="glass-input px-2.5 py-1.5 text-xs text-ink-700"
          >
            <option value="All">All statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            ref={searchRef}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageIndex(0);
            }}
            placeholder="Search ID, customer, merchant, ref… (Ctrl+K)"
            className="glass-input min-w-[200px] flex-1 px-3 py-1.5 text-xs"
          />

          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPageIndex(0);
            }}
            aria-label="Rows per page"
            className="glass-input px-2 py-1.5 text-xs text-ink-700"
          >
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={0}>All ({filtered.length})</option>
          </select>

          <button type="button" onClick={handleExport} className="glass-btn-secondary px-2.5 py-1.5 text-xs font-medium">
            Export CSV
          </button>

          <span className="text-xs tabular text-ink-500">
            {filtered.length} of {records.length}
          </span>
        </div>
      )}

      {enableActions && selectedKeys.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200/70 bg-brand-50/75 px-4 py-2 text-xs">
          <span className="font-medium text-brand-800">{selectedKeys.size} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulk("approved")}
              className="glass-btn-primary px-3 py-1 text-xs font-medium"
            >
              Bulk Approve
            </button>
            <button
              type="button"
              onClick={() => handleBulk("rejected")}
              className="glass-btn-secondary px-3 py-1 text-xs font-medium"
            >
              Bulk Reject
            </button>
            <button
              type="button"
              onClick={() => setSelectedKeys(new Set())}
              className="px-2 py-1 text-xs text-ink-500 hover:text-ink-900"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-xs font-medium text-amber-800">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/50 text-xs text-ink-500">
              {enableActions && (
                <th className="w-10 px-3 py-2.5 text-center">
                  <input
                    type="checkbox"
                    aria-label="Select all open exceptions on page"
                    checked={openVisible.length > 0 && openVisible.every((r) => selectedKeys.has(r.key))}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-ink-200 text-brand-500"
                  />
                </th>
              )}
              <th className="px-4 py-2.5 font-medium">
                <button type="button" onClick={() => toggleSort("transaction_id")} className="hover:text-ink-900">
                  Transaction{sortArrow("transaction_id")}
                </button>
              </th>
              <th className="px-4 py-2.5 font-medium">
                <button type="button" onClick={() => toggleSort("customer_name")} className="hover:text-ink-900">
                  Customer{sortArrow("customer_name")}
                </button>
              </th>
              <th className="px-4 py-2.5 text-right font-medium">
                <button type="button" onClick={() => toggleSort("amount")} className="hover:text-ink-900">
                  Amount{sortArrow("amount")}
                </button>
              </th>
              <th className="px-4 py-2.5 font-medium">
                <button type="button" onClick={() => toggleSort("status")} className="hover:text-ink-900">
                  Status{sortArrow("status")}
                </button>
              </th>
              {showPriority && (
                <th className="px-4 py-2.5 font-medium">
                  <button type="button" onClick={() => toggleSort("priority")} className="hover:text-ink-900">
                    Priority{sortArrow("priority")}
                  </button>
                </th>
              )}
              <th className="px-4 py-2.5 text-right font-medium">
                <button type="button" onClick={() => toggleSort("date")} className="hover:text-ink-900">
                  Date{sortArrow("date")}
                </button>
              </th>
              {enableActions && <th className="px-4 py-2.5 text-right font-medium">Quick action</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const isOpenException = r.status !== "Matched" && r.reviewStatus === "open";
              return (
                <tr
                  key={r.key}
                  onClick={() => onSelect(r)}
                  className="cursor-pointer border-b border-white/30 align-middle transition-colors last:border-0 hover:bg-brand-50/50"
                >
                  {enableActions && (
                    <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                      {isOpenException ? (
                        <input
                          type="checkbox"
                          aria-label={`Select ${r.transaction_id}`}
                          checked={selectedKeys.has(r.key)}
                          onChange={() => toggleSelect(r.key)}
                          className="h-3.5 w-3.5 rounded border-ink-200 text-brand-500"
                        />
                      ) : null}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink-900">
                    <div className="flex items-center gap-1.5">
                      <span>{r.transaction_id}</span>
                      {r.manual && (
                        <span className="rounded-full bg-teal-50 px-1.5 py-0.5 font-sans text-[10px] text-teal-700">
                          live
                        </span>
                      )}
                      {r.requiresDualApproval && isOpenException && (
                        <span
                          title="Requires Senior Controller sign-off (≥ ₹50,000)"
                          className="rounded-full bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] text-amber-700"
                        >
                          2-step
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="max-w-[180px] truncate px-4 py-2.5 text-ink-700" title={r.customer_name}>
                    {r.customer_name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular text-ink-900">
                    {fmtINR(r.amount)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <StatusBadge status={r.status} />
                  </td>
                  {showPriority && (
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <PriorityDot priority={r.priority} />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-ink-500">{r.date}</td>
                  {enableActions && (
                    <td className="whitespace-nowrap px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      {isOpenException ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleInlineDecision(e, r, "approved")}
                            className="rounded border border-sage-200 bg-sage-50 px-2 py-1 text-[11px] font-medium text-sage-700 hover:bg-sage-200/60"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleInlineDecision(e, r, "rejected")}
                            className="rounded border border-coral-200 bg-coral-50 px-2 py-1 text-[11px] font-medium text-coral-700 hover:bg-coral-200/50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs capitalize text-ink-300">{r.reviewStatus}</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={5 + (showPriority ? 1 : 0) + (enableActions ? 2 : 0)}
                  className="px-4 py-8 text-center text-sm text-ink-300"
                >
                  No records match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-white/50 bg-white/30 px-4 py-2.5 text-xs text-ink-500">
          <span>
            Page {safePage + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              className="glass-btn-secondary px-2.5 py-1 text-xs disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
              className="glass-btn-secondary px-2.5 py-1 text-xs disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
