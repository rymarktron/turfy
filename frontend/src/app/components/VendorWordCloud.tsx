"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, ExternalLink, AlertTriangle, Loader2 } from "lucide-react";

interface VendorCount {
  vendor: string;
  count: number;
}

interface VendorProfile {
  orgType: string | null;
  description: string | null;
  suspicionFlags: string[];
  clearanceNotes: string[];
  riskFlags: string[];
  dueDiligenceSteps: string[];
  province: string | null;
  isCharity: boolean | null;
  craCharityNumber: string | null;
  verifyUrl: string | null;
}

// Colour palette for the word cloud
const COLORS = [
  "#6366f1", "#8b5cf6", "#f97316", "#10b981", "#3b82f6",
  "#ec4899", "#14b8a6", "#f59e0b", "#ef4444", "#84cc16",
  "#a78bfa", "#64748b", "#0ea5e9", "#d946ef", "#22c55e",
];

function pickColor(idx: number) {
  return COLORS[idx % COLORS.length];
}

const ORG_TYPE_COLORS: Record<string, string> = {
  "nonprofit":              "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  "law firm":               "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  "crown corporation":      "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
  "private company":        "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
  "government body":        "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
  "university":             "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
  "indigenous organization":"bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  "other":                  "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

interface WordItem extends VendorCount {
  fontSize: number;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function layoutWords(vendors: VendorCount[], containerW: number, containerH: number): WordItem[] {
  if (!vendors.length) return [];

  const maxCount = vendors[0].count;
  const MIN_SIZE = 11;
  const MAX_SIZE = 52;

  const sized = vendors.map((v, i) => ({
    ...v,
    fontSize: Math.round(MIN_SIZE + ((v.count / maxCount) ** 0.55) * (MAX_SIZE - MIN_SIZE)),
    color: pickColor(i),
    x: 0, y: 0, width: 0, height: 0,
  }));

  const placed: WordItem[] = [];
  const padding = 4;

  for (const word of sized) {
    const approxCharW = word.fontSize * 0.58;
    word.width = word.vendor.length * approxCharW + padding * 2;
    word.height = word.fontSize * 1.3 + padding;

    const cx = containerW / 2;
    const cy = containerH / 2;
    let placed_ = false;

    for (let r = 0; r < Math.max(containerW, containerH); r += 3) {
      for (let angle = 0; angle < Math.PI * 2; angle += 0.15) {
        const tx = cx + r * Math.cos(angle) - word.width / 2;
        const ty = cy + r * Math.sin(angle) - word.height / 2;

        if (tx < 0 || ty < 0 || tx + word.width > containerW || ty + word.height > containerH) continue;

        const overlaps = placed.some(
          (p) =>
            tx < p.x + p.width + padding &&
            tx + word.width + padding > p.x &&
            ty < p.y + p.height + padding &&
            ty + word.height + padding > p.y
        );

        if (!overlaps) {
          word.x = tx;
          word.y = ty;
          placed_ = true;
          break;
        }
      }
      if (placed_) break;
    }

    if (placed_) placed.push(word);
  }

  return placed;
}

// Profile cache so we don't re-fetch
const profileCache = new Map<string, VendorProfile>();

export default function VendorWordCloud() {
  const [vendors, setVendors] = useState<VendorCount[]>([]);
  const [words, setWords] = useState<WordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ word: WordItem; mx: number; my: number } | null>(null);
  const [selected, setSelected] = useState<WordItem | null>(null);
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/vendor-counts")
      .then((r) => r.json())
      .then((data) => { setVendors(data); setLoading(false); })
      .catch(() => { setError("Failed to load vendor data"); setLoading(false); });
  }, []);

  useEffect(() => {
    if (!vendors.length || !containerRef.current) return;
    const { offsetWidth: w, offsetHeight: h } = containerRef.current;
    setWords(layoutWords(vendors, w, h));
  }, [vendors]);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(() => {
      if (!vendors.length || !containerRef.current) return;
      const { offsetWidth: w, offsetHeight: h } = containerRef.current;
      setWords(layoutWords(vendors, w, h));
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [vendors]);

  const handleClick = useCallback((word: WordItem) => {
    setSelected(word);
    setTooltip(null);

    const cached = profileCache.get(word.vendor);
    if (cached) {
      setProfile(cached);
      setProfileLoading(false);
      setProfileError(null);
      return;
    }

    setProfile(null);
    setProfileLoading(true);
    setProfileError(null);

    fetch(`/api/vendor-profile?name=${encodeURIComponent(word.vendor)}&count=${word.count}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        profileCache.set(word.vendor, data as VendorProfile);
        setProfile(data as VendorProfile);
        setProfileLoading(false);
      })
      .catch((err) => {
        setProfileError(err.message ?? "Failed to load profile");
        setProfileLoading(false);
      });
  }, []);

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Sole-Source Vendor Word Cloud
        </h2>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
          Font size proportional to number of sole-source contracts. Top 200 vendors shown.{" "}
          <span className="text-indigo-400">Click any vendor for an AI-generated profile.</span>
        </p>
      </div>

      <div
        ref={containerRef}
        className="relative w-full"
        style={{ height: 480 }}
        onMouseLeave={() => setTooltip(null)}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm">
            Loading vendor data…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-red-500 text-sm">
            {error}
          </div>
        )}

        {words.map((w) => (
          <span
            key={w.vendor}
            className={`absolute select-none transition-opacity cursor-pointer ${
              selected?.vendor === w.vendor ? "opacity-100 underline underline-offset-2" : "hover:opacity-70"
            }`}
            style={{
              left: w.x,
              top: w.y,
              fontSize: w.fontSize,
              color: w.color,
              fontWeight: w.fontSize > 28 ? 700 : w.fontSize > 18 ? 600 : 500,
              lineHeight: 1,
              whiteSpace: "nowrap",
              padding: "2px 4px",
            }}
            onMouseEnter={(e) => !selected && setTooltip({ word: w, mx: e.clientX, my: e.clientY })}
            onMouseMove={(e) => !selected && setTooltip({ word: w, mx: e.clientX, my: e.clientY })}
            onMouseLeave={() => setTooltip(null)}
            onClick={() => handleClick(w)}
          >
            {w.vendor}
          </span>
        ))}
      </div>

      {/* Hover tooltip */}
      {tooltip && !selected && (
        <div
          className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 shadow-xl pointer-events-none text-sm"
          style={{ left: tooltip.mx + 14, top: tooltip.my - 10 }}
        >
          <p className="font-semibold text-gray-900 dark:text-white">{tooltip.word.vendor}</p>
          <p className="text-gray-500 dark:text-gray-400 font-mono">
            {tooltip.word.count.toLocaleString()} sole-source contracts
          </p>
          <p className="text-indigo-400 text-xs mt-1">Click for AI profile →</p>
        </div>
      )}

      {/* AI Profile Panel */}
      {selected && (
        <div className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-base">{selected.vendor}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                {selected.count.toLocaleString()} sole-source contracts in Alberta
              </p>
            </div>
            <button
              onClick={() => { setSelected(null); setProfile(null); }}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {profileLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 py-4">
              <Loader2 size={16} className="animate-spin" />
              Generating profile with AI…
            </div>
          )}

          {profileError && (
            <p className="text-sm text-red-500">{profileError}</p>
          )}

          {profile && !profileLoading && (
            <div className="space-y-3">
              {/* Org type badge + description */}
              <div className="flex flex-wrap items-start gap-2">
                {profile.orgType && (
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${ORG_TYPE_COLORS[profile.orgType] ?? ORG_TYPE_COLORS["other"]}`}>
                    {profile.orgType}
                  </span>
                )}
                {profile.province && (
                  <span className="text-xs font-mono bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full">
                    {profile.province}
                  </span>
                )}
                {profile.isCharity && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                    Registered Charity
                  </span>
                )}
              </div>

              {profile.description && (
                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                  {profile.description}
                </p>
              )}

              {/* Suspicion flags */}
              {profile.suspicionFlags && profile.suspicionFlags.length > 0 && (
                <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <AlertTriangle size={11} /> Why this may be suspicious
                  </p>
                  <ul className="space-y-1">
                    {profile.suspicionFlags.map((flag, i) => (
                      <li key={i} className="text-xs text-red-800 dark:text-red-300 flex gap-1.5">
                        <span className="shrink-0">•</span>{flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Clearance notes */}
              {profile.clearanceNotes && profile.clearanceNotes.length > 0 && (
                <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30 p-3">
                  <p className="text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wider mb-1.5">
                    Why it may be legitimate
                  </p>
                  <ul className="space-y-1">
                    {profile.clearanceNotes.map((note, i) => (
                      <li key={i} className="text-xs text-green-800 dark:text-green-300 flex gap-1.5">
                        <span className="shrink-0">•</span>{note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Risk flags */}
              {profile.riskFlags && profile.riskFlags.length > 0 && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <AlertTriangle size={11} /> Public risk flags
                  </p>
                  <ul className="space-y-1">
                    {profile.riskFlags.map((flag, i) => (
                      <li key={i} className="text-xs text-amber-800 dark:text-amber-300 flex gap-1.5">
                        <span className="shrink-0">•</span>{flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Due diligence steps */}
              {profile.dueDiligenceSteps && profile.dueDiligenceSteps.length > 0 && (
                <div className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 p-3">
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider mb-1.5">
                    Due diligence steps
                  </p>
                  <ol className="space-y-1 list-decimal list-inside">
                    {profile.dueDiligenceSteps.map((step, i) => (
                      <li key={i} className="text-xs text-indigo-800 dark:text-indigo-300">{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Footer links */}
              <div className="flex flex-wrap gap-3 pt-1">
                {profile.craCharityNumber && (
                  <a
                    href={`https://apps.cra-arc.gc.ca/ebci/hacc/srch/pub/dsplyRprtngPrd?q.srchNm=${encodeURIComponent(selected.vendor)}&q.stts=0007&selectedCharityBn=${profile.craCharityNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <ExternalLink size={11} /> CRA Charity #{profile.craCharityNumber}
                  </a>
                )}
                {profile.verifyUrl && (
                  <a
                    href={profile.verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <ExternalLink size={11} /> Verify source
                  </a>
                )}
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(selected.vendor + " Alberta")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:underline"
                >
                  <ExternalLink size={11} /> Google
                </a>
              </div>

              <p className="text-xs text-gray-400 dark:text-gray-500 italic border-t border-gray-200 dark:border-gray-700 pt-2 mt-1">
                AI-generated summary — verify with linked sources before citing.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Ranked list */}
      <details className="mt-4">
        <summary className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer select-none">
          Show ranked list (top 30)
        </summary>
        <ol className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-0.5 text-xs text-gray-600 dark:text-gray-400">
          {vendors.slice(0, 30).map((v, i) => (
            <li
              key={v.vendor}
              className="flex justify-between gap-2 py-0.5 border-b border-gray-100 dark:border-gray-800 cursor-pointer hover:text-indigo-500 transition-colors"
              onClick={() => handleClick(words.find((w) => w.vendor === v.vendor) ?? { ...v, fontSize: 14, color: "#6366f1", x: 0, y: 0, width: 0, height: 0 })}
            >
              <span className="truncate"><span className="text-gray-400 mr-1">{i + 1}.</span>{v.vendor}</span>
              <span className="font-mono shrink-0">{v.count}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}


