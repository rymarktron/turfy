"use client";

import { useState, useRef, useEffect } from "react";
import {
  Sparkles, Play, Copy, Check, AlertTriangle, ChevronDown, ChevronUp,
  Loader2, Database, RotateCcw, FlaskConical, BarChart2, TableIcon,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip,
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell,
  Legend, LabelList,
} from "recharts";

interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  capped: boolean;
}

// ── Viz helpers ────────────────────────────────────────────────────────────

const CHART_COLORS = [
  "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#3b82f6",
  "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#84cc16",
];

function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") return parseFloat(v);
  return NaN;
}

function isNumericCol(col: string, rows: Record<string, unknown>[]): boolean {
  const vals = rows.map((r) => r[col]).filter((v) => v !== null && v !== undefined);
  if (vals.length === 0) return false;
  return vals.every((v) => !isNaN(toNum(v)));
}

function fmtAxis(val: number, isMoney: boolean): string {
  if (isMoney) {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(1)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
    return `$${val.toFixed(0)}`;
  }
  if (Math.abs(val) >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
  if (Math.abs(val) >= 1e3) return `${(val / 1e3).toFixed(0)}K`;
  return String(val);
}

function fmtTooltip(val: number, isMoney: boolean): string {
  if (isMoney) {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
    return `$${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  return val.toLocaleString();
}

type VizType = "bar-h" | "bar-v" | "line" | "pie" | "table-only";

interface VizConfig {
  viz: VizType;
  labelCol: string;
  numericCols: string[];
}

function detectViz(result: QueryResult): VizConfig {
  const { columns, rows } = result;
  const fallback: VizConfig = { viz: "table-only", labelCol: "", numericCols: [] };
  if (rows.length === 0 || columns.length < 2) return fallback;

  const numericCols = columns.filter((c) => isNumericCol(c, rows));
  const labelCols = columns.filter((c) => !numericCols.includes(c));
  if (numericCols.length === 0 || labelCols.length === 0) return fallback;

  // Time series: fiscal year / date / period label
  const timeCol = labelCols.find((c) =>
    /year|fiscal|date|period|month|quarter/i.test(c)
  );
  if (timeCol) return { viz: "line", labelCol: timeCol, numericCols };

  const labelCol = labelCols[0];
  // Small categorical + single metric → pie
  if (rows.length <= 7 && numericCols.length === 1)
    return { viz: "pie", labelCol, numericCols };
  // Rankings → horizontal bar (most human-readable)
  if (rows.length <= 40)
    return { viz: "bar-h", labelCol, numericCols: numericCols.slice(0, 3) };
  return { viz: "bar-v", labelCol, numericCols: numericCols.slice(0, 3) };
}

// Custom tooltip shared across charts
function ChartTooltip({
  active, payload, label, numericCols, isMoney,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
  numericCols: string[];
  isMoney: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg px-3 py-2 text-xs">
      <p className="font-semibold text-gray-700 dark:text-gray-200 mb-1 max-w-[200px] break-words">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {numericCols.length > 1 ? `${p.name}: ` : ""}
          <span className="font-mono font-bold">{fmtTooltip(p.value, isMoney)}</span>
        </p>
      ))}
    </div>
  );
}

function SmartChart({ result }: { result: QueryResult }) {
  const { viz, labelCol, numericCols } = detectViz(result);
  if (viz === "table-only") return null;

  const primaryMetric = numericCols[0];
  const isMoney = /value|amount|total|spend|cost|sum|dollar/i.test(primaryMetric);

  // Build chart data, mapping label col → _label
  const data = result.rows.map((r) => {
    const item: Record<string, unknown> = {
      _label: String(r[labelCol] ?? ""),
    };
    for (const nc of numericCols) item[nc] = toNum(r[nc]);
    return item;
  });

  const axisFormatter = (v: number) => fmtAxis(v, isMoney);

  if (viz === "bar-h") {
    const height = Math.min(Math.max(data.length * 34 + 40, 180), 600);
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 60, top: 5, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: "#9ca3af" }}
            tickFormatter={axisFormatter}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="_label"
            tick={{ fontSize: 11, fill: "#6b7280" }}
            width={165}
            tickFormatter={(s: string) => s.length > 24 ? s.slice(0, 24) + "…" : s}
            axisLine={false}
            tickLine={false}
          />
          <ReTooltip
            content={<ChartTooltip numericCols={numericCols} isMoney={isMoney} />}
            cursor={{ fill: "rgba(99,102,241,0.06)" }}
          />
          {numericCols.map((nc, i) => (
            <Bar key={nc} dataKey={nc} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[0, 6, 6, 0]} maxBarSize={28}>
              {numericCols.length === 1 && (
                <LabelList
                  dataKey={nc}
                  position="right"
                  formatter={(v: unknown) => fmtAxis(Number(v), isMoney)}
                  style={{ fontSize: 10, fill: "#6b7280", fontFamily: "monospace" }}
                />
              )}
            </Bar>
          ))}
          {numericCols.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (viz === "bar-v") {
    return (
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} margin={{ left: 10, right: 10, top: 10, bottom: 70 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          <XAxis
            dataKey="_label"
            tick={{ fontSize: 10, fill: "#6b7280" }}
            angle={-40}
            textAnchor="end"
            interval={0}
            tickFormatter={(s: string) => s.length > 18 ? s.slice(0, 18) + "…" : s}
          />
          <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} tickFormatter={axisFormatter} axisLine={false} tickLine={false} />
          <ReTooltip
            content={<ChartTooltip numericCols={numericCols} isMoney={isMoney} />}
            cursor={{ fill: "rgba(99,102,241,0.06)" }}
          />
          {numericCols.map((nc, i) => (
            <Bar key={nc} dataKey={nc} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[4, 4, 0, 0]} maxBarSize={32} />
          ))}
          {numericCols.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (viz === "line") {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="_label" tick={{ fontSize: 11, fill: "#6b7280" }} />
          <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} tickFormatter={axisFormatter} axisLine={false} tickLine={false} />
          <ReTooltip
            content={<ChartTooltip numericCols={numericCols} isMoney={isMoney} />}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {numericCols.map((nc, i) => (
            <Line
              key={nc}
              type="monotone"
              dataKey={nc}
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 4, strokeWidth: 0 }}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (viz === "pie") {
    const pieData = data.map((d) => ({
      name: String(d._label),
      value: toNum(d[primaryMetric] as unknown),
    }));
    const total = pieData.reduce((s, d) => s + d.value, 0);
    return (
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={100}
            innerRadius={45}
            paddingAngle={2}
              label={({ name, value }: { name?: string; value?: number }) => {
                const n = name ?? "";
                const pct = total > 0 ? (((value ?? 0) / total) * 100).toFixed(1) : "0.0";
                return `${n.length > 16 ? n.slice(0, 16) + "…" : n} ${pct}%`;
              }}
            labelLine
          >
            {pieData.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <ReTooltip
            formatter={(v: unknown) => [fmtTooltip(Number(v), isMoney), primaryMetric]}
            contentStyle={{ fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  return null;
}

function ResultsPanel({ result }: { result: QueryResult }) {
  const { viz } = detectViz(result);
  const hasChart = viz !== "table-only";
  const [tab, setTab] = useState<"chart" | "table">(hasChart ? "chart" : "table");

  return (
    <div>
      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {result.rowCount} row{result.rowCount !== 1 ? "s" : ""} returned
          {result.capped && <span className="text-amber-500 ml-1">(capped at 200)</span>}
        </span>
        {hasChart && (
          <div className="flex items-center gap-0.5 bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
            <button
              onClick={() => setTab("chart")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${tab === "chart" ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}
            >
              <BarChart2 size={12} /> Chart
            </button>
            <button
              onClick={() => setTab("table")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${tab === "table" ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}
            >
              <TableIcon size={12} /> Table
            </button>
          </div>
        )}
      </div>

      {/* Chart view */}
      {tab === "chart" && hasChart && (
        <div className="rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 mb-2">
          <SmartChart result={result} />
        </div>
      )}

      {/* Table view */}
      {tab === "table" && (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                {result.columns.map((col) => (
                  <th key={col} className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
              {result.rows.map((row, i) => (
                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  {result.columns.map((col) => {
                    const val = row[col];
                    const isNum =
                      typeof val === "number" ||
                      (typeof val === "string" && !isNaN(Number(val)) && val.trim() !== "");
                    const display =
                      val === null || val === undefined ? (
                        <span className="text-gray-300 dark:text-gray-600">null</span>
                      ) : (
                        String(val)
                      );
                    return (
                      <td
                        key={col}
                        className={`px-3 py-2 font-mono whitespace-nowrap max-w-[240px] truncate ${isNum ? "text-right text-indigo-600 dark:text-indigo-400" : "text-gray-700 dark:text-gray-300"}`}
                      >
                        {display}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const EXAMPLES = [
  {
    category: "Non-Compliance",
    color: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300",
    dot: "bg-red-400",
    prompts: [
      "Which ministries have the most non-compliant (z-code) contracts?",
      "Show the top 10 vendors with non-compliant contracts, ordered by total value",
      "What is the average contract value for non-compliant vs compliant sole-source contracts?",
    ],
  },
  {
    category: "Concentration & Outliers",
    color: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-400",
    prompts: [
      "Which vendors appear most frequently under the 'only one supplier' justification code?",
      "Show contracts over $5 million and which ministry awarded them",
      "Find vendors who received contracts across the most different ministries",
    ],
  },
  {
    category: "Trends & Patterns",
    color: "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-400",
    prompts: [
      "Show total sole-source contract value by fiscal year and justification code",
      "Which ministry increased sole-source spending the most from 2022-23 to 2023-24?",
      "Find vendors that appear under emergency (h) codes more than twice",
    ],
  },
  {
    category: "Vendor Deep Dives",
    color: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300",
    dot: "bg-green-400",
    prompts: [
      "Show all contracts for Alberta Health Services with amounts and dates",
      "What services did Catholic Social Services provide across all contracts?",
      "List all law firms (code j) and their total contract values, ranked",
    ],
  },
];

function SqlBlock({ sql, onCopy }: { sql: string; onCopy: () => void }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(sql);
    setCopied(true);
    onCopy();
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="relative rounded-xl bg-gray-950 border border-gray-700 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Database size={12} />
          <span>PostgreSQL</span>
        </div>
        <button
          onClick={copy}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
        >
          {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="text-sm text-green-300 font-mono p-4 overflow-x-auto leading-relaxed whitespace-pre">
        {sql}
      </pre>
    </div>
  );
}



export default function QueryLab() {
  const [question, setQuestion] = useState("");
  const [sql, setSql] = useState("");
  const [explanation, setExplanation] = useState("");
  const [sqlWarning, setSqlWarning] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [sqlOpen, setSqlOpen] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [running, setRunning] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [question]);

  function reset() {
    setQuestion("");
    setSql("");
    setExplanation("");
    setSqlWarning(null);
    setResult(null);
    setGenError(null);
    setRunError(null);
  }

  async function generate(q?: string) {
    const prompt = (q ?? question).trim();
    if (!prompt) return;
    if (q) setQuestion(q);

    setGenerating(true);
    setGenError(null);
    setSql("");
    setExplanation("");
    setSqlWarning(null);
    setResult(null);
    setRunError(null);

    try {
      const res = await fetch("/api/nl-to-sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: prompt }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSql(data.sql);
      setExplanation(data.explanation);
      setSqlWarning(data.warning ?? null);
      setSqlOpen(true);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to generate SQL");
    } finally {
      setGenerating(false);
    }
  }

  async function runQuery() {
    if (!sql) return;
    setRunning(true);
    setRunError(null);
    setResult(null);

    try {
      const res = await fetch("/api/run-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResult(data);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Query execution failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">

      {/* Example prompts */}
      <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
          Try an example
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {EXAMPLES.map((cat) => (
            <div key={cat.category} className={`rounded-lg border p-3 ${cat.color}`}>
              <div className="flex items-center gap-1.5 mb-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dot}`} />
                <span className="text-xs font-semibold">{cat.category}</span>
              </div>
              <ul className="space-y-1.5">
                {cat.prompts.map((p) => (
                  <li key={p}>
                    <button
                      onClick={() => generate(p)}
                      className="text-left text-xs leading-snug hover:underline underline-offset-2 opacity-80 hover:opacity-100 transition-opacity"
                    >
                      {p}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="px-6 py-5">
        <div className="flex gap-3 items-start">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generate(); } }}
              placeholder="e.g. Which vendors received the most sole-source contracts in 2023-24?"
              rows={1}
              className="w-full resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 overflow-hidden"
            />
          </div>
          <button
            onClick={() => generate()}
            disabled={generating || !question.trim()}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors shrink-0"
          >
            {generating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {generating ? "Generating…" : "Generate SQL"}
          </button>
          {(sql || question) && (
            <button
              onClick={reset}
              title="Reset"
              className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors shrink-0"
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
        <p className="text-xs text-gray-400 mt-1.5 ml-1">Press Enter to generate · Shift+Enter for new line</p>

        {genError && (
          <div className="mt-3 flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
            <AlertTriangle size={14} /> {genError}
          </div>
        )}

        {/* Generated SQL */}
        {sql && (
          <div className="mt-5 space-y-3">
            {explanation && (
              <div className="flex items-start gap-2 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-lg px-4 py-2.5">
                <Sparkles size={13} className="text-indigo-500 shrink-0 mt-0.5" />
                <p className="text-xs text-indigo-700 dark:text-indigo-300">{explanation}</p>
              </div>
            )}

            {sqlWarning && (
              <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-2.5">
                <AlertTriangle size={13} className="text-amber-500 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 dark:text-amber-300">{sqlWarning}</p>
              </div>
            )}

            {/* Collapsible SQL block */}
            <div>
              <button
                onClick={() => setSqlOpen((s) => !s)}
                className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-2 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                {sqlOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                SQL Query
              </button>
              {sqlOpen && <SqlBlock sql={sql} onCopy={() => {}} />}
            </div>

            {/* Run button */}
            <div className="flex items-center gap-3">
              <button
                onClick={runQuery}
                disabled={running}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                {running ? "Running…" : "Run Query"}
              </button>
              <span className="text-xs text-gray-400">Results capped at 200 rows · read-only</span>
            </div>

            {runError && (
              <div className="flex items-start gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span className="font-mono text-xs">{runError}</span>
              </div>
            )}

            {result && (
              <ResultsPanel result={result} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
