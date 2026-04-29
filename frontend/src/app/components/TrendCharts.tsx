"use client";

import { useEffect, useState } from "react";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Area, AreaChart, Cell,
} from "recharts";
import { TrendingUp, TrendingDown, AlertTriangle, Users, Building2, DollarSign } from "lucide-react";

interface YearDatum {
  year: string;
  label: string;
  contracts: number;
  totalM: number;
  nonCompliant: number;
  vendors: number;
  ministries: number;
  avgValue: number;
  pctNonCompliant: number;
  [key: string]: number | string;
}

const CODE_META: Record<string, { label: string; color: string }> = {
  d: { label: "Health & Social (d)", color: "#6366f1" },
  b: { label: "Public Body (b)",     color: "#8b5cf6" },
  g: { label: "Only One Supplier (g)", color: "#f97316" },
  z: { label: "Non-Compliant (z)",   color: "#ef4444" },
  h: { label: "Emergency (h)",       color: "#64748b" },
  k: { label: "Treasury (k)",        color: "#84cc16" },
  j: { label: "Lawyers (j)",         color: "#10b981" },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TrendTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const d: YearDatum = payload[0]?.payload;
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 shadow-xl text-xs max-w-[220px]">
      <p className="font-bold text-gray-900 dark:text-white mb-2">{label}</p>
      {payload.map((p: { name: string; value: number; color: string }, i: number) => (
        <div key={i} className="flex justify-between gap-3">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-mono text-gray-700 dark:text-gray-300">{typeof p.value === "number" && p.value > 1000 ? `$${(p.value/1000).toFixed(1)}B` : p.value}</span>
        </div>
      ))}
      {d && (
        <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700 space-y-0.5 text-gray-500 dark:text-gray-400">
          <div className="flex justify-between gap-3"><span>Avg contract</span><span className="font-mono">${d.avgValue?.toLocaleString()}</span></div>
          <div className="flex justify-between gap-3"><span>Unique vendors</span><span className="font-mono">{d.vendors}</span></div>
          <div className="flex justify-between gap-3"><span>Non-compliant %</span><span className="font-mono text-red-500">{d.pctNonCompliant}%</span></div>
        </div>
      )}
    </div>
  );
}

function StatBadge({ label, value, sub, icon, trend }: { label: string; value: string; sub?: string; icon: React.ReactNode; trend?: "up" | "down" | "warn" }) {
  const accent = trend === "warn" ? "text-red-500" : trend === "up" ? "text-emerald-500" : trend === "down" ? "text-blue-500" : "text-indigo-500";
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
      <div className={`mb-1 ${accent}`}>{icon}</div>
      <p className="text-xs text-gray-400 uppercase tracking-wider">{label}</p>
      <p className={`text-xl font-bold mt-0.5 ${accent}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

type ViewMode = "contracts" | "value" | "noncompliant" | "avgvalue" | "stacked";

export default function TrendCharts() {
  const [data, setData] = useState<YearDatum[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("contracts");

  useEffect(() => {
    fetch("/api/trend-over-time")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setError("Failed to load trend data"); setLoading(false); });
  }, []);

  // Derived stats from most recent full year vs previous
  const recent = data.at(-2); // second-to-last (most recent complete)
  const prev = data.at(-3);
  const contractTrend = recent && prev ? ((recent.contracts - prev.contracts) / prev.contracts * 100).toFixed(1) : null;
  const valueTrend = recent && prev ? ((recent.totalM - prev.totalM) / prev.totalM * 100).toFixed(1) : null;
  const peakYear = data.reduce((best, d) => d.contracts > (best?.contracts ?? 0) ? d : best, data[0]);
  const highestAvg = data.reduce((best, d) => d.avgValue > (best?.avgValue ?? 0) ? d : best, data[0]);

  const VIEWS: { value: ViewMode; label: string }[] = [
    { value: "contracts",    label: "Contract Count" },
    { value: "value",        label: "Total Value ($M)" },
    { value: "noncompliant", label: "Non-Compliant" },
    { value: "avgvalue",     label: "Avg Contract Value" },
    { value: "stacked",      label: "Code Breakdown" },
  ];

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
          <TrendingUp size={15} className="text-indigo-500" />
          Sole-Source Trends Over Time
        </h2>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
          Fiscal year analysis from 2015–16 (first full disclosure year) to present.
        </p>
      </div>

      {/* Stat cards */}
      {data.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <StatBadge
            label="Peak disclosure year"
            value={peakYear?.label ?? "—"}
            sub={`${peakYear?.contracts.toLocaleString()} contracts`}
            icon={<TrendingUp size={16} />}
          />
          <StatBadge
            label="YoY contract change"
            value={contractTrend ? `${Number(contractTrend) > 0 ? "+" : ""}${contractTrend}%` : "—"}
            sub={`${recent?.label} vs ${prev?.label}`}
            icon={Number(contractTrend ?? 0) > 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            trend={Number(contractTrend ?? 0) > 0 ? "up" : "down"}
          />
          <StatBadge
            label="Highest avg contract year"
            value={highestAvg?.label ?? "—"}
            sub={`$${(highestAvg?.avgValue / 1e6).toFixed(1)}M avg`}
            icon={<DollarSign size={16} />}
            trend="warn"
          />
          <StatBadge
            label="YoY value change"
            value={valueTrend ? `${Number(valueTrend) > 0 ? "+" : ""}${valueTrend}%` : "—"}
            sub={`${recent?.label} vs ${prev?.label}`}
            icon={<TrendingUp size={16} />}
            trend={Number(valueTrend ?? 0) > 0 ? "warn" : "down"}
          />
        </div>
      )}

      {/* View toggle */}
      <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 flex flex-wrap gap-1.5">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            onClick={() => setView(v.value)}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              view === v.value
                ? "bg-indigo-600 text-white"
                : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-indigo-400"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Chart area */}
      <div className="px-6 py-6">
        {loading && <div className="h-72 flex items-center justify-center text-gray-400 text-sm">Loading trend data…</div>}
        {error && <div className="h-72 flex items-center justify-center text-red-500 text-sm">{error}</div>}

        {!loading && !error && data.length > 0 && (
          <>
            {/* Contract count — composed bar + line for non-compliant */}
            {view === "contracts" && (
              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart data={data} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#6b7280" }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: "#ef4444" }} />
                  <Tooltip content={<TrendTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="contracts" name="Contracts" fill="#6366f1" radius={[3, 3, 0, 0]} opacity={0.85}>
                    {data.map((d) => (
                      <Cell key={d.label} fill={d.year === "2015 - 2016" ? "#a5b4fc" : "#6366f1"} />
                    ))}
                  </Bar>
                  <Line yAxisId="right" type="monotone" dataKey="nonCompliant" name="Non-Compliant (z)" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}

            {/* Total value */}
            {view === "value" && (
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={data} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
                  <defs>
                    <linearGradient id="valueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} />
                  <YAxis tickFormatter={(v) => `$${v >= 1000 ? (v / 1000).toFixed(0) + "B" : v + "M"}`} tick={{ fontSize: 10, fill: "#6b7280" }} />
                  <Tooltip content={<TrendTooltip />} />
                  <Area type="monotone" dataKey="totalM" name="Total Value ($M)" stroke="#6366f1" strokeWidth={2} fill="url(#valueGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {/* Non-compliant count + % */}
            {view === "noncompliant" && (
              <>
                <div className="mb-3 flex items-center gap-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg px-4 py-2.5">
                  <AlertTriangle size={14} className="text-red-500 shrink-0" />
                  <p className="text-xs text-red-700 dark:text-red-300">
                    <strong>Non-compliant (z-code) contracts are accelerating.</strong>{" "}
                    2023–24 had the highest ever absolute count (45) and 2024–25 is on track to match it despite fewer total contracts.
                  </p>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={data} margin={{ top: 8, right: 40, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10, fill: "#ef4444" }} />
                    <Tooltip content={<TrendTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="nonCompliant" name="Non-Compliant Count" fill="#ef4444" radius={[3, 3, 0, 0]} opacity={0.85} />
                    <Line yAxisId="right" type="monotone" dataKey="pctNonCompliant" name="% of Year's Contracts" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </>
            )}

            {/* Avg contract value */}
            {view === "avgvalue" && (
              <>
                <div className="mb-3 flex items-center gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-2.5">
                  <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    <strong>2023–24 hit a record avg contract value of $3.68M</strong> — nearly double any prior year.
                    This coincides with record non-compliant counts, suggesting large-value contracts are evading competitive bidding.
                  </p>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={data} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 10, fill: "#6b7280" }} width={60} />
                    <Tooltip content={<TrendTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="avgValue" name="Avg Contract ($)" radius={[3, 3, 0, 0]}>
                      {data.map((d) => (
                        <Cell key={d.label} fill={d.avgValue > 2000000 ? "#ef4444" : d.avgValue > 1000000 ? "#f97316" : "#6366f1"} />
                      ))}
                    </Bar>
                    <Line type="monotone" dataKey="vendors" name="Unique Vendors" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} yAxisId={undefined} hide />
                  </ComposedChart>
                </ResponsiveContainer>
                <p className="text-xs text-gray-400 mt-2 text-center">Red bars = avg &gt; $2M · Orange = avg &gt; $1M</p>
              </>
            )}

            {/* Stacked code breakdown */}
            {view === "stacked" && (
              <>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                  Contract count per year by top justification codes. Code <strong>d</strong> (Health &amp; Social) and <strong>b</strong> (Public Body) have traded dominance over time.
                </p>
                <ResponsiveContainer width="100%" height={320}>
                  <ComposedChart data={data} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <Tooltip content={<TrendTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {Object.entries(CODE_META).map(([code, meta]) => (
                      <Bar
                        key={code}
                        dataKey={`code_${code}_count`}
                        name={meta.label}
                        stackId="codes"
                        fill={meta.color}
                        opacity={code === "z" ? 1 : 0.85}
                      />
                    ))}
                  </ComposedChart>
                </ResponsiveContainer>
              </>
            )}
          </>
        )}
      </div>

      {/* Insight footnotes */}
      {data.length > 0 && !loading && (
        <div className="px-6 pb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                <TrendingDown size={12} className="text-blue-500" /> Volume declining
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Contract count peaked at 3,362 in 2015–16 and has fallen ~77% to ~765 in 2024–25, suggesting tighter procurement controls or reporting changes.
              </p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                <DollarSign size={12} className="text-amber-500" /> Values inflating
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                While counts fell, avg contract value rose from $353K (2015–16) to $3.68M (2023–24) — a 10× increase. Fewer but much larger sole-source awards.
              </p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                <AlertTriangle size={12} className="text-red-500" /> Non-compliance rising
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                z-code rate is climbing: 1.0% of contracts in 2015–16 vs 5.7% in 2024–25. The share of non-compliant spend is growing faster than compliant spend.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
