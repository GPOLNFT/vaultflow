"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  Split,
  Scale,
  History,
  BookOpen,
  Wallet,
  LogOut,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Rocket,
  Lock,
  TrendingUp,
  Activity,
  Trash2,
  Copy,
  Check,
  X,
  RotateCcw,
  Receipt,
} from "lucide-react";
import {
  connectAdena,
  deployRealmViaAdena,
  executeRealmCall,
  parseUgnotBalance,
  queryRealmRender,
  refreshAdenaAccount,
  type RpcQueryResult,
  subscribeAdenaEvents,
  verifyTxOnChain,
} from "@/lib/adena";
import {
  buildUserRealmPath,
  DEFAULT_NETWORK_ID,
  formatGnotFromUgnot,
  getNetworkConfig,
  getRealmGnowebUrl,
  getTxExplorerUrl,
  type GnoNetworkId,
} from "@/lib/network";
import {
  loadSavedNetworkId,
  loadSavedRealmPath,
  loadTxHistory,
  saveNetworkId,
  saveRealmPath,
  saveTxHistory,
  type StoredTxRecord,
} from "@/lib/txStorage";
import { parseRenderOutput, shortAddr, statusBadgeClass } from "@/lib/renderParser";
import { encodeMilestoneLabels } from "@/lib/validators";
import { VaultFlowLogo } from "@/components/VaultFlowLogo";
import { NetworkDiagnostics } from "@/components/NetworkDiagnostics";
import { TxReceiptModal } from "@/components/TxReceiptModal";
import { CreateEscrowWizard, type EscrowDraftPayload } from "@/components/CreateEscrowWizard";
import { EscrowList } from "@/components/EscrowList";
import { RevenueSplitPanel } from "@/components/RevenueSplitPanel";
import { DisputesPanel } from "@/components/DisputesPanel";

type NavKey = "dashboard" | "create" | "escrows" | "splits" | "disputes" | "history" | "docs";

const VALID_NAV_KEYS: NavKey[] = ["dashboard", "create", "escrows", "splits", "disputes", "history", "docs"];

export default function Home() {
  const [nav, setNavState] = useState<NavKey>("dashboard");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [walletChainId, setWalletChainId] = useState<string>("");
  const [balanceUgnot, setBalanceUgnot] = useState<number>(0);

  const [networkId, setNetworkId] = useState<GnoNetworkId>(DEFAULT_NETWORK_ID);
  const activeNetwork = getNetworkConfig(networkId);
  const [realmPath, setRealmPath] = useState<string>(getNetworkConfig(DEFAULT_NETWORK_ID).defaultRealmPath);
  const [rpcState, setRpcState] = useState<RpcQueryResult | null>(null);
  const [rpcLoading, setRpcLoading] = useState<boolean>(false);

  const [txs, setTxs] = useState<StoredTxRecord[]>([]);
  const [receiptTx, setReceiptTx] = useState<StoredTxRecord | null>(null);
  const [highlightEscrowId, setHighlightEscrowId] = useState<number | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const [copiedCli, setCopiedCli] = useState<boolean>(false);

  const setNav = useCallback((next: NavKey) => {
    setNavState(next);
    if (typeof window !== "undefined" && window.location.hash !== `#${next}`) {
      window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#${next}`);
    }
  }, []);

  const notify = useCallback((type: "ok" | "err", msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, msg });
    toastTimerRef.current = setTimeout(() => setToast(null), 6500);
  }, []);

  const refreshWalletBalance = useCallback(async () => {
    const acc = await refreshAdenaAccount();
    if (acc) {
      setWalletAddress(acc.address);
      setWalletChainId(acc.chainId || "");
      setBalanceUgnot(parseUgnotBalance(acc.coins));
    } else {
      setWalletAddress("");
      setWalletChainId("");
      setBalanceUgnot(0);
    }
  }, []);

  useEffect(() => {
    setTxs(loadTxHistory());
    const params = new URLSearchParams(window.location.search);
    const netParam = params.get("network");
    const initialNet: GnoNetworkId =
      netParam === "gnoland-1" || netParam === "onyx-1" ? netParam : loadSavedNetworkId();
    setNetworkId(initialNet);
    const savedPath = loadSavedRealmPath(initialNet);
    setRealmPath(savedPath || getNetworkConfig(initialNet).defaultRealmPath);

    const escrowParam = Number(params.get("escrow"));
    if (Number.isInteger(escrowParam) && escrowParam > 0) {
      setHighlightEscrowId(escrowParam);
      setNavState("escrows");
    }

    const syncHash = () => {
      const raw = window.location.hash.replace(/^#/, "") as NavKey;
      if (VALID_NAV_KEYS.includes(raw)) {
        setNavState(raw);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);

    const unsub = subscribeAdenaEvents(
      () => refreshWalletBalance(),
      () => refreshWalletBalance()
    );

    return () => {
      window.removeEventListener("hashchange", syncHash);
      unsub();
    };
  }, [refreshWalletBalance]);

  const syncChain = useCallback(
    async (targetPath?: string, targetNetworkId?: GnoNetworkId) => {
      const netId = targetNetworkId ?? networkId;
      setRpcLoading(true);
      const res = await queryRealmRender(targetPath || realmPath, netId);
      setRpcState(res);
      setRpcLoading(false);
    },
    [realmPath, networkId]
  );

  useEffect(() => {
    syncChain(realmPath, networkId);
  }, [realmPath, networkId, syncChain]);

  const switchNetwork = (nextNetId: GnoNetworkId) => {
    if (nextNetId === networkId) return;
    setNetworkId(nextNetId);
    saveNetworkId(nextNetId);
    setRpcState(null);
    const saved = loadSavedRealmPath(nextNetId);
    setRealmPath(saved || getNetworkConfig(nextNetId).defaultRealmPath);
  };

  const updateRealmPath = (nextPath: string) => {
    setRealmPath(nextPath);
    saveRealmPath(nextPath, networkId);
  };

  const parsed = useMemo(() => parseRenderOutput(rpcState?.renderText), [rpcState?.renderText]);
  const wrongNetwork = Boolean(walletAddress && walletChainId !== activeNetwork.chainId);

  const addTxRecord = (rec: StoredTxRecord) => {
    setTxs((prev) => {
      const next = [rec, ...prev.filter((item) => item.txHash !== rec.txHash)];
      saveTxHistory(next);
      return next;
    });
    setReceiptTx(rec);
  };

  const handleConnect = async () => {
    try {
      const acc = await connectAdena();
      setWalletAddress(acc.address);
      setWalletChainId(acc.chainId || "");
      setBalanceUgnot(parseUgnotBalance(acc.coins));
      notify("ok", `Adena connected: ${shortAddr(acc.address)}`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to connect Adena Wallet.");
    }
  };

  const handleDisconnect = () => {
    setWalletAddress("");
    setWalletChainId("");
    setBalanceUgnot(0);
    notify("ok", "Wallet disconnected.");
  };

  const requireWallet = (): string => {
    if (!walletAddress) {
      throw new Error("Please connect Adena Wallet before submitting an on-chain transaction.");
    }
    if (walletChainId !== activeNetwork.chainId) {
      throw new Error(
        `Network check failed ("${walletChainId || "unknown"}"). Switch Adena Wallet to ${activeNetwork.chainId} (${activeNetwork.name}).`
      );
    }
    return walletAddress;
  };

  const handleDeployRealm = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const creator = requireWallet();
      const target = realmPath.trim() || buildUserRealmPath(creator, networkId);
      const res = await deployRealmViaAdena({ creator, pkgPath: target, networkId });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "AddPackage",
        detail: `Deploy ${target}`,
        txHash: res.txHash,
        networkId,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `Deployment failed on-chain: ${res.error || "Check gnoscan.io"}`);
      } else {
        updateRealmPath(target);
        notify("ok", `Realm deployment submitted (${status}).`);
        await syncChain(target);
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Realm deployment failed.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleCreateEscrow = async (payload: EscrowDraftPayload): Promise<boolean> => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const caller = requireWallet();
      const totalUgnot = payload.milestones.reduce((acc, m) => acc + m.amountUgnot, 0);
      const labelsEncoded = encodeMilestoneLabels(payload.milestones.map((m) => m.label));
      const amountsCSV = payload.milestones.map((m) => String(m.amountUgnot)).join(",");

      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        networkId,
        func: "CreateEscrow",
        args: [
          payload.recipient,
          payload.arbiter,
          payload.title,
          payload.description,
          String(payload.deadlineDays),
          labelsEncoded,
          amountsCSV,
        ],
        sendUgnot: totalUgnot,
        memo: `CreateEscrow: ${payload.title}`,
      });

      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateEscrow",
        detail: `${payload.title} -> ${shortAddr(payload.recipient)}`,
        amountGnot: `${formatGnotFromUgnot(totalUgnot)} GNOT`,
        txHash: res.txHash,
        networkId,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      await refreshWalletBalance();

      if (res.failed) {
        notify("err", `CreateEscrow failed on-chain: ${res.error || "Transaction reverted"}`);
        return false;
      }
      notify("ok", `Escrow submitted on-chain (${status}).`);
      await syncChain();
      setNav("escrows");
      return true;
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create escrow.");
      return false;
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleEscrowAction = async (func: string, args: string[], detail: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const caller = requireWallet();
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        networkId,
        func,
        args,
        memo: `VaultFlow ${func}`,
      });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: func,
        detail,
        txHash: res.txHash,
        networkId,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `${func} failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `${func} submitted (${status}).`);
        await syncChain();
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : `${func} failed.`);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleCreateSplit = async (title: string, addresses: string[], bps: number[]): Promise<boolean> => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const caller = requireWallet();
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        networkId,
        func: "CreateSplit",
        args: [title, addresses.join(","), bps.map(String).join(",")],
        memo: `CreateSplit: ${title}`,
      });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateSplit",
        detail: `${title} (${addresses.length} recipients)`,
        txHash: res.txHash,
        networkId,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      await refreshWalletBalance();

      if (res.failed) {
        notify("err", `CreateSplit failed on-chain: ${res.error || "Transaction reverted"}`);
        return false;
      }
      notify("ok", `Revenue Split submitted (${status}).`);
      await syncChain();
      return true;
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create split.");
      return false;
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleDistributeSplit = async (splitId: number, ugnot: number, gnotLabel: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const caller = requireWallet();
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        networkId,
        func: "DistributeSplit",
        args: [String(splitId)],
        sendUgnot: ugnot,
        memo: `DistributeSplit #${splitId}`,
      });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "DistributeSplit",
        detail: `Split #${splitId}`,
        amountGnot: `${gnotLabel} GNOT`,
        txHash: res.txHash,
        networkId,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `DistributeSplit failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `Distributed ${gnotLabel} GNOT across Split #${splitId} (${status}).`);
        await syncChain();
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Distribution failed.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleVerifyPendingTxs = async () => {
    const pending = txs.filter((t) => t.status === "Pending");
    if (pending.length === 0) {
      notify("ok", "No pending transactions to verify.");
      return;
    }
    setBusy(true);
    try {
      const updates = await Promise.all(
        pending.map(async (t) => ({ txHash: t.txHash, res: await verifyTxOnChain(t.txHash, t.networkId ?? networkId, 1) }))
      );
      setTxs((prev) => {
        const next = prev.map((item) => {
          const match = updates.find((u) => u.txHash === item.txHash);
          if (!match) return item;
          if (match.res.failed) {
            return { ...item, status: "Failed" as const, blockHeight: match.res.height || item.blockHeight, error: match.res.error };
          }
          if (match.res.verified) {
            return { ...item, status: "Confirmed" as const, blockHeight: match.res.height || item.blockHeight, error: undefined };
          }
          return item;
        });
        saveTxHistory(next);
        return next;
      });
      notify("ok", `Checked ${pending.length} pending transaction(s) against Gno RPC.`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearHistory = () => {
    setTxs([]);
    saveTxHistory([]);
    notify("ok", "Browser transaction history cleared.");
  };

  const cliSnippet = `gnokey maketx addpkg \\\n  -pkgpath "${realmPath}" \\\n  -pkgdir "./realm" \\\n  -gas-fee 1000000ugnot \\\n  -gas-wanted 35000000 \\${activeNetwork.isMainnet ? `\n  -max-deposit "100000000ugnot" \\` : ""}\n  -chainid ${activeNetwork.chainId} \\\n  -remote ${activeNetwork.rpcUrl} <key>`;

  const navItems: { id: NavKey; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "dashboard", label: "Dashboard", sub: "On-chain overview", icon: LayoutDashboard },
    { id: "create", label: "Create Escrow", sub: "3-step GNOT lockup", icon: PlusCircle },
    { id: "escrows", label: "My Escrows", sub: "Timeline & release", icon: ShieldCheck },
    { id: "splits", label: "Revenue Split", sub: "Atomic GNOT payouts", icon: Split },
    { id: "disputes", label: "Disputes", sub: "Arbiter resolution", icon: Scale },
    { id: "history", label: "Transaction History", sub: "This browser's txs", icon: History },
    { id: "docs", label: "Documentation", sub: "Deploy & RPC Query", icon: BookOpen },
  ];

  const kpiVolume = parsed.stats
    ? `${formatGnotFromUgnot(parsed.stats.volumeUgnot)} GNOT`
    : rpcState?.connected && !rpcState.realmDeployed
      ? "Not deployed"
      : "Offline";

  const kpiLocked = parsed.stats
    ? `${formatGnotFromUgnot(parsed.stats.lockedUgnot)} GNOT`
    : rpcState?.connected && !rpcState.realmDeployed
      ? "Not deployed"
      : "Offline";

  return (
    <div className="min-h-screen flex bg-[#050814] text-slate-100">
      <aside className="hidden lg:flex w-72 flex-col justify-between border-r border-slate-800/80 bg-[#070b18] p-5 shrink-0">
        <div className="space-y-6">
          <button onClick={() => setNav("dashboard")} className="flex items-center gap-3 text-left group w-full">
            <VaultFlowLogo />
            <div>
              <div className="text-xl font-extrabold tracking-tight text-white group-hover:text-indigo-300 transition">
                VaultFlow
              </div>
              <div className="text-[11px] font-mono text-indigo-400">Gno.land · {activeNetwork.shortName}</div>
            </div>
          </button>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-600/20 border border-indigo-500/40 text-[11px] font-semibold text-indigo-300">
              <span className={`w-2 h-2 rounded-full ${activeNetwork.isMainnet ? "bg-amber-400" : "bg-emerald-400"} animate-pulse`} />
              ESCROW PORTAL · {activeNetwork.chainId}
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => switchNetwork("onyx-1")}
                className={`px-2 py-1.5 rounded-lg transition ${
                  networkId === "onyx-1" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Onyx Testnet
              </button>
              <button
                type="button"
                onClick={() => switchNetwork("gnoland-1")}
                className={`px-2 py-1.5 rounded-lg transition ${
                  networkId === "gnoland-1" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Mainnet
              </button>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition ${
                    active
                      ? "bg-indigo-600/20 border border-indigo-500/40 text-white shadow-lg shadow-indigo-950/50"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-indigo-300" : "text-slate-500"}`} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>{activeNetwork.shortName} RPC</span>
            <span className={rpcState?.connected ? "text-emerald-400 font-semibold" : "text-rose-400"}>
              {rpcState?.connected ? `Block #${rpcState.height}` : "Offline"}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Realm Status</span>
            <span className={rpcState?.realmDeployed ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
              {rpcState?.realmDeployed
                ? "Deployed"
                : rpcState?.realmNotFound
                  ? "Not Deployed"
                  : rpcState?.connected
                    ? "Query Failed"
                    : "Unknown"}
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-500 truncate" title={realmPath}>
            {realmPath}
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-800/80 bg-[#050814]/90 backdrop-blur-xl px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button onClick={() => setNav("dashboard")} className="lg:hidden flex items-center gap-2 shrink-0">
              <VaultFlowLogo size={32} />
              <span className="font-bold text-base sm:text-lg text-white whitespace-nowrap">VaultFlow</span>
            </button>
            <div className="hidden lg:block">
              <h1 className="text-base font-bold text-white">{navItems.find((n) => n.id === nav)?.label}</h1>
              <p className="text-xs text-slate-400">
                Programmable escrow, fair dispute resolution, and atomic GNOT distribution on Gno.land.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => switchNetwork("onyx-1")}
                className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition whitespace-nowrap ${
                  networkId === "onyx-1" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                onyx-1
              </button>
              <button
                type="button"
                onClick={() => switchNetwork("gnoland-1")}
                className={`px-2 sm:px-2.5 py-1.5 rounded-lg transition whitespace-nowrap ${
                  networkId === "gnoland-1" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                gnoland-1
              </button>
            </div>
            <button
              onClick={() => syncChain()}
              disabled={rpcLoading}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${rpcLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sync RPC</span>
              <span className="sm:hidden">Sync</span>
            </button>

            {walletAddress ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex flex-col items-end text-xs">
                  <span className="font-mono text-white font-semibold">{formatGnotFromUgnot(balanceUgnot)} GNOT</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {walletAddress.slice(0, 7)}...{walletAddress.slice(-4)}
                  </span>
                </div>
                <span className="sm:hidden font-mono text-[11px] text-slate-200 bg-slate-900 border border-slate-800 px-2 py-1.5 rounded-lg whitespace-nowrap">
                  {walletAddress.slice(0, 5)}..{walletAddress.slice(-3)}
                </span>
                <button
                  onClick={handleDisconnect}
                  title="Disconnect Wallet"
                  className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-rose-950/60 hover:border-rose-500/40 text-slate-300 hover:text-rose-300"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleConnect}
                className="btn-primary inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white whitespace-nowrap"
              >
                <Wallet className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Connect Adena</span>
                <span className="sm:hidden">Connect</span>
              </button>
            )}
          </div>
        </header>

        <div className="lg:hidden flex overflow-x-auto no-scrollbar gap-2 px-3 py-2.5 border-b border-slate-800/80 bg-[#070b18]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setNav(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                nav === item.id ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {wrongNetwork && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl bg-amber-950/70 border border-amber-500/50 px-4 py-3 flex items-center gap-3 text-sm text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              Wallet network mismatch (<strong>{walletChainId || "unknown"}</strong>). Switch Adena Wallet to{" "}
              <strong>{activeNetwork.chainId}</strong> ({activeNetwork.name}) before signing transactions.
            </span>
          </div>
        )}

        {rpcState?.connected && !rpcState.realmDeployed && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl bg-indigo-950/60 border border-indigo-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-indigo-200">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                {rpcState.realmNotFound ? (
                  <>
                    No VaultFlow realm is currently deployed at <code className="font-mono text-white">{realmPath}</code>{" "}
                    on <strong>{activeNetwork.chainId}</strong>.{" "}
                    {activeNetwork.isMainnet && (
                      <button
                        type="button"
                        onClick={() => switchNetwork("onyx-1")}
                        className="underline text-sky-300 hover:text-sky-200 font-semibold"
                      >
                        View live Onyx Testnet demo
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {activeNetwork.shortName} RPC is online, but querying <code className="font-mono text-white">{realmPath}</code> failed:{" "}
                    <strong>{rpcState.error || "Temporary query error"}</strong>.
                  </>
                )}
              </span>
            </div>
            {rpcState.realmNotFound ? (
              <button
                onClick={() => setNav("docs")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
              >
                Deploy or Set Path
              </button>
            ) : (
              <button
                onClick={() => syncChain()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
              >
                Retry Query
              </button>
            )}
          </div>
        )}

        {toast && (
          <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50">
            <div
              className={`px-4 py-3 rounded-xl border text-sm font-medium shadow-2xl flex items-start justify-between gap-3 ${
                toast.type === "ok"
                  ? "bg-emerald-950/95 border-emerald-500/40 text-emerald-200"
                  : "bg-rose-950/95 border-rose-500/40 text-rose-200"
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {toast.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                )}
                <span className="break-words">{toast.msg}</span>
              </div>
              <button
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="p-0.5 text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <TxReceiptModal tx={receiptTx} onClose={() => setReceiptTx(null)} />

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {nav === "dashboard" && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-slate-900/90 border border-indigo-500/30 p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-indigo-300 uppercase tracking-wider">
                      Non-Custodial GNOT Custody
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                        rpcState?.connected && rpcState.realmDeployed
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : rpcState && !rpcState.connected
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      }`}
                    >
                      {rpcState?.connected && rpcState.realmDeployed
                        ? "LIVE ON-CHAIN"
                        : rpcState && !rpcState.connected
                          ? "RPC ERROR"
                          : rpcState?.realmNotFound
                            ? "NOT DEPLOYED"
                            : "QUERY FAILED"}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-white">Escrow & Settlement Dashboard</h2>
                  <p className="text-sm text-slate-400">
                    All metrics are read live from the on-chain Realm state on {activeNetwork.name} ({activeNetwork.chainId}).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => setNav("create")}
                    className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
                  >
                    <PlusCircle className="w-4 h-4" /> Create Escrow
                  </button>
                  <button
                    onClick={() => setNav("splits")}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                  >
                    <Split className="w-4 h-4 text-sky-400" /> Revenue Split
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Total Escrow Volume</span>
                    <TrendingUp className="w-4 h-4 text-indigo-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">{kpiVolume}</div>
                  <div className="text-xs text-slate-500">On-chain verified</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Locked GNOT</span>
                    <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">{kpiLocked}</div>
                  <div className="text-xs text-slate-500">Active escrow custody</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Active / Completed</span>
                    <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? `${parsed.stats.active} / ${parsed.stats.completed}` : "0 / 0"}
                  </div>
                  <div className="text-xs text-slate-500">Escrow contracts</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>On-Chain Transactions</span>
                    <Activity className="w-4 h-4 text-violet-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? parsed.stats.txs : txs.length}
                  </div>
                  <div className="text-xs text-slate-500">{activeNetwork.shortName} calls</div>
                </div>
              </div>

              <NetworkDiagnostics
                network={activeNetwork}
                rpcState={rpcState}
                realmPath={realmPath}
                loading={rpcLoading}
                onRefresh={() => syncChain()}
              />

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-white">On-Chain Escrows</h3>
                    <button onClick={() => setNav("escrows")} className="text-xs text-indigo-400 hover:text-indigo-300">
                      Manage all →
                    </button>
                  </div>
                  {parsed.escrows.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">No on-chain escrows found on this realm yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {parsed.escrows.slice(0, 4).map((e) => (
                        <button
                          key={e.id}
                          onClick={() => {
                            setHighlightEscrowId(e.id);
                            setNav("escrows");
                          }}
                          className="w-full text-left flex items-center justify-between gap-3 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-indigo-500/40 px-4 py-3 text-sm transition"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-semibold text-white">
                              <span className="font-mono text-xs text-slate-500">#{e.id}</span>
                              <span className="truncate">{e.title}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] ${statusBadgeClass(e.status)}`}>
                                {e.status}
                              </span>
                            </div>
                            <div className="text-xs font-mono text-slate-500">
                              {shortAddr(e.client)} → {shortAddr(e.recipient)}
                            </div>
                          </div>
                          <div className="font-mono text-xs text-indigo-300 shrink-0">
                            {formatGnotFromUgnot(e.releasedUgnot)} / {formatGnotFromUgnot(e.totalUgnot)} GNOT
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">Signed Transactions</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        LOCAL HISTORY
                      </span>
                    </div>
                    <button onClick={() => setNav("history")} className="text-xs text-indigo-400 hover:text-indigo-300">
                      View all →
                    </button>
                  </div>
                  {txs.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">
                      No signed transactions recorded in this browser yet. Approve an action in Adena Wallet to see receipts here.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {txs.slice(0, 4).map((tx) => (
                        <div
                          key={tx.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
                              <span>{tx.action}</span>
                              <span className="text-slate-400 font-normal">· {tx.detail}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] ${statusBadgeClass(
                                  tx.status === "Confirmed" ? "Completed" : tx.status === "Failed" ? "Refunded" : "Disputed"
                                )}`}
                              >
                                {tx.status}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 font-mono truncate">{tx.txHash}</div>
                          </div>
                          <button
                            onClick={() => setReceiptTx(tx)}
                            className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 shrink-0"
                          >
                            <Receipt className="w-3.5 h-3.5" /> Receipt
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {nav === "create" && (
            <CreateEscrowWizard
              walletAddress={walletAddress}
              busy={busy}
              onNotifyErr={(msg) => notify("err", msg)}
              onSubmitEscrow={handleCreateEscrow}
            />
          )}

          {nav === "escrows" && (
            <EscrowList
              escrows={parsed.escrows}
              walletAddress={walletAddress}
              busy={busy}
              highlightEscrowId={highlightEscrowId}
              onClearHighlight={() => setHighlightEscrowId(null)}
              onRefresh={() => syncChain()}
              onAction={handleEscrowAction}
            />
          )}

          {nav === "splits" && (
            <RevenueSplitPanel
              splits={parsed.splits}
              busy={busy}
              onNotifyErr={(msg) => notify("err", msg)}
              onCreateSplit={handleCreateSplit}
              onDistributeSplit={handleDistributeSplit}
            />
          )}

          {nav === "disputes" && (
            <DisputesPanel
              escrows={parsed.escrows}
              walletAddress={walletAddress}
              busy={busy}
              onResolveDispute={(escrowId, bps, pct) =>
                handleEscrowAction("ResolveDispute", [String(escrowId), String(bps)], `Resolve #${escrowId} (${pct}%)`)
              }
            />
          )}

          {nav === "history" && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-white">Signed Transactions</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        LOCAL HISTORY (THIS BROWSER)
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Transactions signed via Adena Wallet in this browser are saved locally and verified against Gno RPC.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={busy}
                      onClick={handleVerifyPendingTxs}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-800 text-sky-400 hover:text-sky-300 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Verify Pending
                    </button>
                    {txs.length > 0 && (
                      <button
                        onClick={handleClearHistory}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Clear
                      </button>
                    )}
                  </div>
                </div>

                {txs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    No signed transactions recorded in this browser yet. Approve an escrow or split transaction in Adena Wallet to see it here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {txs.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3 text-sm"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">{tx.action}</span>
                            <span className="text-slate-400">· {tx.detail}</span>
                            {tx.amountGnot && (
                              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-xs font-mono">
                                {tx.amountGnot}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(
                                tx.status === "Confirmed" ? "Completed" : tx.status === "Failed" ? "Refunded" : "Disputed"
                              )}`}
                            >
                              {tx.status}
                            </span>
                          </div>
                          <div className="text-xs font-mono text-slate-500 truncate">
                            {tx.txHash} · {tx.time}
                            {tx.blockHeight ? ` · Block #${tx.blockHeight}` : ""}
                          </div>
                          {tx.error && <div className="text-xs text-rose-400">{tx.error}</div>}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            onClick={() => setReceiptTx(tx)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                          >
                            <Receipt className="w-3.5 h-3.5" /> Receipt
                          </button>
                          <a
                            href={getTxExplorerUrl(tx.txHash, tx.networkId ?? networkId)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                          >
                            gnoscan.io <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {parsed.escrows.length > 0 && (
                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-3">
                  <h3 className="text-sm font-bold text-white">On-Chain Realm State ({realmPath})</h3>
                  <div className="space-y-2">
                    {parsed.escrows.map((e) => (
                      <div
                        key={e.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/50 border border-slate-800/80 px-4 py-2.5 text-xs"
                      >
                        <span className="text-white font-semibold">
                          Escrow #{e.id} · {e.title} ({e.status})
                        </span>
                        <span className="font-mono text-slate-400">
                          {formatGnotFromUgnot(e.releasedUgnot)} / {formatGnotFromUgnot(e.totalUgnot)} GNOT
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {nav === "docs" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <h2 className="text-lg font-bold text-white">
                  1-Click Deploy to {activeNetwork.name} ({activeNetwork.chainId})
                </h2>
                <p className="text-xs text-slate-400">
                  Deploy <code className="font-mono text-indigo-300">realm/vaultflow.gno</code> directly from your browser via Adena Wallet, or point the UI to any deployed VaultFlow realm path.
                </p>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs text-slate-400">Target Realm Package Path</label>
                    <div className="flex items-center gap-2">
                      {walletAddress && (
                        <button
                          type="button"
                          onClick={() => updateRealmPath(buildUserRealmPath(walletAddress, networkId))}
                          className="text-[11px] text-indigo-400 hover:text-indigo-300"
                        >
                          Use My Wallet Path
                        </button>
                      )}
                      {realmPath !== activeNetwork.defaultRealmPath && (
                        <button
                          type="button"
                          onClick={() => updateRealmPath(activeNetwork.defaultRealmPath)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset Default
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    value={realmPath}
                    onChange={(e) => updateRealmPath(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    disabled={busy}
                    onClick={handleDeployRealm}
                    className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  >
                    <Rocket className="w-4 h-4" /> Deploy Realm
                  </button>
                  {activeNetwork.faucetUrl ? (
                    <a
                      href={activeNetwork.faucetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Onyx Faucet (Free GNOT) <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-amber-300/90">
                      Mainnet requires GNOT for gas + storage deposit
                    </span>
                  )}
                  <a
                    href={getRealmGnowebUrl(realmPath, networkId)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
                  >
                    Open in gnoweb <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>gnokey CLI</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(cliSnippet);
                        setCopiedCli(true);
                        setTimeout(() => setCopiedCli(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                    >
                      {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCli ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto">{cliSnippet}</pre>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">Live {activeNetwork.shortName} RPC Render()</h2>
                  <button
                    onClick={() => syncChain()}
                    disabled={rpcLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
                  >
                    {rpcLoading ? "Querying..." : "Query RPC"}
                  </button>
                </div>
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto min-h-[220px] whitespace-pre-wrap">
                  {rpcState?.renderText || rpcState?.error || `Querying ${activeNetwork.shortName} RPC...`}
                </pre>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
