# Contributing to VaultFlow 3.0

Thank you for your interest in contributing to VaultFlow!

## Development Workflow
1. Fork and clone the repository:
   ```bash
   git clone https://github.com/GPOLNFT/vaultflow.git
   cd vaultflow
   npm ci
   ```
2. If you modify `realm/vaultflow.gno`, regenerate the synchronized TypeScript mirror before building:
   ```bash
   npm run sync:realm
   npm run verify:sync
   ```
3. Run all frontend checks before opening a pull request:
   ```bash
   npm test
   npx tsc --noEmit
   npm run build
   ```
4. If you have the Gno CLI installed locally, also run:
   ```bash
   gno test ./realm
   ```

## Guidelines
- Never commit private keys, mnemonics, or `.env*.local` files.
- Keep all on-chain state verifiable — do not add mock balances or simulated transaction hashes.
- Preserve existing `realm/vaultflow.gno` security invariants (origin call checks, overflow-safe BPS math, role separation, and bounded inputs).
