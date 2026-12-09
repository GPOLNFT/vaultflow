# VaultFlow 3.0 — On-Chain Escrow & Atomic Revenue Splitter on Gno.land

**Secure Escrow. Transparent Payments. On-Chain Trust.**

VaultFlow 3.0 is a non-custodial milestone escrow, arbiter dispute resolution, and atomic revenue splitting application built natively for **Gno.land Onyx Testnet (`onyx-1`)** using real **GNOT (`ugnot`)** and **Adena Wallet**.

- **Live App:** https://vaultflow-sepia.vercel.app
- **Repository:** https://github.com/GPOLNFT/vaultflow
- **Official Network Reference:** https://docs.gno.land/resources/gnoland-networks/
- **Network:** Gno.land Onyx Testnet (`onyx-1`)
- **RPC:** `https://rpc.onyx.testnets.gno.land:443` (served via same-origin `/api/onyx/*` proxy)
- **Tx-Indexer:** `https://indexer.onyx.testnets.gno.land/graphql`
- **Explorer:** `https://gnoscan.io` (`onyx-1`)
- **Faucet:** `https://onyx.testnets.gno.land/faucet`
- **Live Production Realm (`v6`):** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow` ([View in gnoweb](https://onyx.testnets.gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow))

---

## Architecture

![VaultFlow 3.0 Architecture](./docs/architecture.svg)

```mermaid
flowchart LR
  U["User / Freelancer / Arbiter"] --> UI["Next.js 15 Frontend"]
  UI -->|"Sign m_call / m_addpkg (onyx-1)"| AD["Adena Wallet"]
  UI -->|"GET /api/onyx/*"| PX["Same-Origin RPC Proxy"]
  AD -->|"Broadcast Tx"| RPC["Onyx RPC (onyx-1)"]
  PX -->|"status / abci_query / tx"| RPC
  RPC --> RL["Gno Realm (v6/vaultflow)"]
  RL -->|"BankerTypeRealmSend"| GN["ugnot Custody & Payouts"]
  RL -->|"Render() & GetStats()"| PX
```

## How VaultFlow Works (4 Steps)
1. **Create & Lock GNOT:** The client defines project details, optional deadline, optional independent arbiter, and up to 20 milestones via the 3-step wizard, locking exact `ugnot` directly in the realm.
2. **Submit & Release Milestones:** The freelancer marks a `Funded` milestone as `Submitted` (`SubmitMilestone`), and the client incrementally releases milestone payouts (`ReleaseMilestone`) directly to the freelancer.
3. **Dispute & Timelock Protection:** Either party can raise a dispute with a required reason (`RaiseDispute`) for the independent arbiter to settle once with basis-point precision (`ResolveDispute`, `0–10000` bps). If a deadline expires without dispute, the freelancer can claim remaining funds (`ClaimAfterDeadline`), or the client can cancel unreleased funds (`CancelAndRefund`).
4. **Atomic Revenue Splits:** Teams define 2–20 unique wallet shares totaling `100%` (`10000` bps) and distribute incoming `ugnot` atomically (`DistributeSplit`) with deterministic zero-dust remainder routing to recipient `#0`.

## Why Gno.land (vs. Web2 & EVM Escrows)?
Traditional escrow platforms (Escrow.com, Upwork) charge high platform fees (5%–20%), hold custodial funds, and opaque dispute processes. EVM escrow contracts require external indexing/ABIs just to render human-readable state. On **Gno.land**, VaultFlow writes deterministic Go-like smart contracts where **both financial custody (`chain/banker`) and verifiable Markdown state (`Render()`) live natively on-chain**, enabling zero-fee, auditable escrows that any browser or `gnoweb` node can inspect directly without off-chain databases.

---

## Core Features
- **Real GNOT Milestone Escrows:** Lock native `ugnot` in a non-custodial Gno realm and release milestone payouts incrementally.
- **Arbiter Dispute Resolution:** Independent third-party arbiter settles disputed escrows once with overflow-safe basis-point precision (`mulDivBps`).
- **Timelock Auto-Release & Refund:** Deadline claim (`ClaimAfterDeadline`) and client refund (`CancelAndRefund`) with double-payout protection.
- **Atomic Revenue Splits:** Distribute incoming `ugnot` across 2–20 unique wallets summing to `10000` bps with live SVG donut preview and zero-dust remainder routing.
- **1-Click Browser Realm Deploy:** Deploy `realm/vaultflow.gno` directly from the browser via Adena Wallet (`/vm.m_addpkg`).
- **Automated Source Sync Check:** `npm run build` verifies `realm/vaultflow.gno` matches `src/lib/realmSource.ts` byte-for-byte.
- **Zero Fake Data:** Strict separation of `LIVE ON-CHAIN` realm queries, `RPC ERROR` states, and `LOCAL HISTORY (THIS BROWSER)` receipts.

---

## Known Limitations & Security Assumptions
- **Testnet & Unaudited Status:** VaultFlow 3.0 is deployed on **Gno.land Onyx Testnet (`onyx-1`)** for hackathon demonstration and has **not** undergone a formal third-party security audit. Do not use with mainnet or real-value assets.
- **Arbiter Trust Model:** When an arbiter is configured, both parties trust that independent third-party address to execute a fair `0–10000` bps split if a dispute is raised. If no arbiter is set, disputes cannot be opened (client can still `CancelAndRefund`, or freelancer can `ClaimAfterDeadline` after deadline expiry).
- **On-Chain Time Dependency:** `ClaimAfterDeadline` relies on Gno block `time.Now().Unix()` (`deadlineDays` capped at `3650` days).
- **Browser Transaction History Scope:** The **Transaction History** tab persists transactions signed in the current browser (`localStorage`) and verifies each hash via `/api/onyx/tx`; it is explicitly labeled `LOCAL HISTORY (THIS BROWSER)` rather than a full-chain wallet indexer.
- **Gno CLI Verification Scope:** Executed locally with Gno `v1.8.1` (`gno test -v ./gno.land/r/gpolnft/vaultflow/...` in a `gnowork.toml` workspace): **`19/19` passing (`1.46s`)** — `2/2` unit suites (`TestEscrowLifecycleAndBalances`, `TestRevenueSplitAndDustSafety` in `realm/vaultflow_test.gno`) and `17/17` security `filetest`s (`realm/filetests/z_01..z_17_filetest.gno`). GitHub's Node CI runner executes `verify:sync`, `npm test`, `tsc --noEmit`, and `npm run build` without a Gno toolchain; full Gno test output is recorded in [TEST_REPORT.md](./TEST_REPORT.md).

---

## Local Setup & Testing
```bash
git clone https://github.com/GPOLNFT/vaultflow.git
cd vaultflow
npm ci
npm run verify:sync
npm test
npx tsc --noEmit
npm run build
npm run dev
```

### Getting Testnet GNOT & Running a Live Demo
1. Install [Adena Wallet](https://www.adena.app/) and switch the network to **Onyx Testnet (`onyx-1`)**.
2. Claim free test `GNOT` at `https://onyx.testnets.gno.land/faucet`.
3. Open `https://vaultflow-sepia.vercel.app`, click **Connect Adena**, and test **Create Escrow**, **My Escrows**, **Disputes**, or **Revenue Split**.

### Smart Contract Tests & CLI Deployment
```bash
# Run Gno unit tests + 17 security filetests inside a Gno v1.8.1 gnowork.toml workspace
# (copy realm/*.gno and realm/filetests/* into examples/gno.land/r/gpolnft/vaultflow)
gno test -v ./gno.land/r/gpolnft/vaultflow/...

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

---

## License & Contributing
- Licensed under the [MIT License](./LICENSE).
- Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md).
