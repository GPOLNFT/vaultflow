# VaultFlow 2.0 — Security Model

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
  - Checked addition prevents `int64` overflow in milestone totals.
  - Revenue splits require exact `sumBps == 10000` and route integer division remainders deterministically to recipient `#0`.

## Frontend Security
- No private keys or seed phrases are ever requested or stored.
- Wrong-network guard blocks transactions when Adena is not on `onyx-1`.
- Zero simulated or fabricated transaction hashes.
