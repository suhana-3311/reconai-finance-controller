import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const PIE_COLORS = ["#2B7FFF", "#C1502E"];

const TYPE_COLORS = {
  "Amount Mismatch": "#B98A0E",
  "Missing in Bank": "#C1502E",
  "Unrecorded Receipt": "#C1502E",
  Duplicate: "#2A6F77",
  "Needs Review": "#4C5C78",
};

function fmtINR(n) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function MatchedVsExceptionsChart({ matched, exceptions }) {
  const data = [
    { name: "Matched", value: matched },
    { name: "Exceptions", value: exceptions },
  ];
  return (
    <div className="flex h-52 flex-wrap items-center justify-center gap-6 sm:justify-start">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={48} outerRadius={74} paddingAngle={2} stroke="none">
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={PIE_COLORS[i]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2.5 text-sm">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[i] }} />
            <span className="min-w-[82px] text-ink-500">{d.name}</span>
            <span className="font-mono font-semibold tabular text-ink-900">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExceptionsByTypeChart({ byType }) {
  const data = Object.entries(byType).map(([name, value]) => ({ name, value }));
  return (
    <div className="h-52">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="#EEF1F5" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "#8C9BB5" }} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            tick={{ fontSize: 11, fill: "#4C5C78" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: "#EEF1F5" }} />
          <Bar dataKey="value" radius={[0, 3, 3, 0]} barSize={16}>
            {data.map((d) => (
              <Cell key={d.name} fill={TYPE_COLORS[d.name] || "#4C5C78"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ValueAtRiskBySeverityChart({ records }) {
  const bySeverity = { High: 0, Medium: 0, Low: 0 };
  for (const r of records) {
    if (r.status === "Matched") continue;
    bySeverity[r.priority] = (bySeverity[r.priority] || 0) + (r.amount || 0);
  }
  const data = ["High", "Medium", "Low"].map((name) => ({ name, value: bySeverity[name] }));
  const colors = { High: "#C1502E", Medium: "#B98A0E", Low: "#8C9BB5" };

  return (
    <div className="h-52">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="#EEF1F5" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#4C5C78" }} axisLine={false} tickLine={false} />
          <YAxis
            tickFormatter={(v) => `₹${fmtINR(v)}`}
            tick={{ fontSize: 11, fill: "#8C9BB5" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`} cursor={{ fill: "#EEF1F5" }} />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} barSize={48}>
            {data.map((d) => (
              <Cell key={d.name} fill={colors[d.name]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
