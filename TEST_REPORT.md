# VaultFlow 3.0 — Test Report

## Smart Contract Test Suite (`realm/vaultflow_test.gno`)
The following scenarios are implemented in `realm/vaultflow_test.gno`:
1. Insufficient `ugnot` sent on escrow creation (expected panic)
2. Zero milestone amount (expected panic)
3. Invalid/empty recipient address (expected panic)
4. Successful escrow creation with multiple milestones
5. Unauthorized milestone release by freelancer (expected panic)
6. Freelancer milestone submission + client release
7. Double release of the same milestone (expected panic)
8. Client cancel & refund of remaining balance
9. Double refund attempt (expected panic)
10. Dispute creation with reason + unauthorized arbiter ruling (expected panic)
11. Valid arbiter split ruling + double resolution attempt (expected panic)
12. Negative & oversized `deadlineDays` validation (expected panic)
13. Comma-safe `v2:` milestone labels & duplicate `SubmitMilestone` rejection (expected panic)
14. Empty dispute reason rejection (expected panic)
15. Full recipient dispute resolution renders `Resolved` status & sanitizes table pipes/newlines
16. Revenue split with bps sum != 10000 & duplicate recipient address (expected panic)
17. Revenue split with invalid recipient address (expected panic)
18. Overflow-safe `mulDivBps` verification + valid split distribution (`1001 ugnot` zero-dust)
19. `Render()` output verification (including `Escrow Milestones`, `Escrow Metadata`, `Split Recipients`)

## Frontend Unit Test Suite (`npm test`)
- Vitest tests in `src/lib/__tests__/vaultflow.test.ts` verify `parseGnotToUgnot`, `isValidGnoAddress`, `encodeMilestoneLabels`, `computeBpsSplit` (including sum != 10000 rejection and `MAX_SAFE_INTEGER` precision), `formatGnotFromUgnot`, and `parseRenderOutput` (valid + malformed inputs).

## Execution Status
- **Vitest (`npm test`):** Verified in CI and locally (`9/9` tests passing).
- **Onyx Testnet E2E (`gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow`):** Deployed at Block `#1717348`; `CreateEscrow`, `ReleaseMilestone`, `CreateSplit`, `DistributeSplit`, and `Render()` executed and verified on-chain.
- **Gno CLI (`gno test ./realm`):** Implemented in `realm/vaultflow_test.gno`; not executed in local/CI runners where `gno` CLI is not installed. Run `gno test ./realm` in a Gno toolchain environment to verify Go/Gno test execution directly.
- **CI & Production Build:** Automated via `.github/workflows/ci.yml` (`verify:sync`, `npm test`, `tsc --noEmit`, `npm run build`).
