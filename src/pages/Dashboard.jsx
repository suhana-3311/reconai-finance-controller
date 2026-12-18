import { useRecon } from "../context/ReconContext";
import { KPI } from "../components/KPI";
import { Briefing } from "../components/Briefing";
import { MatchedVsExceptionsChart, ExceptionsByTypeChart, ValueAtRiskBySeverityChart } from "../components/Charts";
import { ReconciliationTable } from "../components/ReconciliationTable";

function fmtINR(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

export function Dashboard({ onSelect }) {
  const { metrics, exceptions, records } = useRecon();

  return (
    <div className="space-y-6">
      <div className="md:hidden">
        <h1 className="font-serif text-2xl font-semibold text-ink-900">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-500">Batch processed across company and bank sources.</p>
      </div>

      <Briefing metrics={metrics} exceptions={exceptions} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KPI label="Total records" value={metrics.total} accent="ink" />
        <KPI label="Match rate" value={`${metrics.matchRate.toFixed(1)}%`} accent="sage" />
        <KPI label="Automatically resolved" value={metrics.matchedCount} accent="teal" />
        <KPI label="Unresolved exceptions" value={metrics.exceptionCount} accent="coral" />
        <KPI label="Value at risk" value={fmtINR(metrics.valueAtRisk)} accent="amber" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg glass-panel p-4">
          <div className="mb-3 text-sm font-medium text-ink-900">Matched vs. exceptions</div>
          <MatchedVsExceptionsChart matched={metrics.matchedCount} exceptions={metrics.exceptionCount} />
        </div>
        <div className="rounded-lg glass-panel p-4">
          <div className="mb-3 text-sm font-medium text-ink-900">Exceptions by type</div>
          <ExceptionsByTypeChart byType={metrics.byType} />
        </div>
        <div className="rounded-lg glass-panel p-4 lg:col-span-2">
          <div className="mb-3 text-sm font-medium text-ink-900">Financial value at risk by severity</div>
          <ValueAtRiskBySeverityChart records={records} />
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium text-ink-900">Highest-priority exceptions</div>
        </div>
        <ReconciliationTable
          records={exceptions.slice(0, 6)}
          onSelect={onSelect}
          showFilters={false}
          showPriority
          enableActions
        />
      </div>
    </div>
  );
}
