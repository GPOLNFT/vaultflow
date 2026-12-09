import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RPC_ORIGIN = "https://rpc.onyx.testnets.gno.land";
const ALLOWED_ENDPOINTS = new Set(["status", "abci_query", "tx", "health"]);
const ALLOWED_ABCI_PATHS = new Set(["vm/qrender", "vm/qeval"]);

async function fetchUpstream(target: URL): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const upstream = await fetch(target.toString(), {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
        headers: { accept: "application/json" },
      });
      if (upstream.status >= 500 && attempt === 0) {
        continue;
      }
      return upstream;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Upstream RPC unreachable.");
}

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
  if (path[0] === "abci_query") {
    const rawPath = (incoming.searchParams.get("path") || "").trim();
    const cleanAbciPath = rawPath.replace(/^(%22|")+|(%22|")+$/g, "");
    if (!ALLOWED_ABCI_PATHS.has(cleanAbciPath)) {
      return NextResponse.json({ error: "ABCI query path is not allowed." }, { status: 400 });
    }
    const dataParam = (incoming.searchParams.get("data") || "").trim();
    target.searchParams.set("path", cleanAbciPath);
    if (dataParam) target.searchParams.set("data", dataParam);
  } else if (path[0] === "tx") {
    const hashParam = (incoming.searchParams.get("hash") || "").trim();
    if (!hashParam) {
      return NextResponse.json({ error: "Missing transaction hash." }, { status: 400 });
    }
    target.searchParams.set("hash", hashParam);
  }

  try {
    const upstream = await fetchUpstream(target);
    const bodyText = await upstream.text();
    return new NextResponse(bodyText, {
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
