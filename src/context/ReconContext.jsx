import { createContext, useContext, useMemo, useState, useCallback } from "react";
import companyTransactions from "../data/companyTransactions.json";
import bankTransactions from "../data/bankTransactions.json";
import { reconcile, computeMetrics, classifyManual } from "../utils/reconcile";
import { scoreException } from "../utils/riskScore";

const ReconContext = createContext(null);

export function ReconProvider({ children }) {
  const baseResults = useMemo(() => reconcile(companyTransactions, bankTransactions), []);

  const enrichedBase = useMemo(
    () =>
      baseResults.map((r) => {
        const risk = scoreException(r);
        return { ...r, riskScore: risk.score, priority: risk.priority, daysPending: risk.daysPending ?? 0 };
      }),
    [baseResults]
  );

  // User-added "test transactions" — kept separate from the generated batch so
  // they're easy to reason about, but merged into every downstream view.
  const [manualRecords, setManualRecords] = useState([]);

  const enriched = useMemo(() => [...enrichedBase, ...manualRecords], [enrichedBase, manualRecords]);

  const [reviewState, setReviewState] = useState({}); // key -> { status: 'approved'|'rejected', at }
  const [auditLog, setAuditLog] = useState(() => [
    {
      time: "09:58",
      action: "Batch ingested — 60 company records, 58 bank records loaded",
      actor: "ReconAI",
    },
    {
      time: "10:00",
      action: `Reconciliation engine run — ${enrichedBase.filter((r) => r.status === "Matched").length} matched automatically`,
      actor: "ReconAI",
    },
  ]);

  const records = useMemo(
    () =>
      enriched.map((r) => ({
        ...r,
        reviewStatus: reviewState[r.key]?.status || (r.status === "Matched" ? "auto-closed" : "open"),
      })),
    [enriched, reviewState]
  );

  const metrics = useMemo(() => computeMetrics(records), [records]);

  const exceptions = useMemo(
    () => records.filter((r) => r.status !== "Matched").sort((a, b) => b.riskScore - a.riskScore),
    [records]
  );

  const logAction = useCallback((entry) => {
    setAuditLog((prev) => [...prev, entry]);
  }, []);

  const decide = useCallback(
    (record, decision) => {
      const now = new Date();
      const time = now.toTimeString().slice(0, 5);
      setReviewState((prev) => ({ ...prev, [record.key]: { status: decision, at: time } }));
      logAction({
        time,
        action: `${decision === "approved" ? "Action approved" : "Action rejected"} for ${record.transaction_id} (${record.status})`,
        actor: "Finance Manager",
      });
    },
    [logAction]
  );

  const addManualTransaction = useCallback(
    (input) => {
      const classified = classifyManual(input);
      const risk = scoreException(classified);
      const enrichedManual = {
        ...classified,
        riskScore: risk.score,
        priority: risk.priority,
        daysPending: risk.daysPending ?? 0,
      };
      setManualRecords((prev) => [...prev, enrichedManual]);

      const now = new Date();
      const time = now.toTimeString().slice(0, 5);
      logAction({
        time,
        action: `Test transaction ${classified.transaction_id} added by user — classified as "${classified.status}"`,
        actor: "You (test)",
      });

      return {
        ...enrichedManual,
        reviewStatus: classified.status === "Matched" ? "auto-closed" : "open",
      };
    },
    [logAction]
  );

  const clearManualTransactions = useCallback(() => {
    if (manualRecords.length === 0) return;
    setManualRecords([]);
    const now = new Date();
    const time = now.toTimeString().slice(0, 5);
    logAction({ time, action: "All user-added test transactions were cleared", actor: "You (test)" });
  }, [manualRecords.length, logAction]);

  const value = {
    records,
    exceptions,
    metrics,
    auditLog,
    decide,
    logAction,
    addManualTransaction,
    clearManualTransactions,
    manualCount: manualRecords.length,
  };

  return <ReconContext.Provider value={value}>{children}</ReconContext.Provider>;
}

export function useRecon() {
  const ctx = useContext(ReconContext);
  if (!ctx) throw new Error("useRecon must be used within ReconProvider");
  return ctx;
}
