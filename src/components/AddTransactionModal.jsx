import { useEffect, useState } from "react";
import { useRecon } from "../context/ReconContext";
import { StatusBadge } from "./StatusBadge";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function nextTxId() {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `TX-T${n}`;
}

const EMPTY_FORM = {
  transaction_id: "",
  customer_name: "",
  source: "",
  date: todayStr(),
  bank_date: todayStr(),
  reference_id: "",
  bank_reference_id: "",
  company_amount: "",
  no_bank_yet: false,
  bank_amount: "",
  duplicate: false,
};

const PRESETS = [
  {
    label: "Perfect match",
    tone: "sage",
    build: () => {
      const id = nextTxId();
      const ref = `REF-${id}`;
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: ref, bank_reference_id: ref, company_amount: "12500", bank_amount: "12500", no_bank_yet: false, duplicate: false };
    },
  },
  {
    label: "Amount mismatch",
    tone: "amber",
    build: () => {
      const id = nextTxId();
      const ref = `REF-${id}`;
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: ref, bank_reference_id: ref, company_amount: "9800", bank_amount: "9450", no_bank_yet: false, duplicate: false };
    },
  },
  {
    label: "Missing in bank",
    tone: "coral",
    build: () => {
      const id = nextTxId();
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: `REF-${id}`, company_amount: "18200", bank_amount: "", no_bank_yet: true, duplicate: false };
    },
  },
  {
    label: "Unrecorded receipt",
    tone: "coral",
    build: () => {
      const id = nextTxId();
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: "", bank_reference_id: `REF-${id}`, company_amount: "", bank_amount: "7300", no_bank_yet: false, duplicate: false };
    },
  },
  {
    label: "Duplicate posting",
    tone: "teal",
    build: () => {
      const id = nextTxId();
      const ref = `REF-${id}`;
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: ref, bank_reference_id: ref, company_amount: "15000", bank_amount: "15000", no_bank_yet: false, duplicate: true };
    },
  },
  {
    label: "Needs review",
    tone: "ink",
    build: () => {
      const id = nextTxId();
      return { ...EMPTY_FORM, transaction_id: id, customer_name: "Test Customer", source: "Test Merchant", reference_id: `REF-${id}`, bank_reference_id: `UTR-${id}-REV`, company_amount: "6400", bank_amount: "6400", no_bank_yet: false, duplicate: false };
    },
  },
];

const PRESET_TONE = {
  sage: "border-sage-200 text-sage-700 hover:bg-sage-50",
  amber: "border-amber-200 text-amber-700 hover:bg-amber-50",
  coral: "border-coral-200 text-coral-700 hover:bg-coral-50",
  teal: "border-teal-200 text-teal-700 hover:bg-teal-50",
  ink: "border-ink-100 text-ink-500 hover:bg-ink-50",
};

export function AddTransactionModal({ open, onClose, onCreated }) {
  const { addManualTransaction } = useRecon();
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, transaction_id: nextTxId() }));
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setForm({ ...EMPTY_FORM, transaction_id: nextTxId() });
        setPreview(null);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function applyPreset(preset) {
    setForm(preset.build());
    setPreview(null);
  }

  function reset() {
    setForm({ ...EMPTY_FORM, transaction_id: nextTxId() });
    setPreview(null);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.transaction_id || !form.date) return;
    const created = addManualTransaction({
      transaction_id: form.transaction_id.trim(),
      customer_name: form.customer_name.trim(),
      source: form.source.trim(),
      date: form.date,
      bank_date: form.bank_date || form.date,
      reference_id: form.reference_id.trim(),
      bank_reference_id: form.bank_reference_id.trim(),
      company_amount: form.company_amount === "" ? null : Number(form.company_amount),
      bank_amount: form.no_bank_yet || form.bank_amount === "" ? null : Number(form.bank_amount),
      duplicate: form.duplicate,
    });
    setPreview(created);
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-900/40 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-lg glass-panel-strong shadow-glass-lg animate-pop-in">
        <div className="flex items-start justify-between border-b border-white/50 bg-gradient-to-r from-brand-50/80 to-white/40 px-6 py-4">
          <div>
            <div className="font-serif text-lg font-semibold text-ink-900">Add / test a transaction</div>
            <p className="mt-0.5 text-xs text-ink-500">
              Runs through the real reconciliation engine — try a preset or enter your own values.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded p-1 text-ink-300 hover:bg-white/60 hover:text-ink-900"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-5">
            <div className="mb-2 text-xs font-medium text-ink-500">Quick scenarios</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-full border bg-white/60 px-3 py-1 text-xs font-medium transition-colors ${PRESET_TONE[p.tone]}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs text-ink-500">
                Transaction ID
                <input
                  value={form.transaction_id}
                  onChange={(e) => update("transaction_id", e.target.value)}
                  required
                  className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="text-xs text-ink-500">
                Company Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => update("date", e.target.value)}
                  required
                  className="glass-input mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs text-ink-500">
                Customer name
                <input
                  value={form.customer_name}
                  onChange={(e) => update("customer_name", e.target.value)}
                  placeholder="Optional"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs text-ink-500">
                Merchant / source
                <input
                  value={form.source}
                  onChange={(e) => update("source", e.target.value)}
                  placeholder="Optional"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="rounded-md border border-white/60 bg-white/40 p-3">
              <div className="mb-2 text-xs font-medium text-ink-700">Company-side record</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs text-ink-500">
                  Amount (₹)
                  <input
                    type="number"
                    value={form.company_amount}
                    onChange={(e) => update("company_amount", e.target.value)}
                    placeholder="Leave blank if none"
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm tabular"
                  />
                </label>
                <label className="text-xs text-ink-500">
                  Reference ID
                  <input
                    value={form.reference_id}
                    onChange={(e) => update("reference_id", e.target.value)}
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-md border border-white/60 bg-white/40 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-medium text-ink-700">Bank-side record</div>
                <label className="flex items-center gap-1.5 text-xs text-ink-500">
                  <input
                    type="checkbox"
                    checked={form.no_bank_yet}
                    onChange={(e) => update("no_bank_yet", e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-ink-100 text-brand-500 focus:ring-brand-400"
                  />
                  Not settled yet
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs text-ink-500">
                  Amount (₹)
                  <input
                    type="number"
                    value={form.bank_amount}
                    onChange={(e) => update("bank_amount", e.target.value)}
                    disabled={form.no_bank_yet}
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm tabular disabled:opacity-40"
                  />
                </label>
                <label className="text-xs text-ink-500">
                  Reference ID
                  <input
                    value={form.bank_reference_id}
                    onChange={(e) => update("bank_reference_id", e.target.value)}
                    disabled={form.no_bank_yet}
                    placeholder="Same as company"
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm disabled:opacity-40"
                  />
                </label>
                <label className="text-xs text-ink-500">
                  Bank Date
                  <input
                    type="date"
                    value={form.bank_date}
                    onChange={(e) => update("bank_date", e.target.value)}
                    disabled={form.no_bank_yet}
                    className="glass-input mt-1 w-full px-3 py-2 text-sm disabled:opacity-40"
                  />
                </label>
              </div>
              <label className="mt-2.5 flex items-center gap-1.5 text-xs text-ink-500">
                <input
                  type="checkbox"
                  checked={form.duplicate}
                  onChange={(e) => update("duplicate", e.target.checked)}
                  disabled={form.no_bank_yet}
                  className="h-3.5 w-3.5 rounded border-ink-100 text-brand-500 focus:ring-brand-400"
                />
                Simulate a duplicate bank posting
              </label>
            </div>

            {preview && (
              <div className="flex items-center justify-between rounded-md border border-brand-200 bg-brand-50/70 px-4 py-3 animate-fade-in-up">
                <div>
                  <div className="text-xs text-ink-500">Classified as</div>
                  <div className="mt-1">
                    <StatusBadge status={preview.status} />
                  </div>
                </div>
                <div className="text-right text-xs text-ink-500">
                  Risk score
                  <div className="font-mono text-lg font-semibold tabular text-ink-900">{preview.riskScore}/100</div>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button type="submit" className="glass-btn-primary flex-1 py-2.5 text-sm font-medium">
                Run reconciliation
              </button>
              {preview ? (
                <button
                  type="button"
                  onClick={() => {
                    onCreated?.(preview);
                    handleClose();
                  }}
                  className="glass-btn-secondary flex-1 py-2.5 text-sm font-medium"
                >
                  View details
                </button>
              ) : (
                <button type="button" onClick={handleClose} className="glass-btn-secondary flex-1 py-2.5 text-sm font-medium">
                  Close
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
