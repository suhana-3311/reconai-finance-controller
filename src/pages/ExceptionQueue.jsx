import { useRecon } from "../context/ReconContext";
import { ReconciliationTable } from "../components/ReconciliationTable";

export function ExceptionQueue({ onSelect }) {
  const { exceptions } = useRecon();
  const open = exceptions.filter((r) => r.reviewStatus === "open");
  const resolved = exceptions.filter((r) => r.reviewStatus !== "open");

  return (
    <div className="space-y-8">
      <div>
        <div className="md:hidden">
          <h1 className="font-serif text-2xl font-semibold text-ink-900">Exception queue</h1>
        </div>
        <p className="text-sm text-ink-500">
          Sorted by financial risk score, highest first. Use checkboxes for bulk actions or quick approve/reject.
        </p>
        <div className="mt-5">
          <ReconciliationTable
            records={open}
            onSelect={onSelect}
            showPriority
            enableActions
            exportName="reconai-open-exceptions.csv"
          />
        </div>
      </div>

      {resolved.length > 0 && (
        <div>
          <div className="mb-3 text-sm font-medium text-ink-900">Reviewed ({resolved.length})</div>
          <ReconciliationTable
            records={resolved}
            onSelect={onSelect}
            showFilters={false}
            showPriority
            exportName="reconai-reviewed-exceptions.csv"
          />
        </div>
      )}
    </div>
  );
}
