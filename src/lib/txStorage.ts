export interface StoredTxRecord {
  id: string;
  action: string;
  detail: string;
  amountGnot?: string;
  txHash: string;
  status: "Pending" | "Confirmed" | "Failed";
  blockHeight?: string;
  error?: string;
  time: string;
}

const STORAGE_KEY = "vaultflow_onyx_tx_history_v1";
const REALM_PATH_KEY = "vaultflow_onyx_realm_path_v1";
const MAX_RECORDS = 100;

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

export function loadSavedRealmPath(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(REALM_PATH_KEY);
    return val && val.trim().startsWith("gno.land/r/") ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveRealmPath(pkgPath: string): void {
  if (typeof window === "undefined") return;
  try {
    if (pkgPath.trim()) {
      window.localStorage.setItem(REALM_PATH_KEY, pkgPath.trim());
    }
  } catch {
    // Ignore storage errors
  }
}
