import { type NextRequest, NextResponse } from "next/server";
import { handleRpcGet, handleRpcPost, NO_STORE_HEADERS } from "@/lib/rpcProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NETWORK_ORIGINS: Record<string, { origin: string; label: string }> = {
  "onyx-1": { origin: "https://rpc.onyx.testnets.gno.land", label: "Onyx RPC" },
  "gnoland-1": { origin: "https://rpc.gno.land", label: "Gno.land Mainnet RPC" },
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ network: string; path: string[] }> }
) {
  const { network, path } = await context.params;
  const target = NETWORK_ORIGINS[network];
  if (!target) {
    return NextResponse.json({ error: "Unsupported Gno network." }, { status: 404, headers: NO_STORE_HEADERS });
  }
  return handleRpcGet(request, path, target.origin, target.label);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ network: string; path: string[] }> }
) {
  const { network, path } = await context.params;
  const target = NETWORK_ORIGINS[network];
  if (!target) {
    return NextResponse.json({ error: "Unsupported Gno network." }, { status: 404, headers: NO_STORE_HEADERS });
  }
  return handleRpcPost(request, path, target.origin, target.label);
}
