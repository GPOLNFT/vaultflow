"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, X, XCircle, Clock } from "lucide-react";
import type { StoredTxRecord } from "@/lib/txStorage";
import { getNetworkConfig, getTxExplorerUrl } from "@/lib/network";
import { statusBadgeClass } from "@/lib/renderParser";

export function TxReceiptModal({
  tx,
  onClose,
}: {
  tx: StoredTxRecord | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!tx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tx, onClose]);

  if (!tx) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Transaction Receipt"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0b1022] border border-slate-700 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {tx.status === "Confirmed" ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            ) : tx.status === "Failed" ? (
              <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
            ) : (
              <Clock className="w-6 h-6 text-amber-400 shrink-0" />
            )}
            <div>
              <h3 className="text-base font-bold text-white">Transaction Receipt</h3>
              <p className="text-xs text-slate-400">
                {getNetworkConfig(tx.networkId ?? "onyx-1").name} ({tx.networkId ?? "onyx-1"})
              </p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close receipt" className="p-1 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Action</span>
            <span className="font-semibold text-white">{tx.action}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Detail</span>
            <span className="text-slate-200 text-right">{tx.detail}</span>
          </div>
          {tx.amountGnot && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Amount</span>
              <span className="font-mono font-semibold text-indigo-300">{tx.amountGnot}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Status</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadgeClass(
                tx.status === "Confirmed" ? "Completed" : tx.status === "Failed" ? "Refunded" : "Disputed"
              )}`}
            >
              {tx.status}
            </span>
          </div>
          {tx.blockHeight && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Block Height</span>
              <span className="font-mono text-slate-200">#{tx.blockHeight}</span>
            </div>
          )}
          <div className="pt-1 border-t border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-slate-400">
              <span>Transaction Hash</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(tx.txHash);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="font-mono text-[11px] text-slate-300 break-all">{tx.txHash}</div>
          </div>
          {tx.error && (
            <div className="rounded-lg bg-rose-950/60 border border-rose-500/30 p-2.5 text-rose-200">
              {tx.error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <a
            href={getTxExplorerUrl(tx.txHash, tx.networkId ?? "onyx-1")}
            target="_blank"
            rel="noreferrer"
            className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white"
          >
            View on gnoscan.io <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
