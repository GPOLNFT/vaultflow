import { type NextRequest } from "next/server";
import { handleRpcGet, handleRpcPost } from "@/lib/rpcProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ONYX_RPC_ORIGIN = "https://rpc.onyx.testnets.gno.land";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return handleRpcGet(request, path, ONYX_RPC_ORIGIN, "Onyx RPC");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return handleRpcPost(request, path, ONYX_RPC_ORIGIN, "Onyx RPC");
}
