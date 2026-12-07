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
  Plus,
  Send,
  Copy,
  Check,
  X,
  Clock,
  CheckSquare,
  RotateCcw,
} from "lucide-react";
import {
  connectAdena,
  deployRealmViaAdena,
  executeRealmCall,
  EXPECTED_CHAIN_ID,
  parseUgnotBalance,
  queryOnyxRealmRender,
  REALM_PATH,
  refreshAdenaAccount,
  verifyTxOnOnyx,
} from "@/lib/adena";
import {
  buildUserRealmPath,
  formatGnotFromUgnot,
  getRealmGnowebUrl,
  getTxExplorerUrl,
  ONYX_NETWORK,
} from "@/lib/network";
import {
  loadSavedRealmPath,
  loadTxHistory,
  saveRealmPath,
  saveTxHistory,
  type StoredTxRecord,
} from "@/lib/txStorage";

type NavKey =
  | "dashboard"
  | "create"
  | "escrows"
  | "splits"
  | "disputes"
  | "history"
  | "docs";

const VALID_NAV_KEYS: NavKey[] = [
  "dashboard",
  "create",
  "escrows",
  "splits",
  "disputes",
  "history",
  "docs",
];

interface OnChainStats {
  escrows: number;
  active: number;
  completed: number;
  splits: number;
  volumeUgnot: number;
  lockedUgnot: number;
  txs: number;
}

interface ParsedMilestone {
  escrowId: number;
  index: number;
  label: string;
  amountUgnot: number;
  status: string;
}

interface ParsedEscrow {
  id: number;
  title: string;
  description: string;
  disputeReason: string;
  deadlineUnix: number;
  client: string;
  recipient: string;
  arbiter: string;
  releasedUgnot: number;
  totalUgnot: number;
  status: string;
  milestones: ParsedMilestone[];
}

interface ParsedSplitRecipient {
  splitId: number;
  address: string;
  bps: number;
}

interface ParsedSplit {
  id: number;
  title: string;
  recipientCount: number;
  distributedUgnot: number;
  txCount: number;
  recipients: ParsedSplitRecipient[];
}

type TxRecord = StoredTxRecord;

function VaultFlowLogo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 42 42" fill="none" className="shrink-0">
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

function shortAddr(addr: string): string {
  if (!addr) return "None";
  if (addr.length <= 16) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-5)}`;
}

function formatDeadline(unixSec: number): string {
  if (!unixSec || unixSec <= 0) return "No deadline";
  return new Date(unixSec * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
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
  const metadataByEscrow = new Map<number, { deadlineUnix: number; description: string; disputeReason: string }>();
  const milestonesByEscrow = new Map<number, ParsedMilestone[]>();
  const recipientsBySplit = new Map<number, ParsedSplitRecipient[]>();

  const lines = renderText.split("\n");
  type Section = "none" | "escrows" | "metadata" | "milestones" | "splits" | "split_recipients";
  let section: Section = "none";

  for (const line of lines) {
    if (line.startsWith("## Escrows")) {
      section = "escrows";
      continue;
    }
    if (line.startsWith("## Escrow Metadata")) {
      section = "metadata";
      continue;
    }
    if (line.startsWith("## Escrow Milestones")) {
      section = "milestones";
      continue;
    }
    if (line.startsWith("## Revenue Splits")) {
      section = "splits";
      continue;
    }
    if (line.startsWith("## Split Recipients")) {
      section = "split_recipients";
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
        description: "",
        disputeReason: "",
        deadlineUnix: 0,
        client: cols[2],
        recipient: cols[3],
        arbiter: cols[4],
        releasedUgnot: Number(relStr) || 0,
        totalUgnot: Number(totStr) || 0,
        status: cols[6],
        milestones: [],
      });
    } else if (section === "metadata" && cols.length >= 4) {
      const id = Number(cols[0].replace("#", "")) || 0;
      metadataByEscrow.set(id, {
        deadlineUnix: Number(cols[1]) || 0,
        description: cols[2],
        disputeReason: cols[3],
      });
    } else if (section === "milestones" && cols.length >= 5) {
      const escrowId = Number(cols[0].replace("#", "")) || 0;
      const list = milestonesByEscrow.get(escrowId) ?? [];
      list.push({
        escrowId,
        index: Number(cols[1]) || 0,
        label: cols[2],
        amountUgnot: Number(cols[3]) || 0,
        status: cols[4],
      });
      milestonesByEscrow.set(escrowId, list);
    } else if (section === "splits" && cols.length >= 5) {
      splits.push({
        id: Number(cols[0].replace("#", "")) || 0,
        title: cols[1],
        recipientCount: Number(cols[2]) || 0,
        distributedUgnot: Number(cols[3]) || 0,
        txCount: Number(cols[4]) || 0,
        recipients: [],
      });
    } else if (section === "split_recipients" && cols.length >= 3) {
      const splitId = Number(cols[0].replace("#", "")) || 0;
      const list = recipientsBySplit.get(splitId) ?? [];
      list.push({
        splitId,
        address: cols[1],
        bps: Number(cols[2]) || 0,
      });
      recipientsBySplit.set(splitId, list);
    }
  }

  for (const e of escrows) {
    const meta = metadataByEscrow.get(e.id);
    if (meta) {
      e.deadlineUnix = meta.deadlineUnix;
      e.description = meta.description;
      e.disputeReason = meta.disputeReason;
    }
    e.milestones = (milestonesByEscrow.get(e.id) ?? []).sort((a, b) => a.index - b.index);
  }

  for (const s of splits) {
    s.recipients = recipientsBySplit.get(s.id) ?? [];
  }

  return { stats, escrows, splits };
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Active":
    case "Submitted":
      return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30";
    case "Completed":
    case "Released":
    case "Resolved":
      return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
    case "Disputed":
      return "bg-amber-500/20 text-amber-300 border border-amber-500/30";
    case "Refunded":
      return "bg-rose-500/20 text-rose-300 border border-rose-500/30";
    default:
      return "bg-slate-800 text-slate-300 border border-slate-700";
  }
}

export default function Home() {
  const [nav, setNavState] = useState<NavKey>("dashboard");
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [walletChainId, setWalletChainId] = useState<string>("");
  const [balanceUgnot, setBalanceUgnot] = useState<number>(0);

  const [realmPath, setRealmPath] = useState<string>(REALM_PATH);
  const [rpcState, setRpcState] = useState<{
    connected: boolean;
    realmDeployed: boolean;
    chainId?: string;
    height?: string;
    renderText?: string;
    error?: string;
  } | null>(null);
  const [rpcLoading, setRpcLoading] = useState<boolean>(false);

  const [txs, setTxs] = useState<TxRecord[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copiedCli, setCopiedCli] = useState<boolean>(false);

  // Create Escrow Form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [recipient, setRecipient] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [deadlineDays, setDeadlineDays] = useState("14");
  const [milestones, setMilestones] = useState([
    { label: "Milestone 1", amountGnot: "0.1" },
    { label: "Milestone 2", amountGnot: "0.1" },
  ]);

  // Escrow filter & inline dispute state
  const [escrowFilter, setEscrowFilter] = useState<
    "All" | "Active" | "Completed" | "Disputed" | "Resolved" | "Refunded"
  >("All");
  const [disputeTargetId, setDisputeTargetId] = useState<number | null>(null);
  const [inlineDisputeReason, setInlineDisputeReason] = useState("");
  const [arbiterPctByEscrow, setArbiterPctByEscrow] = useState<Record<number, number>>({});

  // Revenue Split Form
  const [splitTitle, setSplitTitle] = useState("");
  const [splitRecipients, setSplitRecipients] = useState([
    { address: "", percent: "50" },
    { address: "", percent: "50" },
  ]);
  const [distributeAmtGnot, setDistributeAmtGnot] = useState<Record<number, string>>({});

  const setNav = useCallback((next: NavKey) => {
    setNavState(next);
    if (typeof window !== "undefined" && window.location.hash !== `#${next}`) {
      window.history.pushState(null, "", `#${next}`);
    }
  }, []);

  useEffect(() => {
    setTxs(loadTxHistory());
    const savedPath = loadSavedRealmPath();
    if (savedPath) {
      setRealmPath(savedPath);
    }

    const syncHash = () => {
      const raw = window.location.hash.replace(/^#/, "") as NavKey;
      if (VALID_NAV_KEYS.includes(raw)) {
        setNavState(raw);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const notify = useCallback((type: "ok" | "err", msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, msg });
    toastTimerRef.current = setTimeout(() => setToast(null), 6500);
  }, []);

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

  const updateRealmPath = (nextPath: string) => {
    setRealmPath(nextPath);
    saveRealmPath(nextPath);
  };

  const parsed = useMemo(() => parseRenderOutput(rpcState?.renderText), [rpcState?.renderText]);
  const wrongNetwork = Boolean(walletAddress && walletChainId && walletChainId !== EXPECTED_CHAIN_ID);

  const addTxRecord = (rec: TxRecord) => {
    setTxs((prev) => {
      const next = [rec, ...prev.filter((item) => item.txHash !== rec.txHash)];
      saveTxHistory(next);
      return next;
    });
  };

  const refreshWalletBalance = async () => {
    const acc = await refreshAdenaAccount();
    if (acc) {
      setWalletChainId(acc.chainId || "");
      setBalanceUgnot(parseUgnotBalance(acc.coins));
    }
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
    if (wrongNetwork) {
      throw new Error(`Wrong network (${walletChainId}). Please switch Adena Wallet to ${EXPECTED_CHAIN_ID}.`);
    }
    return walletAddress;
  };

  const handleDeployRealm = async () => {
    setBusy(true);
    try {
      const creator = requireWallet();
      const target = realmPath.trim() || buildUserRealmPath(creator);
      const res = await deployRealmViaAdena({ creator, pkgPath: target });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "AddPackage",
        detail: `Deploy ${target}`,
        txHash: res.txHash,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `Deployment failed on-chain: ${res.error || "Check gnoscan.io"}`);
      } else {
        updateRealmPath(target);
        notify("ok", `Realm deployment submitted (${status}). Hash: ${res.txHash.slice(0, 14)}...`);
        await syncChain(target);
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Realm deployment failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEscrow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const caller = requireWallet();
      const cleanTitle = title.trim();
      const cleanRecipient = recipient.trim();
      const cleanArbiter = arbiter.trim();
      const days = Number(deadlineDays || "0");

      if (!cleanTitle) {
        throw new Error("Project title is required.");
      }
      if (!cleanRecipient.startsWith("g1") || cleanRecipient.length < 20) {
        throw new Error("Please enter a valid g1... freelancer address.");
      }
      if (cleanRecipient === caller) {
        throw new Error("Freelancer address cannot match your own client wallet.");
      }
      if (cleanArbiter) {
        if (!cleanArbiter.startsWith("g1") || cleanArbiter.length < 20) {
          throw new Error("Arbiter address must be a valid g1... address.");
        }
        if (cleanArbiter === caller || cleanArbiter === cleanRecipient) {
          throw new Error("Arbiter must be an independent third party.");
        }
      }
      if (!Number.isInteger(days) || days < 0) {
        throw new Error("Deadline must be 0 or a positive number of days.");
      }
      if (milestones.some((m) => !m.label.trim() || Number(m.amountGnot) <= 0 || !Number.isFinite(Number(m.amountGnot)))) {
        throw new Error("Every milestone must have a label and a positive GNOT amount.");
      }

      const milestoneUgnot = milestones.map((m) => Math.round(Number(m.amountGnot) * ONYX_NETWORK.ugnotPerGnot));
      if (milestoneUgnot.some((u) => u <= 0)) {
        throw new Error("Each milestone must be at least 1 ugnot (0.000001 GNOT).");
      }

      const totalUgnot = milestoneUgnot.reduce((a, b) => a + b, 0);
      const totalGnotDisplay = formatGnotFromUgnot(totalUgnot);
      const labelsCSV = milestones.map((m) => m.label.trim()).join(",");
      const amountsCSV = milestoneUgnot.map(String).join(",");

      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func: "CreateEscrow",
        args: [
          cleanRecipient,
          cleanArbiter,
          cleanTitle,
          description.trim(),
          String(days),
          labelsCSV,
          amountsCSV,
        ],
        sendUgnot: totalUgnot,
        memo: `CreateEscrow: ${cleanTitle}`,
      });

      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateEscrow",
        detail: `${cleanTitle} -> ${shortAddr(cleanRecipient)}`,
        amountGnot: `${totalGnotDisplay} GNOT`,
        txHash: res.txHash,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });

      if (res.failed) {
        notify("err", `CreateEscrow failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `Escrow submitted on-chain (${status}).`);
        setTitle("");
        setDescription("");
        await syncChain();
        setNav("escrows");
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create escrow.");
    } finally {
      setBusy(false);
    }
  };

  const handleEscrowAction = async (func: string, args: string[], detail: string) => {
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
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: func,
        detail,
        txHash: res.txHash,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `${func} failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `${func} submitted (${status}).`);
        setDisputeTargetId(null);
        setInlineDisputeReason("");
        await syncChain();
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : `${func} failed.`);
    } finally {
      setBusy(false);
    }
  };

  const splitBpsValues = useMemo(
    () => splitRecipients.map((r) => Math.round(Number(r.percent || 0) * 100)),
    [splitRecipients]
  );
  const splitBpsSum = useMemo(() => splitBpsValues.reduce((a, b) => a + b, 0), [splitBpsValues]);

  const handleCreateSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const caller = requireWallet();
      if (!splitTitle.trim()) {
        throw new Error("Split title is required.");
      }
      if (splitRecipients.length < 2) {
        throw new Error("At least 2 recipients are required.");
      }
      if (splitBpsValues.some((b) => !Number.isFinite(b) || b <= 0)) {
        throw new Error("Every recipient share must be greater than 0%.");
      }
      if (splitBpsSum !== 10000) {
        throw new Error(`Recipient shares must total 100% (10000 bps). Current total: ${splitBpsSum} bps.`);
      }
      if (splitRecipients.some((r) => !r.address.trim().startsWith("g1") || r.address.trim().length < 20)) {
        throw new Error("All recipient addresses must be valid g1... addresses.");
      }

      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
        func: "CreateSplit",
        args: [
          splitTitle.trim(),
          splitRecipients.map((r) => r.address.trim()).join(","),
          splitBpsValues.map(String).join(","),
        ],
        memo: `CreateSplit: ${splitTitle.trim()}`,
      });
      const status = res.failed ? "Failed" : res.verified ? "Confirmed" : "Pending";
      addTxRecord({
        id: `tx-${Date.now()}`,
        action: "CreateSplit",
        detail: `${splitTitle.trim()} (${splitRecipients.length} recipients)`,
        txHash: res.txHash,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `CreateSplit failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `Revenue Split submitted (${status}).`);
        setSplitTitle("");
        await syncChain();
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Failed to create split.");
    } finally {
      setBusy(false);
    }
  };

  const handleDistributeSplit = async (splitId: number) => {
    setBusy(true);
    try {
      const caller = requireWallet();
      const gnot = Number(distributeAmtGnot[splitId] || "0");
      if (!Number.isFinite(gnot) || gnot <= 0) {
        throw new Error("Please enter a positive GNOT amount to distribute.");
      }
      const ugnot = Math.round(gnot * ONYX_NETWORK.ugnotPerGnot);
      if (ugnot <= 0) {
        throw new Error("Amount must be at least 1 ugnot.");
      }
      const res = await executeRealmCall({
        caller,
        pkgPath: realmPath,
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
        amountGnot: `${gnot} GNOT`,
        txHash: res.txHash,
        status,
        blockHeight: res.blockHeight,
        error: res.error,
        time: new Date().toLocaleTimeString(),
      });
      if (res.failed) {
        notify("err", `DistributeSplit failed on-chain: ${res.error || "Transaction reverted"}`);
      } else {
        notify("ok", `Distributed ${gnot} GNOT across Split #${splitId} (${status}).`);
        await syncChain();
      }
      await refreshWalletBalance();
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Distribution failed.");
    } finally {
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
        pending.map(async (t) => ({
          txHash: t.txHash,
          res: await verifyTxOnOnyx(t.txHash, 1),
        }))
      );
      setTxs((prev) => {
        const next = prev.map((item) => {
          const match = updates.find((u) => u.txHash === item.txHash);
          if (!match) return item;
          if (match.res.failed) {
            return {
              ...item,
              status: "Failed" as const,
              blockHeight: match.res.height || item.blockHeight,
              error: match.res.error,
            };
          }
          if (match.res.verified) {
            return {
              ...item,
              status: "Confirmed" as const,
              blockHeight: match.res.height || item.blockHeight,
              error: undefined,
            };
          }
          return item;
        });
        saveTxHistory(next);
        return next;
      });
      notify("ok", `Checked ${pending.length} pending transaction(s) against Onyx RPC.`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearHistory = () => {
    setTxs([]);
    saveTxHistory([]);
    notify("ok", "Local transaction history cleared.");
  };

  const filteredEscrows = parsed.escrows.filter((e) =>
    escrowFilter === "All" ? true : e.status === escrowFilter
  );
  const disputedEscrows = parsed.escrows.filter((e) => e.status === "Disputed");
  const draftTotalGnot = milestones.reduce((a, m) => a + (Number(m.amountGnot) || 0), 0);
  const nowUnix = Math.floor(Date.now() / 1000);

  const cliSnippet = `gnokey maketx addpkg \\\n  --pkgpath "${realmPath}" \\\n  --pkgdir "./realm" \\\n  --gas-fee 1000000ugnot \\\n  --gas-wanted 30000000 \\\n  --chainid ${EXPECTED_CHAIN_ID} \\\n  --remote ${ONYX_NETWORK.rpcUrl} <key>`;

  const navItems: { id: NavKey; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "dashboard", label: "Dashboard", sub: "On-chain overview", icon: LayoutDashboard },
    { id: "create", label: "Create Escrow", sub: "Lock GNOT milestones", icon: PlusCircle },
    { id: "escrows", label: "My Escrows", sub: "Manage & release", icon: ShieldCheck },
    { id: "splits", label: "Revenue Split", sub: "Atomic GNOT payouts", icon: Split },
    { id: "disputes", label: "Disputes", sub: "Arbiter resolution", icon: Scale },
    { id: "history", label: "Transaction History", sub: "Verified Onyx txs", icon: History },
    { id: "docs", label: "Documentation", sub: "Deploy & How to Use", icon: BookOpen },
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
            <span>Onyx RPC</span>
            <span className={rpcState?.connected ? "text-emerald-400 font-semibold" : "text-rose-400"}>
              {rpcState?.connected ? `Block #${rpcState.height}` : "Offline"}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Realm Status</span>
            <span className={rpcState?.realmDeployed ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
              {rpcState?.realmDeployed ? "Deployed" : rpcState?.connected ? "Not Deployed" : "Unknown"}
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
              <h1 className="text-base font-bold text-white">
                {navItems.find((n) => n.id === nav)?.label}
              </h1>
              <p className="text-xs text-slate-400">Secure Escrow. Transparent Payments. On-Chain Trust.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                  <span className="font-mono text-white font-semibold">
                    {formatGnotFromUgnot(balanceUgnot)} GNOT
                  </span>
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
              Wrong network connected (<strong>{walletChainId}</strong>). Please switch Adena Wallet to{" "}
              <strong>{EXPECTED_CHAIN_ID}</strong> for on-chain transactions.
            </span>
          </div>
        )}

        {rpcState?.connected && !rpcState.realmDeployed && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl bg-indigo-950/60 border border-indigo-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-indigo-200">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                No VaultFlow realm is currently deployed at <code className="font-mono text-white">{realmPath}</code> on{" "}
                <strong>{EXPECTED_CHAIN_ID}</strong>.
              </span>
            </div>
            <button
              onClick={() => setNav("docs")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
            >
              Deploy or Set Path
            </button>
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

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {nav === "dashboard" && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-gradient-to-r from-indigo-950/70 via-slate-900/90 to-slate-900/90 border border-indigo-500/30 p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-indigo-300 uppercase tracking-wider">
                    Non-Custodial GNOT Custody
                  </div>
                  <h2 className="text-2xl font-bold text-white">Escrow & Settlement Dashboard</h2>
                  <p className="text-sm text-slate-400">
                    All metrics are read live from the on-chain Realm state on Onyx Testnet ({EXPECTED_CHAIN_ID}).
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
                    onClick={() => setNav("docs")}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                  >
                    <Rocket className="w-4 h-4 text-sky-400" /> Deploy Realm
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#0b1022] border border-indigo-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Total Escrow Volume</span>
                    <TrendingUp className="w-4 h-4 text-indigo-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">{kpiVolume}</div>
                  <div className="text-xs text-slate-500">On-chain verified</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-emerald-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Locked GNOT</span>
                    <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">{kpiLocked}</div>
                  <div className="text-xs text-slate-500">Active escrow custody</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-sky-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Active / Completed</span>
                    <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? `${parsed.stats.active} / ${parsed.stats.completed}` : "0 / 0"}
                  </div>
                  <div className="text-xs text-slate-500">Escrow contracts</div>
                </div>

                <div className="rounded-2xl bg-[#0b1022] border border-violet-500/25 p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>On-Chain Transactions</span>
                    <Activity className="w-4 h-4 text-violet-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {parsed.stats ? parsed.stats.txs : txs.length}
                  </div>
                  <div className="text-xs text-slate-500">Onyx Testnet calls</div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Recent Verified Transactions</h3>
                  <button onClick={() => setNav("history")} className="text-xs text-indigo-400 hover:text-indigo-300">
                    View all →
                  </button>
                </div>
                {txs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    No signed transactions recorded in this browser yet. Transactions approved in Adena Wallet will appear here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {txs.slice(0, 5).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
                            <span>{tx.action}</span>
                            <span className="text-slate-400 font-normal">· {tx.detail}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] ${statusBadgeClass(tx.status === "Confirmed" ? "Completed" : tx.status === "Failed" ? "Refunded" : "Disputed")}`}>
                              {tx.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 font-mono truncate">{tx.txHash}</div>
                        </div>
                        <a
                          href={getTxExplorerUrl(tx.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 shrink-0"
                        >
                          gnoscan.io <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {nav === "create" && (
            <form onSubmit={handleCreateEscrow} noValidate className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-white">Create Real GNOT Milestone Escrow</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Only native GNOT (<code className="font-mono text-indigo-300">ugnot</code>) is locked on-chain. Every escrow requires Adena Wallet approval.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400">Project Title *</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Gno Smart Contract Audit"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400">Deadline (Days)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={deadlineDays}
                    onChange={(e) => setDeadlineDays(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Project Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope, deliverables, acceptance criteria"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400">Freelancer Address (g1...) *</label>
                  <input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="g1..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400">Optional Arbiter Address (g1...)</label>
                  <input
                    value={arbiter}
                    onChange={(e) => setArbiter(e.target.value)}
                    placeholder="g1... (independent 3rd party)"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Milestones (GNOT)</span>
                  <button
                    type="button"
                    onClick={() => setMilestones((m) => [...m, { label: `Milestone ${m.length + 1}`, amountGnot: "0.1" }])}
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Milestone
                  </button>
                </div>
                {milestones.map((m, idx) => (
                  <div key={idx} className="flex gap-3">
                    <input
                      value={m.label}
                      onChange={(e) =>
                        setMilestones((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                      }
                      placeholder={`Milestone ${idx + 1}`}
                      className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm text-white"
                    />
                    <input
                      type="number"
                      step="any"
                      min="0.000001"
                      value={m.amountGnot}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, amountGnot: e.target.value } : x))
                        )
                      }
                      className="w-28 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
                    />
                    {milestones.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove milestone ${idx + 1}`}
                        onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-sm text-slate-400">
                  Total Lockup: <span className="font-bold text-indigo-300">{draftTotalGnot.toFixed(4)} GNOT</span>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Signing in Adena..." : "Lock GNOT & Create Escrow"}
                </button>
              </div>
            </form>
          )}

          {nav === "escrows" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(["All", "Active", "Completed", "Disputed", "Resolved", "Refunded"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setEscrowFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        escrowFilter === f ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400 hover:text-white"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => syncChain()}
                  className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300"
                >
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
                            <div className="text-[11px] text-slate-500">Released / Total</div>
                          </div>
                        </div>

                        {e.disputeReason && (
                          <div className="rounded-xl bg-amber-950/40 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-200">
                            <strong>Dispute Reason:</strong> {e.disputeReason}
                          </div>
                        )}

                        {e.milestones.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              Milestones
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
                                            handleEscrowAction(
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
                                          handleEscrowAction(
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
                                  onClick={() =>
                                    handleEscrowAction("ReleaseMilestone", [String(e.id), "0"], `Release #${e.id} M1`)
                                  }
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
                                    handleEscrowAction(
                                      "ClaimAfterDeadline",
                                      [String(e.id)],
                                      `ClaimAfterDeadline #${e.id}`
                                    )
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
                                onClick={() =>
                                  handleEscrowAction("CancelAndRefund", [String(e.id)], `Cancel & Refund #${e.id}`)
                                }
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
                                  placeholder="Enter reason for raising dispute..."
                                  className="flex-1 min-w-[200px] rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-white"
                                />
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    handleEscrowAction(
                                      "RaiseDispute",
                                      [String(e.id), inlineDisputeReason.trim() || "Dispute raised via VaultFlow"],
                                      `Dispute #${e.id}`
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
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
          )}

          {nav === "splits" && (
            <div className="space-y-6">
              <form onSubmit={handleCreateSplit} noValidate className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-white">Create Atomic Revenue Split</h2>
                    <p className="text-xs text-slate-400">
                      Split incoming GNOT across 2 or more wallets in a single atomic transaction with zero dust loss.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSplitRecipients((prev) => [...prev, { address: "", percent: "0" }])}
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Recipient
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400">Split Title *</label>
                  <input
                    value={splitTitle}
                    onChange={(e) => setSplitTitle(e.target.value)}
                    placeholder="e.g. Core Team Treasury"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                    required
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
                      <input
                        value={r.address}
                        onChange={(e) =>
                          setSplitRecipients((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                          )
                        }
                        placeholder="g1... recipient address"
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm font-mono text-white"
                        required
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
                          className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-3 pr-7 py-2 text-sm text-white"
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
                  <span className={`text-xs ${splitBpsSum === 10000 ? "text-emerald-400" : "text-rose-400"}`}>
                    Total: {(splitBpsSum / 100).toFixed(2)}% ({splitBpsSum} / 10000 bps)
                  </span>
                  <button
                    type="submit"
                    disabled={busy || splitBpsSum !== 10000}
                    className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Create Split
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {parsed.splits.length === 0 ? (
                  <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-8 text-center text-sm text-slate-500">
                    No on-chain revenue splits created on this realm yet.
                  </div>
                ) : (
                  parsed.splits.map((s) => (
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
                            onClick={() => handleDistributeSplit(s.id)}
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
          )}

          {nav === "disputes" && (
            <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Arbiter Dispute Resolution</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Assigned arbiters can settle disputed escrows once with basis-point precision.
                </p>
              </div>
              {disputedEscrows.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  There are currently no open disputes on this realm. You can raise a dispute from My Escrows on any escrow with an arbiter.
                </p>
              ) : (
                disputedEscrows.map((e) => {
                  const pct = arbiterPctByEscrow[e.id] ?? 50;
                  const remainingUgnot = Math.max(0, e.totalUgnot - e.releasedUgnot);
                  const toRecipientUgnot = Math.floor((remainingUgnot * (pct * 100)) / 10000);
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
                          onClick={() =>
                            handleEscrowAction(
                              "ResolveDispute",
                              [String(e.id), String(pct * 100)],
                              `Resolve #${e.id} (${pct}%)`
                            )
                          }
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
          )}

          {nav === "history" && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">Signed Onyx Transactions</h2>
                    <p className="text-xs text-slate-400">
                      All real transactions signed via Adena Wallet in this browser are persisted locally and verified against Onyx RPC.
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
                        <a
                          href={getTxExplorerUrl(tx.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 shrink-0"
                        >
                          gnoscan.io <ExternalLink className="w-3.5 h-3.5" />
                        </a>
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
                <h2 className="text-lg font-bold text-white">1-Click Deploy to Onyx Testnet ({EXPECTED_CHAIN_ID})</h2>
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
                          onClick={() => updateRealmPath(buildUserRealmPath(walletAddress))}
                          className="text-[11px] text-indigo-400 hover:text-indigo-300"
                        >
                          Use My Wallet Path
                        </button>
                      )}
                      {realmPath !== REALM_PATH && (
                        <button
                          type="button"
                          onClick={() => updateRealmPath(REALM_PATH)}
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
                  <a
                    href={ONYX_NETWORK.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    Onyx Faucet (Free GNOT) <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={getRealmGnowebUrl(realmPath)}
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
                  <h2 className="text-lg font-bold text-white">Live Onyx RPC Render()</h2>
                  <button
                    onClick={() => syncChain()}
                    disabled={rpcLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
                  >
                    {rpcLoading ? "Querying..." : "Query RPC"}
                  </button>
                </div>
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-slate-300 overflow-x-auto min-h-[220px] whitespace-pre-wrap">
                  {rpcState?.renderText || rpcState?.error || "Querying Onyx RPC..."}
                </pre>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
