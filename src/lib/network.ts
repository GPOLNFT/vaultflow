export type GnoNetworkId = "onyx-1" | "gnoland-1";

export const DEFAULT_REALM_NAME = "v6/vaultflow";
export const MAINNET_REALM_NAME = "vaultflow";

const ENV_REALM_PATH =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_DEFAULT_REALM_PATH
    ? process.env.NEXT_PUBLIC_DEFAULT_REALM_PATH.trim()
    : "";

const ENV_MAINNET_REALM_PATH =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_MAINNET_REALM_PATH
    ? process.env.NEXT_PUBLIC_MAINNET_REALM_PATH.trim()
    : "";

const ENV_DEFAULT_NETWORK =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "gnoland-1"
    ? "gnoland-1"
    : "onyx-1";

export const DEFAULT_NETWORK_ID: GnoNetworkId = ENV_DEFAULT_NETWORK;

export interface GnoNetworkConfig {
  name: string;
  shortName: string;
  chainId: GnoNetworkId;
  rpcUrl: string;
  rpcHost: string;
  proxyBaseUrl: string;
  gnowebUrl: string;
  faucetUrl: string;
  explorerUrl: string;
  defaultRealmPath: string;
  defaultRealmSubpath: string;
  denom: "ugnot";
  displayDenom: "GNOT";
  ugnotPerGnot: number;
  isMainnet: boolean;
}

export const GNO_NETWORKS: Record<GnoNetworkId, GnoNetworkConfig> = {
  "onyx-1": {
    name: "Gno.land Onyx Testnet",
    shortName: "Onyx Testnet",
    chainId: "onyx-1",
    rpcUrl: "https://rpc.onyx.testnets.gno.land:443",
    rpcHost: "rpc.onyx.testnets.gno.land",
    proxyBaseUrl: "/api/gno/onyx-1",
    gnowebUrl: "https://onyx.testnets.gno.land",
    faucetUrl: "https://onyx.testnets.gno.land/faucet",
    explorerUrl: "https://gnoscan.io/transactions/details?chainId=onyx-1",
    defaultRealmPath: ENV_REALM_PATH || "gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow",
    defaultRealmSubpath: DEFAULT_REALM_NAME,
    denom: "ugnot",
    displayDenom: "GNOT",
    ugnotPerGnot: 1_000_000,
    isMainnet: false,
  },
  "gnoland-1": {
    name: "Gno.land Mainnet",
    shortName: "Mainnet",
    chainId: "gnoland-1",
    rpcUrl: "https://rpc.gno.land:443",
    rpcHost: "rpc.gno.land",
    proxyBaseUrl: "/api/gno/gnoland-1",
    gnowebUrl: "https://gno.land",
    faucetUrl: "",
    explorerUrl: "https://gnoscan.io/transactions/details?chainId=gnoland-1",
    defaultRealmPath: ENV_MAINNET_REALM_PATH || "gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/vaultflow",
    defaultRealmSubpath: MAINNET_REALM_NAME,
    denom: "ugnot",
    displayDenom: "GNOT",
    ugnotPerGnot: 1_000_000,
    isMainnet: true,
  },
};

export const ONYX_NETWORK = GNO_NETWORKS["onyx-1"];

export function getNetworkConfig(networkId: GnoNetworkId = DEFAULT_NETWORK_ID): GnoNetworkConfig {
  return GNO_NETWORKS[networkId] ?? GNO_NETWORKS["onyx-1"];
}

export function buildUserRealmPath(address: string, networkId: GnoNetworkId = "onyx-1"): string {
  const cfg = getNetworkConfig(networkId);
  return `gno.land/r/${address.trim()}/${cfg.defaultRealmSubpath}`;
}

export function formatGnotFromUgnot(ugnot: number | string | bigint): string {
  try {
    let raw: bigint;
    if (typeof ugnot === "bigint") {
      raw = ugnot;
    } else if (typeof ugnot === "string") {
      const clean = ugnot.trim();
      if (!/^-?\d+$/.test(clean)) return "0";
      raw = BigInt(clean);
    } else {
      if (!Number.isFinite(ugnot)) return "0";
      raw = BigInt(Math.trunc(ugnot));
    }
    const neg = raw < BigInt(0);
    const abs = neg ? -raw : raw;
    const whole = abs / BigInt(1_000_000);
    const frac = (abs % BigInt(1_000_000)).toString().padStart(6, "0").replace(/0+$/, "");
    const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return `${neg ? "-" : ""}${wholeFormatted}${frac ? `.${frac}` : ""}`;
  } catch {
    return "0";
  }
}

export function getTxExplorerUrl(txHash: string, networkId: GnoNetworkId = "onyx-1"): string {
  const cfg = getNetworkConfig(networkId);
  return `${cfg.explorerUrl}&txhash=${encodeURIComponent(txHash)}`;
}

export function getRealmGnowebUrl(pkgPath: string, networkId: GnoNetworkId = "onyx-1"): string {
  const cfg = getNetworkConfig(networkId);
  const suffix = pkgPath.replace(/^gno\.land/, "");
  return `${cfg.gnowebUrl}${suffix.startsWith("/") ? suffix : `/${suffix}`}`;
}
