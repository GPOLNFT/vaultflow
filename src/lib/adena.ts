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

export const ONYX_RPC_URL = ONYX_NETWORK.rpcUrl;
export const EXPECTED_CHAIN_ID = ONYX_NETWORK.chainId;
export const REALM_PATH = ONYX_NETWORK.defaultRealmPath;

const RPC_TIMEOUT_MS = 8000;
const ADENA_SIGN_TIMEOUT_MS = 60000;

async function fetchWithTimeout(url: string, timeoutMs = RPC_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: "no-store", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} zaman aşımına uğradı (${ms / 1000}s).`)), ms);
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

export function parseUgnotBalance(coinsStr?: string): number {
  if (!coinsStr) return 0;
  const match = coinsStr.match(/(\d+)\s*ugnot/i);
  return match ? Number(match[1]) : 0;
}

export async function connectAdena(): Promise<AdenaAccount> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error(
      "Adena Wallet uzantısı bulunamadı. Lütfen Chrome/Brave tarayıcınıza Adena Wallet kurun."
    );
  }
  await w.adena.AddEstablish("VaultFlow 2.0");
  const res = await w.adena.GetAccount();
  if (!res?.data?.address) {
    throw new Error("Adena Wallet hesabı okunamadı. Lütfen cüzdan kilidini açın.");
  }
  return res.data;
}

export async function verifyTxOnOnyx(txHash: string): Promise<{
  verified: boolean;
  height?: string;
  error?: string;
}> {
  if (!txHash) return { verified: false, error: "Boş işlem hash'i." };
  try {
    const cleanHash = txHash.startsWith("0x") ? txHash : `0x${txHash}`;
    const res = await fetchWithTimeout(`${ONYX_RPC_URL}/tx?hash=${encodeURIComponent(cleanHash)}`);
    if (!res.ok) {
      return { verified: false, error: `RPC HTTP ${res.status}` };
    }
    const json = await res.json();
    if (json?.error) {
      return { verified: false, error: json.error.message || "İşlem henüz onaylanmadı." };
    }
    return { verified: true, height: json?.result?.height };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Onyx RPC doğrulama hatası.";
    return { verified: false, error: msg };
  }
}

export async function deployRealmViaAdena(params: {
  creator: string;
  pkgPath: string;
  depositUgnot?: number;
}): Promise<{ txHash: string; verified: boolean; blockHeight?: string }> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error("Realm deploy için Adena Wallet gereklidir.");
  }

  const acc = await w.adena.GetAccount();
  if (acc?.data?.chainId && acc.data.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Yanlış ağ seçili (${acc.data.chainId}). Lütfen Adena Wallet'ı ${EXPECTED_CHAIN_ID} (Onyx Testnet) ağına geçirin.`
    );
  }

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
      gasWanted: 10000000,
      memo: `VaultFlow 2.0 Deploy (${cleanPath})`,
    }),
    ADENA_SIGN_TIMEOUT_MS,
    "Adena Deploy"
  );

  if (res.code !== 0 || !res.data?.hash) {
    throw new Error(res.message || "Realm deploy işlemi Adena tarafından reddedildi veya başarısız oldu.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    blockHeight: verification.height || res.data.height,
  };
}

export async function executeRealmCall(params: {
  caller: string;
  pkgPath?: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  memo?: string;
}): Promise<{ txHash: string; verified: boolean; blockHeight?: string }> {
  const w = window as AdenaWindow;
  if (!w.adena) {
    throw new Error("Zincir üstü işlem için Adena Wallet gereklidir.");
  }

  const acc = await w.adena.GetAccount();
  if (acc?.data?.chainId && acc.data.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Yanlış ağ seçili (${acc.data.chainId}). Lütfen Adena Wallet'ı ${EXPECTED_CHAIN_ID} ağına geçirin.`
    );
  }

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
      gasWanted: 5000000,
      memo: params.memo || `VaultFlow 2.0: ${params.func}`,
    }),
    ADENA_SIGN_TIMEOUT_MS,
    `Adena ${params.func}`
  );

  if (res.code !== 0 || !res.data?.hash) {
    throw new Error(res.message || "İşlem Adena Wallet tarafından reddedildi veya başarısız oldu.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    blockHeight: verification.height || res.data.height,
  };
}

export async function queryOnyxRealmRender(pkgPath: string = REALM_PATH): Promise<{
  connected: boolean;
  chainId?: string;
  height?: string;
  renderText?: string;
  statsRaw?: string;
  error?: string;
}> {
  try {
    const statusRes = await fetchWithTimeout(`${ONYX_RPC_URL}/status`);
    if (!statusRes.ok) {
      return { connected: false, error: `RPC /status HTTP ${statusRes.status}` };
    }
    const statusJson = await statusRes.json();
    const chainId = statusJson?.result?.node_info?.network;
    const height = statusJson?.result?.sync_info?.latest_block_height;

    if (chainId && chainId !== EXPECTED_CHAIN_ID) {
      return {
        connected: false,
        chainId,
        height,
        error: `Beklenen ağ ${EXPECTED_CHAIN_ID}, ancak RPC ${chainId} döndürdü.`,
      };
    }

    const renderHex = utf8ToHex(`${pkgPath}:`);
    const renderUrl = `${ONYX_RPC_URL}/abci_query?path=%22vm/qrender%22&data=${renderHex}`;
    const renderRes = await fetchWithTimeout(renderUrl);
    let renderText: string | undefined;
    if (renderRes.ok) {
      const renderJson = await renderRes.json();
      const b64 = renderJson?.result?.response?.ResponseBase?.Data;
      if (b64) renderText = base64ToUtf8(b64);
    }

    const statsHex = utf8ToHex(`${pkgPath}.GetStats()`);
    const statsUrl = `${ONYX_RPC_URL}/abci_query?path=%22vm/qeval%22&data=${statsHex}`;
    const statsRes = await fetchWithTimeout(statsUrl);
    let statsRaw: string | undefined;
    if (statsRes.ok) {
      const statsJson = await statsRes.json();
      const b64 = statsJson?.result?.response?.ResponseBase?.Data;
      if (b64) statsRaw = base64ToUtf8(b64);
    }

    return { connected: true, chainId, height, renderText, statsRaw };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      connected: false,
      error: isAbort
        ? `Onyx RPC zaman aşımına uğradı (${RPC_TIMEOUT_MS / 1000}s).`
        : err instanceof Error
          ? err.message
          : "Onyx RPC bağlantısı başarısız.",
    };
  }
}
