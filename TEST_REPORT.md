# VaultFlow 2.0 — Test Report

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
12. Negative `deadlineDays` validation (expected panic)
13. Full recipient dispute resolution renders `Resolved` status & sanitizes table pipes/newlines
14. Revenue split with bps sum != 10000 (expected panic)
15. Revenue split with invalid recipient address (expected panic)
16. Valid split creation + odd-amount (`1001 ugnot`) zero-dust distribution
17. `Render()` output verification (including `Escrow Milestones`, `Escrow Metadata`, `Split Recipients`)

## Execution Status
- **Gno CLI (`gno test ./realm`):** Ready in repository; must be executed in an environment with `gno` CLI installed.
- **Next.js Production Build:** Triggered automatically on Vercel upon push to `main`.
