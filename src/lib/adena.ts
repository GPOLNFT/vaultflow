import { VAULTFLOW_GNO_SOURCE } from "./realmSource";
import { ONYX_NETWORK } from "./network";

export interface AdenaAccount {
  address: string;
  coins: string;
  chainId?: string;
  accountNumber?: string;
  sequence?: string;
  status?: string;
}

export interface AdenaResponse<T = unknown> {
  code: number;
  status: string;
  type: string;
  message: string;
  data: T;
}

interface AdenaWindow extends Window {
  adena?: {
    AddEstablish: (siteName: string) => Promise<AdenaResponse>;
    GetAccount: () => Promise<AdenaResponse<AdenaAccount>>;
    On?: (event: "changedAccount" | "changedNetwork", callback: (payload: string) => void) => void;
    DoContract: (payload: {
      messages: Array<{
        type: string;
        value: Record<string, unknown>;
      }>;
      gasFee?: number;
      gasWanted?: number;
      memo?: string;
    }) => Promise<AdenaResponse<{ hash?: string; height?: string }>>;
  };
}

// Same-origin proxy avoids browser CORS restrictions while keeping the upstream RPC fixed server-side.
export const ONYX_RPC_URL = "/api/onyx";
export const EXPECTED_CHAIN_ID = ONYX_NETWORK.chainId;
export const REALM_PATH = ONYX_NETWORK.defaultRealmPath;

const RPC_TIMEOUT_MS = 14000;
const ADENA_SIGN_TIMEOUT_MS = 60000;
const TX_VERIFY_ATTEMPTS = 5;
const TX_VERIFY_DELAY_MS = 1500;

async function fetchWithTimeout(url: string, timeoutMs = RPC_TIMEOUT_MS, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function safeParseJson<T>(res: Response, endpoint: string): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Malformed JSON from ${endpoint}: ${text.slice(0, 120) || "empty response"}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s.`)), ms);
    promise
      .then((v) => {
        clearTimeout(t);
        resolve(v);
      })
      .catch((e) => {
        clearTimeout(t);
        reject(e);
      });
  });
}

function utf8ToHex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return "0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

export function isAdenaInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as AdenaWindow).adena);
}

export function subscribeAdenaEvents(
  onAccountChanged: () => void,
  onNetworkChanged: () => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const adena = (window as AdenaWindow).adena;
  if (!adena?.On) return () => {};
  try {
    adena.On("changedAccount", () => onAccountChanged());
    adena.On("changedNetwork", () => onNetworkChanged());
  } catch {
    // Some Adena builds do not expose On listeners cleanly
  }
  return () => {};
}

export function parseUgnotBalance(coinsStr?: string): number {
  if (!coinsStr) return 0;
  const match = coinsStr.match(/(\d+)\s*ugnot/i);
  return match ? Number(match[1]) : 0;
}

export async function connectAdena(): Promise<AdenaAccount> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error(
      "Adena Wallet extension not found. Please install Adena Wallet in your browser to sign Onyx Testnet transactions."
    );
  }
  await w.adena.AddEstablish("VaultFlow 3.0");
  const res = await w.adena.GetAccount();
  if (!res?.data?.address) {
    throw new Error("Unable to read Adena Wallet account. Please unlock your wallet and try again.");
  }
  return res.data;
}

export async function refreshAdenaAccount(): Promise<AdenaAccount | null> {
  const w = window as AdenaWindow;
  if (!w.adena) return null;
  try {
    const res = await w.adena.GetAccount();
    return res?.data?.address ? res.data : null;
  } catch {
    return null;
  }
}

async function assertStrictOnyxNetwork(w: AdenaWindow): Promise<void> {
  const acc = await w.adena!.GetAccount();
  if (!acc?.data?.address) {
    throw new Error("Adena Wallet appears locked or disconnected. Please unlock and reconnect.");
  }
  const activeChain = acc.data.chainId?.trim();
  if (activeChain !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Network verification failed (got "${activeChain || "unknown"}"). Please switch Adena Wallet to ${EXPECTED_CHAIN_ID} (Onyx Testnet).`
    );
  }
}

export interface TxVerificationResult {
  verified: boolean;
  failed?: boolean;
  height?: string;
  error?: string;
}

export async function verifyTxOnOnyx(txHash: string, attempts = TX_VERIFY_ATTEMPTS): Promise<TxVerificationResult> {
  if (!txHash) return { verified: false, error: "Empty transaction hash." };

  const cleanHash = txHash.startsWith("0x") ? txHash : `0x${txHash}`;
  let lastError = "Transaction is still pending block inclusion.";

  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetchWithTimeout(`${ONYX_RPC_URL}/tx?hash=${encodeURIComponent(cleanHash)}`);
      if (!res.ok) {
        lastError = `RPC HTTP ${res.status}`;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const json = await safeParseJson<any>(res, "/tx");
        if (json?.error) {
          lastError = json.error.message || "Transaction not yet indexed on Onyx RPC.";
        } else if (json?.result) {
          const height = json.result.height ? String(json.result.height) : undefined;
          const execCode = json.result.tx_result?.ResponseBase?.Error
            ? 1
            : json.result.tx_result?.code ?? 0;
          if (execCode !== 0) {
            const rawLog: string =
              json.result.tx_result?.ResponseBase?.Log ||
              json.result.tx_result?.log ||
              "On-chain execution failed.";
            const firstLine =
              rawLog.split("\n").find((l) => l.includes("vaultflow:") || l.includes("Error:")) ||
              rawLog.split("\n")[0];
            return { verified: false, failed: true, height, error: firstLine.trim() };
          }
          return { verified: true, height };
        }
      }
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : "Onyx RPC verification error.";
    }

    if (i < attempts - 1) {
      await sleep(TX_VERIFY_DELAY_MS);
    }
  }

  return { verified: false, error: lastError };
}

export async function deployRealmViaAdena(params: {
  creator: string;
  pkgPath: string;
  depositUgnot?: number;
}): Promise<{ txHash: string; verified: boolean; failed?: boolean; blockHeight?: string; error?: string }> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error("Adena Wallet is required to deploy the realm.");
  }

  await assertStrictOnyxNetwork(w);

  const cleanPath = params.pkgPath.trim();
  const pkgName = cleanPath.split("/").pop() || "vaultflow";
  const dynamicGnomod = `module = "${cleanPath}"\ngno = "0.9"\n`;

  const res = await withTimeout(
    w.adena.DoContract({
      messages: [
        {
          type: "/vm.m_addpkg",
          value: {
            creator: params.creator,
            package: {
              name: pkgName,
              path: cleanPath,
              files: [
                { name: "gnomod.toml", body: dynamicGnomod },
                { name: "vaultflow.gno", body: VAULTFLOW_GNO_SOURCE },
              ],
            },
            deposit: params.depositUgnot ? `${params.depositUgnot}ugnot` : "",
          },
        },
      ],
      gasFee: 1000000,
      gasWanted: 35000000,
      memo: `VaultFlow 3.0 Deploy (${cleanPath})`,
    }),
    ADENA_SIGN_TIMEOUT_MS,
    "Adena Deploy"
  );

  if (res.code !== 0 || !res.data?.hash) {
    throw new Error(res.message || "Realm deployment was rejected or failed in Adena Wallet.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    failed: verification.failed,
    blockHeight: verification.height || res.data.height,
    error: verification.error,
  };
}

export async function executeRealmCall(params: {
  caller: string;
  pkgPath?: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  memo?: string;
}): Promise<{ txHash: string; verified: boolean; failed?: boolean; blockHeight?: string; error?: string }> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error("Adena Wallet is required for on-chain transactions.");
  }

  await assertStrictOnyxNetwork(w);

  const send = params.sendUgnot && params.sendUgnot > 0 ? `${params.sendUgnot}ugnot` : "";
  const res = await withTimeout(
    w.adena.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: {
            caller: params.caller,
            send,
            pkg_path: params.pkgPath || REALM_PATH,
            func: params.func,
            args: params.args,
          },
        },
      ],
      gasFee: 1000000,
      gasWanted: 15000000,
      memo: params.memo || `VaultFlow 3.0: ${params.func}`,
    }),
    ADENA_SIGN_TIMEOUT_MS,
    `Adena ${params.func}`
  );

  if (res.code !== 0 || !res.data?.hash) {
    throw new Error(res.message || "Transaction was rejected or failed in Adena Wallet.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    failed: verification.failed,
    blockHeight: verification.height || res.data.height,
    error: verification.error,
  };
}

export interface RpcQueryResult {
  connected: boolean;
  realmDeployed: boolean;
  realmNotFound?: boolean;
  chainId?: string;
  height?: string;
  latencyMs?: number;
  lastSyncedAt?: string;
  renderText?: string;
  statsRaw?: string;
  error?: string;
}

export async function queryOnyxRealmRender(pkgPath: string = REALM_PATH): Promise<RpcQueryResult> {
  const cleanPath = pkgPath.trim() || REALM_PATH;
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const statusRes = await fetchWithTimeout(`${ONYX_RPC_URL}/status`);
    if (!statusRes.ok) {
      let errDetail = `RPC /status HTTP ${statusRes.status}`;
      try {
        const errJson = await safeParseJson<{ error?: string }>(statusRes, "/status");
        if (errJson?.error) errDetail = errJson.error;
      } catch {
        // Keep HTTP status message
      }
      return { connected: false, realmDeployed: false, error: errDetail };
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const statusJson = await safeParseJson<any>(statusRes, "/status");
    const chainId = statusJson?.result?.node_info?.network;
    const height = statusJson?.result?.sync_info?.latest_block_height;

    if (!chainId || chainId !== EXPECTED_CHAIN_ID) {
      return {
        connected: false,
        realmDeployed: false,
        chainId,
        height,
        error: `Network verification failed: expected ${EXPECTED_CHAIN_ID}, received ${chainId || "unknown"}.`,
      };
    }

    const renderUrl = `${ONYX_RPC_URL}/abci_query`;
    const renderInit: RequestInit = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "vm/qrender", query: `${cleanPath}:` }),
    };
    let renderRes = await fetchWithTimeout(renderUrl, RPC_TIMEOUT_MS, renderInit);
    if (!renderRes.ok && renderRes.status >= 500) {
      renderRes = await fetchWithTimeout(renderUrl, RPC_TIMEOUT_MS, renderInit);
    }

    let renderText: string | undefined;
    let renderError: string | undefined;
    let realmDeployed = false;
    let realmNotFound = false;

    if (!renderRes.ok) {
      renderError = `RPC /abci_query HTTP ${renderRes.status}`;
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const renderJson = await safeParseJson<any>(renderRes, "/abci_query (qrender)");
      const respBase = renderJson?.result?.response?.ResponseBase;
      const b64 = respBase?.Data;
      if (b64) {
        renderText = base64ToUtf8(b64);
        realmDeployed = true;
      } else if (respBase?.Error) {
        const logStr: string = respBase?.Log || "";
        const errType: string = respBase?.Error?.["@type"] || "";
        if (errType.includes("InvalidPkgPathError") || logStr.includes("package not found")) {
          realmNotFound = true;
          renderError = `Realm "${cleanPath}" is not deployed on ${EXPECTED_CHAIN_ID} yet. Deploy it from Documentation or enter an existing realm path.`;
        } else {
          renderError = logStr.split("\n")[0] || errType || "Failed to query realm Render().";
        }
      } else {
        renderError = "RPC /abci_query returned no Render data or structured error.";
      }
    }

    let statsRaw: string | undefined;
    if (realmDeployed) {
      try {
        const statsRes = await fetchWithTimeout(`${ONYX_RPC_URL}/abci_query`, RPC_TIMEOUT_MS, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ path: "vm/qeval", query: `${cleanPath}.GetStats()` }),
        });
        if (statsRes.ok) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const statsJson = await safeParseJson<any>(statsRes, "/abci_query (qeval)");
          const b64 = statsJson?.result?.response?.ResponseBase?.Data;
          if (b64) statsRaw = base64ToUtf8(b64);
        }
      } catch {
        // GetStats() is supplementary; Render() already contains STATS:...
      }
    }

    const elapsed = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start);
    return {
      connected: true,
      realmDeployed,
      realmNotFound,
      chainId,
      height,
      latencyMs: elapsed,
      lastSyncedAt: new Date().toLocaleTimeString(),
      renderText,
      statsRaw,
      error: renderError,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      connected: false,
      realmDeployed: false,
      error: isAbort
        ? `Onyx RPC request timed out (${RPC_TIMEOUT_MS / 1000}s).`
        : err instanceof Error
          ? err.message
          : "Failed to connect to Onyx RPC.",
    };
  }
}
