"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  Plus,
  Send,
  Clock,
  Copy,
  Check,
} from "lucide-react";
import {
  connectAdena,
  deployRealmViaAdena,
  executeRealmCall,
  EXPECTED_CHAIN_ID,
  isAdenaInstalled,
  parseUgnotBalance,
  queryOnyxRealmRender,
  REALM_PATH,
} from "@/lib/adena";
import {
  buildUserRealmPath,
  formatGnotFromUgnot,
  getTxExplorerUrl,
  ONYX_NETWORK,
} from "@/lib/network";

type NavKey =
  | "dashboard"
  | "create"
  | "escrows"
  | "splits"
  | "disputes"
  | "history"
  | "docs";

interface OnChainStats {
  escrows: number;
  active: number;
  completed: number;
  splits: number;
  volumeUgnot: number;
  lockedUgnot: number;
  txs: number;
}

interface ParsedEscrow {
  id: number;
  title: string;
  client: string;
  recipient: string;
  arbiter: string;
  releasedUgnot: number;
  totalUgnot: number;
  status: string;
}

interface ParsedSplit {
  id: number;
  title: string;
  recipientCount: number;
  distributedUgnot: number;
  txCount: number;
}

interface TxRecord {
  id: string;
  action: string;
  detail: string;
  amountGnot?: string;
  txHash: string;
  status: "Pending" | "Confirmed" | "Failed";
  blockHeight?: string;
  time: string;
}

function VaultFlowLogo() {
  return (
    <svg width="38" height="38" viewBox="0 0 42 42" fill="none" className="shrink-0">
      <defs>
        <linearGradient id="vfGrad" x1="0" y1="0" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="55%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="40" height="40" rx="12" fill="url(#vfGrad)" />
      <path d="M12.5 13.5L21 29.5L29.5 13.5" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 13.5L21 21.5L25.5 13.5" stroke="#BAE6FD" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function parseRenderOutput(renderText?: string): {
  stats: OnChainStats | null;
  escrows: ParsedEscrow[];
  splits: ParsedSplit[];
} {
  if (!renderText) return { stats: null, escrows: [], splits: [] };
  let stats: OnChainStats | null = null;
  const statsMatch = renderText.match(/STATS:([^\n]+)/);
  if (statsMatch) {
    const map: Record<string, number> = {};
    statsMatch[1].split("|").forEach((kv) => {
      const [k, v] = kv.split("=");
      if (k && v !== undefined) map[k.trim()] = Number(v.trim()) || 0;
    });
    stats = {
      escrows: map.escrows ?? 0,
      active: map.active ?? 0,
      completed: map.completed ?? 0,
      splits: map.splits ?? 0,
      volumeUgnot: map.volume_ugnot ?? 0,
      lockedUgnot: map.locked_ugnot ?? 0,
      txs: map.txs ?? 0,
    };
  }

  const escrows: ParsedEscrow[] = [];
  const splits: ParsedSplit[] = [];
  const lines = renderText.split("\n");
  let section: "none" | "escrows" | "splits" = "none";

  for (const line of lines) {
    if (line.startsWith("## Escrows")) {
      section = "escrows";
      continue;
    }
    if (line.startsWith("## Revenue Splits")) {
      section = "splits";
      continue;
    }
    if (!line.startsWith("| #")) continue;
    const cols = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim().replace(/^`|`$/g, ""));

    if (section === "escrows" && cols.length >= 7) {
      const [relStr, totStr] = cols[5].split("/").map((s) => s.trim());
      escrows.push({
        id: Number(cols[0].replace("#", "")) || 0,
        title: cols[1],
        client: cols[2],
        recipient: cols[3],
        arbiter: cols[4],
        releasedUgnot: Number(relStr) || 0,
        totalUgnot: Number(totStr) || 0,
        status: cols[6],
      });
    } else if (section === "splits" && cols.length >= 5) {
      splits.push({
        id: Number(cols[0].replace("#", "")) || 0,
        title: cols[1],
        recipientCount: Number(cols[2]) || 0,
        distributedUgnot: Number(cols[3]) || 0,
        txCount: Number(cols[4]) || 0,
      });
    }
  }

  return { stats, escrows, splits };
}

export default function Home() {
  const [nav, setNav] = useState<NavKey>("dashboard");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [walletChainId, setWalletChainId] = useState<string>("");
  const [balanceUgnot, setBalanceUgnot] = useState<number>(0);

  const [realmPath, setRealmPath] = useState<string>(REALM_PATH);
  const [rpcState, setRpcState] = useState<{
    connected: boolean;
    chainId?: string;
    height?: string;
    renderText?: string;
    error?: string;
  } | null>(null);
  const [rpcLoading, setRpcLoading] = useState<boolean>(false);

  const [txs, setTxs] = useState<TxRecord[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [copiedCli, setCopiedCli] = useState<boolean>(false);

  // Create Escrow Form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [recipient, setRecipient] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [deadlineDays, setDeadlineDays] = useState("14");
  const [milestones, setMilestones] = useState([
    { label: "Milestone 1", amountGnot: "1" },
    { label: "Milestone 2", amountGnot: "1" },
  ]);

  // Escrow filter & dispute modal state
  const [escrowFilter, setEscrowFilter] = useState<"All" | "Active" | "Completed" | "Disputed" | "Refunded">("All");
  const [disputeReason, setDisputeReason] = useState("");
  const [arbiterPct, setArbiterPct] = useState<number>(50);

  // Revenue Split Form
  const [splitTitle, setSplitTitle] = useState("");
  const [splitRecipients, setSplitRecipients] = useState([
    { address: "", percent: "50" },
    { address: "", percent: "50" },
  ]);
  const [distributeAmtGnot, setDistributeAmtGnot] = useState<Record<number, string>>({});

  const notify = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 6000);
  };

  const syncChain = useCallback(
    async (targetPath?: string) => {
      setRpcLoading(true);
      const res = await queryOnyxRealmRender(targetPath || realmPath);
      setRpcState(res);
      setRpcLoading(false);
    },
    [realmPath]
  );

  useEffect(() => {
    syncChain(realmPath);
  }, [realmPath, syncChain]);

  const parsed = useMemo(() => parseRenderOutput(rpcState?.renderText), [rpcState?.renderText]);
  const wrongNetwork = Boolean(walletAddress && walletChainId && walletChainId !== EXPECTED_CHAIN_ID);

  const addTxRecord = (rec: TxRecord) => {
    setTxs((prev) => [rec, ...prev]);
  };

  const handleConnect = async () => {
    try {
      const acc = await connectAdena();
      setWalletAddress(acc.address);
      setWalletChainId(acc.chainId || "");
      setBalanceUgnot(parseUgnotBalance(acc.coins));
      const userPath = buildUserRealmPath(acc.address);
      setRealmPath(userPath);
      notify("ok", `Adena bağlandı: ${acc.address.slice(0, 10)}...`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Adena bağlantısı başarısız.");
    }
  };

  const handleDisconnect = () => {
    setWalletAddress("");
    setWalletChainId("");
    setBalanceUgnot(0);
    notify("ok", "Cüzdan bağlantısı kesildi.");
  };

  const requireWallet = (): string => {
    if (!walletAddress) {
      throw new Error("Bu işlem için önce Adena Wallet bağlamanız gerekir.");
    }
    if (wrongNetwork) {
      throw new Error(`Yanlış ağ (${walletChainId}). Lütfen Adena Wallet'ta ${EXPECTED_CHAIN_ID} ağına geçin.`);
    }
    return walletAddress;
  };

  const handleDeployRealm = async () => {
    setBusy(true);
    try {
      const creator = requireWallet();
      const target = realmPath.trim() || buildUserRealmPath(creator);
      const res = await deployRealmViaAdena({ creator, pkgPath: target });
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "AddPackage",
        detail: `Deploy ${target}`,
        txHash: res.txHash,
        status: res.verified ? "Confirmed" : "Pending",
        blockHeight: res.blockHeight,
        time: new Date().toLocaleTimeString(),
      });
      notify("ok", `Realm deploy gönderildi! Hash: ${res.txHash.slice(0, 14)}...`);
      await syncChain(target);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Deploy başarısız.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEscrow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const caller = requireWallet();
      const totalGnot = milestones.reduce((a, m) => a + Number(m.amountGnot || 0), 0);
      if (!title.trim() || !recipient.trim().startsWith("g1") || totalGnot <= 0) {
        throw new Error("Geçerli proje adı, g1... alıcı adresi ve pozitif GNOT tutarı girin.");
      }
      const totalUgnot = Math.round(totalGnot * ONYX_NETWORK.ugnotPerGnot);
      const labelsCSV = milestones.map((m) => m.label.trim()).join(",");
      const amountsCSV = milestones
        .map((m) => String(Math.round(Number(m.amountGnot) * ONYX_NETWORK.ugnotPerGnot)))
        .join(",");

      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func: "CreateEscrow",
        args: [
          recipient.trim(),
          arbiter.trim(),
          title.trim(),
          description.trim(),
          deadlineDays || "14",
          labelsCSV,
          amountsCSV,
        ],
        sendUgnot: totalUgnot,
        memo: `CreateEscrow: ${title.trim()}`,
      });

      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateEscrow",
        detail: `${title.trim()} → ${recipient.slice(0, 10)}...`,
        amountGnot: `${totalGnot} GNOT`,
        txHash: res.txHash,
        status: res.verified ? "Confirmed" : "Pending",
        blockHeight: res.blockHeight,
        time: new Date().toLocaleTimeString(),
      });
      notify("ok", `Escrow işlemi zincire gönderildi (${res.verified ? "Confirmed" : "Pending"}).`);
      setTitle("");
      setDescription("");
      await syncChain();
      setNav("escrows");
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Escrow oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  };

  const handleEscrowAction = async (
    func: string,
    args: string[],
    detail: string
  ) => {
    setBusy(true);
    try {
      const caller = requireWallet();
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func,
        args,
        memo: `VaultFlow ${func}`,
      });
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: func,
        detail,
        txHash: res.txHash,
        status: res.verified ? "Confirmed" : "Pending",
        blockHeight: res.blockHeight,
        time: new Date().toLocaleTimeString(),
      });
      notify("ok", `${func} işlemi gönderildi (${res.verified ? "Confirmed" : "Pending"}).`);
      await syncChain();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : `${func} başarısız.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const caller = requireWallet();
      const sum = splitRecipients.reduce((a, r) => a + Number(r.percent || 0), 0);
      if (sum !== 100) throw new Error("Alıcı yüzdelerinin toplamı tam olarak %100 olmalıdır.");
      if (splitRecipients.some((r) => !r.address.trim().startsWith("g1"))) {
        throw new Error("Tüm alıcı adresleri geçerli g1... adresi olmalıdır.");
      }
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func: "CreateSplit",
        args: [
          splitTitle.trim(),
          splitRecipients.map((r) => r.address.trim()).join(","),
          splitRecipients.map((r) => String(Math.round(Number(r.percent) * 100))).join(","),
        ],
        memo: `CreateSplit: ${splitTitle.trim()}`,
      });
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateSplit",
        detail: `${splitTitle.trim()} (${splitRecipients.length} alıcı)`,
        txHash: res.txHash,
        status: res.verified ? "Confirmed" : "Pending",
        blockHeight: res.blockHeight,
        time: new Date().toLocaleTimeString(),
      });
      notify("ok", "Revenue Split oluşturuldu.");
      setSplitTitle("");
      await syncChain();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Split oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  };

  const handleDistributeSplit = async (splitId: number) => {
    setBusy(true);
    try {
      const caller = requireWallet();
      const gnot = Number(distributeAmtGnot[splitId] || "0");
      if (gnot <= 0) throw new Error("Pozitif bir GNOT tutarı girin.");
      const ugnot = Math.round(gnot * ONYX_NETWORK.ugnotPerGnot);
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func: "DistributeSplit",
        args: [String(splitId)],
        sendUgnot: ugnot,
        memo: `DistributeSplit #${splitId}`,
      });
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "DistributeSplit",
        detail: `Split #${splitId}`,
        amountGnot: `${gnot} GNOT`,
        txHash: res.txHash,
        status: res.verified ? "Confirmed" : "Pending",
        blockHeight: res.blockHeight,
        time: new Date().toLocaleTimeString(),
      });
      notify("ok", `Split #${splitId} için ${gnot} GNOT dağıtıldı.`);
      await syncChain();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Dağıtım başarısız.");
    } finally {
      setBusy(false);
    }
  };

  const filteredEscrows = parsed.escrows.filter((e) =>
    escrowFilter === "All" ? true : e.status === escrowFilter
  );
  const disputedEscrows = parsed.escrows.filter((e) => e.status === "Disputed");
  const draftTotalGnot = milestones.reduce((a, m) => a + Number(m.amountGnot || 0), 0);
  const splitSum = splitRecipients.reduce((a, r) => a + Number(r.percent || 0), 0);

  const navItems: { id: NavKey; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "dashboard", label: "Dashboard", sub: "On-chain overview", icon: LayoutDashboard },
    { id: "create", label: "Create Escrow", sub: "Lock GNOT milestones", icon: PlusCircle },
    { id: "escrows", label: "My Escrows", sub: "Manage & release", icon: ShieldCheck },
    { id: "splits", label: "Revenue Split", sub: "Atomic GNOT payouts", icon: Split },
    { id: "disputes", label: "Disputes", sub: "Arbiter resolution", icon: Scale },
    { id: "history", label: "Transaction History", sub: "Verified Onyx txs", icon: History },
    { id: "docs", label: "Documentation", sub: "Deploy & How to Use", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex bg-[#050814] text-slate-100">
      {/* Left Sidebar (Bridgeport-inspired Institutional Fintech Navigation) */}
      <aside className="hidden lg:flex w-72 flex-col justify-between border-r border-slate-800/80 bg-[#070b18] p-5 shrink-0">
        <div className="space-y-6">
          <button
            onClick={() => setNav("dashboard")}
            className="flex items-center gap-3 text-left group w-full"
          >
            <VaultFlowLogo />
            <div>
              <div className="text-xl font-extrabold tracking-tight text-white group-hover:text-indigo-300 transition">
                VaultFlow
              </div>
              <div className="text-[11px] font-mono text-indigo-400">Gno.land · Onyx Testnet</div>
            </div>
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-600/20 border border-indigo-500/40 text-[11px] font-semibold text-indigo-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            ESCROW PORTAL · {EXPECTED_CHAIN_ID}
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
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? "text-indigo-300" : "text-slate-500"}`} />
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
            <span>Onyx RPC</span>
            <span className={rpcState?.connected ? "text-emerald-400 font-semibold" : "text-rose-400"}>
              {rpcState?.connected ? `Block #${rpcState.height}` : "Offline"}
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-500 truncate" title={realmPath}>
            {realmPath}
          </div>
        </div>
      </aside>

      {/* Right Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-slate-800/80 bg-[#050814]/90 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setNav("dashboard")} className="lg:hidden flex items-center gap-2">
              <VaultFlowLogo />
              <span className="font-bold text-lg text-white">VaultFlow</span>
            </button>
            <div className="hidden lg:block">
              <h1 className="text-base font-bold text-white">
                {navItems.find((n) => n.id === nav)?.label}
              </h1>
              <p className="text-xs text-slate-400">Secure Escrow. Transparent Payments. On-Chain Trust.</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => syncChain()}
              disabled={rpcLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${rpcLoading ? "animate-spin" : ""}`} />
              Sync RPC
            </button>

            {walletAddress ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex flex-col items-end text-xs">
                  <span className="font-mono text-white font-semibold">
                    {formatGnotFromUgnot(balanceUgnot)} GNOT
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {walletAddress.slice(0, 7)}...{walletAddress.slice(-4)}
                  </span>
                </div>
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
                className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
              >
                <Wallet className="w-4 h-4" />
                Connect Adena
              </button>
            )}
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="lg:hidden flex overflow-x-auto gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-[#070b18]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setNav(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                nav === item.id ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Wrong Network Warning Banner */}
        {wrongNetwork && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl bg-amber-950/70 border border-amber-500/50 px-4 py-3 flex items-center gap-3 text-sm text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              Yanlış ağ bağlı (<strong>{walletChainId}</strong>). Gerçek işlemler için Adena Wallet üzerinden{" "}
              <strong>{EXPECTED_CHAIN_ID}</strong> ağına geçin.
            </span>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md">
            <div
              className={`px-4 py-3 rounded-xl border text-sm font-medium shadow-2xl flex items-center gap-2.5 ${
                toast.type === "ok"
                  ? "bg-emerald-950/95 border-emerald-500/40 text-emerald-200"
                  : "bg-rose-950/95 border-rose-500/40 text-rose-200"
              }`}
            >
              {toast.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 text-rose-400" />
              )}
              <span>{toast.msg}</span>
            </div>
          </div>
        )}

        {/* Content */}
        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* DASHBOARD */}
          {nav === "dashboard" && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-slate-900/90 border border-indigo-500/30 p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-indigo-300 uppercase tracking-wider">
                    Non-Custodial GNOT Custody
                  </div>
                  <h2 className="text-2xl font-bold text-white">Escrow & Settlement Dashboard</h2>
                  <p className="text-sm text-slate-400">
                    Tüm metrikler doğrudan Onyx Testnet ({EXPECTED_CHAIN_ID}) üzerindeki Realm durumundan okunur.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <button
                    onClick={() => setNav("create")}
                    className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
                  >
                    <PlusCircle className="w-4 h-4" /> Create Escrow
                  </button>
                  <button
                    onClick={() => setNav("docs")}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                  >
                    <Rocket className="w-4 h-4 text-sky-400" /> Deploy Realm
                  </button>
                </div>
              </div>

              {/* Real On-Chain KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#0b1022] border border-indigo-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total Escrow Volume</span>
                    <TrendingUp className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? `${formatGnotFromUgnot(parsed.stats.volumeUgnot)} GNOT` : "Data unavailable"}
                  </div>
                  <div className="text-xs text-slate-500">On-chain verified</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-emerald-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Locked GNOT</span>
                    <Lock className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? `${formatGnotFromUgnot(parsed.stats.lockedUgnot)} GNOT` : "Data unavailable"}
                  </div>
                  <div className="text-xs text-slate-500">Active escrow custody</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-sky-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Active / Completed</span>
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? `${parsed.stats.active} / ${parsed.stats.completed}` : "0 / 0"}
                  </div>
                  <div className="text-xs text-slate-500">Escrow contracts</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-violet-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>On-Chain Transactions</span>
                    <Activity className="w-4 h-4 text-violet-400" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? parsed.stats.txs : txs.length}
                  </div>
                  <div className="text-xs text-slate-500">Onyx Testnet calls</div>
                </div>
              </div>

              {/* Recent Real Transactions */}
              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Recent Verified Transactions</h3>
                  <button onClick={() => setNav("history")} className="text-xs text-indigo-400 hover:text-indigo-300">
                    View all →
                  </button>
                </div>
                {txs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Henüz bu oturumda gönderilmiş gerçek blockchain işlemi yok. Adena Wallet bağlayıp ilk işleminizi oluşturabilirsiniz.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {txs.slice(0, 5).map((tx) => (
                      <div key={tx.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 mr-2">
                            {tx.action}
                          </span>
                          <span className="text-slate-200">{tx.detail}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono">
                          <span className={tx.status === "Confirmed" ? "text-emerald-400" : "text-amber-400"}>
                            {tx.status}
                          </span>
                          <a
                            href={getTxExplorerUrl(tx.txHash)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                          >
                            {tx.txHash.slice(0, 10)}... <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CREATE ESCROW */}
          {nav === "create" && (
            <form onSubmit={handleCreateEscrow} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-white">Create Real GNOT Milestone Escrow</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Yalnızca gerçek GNOT (`ugnot`) kilitlenir. Adena Wallet onayı olmadan işlem oluşturulmaz.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Project Title *</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Gno Smart Contract Audit"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Deadline (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={deadlineDays}
                    onChange={(e) => setDeadlineDays(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Project Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope, deliverables, acceptance criteria"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Freelancer Address (g1...) *</label>
                  <input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="g1..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Optional Arbiter Address (g1...)</label>
                  <input
                    value={arbiter}
                    onChange={(e) => setArbiter(e.target.value)}
                    placeholder="g1... (independent 3rd party)"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400 uppercase">Milestones (GNOT)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMilestones([...milestones, { label: `Milestone ${milestones.length + 1}`, amountGnot: "1" }])
                    }
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Milestone
                  </button>
                </div>
                {milestones.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={m.label}
                      onChange={(e) => {
                        const next = [...milestones];
                        next[i].label = e.target.value;
                        setMilestones(next);
                      }}
                      className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
                      required
                    />
                    <input
                      type="number"
                      step="0.000001"
                      min="0.000001"
                      value={m.amountGnot}
                      onChange={(e) => {
                        const next = [...milestones];
                        next[i].amountGnot = e.target.value;
                        setMilestones(next);
                      }}
                      className="w-32 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
                      required
                    />
                    {milestones.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setMilestones(milestones.filter((_, idx) => idx !== i))}
                        className="p-2 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
                <div className="text-sm text-slate-300">
                  Total Lockup: <strong className="text-indigo-400">{draftTotalGnot} GNOT</strong>
                </div>
                <button
                  type="submit"
                  disabled={busy || !walletAddress}
                  className="btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                >
                  {busy ? "Signing in Adena..." : "Lock GNOT & Create Escrow"}
                </button>
              </div>
            </form>
          )}

          {/* MY ESCROWS */}
          {nav === "escrows" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(["All", "Active", "Completed", "Disputed", "Refunded"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setEscrowFilter(f)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                        escrowFilter === f ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => syncChain()}
                  className="text-xs text-sky-400 hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh from Onyx
                </button>
              </div>

              {filteredEscrows.length === 0 ? (
                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-8 text-center space-y-2">
                  <p className="text-slate-300 font-semibold">Bu filtrede zincir üzerinde kayıtlı escrow bulunamadı.</p>
                  <p className="text-xs text-slate-500">
                    Önce Documentation sekmesinden Realm&apos;inizi deploy edin ve Create Escrow ile gerçek GNOT kilitleyin.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {filteredEscrows.map((e) => (
                    <div key={e.id} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-500">#{e.id}</span>
                            <h3 className="text-lg font-bold text-white">{e.title}</h3>
                            <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                              {e.status}
                            </span>
                          </div>
                          <div className="text-xs font-mono text-slate-400 mt-1 space-x-3">
                            <span>Client: {e.client}</span>
                            <span>Recipient: {e.recipient}</span>
                            {e.arbiter && <span>Arbiter: {e.arbiter}</span>}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-base font-bold text-white">
                            {formatGnotFromUgnot(e.releasedUgnot)} / {formatGnotFromUgnot(e.totalUgnot)} GNOT
                          </div>
                          <div className="text-[11px] text-slate-500">Released / Total</div>
                        </div>
                      </div>

                      {e.status === "Active" && (
                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
                          <button
                            onClick={() => handleEscrowAction("ReleaseMilestone", [String(e.id), "0"], `Release Escrow #${e.id} M0`)}
                            disabled={busy || !walletAddress}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                          >
                            Release Milestone #1
                          </button>
                          <button
                            onClick={() =>
                              handleEscrowAction(
                                "RaiseDispute",
                                [String(e.id), disputeReason || "Dispute raised via VaultFlow"],
                                `RaiseDispute Escrow #${e.id}`
                              )
                            }
                            disabled={busy || !walletAddress}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600/20 border border-amber-500/40 text-amber-300 disabled:opacity-40"
                          >
                            Raise Dispute
                          </button>
                          <button
                            onClick={() => handleEscrowAction("CancelAndRefund", [String(e.id)], `Cancel & Refund Escrow #${e.id}`)}
                            disabled={busy || !walletAddress}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600/20 border border-rose-500/40 text-rose-300 disabled:opacity-40"
                          >
                            Cancel & Refund
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* REVENUE SPLITS */}
          {nav === "splits" && (
            <div className="space-y-6">
              <form onSubmit={handleCreateSplit} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <h2 className="text-lg font-bold text-white">Create Atomic GNOT Revenue Split</h2>
                <input
                  value={splitTitle}
                  onChange={(e) => setSplitTitle(e.target.value)}
                  placeholder="Split Title (e.g. Agency Payout)"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                  required
                />
                <div className="space-y-2">
                  {splitRecipients.map((r, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        value={r.address}
                        onChange={(e) => {
                          const next = [...splitRecipients];
                          next[i].address = e.target.value;
                          setSplitRecipients(next);
                        }}
                        placeholder="g1... recipient address"
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
                        required
                      />
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={r.percent}
                        onChange={(e) => {
                          const next = [...splitRecipients];
                          next[i].percent = e.target.value;
                          setSplitRecipients(next);
                        }}
                        className="w-24 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
                        required
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-400">
                    Total: <strong className={splitSum === 100 ? "text-emerald-400" : "text-rose-400"}>{splitSum}%</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy || !walletAddress || splitSum !== 100}
                    className="btn-primary px-5 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Create Split On-Chain
                  </button>
                </div>
              </form>

              <div className="grid md:grid-cols-2 gap-4">
                {parsed.splits.map((s) => (
                  <div key={s.id} className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4">
                    <div className="flex justify-between">
                      <div>
                        <span className="text-xs font-mono text-slate-500">Split #{s.id}</span>
                        <h3 className="text-base font-bold text-white">{s.title}</h3>
                      </div>
                      <div className="text-right font-mono text-xs">
                        <div className="text-emerald-400 font-bold">{formatGnotFromUgnot(s.distributedUgnot)} GNOT</div>
                        <div className="text-slate-500">{s.txCount} payouts</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.000001"
                        placeholder="Amount (GNOT)"
                        value={distributeAmtGnot[s.id] || ""}
                        onChange={(e) => setDistributeAmtGnot({ ...distributeAmtGnot, [s.id]: e.target.value })}
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
                      />
                      <button
                        onClick={() => handleDistributeSplit(s.id)}
                        disabled={busy || !walletAddress}
                        className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5" /> Distribute
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DISPUTES */}
          {nav === "disputes" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0b1022] border border-amber-500/30 p-6 space-y-2">
                <h2 className="text-lg font-bold text-white">Arbiter Dispute Resolution</h2>
                <p className="text-xs text-slate-400">
                  Yalnızca escrow oluşturulurken atanmış bağımsız hakem adresi anlaşmazlığı tek seferlik olarak karara bağlayabilir.
                </p>
                <div className="pt-2">
                  <label className="block text-xs text-slate-400 mb-1">Dispute Reason (when raising a new dispute)</label>
                  <input
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Explain the dispute reason..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              {disputedEscrows.length === 0 ? (
                <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-8 text-center text-sm text-slate-400">
                  Açık anlaşmazlık (Disputed) durumunda escrow bulunmuyor.
                </div>
              ) : (
                disputedEscrows.map((e) => (
                  <div key={e.id} className="rounded-2xl bg-[#0b1022] border border-amber-500/40 p-5 space-y-4">
                    <div className="flex justify-between">
                      <h3 className="font-bold text-white">Escrow #{e.id} — {e.title}</h3>
                      <span className="text-xs font-mono text-amber-300">Arbiter: {e.arbiter}</span>
                    </div>
                    <div className="space-y-1">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={arbiterPct}
                        onChange={(ev) => setArbiterPct(Number(ev.target.value))}
                        className="w-full accent-amber-500"
                      />
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-emerald-400">Freelancer: {arbiterPct}%</span>
                        <span className="text-sky-400">Client Refund: {100 - arbiterPct}%</span>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        handleEscrowAction(
                          "ResolveDispute",
                          [String(e.id), String(arbiterPct * 100)],
                          `Arbiter Resolve Escrow #${e.id} (${arbiterPct}%/${100 - arbiterPct}%)`
                        )
                      }
                      disabled={busy || !walletAddress}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-40"
                    >
                      Execute Arbiter Ruling On-Chain
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TRANSACTION HISTORY */}
          {nav === "history" && (
            <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Verified Transaction History</h2>
              {txs.length === 0 ? (
                <p className="text-sm text-slate-500">Henüz işlem kaydı yok.</p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {txs.map((tx) => (
                    <div key={tx.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                            {tx.action}
                          </span>
                          <span className="text-sm font-medium text-white">{tx.detail}</span>
                        </div>
                        <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
                          <Clock className="w-3 h-3" /> {tx.time}
                          {tx.blockHeight && <span>· Block #{tx.blockHeight}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono">
                        {tx.amountGnot && <span className="text-emerald-400 font-bold">{tx.amountGnot}</span>}
                        <span className={tx.status === "Confirmed" ? "text-emerald-400" : "text-amber-400"}>
                          {tx.status}
                        </span>
                        <a
                          href={getTxExplorerUrl(tx.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                        >
                          Verify <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DOCUMENTATION & DEPLOY */}
          {nav === "docs" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#0b1022] border border-indigo-500/35 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-lg font-bold text-white">1-Click Deploy to Onyx Testnet ({EXPECTED_CHAIN_ID})</h2>
                </div>
                <p className="text-xs text-slate-400">
                  Adena bağlandığında kendi cüzdan yolunuz otomatik doldurulur. Tek tıkla gerçek Gno sözleşmenizi yayınlayın.
                </p>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Target Realm Package Path</label>
                  <input
                    value={realmPath}
                    onChange={(e) => setRealmPath(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleDeployRealm}
                    disabled={busy || !walletAddress}
                    className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                  >
                    <Rocket className="w-4 h-4" />
                    {busy ? "Signing in Adena..." : "Deploy Realm"}
                  </button>
                  <a
                    href={ONYX_NETWORK.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:underline"
                  >
                    Onyx Faucet (Free GNOT) <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>gnokey CLI</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `gnokey maketx addpkg --pkgpath "${realmPath}" --pkgdir "./realm" --gas-fee 1000000ugnot --gas-wanted 10000000 --broadcast --chainid ${EXPECTED_CHAIN_ID} --remote ${ONYX_NETWORK.rpcUrl} <key>`
                        );
                        setCopiedCli(true);
                        setTimeout(() => setCopiedCli(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-indigo-400"
                    >
                      {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto">
{`gnokey maketx addpkg \\
  --pkgpath "${realmPath}" \\
  --pkgdir "./realm" \\
  --chainid ${EXPECTED_CHAIN_ID} \\
  --remote ${ONYX_NETWORK.rpcUrl} <key>`}
                  </pre>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">Live Onyx RPC Render()</h2>
                  <button
                    onClick={() => syncChain()}
                    className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 text-white"
                  >
                    Query RPC
                  </button>
                </div>
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap min-h-[180px]">
                  {rpcState?.renderText ||
                    (rpcState?.connected
                      ? "Bu realm henüz Onyx Testnet üzerinde deploy edilmemiş. Soldaki Deploy Realm butonunu kullanın."
                      : `Onyx RPC bağlantısı bekleniyor... (${rpcState?.error || ""})`)}
                </pre>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
