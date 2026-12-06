import { GNOMOD_TOML, VAULTFLOW_GNO_SOURCE } from "./realmSource";

export const REALM_PATH = "gno.land/r/gpolnft/vaultflow";
export const NETWORK_NAME = "Onyx Testnet";
export const ONYX_RPC_URL = "https://rpc.onyx.gno.land:443";

export interface AdenaAccount {
  address: string;
  coins: string;
  chainId: string;
}

declare global {
  interface Window {
    adena?: {
      AddEstablish: (name: string) => Promise<{ status: string; message?: string }>;
      GetAccount: () => Promise<{ status: string; data?: AdenaAccount }>;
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

export async function connectAdena(): Promise<AdenaAccount> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error("Adena Wallet not detected. Install Adena extension to sign on Onyx Testnet.");
  }
  await window.adena.AddEstablish("VaultFlow");
  const res = await window.adena.GetAccount();
  if (res.status !== "success" || !res.data) {
    throw new Error("Failed to read Adena account.");
  }
  return res.data;
}

export async function executeRealmCall(params: {
  caller: string;
  func: string;
  args: string[];
  pkgPath?: string;
  sendUgnot?: number;
  memo?: string;
}): Promise<{ txHash: string; simulated: boolean }> {
  if (!isAdenaInstalled() || !window.adena) {
    await new Promise((r) => setTimeout(r, 450));
    const fakeHash =
      "0x" +
      Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    return { txHash: fakeHash, simulated: true };
  }

  const send = params.sendUgnot && params.sendUgnot > 0 ? `${params.sendUgnot}ugnot` : "";
  const res = await window.adena.DoContract({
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
    memo: params.memo ?? "VaultFlow v3 tx",
  });

  if (res.status !== "success") {
    throw new Error(res.message || "Transaction rejected by Adena Wallet");
  }

  return {
    txHash: res.data?.hash || "confirmed-on-onyx",
    simulated: false,
  };
}

export async function deployRealmViaAdena(params: {
  creator: string;
  pkgPath: string;
}): Promise<{ txHash: string }> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error("Adena Wallet extension is required to deploy directly from browser.");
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
    memo: "Deploy VaultFlow v3 Realm",
  });

  if (res.status !== "success") {
    throw new Error(res.message || "Realm deployment rejected by Adena Wallet");
  }

  return { txHash: res.data?.hash || "deployed-on-onyx" };
}

export async function queryOnyxRealmRender(realmPath = REALM_PATH): Promise<{
  connected: boolean;
  height?: string;
  renderText?: string;
  error?: string;
}> {
  try {
    const statusRes = await fetch(`${ONYX_RPC_URL}/status`, { cache: "no-store" });
    if (!statusRes.ok) throw new Error(`RPC HTTP ${statusRes.status}`);
    const statusJson = await statusRes.json();
    const height = statusJson?.result?.sync_info?.latest_block_height || "live";

    const queryData = btoa(`${realmPath}:`);
    const abciRes = await fetch(
      `${ONYX_RPC_URL}/abci_query?path=%22vm/qrender%22&data=0x${Array.from(atob(queryData))
        .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")}`,
      { cache: "no-store" }
    );
    const abciJson = await abciRes.json();
    const b64Val = abciJson?.result?.response?.ResponseBase?.Data;
    const renderText = b64Val ? atob(b64Val) : undefined;

    return { connected: true, height, renderText };
  } catch (err: unknown) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : "Unable to reach Onyx RPC",
    };
  }
}
