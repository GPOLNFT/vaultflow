"use client";

import React, { useMemo, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { formatGnotFromUgnot } from "@/lib/network";
import { type ParsedSplit, shortAddr } from "@/lib/renderParser";
import {
  computeBpsSplit,
  isValidGnoAddress,
  MAX_BPS,
  MAX_SPLIT_RECIPIENTS,
  MAX_TITLE_LEN,
  parseGnotToUgnot,
} from "@/lib/validators";

const SLICE_COLORS = ["#6366F1", "#10B981", "#38BDF8", "#F59E0B", "#EC4899", "#8B5CF6", "#14B8A6"];

export function RevenueSplitPanel({
  splits,
  busy,
  onNotifyErr,
  onCreateSplit,
  onDistributeSplit,
}: {
  splits: ParsedSplit[];
  busy: boolean;
  onNotifyErr: (msg: string) => void;
  onCreateSplit: (title: string, addresses: string[], bps: number[]) => Promise<boolean>;
  onDistributeSplit: (splitId: number, ugnot: number, gnotLabel: string) => Promise<void>;
}) {
  const [splitTitle, setSplitTitle] = useState("");
  const [splitRecipients, setSplitRecipients] = useState([
    { address: "", percent: "50" },
    { address: "", percent: "50" },
  ]);
  const [previewGnot, setPreviewGnot] = useState("1");
  const [distributeAmtGnot, setDistributeAmtGnot] = useState<Record<number, string>>({});

  const splitBpsValues = useMemo(
    () => splitRecipients.map((r) => Math.round(Number(r.percent || 0) * 100)),
    [splitRecipients]
  );
  const splitBpsSum = useMemo(() => splitBpsValues.reduce((a, b) => a + b, 0), [splitBpsValues]);

  const previewUgnot = useMemo(() => parseGnotToUgnot(previewGnot), [previewGnot]);
  const previewResult = useMemo(
    () => computeBpsSplit(previewUgnot, splitBpsValues.map((b) => Math.max(0, b))),
    [previewUgnot, splitBpsValues]
  );

  const donutSegments = useMemo(() => {
    const r = 42;
    const circumference = 2 * Math.PI * r;
    let offset = 0;
    return splitBpsValues.map((bps, idx) => {
      const clamped = Math.max(0, Math.min(MAX_BPS, bps));
      const len = (clamped / MAX_BPS) * circumference;
      const seg = {
        idx,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
        dasharray: `${len} ${circumference - len}`,
        dashoffset: -offset,
      };
      offset += len;
      return seg;
    });
  }, [splitBpsValues]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = splitTitle.trim();
    if (!cleanTitle || cleanTitle.length > MAX_TITLE_LEN) {
      onNotifyErr(`Split title is required (max ${MAX_TITLE_LEN} characters).`);
      return;
    }
    if (splitRecipients.length < 2 || splitRecipients.length > MAX_SPLIT_RECIPIENTS) {
      onNotifyErr(`Provide 2 to ${MAX_SPLIT_RECIPIENTS} recipients.`);
      return;
    }
    const cleanAddrs = splitRecipients.map((r) => r.address.trim());
    if (cleanAddrs.some((a) => !isValidGnoAddress(a))) {
      onNotifyErr("All recipient addresses must be valid g1... addresses.");
      return;
    }
    if (new Set(cleanAddrs).size !== cleanAddrs.length) {
      onNotifyErr("Duplicate recipient addresses are not allowed in a revenue split.");
      return;
    }
    if (splitBpsValues.some((b) => !Number.isFinite(b) || b <= 0 || b > MAX_BPS)) {
      onNotifyErr("Every recipient share must be between 0.01% and 100%.");
      return;
    }
    if (splitBpsSum !== MAX_BPS) {
      onNotifyErr(`Recipient shares must total 100% (10000 bps). Current: ${splitBpsSum} bps.`);
      return;
    }

    const ok = await onCreateSplit(cleanTitle, cleanAddrs, splitBpsValues);
    if (ok) setSplitTitle("");
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <form onSubmit={handleSubmit} noValidate className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">Create Atomic Revenue Split</h2>
              <p className="text-xs text-slate-400">
                Distribute incoming GNOT atomically across 2–20 wallets with zero-dust remainder routing.
              </p>
            </div>
            {splitRecipients.length < MAX_SPLIT_RECIPIENTS && (
              <button
                type="button"
                onClick={() => setSplitRecipients((prev) => [...prev, { address: "", percent: "0" }])}
                className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
              >
                <Plus className="w-3.5 h-3.5" /> Add Recipient
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Split Title *</label>
            <input
              value={splitTitle}
              onChange={(e) => setSplitTitle(e.target.value)}
              maxLength={MAX_TITLE_LEN}
              placeholder="e.g. Core Team Treasury"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-[1fr_7rem_auto] gap-3 text-xs text-slate-400 px-1">
              <span>Recipient Address (g1...) *</span>
              <span>Share (%)</span>
              <span className="w-8" />
            </div>
            {splitRecipients.map((r, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                />
                <input
                  value={r.address}
                  onChange={(e) =>
                    setSplitRecipients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                    )
                  }
                  placeholder="g1... recipient address"
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm font-mono text-white"
                />
                <div className="relative w-28 shrink-0">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="99.99"
                    value={r.percent}
                    onChange={(e) =>
                      setSplitRecipients((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, percent: e.target.value } : x))
                      )
                    }
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-3 pr-7 py-2 text-sm text-white font-mono"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">%</span>
                </div>
                {splitRecipients.length > 2 ? (
                  <button
                    type="button"
                    aria-label={`Remove recipient ${idx + 1}`}
                    onClick={() => setSplitRecipients((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="w-8" />
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className={`text-xs ${splitBpsSum === MAX_BPS ? "text-emerald-400" : "text-rose-400"}`}>
              Total: {(splitBpsSum / 100).toFixed(2)}% ({splitBpsSum} / 10000 bps)
            </span>
            <button
              type="submit"
              disabled={busy || splitBpsSum !== MAX_BPS}
              className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            >
              Create Split
            </button>
          </div>
        </form>

        <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            Live Distribution Preview
          </div>
          <div className="flex items-center justify-center py-2">
            <svg width="128" height="128" viewBox="0 0 110 110" className="-rotate-90">
              <circle cx="55" cy="55" r="42" fill="none" stroke="#1e293b" strokeWidth="14" />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.idx}
                  cx="55"
                  cy="55"
                  r="42"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={seg.dasharray}
                  strokeDashoffset={seg.dashoffset}
                />
              ))}
            </svg>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] text-slate-400">Simulate Incoming Amount (GNOT)</label>
            <input
              type="number"
              step="any"
              min="0.000001"
              value={previewGnot}
              onChange={(e) => setPreviewGnot(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs font-mono text-white"
            />
          </div>

          <div className="space-y-1.5 text-xs">
            {splitRecipients.map((r, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-300 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                  />
                  {r.address.trim() ? shortAddr(r.address.trim()) : `Recipient #${idx + 1}`}
                </span>
                <span className="font-mono text-indigo-300 shrink-0">
                  {formatGnotFromUgnot(previewResult.payouts[idx] || 0)} GNOT
                </span>
              </div>
            ))}
            <div className="pt-1.5 border-t border-slate-800 flex justify-between text-[11px] text-slate-500">
              <span>Zero-dust remainder to #1</span>
              <span className="font-mono">{previewResult.remainder} ugnot</span>
            </div>
            {!previewResult.valid && (
              <div className="text-[11px] text-amber-400">
                Adjust shares to total exactly 100% (10000 bps) to preview payouts.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {splits.length === 0 ? (
          <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-8 text-center text-sm text-slate-500">
            No on-chain revenue splits created on this realm yet.
          </div>
        ) : (
          splits.map((s) => (
            <div key={s.id} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-white">
                    #{s.id} {s.title}
                  </div>
                  <div className="text-xs text-slate-400">
                    {s.recipientCount} recipients · Distributed: {formatGnotFromUgnot(s.distributedUgnot)} GNOT ({s.txCount} txs)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0.000001"
                    placeholder="GNOT"
                    value={distributeAmtGnot[s.id] || ""}
                    onChange={(e) => setDistributeAmtGnot((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="w-28 rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    disabled={busy}
                    onClick={() => {
                      const raw = distributeAmtGnot[s.id] || "";
                      const ugnot = parseGnotToUgnot(raw);
                      if (ugnot <= 0) {
                        onNotifyErr("Enter a positive GNOT amount (up to 6 decimals).");
                        return;
                      }
                      onDistributeSplit(s.id, ugnot, raw);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    <Send className="w-3.5 h-3.5" /> Distribute
                  </button>
                </div>
              </div>
              {s.recipients.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {s.recipients.map((r, i) => (
                    <span
                      key={`${r.address}-${i}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300"
                    >
                      {shortAddr(r.address)} · {(r.bps / 100).toFixed(2)}%
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
