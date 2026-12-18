import { useState } from "react";
import { ReconProvider, useRecon } from "./context/ReconContext";
import { Sidebar } from "./components/Sidebar";
import { TransactionDrawer } from "./components/TransactionDrawer";
import { Chatbot } from "./components/Chatbot";
import { AddTransactionModal } from "./components/AddTransactionModal";
import { ImportBatchModal } from "./components/ImportBatchModal";
import { Dashboard } from "./pages/Dashboard";
import { ReconciliationCenter } from "./pages/ReconciliationCenter";
import { ExceptionQueue } from "./pages/ExceptionQueue";
import { AuditTrail } from "./pages/AuditTrail";

const PAGE_TITLES = {
  dashboard: "Dashboard",
  reconciliation: "Reconciliation Center",
  exceptions: "Exception Queue",
  audit: "Audit Trail",
};

function BackgroundMesh() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-mesh">
      <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="absolute -right-24 top-1/3 h-[28rem] w-[28rem] rounded-full bg-teal-500/15 blur-3xl" />
      <div className="absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-coral-500/10 blur-3xl" />
    </div>
  );
}

function Shell() {
  const [page, setPage] = useState("dashboard");
  const [selected, setSelected] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const { exceptions, manualCount, clearManualTransactions, liveSync, setLiveSync, triggerLiveEvent, operatorRole } =
    useRecon();
  const openCount = exceptions.filter((r) => r.reviewStatus === "open").length;

  return (
    <div className="relative flex min-h-screen">
      <BackgroundMesh />
      <Sidebar page={page} setPage={setPage} exceptionCount={openCount} />

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 md:px-8 md:pt-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:hidden">
            <span className="font-serif text-lg font-semibold text-ink-900">ReconAI</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLiveSync((v) => !v)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  liveSync ? "bg-sage-500 text-white" : "glass-btn-secondary"
                }`}
              >
                {liveSync ? "Live: ON" : "Live Sync"}
              </button>
              <button type="button" onClick={() => setImportOpen(true)} className="glass-btn-secondary px-2.5 py-1.5 text-xs font-medium">
                CSV
              </button>
              {manualCount > 0 && (
                <button
                  type="button"
                  onClick={clearManualTransactions}
                  className="glass-btn-secondary px-2.5 py-1.5 text-xs font-medium"
                >
                  Clear ({manualCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="glass-btn-primary px-3 py-1.5 text-xs font-medium"
              >
                + Add
              </button>
            </div>
          </div>

          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
            {["dashboard", "reconciliation", "exceptions", "audit"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs capitalize transition-colors ${
                  page === p ? "bg-gradient-to-r from-brand-500 to-brand-700 text-white shadow-glow" : "glass-panel text-ink-500"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="mb-5 hidden flex-wrap items-center justify-between gap-3 md:flex">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-serif text-2xl font-semibold text-ink-900">{PAGE_TITLES[page]}</h1>
                <span className="rounded-full border border-white/70 bg-white/60 px-2.5 py-0.5 text-[11px] font-medium text-ink-600">
                  {operatorRole}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ink-500">
                {manualCount > 0
                  ? `${manualCount} live/test transaction${manualCount > 1 ? "s" : ""} active in this view.`
                  : "Real-time reconciliation workspace with persistent local state."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLiveSync((v) => !v)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-all ${
                  liveSync
                    ? "bg-sage-500 text-white shadow-glow"
                    : "glass-btn-secondary"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${liveSync ? "animate-pulse bg-white" : "bg-ink-300"}`} />
                {liveSync ? "Live Sync ON" : "Live Sync"}
              </button>

              <button
                type="button"
                onClick={triggerLiveEvent}
                className="glass-btn-secondary px-3 py-2 text-xs font-medium"
                title="Simulate one real-time gateway webhook event immediately"
              >
                +1 Live event
              </button>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="glass-btn-secondary px-3 py-2 text-xs font-medium"
              >
                Import CSV
              </button>

              {manualCount > 0 && (
                <button
                  type="button"
                  onClick={clearManualTransactions}
                  className="glass-btn-secondary px-3 py-2 text-xs font-medium"
                >
                  Clear live/test ({manualCount})
                </button>
              )}

              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="glass-btn-primary flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                Add test transaction
              </button>
            </div>
          </div>

          {page === "dashboard" && <Dashboard onSelect={setSelected} />}
          {page === "reconciliation" && <ReconciliationCenter onSelect={setSelected} />}
          {page === "exceptions" && <ExceptionQueue onSelect={setSelected} />}
          {page === "audit" && <AuditTrail />}
        </div>
      </main>

      <TransactionDrawer record={selected} onClose={() => setSelected(null)} />
      <AddTransactionModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={setSelected} />
      <ImportBatchModal open={importOpen} onClose={() => setImportOpen(false)} />
      <Chatbot />
    </div>
  );
}

export default function App() {
  return (
    <ReconProvider>
      <Shell />
    </ReconProvider>
  );
}
