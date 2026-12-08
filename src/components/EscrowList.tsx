"use client";

import React, { useState } from "react";
import { Check, CheckSquare, Clock, Copy, RefreshCw } from "lucide-react";
import { formatGnotFromUgnot } from "@/lib/network";
import { formatDeadline, type ParsedEscrow, shortAddr, statusBadgeClass } from "@/lib/renderParser";

export function EscrowList({
  escrows,
  walletAddress,
  busy,
  highlightEscrowId,
  onClearHighlight,
  onRefresh,
  onAction,
}: {
  escrows: ParsedEscrow[];
  walletAddress: string;
  busy: boolean;
  highlightEscrowId: number | null;
  onClearHighlight: () => void;
  onRefresh: () => void;
  onAction: (func: string, args: string[], detail: string) => void;
}) {
  const [escrowFilter, setEscrowFilter] = useState<
    "All" | "Active" | "Completed" | "Disputed" | "Resolved" | "Refunded"
  >("All");
  const [disputeTargetId, setDisputeTargetId] = useState<number | null>(null);
  const [inlineDisputeReason, setInlineDisputeReason] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const nowUnix = Math.floor(Date.now() / 1000);
  const filteredEscrows = escrows.filter((e) => {
    if (highlightEscrowId !== null && e.id !== highlightEscrowId) return false;
    return escrowFilter === "All" ? true : e.status === escrowFilter;
  });

  const copyShareUrl = (id: number) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/?escrow=${id}#escrows`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["All", "Active", "Completed", "Disputed", "Resolved", "Refunded"] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                onClearHighlight();
                setEscrowFilter(f);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                escrowFilter === f && highlightEscrowId === null
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {f}
            </button>
          ))}
          {highlightEscrowId !== null && (
            <button
              onClick={onClearHighlight}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/20 border border-indigo-500/40 text-indigo-300"
            >
              Showing Escrow #{highlightEscrowId} (Show All)
            </button>
          )}
        </div>
        <button onClick={onRefresh} className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh from Onyx
        </button>
      </div>

      {filteredEscrows.length === 0 ? (
        <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-8 text-center text-sm text-slate-500">
          No on-chain escrows found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEscrows.map((e) => {
            const deadlinePassed = e.deadlineUnix > 0 && nowUnix >= e.deadlineUnix;
            const remainingUgnot = Math.max(0, e.totalUgnot - e.releasedUgnot);
            const pct = e.totalUgnot > 0 ? Math.min(100, Math.round((e.releasedUgnot / e.totalUgnot) * 100)) : 0;

            return (
              <div key={e.id} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">#{e.id}</span>
                      <h3 className="text-base font-bold text-white">{e.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadgeClass(e.status)}`}>
                        {e.status}
                      </span>
                      {e.deadlineUnix > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="w-3 h-3" />
                          {formatDeadline(e.deadlineUnix)}
                          {deadlinePassed && e.status === "Active" && (
                            <span className="ml-1 text-emerald-400 font-semibold">(Claimable)</span>
                          )}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => copyShareUrl(e.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300 hover:text-white"
                      >
                        {copiedId === e.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedId === e.id ? "Link Copied" : "Share"}
                      </button>
                    </div>
                    {e.description && <p className="text-xs text-slate-300">{e.description}</p>}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-500">
                      <span>
                        Client: {shortAddr(e.client)}
                        {walletAddress && walletAddress === e.client ? " (You)" : ""}
                      </span>
                      <span>
                        Recipient: {shortAddr(e.recipient)}
                        {walletAddress && walletAddress === e.recipient ? " (You)" : ""}
                      </span>
                      {e.arbiter && (
                        <span>
                          Arbiter: {shortAddr(e.arbiter)}
                          {walletAddress && walletAddress === e.arbiter ? " (You)" : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base font-bold text-white font-mono">
                      {formatGnotFromUgnot(e.releasedUgnot)} / {formatGnotFromUgnot(e.totalUgnot)} GNOT
                    </div>
                    <div className="text-[11px] text-slate-500">{pct}% Released</div>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {e.disputeReason && (
                  <div className="rounded-xl bg-amber-950/40 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-200">
                    <strong>Dispute Reason:</strong> {e.disputeReason}
                  </div>
                )}

                {e.milestones.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Milestone Timeline
                    </div>
                    <div className="space-y-2">
                      {e.milestones.map((m) => (
                        <div
                          key={m.index}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/60 border border-slate-800/80 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-slate-500">#{m.index + 1}</span>
                            <span className="font-semibold text-white">{m.label}</span>
                            <span className="font-mono text-indigo-300">
                              {formatGnotFromUgnot(m.amountUgnot)} GNOT
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] ${statusBadgeClass(m.status)}`}>
                              {m.status}
                            </span>
                          </div>

                          {e.status === "Active" && m.status !== "Released" && (
                            <div className="flex flex-wrap gap-2">
                              {m.status === "Funded" && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    onAction(
                                      "SubmitMilestone",
                                      [String(e.id), String(m.index)],
                                      `Submit #${e.id} M${m.index + 1}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-600/20 border border-sky-500/40 text-sky-300 hover:bg-sky-600/30 disabled:opacity-50"
                                >
                                  <CheckSquare className="w-3 h-3" /> Submit Work
                                </button>
                              )}
                              <button
                                disabled={busy}
                                onClick={() =>
                                  onAction(
                                    "ReleaseMilestone",
                                    [String(e.id), String(m.index)],
                                    `Release #${e.id} M${m.index + 1}`
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 disabled:opacity-50"
                              >
                                Release #{m.index + 1}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {e.status === "Active" && (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {e.milestones.length === 0 && (
                        <button
                          disabled={busy}
                          onClick={() => onAction("ReleaseMilestone", [String(e.id), "0"], `Release #${e.id} M1`)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30"
                        >
                          Release Milestone #1
                        </button>
                      )}

                      {e.deadlineUnix > 0 && remainingUgnot > 0 && (
                        <button
                          disabled={busy || !deadlinePassed}
                          title={
                            deadlinePassed
                              ? "Claim remaining locked GNOT after deadline"
                              : `Available after ${formatDeadline(e.deadlineUnix)}`
                          }
                          onClick={() =>
                            onAction("ClaimAfterDeadline", [String(e.id)], `ClaimAfterDeadline #${e.id}`)
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 hover:bg-indigo-600/30 disabled:opacity-40"
                        >
                          Claim After Deadline
                        </button>
                      )}

                      {e.arbiter && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            setDisputeTargetId(disputeTargetId === e.id ? null : e.id);
                            setInlineDisputeReason("");
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600/20 border border-amber-500/40 text-amber-300 hover:bg-amber-600/30"
                        >
                          Raise Dispute
                        </button>
                      )}

                      <button
                        disabled={busy}
                        onClick={() => onAction("CancelAndRefund", [String(e.id)], `Cancel & Refund #${e.id}`)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600/20 border border-rose-500/40 text-rose-300 hover:bg-rose-600/30"
                      >
                        Cancel & Refund
                      </button>
                    </div>

                    {disputeTargetId === e.id && (
                      <div className="flex flex-wrap gap-2 rounded-xl bg-slate-900/80 border border-amber-500/30 p-3">
                        <input
                          value={inlineDisputeReason}
                          onChange={(ev) => setInlineDisputeReason(ev.target.value)}
                          placeholder="Required: describe the dispute reason..."
                          className="flex-1 min-w-[200px] rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          disabled={busy || !inlineDisputeReason.trim()}
                          onClick={() => {
                            onAction("RaiseDispute", [String(e.id), inlineDisputeReason.trim()], `Dispute #${e.id}`);
                            setDisputeTargetId(null);
                            setInlineDisputeReason("");
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50"
                        >
                          Confirm Dispute
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisputeTargetId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
