import { useMemo } from "react";
import { generateBriefing } from "../services/aiService";

export function Briefing({ metrics, exceptions }) {
  const text = useMemo(() => generateBriefing(metrics, exceptions), [metrics, exceptions]);
  return (
    <div className="relative overflow-hidden rounded-lg glass-dark px-5 py-4">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-400/30 blur-2xl" />
      <div className="mb-1.5 flex items-center gap-2 text-xs text-brand-200">
        <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-brand-300" />
        Daily finance briefing
      </div>
      <p className="relative text-sm leading-relaxed">{text}</p>
    </div>
  );
}
