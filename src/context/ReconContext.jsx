import { createContext, useContext, useMemo, useState, useCallback, useEffect } from "react";
import defaultCompany from "../data/companyTransactions.json";
import defaultBank from "../data/bankTransactions.json";
import { reconcile, computeMetrics, classifyManual } from "../utils/reconcile";
import { scoreException } from "../utils/riskScore";

const ReconContext = createContext(null);
const STORAGE_KEY = "reconai_state_v2";

function formatNow() {
  const now = new Date();
  return {
    time: now.toTimeString().slice(0, 8),
    isoTime: now.toISOString(),
  };
}

function shortHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const LIVE_CUSTOMERS = ["Ananya Iyer", "Vikram Rao", "Priya Nair", "Rohan Kapoor", "Sneha Deshmukh", "Devansh Shah"];
const LIVE_MERCHANTS = ["Razorpay Gateway", "Orbit Retail Pvt Ltd", "Bluewave Logistics", "Verve Apparel Co"];

function buildLiveEvent(seq) {
  const id = `LIVE-${String(seq).padStart(4, "0")}`;
  const today = new Date().toISOString().slice(0, 10);
  const customer = LIVE_CUSTOMERS[seq % LIVE_CUSTOMERS.length];
  const source = LIVE_MERCHANTS[seq % LIVE_MERCHANTS.length];
  const baseAmt = (Math.floor(Math.random() * 65) + 5) * 500;
  const roll = seq % 5;

  if (roll === 0 || roll === 1) {
    return {
      transaction_id: id,
      customer_name: customer,
      source,
      date: today,
      bank_date: today,
      reference_id: `UTR-${id}`,
      bank_reference_id: `UTR-${id}`,
      company_amount: baseAmt,
      bank_amount: baseAmt,
    };
  }
  if (roll === 2) {
    const fee = Math.round(baseAmt * 0.02);
    return {
      transaction_id: id,
      customer_name: customer,
      source,
      date: today,
      bank_date: today,
      reference_id: `UTR-${id}`,
      bank_reference_id: `UTR-${id}`,
      company_amount: baseAmt,
      bank_amount: baseAmt - fee,
    };
  }
  if (roll === 3) {
    return {
      transaction_id: id,
      customer_name: customer,
      source,
      date: today,
      reference_id: `UTR-${id}`,
      company_amount: baseAmt,
      bank_amount: null,
    };
  }
  return {
    transaction_id: id,
    customer_name: customer,
    source,
    date: today,
    bank_date: today,
    reference_id: `UTR-${id}`,
    bank_reference_id: `UTR-${id}-A`,
    company_amount: baseAmt,
    bank_amount: baseAmt,
  };
}

export function ReconProvider({ children }) {
  const saved = useMemo(() => loadSavedState(), []);

  const [companyBatch, setCompanyBatch] = useState(() => saved?.companyBatch || defaultCompany);
  const [bankBatch, setBankBatch] = useState(() => saved?.bankBatch || defaultBank);
  const [manualRecords, setManualRecords] = useState(() => saved?.manualRecords || []);
  const [reviewState, setReviewState] = useState(() => saved?.reviewState || {});
  const [policy, setPolicy] = useState(() => saved?.policy || { feeTolerancePct: 0, dateWindowDays: 0 });
  const [operatorRole, setOperatorRole] = useState(() => saved?.operatorRole || "Senior Controller");
  const [liveSync, setLiveSync] = useState(false);
  const [liveSeq, setLiveSeq] = useState(() => saved?.liveSeq || 101);

  const baseResults = useMemo(
    () => reconcile(companyBatch, bankBatch, policy),
    [companyBatch, bankBatch, policy]
  );

  const enrichedBase = useMemo(
    () =>
      baseResults.map((r) => {
        const risk = scoreException(r);
        return {
          ...r,
          riskScore: risk.score,
          priority: risk.priority,
          daysPending: risk.daysPending ?? 0,
          slaBreached: risk.slaBreached,
          requiresDualApproval: risk.requiresDualApproval,
        };
      }),
    [baseResults]
  );

  const [auditLog, setAuditLog] = useState(() => {
    if (saved?.auditLog?.length) return saved.auditLog;
    const { time, isoTime } = formatNow();
    return [
      {
        id: "AUD-0001",
        time,
        isoTime,
        action: `Batch ingested — ${defaultCompany.length} company records, ${defaultBank.length} bank records loaded`,
        actor: "ReconAI",
        hash: shortHash("AUD-0001"),
      },
      {
        id: "AUD-0002",
        time,
        isoTime,
        action: `Reconciliation engine run — ${reconcile(defaultCompany, defaultBank).filter((r) => r.status === "Matched").length} matched automatically`,
        actor: "ReconAI",
        hash: shortHash("AUD-0002"),
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          companyBatch,
          bankBatch,
          manualRecords,
          reviewState,
          policy,
          operatorRole,
          liveSeq,
          auditLog: auditLog.slice(-200),
        })
      );
    } catch {
      // Ignore quota errors in restricted storage environments
    }
  }, [companyBatch, bankBatch, manualRecords, reviewState, policy, operatorRole, liveSeq, auditLog]);

  const enriched = useMemo(() => [...manualRecords, ...enrichedBase], [manualRecords, enrichedBase]);

  const records = useMemo(
    () =>
      enriched.map((r) => ({
        ...r,
        reviewStatus: reviewState[r.key]?.status || (r.status === "Matched" ? "auto-closed" : "open"),
        reviewedBy: reviewState[r.key]?.actor || null,
        reviewedAt: reviewState[r.key]?.at || null,
      })),
    [enriched, reviewState]
  );

  const metrics = useMemo(() => computeMetrics(records), [records]);

  const exceptions = useMemo(
    () => records.filter((r) => r.status !== "Matched").sort((a, b) => b.riskScore - a.riskScore),
    [records]
  );

  const logAction = useCallback((entry) => {
    const { time, isoTime } = formatNow();
    setAuditLog((prev) => {
      const id = `AUD-${String(prev.length + 1).padStart(4, "0")}`;
      const prevHash = prev[prev.length - 1]?.hash || "00000000";
      return [
        ...prev,
        {
          id,
          time,
          isoTime,
          ...entry,
          hash: shortHash(`${prevHash}:${id}:${entry.action}:${entry.actor}`),
        },
      ];
    });
  }, []);

  const canApproveRecord = useCallback(
    (record) => {
      if (record.requiresDualApproval && operatorRole !== "Senior Controller") {
        return {
          allowed: false,
          reason: `Amount ≥ ₹50,000 requires Senior Controller approval (currently ${operatorRole}).`,
        };
      }
      return { allowed: true };
    },
    [operatorRole]
  );

  const decide = useCallback(
    (record, decision) => {
      if (decision === "approved") {
        const check = canApproveRecord(record);
        if (!check.allowed) {
          logAction({
            action: `Blocked ${record.transaction_id} approval — ${check.reason}`,
            actor: operatorRole,
          });
          return check;
        }
      }
      const { time } = formatNow();
      setReviewState((prev) => ({
        ...prev,
        [record.key]: { status: decision, at: time, actor: operatorRole },
      }));
      logAction({
        action: `${decision === "approved" ? "Action approved" : "Action rejected"} for ${record.transaction_id} (${record.status})`,
        actor: operatorRole,
      });
      return { allowed: true };
    },
    [canApproveRecord, logAction, operatorRole]
  );

  const bulkDecide = useCallback(
    (targetRecords, decision) => {
      const eligible = [];
      let blockedCount = 0;
      for (const rec of targetRecords) {
        if (rec.status === "Matched" || rec.reviewStatus !== "open") continue;
        if (decision === "approved" && !canApproveRecord(rec).allowed) {
          blockedCount += 1;
          continue;
        }
        eligible.push(rec);
      }
      if (eligible.length === 0) return { updated: 0, blockedCount };

      const { time } = formatNow();
      setReviewState((prev) => {
        const next = { ...prev };
        for (const rec of eligible) {
          next[rec.key] = { status: decision, at: time, actor: operatorRole };
        }
        return next;
      });
      logAction({
        action: `Bulk ${decision} ${eligible.length} exception${eligible.length > 1 ? "s" : ""}${
          blockedCount ? ` (${blockedCount} skipped by Senior Controller policy)` : ""
        }`,
        actor: operatorRole,
      });
      return { updated: eligible.length, blockedCount };
    },
    [canApproveRecord, logAction, operatorRole]
  );

  const addManualTransaction = useCallback(
    (input, actorLabel = "Manual entry") => {
      const classified = classifyManual(input, records, policy);
      const risk = scoreException(classified);
      const enrichedManual = {
        ...classified,
        riskScore: risk.score,
        priority: risk.priority,
        daysPending: risk.daysPending ?? 0,
        slaBreached: risk.slaBreached,
        requiresDualApproval: risk.requiresDualApproval,
      };
      setManualRecords((prev) => [enrichedManual, ...prev]);

      logAction({
        action: `${classified.transaction_id} ingested (${actorLabel}) — classified as "${classified.status}"`,
        actor: actorLabel === "Live Stream" ? "Live Feed" : operatorRole,
      });

      return {
        ...enrichedManual,
        reviewStatus: classified.status === "Matched" ? "auto-closed" : "open",
      };
    },
    [records, policy, logAction, operatorRole]
  );

  const triggerLiveEvent = useCallback(() => {
    const evt = buildLiveEvent(liveSeq);
    setLiveSeq((s) => s + 1);
    return addManualTransaction(evt, "Live Stream");
  }, [liveSeq, addManualTransaction]);

  useEffect(() => {
    if (!liveSync) return undefined;
    const id = setInterval(() => {
      triggerLiveEvent();
    }, 6000);
    return () => clearInterval(id);
  }, [liveSync, triggerLiveEvent]);

  const clearManualTransactions = useCallback(() => {
    if (manualRecords.length === 0) return;
    setManualRecords([]);
    logAction({ action: "Cleared user-added and live-streamed transactions", actor: operatorRole });
  }, [manualRecords.length, logAction, operatorRole]);

  const importBatch = useCallback(
    (newCompany, newBank, label = "Custom CSV") => {
      setCompanyBatch(newCompany);
      setBankBatch(newBank);
      setManualRecords([]);
      setReviewState({});
      const result = reconcile(newCompany, newBank, policy);
      logAction({
        action: `Imported ${label} — ${newCompany.length} company, ${newBank.length} bank records (${
          result.filter((r) => r.status === "Matched").length
        } matched)`,
        actor: operatorRole,
      });
    },
    [policy, logAction, operatorRole]
  );

  const updatePolicy = useCallback(
    (nextPolicy) => {
      setPolicy(nextPolicy);
      logAction({
        action: `Updated matching policy (fee tolerance: ${nextPolicy.feeTolerancePct}%, date window: T+${nextPolicy.dateWindowDays})`,
        actor: operatorRole,
      });
    },
    [logAction, operatorRole]
  );

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setCompanyBatch(defaultCompany);
    setBankBatch(defaultBank);
    setManualRecords([]);
    setReviewState({});
    setPolicy({ feeTolerancePct: 0, dateWindowDays: 0 });
    setLiveSync(false);
    logAction({ action: "Reset workspace to baseline 60-record batch", actor: operatorRole });
  }, [logAction, operatorRole]);

  const value = useMemo(
    () => ({
      records,
      exceptions,
      metrics,
      auditLog,
      decide,
      bulkDecide,
      canApproveRecord,
      logAction,
      addManualTransaction,
      clearManualTransactions,
      importBatch,
      resetAllData,
      manualCount: manualRecords.length,
      policy,
      updatePolicy,
      operatorRole,
      setOperatorRole,
      liveSync,
      setLiveSync,
      triggerLiveEvent,
    }),
    [
      records,
      exceptions,
      metrics,
      auditLog,
      decide,
      bulkDecide,
      canApproveRecord,
      logAction,
      addManualTransaction,
      clearManualTransactions,
      importBatch,
      resetAllData,
      manualRecords.length,
      policy,
      updatePolicy,
      operatorRole,
      liveSync,
      triggerLiveEvent,
    ]
  );

  return <ReconContext.Provider value={value}>{children}</ReconContext.Provider>;
}

export function useRecon() {
  const ctx = useContext(ReconContext);
  if (!ctx) throw new Error("useRecon must be used within ReconProvider");
  return ctx;
}
