import Papa from "papaparse";

/**
 * Prevents spreadsheet formula injection (CSV Injection) when opening exported files in Excel/Sheets.
 */
export function sanitizeCsvCell(value) {
  if (value == null) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Normalizes parsed CSV/JSON rows into ReconAI transaction objects.
 * Supports common ERP/bank/Razorpay header aliases.
 */
export function normalizeTransactionRows(rows, fallbackSource = "Imported CSV") {
  if (!Array.isArray(rows)) return [];
  const normalized = [];

  rows.forEach((raw, idx) => {
    if (!raw || typeof raw !== "object") return;
    const lower = {};
    for (const [k, v] of Object.entries(raw)) {
      lower[String(k).trim().toLowerCase().replace(/[\s-]+/g, "_")] = v;
    }

    const txId = String(
      lower.transaction_id ?? lower.tx_id ?? lower.id ?? lower.order_id ?? lower.payment_id ?? `IMP-${idx + 1}`
    ).trim();
    const rawAmount = lower.amount ?? lower.net_amount ?? lower.total ?? lower.value ?? 0;
    const amount = Number(String(rawAmount).replace(/[^0-9.-]/g, ""));
    if (!txId || !Number.isFinite(amount)) return;

    const dateVal = String(
      lower.date ?? lower.settled_at ?? lower.created_at ?? lower.transaction_date ?? new Date().toISOString().slice(0, 10)
    )
      .trim()
      .slice(0, 10);

    normalized.push({
      transaction_id: txId,
      reference_id: String(lower.reference_id ?? lower.utr ?? lower.rrn ?? lower.ref ?? `REF-${txId}`).trim(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? dateVal : new Date().toISOString().slice(0, 10),
      customer_name: String(lower.customer_name ?? lower.customer ?? lower.party ?? "Imported Customer").trim(),
      amount: Math.round(amount * 100) / 100,
      currency: String(lower.currency ?? "INR").trim().toUpperCase(),
      source: String(lower.source ?? lower.merchant ?? lower.gateway ?? fallbackSource).trim(),
      payment_status: String(lower.payment_status ?? lower.status ?? "Settled").trim(),
    });
  });

  return normalized;
}

export function parseTransactionFile(file, fallbackSource) {
  return new Promise((resolve, reject) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "json") {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "[]"));
          const rows = Array.isArray(parsed) ? parsed : parsed.records || parsed.transactions || [];
          resolve(normalizeTransactionRows(rows, fallbackSource));
        } catch (err) {
          reject(new Error(`Invalid JSON file: ${err.message}`));
        }
      };
      reader.onerror = () => reject(new Error("Could not read JSON file."));
      reader.readAsText(file);
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors?.length && results.data.length === 0) {
          reject(new Error(results.errors[0].message));
          return;
        }
        resolve(normalizeTransactionRows(results.data, fallbackSource));
      },
      error: (err) => reject(err),
    });
  });
}

export function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const safeRows = rows.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = sanitizeCsvCell(v);
    }
    return out;
  });
  const csv = Papa.unparse(safeRows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
