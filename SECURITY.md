# VaultFlow 3.0 — Security Model

## Smart Contract Invariants (`realm/vaultflow.gno`)
- **Origin Call Enforcement:** Every state-changing function calls `runtime.AssertOriginCall()`.
- **Strict GNOT-Only Custody:** Only native `ugnot` is accepted and transferred; excess sent funds are refunded atomically.
- **Role Separation:**
  - `Recipient` cannot equal `Client`.
  - `Arbiter` (if set) must be an independent third party (`arbiter != client && arbiter != recipient`).
  - Only `Client` can `ReleaseMilestone` or `CancelAndRefund`.
  - Only `Recipient` can `SubmitMilestone` or `ClaimAfterDeadline`.
  - Only `Arbiter` can `ResolveDispute`.
- **Replay & Double-Spend Prevention:**
  - Milestones track `Released` boolean; releasing twice panics.
  - Escrows track `Cancelled` and `Resolved` booleans; double refund or double arbiter resolution panics.
- **Integer Overflow & Dust Safety:**
  - Checked addition prevents `int64` overflow in milestone totals and split BPS sums.
  - `mulDivBps` decomposes `(amount / 10000)*bps + ((amount % 10000)*bps)/10000` so high-value `int64` dispute/split payouts cannot overflow.
  - Bounds enforced on deadlines (`0–3650` days), titles (`120`), descriptions (`500`), dispute reasons (`300`), milestones (`1–20`), and split recipients (`2–20` unique addresses).
  - Revenue splits require exact `sumBps == 10000` and route integer division remainders deterministically to recipient `#0`.
- **State Transition & Input Safety:**
  - `SubmitMilestone` requires `Funded` status (prevents duplicate submissions).
  - `RaiseDispute` requires a non-empty reason.
  - `v2:` newline encoding preserves commas inside milestone labels.

## Frontend Security
- No private keys or seed phrases are ever requested or stored.
- Strict network guard requires `chainId` to match the selected network (`"onyx-1"` for Onyx Testnet or `"gnoland-1"` for Gno.land Mainnet) before any signing call (rejects missing or mismatched chain IDs).
- Zero simulated or fabricated transaction hashes.
