"use client";

import { useState, useMemo, useEffect } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Treemap,
} from "recharts";
import { AlertTriangle, ChevronDown, ChevronUp, Info, Eye, EyeOff, Copy, Check } from "lucide-react";

// ── Data ──────────────────────────────────────────────────────────────────────

interface JustRow {
  code: string;
  label: string;
  fullDescription: string;
  compliant: boolean;
  color: string;
  contractCount: number;
  totalValueM: number;
  avgValue: number;
  minValue: number;
  maxValue: number;
  medianValue: number;
  vendorCount: number;
  ministryCount: number;
  pctContracts: number;
  pctValue: number;
  // Derived cluster
  cluster: "dominant" | "high-value" | "moderate" | "niche" | "non-compliant";
  clusterInsight: string;
  sqlQuery: string;
}

const JUSTIFICATIONS: JustRow[] = [
  {
    code: "d", label: "Health & Social Services", compliant: true, color: "#6366f1",
    fullDescription: "Health services and social services",
    contractCount: 7825, totalValueM: 12753.48, avgValue: 1629837, minValue: 23, maxValue: 109614451, medianValue: 147595,
    vendorCount: 2605, ministryCount: 22, pctContracts: 50.38, pctValue: 69.92,
    cluster: "dominant",
    clusterInsight: "Accounts for half of all contracts and 70% of total value. The massive avg contract size ($1.6M) and high vendor diversity (2,605) suggest genuine specialist procurement — but the $109M single-contract outlier and 22 ministries warrant value-for-money review.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'd'  -- Health & Social Services
GROUP BY 1;`
  },
  {
    code: "b", label: "Public Body / Non-Profit", compliant: true, color: "#8b5cf6",
    fullDescription: "Procurement from a public body or non-profit organization",
    contractCount: 3570, totalValueM: 3603.39, avgValue: 1009353, minValue: 750, maxValue: 1476545085, medianValue: 111563,
    vendorCount: 1261, ministryCount: 47, pctContracts: 22.98, pctValue: 19.76,
    cluster: "high-value",
    clusterInsight: "The $1.48B single contract outlier is extreme — likely an intergovernmental transfer rather than a procurement. The median ($111K) vs mean ($1M) gap is the widest of all codes, indicating a small number of very large transfers skewing the category.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'b'  -- Public Body / Non-Profit
GROUP BY 1;`
  },
  {
    code: "g", label: "Only One Supplier", compliant: true, color: "#f97316",
    fullDescription: "Only one supplier is able to meet the requirements",
    contractCount: 2280, totalValueM: 1197.94, avgValue: 525413, minValue: 1380, maxValue: 92000000, medianValue: 53823,
    vendorCount: 1368, ministryCount: 58, pctContracts: 14.68, pctValue: 6.57,
    cluster: "moderate",
    clusterInsight: "The hardest code to verify independently — 'only one supplier' is a subjective judgement. With 1,368 unique vendors across 58 ministries the claims are plausibly genuine, but the $92M maximum and 14.68% of all contracts deserves periodic competitive market testing.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'g'  -- Only One Supplier
GROUP BY 1;`
  },
  {
    code: "j", label: "Lawyers & Notaries", compliant: true, color: "#10b981",
    fullDescription: "Services provided by lawyers and notaries",
    contractCount: 967, totalValueM: 83.77, avgValue: 86631, minValue: 750, maxValue: 2308500, medianValue: 30000,
    vendorCount: 199, ministryCount: 18, pctContracts: 6.23, pctValue: 0.46,
    cluster: "niche",
    clusterInsight: "Low average value ($87K), low total share (0.46% of value) — consistent with professional services billing. The concentration in 199 vendors across 18 ministries is narrow but expected for specialized legal work.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'j'  -- Lawyers & Notaries
GROUP BY 1;`
  },
  {
    code: "h", label: "Emergency / Urgency", compliant: true, color: "#64748b",
    fullDescription: "Unforeseeable situation of urgency; services could not be obtained via open procurement",
    contractCount: 334, totalValueM: 173.04, avgValue: 518088, minValue: 1020, maxValue: 10167360, medianValue: 139572,
    vendorCount: 229, ministryCount: 29, pctContracts: 2.15, pctValue: 0.95,
    cluster: "moderate",
    clusterInsight: "High avg value ($518K) for an 'emergency' code raises questions — genuine emergencies often have small, immediate scope. The 229 unique vendors and 29 ministries spread suggests varied use, but recurrent vendors under 'urgency' justifications warrant scrutiny.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'h'  -- Emergency / Urgency
GROUP BY 1;`
  },
  {
    code: "z", label: "Outside Permitted Situations", compliant: false, color: "#ef4444",
    fullDescription: "Sole-sourced outside Alberta's 12 permitted situations — non-compliant designation",
    contractCount: 307, totalValueM: 255.48, avgValue: 832184, minValue: 2500, maxValue: 40000000, medianValue: 70000,
    vendorCount: 224, ministryCount: 33, pctContracts: 1.98, pctValue: 1.40,
    cluster: "non-compliant",
    clusterInsight: "This is the highest-risk code. The avg contract ($832K) is the second highest after 'k', meaning non-compliant contracts are not trivial — they're substantial. $255M in non-compliant spend across 33 ministries and 224 vendors is a systemic issue, not isolated incidents.",
    sqlQuery: `-- Non-compliant contracts (code 'z') — outside all 12 permitted situations
SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'z'  -- ⚠ Non-compliant
GROUP BY 1;

-- Top vendors under non-compliant code
SELECT vendor, COUNT(*) AS contracts, ROUND(SUM(amount)/1e6,2) AS total_m
FROM ab.ab_sole_source
WHERE permitted_situations = 'z' AND amount > 0
GROUP BY vendor
ORDER BY total_m DESC
LIMIT 10;`
  },
  {
    code: "i", label: "Confidential / Privileged", compliant: true, color: "#ec4899",
    fullDescription: "Confidential or privileged acquisitions — open bidding would compromise government confidentiality",
    contractCount: 94, totalValueM: 12.15, avgValue: 129238, minValue: 4000, maxValue: 2185000, medianValue: 35150,
    vendorCount: 78, ministryCount: 24, pctContracts: 0.61, pctValue: 0.07,
    cluster: "niche",
    clusterInsight: "Small volume and low total value. The confidential designation makes independent audit difficult by design. The 78 vendors across 24 ministries is relatively dispersed — less likely to represent concentrated vendor capture.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'i'  -- Confidential / Privileged
GROUP BY 1;`
  },
  {
    code: "k", label: "Treasury Services", compliant: true, color: "#84cc16",
    fullDescription: "Treasury services",
    contractCount: 74, totalValueM: 146.04, avgValue: 1973545, minValue: 600, maxValue: 70000000, medianValue: 80425,
    vendorCount: 39, ministryCount: 3, pctContracts: 0.48, pctValue: 0.80,
    cluster: "high-value",
    clusterInsight: "Highest avg contract value of all codes ($1.97M), concentrated in just 3 ministries with 39 vendors. The $70M maximum contract and narrow ministry scope suggests this category is dominated by a few large financial services relationships — high concentration risk.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'k'  -- Treasury Services
GROUP BY 1;

-- Concentration check: top vendors
SELECT vendor, ministry, COUNT(*) AS n, ROUND(SUM(amount)/1e6,2) AS total_m
FROM ab.ab_sole_source
WHERE permitted_situations = 'k' AND amount > 0
GROUP BY vendor, ministry
ORDER BY total_m DESC
LIMIT 5;`
  },
  {
    code: "l", label: "No Bids Received", compliant: true, color: "#14b8a6",
    fullDescription: "No bids received in response to a call for tenders",
    contractCount: 38, totalValueM: 8.59, avgValue: 226057, minValue: 10500, maxValue: 1300000, medianValue: 97500,
    vendorCount: 31, ministryCount: 15, pctContracts: 0.24, pctValue: 0.05,
    cluster: "niche",
    clusterInsight: "Technically compliant — a tender was issued but no competitive bids were received. However repeated 'no bids' for the same vendor category can indicate market signalling or specifications written to exclude competition.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  ROUND(PERCENTILE_CONT(0.5)
    WITHIN GROUP (ORDER BY amount)::numeric)         AS median_value,
  COUNT(DISTINCT vendor)                             AS vendor_count,
  COUNT(DISTINCT ministry)                           AS ministry_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'l'  -- No Bids Received
GROUP BY 1;`
  },
  {
    code: "c", label: "Promo / Outside Alberta", compliant: true, color: "#3b82f6",
    fullDescription: "Services for representational or promotional purposes outside Alberta",
    contractCount: 38, totalValueM: 0.79, avgValue: 20719, minValue: 10000, maxValue: 55000, medianValue: 18075,
    vendorCount: 33, ministryCount: 3, pctContracts: 0.24, pctValue: 0.00,
    cluster: "niche",
    clusterInsight: "Very low value ($21K avg), narrow purpose. Low risk category — small promotional spend outside province with tight value range ($10K–$55K) and high vendor diversity relative to contract count.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  COUNT(DISTINCT vendor)                             AS vendor_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'c'  -- Promo / Outside Alberta
GROUP BY 1;`
  },
  {
    code: "f", label: "Sporting / Convention Facility", compliant: true, color: "#f59e0b",
    fullDescription: "Commercial agreements for sporting or convention facilities incompatible with NWPTA",
    contractCount: 4, totalValueM: 4.11, avgValue: 1026925, minValue: 15000, maxValue: 4000000, medianValue: 46350,
    vendorCount: 4, ministryCount: 2, pctContracts: 0.03, pctValue: 0.02,
    cluster: "niche",
    clusterInsight: "Very small sample (4 contracts). One $4M outlier heavily skews the average. Essentially statistical noise — insufficient data for pattern analysis.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  COUNT(DISTINCT vendor)                             AS vendor_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'f'  -- Sporting / Convention Facility
GROUP BY 1;`
  },
  {
    code: "a", label: "Philanthropic / Prison / Disabilities", compliant: true, color: "#a78bfa",
    fullDescription: "Procurement from philanthropic institutions, prison labour, or persons with disabilities",
    contractCount: 2, totalValueM: 0.43, avgValue: 217333, minValue: 159666, maxValue: 275000, medianValue: 217333,
    vendorCount: 2, ministryCount: 2, pctContracts: 0.01, pctValue: 0.00,
    cluster: "niche",
    clusterInsight: "Only 2 contracts — negligible from an analytics standpoint. Represents a specific social procurement mechanism that is rarely used.",
    sqlQuery: `SELECT
  permitted_situations                               AS code,
  COUNT(*)                                           AS contract_count,
  ROUND(SUM(amount) / 1e6, 2)                        AS total_value_m,
  ROUND(AVG(amount))                                 AS avg_value,
  MIN(amount)                                        AS min_value,
  MAX(amount)                                        AS max_value,
  COUNT(DISTINCT vendor)                             AS vendor_count
FROM ab.ab_sole_source
WHERE amount > 0
  AND permitted_situations = 'a'  -- Philanthropic / Prison / Disabilities
GROUP BY 1;`
  },
];

const CLUSTER_META: Record<JustRow["cluster"], { label: string; color: string; description: string }> = {
  dominant:       { label: "Dominant",      color: "#6366f1", description: "Controls the majority of contract volume and/or spend" },
  "high-value":   { label: "High Value",    color: "#f97316", description: "Disproportionately high average or total contract value relative to count" },
  moderate:       { label: "Moderate Risk", color: "#f59e0b", description: "Significant volume or value with limited verifiability" },
  niche:          { label: "Niche",         color: "#10b981", description: "Low volume, low value, narrow purpose — lower systemic risk" },
  "non-compliant":{ label: "Non-Compliant", color: "#ef4444", description: "Outside permitted situations — highest audit priority" },
};

type Metric = "contractCount" | "totalValueM" | "avgValue" | "medianValue" | "vendorCount" | "ministryCount" | "pctContracts" | "pctValue";
type ChartType = "bar" | "bar-horizontal" | "pie" | "treemap" | "radar";

const METRIC_OPTIONS: { value: Metric; label: string; format: (v: number) => string }[] = [
  { value: "contractCount",  label: "Contract Count",     format: (v) => v.toLocaleString() },
  { value: "totalValueM",    label: "Total Value ($M)",   format: (v) => `$${v.toFixed(1)}M` },
  { value: "avgValue",       label: "Avg Contract ($)",   format: (v) => `$${v.toLocaleString()}` },
  { value: "medianValue",    label: "Median Contract ($)", format: (v) => `$${v.toLocaleString()}` },
  { value: "vendorCount",    label: "Unique Vendors",     format: (v) => v.toLocaleString() },
  { value: "ministryCount",  label: "Ministries",         format: (v) => v.toLocaleString() },
  { value: "pctContracts",   label: "% of Contracts",     format: (v) => `${v.toFixed(2)}%` },
  { value: "pctValue",       label: "% of Value",         format: (v) => `${v.toFixed(2)}%` },
];

const CHART_TYPES: { value: ChartType; label: string }[] = [
  { value: "bar",            label: "Bar (vertical)" },
  { value: "bar-horizontal", label: "Bar (horizontal)" },
  { value: "pie",            label: "Pie Chart" },
  { value: "treemap",        label: "Treemap" },
  { value: "radar",          label: "Radar" },
];

// ── Tooltip helpers ───────────────────────────────────────────────────────────

function fmt(metric: Metric, v: number) {
  return METRIC_OPTIONS.find((m) => m.value === metric)!.format(v);
}

interface CustomTooltipProps {
  active?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: readonly any[];
  metric: Metric;
}

function CustomTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as JustRow;
  const metricLabel = METRIC_OPTIONS.find((m) => m.value === metric)!.label;
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 shadow-xl max-w-xs text-sm">
      <div className="flex items-center gap-2 mb-1">
        <span className="inline-flex items-center justify-center w-6 h-6 rounded text-white text-xs font-bold" style={{ backgroundColor: d.color }}>{d.code}</span>
        <span className="font-semibold text-gray-900 dark:text-white">{d.label}</span>
        {!d.compliant && <span className="text-red-500 text-xs">⚠ Non-compliant</span>}
      </div>
      <p className="text-gray-400 dark:text-gray-500 text-xs mb-2">{d.fullDescription}</p>
      <p className="font-mono font-semibold text-gray-900 dark:text-white">{metricLabel}: {fmt(metric, d[metric] as number)}</p>
      <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
        <span>Contracts: <b className="text-gray-700 dark:text-gray-300">{d.contractCount.toLocaleString()}</b></span>
        <span>Value: <b className="text-gray-700 dark:text-gray-300">${d.totalValueM.toFixed(1)}M</b></span>
        <span>Avg: <b className="text-gray-700 dark:text-gray-300">${d.avgValue.toLocaleString()}</b></span>
        <span>Median: <b className="text-gray-700 dark:text-gray-300">${d.medianValue.toLocaleString()}</b></span>
        <span>Vendors: <b className="text-gray-700 dark:text-gray-300">{d.vendorCount}</b></span>
        <span>Ministries: <b className="text-gray-700 dark:text-gray-300">{d.ministryCount}</b></span>
      </div>
    </div>
  );
}

// ── Treemap custom content ────────────────────────────────────────────────────
interface TreemapContentProps {
  x?: number; y?: number; width?: number; height?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  root?: any; depth?: number; value?: number; name?: string; color?: string;
}

function TreemapContent({ x = 0, y = 0, width = 0, height = 0, color, name, value }: TreemapContentProps) {
  if (width < 20 || height < 20) return null;
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={width - 2} height={height - 2} fill={color} rx={4} opacity={0.85} />
      {width > 50 && height > 30 && (
        <>
          <text x={x + 8} y={y + 18} fill="white" fontSize={Math.min(13, width / 5)} fontWeight={700}>{name}</text>
          {height > 44 && (
            <text x={x + 8} y={y + 33} fill="white" fontSize={10} opacity={0.85}>{value}</text>
          )}
        </>
      )}
    </g>
  );
}

// ── Data table ────────────────────────────────────────────────────────────────

function SqlRow({ row }: { row: JustRow }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  function copySql() {
    navigator.clipboard.writeText(row.sqlQuery).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <>
      <tr
        className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
      >
        <td className="px-4 py-3 whitespace-nowrap">
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded text-white text-sm font-bold"
            style={{ backgroundColor: row.color }}
          >
            {row.code}
          </span>
        </td>
        <td className="px-4 py-3 text-sm text-gray-800 dark:text-gray-200 max-w-[200px]">
          <div className="font-medium">{row.label}</div>
          {!row.compliant && (
            <span className="text-xs text-red-500 font-medium">⚠ Non-compliant</span>
          )}
        </td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">{row.contractCount.toLocaleString()}</td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">${row.totalValueM.toFixed(1)}M</td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">${row.avgValue.toLocaleString()}</td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">${row.medianValue.toLocaleString()}</td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">{row.vendorCount}</td>
        <td className="px-4 py-3 text-sm font-mono text-right text-gray-700 dark:text-gray-300">{row.ministryCount}</td>
        <td className="px-4 py-3 text-right">
          <button
            onClick={() => setOpen((s) => !s)}
            title={open ? "Hide SQL" : "Show SQL query"}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
              open
                ? "bg-gray-800 text-green-300"
                : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600"
            }`}
          >
            {open ? <EyeOff size={12} /> : <Eye size={12} />}
            SQL
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-gray-950">
          <td colSpan={9} className="px-4 pb-3 pt-0">
            <div className="relative">
              <button
                onClick={copySql}
                className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 text-xs rounded bg-gray-700 hover:bg-gray-600 text-gray-200 transition-colors z-10"
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <pre className="text-xs font-mono text-green-300 pt-3 pb-2 pr-20 overflow-x-auto leading-relaxed whitespace-pre">
                {row.sqlQuery}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function DataTable({ rows }: { rows: JustRow[] }) {
  return (
    <div className="px-6 pb-2">
      <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700 flex items-center gap-2">
          <Eye size={14} className="text-gray-400" />
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
            Data Table — click <Eye size={11} className="inline" /> SQL to see the query behind each row
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[700px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40">
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">Code</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">Label</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Contracts</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Total Value</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Avg</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Median</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Vendors</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Ministries</th>
                <th className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right">Query</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900">
              {rows.map((row) => (
                <SqlRow key={row.code} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Detail panel ─────────────────────────────────────────────────────────────

function DetailPanel({ row, onClose }: { row: JustRow; onClose: () => void }) {
  const clusterMeta = CLUSTER_META[row.cluster];
  const [showSql, setShowSql] = useState(false);
  const [copied, setCopied] = useState(false);

  function copySql() {
    navigator.clipboard.writeText(row.sqlQuery).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <div className="mt-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-white text-lg font-bold shrink-0" style={{ backgroundColor: row.color }}>{row.code}</span>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">{row.label}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{row.fullDescription}</p>
          </div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 shrink-0">
          <ChevronUp size={18} />
        </button>
      </div>

      {/* Stats grid */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Contracts",     value: row.contractCount.toLocaleString() },
          { label: "Total Value",   value: `$${row.totalValueM.toFixed(1)}M` },
          { label: "Avg Contract",  value: `$${row.avgValue.toLocaleString()}` },
          { label: "Median",        value: `$${row.medianValue.toLocaleString()}` },
          { label: "Max Contract",  value: `$${(row.maxValue / 1e6).toFixed(1)}M` },
          { label: "Unique Vendors",value: row.vendorCount.toLocaleString() },
          { label: "Ministries",    value: row.ministryCount.toLocaleString() },
          { label: "% of Spend",    value: `${row.pctValue}%` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
            <p className="text-xs text-gray-400 dark:text-gray-500">{label}</p>
            <p className="text-base font-bold font-mono text-gray-900 dark:text-white mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      {/* Skew indicator */}
      <div className="mt-3 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-medium">Mean vs Median (skew indicator)</p>
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full h-2 relative">
            <div className="absolute h-2 rounded-full bg-blue-400" style={{ width: `${Math.min(100, (row.medianValue / row.avgValue) * 100)}%` }} />
          </div>
          <span className="text-xs font-mono text-gray-600 dark:text-gray-300 shrink-0">
            Median is {((row.medianValue / row.avgValue) * 100).toFixed(0)}% of mean
            {row.medianValue < row.avgValue * 0.5 ? " — highly right-skewed" : row.medianValue > row.avgValue * 0.8 ? " — near-symmetric" : " — moderately skewed"}
          </span>
        </div>
      </div>

      {/* Cluster + insight */}
      <div className="mt-3 rounded-lg border p-3 flex gap-3" style={{ borderColor: clusterMeta.color + "40", backgroundColor: clusterMeta.color + "10" }}>
        <Info size={16} className="shrink-0 mt-0.5" style={{ color: clusterMeta.color }} />
        <div>
          <span className="text-xs font-semibold px-1.5 py-0.5 rounded text-white mr-2" style={{ backgroundColor: clusterMeta.color }}>
            {clusterMeta.label}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">{clusterMeta.description}</span>
          <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">{row.clusterInsight}</p>
        </div>
      </div>

      {/* SQL transparency */}
      <div className="mt-3">
        <button
          onClick={() => setShowSql((s) => !s)}
          className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          {showSql ? <EyeOff size={14} /> : <Eye size={14} />}
          {showSql ? "Hide SQL" : "Show SQL query"}
        </button>
        {showSql && (
          <div className="mt-2 relative">
            <button
              onClick={copySql}
              title="Copy SQL"
              className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 text-xs rounded bg-gray-700 hover:bg-gray-600 text-gray-200 transition-colors"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? "Copied" : "Copy"}
            </button>
            <pre className="text-xs font-mono bg-gray-900 text-green-300 rounded-lg p-4 overflow-x-auto leading-relaxed whitespace-pre">
              {row.sqlQuery}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

// Numeric stats type returned from the API
interface ApiStats {
  code: string;
  contractCount: number;
  totalValueM: number;
  avgValue: number;
  minValue: number;
  maxValue: number;
  medianValue: number;
  vendorCount: number;
  ministryCount: number;
  pctContracts: number;
  pctValue: number;
}

export default function JustificationExplorer() {
  const [metric, setMetric] = useState<Metric>("contractCount");
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [filterCluster, setFilterCluster] = useState<string>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [rows, setRows] = useState<JustRow[]>(JUSTIFICATIONS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/justification-stats")
      .then((r) => r.json())
      .then((apiRows: ApiStats[]) => {
        // Merge live numeric stats over static metadata (label, color, cluster, etc.)
        const merged = JUSTIFICATIONS.map((meta) => {
          const live = apiRows.find((r) => r.code === meta.code);
          return live ? { ...meta, ...live } : meta;
        });
        // Include any codes returned by the DB that aren't in static metadata
        const knownCodes = new Set(JUSTIFICATIONS.map((j) => j.code));
        for (const live of apiRows) {
          if (!knownCodes.has(live.code)) {
            merged.push({
              ...live,
              label: `Code ${live.code}`,
              fullDescription: "",
              compliant: live.code !== "z",
              color: "#94a3b8",
              cluster: "niche",
              clusterInsight: "",
              sqlQuery: `SELECT * FROM ab.ab_sole_source WHERE permitted_situations = '${live.code}' AND amount > 0;`,
            });
          }
        }
        setRows(merged);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to load live data — showing cached values");
        setLoading(false);
      });
  }, []);

  const metaFmt = METRIC_OPTIONS.find((m) => m.value === metric)!;

  const filtered = useMemo(() => {
    const base = filterCluster === "all" ? rows : rows.filter((j) => j.cluster === filterCluster);
    return [...base].sort((a, b) => sortAsc ? a[metric] as number - (b[metric] as number) : (b[metric] as number) - (a[metric] as number));
  }, [rows, metric, filterCluster, sortAsc]);

  const selectedRow = selectedCode ? rows.find((j) => j.code === selectedCode) ?? null : null;

  // Radar data needs all codes normalised 0–100
  const radarData = useMemo(() => {
    const fields: { key: Metric; label: string }[] = [
      { key: "pctContracts", label: "% Contracts" },
      { key: "pctValue",     label: "% Value" },
      { key: "avgValue",     label: "Avg Value" },
      { key: "vendorCount",  label: "Vendors" },
      { key: "ministryCount",label: "Ministries" },
    ];
    const maxes = fields.reduce<Record<string, number>>((acc, f) => {
      acc[f.key] = Math.max(...JUSTIFICATIONS.map((j) => j[f.key] as number));
      return acc;
    }, {});
    return fields.map((f) => {
      const entry: Record<string, number | string> = { subject: f.label };
      for (const j of filtered) {
        entry[j.code] = Math.round(((j[f.key] as number) / maxes[f.key]) * 100);
      }
      return entry;
    });
  }, [filtered]);

  const treemapData = useMemo(() => ({
    name: "root",
    children: filtered.map((j) => ({
      ...j,
      name: j.code,
      value: Math.max(1, j[metric] as number),
    })),
  }), [filtered, metric]);

  function handleClick(code: string) {
    setSelectedCode((prev) => (prev === code ? null : code));
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Justification Code Explorer
        </h2>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
          Toggle metric and chart type. Click any code to drill into insights. Cluster filters group codes by risk profile.
        </p>
      </div>

      {/* Live data status */}
      {loading && (
        <div className="px-6 py-2 bg-blue-50 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900 text-xs text-blue-600 dark:text-blue-400 flex items-center gap-2">
          <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
          Loading live data from database…
        </div>
      )}
      {error && (
        <div className="px-6 py-2 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
          <AlertTriangle size={12} /> {error}
        </div>
      )}

      {/* Controls */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40 flex flex-wrap gap-3 items-center">
        {/* Metric */}
        <div className="flex flex-wrap gap-1.5">
          {METRIC_OPTIONS.map((m) => (
            <button
              key={m.value}
              onClick={() => setMetric(m.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                metric === m.value
                  ? "bg-indigo-600 text-white"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-indigo-400"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="h-4 border-l border-gray-200 dark:border-gray-700" />

        {/* Chart type */}
        <div className="flex flex-wrap gap-1.5">
          {CHART_TYPES.map((c) => (
            <button
              key={c.value}
              onClick={() => setChartType(c.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                chartType === c.value
                  ? "bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-gray-400"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex gap-2 items-center flex-wrap">
          {/* Cluster filter */}
          <select
            value={filterCluster}
            onChange={(e) => setFilterCluster(e.target.value)}
            className="text-xs border border-gray-200 dark:border-gray-700 rounded-md px-2 py-1.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
          >
            <option value="all">All clusters</option>
            {Object.entries(CLUSTER_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>

          {/* Sort */}
          <button
            onClick={() => setSortAsc((v) => !v)}
            className="text-xs border border-gray-200 dark:border-gray-700 rounded-md px-2 py-1.5 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center gap-1"
          >
            {sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {sortAsc ? "Asc" : "Desc"}
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="px-6 py-6">
        {chartType === "bar" && (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={filtered} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="code" tick={{ fontSize: 13, fontWeight: 700, fill: "#374151" }} />
              <YAxis tickFormatter={(v: number) => metaFmt.format(v)} tick={{ fontSize: 10, fill: "#6b7280" }} width={70} />
              <Tooltip content={(p) => <CustomTooltip {...p} metric={metric} />} />
              <Bar dataKey={metric} radius={[4, 4, 0, 0]} cursor="pointer" onClick={(d) => handleClick((d as unknown as JustRow).code)}>
                {filtered.map((e) => (
                  <Cell key={e.code} fill={e.color} opacity={selectedCode && selectedCode !== e.code ? 0.35 : 1} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}

        {chartType === "bar-horizontal" && (
          <ResponsiveContainer width="100%" height={Math.max(280, filtered.length * 44)}>
            <BarChart layout="vertical" data={filtered} margin={{ top: 4, right: 40, bottom: 4, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
              <XAxis type="number" tickFormatter={(v: number) => metaFmt.format(v)} tick={{ fontSize: 10, fill: "#6b7280" }} />
              <YAxis type="category" dataKey="code" width={24} tick={{ fontSize: 13, fontWeight: 700, fill: "#374151" }} />
              <Tooltip content={(p) => <CustomTooltip {...p} metric={metric} />} />
              <Bar dataKey={metric} radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => handleClick((d as unknown as JustRow).code)}>
                {filtered.map((e) => (
                  <Cell key={e.code} fill={e.color} opacity={selectedCode && selectedCode !== e.code ? 0.35 : 1} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}

        {chartType === "pie" && (
          <ResponsiveContainer width="100%" height={360}>
            <PieChart>
              <Pie
                data={filtered}
                dataKey={metric}
                nameKey="code"
                cx="50%"
                cy="50%"
                outerRadius={130}
                innerRadius={55}
                paddingAngle={2}
                cursor="pointer"
                onClick={(d) => handleClick((d as unknown as JustRow).code)}
                label={({ code, percent }: { code?: string; percent?: number }) => (percent ?? 0) > 0.02 ? `${code ?? ""} ${((percent ?? 0) * 100).toFixed(1)}%` : ""}
                labelLine={false}
              >
                {filtered.map((e) => (
                  <Cell key={e.code} fill={e.color} opacity={selectedCode && selectedCode !== e.code ? 0.35 : 1} />
                ))}
              </Pie>
              <Tooltip content={(p) => <CustomTooltip {...p} metric={metric} />} />
              <Legend
                formatter={(value) => {
                  const j = JUSTIFICATIONS.find((x) => x.code === value);
                  return <span className="text-xs text-gray-600 dark:text-gray-400">{value} — {j?.label}</span>;
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}

        {chartType === "treemap" && (
          <ResponsiveContainer width="100%" height={360}>
            <Treemap
              data={treemapData.children}
              dataKey="value"
              nameKey="code"
              content={<TreemapContent />}
              onClick={(d) => handleClick((d as unknown as JustRow).code)}
            />
          </ResponsiveContainer>
        )}

        {chartType === "radar" && (
          <ResponsiveContainer width="100%" height={380}>
            <RadarChart data={radarData} margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
              <PolarGrid stroke="#e5e7eb" />
              <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: "#6b7280" }} />
              <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} />
              {filtered.map((j) => (
                <Radar
                  key={j.code}
                  name={j.code}
                  dataKey={j.code}
                  stroke={j.color}
                  fill={j.color}
                  fillOpacity={selectedCode === j.code ? 0.25 : selectedCode ? 0.05 : 0.1}
                  strokeOpacity={selectedCode && selectedCode !== j.code ? 0.3 : 1}
                  strokeWidth={selectedCode === j.code ? 2 : 1}
                  dot={false}
                />
              ))}
              <Legend
                formatter={(value) => {
                  const j = JUSTIFICATIONS.find((x) => x.code === value);
                  return <span className="text-xs">{value} — {j?.label}</span>;
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        )}

        {/* Click hint */}
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 text-center">
          Click a code to drill down ↓
        </p>

        {/* Detail panel */}
        {selectedRow && <DetailPanel row={selectedRow} onClose={() => setSelectedCode(null)} />}
      </div>

      {/* Data table with per-row SQL */}
      <DataTable rows={filtered} />

      {/* Cluster legend + strategy */}
      <div className="px-6 pb-6">
        <div className="border-t border-gray-100 dark:border-gray-800 pt-5">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Risk Clusters & Audit Strategy</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(CLUSTER_META).map(([key, meta]) => {
              const codes = JUSTIFICATIONS.filter((j) => j.cluster === key);
              return (
                <div
                  key={key}
                  className="rounded-lg border p-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60"
                  style={{ borderColor: meta.color + "50" }}
                  onClick={() => setFilterCluster(filterCluster === key ? "all" : key)}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{meta.label}</span>
                    {filterCluster === key && <span className="ml-auto text-xs text-indigo-500">filtered ✓</span>}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{meta.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {codes.map((j) => (
                      <span
                        key={j.code}
                        className="inline-flex items-center justify-center w-6 h-6 rounded text-white text-xs font-bold"
                        style={{ backgroundColor: j.color }}
                        title={j.label}
                      >
                        {j.code}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Strategy tips */}
          <div className="mt-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider mb-2">Audit & Improvement Strategy</p>
            <ul className="space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
              <li className="flex gap-2"><span className="font-bold shrink-0">1.</span><span><b>Eliminate code z entirely</b> — $255M non-compliant spend is systemic. Require mandatory justification review before award and escalation to procurement review board for any z-coded contract.</span></li>
              <li className="flex gap-2"><span className="font-bold shrink-0">2.</span><span><b>Audit code g periodically</b> — &ldquo;Only one supplier&rdquo; is unverifiable without a competitive test. Recommend mandatory annual market scan for vendors appearing 3+ times under this code.</span></li>
              <li className="flex gap-2"><span className="font-bold shrink-0">3.</span><span><b>Investigate b outliers</b> — The $1.48B single contract under Public Body / Non-Profit is anomalous. Confirm it represents an intergovernmental transfer, not a procurement bypass.</span></li>
              <li className="flex gap-2"><span className="font-bold shrink-0">4.</span><span><b>Review h recurrence</b> — Vendors appearing repeatedly under Emergency/Urgency suggest the &ldquo;emergency&rdquo; is predictable. Repeat use should trigger a standing offer or supply arrangement instead.</span></li>
              <li className="flex gap-2"><span className="font-bold shrink-0">5.</span><span><b>Treasury services concentration</b> — Code k has the highest avg value ($1.97M) concentrated in 3 ministries. Periodic competitive re-tendering of financial services is best practice.</span></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
