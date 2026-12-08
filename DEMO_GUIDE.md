# VaultFlow 3.0 — End-to-End Onyx Testnet Demo Guide

## Prerequisites
1. Install the **Adena Wallet** Chrome extension.
2. Switch Adena to **Gno.land Onyx Testnet (`onyx-1`)**.
3. Claim free test `GNOT` from `https://onyx.testnets.gno.land/faucet`.

## Step-by-Step Demo Flow
1. **Connect Wallet & Verify Diagnostics:** Open `https://vaultflow-sepia.vercel.app`, check **Network Diagnostics** (`LIVE ON-CHAIN`, `onyx-1`, active block height, `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow`), and click **Connect Adena**.
2. **Optional 1-Click Deploy Realm:** Go to **Documentation**, click **Use My Wallet Path** (`gno.land/r/<your-address>/v6/vaultflow`), and click **Deploy Realm**. Approve in Adena (`gasWanted: 35000000`).
3. **Create Escrow (3-Step Wizard):** Go to **Create Escrow**, complete **Project Details** -> **Milestone Setup** -> **Review & Lock Funds** with a valid `g1...` freelancer address and optional `g1...` arbiter. Click **Lock GNOT & Create Escrow** and approve in Adena.
4. **Submit & Release Milestones:** Go to **My Escrows**, click **Refresh from Onyx**, submit work as the freelancer (**Submit Work**) or release individual milestones as the client (**Release #1**, **Release #2**, etc.). Open the **Transaction Receipt** modal or click `gnoscan.io` to verify on-chain.
5. **Dispute & Arbiter Resolution:** Raise a dispute on an active escrow with an arbiter (requires a non-empty reason), then switch to the arbiter wallet in **Disputes** to execute the split ruling.
6. **Atomic Revenue Split:** Go to **Revenue Split**, add 2–20 unique recipients summing to `100%` (`10000 bps`), preview the live SVG donut chart and `ugnot` distribution, create the split, and click **Distribute** with a real `GNOT` amount.
