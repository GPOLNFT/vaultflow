# VaultFlow 2.0 — End-to-End Onyx Testnet Demo Guide

## Prerequisites
1. Install the **Adena Wallet** Chrome extension.
2. Switch Adena to **Gno.land Onyx Testnet (`onyx-1`)**.
3. Claim free test `GNOT` from `https://onyx.testnets.gno.land/faucet`.

## Step-by-Step Demo Flow
1. **Connect Wallet:** Open the live app and click **Connect Adena**. Verify your `g1...` address and real `GNOT` balance appear in the top bar.
2. **1-Click Deploy Realm:** Go to **Documentation**, click **Use My Wallet Path** (`gno.land/r/<your-address>/v5/vaultflow`) or enter your custom realm path, and click **Deploy Realm**. Approve in Adena.
3. **Create Escrow:** Go to **Create Escrow**, enter a project title, a valid `g1...` freelancer address, an optional `g1...` arbiter address, and milestone amounts in `GNOT`. Click **Lock GNOT & Create Escrow** and approve in Adena.
4. **Submit & Release Milestones:** Go to **My Escrows**, click **Refresh from Onyx**, submit work as the freelancer (**Submit Work**) or release individual milestones as the client (**Release #1**, **Release #2**, etc.). Verify the real transaction hash on `gnoscan.io`.
5. **Dispute & Arbiter Resolution:** Raise a dispute on an active escrow, then switch to the arbiter wallet in **Disputes** to execute the ruling.
6. **Atomic Revenue Split:** Go to **Revenue Split**, create a 2+ recipient split summing to 100%, and click **Distribute** with a real `GNOT` amount.
