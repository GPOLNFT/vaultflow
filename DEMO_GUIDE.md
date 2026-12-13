# VaultFlow 3.0 — End-to-End Onyx Testnet Demo Guide

- **Official Demo Video:** https://www.youtube.com/watch?v=PMt8C9Qi8qM
- **DoraHacks BUIDL:** https://dorahacks.io/build/54332

## Prerequisites
1. Install the **Adena Wallet** Chrome extension.
2. Switch Adena and the top-bar network selector in VaultFlow to **Onyx Testnet (`onyx-1`)** (or **Mainnet (`gnoland-1`)** once deployed).
3. For testnet trials, claim free test `GNOT` from `https://onyx.testnets.gno.land/faucet`.

## Step-by-Step Demo Flow
1. **Connect Wallet & Verify Diagnostics:** Open `https://vaultflow-sepia.vercel.app`, check **Network Diagnostics** (`LIVE ON-CHAIN`, `onyx-1`, active block height, `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow`), and click **Connect Adena**.
2. **Optional 1-Click Deploy Realm:** Go to **Documentation**, click **Use My Wallet Path** (`gno.land/r/<your-address>/v6/vaultflow`), and click **Deploy Realm**. Approve in Adena (`gasWanted: 35000000`).
3. **Create Escrow (3-Step Wizard):** Go to **Create Escrow**, complete **Project Details** -> **Milestone Setup** -> **Review & Lock Funds** with a valid `g1...` freelancer address and optional `g1...` arbiter. Click **Lock GNOT & Create Escrow** and approve in Adena.
4. **Submit & Release Milestones:** Go to **My Escrows**, click **Refresh from Onyx**, submit work as the freelancer (**Submit Work**) or release individual milestones as the client (**Release #1**, **Release #2**, etc.). Open the **Transaction Receipt** modal or click `gnoscan.io` to verify on-chain.
5. **Dispute & Arbiter Resolution:** Raise a dispute on an active escrow with an arbiter (requires a non-empty reason), then switch to the arbiter wallet in **Disputes** to execute the split ruling.
6. **Atomic Revenue Split:** Go to **Revenue Split**, add 2–20 unique recipients summing to `100%` (`10000 bps`), preview the live SVG donut chart and `ugnot` distribution, create the split, and click **Distribute** with a real `GNOT` amount.

## 90-Second DoraHacks Demo Video Outline
1. **0:00–0:15 — Problem & Live Dashboard:** Open `https://vaultflow-sepia.vercel.app`, highlight `LIVE ON-CHAIN`, real GNOT volume, Network Diagnostics, and `onyx-1` / `gnoland-1` support.
2. **0:15–0:35 — Connect Adena & Create Escrow:** Connect Adena Wallet, walk through the 3-step Create Escrow wizard (milestones + deadline + arbiter), sign `CreateEscrow`, and show the Transaction Receipt modal.
3. **0:35–0:55 — Submit & Release Milestone:** Open **My Escrows**, show the milestone timeline, execute `SubmitMilestone` / `ReleaseMilestone`, and verify the live `gnoscan.io` link.
4. **0:55–1:15 — Arbiter Dispute & Revenue Split:** Show the **Disputes** slider (`0–10000` bps) and **Revenue Split** live SVG chart with atomic `DistributeSplit`.
5. **1:15–1:30 — On-Chain `gnoweb` Proof:** Open `gno.land/r/.../vaultflow` in `gnoweb` to prove state and Markdown `Render()` live natively on Gno.land.
