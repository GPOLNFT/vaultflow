export const ONYX_NETWORK = {
  name: "Gno.land Onyx Testnet",
  chainId: "onyx-1",
  rpcUrl: "https://rpc.onyx.testnets.gno.land:443",
  gnowebUrl: "https://onyx.testnets.gno.land",
  faucetUrl: "https://onyx.testnets.gno.land/faucet",
  explorerUrl: "https://gnoscan.io/transactions/details?chainId=onyx-1",
  defaultRealmPath: "gno.land/r/gpolnft/v4/vaultflow",
  denom: "ugnot",
  displayDenom: "GNOT",
  ugnotPerGnot: 1_000_000,
} as const;

export const DEFAULT_REALM_NAME = "v4/vaultflow";

export function buildUserRealmPath(address: string): string {
  return `gno.land/r/${address.trim()}/${DEFAULT_REALM_NAME}`;
}

export function formatGnotFromUgnot(ugnot: number | string): string {
  const raw = typeof ugnot === "string" ? Number(ugnot) : ugnot;
  if (!Number.isFinite(raw)) return "0";
  const gnot = raw / ONYX_NETWORK.ugnotPerGnot;
  return gnot.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

export function getTxExplorerUrl(txHash: string): string {
  return `${ONYX_NETWORK.explorerUrl}&txhash=${encodeURIComponent(txHash)}`;
}
