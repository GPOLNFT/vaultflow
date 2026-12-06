export const REALM_PATH = "gno.land/r/gpolnft/vaultflow";
export const NETWORK_NAME = "Onyx Testnet";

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
          value: {
            caller: string;
            send: string;
            pkg_path: string;
            func: string;
            args: string[];
          };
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
    throw new Error("Adena Wallet not detected. Switched to Interactive Demo Mode.");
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
  sendUgnot?: number;
  memo?: string;
}): Promise<{ txHash: string; simulated: boolean }> {
  if (!isAdenaInstalled() || !window.adena) {
    // Graceful interactive simulation when Adena is not installed
    await new Promise((r) => setTimeout(r, 550));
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
          pkg_path: REALM_PATH,
          func: params.func,
          args: params.args,
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 5000000,
    memo: params.memo ?? "VaultFlow tx",
  });

  if (res.status !== "success") {
    throw new Error(res.message || "Transaction rejected by Adena Wallet");
  }

  return {
    txHash: res.data?.hash || "confirmed-on-onyx",
    simulated: false,
  };
}
