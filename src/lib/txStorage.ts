import { DEFAULT_NETWORK_ID, type GnoNetworkId } from "./network";

export interface StoredTxRecord {
  id: string;
  action: string;
  detail: string;
  amountGnot?: string;
  txHash: string;
  networkId?: GnoNetworkId;
  status: "Pending" | "Confirmed" | "Failed";
  blockHeight?: string;
  error?: string;
  time: string;
}

const STORAGE_KEY = "vaultflow_onyx_tx_history_v1";
const NETWORK_STORAGE_KEY = "vaultflow_active_network_v1";
const MAX_RECORDS = 100;

function getRealmPathStorageKey(networkId: GnoNetworkId): string {
  return networkId === "onyx-1" ? "vaultflow_onyx_realm_path_v2" : `vaultflow_${networkId}_realm_path_v1`;
}

export function loadTxHistory(): StoredTxRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredTxRecord =>
        Boolean(item && typeof item.txHash === "string" && typeof item.action === "string")
    );
  } catch {
    return [];
  }
}

export function saveTxHistory(records: StoredTxRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedNetworkId(): GnoNetworkId {
  if (typeof window === "undefined") return DEFAULT_NETWORK_ID;
  try {
    const val = window.localStorage.getItem(NETWORK_STORAGE_KEY);
    return val === "gnoland-1" || val === "onyx-1" ? val : DEFAULT_NETWORK_ID;
  } catch {
    return DEFAULT_NETWORK_ID;
  }
}

export function saveNetworkId(networkId: GnoNetworkId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NETWORK_STORAGE_KEY, networkId);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedRealmPath(networkId: GnoNetworkId = "onyx-1"): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(getRealmPathStorageKey(networkId));
    return val && val.trim().startsWith("gno.land/r/") ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveRealmPath(pkgPath: string, networkId: GnoNetworkId = "onyx-1"): void {
  if (typeof window === "undefined") return;
  try {
    if (pkgPath.trim()) {
      window.localStorage.setItem(getRealmPathStorageKey(networkId), pkgPath.trim());
    }
  } catch {
    // Ignore storage errors
  }
}
