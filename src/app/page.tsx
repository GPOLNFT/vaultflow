"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldCheck,
  Split,
  Wallet,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  Copy,
  Check,
  Terminal,
  Sparkles,
  Send,
  Layers,
  Search,
  Activity,
  FileText,
  Lock,
  TrendingUp,
  Clock,
  SlidersHorizontal,
  ExternalLink,
  X,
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
  category: string;
  client: string;
  recipient: string;
  totalGnot: number;
  releasedGnot: number;
  cancelled: boolean;
  createdAt: string;
  milestones: MilestoneItem[];
}

interface SplitItem {
  id: number;
  title: string;
  recipients: { label: string; address: string; percent: number }[];
  totalDistributedGnot: number;
  txCount: number;
}

interface ActivityLog {
  id: string;
  action: string;
  detail: string;
  amountGnot?: number;
  txHash: string;
  simulated: boolean;
  time: string;
}

const SPLIT_COLORS = [
  "bg-indigo-500",
  "bg-emerald-400",
  "bg-sky-400",
  "bg-violet-400",
  "bg-amber-400",
];

const INITIAL_ESCROWS: EscrowItem[] = [
  {
    id: 1,
    title: "Smart Contract Security Audit",
    category: "Security",
    client: "g1jg8m...vsqf5",
    recipient: "g1us84...5anjlj",
    totalGnot: 1200,
    releasedGnot: 400,
    cancelled: false,
    createdAt: "2h ago",
    milestones: [
      { label: "Architecture & Threat Model", amountGnot: 400, released: true },
      { label: "Line-by-Line Gno Review", amountGnot: 500, released: false },
      { label: "Final Audit Report & Fixes", amountGnot: 300, released: false },
    ],
  },
  {
    id: 2,
    title: "Frontend Design System & Adena Integration",
    category: "Engineering",
    client: "g1jg8m...vsqf5",
    recipient: "g1edq4...euc8p",
    totalGnot: 850,
    releasedGnot: 850,
    cancelled: false,
    createdAt: "1d ago",
    milestones: [
      { label: "Figma UI Kit & Tokens", amountGnot: 350, released: true },
      { label: "Production Next.js Delivery", amountGnot: 500, released: true },
    ],
  },
  {
    id: 3,
    title: "Onyx Testnet Indexer & RPC Bridge",
    category: "Infrastructure",
    client: "g1jg8m...vsqf5",
    recipient: "g1q9x2...7mk4p",
    totalGnot: 2400,
    releasedGnot: 800,
    cancelled: false,
    createdAt: "3d ago",
    milestones: [
      { label: "Event Listener Pipeline", amountGnot: 800, released: true },
      { label: "GraphQL API & Caching", amountGnot: 900, released: false },
      { label: "Mainnet Load Testing", amountGnot: 700, released: false },
    ],
  },
];

const INITIAL_SPLITS: SplitItem[] = [
  {
    id: 1,
    title: "Core Protocol Treasury Split",
    recipients: [
      { label: "Lead Engineer", address: "g1jg8m...vsqf5", percent: 50 },
      { label: "Smart Contracts", address: "g1us84...5anjlj", percent: 30 },
      { label: "Design & Growth", address: "g1edq4...euc8p", percent: 20 },
    ],
    totalDistributedGnot: 4250,
    txCount: 7,
  },
  {
    id: 2,
    title: "Creator & Design Collective",
    recipients: [
      { label: "Art Direction", address: "g1us84...5anjlj", percent: 65 },
      { label: "Frontend Dev", address: "g1edq4...euc8p", percent: 35 },
    ],
    totalDistributedGnot: 1800,
    txCount: 4,
  },
];

const INITIAL_LOGS: ActivityLog[] = [
  {
    id: "log-1",
    action: "ReleaseMilestone",
    detail: "Escrow #1 · Architecture & Threat Model",
    amountGnot: 400,
    txHash: "0x8a4f91c2e7b03d14",
    simulated: true,
    time: "18m ago",
  },
  {
    id: "log-2",
    action: "DistributeSplit",
    detail: "Split #1 · Core Protocol Treasury Split (3 recipients)",
    amountGnot: 1000,
    txHash: "0x3c19d0e4f2a88b01",
    simulated: true,
    time: "1h ago",
  },
  {
    id: "log-3",
    action: "CreateEscrow",
    detail: "Escrow #3 · Onyx Testnet Indexer & RPC Bridge",
    amountGnot: 2400,
    txHash: "0x9f22b7a1d0c54e99",
    simulated: true,
    time: "3d ago",
  },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<"escrows" | "splits" | "activity" | "realm">("escrows");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [escrows, setEscrows] = useState<EscrowItem[]>(INITIAL_ESCROWS);
  const [splits, setSplits] = useState<SplitItem[]>(INITIAL_SPLITS);
  const [logs, setLogs] = useState<ActivityLog[]>(INITIAL_LOGS);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed" | "cancelled">("all");

  // Receipt Modal
  const [receiptEscrow, setReceiptEscrow] = useState<EscrowItem | null>(null);

  // Dynamic New Escrow Form
  const [showEscrowForm, setShowEscrowForm] = useState(false);
  const [escrowTitle, setEscrowTitle] = useState("");
  const [escrowCategory, setEscrowCategory] = useState("Engineering");
  const [escrowRecipient, setEscrowRecipient] = useState("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj");
  const [draftMilestones, setDraftMilestones] = useState([
    { label: "Milestone 1 — Prototype & Spec", amount: "300" },
    { label: "Milestone 2 — Final Delivery", amount: "700" },
  ]);

  // Dynamic New Split Form
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [splitTitle, setSplitTitle] = useState("");
  const [draftRecipients, setDraftRecipients] = useState([
    { label: "Founder / Dev", address: "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", percent: "50" },
    { label: "Smart Contracts", address: "g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj", percent: "30" },
    { label: "Treasury", address: "g1edq40928u2a5satrlxzagqqa5m6vmuze0euc8p", percent: "20" },
  ]);

  // Distribute Split input
  const [distributeAmt, setDistributeAmt] = useState<Record<number, string>>({});

  const notify = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4500);
  };

  const pushLog = (action: string, detail: string, txHash: string, simulated: boolean, amountGnot?: number) => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action,
        detail,
        amountGnot,
        txHash,
        simulated,
        time: "Just now",
      },
      ...prev,
    ]);
  };

  const handleConnect = async () => {
    try {
      if (!isAdenaInstalled()) {
        setDemoMode(true);
        setWalletAddress("g1jg8m...vsqf5");
        notify("ok", "Adena not detected — Interactive Preview Mode active.");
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

  const addDraftMilestone = () => {
    setDraftMilestones([
      ...draftMilestones,
      { label: `Milestone ${draftMilestones.length + 1}`, amount: "250" },
    ]);
  };

  const removeDraftMilestone = (idx: number) => {
    if (draftMilestones.length <= 1) return;
    setDraftMilestones(draftMilestones.filter((_, i) => i !== idx));
  };

  const addDraftRecipient = () => {
    setDraftRecipients([
      ...draftRecipients,
      { label: `Member ${draftRecipients.length + 1}`, address: "g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj", percent: "0" },
    ]);
  };

  const removeDraftRecipient = (idx: number) => {
    if (draftRecipients.length <= 2) return;
    setDraftRecipients(draftRecipients.filter((_, i) => i !== idx));
  };

  const equalizeSplit = () => {
    const n = draftRecipients.length;
    const base = Math.floor(100 / n);
    const rem = 100 - base * n;
    setDraftRecipients(
      draftRecipients.map((r, i) => ({
        ...r,
        percent: String(i === 0 ? base + rem : base),
      }))
    );
  };

  const handleCreateEscrow = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = draftMilestones.map((m) => ({
      label: m.label.trim(),
      amountGnot: Number(m.amount),
      released: false,
    }));
    if (!escrowTitle.trim() || parsed.some((m) => !m.label || m.amountGnot <= 0)) {
      notify("err", "Enter a title and valid positive GNOT amounts for every milestone.");
      return;
    }
    setBusy(true);
    try {
      const totalGnot = parsed.reduce((acc, m) => acc + m.amountGnot, 0);
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CreateEscrow",
        args: [
          escrowRecipient.trim(),
          escrowTitle.trim(),
          parsed.map((m) => m.label).join(","),
          parsed.map((m) => String(Math.round(m.amountGnot * 1_000_000))).join(","),
        ],
        sendUgnot: Math.round(totalGnot * 1_000_000),
      });

      const nextId = escrows.length + 1;
      setEscrows([
        {
          id: nextId,
          title: escrowTitle.trim(),
          category: escrowCategory,
          client: walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-5)}` : "g1jg8m...vsqf5",
          recipient: `${escrowRecipient.slice(0, 6)}...${escrowRecipient.slice(-5)}`,
          totalGnot,
          releasedGnot: 0,
          cancelled: false,
          createdAt: "Just now",
          milestones: parsed,
        },
        ...escrows,
      ]);
      pushLog("CreateEscrow", `Escrow #${nextId} · ${escrowTitle.trim()}`, res.txHash, res.simulated, totalGnot);
      setEscrowTitle("");
      setShowEscrowForm(false);
      notify("ok", `Escrow #${nextId} funded with ${totalGnot.toLocaleString()} GNOT`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create escrow");
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseMilestone = async (escrowId: number, idx: number) => {
    const target = escrows.find((e) => e.id === escrowId);
    if (!target) return;
    const ms = target.milestones[idx];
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
      pushLog("ReleaseMilestone", `Escrow #${escrowId} · ${ms.label}`, res.txHash, res.simulated, ms.amountGnot);
      notify("ok", `Released ${ms.amountGnot} GNOT for "${ms.label}"`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Release failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEscrow = async (escrowId: number) => {
    const target = escrows.find((e) => e.id === escrowId);
    if (!target) return;
    const refundAmt = target.totalGnot - target.releasedGnot;
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CancelAndRefund",
        args: [String(escrowId)],
      });
      setEscrows((prev) => prev.map((es) => (es.id === escrowId ? { ...es, cancelled: true } : es)));
      pushLog("CancelAndRefund", `Escrow #${escrowId} · Refunded remaining balance`, res.txHash, res.simulated, refundAmt);
      notify("ok", `Escrow #${escrowId} cancelled · ${refundAmt.toLocaleString()} GNOT refunded`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = draftRecipients.map((r) => ({
      label: r.label.trim() || "Recipient",
      address: r.address.trim(),
      percent: Number(r.percent),
    }));
    const sum = parsed.reduce((acc, r) => acc + r.percent, 0);
    if (!splitTitle.trim() || sum !== 100 || parsed.some((r) => r.percent <= 0 || !r.address)) {
      notify("err", "All percentages must be positive and sum to exactly 100%.");
      return;
    }
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        func: "CreateSplit",
        args: [
          splitTitle.trim(),
          parsed.map((r) => r.address).join(","),
          parsed.map((r) => String(r.percent * 100)).join(","),
        ],
      });
      const nextId = splits.length + 1;
      setSplits([
        {
          id: nextId,
          title: splitTitle.trim(),
          recipients: parsed.map((r) => ({
            label: r.label,
            address: `${r.address.slice(0, 6)}...${r.address.slice(-5)}`,
            percent: r.percent,
          })),
          totalDistributedGnot: 0,
          txCount: 0,
        },
        ...splits,
      ]);
      pushLog("CreateSplit", `Split #${nextId} · ${splitTitle.trim()} (${parsed.length} recipients)`, res.txHash, res.simulated);
      setSplitTitle("");
      setShowSplitForm(false);
      notify("ok", `Revenue Split #${nextId} deployed on-chain`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create split");
    } finally {
      setBusy(false);
    }
  };

  const handleDistribute = async (splitId: number) => {
    const target = splits.find((s) => s.id === splitId);
    if (!target) return;
    const amt = Number(distributeAmt[splitId] || "250");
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
      pushLog(
        "DistributeSplit",
        `Split #${splitId} · ${target.title} (${target.recipients.length} recipients)`,
        res.txHash,
        res.simulated,
        amt
      );
      setDistributeAmt({ ...distributeAmt, [splitId]: "" });
      notify("ok", `Atomically distributed ${amt.toLocaleString()} GNOT across ${target.recipients.length} wallets`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Distribution failed");
    } finally {
      setBusy(false);
    }
  };

  const filteredEscrows = useMemo(() => {
    return escrows.filter((es) => {
      const completed = !es.cancelled && es.releasedGnot === es.totalGnot;
      const status = es.cancelled ? "cancelled" : completed ? "completed" : "active";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (
        searchQuery.trim() &&
        !es.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !es.recipient.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [escrows, searchQuery, statusFilter]);

  const totalLockedGnot = escrows
    .filter((e) => !e.cancelled)
    .reduce((a, e) => a + (e.totalGnot - e.releasedGnot), 0);
  const totalVolumeGnot =
    escrows.reduce((a, e) => a + e.totalGnot, 0) +
    splits.reduce((a, s) => a + s.totalDistributedGnot, 0);
  const totalReleasedGnot =
    escrows.reduce((a, e) => a + e.releasedGnot, 0) +
    splits.reduce((a, s) => a + s.totalDistributedGnot, 0);

  const liveRenderMarkdown = useMemo(() => {
    const lines = [
      `# VaultFlow — On-Chain Milestone Escrow & Revenue Splitter`,
      ``,
      `**Escrows:** ${escrows.length} | **Revenue Splits:** ${splits.length} | **Total Volume:** ${(totalVolumeGnot * 1_000_000).toLocaleString()} ugnot`,
      ``,
      `## Active Escrows`,
      `| ID | Title | Released / Total (GNOT) | Status |`,
      `|---|---|---|---|`,
      ...escrows.map((e) => {
        const st = e.cancelled ? "Cancelled" : e.releasedGnot === e.totalGnot ? "Completed" : "Active";
        return `| #${e.id} | ${e.title} | ${e.releasedGnot} / ${e.totalGnot} | ${st} |`;
      }),
    ];
    return lines.join("\n");
  }, [escrows, splits, totalVolumeGnot]);

  const copyDeployCmd = () => {
    navigator.clipboard.writeText(
      `gnokey maketx addpkg --pkgpath "${REALM_PATH}" --pkgdir "./realm" --gas-fee 1000000ugnot --gas-wanted 5000000 --broadcast --chainid onyx --remote https://rpc.onyx.gno.land:443 <your-key>`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const draftSplitSum = draftRecipients.reduce((a, r) => a + Number(r.percent || 0), 0);
  const draftEscrowTotal = draftMilestones.reduce((a, m) => a + Number(m.amount || 0), 0);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#05070c]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-bold text-lg tracking-tight text-white">VaultFlow</span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {NETWORK_NAME}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden lg:inline-flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-lg">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              {REALM_PATH}
            </span>
            <button
              onClick={handleConnect}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/25"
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

      {/* Receipt Modal */}
      {receiptEscrow && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl max-w-lg w-full p-6 space-y-5 border border-indigo-500/30">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono text-indigo-400 uppercase tracking-wider">
                  On-Chain Audit Receipt
                </span>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  Escrow #{receiptEscrow.id} — {receiptEscrow.title}
                </h3>
              </div>
              <button
                onClick={() => setReceiptEscrow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Realm Path</span>
                <span className="text-indigo-300">{REALM_PATH}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Client</span>
                <span className="text-slate-200">{receiptEscrow.client}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Recipient</span>
                <span className="text-slate-200">{receiptEscrow.recipient}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Settled / Total</span>
                <span className="text-emerald-400">
                  {receiptEscrow.releasedGnot} / {receiptEscrow.totalGnot} GNOT
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Milestone Breakdown
              </p>
              {receiptEscrow.milestones.map((m, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-sm py-2 px-3 rounded-lg bg-slate-900/70 border border-slate-800"
                >
                  <span className="text-slate-200">{m.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">{m.amountGnot} GNOT</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full ${
                        m.released
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {m.released ? "Paid" : "Locked"}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(
                    `VaultFlow Receipt | Escrow #${receiptEscrow.id}: ${receiptEscrow.title} | ${receiptEscrow.releasedGnot}/${receiptEscrow.totalGnot} GNOT | ${REALM_PATH}`
                  );
                  notify("ok", "Receipt summary copied to clipboard");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Copy className="w-4 h-4" />
                Copy Proof
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-8">
        {/* Hero */}
        <section className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Gno.land Treasury & Payment Infrastructure
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight gradient-text">
                Programmable Escrows & Atomic Revenue Splits
              </h1>
              <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                Non-custodial GNOT milestone vaults and single-transaction multi-wallet revenue distribution. Built in pure, auditable Gno with zero protocol fees.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setActiveTab("escrows");
                  setShowEscrowForm(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/25"
              >
                <Plus className="w-4 h-4" />
                Launch Escrow
              </button>
              <button
                onClick={() => {
                  setActiveTab("splits");
                  setShowSplitForm(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-700 transition"
              >
                <Split className="w-4 h-4 text-emerald-400" />
                Create Split
              </button>
            </div>
          </div>
          {demoMode && (
            <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <strong className="text-amber-300 font-medium">Interactive Sandbox Active:</strong>{" "}
                Test every creation, milestone release, refund, and atomic split live — or connect Adena Wallet for Onyx Testnet execution.
              </span>
              <span className="font-mono text-slate-500">0% Protocol Fee · MIT Open Source</span>
            </div>
          )}
        </section>

        {/* KPI Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Volume</p>
              <TrendingUp className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white">
              {totalVolumeGnot.toLocaleString()} <span className="text-sm font-normal text-indigo-400">GNOT</span>
            </p>
            <p className="text-xs text-emerald-400">+100% on-chain verifiable</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Active TVL Locked</p>
              <Lock className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white">
              {totalLockedGnot.toLocaleString()} <span className="text-sm font-normal text-emerald-400">GNOT</span>
            </p>
            <p className="text-xs text-slate-400">Across {escrows.filter((e) => !e.cancelled).length} active vaults</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Settled Payouts</p>
              <CheckCircle2 className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white">
              {totalReleasedGnot.toLocaleString()} <span className="text-sm font-normal text-sky-400">GNOT</span>
            </p>
            <p className="text-xs text-slate-400">{logs.length} recorded realm calls</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Active Splits</p>
              <Split className="w-4 h-4 text-violet-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white">{splits.length}</p>
            <p className="text-xs text-slate-400">Zero-dust atomic distribution</p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "escrows", label: "Milestone Escrows", icon: ShieldCheck, count: escrows.length },
              { id: "splits", label: "Revenue Splits", icon: Split, count: splits.length },
              { id: "activity", label: "Live Ledger", icon: Activity, count: logs.length },
              { id: "realm", label: "On-Chain Realm", icon: Terminal },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                  {t.count !== undefined && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-800/90 text-slate-300">
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: ESCROWS */}
        {activeTab === "escrows" && (
          <div className="space-y-6">
            {/* Filter & Search bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search escrows by title or address..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-500 hidden sm:block" />
                {(["all", "active", "completed", "cancelled"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition ${
                      statusFilter === st
                        ? "bg-slate-800 text-white border border-slate-700"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Create Escrow Form */}
            {showEscrowForm && (
              <form onSubmit={handleCreateEscrow} className="glass-card rounded-2xl p-6 space-y-5 border border-indigo-500/30">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-white">New Milestone Escrow Vault</h2>
                  <button
                    type="button"
                    onClick={() => setShowEscrowForm(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Project Title</label>
                    <input
                      value={escrowTitle}
                      onChange={(e) => setEscrowTitle(e.target.value)}
                      placeholder="e.g. GnoSwap Liquidity Dashboard"
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Category</label>
                    <select
                      value={escrowCategory}
                      onChange={(e) => setEscrowCategory(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option>Engineering</option>
                      <option>Security</option>
                      <option>Design</option>
                      <option>Infrastructure</option>
                      <option>Marketing</option>
                    </select>
                  </div>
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

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                      Milestones ({draftMilestones.length})
                    </label>
                    <button
                      type="button"
                      onClick={addDraftMilestone}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Milestone
                    </button>
                  </div>

                  {draftMilestones.map((m, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        value={m.label}
                        onChange={(e) => {
                          const next = [...draftMilestones];
                          next[idx].label = e.target.value;
                          setDraftMilestones(next);
                        }}
                        placeholder={`Milestone ${idx + 1}`}
                        className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2 text-sm text-white"
                      />
                      <input
                        type="number"
                        value={m.amount}
                        onChange={(e) => {
                          const next = [...draftMilestones];
                          next[idx].amount = e.target.value;
                          setDraftMilestones(next);
                        }}
                        placeholder="GNOT"
                        className="w-28 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                      />
                      {draftMilestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDraftMilestone(idx)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <span className="text-sm text-slate-300">
                    Total Vault Lockup:{" "}
                    <strong className="text-indigo-400">{draftEscrowTotal.toLocaleString()} GNOT</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
                  >
                    {busy ? "Signing..." : "Fund & Deploy Escrow"}
                  </button>
                </div>
              </form>
            )}

            {/* Escrow Cards */}
            <div className="grid gap-5">
              {filteredEscrows.map((es) => {
                const pct = es.totalGnot > 0 ? Math.round((es.releasedGnot / es.totalGnot) * 100) : 0;
                const completed = !es.cancelled && es.releasedGnot === es.totalGnot;
                return (
                  <div key={es.id} className="glass-card glass-card-hover rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">#{es.id}</span>
                          <h3 className="text-lg font-semibold text-white">{es.title}</h3>
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                            {es.category}
                          </span>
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
                        <p className="text-xs font-mono text-slate-400">
                          Client: {es.client} → Recipient: {es.recipient} ·{" "}
                          <span className="text-slate-500">{es.createdAt}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-white">
                            {es.releasedGnot.toLocaleString()} / {es.totalGnot.toLocaleString()}{" "}
                            <span className="text-xs font-normal text-indigo-400">GNOT</span>
                          </p>
                          <p className="text-xs text-slate-400">{pct}% settled</p>
                        </div>
                        <button
                          onClick={() => setReceiptEscrow(es)}
                          title="View Audit Receipt"
                          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 via-violet-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Milestones */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {es.milestones.map((m, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition ${
                            m.released
                              ? "bg-emerald-950/20 border-emerald-500/20"
                              : "bg-slate-900/70 border-slate-800"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-200 truncate">{m.label}</p>
                            <p className="text-xs font-mono text-slate-400">{m.amountGnot} GNOT</p>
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
                      <div className="flex justify-end pt-1">
                        <button
                          onClick={() => handleCancelEscrow(es.id)}
                          disabled={busy}
                          className="text-xs text-rose-400 hover:text-rose-300 transition"
                        >
                          Cancel & Refund Remaining {(es.totalGnot - es.releasedGnot).toLocaleString()} GNOT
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
              <form onSubmit={handleCreateSplit} className="glass-card rounded-2xl p-6 space-y-5 border border-indigo-500/30">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-white">Create Atomic Revenue Split</h2>
                  <button
                    type="button"
                    onClick={() => setShowSplitForm(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Split Name</label>
                  <input
                    value={splitTitle}
                    onChange={(e) => setSplitTitle(e.target.value)}
                    placeholder="e.g. Hackathon Prize Split"
                    className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                      Recipients ({draftRecipients.length})
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={equalizeSplit}
                        className="text-xs text-emerald-400 hover:text-emerald-300"
                      >
                        Equalize %
                      </button>
                      <button
                        type="button"
                        onClick={addDraftRecipient}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Recipient
                      </button>
                    </div>
                  </div>

                  {draftRecipients.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={r.label}
                        onChange={(e) => {
                          const next = [...draftRecipients];
                          next[idx].label = e.target.value;
                          setDraftRecipients(next);
                        }}
                        placeholder="Role"
                        className="col-span-3 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs text-white"
                      />
                      <input
                        value={r.address}
                        onChange={(e) => {
                          const next = [...draftRecipients];
                          next[idx].address = e.target.value;
                          setDraftRecipients(next);
                        }}
                        placeholder="g1..."
                        className="col-span-6 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                      />
                      <input
                        type="number"
                        value={r.percent}
                        onChange={(e) => {
                          const next = [...draftRecipients];
                          next[idx].percent = e.target.value;
                          setDraftRecipients(next);
                        }}
                        className="col-span-2 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs text-white"
                      />
                      <div className="col-span-1 flex justify-end">
                        {draftRecipients.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeDraftRecipient(idx)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <span className="text-sm text-slate-300">
                    Total Allocation:{" "}
                    <strong className={draftSplitSum === 100 ? "text-emerald-400" : "text-rose-400"}>
                      {draftSplitSum}% ({draftSplitSum * 100} bps)
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy || draftSplitSum !== 100}
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition"
                  >
                    Deploy Split Contract
                  </button>
                </div>
              </form>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              {splits.map((s) => (
                <div key={s.id} className="glass-card glass-card-hover rounded-2xl p-6 space-y-5 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-mono text-slate-500">Split #{s.id}</span>
                        <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-emerald-400">
                          {s.totalDistributedGnot.toLocaleString()} GNOT
                        </p>
                        <p className="text-xs text-slate-400">{s.txCount} atomic payouts</p>
                      </div>
                    </div>

                    {/* Visual Stacked Distribution Bar */}
                    <div className="h-3 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-900">
                      {s.recipients.map((r, i) => (
                        <div
                          key={i}
                          title={`${r.label}: ${r.percent}%`}
                          className={`${SPLIT_COLORS[i % SPLIT_COLORS.length]} h-full transition-all`}
                          style={{ width: `${r.percent}%` }}
                        />
                      ))}
                    </div>

                    <div className="space-y-2">
                      {s.recipients.map((r, i) => (
                        <div key={i} className="flex items-center justify-between text-xs py-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                SPLIT_COLORS[i % SPLIT_COLORS.length]
                              }`}
                            />
                            <span className="text-slate-200 font-medium">{r.label}</span>
                            <span className="font-mono text-slate-500">{r.address}</span>
                          </div>
                          <span className="font-semibold text-indigo-300">{r.percent}%</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-800/80">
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

        {/* TAB 3: LIVE LEDGER */}
        {activeTab === "activity" && (
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Live On-Chain Ledger</h2>
              <span className="text-xs text-slate-400">{logs.length} transactions</span>
            </div>
            <div className="divide-y divide-slate-800/80">
              {logs.map((log) => (
                <div key={log.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                        {log.action}
                      </span>
                      <span className="text-sm text-slate-200 font-medium">{log.detail}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <Clock className="w-3 h-3" />
                      <span>{log.time}</span>
                      <span>·</span>
                      <span>tx: {log.txHash}</span>
                      {log.simulated && <span className="text-amber-400/80">(Preview)</span>}
                    </div>
                  </div>
                  {log.amountGnot !== undefined && (
                    <span className="text-sm font-bold text-emerald-400 font-mono">
                      {log.amountGnot.toLocaleString()} GNOT
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: ON-CHAIN REALM */}
        {activeTab === "realm" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white">Gno.land Realm Deployment</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pure Gno v1.6 (`chain/banker`, `chain/runtime`, `avl/v0`)
                  </p>
                </div>
                <a
                  href="https://github.com/GPOLNFT/vaultflow/tree/main/realm"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                >
                  Source
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">Onyx Testnet Deploy Command</span>
                  <button
                    onClick={copyDeployCmd}
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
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

            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white">Live `Render()` Output Preview</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Synced with current state — matches on-chain gnoweb Markdown
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-500" />
              </div>
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {liveRenderMarkdown}
              </pre>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/60 py-6 text-center text-xs text-slate-500">
        VaultFlow · Built for the Gno.land Gnome Tavern Hackathon · Open-source MIT License
      </footer>
    </div>
  );
}
