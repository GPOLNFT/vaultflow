# VaultFlow 3.0 — Architecture

## High-Level Overview
VaultFlow 3.0 follows a **single-source-of-truth, non-custodial** architecture with a lightweight same-origin RPC proxy:

1. **On-Chain Realm (`realm/vaultflow.gno` — `v6/vaultflow`)**
   - State stored in deterministic `avl.Tree` structures (`escrows`, `splits`).
   - Funds held directly by the realm address via `chain/banker` (`BankerTypeRealmSend`).
   - Overflow-safe `mulDivBps` payouts, `v2:` comma-safe milestone encoding, strict `Funded -> Submitted` transitions, and bounded inputs.
   - Exposes `GetStats()` and `Render(path string)` for direct read-only queries.
2. **Synchronized Browser Source (`src/lib/realmSource.ts`)**
   - Byte-for-byte mirror of `realm/vaultflow.gno` for 1-click browser deployment via Adena `/vm.m_addpkg`.
3. **Same-Origin Onyx RPC Proxy (`src/app/api/onyx/[...path]/route.ts`)**
   - Allowlisted read-only proxy (`status`, `abci_query`, `tx`, `health`) targeting `https://rpc.onyx.testnets.gno.land` with `10s` timeout and `no-store` caching, avoiding browser CORS issues without storing secrets.
4. **Centralized Network & Math Layer (`src/lib/network.ts`, `src/lib/validators.ts`)**
   - Single source for `onyx-1` Chain ID, RPC, Faucet, gnoweb, and `gnoscan.io` Explorer URLs.
   - `BigInt`-safe `formatGnotFromUgnot` and `computeBpsSplit` (enforcing `sum(bps) == 10000` and `>= 2` recipients).
5. **Adena Wallet & Verification Layer (`src/lib/adena.ts`)**
   - Strict `chainId === "onyx-1"` guard and `changedAccount` / `changedNetwork` listeners.
   - Polls `/api/onyx/tx?hash=...` and inspects on-chain `tx_result` errors (`Confirmed` / `Pending` / `Failed`).
6. **Modular Frontend (`src/app/page.tsx`, `src/components/*`)**
   - `NetworkDiagnostics`, 3-step `CreateEscrowWizard`, `EscrowList` (timeline + shareable `?escrow=<id>`), `RevenueSplitPanel` (SVG donut chart + live preview), `DisputesPanel`, and `TxReceiptModal`.
