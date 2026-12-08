import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RPC_ORIGIN = "https://rpc.onyx.testnets.gno.land";
const ALLOWED_ENDPOINTS = new Set(["status", "abci_query", "tx", "health"]);

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (path.length !== 1 || !ALLOWED_ENDPOINTS.has(path[0])) {
    return NextResponse.json({ error: "RPC endpoint is not allowed." }, { status: 404 });
  }

  const incoming = new URL(request.url);
  if (incoming.search.length > 100_000) {
    return NextResponse.json({ error: "RPC query is too large." }, { status: 413 });
  }

  const target = new URL(`${RPC_ORIGIN}/${path[0]}`);
  target.search = incoming.search;

  try {
    const upstream = await fetch(target, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { accept: "application/json" },
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") || "application/json",
        "cache-control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown upstream RPC error.";
    return NextResponse.json(
      { error: `Onyx RPC proxy failed: ${message}` },
      { status: 502, headers: { "cache-control": "no-store, max-age=0" } }
    );
  }
}
