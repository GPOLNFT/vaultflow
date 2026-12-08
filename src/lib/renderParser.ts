export interface OnChainStats {
  escrows: number;
  active: number;
  completed: number;
  splits: number;
  volumeUgnot: number;
  lockedUgnot: number;
  txs: number;
}

export interface ParsedMilestone {
  escrowId: number;
  index: number;
  label: string;
  amountUgnot: number;
  status: string;
}

export interface ParsedEscrow {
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

export interface ParsedSplitRecipient {
  splitId: number;
  address: string;
  bps: number;
}

export interface ParsedSplit {
  id: number;
  title: string;
  recipientCount: number;
  distributedUgnot: number;
  txCount: number;
  recipients: ParsedSplitRecipient[];
}

export function shortAddr(addr: string): string {
  if (!addr) return "None";
  if (addr.length <= 16) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-5)}`;
}

export function formatDeadline(unixSec: number): string {
  if (!unixSec || unixSec <= 0) return "No deadline";
  return new Date(unixSec * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function statusBadgeClass(status: string): string {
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

export function parseRenderOutput(renderText?: string): {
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
