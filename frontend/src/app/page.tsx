"use client";

import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { AlertTriangle, FileText, DollarSign, ShieldAlert, TrendingUp, BarChart2, Cloud, BookOpen, ShieldCheck, FlaskConical } from "lucide-react";
import VendorWordCloud from "./components/VendorWordCloud";
import JustificationExplorer from "./components/JustificationExplorer";
import TrendCharts from "./components/TrendCharts";
import QueryLab from "./components/QueryLab";

// Summary chart data (top codes only, for the header charts)
const CHART_DATA = [
  { code: "d", label: "Health & Social Services",  count: 7825, totalM: 12753.48, color: "#6366f1", compliant: true },
  { code: "b", label: "Public Body / Non-Profit",  count: 3570, totalM: 3603.39,  color: "#8b5cf6", compliant: true },
  { code: "g", label: "Only One Supplier",          count: 2280, totalM: 1197.94,  color: "#f97316", compliant: true },
  { code: "j", label: "Lawyers & Notaries",         count:  967, totalM:   83.77,  color: "#10b981", compliant: true },
  { code: "h", label: "Emergency / Urgency",        count:  334, totalM:  173.04,  color: "#64748b", compliant: true },
  { code: "z", label: "Outside Permitted",          count:  307, totalM:  255.48,  color: "#ef4444", compliant: false },
  { code: "i", label: "Confidential",               count:   94, totalM:   12.15,  color: "#ec4899", compliant: true },
  { code: "k", label: "Treasury Services",          count:   74, totalM:  146.04,  color: "#84cc16", compliant: true },
  { code: "l", label: "No Bids",                    count:   38, totalM:    8.59,  color: "#14b8a6", compliant: true },
  { code: "c", label: "Promo / Outside AB",         count:   38, totalM:    0.79,  color: "#3b82f6", compliant: true },
];

const TOTAL_CONTRACTS = 15533;
const TOTAL_VALUE_B = 18.2;
const NON_COMPLIANT_COUNT = 307;
const NON_COMPLIANT_VALUE_M = 255.48;

type ChartRow = { code: string; label: string; count: number; totalM: number; color: string; compliant: boolean };

const NAV_SECTIONS = [
  { id: "overview",    label: "Overview",             icon: <BarChart2 size={14} /> },
  { id: "trends",     label: "Trends",               icon: <TrendingUp size={14} /> },
  { id: "explorer",   label: "Justification Codes",  icon: <BookOpen size={14} /> },
  { id: "vendors",    label: "Vendor Analysis",       icon: <Cloud size={14} /> },
  { id: "querylab",   label: "Trust and Verify Lab",             icon: <FlaskConical size={14} /> },
];

function Navbar({ active }: { active: string }) {
  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return (
    <nav className="sticky top-0 z-50 bg-white/80 dark:bg-gray-950/80 backdrop-blur border-b border-gray-200 dark:border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-0 h-14">
        {/* Logo */}
        <div className="flex items-center gap-2 mr-8 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <ShieldCheck size={15} className="text-white" />
          </div>
          <span className="text-sm font-bold text-gray-900 dark:text-white tracking-tight">Truify</span>
        </div>
        {/* Links */}
        <div className="flex items-center gap-1">
          {NAV_SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => scrollTo(s.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                active === s.id
                  ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              {s.icon}
              {s.label}
            </button>
          ))}
        </div>
        {/* Badge */}
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            Live DB
          </span>
          <span className="text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 font-medium px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
            Hackathon Demo
          </span>
        </div>
      </div>
    </nav>
  );
}

function CountTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartRow }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 shadow-lg max-w-xs">
      <p className="font-semibold text-gray-900 dark:text-white text-sm">{d.label}</p>
      <p className="text-gray-900 dark:text-white font-mono text-sm mt-2">{d.count.toLocaleString()} contracts</p>
      <p className="text-gray-700 dark:text-gray-300 font-mono text-sm">${d.totalM.toFixed(1)}M CAD</p>
      {!d.compliant && <p className="text-red-600 text-xs font-semibold mt-1">⚠ Non-compliant</p>}
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  variant?: "default" | "warning";
}

function StatCard({ title, value, sub, icon, variant = "default" }: StatCardProps) {
  const base =
    variant === "warning"
      ? "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800"
      : "bg-white border-gray-200 dark:bg-gray-900 dark:border-gray-700";
  const textColor =
    variant === "warning" ? "text-red-700 dark:text-red-400" : "text-gray-900 dark:text-white";
  const iconColor =
    variant === "warning" ? "text-red-500" : "text-indigo-500";

  return (
    <div className={`rounded-xl border p-5 ${base}`}>
      <div className={`mb-2 ${iconColor}`}>{icon}</div>
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</p>
      <p className={`text-2xl font-bold mt-1 ${textColor}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function Home() {
  const [activeSection, setActiveSection] = useState("overview");

  useEffect(() => {
    const ids = NAV_SECTIONS.map((s) => s.id);
    const observers = ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveSection(id); },
        { rootMargin: "-40% 0px -55% 0px" }
      );
      obs.observe(el);
      return obs;
    });
    return () => observers.forEach((o) => o?.disconnect());
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans">
      <Navbar active={activeSection} />
      <div className="max-w-7xl mx-auto px-4 pt-10 pb-16 sm:px-6 lg:px-8">

        {/* ── Overview ──────────────────────────────────────────── */}
        <section id="overview" className="scroll-mt-16">

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-2">
            <ShieldCheck size={14} />
            Truify — Alberta Procurement Analytics
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Sole-Source Contract Justifications
          </h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400 max-w-2xl">
            Analysis of {TOTAL_CONTRACTS.toLocaleString()} sole-source contracts (~${TOTAL_VALUE_B}B CAD) from the Government of Alberta&apos;s
            Procurement Accountability Framework disclosure dataset.
            Each contract bypassed competitive bidding under one of 12 permitted justification codes — or none at all.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            title="Total Contracts"
            value={TOTAL_CONTRACTS.toLocaleString()}
            sub="sole-sourced since disclosure began"
            icon={<FileText size={20} />}
          />
          <StatCard
            title="Total Value"
            value={`$${TOTAL_VALUE_B}B CAD`}
            sub="combined contract value"
            icon={<DollarSign size={20} />}
          />
          <StatCard
            title="Non-Compliant (z)"
            value={NON_COMPLIANT_COUNT.toLocaleString()}
            sub="outside permitted situations"
            icon={<AlertTriangle size={20} />}
            variant="warning"
          />
          <StatCard
            title="Non-Compliant Value"
            value={`$${NON_COMPLIANT_VALUE_M.toFixed(0)}M CAD`}
            sub="value of z-code contracts"
            icon={<ShieldAlert size={20} />}
            variant="warning"
          />
        </div>

        {/* Alert */}
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-8 flex gap-3">
          <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={20} />
          <div>
            <p className="font-semibold text-red-800 dark:text-red-300 text-sm">
              Non-Compliant Sole-Sourcing Detected
            </p>
            <p className="text-red-700 dark:text-red-400 text-sm mt-1">
              <strong>307 contracts worth $255M</strong> carry justification code &ldquo;z&rdquo; — meaning they were
              sole-sourced <em>outside</em> Alberta&apos;s 12 permitted situations. This is the non-compliant
              designation per the Alberta Procurement Accountability Framework and may warrant auditor review.
              Additionally, <strong>2,280 contracts ($1.2B)</strong> claim code &ldquo;g&rdquo; (&ldquo;only one supplier&rdquo;),
              which is difficult to independently verify.
            </p>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Count chart */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              By Contract Count
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart layout="vertical" data={CHART_DATA} margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => v.toLocaleString()}
                  tick={{ fontSize: 11, fill: "#6b7280" }}
                />
                <YAxis
                  type="category"
                  dataKey="code"
                  width={24}
                  tick={{ fontSize: 13, fontWeight: 600, fill: "#374151" }}
                />
                <Tooltip content={<CountTooltip />} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {CHART_DATA.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} opacity={entry.compliant ? 1 : 1} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Value chart */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              By Total Value (CAD $M)
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart layout="vertical" data={CHART_DATA.filter((j) => j.totalM != null)} margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}B`}
                  tick={{ fontSize: 11, fill: "#6b7280" }}
                />
                <YAxis
                  type="category"
                  dataKey="code"
                  width={24}
                  tick={{ fontSize: 13, fontWeight: 600, fill: "#374151" }}
                />
                <Tooltip content={<CountTooltip />} />
                <Bar dataKey="totalM" radius={[0, 4, 4, 0]}>
                  {CHART_DATA.filter((j) => j.totalM != null).map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        </section>{/* /overview */}

        {/* ── Justification Explorer ────────────────────────────── */}
        {/* ── Trends ───────────────────────────────────────────── */}
        <section id="trends" className="scroll-mt-16 mt-10">
          <TrendCharts />
        </section>{/* /trends */}

        {/* ── Justification Explorer ────────────────────────────── */}
        <section id="explorer" className="scroll-mt-16 mt-10">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <BookOpen size={18} className="text-indigo-500" /> Justification Code Explorer
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Drill into each of Alberta&apos;s 12 permitted sole-source justification codes. Toggle metrics, chart types, and cluster filters. Click any code for full analytics.
            </p>
          </div>
          {/* Interactive Justification Explorer */}
          <JustificationExplorer />
        </section>{/* /explorer */}

        {/* ── Vendor Analysis ───────────────────────────────────── */}
        <section id="vendors" className="scroll-mt-16 mt-10">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Cloud size={18} className="text-indigo-500" /> Vendor Analysis
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Top sole-source vendors by contract count. Size reflects frequency of appearance in the disclosure dataset.
            </p>
          </div>
          {/* Vendor Word Cloud */}
          <VendorWordCloud />
        </section>{/* /vendors */}

        {/* ── Query Lab ────────────────────────────────────────── */}
        <section id="querylab" className="scroll-mt-16 mt-10">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <FlaskConical size={18} className="text-indigo-500" /> Trust and Verify Lab
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Ask any question about Alberta sole-source contracts in plain English. AI converts it to SQL and runs it live.
            </p>
          </div>
          <QueryLab />
        </section>{/* /querylab */}

      </div>
    </div>
  );
}
