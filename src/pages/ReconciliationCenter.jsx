import { useRecon } from "../context/ReconContext";
import { ReconciliationTable } from "../components/ReconciliationTable";

export function ReconciliationCenter({ onSelect }) {
  const { records } = useRecon();
  return (
    <div>
      <div className="md:hidden">
        <h1 className="font-serif text-2xl font-semibold text-ink-900">Reconciliation Center</h1>
      </div>
      <p className="text-sm text-ink-500 md:mt-0">
        All {records.length} records from this batch and their classification.
      </p>
      <div className="mt-5">
        <ReconciliationTable
          records={records}
          onSelect={onSelect}
          showPriority
          enableActions
          exportName="reconai-reconciliation-center.csv"
        />
      </div>
    </div>
  );
}
