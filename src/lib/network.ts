export const DEFAULT_REALM_NAME = "v6/vaultflow";

const ENV_REALM_PATH =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_DEFAULT_REALM_PATH
    ? process.env.NEXT_PUBLIC_DEFAULT_REALM_PATH.trim()
    : "";

export const ONYX_NETWORK = {
  name: "Gno.land Onyx Testnet",
  chainId: "onyx-1",
  rpcUrl: "https://rpc.onyx.testnets.gno.land:443",
  gnowebUrl: "https://onyx.testnets.gno.land",
  faucetUrl: "https://onyx.testnets.gno.land/faucet",
  explorerUrl: "https://gnoscan.io/transactions/details?chainId=onyx-1",
  defaultRealmPath: ENV_REALM_PATH || "gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow",
  denom: "ugnot",
  displayDenom: "GNOT",
  ugnotPerGnot: 1_000_000,
} as const;

export function buildUserRealmPath(address: string): string {
  return `gno.land/r/${address.trim()}/${DEFAULT_REALM_NAME}`;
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

export function getTxExplorerUrl(txHash: string): string {
  return `${ONYX_NETWORK.explorerUrl}&txhash=${encodeURIComponent(txHash)}`;
}

export function getRealmGnowebUrl(pkgPath: string): string {
  const suffix = pkgPath.replace(/^gno\.land/, "");
  return `${ONYX_NETWORK.gnowebUrl}${suffix.startsWith("/") ? suffix : `/${suffix}`}`;
}
