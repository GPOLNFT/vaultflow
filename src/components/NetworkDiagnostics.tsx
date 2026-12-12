"use client";

import React from "react";
import { Activity, CheckCircle2, AlertTriangle, RefreshCw } from "lucide-react";
import type { RpcQueryResult } from "@/lib/adena";
import type { GnoNetworkConfig } from "@/lib/network";

export function NetworkDiagnostics({
  network,
  rpcState,
  realmPath,
  loading,
  onRefresh,
}: {
  network: GnoNetworkConfig;
  rpcState: RpcQueryResult | null;
  realmPath: string;
  loading: boolean;
  onRefresh: () => void;
}) {
  const rpcHealthy = Boolean(rpcState?.connected);
  const realmReady = Boolean(rpcState?.realmDeployed);
  const realmMissing = Boolean(rpcState?.realmNotFound || rpcState?.error?.includes("is not deployed"));

  return (
    <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-bold text-white">Network Diagnostics ({network.shortName})</h3>
        </div>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Run Check
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3 space-y-1">
          <div className="text-slate-500">RPC Endpoint</div>
          <div className="font-mono text-slate-200 truncate" title={network.rpcUrl}>
            {network.rpcHost}
          </div>
          <div className={rpcHealthy ? "text-emerald-400 font-semibold flex items-center gap-1" : "text-rose-400 font-semibold flex items-center gap-1"}>
            {rpcHealthy ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
            {rpcHealthy ? `Healthy (${rpcState?.latencyMs ?? 0}ms)` : "Offline"}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3 space-y-1">
          <div className="text-slate-500">Chain ID & Height</div>
          <div className="font-mono text-white font-semibold">{rpcState?.chainId || network.chainId}</div>
          <div className="text-slate-400 font-mono">
            {rpcState?.height ? `Block #${rpcState.height}` : "Awaiting block"}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3 space-y-1">
          <div className="text-slate-500">Realm Availability</div>
          <div className="font-mono text-slate-300 truncate" title={realmPath}>
            {realmPath.split("/").slice(-2).join("/")}
          </div>
          <div className={realmReady ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
            {realmReady ? "Verified On-Chain" : realmMissing ? "Not Deployed" : rpcHealthy ? "Query Failed" : "Unknown"}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3 space-y-1">
          <div className="text-slate-500">Last Synced</div>
          <div className="font-mono text-slate-200">{rpcState?.lastSyncedAt || "Pending"}</div>
          <div className="text-slate-400 break-words line-clamp-2" title={rpcState?.error || "All checks nominal"}>
            {rpcState?.error || "Real RPC data verified"}
          </div>
        </div>
      </div>
    </div>
  );
}
