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

## Gno Smart Contract Test Suite (`gno test` on `v1.8.1`)
- **Unit & Accounting Tests (`realm/vaultflow_test.gno`):** `TestEscrowLifecycleAndBalances`, `TestRevenueSplitAndDustSafety` (`2/2 PASS`)
- **Security & Revert `filetest`s (`realm/filetests/z_01` – `z_17`):** `17/17 PASS` covering insufficient funds, overflow total, zero amount, invalid recipient, oversized deadline, unauthorized release, double release, duplicate submit, double refund, empty dispute reason, unauthorized arbiter, invalid arbiter BPS, double resolve, claim before deadline, split bad BPS sum, duplicate split address, and non-user origin call rejection.

```text
=== RUN   TestEscrowLifecycleAndBalances
--- PASS: TestEscrowLifecycleAndBalances (0.01s)
--- GAS:  34396045
=== RUN   TestRevenueSplitAndDustSafety
--- PASS: TestRevenueSplitAndDustSafety (0.01s)
--- GAS:  36791059
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_01_insufficient_funds_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_01_insufficient_funds_filetest.gno (elapsed: 0.04s, gas: 7514337)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_02_overflow_total_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_02_overflow_total_filetest.gno (elapsed: 0.03s, gas: 7145312)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_03_zero_amount_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_03_zero_amount_filetest.gno (elapsed: 0.02s, gas: 6492779)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_04_invalid_recipient_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_04_invalid_recipient_filetest.gno (elapsed: 0.02s, gas: 4394359)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_05_oversized_deadline_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_05_oversized_deadline_filetest.gno (elapsed: 0.03s, gas: 6681813)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_06_unauthorized_release_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_06_unauthorized_release_filetest.gno (elapsed: 0.03s, gas: 7198161, storage: gno.land/r/gpolnft/vaultflow:+3955b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_07_double_release_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_07_double_release_filetest.gno (elapsed: 0.03s, gas: 7225035, storage: gno.land/r/gpolnft/vaultflow:+3997b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_08_duplicate_submit_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_08_duplicate_submit_filetest.gno (elapsed: 0.13s, gas: 7295730, storage: gno.land/r/gpolnft/vaultflow:+3993b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_09_double_refund_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_09_double_refund_filetest.gno (elapsed: 0.04s, gas: 7210189, storage: gno.land/r/gpolnft/vaultflow:+3992b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_10_empty_dispute_reason_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_10_empty_dispute_reason_filetest.gno (elapsed: 0.02s, gas: 6999697, storage: gno.land/r/gpolnft/vaultflow:+3955b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_11_unauthorized_arbiter_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_11_unauthorized_arbiter_filetest.gno (elapsed: 0.03s, gas: 9027175, storage: gno.land/r/gpolnft/vaultflow:+4026b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_12_invalid_arbiter_bps_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_12_invalid_arbiter_bps_filetest.gno (elapsed: 0.03s, gas: 7307860, storage: gno.land/r/gpolnft/vaultflow:+4026b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_13_double_resolve_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_13_double_resolve_filetest.gno (elapsed: 0.03s, gas: 7588078, storage: gno.land/r/gpolnft/vaultflow:+4026b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_14_claim_before_deadline_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_14_claim_before_deadline_filetest.gno (elapsed: 0.03s, gas: 7179548, storage: gno.land/r/gpolnft/vaultflow:+3955b)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_15_split_bad_bps_sum_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_15_split_bad_bps_sum_filetest.gno (elapsed: 0.02s, gas: 8000475)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_16_split_duplicate_addr_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_16_split_duplicate_addr_filetest.gno (elapsed: 0.04s, gas: 5399940)
=== RUN   .\gno.land\r\gpolnft\vaultflow/z_17_non_user_call_rejected_filetest.gno
--- PASS: .\gno.land\r\gpolnft\vaultflow/z_17_non_user_call_rejected_filetest.gno (elapsed: 0.02s, gas: 4416380)
ok      .\gno.land\r\gpolnft\vaultflow 	1.46s
```

## Execution Status
- **Vitest (`npm test`):** Verified in CI and locally (`9/9` tests passing).
- **Onyx Testnet E2E (`gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow`):** Deployed at Block `#1717348`; `CreateEscrow`, `ReleaseMilestone`, `CreateSplit`, `DistributeSplit`, and `Render()` executed and verified on-chain.
- **Gno CLI (`gno test` on `v1.8.1`):** Executed locally via Gno `v1.8.1` (`gnowork.toml` workspace resolution with `-root-dir`) against `realm/vaultflow.gno`, `realm/vaultflow_test.gno`, and `realm/filetests/z_01..z_17_filetest.gno`: **`19/19 PASS` in `1.46s`** (`2/2` unit suites + `17/17` filetests; 0 build errors, 0 test errors). Node-only GitHub Actions CI does not install the Gno CLI toolchain.
- **CI & Production Build:** Automated via `.github/workflows/ci.yml` (`verify:sync`, `npm test`, `tsc --noEmit`, `npm run build`).
