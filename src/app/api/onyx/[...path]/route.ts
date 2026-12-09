import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RPC_ORIGIN = "https://rpc.onyx.testnets.gno.land";
const ALLOWED_ENDPOINTS = new Set(["status", "abci_query", "tx", "health"]);
const ALLOWED_ABCI_PATHS = new Set(["vm/qrender", "vm/qeval"]);

const NO_STORE_HEADERS = {
  "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
};

async function fetchUpstream(url: string, init: RequestInit): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const upstream = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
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

function hexOrTextToBase64(dataParam: string): string {
  if (dataParam.startsWith("0x")) {
    return Buffer.from(dataParam.slice(2), "hex").toString("base64");
  }
  return Buffer.from(dataParam, "utf8").toString("base64");
}

async function runAbciJsonRpc(abciPath: string, dataBase64: string): Promise<Response> {
  const upstream = await fetchUpstream(`${RPC_ORIGIN}/`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "1",
      method: "abci_query",
      params: {
        path: abciPath,
        data: dataBase64,
      },
    }),
  });
  const bodyText = await upstream.text();
  return new NextResponse(bodyText, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json",
      ...NO_STORE_HEADERS,
    },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (path.length !== 1 || !ALLOWED_ENDPOINTS.has(path[0])) {
    return NextResponse.json({ error: "RPC endpoint is not allowed." }, { status: 404, headers: NO_STORE_HEADERS });
  }

  const searchParams = request.nextUrl.searchParams;
  if (request.nextUrl.search.length > 100_000) {
    return NextResponse.json({ error: "RPC query is too large." }, { status: 413, headers: NO_STORE_HEADERS });
  }

  try {
    if (path[0] === "abci_query") {
      const rawPath = (searchParams.get("path") || "").trim();
      const cleanAbciPath = rawPath.replace(/^(%22|")+|(%22|")+$/g, "");
      if (!ALLOWED_ABCI_PATHS.has(cleanAbciPath)) {
        return NextResponse.json({ error: "ABCI query path is not allowed." }, { status: 400, headers: NO_STORE_HEADERS });
      }
      const dataParam = (searchParams.get("data") || "").trim();
      if (!dataParam) {
        return NextResponse.json({ error: "Missing ABCI data payload." }, { status: 400, headers: NO_STORE_HEADERS });
      }
      return await runAbciJsonRpc(cleanAbciPath, hexOrTextToBase64(dataParam));
    }

    const target = new URL(`${RPC_ORIGIN}/${path[0]}`);
    if (path[0] === "tx") {
      const hashParam = (searchParams.get("hash") || "").trim();
      if (!hashParam) {
        return NextResponse.json({ error: "Missing transaction hash." }, { status: 400, headers: NO_STORE_HEADERS });
      }
      target.searchParams.set("hash", hashParam);
    }

    const upstream = await fetchUpstream(target.toString(), {
      method: "GET",
      headers: { accept: "application/json" },
    });
    const bodyText = await upstream.text();
    return new NextResponse(bodyText, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") || "application/json",
        ...NO_STORE_HEADERS,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown upstream RPC error.";
    return NextResponse.json(
      { error: `Onyx RPC proxy failed: ${message}` },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (path.length !== 1 || path[0] !== "abci_query") {
    return NextResponse.json({ error: "RPC endpoint is not allowed." }, { status: 404, headers: NO_STORE_HEADERS });
  }

  try {
    const body = (await request.json()) as { path?: string; query?: string; dataHex?: string };
    const cleanAbciPath = (body?.path || "").trim().replace(/^"+|"+$/g, "");
    if (!ALLOWED_ABCI_PATHS.has(cleanAbciPath)) {
      return NextResponse.json({ error: "ABCI query path is not allowed." }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const payload = body?.dataHex
      ? hexOrTextToBase64(body.dataHex.trim())
      : Buffer.from(body?.query || "", "utf8").toString("base64");
    if (!payload) {
      return NextResponse.json({ error: "Missing ABCI query payload." }, { status: 400, headers: NO_STORE_HEADERS });
    }
    return await runAbciJsonRpc(cleanAbciPath, payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid ABCI proxy request.";
    return NextResponse.json(
      { error: `Onyx RPC proxy failed: ${message}` },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}
