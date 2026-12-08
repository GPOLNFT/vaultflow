# VaultFlow 3.0 — On-Chain Escrow & Atomic Revenue Splitter on Gno.land

**Secure Escrow. Transparent Payments. On-Chain Trust.**

VaultFlow 3.0 is a non-custodial milestone escrow, arbiter dispute resolution, and atomic revenue splitting application built natively for **Gno.land Onyx Testnet (`onyx-1`)** using real **GNOT (`ugnot`)** and **Adena Wallet**.

- **Live App:** https://vaultflow-sepia.vercel.app
- **Repository:** https://github.com/GPOLNFT/vaultflow
- **Official Network Reference:** https://docs.gno.land/resources/gnoland-networks/
- **Network:** Gno.land Onyx Testnet (`onyx-1`)
- **RPC:** `https://rpc.onyx.testnets.gno.land:443`
- **Tx-Indexer:** `https://indexer.onyx.testnets.gno.land/graphql`
- **Explorer:** `https://gnoscan.io` (`onyx-1`)
- **Faucet:** `https://onyx.testnets.gno.land/faucet`
- **Default Realm Path:** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow` (configurable via `NEXT_PUBLIC_DEFAULT_REALM_PATH`)

## Core Features
- **Real GNOT Milestone Escrows:** Lock `ugnot` in a non-custodial Gno realm and release milestone payouts incrementally.
- **Arbiter Dispute Resolution:** Optional independent third-party arbiter can resolve disputed escrows once with basis-point precision (`0–10000` bps).
- **Timelock Auto-Release & Refund:** Deadline claim (`ClaimAfterDeadline`) and client refund (`CancelAndRefund`) with double-payout protection.
- **Atomic Revenue Splits:** Distribute incoming `ugnot` across multiple wallets summing to 100% with deterministic zero-dust remainder routing.
- **1-Click Browser Realm Deploy:** Deploy `realm/vaultflow.gno` directly from the browser via Adena Wallet (`/vm.m_addpkg`).
- **Automated Source Sync Check:** `npm run build` automatically verifies `realm/vaultflow.gno` matches `src/lib/realmSource.ts`.
- **Zero Fake Data:** No simulated hashes, no hardcoded analytics, no unsupported token placeholders.

## Local Setup
```bash
git clone https://github.com/GPOLNFT/vaultflow.git
cd vaultflow
npm install
npm run verify:sync
npm run dev
```

## Smart Contract Tests & Deployment

The frontend CI currently runs source-sync verification, Vitest, TypeScript, and the Next.js production build. Gno contract tests require the Gno CLI and are not claimed as CI-verified until a runner with the matching Gno toolchain is configured.
```bash
# Run Gno unit tests (requires gno CLI)
gno test ./realm

# Deploy via gnokey CLI (or use 1-Click Deploy in the UI)
gnokey maketx addpkg \
  --pkgpath "gno.land/r/<your-address>/v6/vaultflow" \
  --pkgdir "./realm" \
  --gas-fee 1000000ugnot \
  --gas-wanted 35000000 \
  --broadcast \
  --chainid onyx-1 \
  --remote https://rpc.onyx.testnets.gno.land:443 <your-key>
```
