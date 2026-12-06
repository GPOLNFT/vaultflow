"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  Split,
  Wallet,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Terminal,
  Sparkles,
  Send,
  Search,
  Activity,
  FileText,
  Lock,
  TrendingUp,
  Clock,
  SlidersHorizontal,
  ExternalLink,
  X,
  Scale,
  Timer,
  Share2,
  RefreshCw,
  Printer,
  BarChart3,
  Coins,
  AlertTriangle,
  Rocket,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import {
  connectAdena,
  deployRealmViaAdena,
  executeRealmCall,
  isAdenaInstalled,
  NETWORK_NAME,
  queryOnyxRealmRender,
  REALM_PATH,
} from "@/lib/adena";

type TokenSymbol = "GNOT" | "GRC20-USDC" | "GRC20-WETH";

interface MilestoneItem {
  label: string;
  amount: number;
  released: boolean;
}

interface EscrowItem {
  id: number;
  title: string;
  category: string;
  token: TokenSymbol;
  client: string;
  recipient: string;
  arbiter: string;
  deadlineDays: number;
  disputed: boolean;
  total: number;
  released: number;
  cancelled: boolean;
  createdAt: string;
  milestones: MilestoneItem[];
}

interface SplitItem {
  id: number;
  title: string;
  token: TokenSymbol;
  recipients: { label: string; address: string; percent: number }[];
  totalDistributed: number;
  txCount: number;
}

interface ActivityLog {
  id: string;
  action: string;
  detail: string;
  amount?: number;
  token?: TokenSymbol;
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
    token: "GNOT",
    client: "g1jg8m...vsqf5",
    recipient: "g1us84...5anjlj",
    arbiter: "g1arb9...9k2x1",
    deadlineDays: 14,
    disputed: false,
    total: 1200,
    released: 400,
    cancelled: false,
    createdAt: "2h ago",
    milestones: [
      { label: "Architecture & Threat Model", amount: 400, released: true },
      { label: "Line-by-Line Gno Review", amount: 500, released: false },
      { label: "Final Audit Report & Fixes", amount: 300, released: false },
    ],
  },
  {
    id: 2,
    title: "Frontend Design System & Adena Integration",
    category: "Engineering",
    token: "GRC20-USDC",
    client: "g1jg8m...vsqf5",
    recipient: "g1edq4...euc8p",
    arbiter: "g1arb9...9k2x1",
    deadlineDays: 7,
    disputed: false,
    total: 3500,
    released: 3500,
    cancelled: false,
    createdAt: "1d ago",
    milestones: [
      { label: "Figma UI Kit & Tokens", amount: 1500, released: true },
      { label: "Production Next.js Delivery", amount: 2000, released: true },
    ],
  },
  {
    id: 3,
    title: "Onyx Testnet Indexer & RPC Bridge",
    category: "Infrastructure",
    token: "GNOT",
    client: "g1jg8m...vsqf5",
    recipient: "g1q9x2...7mk4p",
    arbiter: "g1arb9...9k2x1",
    deadlineDays: 21,
    disputed: false,
    total: 2400,
    released: 800,
    cancelled: false,
    createdAt: "3d ago",
    milestones: [
      { label: "Event Listener Pipeline", amount: 800, released: true },
      { label: "GraphQL API & Caching", amount: 900, released: false },
      { label: "Mainnet Load Testing", amount: 700, released: false },
    ],
  },
];

const INITIAL_SPLITS: SplitItem[] = [
  {
    id: 1,
    title: "Core Protocol Treasury Split",
    token: "GNOT",
    recipients: [
      { label: "Lead Engineer", address: "g1jg8m...vsqf5", percent: 50 },
      { label: "Smart Contracts", address: "g1us84...5anjlj", percent: 30 },
      { label: "Design & Growth", address: "g1edq4...euc8p", percent: 20 },
    ],
    totalDistributed: 4250,
    txCount: 7,
  },
  {
    id: 2,
    title: "Creator & Design Collective",
    token: "GRC20-USDC",
    recipients: [
      { label: "Art Direction", address: "g1us84...5anjlj", percent: 65 },
      { label: "Frontend Dev", address: "g1edq4...euc8p", percent: 35 },
    ],
    totalDistributed: 1800,
    txCount: 4,
  },
];

const INITIAL_LOGS: ActivityLog[] = [
  {
    id: "log-1",
    action: "ReleaseMilestone",
    detail: "Escrow #1 · Architecture & Threat Model",
    amount: 400,
    token: "GNOT",
    txHash: "0x8a4f91c2e7b03d14",
    simulated: true,
    time: "18m ago",
  },
  {
    id: "log-2",
    action: "DistributeSplit",
    detail: "Split #1 · Core Protocol Treasury Split (3 recipients)",
    amount: 1000,
    token: "GNOT",
    txHash: "0x3c19d0e4f2a88b01",
    simulated: true,
    time: "1h ago",
  },
  {
    id: "log-3",
    action: "CreateEscrow",
    detail: "Escrow #3 · Onyx Testnet Indexer & RPC Bridge",
    amount: 2400,
    token: "GNOT",
    txHash: "0x9f22b7a1d0c54e99",
    simulated: true,
    time: "3d ago",
  },
];

const ANALYTICS_SERIES = [
  { label: "Mon", volume: 1200 },
  { label: "Tue", volume: 2150 },
  { label: "Wed", volume: 1840 },
  { label: "Thu", volume: 3200 },
  { label: "Fri", volume: 2890 },
  { label: "Sat", volume: 4100 },
  { label: "Sun", volume: 5350 },
];

function VaultFlowLogo() {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 42 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-[0_0_14px_rgba(99,102,241,0.45)]"
    >
      <defs>
        <linearGradient id="vfBg" x1="0" y1="0" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="55%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="40" height="40" rx="12" fill="url(#vfBg)" />
      <rect x="1.5" y="1.5" width="39" height="39" rx="11.5" stroke="white" strokeOpacity="0.24" />
      <path
        d="M12.5 13.5L21 29.5L29.5 13.5"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 13.5L21 21.5L25.5 13.5"
        stroke="#A7F3D0"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<
    "escrows" | "splits" | "analytics" | "activity" | "realm" | "howto"
  >("escrows");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [escrows, setEscrows] = useState<EscrowItem[]>(INITIAL_ESCROWS);
  const [splits, setSplits] = useState<SplitItem[]>(INITIAL_SPLITS);
  const [logs, setLogs] = useState<ActivityLog[]>(INITIAL_LOGS);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // 1-Click Adena Deploy state (auto-populated with connected wallet address)
  const [deployPath, setDeployPath] = useState<string>(REALM_PATH);
  const [deploying, setDeploying] = useState<boolean>(false);
  const [deployTx, setDeployTx] = useState<string>("");

  const [payLinkSplitId, setPayLinkSplitId] = useState<number | null>(null);
  const [rpcSyncing, setRpcSyncing] = useState(false);
  const [rpcInfo, setRpcInfo] = useState<{ connected: boolean; height?: string; renderText?: string; error?: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disputed" | "completed" | "cancelled">("all");

  const [receiptEscrow, setReceiptEscrow] = useState<EscrowItem | null>(null);
  const [resolveEscrow, setResolveEscrow] = useState<EscrowItem | null>(null);
  const [arbiterPct, setArbiterPct] = useState<number>(50);

  const [showEscrowForm, setShowEscrowForm] = useState(false);
  const [escrowTitle, setEscrowTitle] = useState("");
  const [escrowCategory, setEscrowCategory] = useState("Engineering");
  const [escrowToken, setEscrowToken] = useState<TokenSymbol>("GNOT");
  const [escrowRecipient, setEscrowRecipient] = useState("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj");
  const [escrowArbiter, setEscrowArbiter] = useState("g1edq40928u2a5satrlxzagqqa5m6vmuze0euc8p");
  const [escrowDeadline, setEscrowDeadline] = useState("14");
  const [draftMilestones, setDraftMilestones] = useState([
    { label: "Milestone 1 — Prototype & Spec", amount: "300" },
    { label: "Milestone 2 — Final Delivery", amount: "700" },
  ]);

  const [showSplitForm, setShowSplitForm] = useState(false);
  const [splitTitle, setSplitTitle] = useState("");
  const [splitToken, setSplitToken] = useState<TokenSymbol>("GNOT");
  const [draftRecipients, setDraftRecipients] = useState([
    { label: "Founder / Dev", address: "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", percent: "50" },
    { label: "Smart Contracts", address: "g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj", percent: "30" },
    { label: "Treasury", address: "g1edq40928u2a5satrlxzagqqa5m6vmuze0euc8p", percent: "20" },
  ]);

  const [distributeAmt, setDistributeAmt] = useState<Record<number, string>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sp = params.get("split");
    if (sp && !Number.isNaN(Number(sp))) {
      setPayLinkSplitId(Number(sp));
      setActiveTab("splits");
    }
  }, []);

  const goHome = () => {
    setActiveTab("escrows");
    setShowEscrowForm(false);
    setShowSplitForm(false);
    setReceiptEscrow(null);
    setResolveEscrow(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const notify = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const pushLog = (
    action: string,
    detail: string,
    txHash: string,
    simulated: boolean,
    amount?: number,
    token?: TokenSymbol
  ) => {
    setLogs((prev) => [
      { id: `log-${Date.now()}`, action, detail, amount, token, txHash, simulated, time: "Just now" },
      ...prev,
    ]);
  };

  const handleSyncRpc = async () => {
    setRpcSyncing(true);
    const res = await queryOnyxRealmRender(deployPath || REALM_PATH);
    setRpcInfo(res);
    setRpcSyncing(false);
    if (res.connected) {
      notify("ok", `Synced with Onyx Testnet RPC (Block #${res.height})`);
    } else {
      notify("err", `Onyx RPC unreachable: ${res.error || "network error"}`);
    }
  };

  const handleConnect = async () => {
    try {
      if (!isAdenaInstalled()) {
        setWalletAddress("g1jg8m...vsqf5");
        notify("ok", "Adena not detected — Interactive Preview Mode active.");
        return;
      }
      const acc = await connectAdena();
      setWalletAddress(acc.address);
      const userRealm = `gno.land/r/${acc.address}/vaultflow`;
      setDeployPath(userRealm);
      notify("ok", `Connected to Adena (${acc.address.slice(0, 10)}...) · Realm path auto-set!`);
    } catch (e: unknown) {
      notify("err", e instanceof Error ? e.message : "Wallet connection failed");
    }
  };

  const handleDeployRealm = async () => {
    setDeploying(true);
    try {
      let creator = walletAddress;
      let targetPath = deployPath.trim();
      if (!isAdenaInstalled()) {
        throw new Error("Please install Adena Wallet Chrome extension and switch to Onyx Testnet.");
      }
      if (!creator || creator.includes("...")) {
        const acc = await connectAdena();
        creator = acc.address;
        setWalletAddress(acc.address);
      }
      if (!targetPath || targetPath === REALM_PATH) {
        targetPath = `gno.land/r/${creator}/vaultflow`;
        setDeployPath(targetPath);
      }
      const res = await deployRealmViaAdena({
        creator,
        pkgPath: targetPath,
      });
      setDeployTx(res.txHash);
      pushLog("AddPackage", `Deployed ${targetPath} to Onyx Testnet`, res.txHash, false);
      notify("ok", `Realm deployed to Onyx Testnet! Tx: ${res.txHash}`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Realm deployment failed");
    } finally {
      setDeploying(false);
    }
  };

  const handleCreateEscrow = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = draftMilestones.map((m) => ({
      label: m.label.trim(),
      amount: Number(m.amount),
      released: false,
    }));
    if (!escrowTitle.trim() || parsed.some((m) => !m.label || m.amount <= 0)) {
      notify("err", "Enter a title and valid positive amounts for every milestone.");
      return;
    }
    setBusy(true);
    try {
      const total = parsed.reduce((acc, m) => acc + m.amount, 0);
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        pkgPath: deployPath,
        func: "CreateEscrow",
        args: [
          escrowRecipient.trim(),
          escrowArbiter.trim(),
          escrowTitle.trim(),
          escrowToken === "GNOT" ? "ugnot" : escrowToken,
          escrowDeadline || "14",
          parsed.map((m) => m.label).join(","),
          parsed.map((m) => String(Math.round(m.amount * 1_000_000))).join(","),
        ],
        sendUgnot: escrowToken === "GNOT" ? Math.round(total * 1_000_000) : 0,
      });

      const nextId = escrows.length + 1;
      setEscrows([
        {
          id: nextId,
          title: escrowTitle.trim(),
          category: escrowCategory,
          token: escrowToken,
          client: walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-5)}` : "g1jg8m...vsqf5",
          recipient: `${escrowRecipient.slice(0, 6)}...${escrowRecipient.slice(-5)}`,
          arbiter: escrowArbiter ? `${escrowArbiter.slice(0, 6)}...${escrowArbiter.slice(-5)}` : "None",
          deadlineDays: Number(escrowDeadline || "14"),
          disputed: false,
          total,
          released: 0,
          cancelled: false,
          createdAt: "Just now",
          milestones: parsed,
        },
        ...escrows,
      ]);
      pushLog("CreateEscrow", `Escrow #${nextId} · ${escrowTitle.trim()}`, res.txHash, res.simulated, total, escrowToken);
      setEscrowTitle("");
      setShowEscrowForm(false);
      notify("ok", `Escrow #${nextId} locked with ${total.toLocaleString()} ${escrowToken}`);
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
        pkgPath: deployPath,
        func: "ReleaseMilestone",
        args: [String(escrowId), String(idx)],
      });
      setEscrows((prev) =>
        prev.map((es) => {
          if (es.id !== escrowId) return es;
          const updated = es.milestones.map((m, i) => (i === idx ? { ...m, released: true } : m));
          const released = updated.reduce((acc, m) => acc + (m.released ? m.amount : 0), 0);
          return { ...es, milestones: updated, released };
        })
      );
      pushLog("ReleaseMilestone", `Escrow #${escrowId} · ${ms.label}`, res.txHash, res.simulated, ms.amount, target.token);
      notify("ok", `Released ${ms.amount} ${target.token} for "${ms.label}"`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Release failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRaiseDispute = async (escrowId: number) => {
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        pkgPath: deployPath,
        func: "RaiseDispute",
        args: [String(escrowId)],
      });
      setEscrows((prev) => prev.map((es) => (es.id === escrowId ? { ...es, disputed: true } : es)));
      pushLog("RaiseDispute", `Escrow #${escrowId} · Frozen pending arbiter decision`, res.txHash, res.simulated);
      notify("ok", `Dispute raised on Escrow #${escrowId} — funds frozen for Arbiter`);
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDispute = async () => {
    if (!resolveEscrow) return;
    setBusy(true);
    try {
      const remaining = resolveEscrow.total - resolveEscrow.released;
      const toRecipient = Math.round((remaining * arbiterPct) / 100);
      const res = await executeRealmCall({
        caller: walletAddress || "g1edq40928u2a5satrlxzagqqa5m6vmuze0euc8p",
        pkgPath: deployPath,
        func: "ResolveDispute",
        args: [String(resolveEscrow.id), String(arbiterPct * 100)],
      });
      setEscrows((prev) =>
        prev.map((es) =>
          es.id === resolveEscrow.id
            ? { ...es, disputed: false, cancelled: true, released: es.released + toRecipient }
            : es
        )
      );
      pushLog(
        "ResolveDispute",
        `Escrow #${resolveEscrow.id} · Arbiter split ${arbiterPct}% recipient / ${100 - arbiterPct}% client`,
        res.txHash,
        res.simulated,
        remaining,
        resolveEscrow.token
      );
      setResolveEscrow(null);
      notify("ok", `Arbiter resolved Escrow #${resolveEscrow.id} (${arbiterPct}% / ${100 - arbiterPct}%)`);
    } finally {
      setBusy(false);
    }
  };

  const handleClaimDeadline = async (escrowId: number) => {
    const target = escrows.find((e) => e.id === escrowId);
    if (!target) return;
    const remaining = target.total - target.released;
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj",
        pkgPath: deployPath,
        func: "ClaimAfterDeadline",
        args: [String(escrowId)],
      });
      setEscrows((prev) =>
        prev.map((es) =>
          es.id === escrowId
            ? {
                ...es,
                released: es.total,
                milestones: es.milestones.map((m) => ({ ...m, released: true })),
              }
            : es
        )
      );
      pushLog("ClaimAfterDeadline", `Escrow #${escrowId} · Auto-released after timelock`, res.txHash, res.simulated, remaining, target.token);
      notify("ok", `Auto-released ${remaining} ${target.token} via timelock`);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEscrow = async (escrowId: number) => {
    const target = escrows.find((e) => e.id === escrowId);
    if (!target) return;
    const refundAmt = target.total - target.released;
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        pkgPath: deployPath,
        func: "CancelAndRefund",
        args: [String(escrowId)],
      });
      setEscrows((prev) => prev.map((es) => (es.id === escrowId ? { ...es, cancelled: true } : es)));
      pushLog("CancelAndRefund", `Escrow #${escrowId} · Refunded remaining balance`, res.txHash, res.simulated, refundAmt, target.token);
      notify("ok", `Escrow #${escrowId} cancelled · ${refundAmt.toLocaleString()} ${target.token} refunded`);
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
        pkgPath: deployPath,
        func: "CreateSplit",
        args: [
          splitTitle.trim(),
          splitToken === "GNOT" ? "ugnot" : splitToken,
          parsed.map((r) => r.address).join(","),
          parsed.map((r) => String(r.percent * 100)).join(","),
        ],
      });
      const nextId = splits.length + 1;
      setSplits([
        {
          id: nextId,
          title: splitTitle.trim(),
          token: splitToken,
          recipients: parsed.map((r) => ({
            label: r.label,
            address: `${r.address.slice(0, 6)}...${r.address.slice(-5)}`,
            percent: r.percent,
          })),
          totalDistributed: 0,
          txCount: 0,
        },
        ...splits,
      ]);
      pushLog("CreateSplit", `Split #${nextId} · ${splitTitle.trim()} (${parsed.length} recipients)`, res.txHash, res.simulated, undefined, splitToken);
      setSplitTitle("");
      setShowSplitForm(false);
      notify("ok", `Revenue Split #${nextId} deployed on-chain`);
    } finally {
      setBusy(false);
    }
  };

  const handleDistribute = async (splitId: number) => {
    const target = splits.find((s) => s.id === splitId);
    if (!target) return;
    const amt = Number(distributeAmt[splitId] || "250");
    if (amt <= 0) {
      notify("err", "Enter a positive amount to distribute.");
      return;
    }
    setBusy(true);
    try {
      const res = await executeRealmCall({
        caller: walletAddress || "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
        pkgPath: deployPath,
        func: "DistributeSplit",
        args: [String(splitId)],
        sendUgnot: target.token === "GNOT" ? Math.round(amt * 1_000_000) : 0,
      });
      setSplits((prev) =>
        prev.map((s) =>
          s.id === splitId ? { ...s, totalDistributed: s.totalDistributed + amt, txCount: s.txCount + 1 } : s
        )
      );
      pushLog(
        "DistributeSplit",
        `Split #${splitId} · ${target.title} (${target.recipients.length} recipients)`,
        res.txHash,
        res.simulated,
        amt,
        target.token
      );
      setDistributeAmt({ ...distributeAmt, [splitId]: "" });
      notify("ok", `Atomically distributed ${amt.toLocaleString()} ${target.token}`);
    } finally {
      setBusy(false);
    }
  };

  const copyPaymentLink = (splitId: number) => {
    const url = `${window.location.origin}/?split=${splitId}`;
    navigator.clipboard.writeText(url);
    notify("ok", `Shareable Payment Link copied: /?split=${splitId}`);
  };

  const filteredEscrows = useMemo(() => {
    return escrows.filter((es) => {
      const completed = !es.cancelled && !es.disputed && es.released === es.total;
      const status = es.disputed ? "disputed" : es.cancelled ? "cancelled" : completed ? "completed" : "active";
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

  const totalLocked = escrows.filter((e) => !e.cancelled).reduce((a, e) => a + (e.total - e.released), 0);
  const totalVolume =
    escrows.reduce((a, e) => a + e.total, 0) + splits.reduce((a, s) => a + s.totalDistributed, 0);
  const totalReleased =
    escrows.reduce((a, e) => a + e.released, 0) + splits.reduce((a, s) => a + s.totalDistributed, 0);

  const liveRenderMarkdown = useMemo(() => {
    if (rpcInfo?.renderText) return rpcInfo.renderText;
    return [
      `# VaultFlow v3 — Escrow, Arbiter & Revenue Splitter`,
      ``,
      `**Escrows:** ${escrows.length} | **Splits:** ${splits.length} | **Volume:** ${totalVolume.toLocaleString()}`,
      ``,
      `| ID | Title | Token | Released / Total | Status |`,
      `|---|---|---|---|---|`,
      ...escrows.map((e) => {
        const st = e.disputed ? "Disputed" : e.cancelled ? "Cancelled" : e.released === e.total ? "Completed" : "Active";
        return `| #${e.id} | ${e.title} | ${e.token} | ${e.released} / ${e.total} | ${st} |`;
      }),
    ].join("\n");
  }, [escrows, splits, totalVolume, rpcInfo]);

  const draftSplitSum = draftRecipients.reduce((a, r) => a + Number(r.percent || 0), 0);
  const draftEscrowTotal = draftMilestones.reduce((a, m) => a + Number(m.amount || 0), 0);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#030509]/85 backdrop-blur-xl print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={goHome}
              className="flex items-center gap-3 group focus:outline-none text-left"
              title="Back to Home"
            >
              <VaultFlowLogo />
              <div className="flex items-center gap-2.5">
                <span className="font-extrabold text-2xl sm:text-[26px] tracking-tight gradient-text group-hover:opacity-90 transition">
                  VaultFlow
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/35">
                  v3.0
                </span>
              </div>
            </button>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {rpcInfo?.connected ? `Onyx #${rpcInfo.height}` : NETWORK_NAME}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleSyncRpc}
              disabled={rpcSyncing}
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 px-3.5 py-2.5 rounded-xl transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${rpcSyncing ? "animate-spin" : ""}`} />
              {rpcSyncing ? "Syncing..." : "Sync Onyx RPC"}
            </button>
            <button
              onClick={handleConnect}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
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
        <div className="fixed bottom-5 right-5 z-50 max-w-md print:hidden">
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

      {/* Arbiter Resolution Modal */}
      {resolveEscrow && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
          <div className="glass-card rounded-2xl max-w-md w-full p-6 space-y-5 border border-amber-500/40">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono text-amber-400 uppercase tracking-wider">
                  Arbiter Dispute Settlement
                </span>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  Escrow #{resolveEscrow.id} — {resolveEscrow.title}
                </h3>
              </div>
              <button onClick={() => setResolveEscrow(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Remaining locked balance:{" "}
              <strong className="text-white">
                {(resolveEscrow.total - resolveEscrow.released).toLocaleString()} {resolveEscrow.token}
              </strong>
              . Choose the fair split between Recipient and Client:
            </p>
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={100}
                value={arbiterPct}
                onChange={(e) => setArbiterPct(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
              <div className="flex justify-between text-xs font-mono">
                <span className="text-emerald-400">Recipient: {arbiterPct}%</span>
                <span className="text-sky-400">Client Refund: {100 - arbiterPct}%</span>
              </div>
            </div>
            <button
              onClick={handleResolveDispute}
              disabled={busy}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
            >
              Execute Arbiter Ruling On-Chain
            </button>
          </div>
        </div>
      )}

      {/* Printable Invoice & Audit Receipt Modal */}
      {receiptEscrow && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl max-w-lg w-full p-6 space-y-5 border border-indigo-500/30 print:bg-white print:text-black print:border-none print:shadow-none">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono text-indigo-400 uppercase tracking-wider print:text-indigo-700">
                  VaultFlow On-Chain Invoice & Audit Proof
                </span>
                <h3 className="text-xl font-bold text-white print:text-black mt-0.5">
                  Escrow #{receiptEscrow.id} — {receiptEscrow.title}
                </h3>
              </div>
              <button
                onClick={() => setReceiptEscrow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-2 text-xs font-mono print:bg-slate-100 print:border-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Realm Path</span>
                <span className="text-indigo-300 print:text-black">{deployPath}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Token</span>
                <span className="text-slate-200 print:text-black">{receiptEscrow.token}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Client</span>
                <span className="text-slate-200 print:text-black">{receiptEscrow.client}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Recipient</span>
                <span className="text-slate-200 print:text-black">{receiptEscrow.recipient}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Arbiter</span>
                <span className="text-slate-200 print:text-black">{receiptEscrow.arbiter}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Settled / Total</span>
                <span className="text-emerald-400 print:text-emerald-700 font-bold">
                  {receiptEscrow.released} / {receiptEscrow.total} {receiptEscrow.token}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Milestones</p>
              {receiptEscrow.milestones.map((m, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-sm py-2 px-3 rounded-lg bg-slate-900/70 border border-slate-800 print:bg-slate-50 print:border-slate-300"
                >
                  <span className="text-slate-200 print:text-black">{m.label}</span>
                  <span className="font-mono text-xs text-slate-300 print:text-black">
                    {m.amount} {receiptEscrow.token} · {m.released ? "PAID" : "LOCKED"}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Printer className="w-4 h-4" />
                Export PDF Invoice
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(
                    `VaultFlow Invoice | Escrow #${receiptEscrow.id}: ${receiptEscrow.title} | ${receiptEscrow.released}/${receiptEscrow.total} ${receiptEscrow.token} | ${deployPath}`
                  );
                  notify("ok", "Invoice proof copied to clipboard");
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
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-8 print:hidden">
        {payLinkSplitId && (
          <div className="glass-card rounded-2xl p-4 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-200">
              <Share2 className="w-4 h-4 text-emerald-400" />
              <span>
                <strong>Payment Link Active:</strong> You are viewing Split #{payLinkSplitId}. Enter an amount below to distribute atomically.
              </span>
            </div>
            <button onClick={() => setPayLinkSplitId(null)} className="text-xs text-slate-400 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {/* Hero */}
        <section className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Multi-Token · Arbiter Protection · Timelock Auto-Release
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight gradient-text">
                Programmable Escrows & Atomic Revenue Splits
              </h1>
              <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
                Non-custodial GNOT & GRC20 milestone vaults with built-in arbiter dispute resolution, deadline auto-release, shareable payment links, and PDF audit invoices.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setActiveTab("escrows");
                  setShowEscrowForm(true);
                }}
                className="btn-primary inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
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
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Volume</p>
              <TrendingUp className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{totalVolume.toLocaleString()}</p>
            <p className="text-xs text-emerald-400">GNOT & GRC20 combined</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Active TVL Locked</p>
              <Lock className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{totalLocked.toLocaleString()}</p>
            <p className="text-xs text-slate-400">Protected by Arbiter + Timelock</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Settled Payouts</p>
              <CheckCircle2 className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{totalReleased.toLocaleString()}</p>
            <p className="text-xs text-slate-400">{logs.length} on-chain actions</p>
          </div>

          <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Supported Tokens</p>
              <Coins className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">3</p>
            <p className="text-xs text-slate-400">GNOT · GRC20-USDC · WETH</p>
          </div>
        </section>

        {/* Larger Navigation Tabs + How to Use */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-800/80 pb-4">
          {[
            { id: "escrows", label: "Milestone Escrows", icon: ShieldCheck, count: escrows.length },
            { id: "splits", label: "Revenue Splits", icon: Split, count: splits.length },
            { id: "analytics", label: "Treasury Analytics", icon: BarChart3 },
            { id: "activity", label: "Live Ledger", icon: Activity, count: logs.length },
            { id: "realm", label: "On-Chain Realm & Deploy", icon: Terminal },
            { id: "howto", label: "How to Use", icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-xl text-[15px] font-semibold transition ${
                  active
                    ? "bg-indigo-600/25 text-white border border-indigo-400/50 shadow-lg shadow-indigo-500/15"
                    : "text-slate-300 hover:text-white bg-slate-900/40 hover:bg-slate-800/70 border border-slate-800/80"
                }`}
              >
                <Icon className={`w-4.5 h-4.5 ${active ? "text-indigo-300" : "text-slate-400"}`} />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`text-xs font-mono px-2 py-0.5 rounded-md ${
                      active ? "bg-indigo-500/30 text-indigo-100" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ESCROWS */}
        {activeTab === "escrows" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search escrows..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-slate-500 hidden sm:block mr-1" />
                {(["all", "active", "disputed", "completed", "cancelled"] as const).map((st) => (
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

            {showEscrowForm && (
              <form onSubmit={handleCreateEscrow} className="glass-card rounded-2xl p-6 space-y-5 border border-indigo-500/30">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-white">New Protected Milestone Escrow</h2>
                  <button type="button" onClick={() => setShowEscrowForm(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Project Title</label>
                    <input
                      value={escrowTitle}
                      onChange={(e) => setEscrowTitle(e.target.value)}
                      placeholder="e.g. GnoSwap Liquidity Dashboard"
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Token (GNOT / GRC20)</label>
                    <select
                      value={escrowToken}
                      onChange={(e) => setEscrowToken(e.target.value as TokenSymbol)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                    >
                      <option value="GNOT">GNOT (Native)</option>
                      <option value="GRC20-USDC">GRC20-USDC</option>
                      <option value="GRC20-WETH">GRC20-WETH</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Auto-Release (Days)</label>
                    <input
                      type="number"
                      value={escrowDeadline}
                      onChange={(e) => setEscrowDeadline(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Recipient (g1...)</label>
                    <input
                      value={escrowRecipient}
                      onChange={(e) => setEscrowRecipient(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Arbiter Address (Dispute Judge)</label>
                    <input
                      value={escrowArbiter}
                      onChange={(e) => setEscrowArbiter(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Category</label>
                    <select
                      value={escrowCategory}
                      onChange={(e) => setEscrowCategory(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    >
                      <option>Engineering</option>
                      <option>Security</option>
                      <option>Design</option>
                      <option>Infrastructure</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400 uppercase">Milestones</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftMilestones([
                          ...draftMilestones,
                          { label: `Milestone ${draftMilestones.length + 1}`, amount: "250" },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Milestone
                    </button>
                  </div>
                  {draftMilestones.map((m, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={m.label}
                        onChange={(e) => {
                          const next = [...draftMilestones];
                          next[idx].label = e.target.value;
                          setDraftMilestones(next);
                        }}
                        className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                      />
                      <input
                        type="number"
                        value={m.amount}
                        onChange={(e) => {
                          const next = [...draftMilestones];
                          next[idx].amount = e.target.value;
                          setDraftMilestones(next);
                        }}
                        className="w-28 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                      />
                      {draftMilestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDraftMilestones(draftMilestones.filter((_, i) => i !== idx))}
                          className="p-2 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <span className="text-sm text-slate-300">
                    Total Lockup:{" "}
                    <strong className="text-indigo-400">
                      {draftEscrowTotal.toLocaleString()} {escrowToken}
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                  >
                    Fund & Deploy Escrow
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-5">
              {filteredEscrows.map((es) => {
                const pct = es.total > 0 ? Math.round((es.released / es.total) * 100) : 0;
                const completed = !es.cancelled && !es.disputed && es.released === es.total;
                return (
                  <div key={es.id} className="glass-card glass-card-hover rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">#{es.id}</span>
                          <h3 className="text-lg font-semibold text-white">{es.title}</h3>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                            {es.token}
                          </span>
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                              es.disputed
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                : es.cancelled
                                ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                                : completed
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                            }`}
                          >
                            {es.disputed ? "Disputed" : es.cancelled ? "Cancelled" : completed ? "Completed" : "Active"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400">
                          <span>Client: {es.client} → {es.recipient}</span>
                          <span className="inline-flex items-center gap-1 text-indigo-300/80">
                            <Scale className="w-3.5 h-3.5" /> Arbiter: {es.arbiter}
                          </span>
                          <span className="inline-flex items-center gap-1 text-emerald-300/80">
                            <Timer className="w-3.5 h-3.5" /> Timelock: {es.deadlineDays}d
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-lg font-bold text-white tabular-nums">
                            {es.released.toLocaleString()} / {es.total.toLocaleString()}{" "}
                            <span className="text-xs font-normal text-indigo-400">{es.token}</span>
                          </p>
                          <p className="text-xs text-slate-400">{pct}% settled</p>
                        </div>
                        <button
                          onClick={() => setReceiptEscrow(es)}
                          title="PDF Invoice & Audit Proof"
                          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 via-violet-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {es.milestones.map((m, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                            m.released
                              ? "bg-emerald-950/20 border-emerald-500/20"
                              : "bg-slate-900/70 border-slate-800"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-200 truncate">{m.label}</p>
                            <p className="text-xs font-mono text-slate-400">
                              {m.amount} {es.token}
                            </p>
                          </div>
                          {m.released ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" /> Paid
                            </span>
                          ) : !es.cancelled && !es.disputed ? (
                            <button
                              onClick={() => handleReleaseMilestone(es.id, idx)}
                              disabled={busy}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                            >
                              Release
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">{es.disputed ? "Frozen" : "Closed"}</span>
                          )}
                        </div>
                      ))}
                    </div>

                    {!es.cancelled && !completed && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          {es.disputed ? (
                            <button
                              onClick={() => setResolveEscrow(es)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 font-medium"
                            >
                              <Scale className="w-3.5 h-3.5" />
                              Arbiter: Resolve Dispute
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleRaiseDispute(es.id)}
                                disabled={busy}
                                className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" /> Raise Dispute
                              </button>
                              <button
                                onClick={() => handleClaimDeadline(es.id)}
                                disabled={busy}
                                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                              >
                                <Timer className="w-3.5 h-3.5" /> Auto-Release (Timelock)
                              </button>
                            </>
                          )}
                        </div>
                        {!es.disputed && (
                          <button
                            onClick={() => handleCancelEscrow(es.id)}
                            disabled={busy}
                            className="text-rose-400 hover:text-rose-300"
                          >
                            Cancel & Refund Remaining
                          </button>
                        )}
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
                  <button type="button" onClick={() => setShowSplitForm(false)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Split Name</label>
                    <input
                      value={splitTitle}
                      onChange={(e) => setSplitTitle(e.target.value)}
                      placeholder="e.g. Hackathon Prize Split"
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Token</label>
                    <select
                      value={splitToken}
                      onChange={(e) => setSplitToken(e.target.value as TokenSymbol)}
                      className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                    >
                      <option value="GNOT">GNOT</option>
                      <option value="GRC20-USDC">GRC20-USDC</option>
                      <option value="GRC20-WETH">GRC20-WETH</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {draftRecipients.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={r.label}
                        onChange={(e) => {
                          const next = [...draftRecipients];
                          next[idx].label = e.target.value;
                          setDraftRecipients(next);
                        }}
                        className="col-span-3 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs text-white"
                      />
                      <input
                        value={r.address}
                        onChange={(e) => {
                          const next = [...draftRecipients];
                          next[idx].address = e.target.value;
                          setDraftRecipients(next);
                        }}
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
                            onClick={() => setDraftRecipients(draftRecipients.filter((_, i) => i !== idx))}
                            className="p-1.5 text-slate-500 hover:text-rose-400"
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
                    Total:{" "}
                    <strong className={draftSplitSum === 100 ? "text-emerald-400" : "text-rose-400"}>
                      {draftSplitSum}%
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busy || draftSplitSum !== 100}
                    className="btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 text-white"
                  >
                    Deploy Split
                  </button>
                </div>
              </form>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              {splits.map((s) => (
                <div
                  key={s.id}
                  className={`glass-card glass-card-hover rounded-2xl p-6 space-y-5 flex flex-col justify-between ${
                    payLinkSplitId === s.id ? "ring-2 ring-emerald-400/70" : ""
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">Split #{s.id}</span>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                            {s.token}
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-white mt-0.5">{s.title}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <p className="text-base font-bold text-emerald-400 tabular-nums">
                            {s.totalDistributed.toLocaleString()} {s.token}
                          </p>
                          <p className="text-xs text-slate-400">{s.txCount} payouts</p>
                        </div>
                        <button
                          onClick={() => copyPaymentLink(s.id)}
                          title="Copy Shareable Payment Link"
                          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-indigo-300"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="h-3 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-900">
                      {s.recipients.map((r, i) => (
                        <div
                          key={i}
                          className={`${SPLIT_COLORS[i % SPLIT_COLORS.length]} h-full`}
                          style={{ width: `${r.percent}%` }}
                        />
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      {s.recipients.map((r, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${SPLIT_COLORS[i % SPLIT_COLORS.length]}`} />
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
                      placeholder={`Amount (${s.token})`}
                      value={distributeAmt[s.id] || ""}
                      onChange={(e) => setDistributeAmt({ ...distributeAmt, [s.id]: e.target.value })}
                      className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-sm text-white"
                    />
                    <button
                      onClick={() => handleDistribute(s.id)}
                      disabled={busy}
                      className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white"
                    >
                      <Send className="w-3.5 h-3.5" /> Distribute
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: TREASURY ANALYTICS */}
        {activeTab === "analytics" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 glass-card rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white">7-Day Treasury Volume</h2>
                  <p className="text-xs text-slate-400">Combined Escrow lockups & atomic Split payouts</p>
                </div>
                <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">
                  +38.4% WoW
                </span>
              </div>
              <div className="h-56 flex items-end justify-between gap-3 pt-4">
                {ANALYTICS_SERIES.map((d) => {
                  const h = Math.round((d.volume / 5500) * 100);
                  return (
                    <div key={d.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[11px] font-mono text-slate-400">{d.volume}</span>
                      <div className="w-full max-w-[44px] bg-slate-800/80 rounded-t-xl h-40 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-gradient-to-t from-indigo-600 via-violet-500 to-emerald-400 rounded-t-xl transition-all duration-700"
                          style={{ height: `${h}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-400">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-semibold text-white">Token & Risk Breakdown</h2>
              <div className="space-y-4">
                {[
                  { label: "Native GNOT", pct: 68, color: "bg-indigo-500" },
                  { label: "GRC20-USDC", pct: 26, color: "bg-emerald-400" },
                  { label: "GRC20-WETH", pct: 6, color: "bg-sky-400" },
                ].map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">{row.label}</span>
                      <span className="font-mono text-slate-400">{row.pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4 space-y-1.5 text-xs">
                <p className="text-slate-300 font-semibold">Zero-Dust Guarantee</p>
                <p className="text-slate-400">
                  Integer division remainders in multi-recipient splits are deterministically routed to recipient #0 on-chain.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE LEDGER */}
        {activeTab === "activity" && (
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Live On-Chain Ledger</h2>
            <div className="divide-y divide-slate-800/80">
              {logs.map((log) => (
                <div key={log.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                        {log.action}
                      </span>
                      <span className="text-sm text-slate-200 font-medium">{log.detail}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <Clock className="w-3 h-3" />
                      <span>{log.time}</span>
                      <span>·</span>
                      <span>tx: {log.txHash}</span>
                    </div>
                  </div>
                  {log.amount !== undefined && (
                    <span className="text-sm font-bold text-emerald-400 font-mono">
                      {log.amount.toLocaleString()} {log.token || "GNOT"}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: ON-CHAIN REALM & 1-CLICK DEPLOY */}
        {activeTab === "realm" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-6 space-y-5">
              <div className="rounded-2xl bg-indigo-950/35 border border-indigo-500/35 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Rocket className="w-5 h-5 text-indigo-400" />
                    <h2 className="text-base font-bold text-white">1-Click Deploy via Adena Wallet</h2>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                    Auto-Wallet Path
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Connect Adena to auto-fill <code className="text-indigo-300">gno.land/r/&lt;your-address&gt;/vaultflow</code> and deploy directly to Onyx Testnet.
                </p>
                <div className="space-y-2">
                  <label className="block text-[11px] font-mono text-slate-400">Target Realm Package Path</label>
                  <input
                    value={deployPath}
                    onChange={(e) => setDeployPath(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleDeployRealm}
                    disabled={deploying}
                    className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                  >
                    <Rocket className="w-4 h-4" />
                    {deploying ? "Signing in Adena..." : "Deploy Realm to Onyx"}
                  </button>
                  <a
                    href="https://faucet.gno.land"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                  >
                    Get Free Test GNOT <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                {deployTx && (
                  <p className="text-xs font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-3 py-2">
                    Deployed! Tx Hash: {deployTx}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">CLI Alternative (gnokey)</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `gnokey maketx addpkg --pkgpath "${deployPath}" --pkgdir "./realm" --gas-fee 1000000ugnot --gas-wanted 5000000 --broadcast --chainid onyx --remote https://rpc.onyx.gno.land:443 <your-key>`
                      );
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-indigo-400"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
{`gnokey maketx addpkg \\
  --pkgpath "${deployPath}" \\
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
                  <h2 className="text-lg font-semibold text-white">Live Onyx RPC `Render()` Sync</h2>
                  <p className="text-xs text-slate-400">Queries `vm/qrender` directly from rpc.onyx.gno.land</p>
                </div>
                <button
                  onClick={handleSyncRpc}
                  disabled={rpcSyncing}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rpcSyncing ? "animate-spin" : ""}`} />
                  Query RPC
                </button>
              </div>
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {liveRenderMarkdown}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 6: HOW TO USE */}
        {activeTab === "howto" && (
          <div className="space-y-6">
            <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-3">
              <span className="text-xs font-mono uppercase tracking-wider text-indigo-400">
                Quick Start Guide
              </span>
              <h2 className="text-2xl font-bold text-white">How to Use VaultFlow in 5 Simple Steps</h2>
              <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
                VaultFlow lets DAOs, teams, and freelancers lock funds into milestone-based Gno.land escrows and distribute revenue atomically — with zero protocol fees and full on-chain auditability.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  step: "01",
                  title: "Connect Adena Wallet",
                  desc: "Install the official Adena Chrome extension, switch to Gno.land Onyx Testnet, and click Connect Adena in the top-right corner. Your personal realm path is assigned automatically.",
                  cta: "Connect Wallet",
                  action: handleConnect,
                },
                {
                  step: "02",
                  title: "Deploy Your Realm (1-Click)",
                  desc: "Open the On-Chain Realm & Deploy tab, grab free test GNOT from the faucet if needed, and click Deploy Realm to Onyx. No terminal or CLI setup required.",
                  cta: "Open Deploy Tab",
                  action: () => setActiveTab("realm"),
                },
                {
                  step: "03",
                  title: "Create a Milestone Escrow",
                  desc: "Click Launch Escrow, pick GNOT or GRC20, set a recipient, an optional Arbiter judge, a timelock deadline, and split the budget into clear milestones.",
                  cta: "Launch Escrow",
                  action: () => {
                    setActiveTab("escrows");
                    setShowEscrowForm(true);
                  },
                },
                {
                  step: "04",
                  title: "Release, Dispute & Export PDF",
                  desc: "Approve completed milestones one by one. If an issue arises, freeze funds with Raise Dispute so the Arbiter can settle fairly — or click the receipt icon to export a printable PDF invoice.",
                  cta: "View Escrows",
                  action: () => setActiveTab("escrows"),
                },
                {
                  step: "05",
                  title: "Atomic Splits & Payment Links",
                  desc: "Create a Revenue Split with custom percentages summing to 100%. Copy the shareable Payment Link (/?split=id) so anyone can pay and auto-distribute to all recipients in one transaction.",
                  cta: "Open Revenue Splits",
                  action: () => setActiveTab("splits"),
                },
                {
                  step: "06",
                  title: "Verify Live On-Chain State",
                  desc: "Use Sync Onyx RPC to query the Gno.land vm/qrender endpoint directly and inspect every action in the Live Ledger and Treasury Analytics tabs.",
                  cta: "Sync Onyx RPC",
                  action: handleSyncRpc,
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="glass-card glass-card-hover rounded-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-sm font-mono font-bold text-indigo-300">
                      {item.step}
                    </span>
                    <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    onClick={item.action}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-emerald-300 transition w-fit"
                  >
                    {item.cta} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
