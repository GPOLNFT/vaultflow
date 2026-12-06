import { ONYX_NETWORK } from "./network";
import { GNOMOD_TOML, VAULTFLOW_GNO_SOURCE } from "./realmSource";

export const REALM_PATH = "gno.land/r/gpolnft/vaultflow";
export const NETWORK_NAME = ONYX_NETWORK.name;
export const ONYX_RPC_URL = ONYX_NETWORK.rpcUrl;
export const EXPECTED_CHAIN_ID = ONYX_NETWORK.chainId;

export interface AdenaAccount {
  address: string;
  coins: string;
  chainId: string;
}

export interface TxResult {
  txHash: string;
  verified: boolean;
  blockHeight?: string;
}

declare global {
  interface Window {
    adena?: {
      AddEstablish: (name: string) => Promise<{ status: string; message?: string }>;
      GetAccount: () => Promise<{ status: string; data?: AdenaAccount; message?: string }>;
      SwitchNetwork?: (chainId: string) => Promise<{ status: string; message?: string }>;
      DoContract: (params: {
        messages: Array<{
          type: string;
          value: Record<string, unknown>;
        }>;
        gasFee?: number;
        gasWanted?: number;
        memo?: string;
      }) => Promise<{ status: string; data?: { hash?: string }; message?: string }>;
    };
  }
}

export function isAdenaInstalled(): boolean {
  return typeof window !== "undefined" && Boolean(window.adena);
}

export function parseUgnotBalance(coinsStr: string): number {
  if (!coinsStr) return 0;
  const match = coinsStr.match(/(\d+)ugnot/i);
  return match ? Number(match[1]) : 0;
}

export async function connectAdena(): Promise<AdenaAccount> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error(
      "Adena Wallet eklentisi bulunamadı. Gerçek Onyx Testnet işlemleri için Adena Wallet kurun."
    );
  }
  const establish = await window.adena.AddEstablish("VaultFlow");
  if (establish.status === "failure") {
    throw new Error(establish.message || "Adena bağlantısı kullanıcı tarafından reddedildi.");
  }
  const res = await window.adena.GetAccount();
  if (res.status !== "success" || !res.data || !res.data.address) {
    throw new Error(res.message || "Adena hesap bilgisi okunamadı.");
  }
  return res.data;
}

export async function verifyTxOnOnyx(txHash: string): Promise<{ verified: boolean; height?: string }> {
  if (!txHash) return { verified: false };
  const cleanHash = txHash.startsWith("0x") ? txHash : `0x${txHash}`;
  try {
    const res = await fetch(`${ONYX_RPC_URL}/tx?hash=${encodeURIComponent(cleanHash)}`, {
      cache: "no-store",
    });
    if (!res.ok) return { verified: false };
    const json = await res.json();
    const txResult = json?.result?.tx_result;
    if (txResult && (txResult.code === 0 || txResult.code === undefined)) {
      return { verified: true, height: json?.result?.height };
    }
    return { verified: false };
  } catch {
    return { verified: false };
  }
}

export async function executeRealmCall(params: {
  caller: string;
  func: string;
  args: string[];
  pkgPath: string;
  sendUgnot?: number;
  memo?: string;
}): Promise<TxResult> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error("Cüzdan bağlı değil. İşlem göndermek için Adena Wallet bağlayın.");
  }
  if (!params.caller || !params.caller.startsWith("g1")) {
    throw new Error("Geçerli bir Gno cüzdan adresi bağlı değil.");
  }
  if (!params.pkgPath || !params.pkgPath.startsWith("gno.land/r/")) {
    throw new Error("Geçerli bir Realm yolu (gno.land/r/...) belirtilmelidir.");
  }

  const acc = await window.adena.GetAccount();
  if (acc.data?.chainId && acc.data.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Yanlış ağ tespit edildi (${acc.data.chainId}). Lütfen Adena Wallet üzerinden "${EXPECTED_CHAIN_ID}" ağına geçin.`
    );
  }

  const send = params.sendUgnot && params.sendUgnot > 0 ? `${Math.round(params.sendUgnot)}ugnot` : "";
  const res = await window.adena.DoContract({
    messages: [
      {
        type: "/vm.m_call",
        value: {
          caller: params.caller,
          send,
          pkg_path: params.pkgPath,
          func: params.func,
          args: params.args,
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 5000000,
    memo: params.memo ?? "VaultFlow 2.0",
  });

  if (res.status !== "success" || !res.data?.hash) {
    throw new Error(res.message || "İşlem Adena Wallet tarafından reddedildi veya başarısız oldu.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    blockHeight: verification.height,
  };
}

export async function deployRealmViaAdena(params: {
  creator: string;
  pkgPath: string;
}): Promise<TxResult> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error("Tarayıcıdan deploy için Adena Wallet eklentisi gereklidir.");
  }

  const acc = await window.adena.GetAccount();
  if (acc.data?.chainId && acc.data.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Yanlış ağ (${acc.data.chainId}). Deploy için Adena Wallet'ı "${EXPECTED_CHAIN_ID}" ağına geçirin.`
    );
  }

  const gnomod = GNOMOD_TOML.replace(REALM_PATH, params.pkgPath);
  const res = await window.adena.DoContract({
    messages: [
      {
        type: "/vm.m_addpkg",
        value: {
          creator: params.creator,
          package: {
            name: "vaultflow",
            path: params.pkgPath,
            files: [
              { name: "gnomod.toml", body: gnomod },
              { name: "vaultflow.gno", body: VAULTFLOW_GNO_SOURCE },
            ],
          },
          deposit: "",
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 10000000,
    memo: "Deploy VaultFlow 2.0 Realm",
  });

  if (res.status !== "success" || !res.data?.hash) {
    throw new Error(res.message || "Realm deploy işlemi reddedildi veya başarısız oldu.");
  }

  const verification = await verifyTxOnOnyx(res.data.hash);
  return {
    txHash: res.data.hash,
    verified: verification.verified,
    blockHeight: verification.height,
  };
}

export async function queryOnyxRealmRender(realmPath: string): Promise<{
  connected: boolean;
  chainId?: string;
  height?: string;
  renderText?: string;
  error?: string;
}> {
  try {
    const statusRes = await fetch(`${ONYX_RPC_URL}/status`, { cache: "no-store" });
    if (!statusRes.ok) throw new Error(`RPC HTTP ${statusRes.status}`);
    const statusJson = await statusRes.json();
    const height = statusJson?.result?.sync_info?.latest_block_height;
    const chainId = statusJson?.result?.node_info?.network;

    const queryData = btoa(`${realmPath}:`);
    const hexData = Array.from(atob(queryData))
      .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
      .join("");
    const abciRes = await fetch(
      `${ONYX_RPC_URL}/abci_query?path=%22vm/qrender%22&data=0x${hexData}`,
      { cache: "no-store" }
    );
    const abciJson = await abciRes.json();
    const b64Val = abciJson?.result?.response?.ResponseBase?.Data;
    const renderText = b64Val ? atob(b64Val) : undefined;

    return { connected: true, chainId, height, renderText };
  } catch (err: unknown) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : "Onyx RPC erişilemiyor",
    };
  }
}
