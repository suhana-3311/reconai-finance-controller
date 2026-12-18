import { useEffect, useState } from "react";
import { explainException } from "../services/aiService";

export function AIExplanation({ record }) {
  const [state, setState] = useState({ key: null, explanation: null });

  useEffect(() => {
    let cancelled = false;
    explainException(record).then((result) => {
      if (!cancelled) {
        setState({ key: record.key, explanation: result });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

  const loading = state.key !== record.key || !state.explanation;
  const explanation = state.explanation;

  if (loading) {
    return (
      <div className="animate-pulse space-y-2 rounded-lg glass-panel p-4">
        <div className="h-3 w-3/4 rounded bg-ink-100/70" />
        <div className="h-3 w-1/2 rounded bg-ink-100/70" />
        <div className="h-3 w-2/3 rounded bg-ink-100/70" />
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-brand-200/70 bg-brand-50/40 p-4 backdrop-blur-xl">
      <div>
        <div className="mb-1 flex items-center gap-1.5 text-xs text-brand-700">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          ReconAI explanation
        </div>
        <p className="text-sm leading-relaxed text-ink-900">{explanation.narrative}</p>
      </div>

      <div>
        <div className="mb-1.5 text-xs text-ink-500">Possible causes</div>
        <div className="space-y-1.5">
          {explanation.causes.map((c) => (
            <div key={c.cause} className="flex items-center gap-2 text-sm">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/60">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600" style={{ width: `${c.confidencePct}%` }} />
              </div>
              <span className="w-10 shrink-0 text-right font-mono text-xs tabular text-ink-500">
                {c.confidencePct}%
              </span>
              <span className="flex-1 text-ink-700">{c.cause}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-brand-200/60 pt-3">
        <div>
          <div className="text-xs text-ink-500">Recommended action</div>
          <p className="text-sm font-medium text-ink-900">{explanation.recommendedAction}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-xs text-ink-500">AI confidence</div>
          <div className={`font-mono text-sm font-semibold ${explanation.needsHumanReview ? "text-amber-700" : "text-sage-700"}`}>
            {explanation.aiConfidencePct}%
          </div>
        </div>
      </div>
      {explanation.needsHumanReview && (
        <div className="rounded-md bg-amber-50/80 px-3 py-2 text-xs text-amber-700">
          Confidence is below the auto-action threshold — this case is routed for human review.
        </div>
      )}
    </div>
  );
}
