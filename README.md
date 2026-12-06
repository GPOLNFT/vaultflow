# VaultFlow — On-Chain Milestone Escrow & Instant Revenue Splitter

**VaultFlow** is a non-custodial treasury primitive built for **Gno.land (Onyx Testnet)** as part of the Gnome Tavern Hackathon. It solves two everyday problems for Web3 teams, DAOs, and freelancers:

1. **Milestone Escrows:** Lock `ugnot` into a transparent on-chain realm and release funds milestone-by-milestone as work is delivered—with built-in client refund protection for unreleased milestones.
2. **Instant Revenue Splits:** Define multi-recipient basis-point splits (summing to 10,000 bps = 100%) and distribute incoming `ugnot` atomically in a single transaction with zero trapped dust.

## Architecture

- **`realm/vaultflow.gno`** — Pure, auditable Gno v1.6 realm using `chain/banker`, `chain/runtime`, `gno.land/p/nt/avl/v0`, and `gno.land/p/nt/ufmt/v0`. Includes a full on-chain `Render(path string) string` dashboard.
- **`realm/vaultflow_test.gno`** — Unit tests covering split creation, escrow funding, milestone release, and cancellation refunds.
- **`src/`** — Production Next.js 15 + Tailwind CSS web application with **Adena Wallet** integration (`window.adena.DoContract`) and an Interactive Preview Mode.

## Testing & Deploying the Realm (Onyx Testnet)

```bash
# 1. Run unit tests locally
cd realm
gno test -v .

# 2. Deploy to Gno.land Onyx Testnet
gnokey maketx addpkg \
  --pkgpath "gno.land/r/gpolnft/vaultflow" \
  --pkgdir "./realm" \
  --gas-fee 1000000ugnot \
  --gas-wanted 5000000 \
  --broadcast \
  --chainid onyx \
  --remote https://rpc.onyx.gno.land:443 \
  <your-key>
```

## Running the Frontend Locally

```bash
npm install
npm run dev
```

## License

MIT
