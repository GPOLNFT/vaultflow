# VaultFlow 2.0 — Architecture

## High-Level Overview
VaultFlow 2.0 follows a strict **single-source-of-truth, zero-backend, non-custodial** architecture:

1. **On-Chain Realm (`realm/vaultflow.gno`)**
   - State stored in deterministic `avl.Tree` structures (`escrows`, `splits`).
   - Funds held directly by the realm address via `chain/banker` (`BankerTypeRealmSend`).
   - Exposes `GetStats()` and `Render(path string)` for direct read-only queries.
2. **Synchronized Browser Source (`src/lib/realmSource.ts`)**
   - Byte-for-byte mirror of `realm/vaultflow.gno` for 1-click browser deployment via Adena `/vm.m_addpkg`.
3. **Centralized Network Config (`src/lib/network.ts`)**
   - Single source for `onyx-1` Chain ID, RPC (`https://rpc.onyx.testnets.gno.land:443`), Faucet, and Gnoscope Explorer URLs.
4. **Adena Wallet & RPC Layer (`src/lib/adena.ts`)**
   - Enforces wallet connection and `onyx-1` chain check before signing.
   - Verifies transaction hashes against `/tx?hash=...` on Onyx RPC.
   - Queries live realm state via `/abci_query?path="vm/qrender"`.
5. **Frontend (`src/app/page.tsx`)**
   - Institutional dark-navy sidebar UI displaying only verified on-chain state and real session transactions.
