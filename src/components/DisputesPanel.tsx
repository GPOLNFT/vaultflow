"use client";

import React, { useState } from "react";
import { formatGnotFromUgnot } from "@/lib/network";
import type { ParsedEscrow } from "@/lib/renderParser";
import { MAX_BPS } from "@/lib/validators";

export function DisputesPanel({
  escrows,
  walletAddress,
  busy,
  onResolveDispute,
}: {
  escrows: ParsedEscrow[];
  walletAddress: string;
  busy: boolean;
  onResolveDispute: (escrowId: number, bps: number, pct: number) => void;
}) {
  const [arbiterPctByEscrow, setArbiterPctByEscrow] = useState<Record<number, number>>({});
  const disputedEscrows = escrows.filter((e) => e.status === "Disputed");

  return (
    <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Arbiter Dispute Resolution</h2>
        <p className="text-xs text-slate-400 mt-1">
          Assigned independent arbiters can settle disputed escrows once with basis-point precision.
        </p>
      </div>
      {disputedEscrows.length === 0 ? (
        <p className="text-sm text-slate-500 py-4">
          There are currently no open disputes on this realm. Raise a dispute from My Escrows on any escrow configured with an arbiter.
        </p>
      ) : (
        disputedEscrows.map((e) => {
          const pct = arbiterPctByEscrow[e.id] ?? 50;
          const bps = pct * 100;
          const remainingUgnot = Math.max(0, e.totalUgnot - e.releasedUgnot);
          const toRecipientUgnot = Math.floor((remainingUgnot * bps) / MAX_BPS);
          const toClientUgnot = remainingUgnot - toRecipientUgnot;

          return (
            <div key={e.id} className="rounded-xl bg-slate-900/70 border border-amber-500/30 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-white">
                    #{e.id} {e.title}
                  </div>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">
                    Arbiter: {e.arbiter}
                    {walletAddress && walletAddress === e.arbiter ? " (You)" : ""}
                  </div>
                  {e.disputeReason && (
                    <div className="text-xs text-amber-200 mt-1.5">
                      <strong>Reason:</strong> {e.disputeReason}
                    </div>
                  )}
                </div>
                <div className="text-xs font-mono text-slate-300">
                  Remaining: {formatGnotFromUgnot(remainingUgnot)} GNOT
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={pct}
                  onChange={(ev) =>
                    setArbiterPctByEscrow((prev) => ({ ...prev, [e.id]: Number(ev.target.value) }))
                  }
                  className="flex-1 min-w-[160px]"
                />
                <span className="text-xs font-mono text-amber-300 whitespace-nowrap">
                  {pct}% Recipient ({formatGnotFromUgnot(toRecipientUgnot)} GNOT) · {100 - pct}% Refund (
                  {formatGnotFromUgnot(toClientUgnot)} GNOT)
                </span>
                <button
                  disabled={busy}
                  onClick={() => onResolveDispute(e.id, bps, pct)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
                >
                  Resolve Dispute
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
