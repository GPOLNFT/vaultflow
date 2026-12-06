"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Split,
  Wallet,
  Plus,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  Copy,
  Check,
  Terminal,
  Sparkles,
  Send,
  Layers,
} from "lucide-react";
import {
  connectAdena,
  executeRealmCall,
  isAdenaInstalled,
  NETWORK_NAME,
  REALM_PATH,
} from "@/lib/adena";

interface MilestoneItem {
  label: string;
  amountGnot: number;
  released: boolean;
}

interface EscrowItem {
  id: number;
  title: string;
  client: string;
  recipient: string;
  totalGnot: number;
  releasedGnot: number;
  cancelled: boolean;
  milestones: MilestoneItem[];
}

interface SplitItem {
  id: number;
  title: string;
  recipients: { address: string; percent: number }[];
  totalDistributedGnot: number;
  txCount: number;
}

const INITIAL_ESCROWS: EscrowItem[] = [
  {
    id: 1,
    title: "Smart Contract Security Audit",
    client: "g1jg8m...vsqf5",
    recipient: "g1us84...5anjlj",
    totalGnot: 1200,
    releasedGnot: 400,
    cancelled: false,
    milestones: [
      { label: "Architecture & Threat Model", amountGnot: 400, released: true },
      { label: "Line-by-Line Gno Review", amountGnot: 500, released: false },
      { label: "Final Audit Report & Fixes", amountGnot: 300, released: false },
    ],
  },
  {
    id: 2,
    title: "Frontend Design System & Adena Integration",
    client: "g1jg8m...vsqf5",
    recipient: "g1edq4...euc8p",
    totalGnot: 850,
    releasedGnot: 850,
    cancelled: false,
    milestones: [
      { label: "Figma UI Kit", amountGnot: 350, released: true },
      { label: "Production Next.js Delivery", amountGnot: 500, released: true },
    ],
  },
];

const INITIAL_SPLITS: SplitItem[] = [
  {
    id: 1,
    title: "Core Protocol Treasury Split",
    recipients: [
      { address: "g1jg8m...vsqf5", percent: 50 },
      { address: "g1us84...5anjlj", percent: 30 },
      { address: "g1edq4...euc8p", percent: 20 },
    ],
    totalDistributedGnot: 4250,
    txCount: 7,
  },
  {
    id: 2,
    title: "Creator & Design Collective",
    recipients: [
      { address: "g1us84...5anjlj", percent: 65 },
      { address: "g1edq4...euc8p", percent: 35 },
    ],
    totalDistributedGnot: 1800,
    txCount: 4,
  },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<"escrows" | "splits" | "realm">("escrows");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [escrows, setEscrows] = useState<EscrowItem[]>(INITIAL_ESCROWS);
  const [splits, setSplits] = useState<SplitItem[]>(INITIAL_SPLITS);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // New Escrow Form
  const [showEscrowForm, setShowEscrowForm] = useState(false);
  const [escrowTitle, setEscrowTitle] = useState("");
  const [escrowRecipient, setEscrowRecipient] = useState("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj");
  const [m1Label, setM1Label] = useState("Milestone 1 — Prototype");
  const [m1Amt, setM1Amt] = useState("250");
  const [m2Label, setM2Label] = useState("Milestone 2 — Final Delivery");
  const [m2Amt, setM2Amt] = useState("500");

  // New Split Form
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [splitTitle, setSplitTitle] = useState("");
  const [s1Addr, setS1Addr] = useState("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5");
  const [s1Pct, setS1Pct] = useState("60");
  const [s2Addr, setS2Addr] = useState("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj");
  const [s2Pct, setS2Pct] = useState("40");

  // Distribute Split input
  const [distributeAmt, setDistributeAmt] = useState<Record<number, string>>({});

  const notify = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4500);
  };

  const handleConnect = async () => {
    try {
      if (!isAdenaInstalled()) {
        setDemoMode(true);
        setWalletAddress("g1jg8m...vsqf5");
        notify("ok", "Adena not detected — Interactive Demo Mode active.");
        return;
      }
      const acc = await connectAdena();
      setWalletAddress(acc.address);
      setDemoMode(false);
      notify("ok", `Connected to Adena (${acc.address.slice(0, 10)}...)`);
    } catch (e: unknown) {
      setDemoMode(true);
      setWalletAddress("g1jg8m...vsqf5");
      notify("err", e instanceof Error ? e.message : "Wallet connection failed");
    }
  };

  const handleCreateEscrow = async (e: React.FormEvent) => {
    e.preventDefault();
    const a1 = Number(m1Amt);
    const a2 = Number(m2Amt);
    if (!escrowTitle.trim() || a1 <= 0 || a2 <= 0) {
      notify("err", "Please enter a title and positive GNOT amounts.");
      return;
    }
    setBusy(true);
    try {
      const totalGnot = a1 + a2;
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CreateEscrow",
        args: [
          escrowRecipient.trim(),
          escrowTitle.trim(),
          `${m1Label.trim()},${m2Label.trim()}`,
          `${Math.round(a1 * 1_000_000)},${Math.round(a2 * 1_000_000)}`,
        ],
        sendUgnot: Math.round(totalGnot * 1_000_000),
      });

      const nextId = escrows.length + 1;
      setEscrows([
        {
          id: nextId,
          title: escrowTitle.trim(),
          client: walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-5)}` : "g1jg8m...vsqf5",
          recipient: `${escrowRecipient.slice(0, 6)}...${escrowRecipient.slice(-5)}`,
          totalGnot,
          releasedGnot: 0,
          cancelled: false,
          milestones: [
            { label: m1Label.trim(), amountGnot: a1, released: false },
            { label: m2Label.trim(), amountGnot: a2, released: false },
          ],
        },
        ...escrows,
      ]);
      setEscrowTitle("");
      setShowEscrowForm(false);
      notify(
        "ok",
        `Escrow #${nextId} funded with ${totalGnot} GNOT (${res.simulated ? "Simulated" : res.txHash})`
      );
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create escrow");
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseMilestone = async (escrowId: number, idx: number) => {
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "ReleaseMilestone",
        args: [String(escrowId), String(idx)],
      });
      setEscrows((prev) =>
        prev.map((es) => {
          if (es.id !== escrowId) return es;
          const updated = es.milestones.map((m, i) => (i === idx ? { ...m, released: true } : m));
          const releasedGnot = updated.reduce((acc, m) => acc + (m.released ? m.amountGnot : 0), 0);
          return { ...es, milestones: updated, releasedGnot };
        })
      );
      notify("ok", `Milestone released on-chain (${res.simulated ? "Simulated" : res.txHash})`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Release failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEscrow = async (escrowId: number) => {
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CancelAndRefund",
        args: [String(escrowId)],
      });
      setEscrows((prev) =>
        prev.map((es) => (es.id === escrowId ? { ...es, cancelled: true } : es))
      );
      notify("ok", `Escrow #${escrowId} cancelled & remaining GNOT refunded (${res.simulated ? "Simulated" : res.txHash})`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p1 = Number(s1Pct);
    const p2 = Number(s2Pct);
    if (!splitTitle.trim() || p1 + p2 !== 100 || p1 <= 0 || p2 <= 0) {
      notify("err", "Percentages must be positive and sum to exactly 100%.");
      return;
    }
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CreateSplit",
        args: [
          splitTitle.trim(),
          `${s1Addr.trim()},${s2Addr.trim()}`,
          `${p1 * 100},${p2 * 100}`,
        ],
      });
      const nextId = splits.length + 1;
      setSplits([
        {
          id: nextId,
          title: splitTitle.trim(),
          recipients: [
            { address: `${s1Addr.slice(0, 6)}...${s1Addr.slice(-5)}`, percent: p1 },
            { address: `${s2Addr.slice(0, 6)}...${s2Addr.slice(-5)}`, percent: p2 },
          ],
          totalDistributedGnot: 0,
          txCount: 0,
        },
        ...splits,
      ]);
      setSplitTitle("");
      setShowSplitForm(false);
      notify("ok", `Revenue Split #${nextId} deployed (${res.simulated ? "Simulated" : res.txHash})`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create split");
    } finally {
      setBusy(false);
    }
  };

  const handleDistribute = async (splitId: number) => {
    const amt = Number(distributeAmt[splitId] || "100");
    if (amt <= 0) {
      notify("err", "Enter a positive GNOT amount to distribute.");
      return;
    }
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "DistributeSplit",
        args: [String(splitId)],
        sendUgnot: Math.round(amt * 1_000_000),
      });
      setSplits((prev) =>
        prev.map((s) =>
          s.id === splitId
            ? { ...s, totalDistributedGnot: s.totalDistributedGnot + amt, txCount: s.txCount + 1 }
            : s
        )
      );
      setDistributeAmt({ ...distributeAmt, [splitId]: "" });
      notify("ok", `Distributed ${amt} GNOT across recipients (${res.simulated ? "Simulated" : res.txHash})`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Distribution failed");
    } finally {
      setBusy(false);
    }
  };

  const totalVolume =
    escrows.reduce((a, e) => a + e.totalGnot, 0) +
    splits.reduce((a, s) => a + s.totalDistributedGnot, 0);

  const copyDeployCmd = () => {
    navigator.clipboard.writeText(
      `gnokey maketx addpkg --pkgpath "${REALM_PATH}" --pkgdir "./realm" --gas-fee 1000000ugnot --gas-wanted 5000000 --broadcast --chainid onyx --remote https://rpc.onyx.gno.land:443 <your-key>`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-obsidian/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white">VaultFlow</span>
              <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                {NETWORK_NAME}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-lg">
              {REALM_PATH}
            </span>
            <button
              onClick={handleConnect}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/20"
            >
              <Wallet className="w-4 h-4" />
              {walletAddress
                ? `${walletAddress.slice(0, 7)}...${walletAddress.slice(-4)}`
                : "Connect Adena"}
            </button>
          </div>
        </div>
      </header>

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

      {/* Main */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-8">
        {/* Hero */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              Non-Custodial On-Chain Treasury Primitive
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Milestone Escrows & Instant Revenue Splits
            </h1>
            <p className="text-slate-400 text-sm sm:text-base">
              Lock GNOT in transparent milestone contracts or distribute incoming revenue across teams in a single atomic transaction. 0% protocol fee, 100% auditable Gno code.
            </p>
          </div>
          {demoMode && (
            <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
              Interactive Preview Mode active — click any action to test live flows, or connect Adena Wallet for Onyx Testnet execution.
            </div>
          )}
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Total Volume</p>
            <p className="text-2xl font-bold text-white mt-1">
              {totalVolume.toLocaleString()} <span className="text-sm font-normal text-indigo-400">GNOT</span>
            </p>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Milestone Escrows</p>
            <p className="text-2xl font-bold text-white mt-1">{escrows.length}</p>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Revenue Splits</p>
            <p className="text-2xl font-bold text-white mt-1">{splits.length}</p>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Protocol Fee</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">0%</p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("escrows")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
                activeTab === "escrows"
                  ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Milestone Escrows
            </button>
            <button
              onClick={() => setActiveTab("splits")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
                activeTab === "splits"
                  ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Split className="w-4 h-4" />
              Revenue Splits
            </button>
            <button
              onClick={() => setActiveTab("realm")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
                activeTab === "realm"
                  ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Terminal className="w-4 h-4" />
              On-Chain Realm
            </button>
          </div>

          {activeTab === "escrows" && (
            <button
              onClick={() => setShowEscrowForm(!showEscrowForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition"
            >
              <Plus className="w-4 h-4" />
              New Escrow
            </button>
          )}
          {activeTab === "splits" && (
            <button
              onClick={() => setShowSplitForm(!showSplitForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition"
            >
              <Plus className="w-4 h-4" />
              New Split
            </button>
          )}
        </div>

        {/* TAB 1: ESCROWS */}
        {activeTab === "escrows" && (
          <div className="space-y-6">
            {showEscrowForm && (
              <form onSubmit={handleCreateEscrow} className="glass-card rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-white">Create Milestone Escrow</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Project Title</label>
                    <input
                      value={escrowTitle}
                      onChange={(e) => setEscrowTitle(e.target.value)}
                      placeholder="e.g. GnoSwap Analytics Subgraph"
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Recipient Address (g1...)</label>
                    <input
                      value={escrowRecipient}
                      onChange={(e) => setEscrowRecipient(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex gap-2">
                    <input
                      value={m1Label}
                      onChange={(e) => setM1Label(e.target.value)}
                      placeholder="Milestone 1"
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                    <input
                      type="number"
                      value={m1Amt}
                      onChange={(e) => setM1Amt(e.target.value)}
                      placeholder="GNOT"
                      className="w-28 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={m2Label}
                      onChange={(e) => setM2Label(e.target.value)}
                      placeholder="Milestone 2"
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                    <input
                      type="number"
                      value={m2Amt}
                      onChange={(e) => setM2Amt(e.target.value)}
                      placeholder="GNOT"
                      className="w-28 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm text-slate-300">
                    Total Lockup:{" "}
                    <strong className="text-indigo-400">
                      {(Number(m1Amt || 0) + Number(m2Amt || 0)).toLocaleString()} GNOT
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
                  >
                    {busy ? "Processing..." : "Fund & Create Escrow"}
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-5">
              {escrows.map((es) => {
                const pct = es.totalGnot > 0 ? Math.round((es.releasedGnot / es.totalGnot) * 100) : 0;
                const completed = !es.cancelled && es.releasedGnot === es.totalGnot;
                return (
                  <div key={es.id} className="glass-card rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-mono text-slate-400">#{es.id}</span>
                          <h3 className="text-lg font-semibold text-white">{es.title}</h3>
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                              es.cancelled
                                ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                                : completed
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                            }`}
                          >
                            {es.cancelled ? "Cancelled" : completed ? "Completed" : "Active"}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-slate-400 mt-1">
                          Client: {es.client} → Recipient: {es.recipient}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-white">
                          {es.releasedGnot.toLocaleString()} / {es.totalGnot.toLocaleString()}{" "}
                          <span className="text-xs font-normal text-indigo-400">GNOT</span>
                        </p>
                        <p className="text-xs text-slate-400">{pct}% released</p>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Milestones */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {es.milestones.map((m, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-200 truncate">{m.label}</p>
                            <p className="text-xs text-slate-400">{m.amountGnot} GNOT</p>
                          </div>
                          {m.released ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
                              <CheckCircle2 className="w-4 h-4" />
                              Paid
                            </span>
                          ) : !es.cancelled ? (
                            <button
                              onClick={() => handleReleaseMilestone(es.id, idx)}
                              disabled={busy}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 transition"
                            >
                              Release
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">Refunded</span>
                          )}
                        </div>
                      ))}
                    </div>

                    {!es.cancelled && !completed && (
                      <div className="flex justify-end">
                        <button
                          onClick={() => handleCancelEscrow(es.id)}
                          disabled={busy}
                          className="text-xs text-rose-400 hover:text-rose-300 transition"
                        >
                          Cancel & Refund Remaining GNOT
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: REVENUE SPLITS */}
        {activeTab === "splits" && (
          <div className="space-y-6">
            {showSplitForm && (
              <form onSubmit={handleCreateSplit} className="glass-card rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-white">Create Instant Revenue Split</h2>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Split Name</label>
                  <input
                    value={splitTitle}
                    onChange={(e) => setSplitTitle(e.target.value)}
                    placeholder="e.g. Hackathon Team Split"
                    className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex gap-2">
                    <input
                      value={s1Addr}
                      onChange={(e) => setS1Addr(e.target.value)}
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      value={s1Pct}
                      onChange={(e) => setS1Pct(e.target.value)}
                      className="w-20 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={s2Addr}
                      onChange={(e) => setS2Addr(e.target.value)}
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      value={s2Pct}
                      onChange={(e) => setS2Pct(e.target.value)}
                      className="w-20 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm text-slate-300">
                    Total Allocation:{" "}
                    <strong
                      className={
                        Number(s1Pct) + Number(s2Pct) === 100 ? "text-emerald-400" : "text-rose-400"
                      }
                    >
                      {Number(s1Pct || 0) + Number(s2Pct || 0)}%
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition"
                  >
                    Deploy Split
                  </button>
                </div>
              </form>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              {splits.map((s) => (
                <div key={s.id} className="glass-card rounded-2xl p-6 space-y-5 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-mono text-slate-400">Split #{s.id}</span>
                        <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-emerald-400">
                          {s.totalDistributedGnot.toLocaleString()} GNOT
                        </p>
                        <p className="text-xs text-slate-400">{s.txCount} distributions</p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {s.recipients.map((r, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-mono text-slate-300">{r.address}</span>
                            <span className="font-semibold text-indigo-300">{r.percent}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${r.percent}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="number"
                      placeholder="Amount (GNOT)"
                      value={distributeAmt[s.id] || ""}
                      onChange={(e) => setDistributeAmt({ ...distributeAmt, [s.id]: e.target.value })}
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      onClick={() => handleDistribute(s.id)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Distribute
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: ON-CHAIN REALM */}
        {activeTab === "realm" && (
          <div className="glass-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">Gno.land Smart Contract (Realm)</h2>
                <p className="text-sm text-slate-400">
                  100% deterministic Gno code using <code className="text-indigo-300">chain/banker</code>,{" "}
                  <code className="text-indigo-300">chain/runtime</code>, and{" "}
                  <code className="text-indigo-300">gno.land/p/nt/avl/v0</code>.
                </p>
              </div>
              <a
                href="https://github.com/GPOLNFT/vaultflow/tree/main/realm"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-white transition"
              >
                Inspect Source on GitHub
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">Deploy to Onyx Testnet</span>
                <button
                  onClick={copyDeployCmd}
                  className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="text-xs font-mono text-emerald-300 overflow-x-auto">
{`gnokey maketx addpkg \\
  --pkgpath "${REALM_PATH}" \\
  --pkgdir "./realm" \\
  --gas-fee 1000000ugnot \\
  --gas-wanted 5000000 \\
  --broadcast \\
  --chainid onyx \\
  --remote https://rpc.onyx.gno.land:443 \\
  <your-key>`}
              </pre>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/60 py-6 text-center text-xs text-slate-500">
        VaultFlow — Built for the Gno.land Gnome Tavern Hackathon · Open-source MIT License
      </footer>
    </div>
  );
}
