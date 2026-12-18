import { useEffect, useState } from "react";
import { useRecon } from "../context/ReconContext";
import { downloadCsv, parseTransactionFile } from "../utils/csv";
import defaultCompany from "../data/companyTransactions.json";
import defaultBank from "../data/bankTransactions.json";

export function ImportBatchModal({ open, onClose }) {
  const { importBatch } = useRecon();
  const [companyRows, setCompanyRows] = useState(null);
  const [bankRows, setBankRows] = useState(null);
  const [companyName, setCompanyName] = useState("");
  const [bankName, setBankName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleFile(side, file) {
    if (!file) return;
    setError("");
    setLoading(true);
    try {
      const parsed = await parseTransactionFile(file, side === "company" ? "Company ERP" : "Bank Feed");
      if (parsed.length === 0) {
        setError(`No valid rows found in ${file.name}. Ensure columns like transaction_id and amount exist.`);
      } else if (side === "company") {
        setCompanyRows(parsed);
        setCompanyName(file.name);
      } else {
        setBankRows(parsed);
        setBankName(file.name);
      }
    } catch (err) {
      setError(err.message || "Failed to parse file.");
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!companyRows || !bankRows) return;
    importBatch(companyRows, bankRows, `${companyName} vs ${bankName}`);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-lg glass-panel-strong shadow-glass-lg animate-pop-in">
        <div className="flex items-start justify-between border-b border-white/50 bg-gradient-to-r from-brand-50/80 to-white/40 px-6 py-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink-900">Import live CSV / JSON batch</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Upload company ledger &amp; bank/Razorpay settlement files to reconcile immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-ink-300 hover:bg-white/60 hover:text-ink-900"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-brand-300 bg-white/50 p-4 text-center transition-colors hover:bg-white/80">
              <span className="text-xs font-medium text-ink-900">1. Company / ERP file</span>
              <span className="mt-1 text-[11px] text-ink-500">
                {companyRows ? `${companyName} (${companyRows.length} rows)` : "CSV or JSON"}
              </span>
              <input
                type="file"
                accept=".csv,.json"
                className="sr-only"
                onChange={(e) => handleFile("company", e.target.files?.[0])}
              />
            </label>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-teal-200 bg-white/50 p-4 text-center transition-colors hover:bg-white/80">
              <span className="text-xs font-medium text-ink-900">2. Bank / Gateway file</span>
              <span className="mt-1 text-[11px] text-ink-500">
                {bankRows ? `${bankName} (${bankRows.length} rows)` : "CSV or JSON"}
              </span>
              <input
                type="file"
                accept=".csv,.json"
                className="sr-only"
                onChange={(e) => handleFile("bank", e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="rounded-md border border-white/60 bg-white/40 p-3 text-xs text-ink-500">
            <div className="font-medium text-ink-700">Supported columns (auto-mapped)</div>
            <div className="mt-1 font-mono text-[11px] text-ink-500">
              transaction_id (or id/payment_id), amount, reference_id (or utr/rrn), date, customer_name, source
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadCsv("sample-company-records.csv", defaultCompany.slice(0, 15))}
                className="glass-btn-secondary px-2.5 py-1 text-[11px] font-medium"
              >
                Download sample Company CSV
              </button>
              <button
                type="button"
                onClick={() => downloadCsv("sample-bank-records.csv", defaultBank.slice(0, 15))}
                className="glass-btn-secondary px-2.5 py-1 text-[11px] font-medium"
              >
                Download sample Bank CSV
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-coral-200 bg-coral-50 px-3 py-2 text-xs text-coral-700">{error}</div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={!companyRows || !bankRows || loading}
              onClick={handleApply}
              className="glass-btn-primary flex-1 py-2.5 text-sm font-medium"
            >
              {loading ? "Parsing..." : "Reconcile uploaded batch"}
            </button>
            <button type="button" onClick={onClose} className="glass-btn-secondary px-5 py-2.5 text-sm font-medium">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
