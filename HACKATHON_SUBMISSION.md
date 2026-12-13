# VaultFlow 3.0 — Gnome Tavern Hackathon Submission

- **Project Name:** VaultFlow 3.0
- **Tagline:** Secure Escrow. Transparent Payments. On-Chain Trust.
- **Live Application:** https://vaultflow-sepia.vercel.app
- **Demo Video:** https://www.youtube.com/watch?v=PMt8C9Qi8qM
- **DoraHacks Submission:** https://dorahacks.io/build/54332
- **GitHub Repository:** https://github.com/GPOLNFT/vaultflow
- **Deployer Address (Testnet & Mainnet):** `g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry`
- **Live Testnet Realm (`onyx-1` / `v6`):** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow` (Block `#1717348`, Tx `9048B0A90B432E18FA8F72D5248EBCE2274BDFF66C59AC0B7D33CB46CCE24893`)
- **Testnet gnoweb Link:** https://onyx.testnets.gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow
- **Mainnet (`gnoland-1`) Target Realm:** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/vaultflow` *(pending Mainnet GNOT deployment before Dec 18, 2026 01:00 UTC)*
- **Previous Testnet Realm (`v5`):** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v5/vaultflow` (Block `#1695870`, Tx `C84845767DDE7E223730C360B195AA66660B63D474F56AF6B11DDD19DCF51276`)

## Summary
VaultFlow 3.0 is a non-custodial GNOT milestone escrow, arbiter dispute resolution, and atomic revenue splitter built for freelancers, DAOs, and teams on Gno.land (`onyx-1` and `gnoland-1`). Every transaction is signed via Adena Wallet and verified directly against Gno.land RPC nodes via a same-origin RPC proxy (`/api/gno/[network]/*` and `/api/onyx/*`) with zero simulated data and zero protocol fees.

## DoraHacks Mainnet Update Checklist (Dec 11 – Dec 18, 2026)
1. **Batch 2 GNOT Screening Cutoff:** Ensure the DoraHacks BUIDL submission has live Onyx Testnet link, GitHub link, and Demo Video submitted before **Wednesday, Dec 16, 2026 01:00 UTC** (Batch 2 GNOT distribution by **Dec 16, 13:00 UTC**).
2. **Deploy on Gno.land Mainnet (`gnoland-1`):** Switch VaultFlow UI & Adena Wallet to `gnoland-1` (`https://rpc.gno.land:443`), set target path `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/vaultflow`, and run 1-Click Deploy (or `gnokey maketx addpkg` with `-max-deposit "100000000ugnot"`) from `g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry`.
3. **Update DoraHacks Details Top Lines (before Friday, Dec 18, 2026 01:00 UTC):**
   ```text
   Mainnet deployment link: https://gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/vaultflow
   Mainnet realm or package path: gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/vaultflow
   ```

## Verified On-Chain E2E Transactions (`onyx-1` / `v6/vaultflow`)
- **Deploy (`AddPackage`):** `9048B0A90B432E18FA8F72D5248EBCE2274BDFF66C59AC0B7D33CB46CCE24893` (Block `#1717348`)
- **Escrow #1 `CreateEscrow` (Active):** `5FD89131A3ED1F04DA2D5078ED9955EE0590AB33F3D6042D35A527B4DA1EBE2B` (Block `#1717408`)
- **Escrow #1 `ReleaseMilestone` #0:** `AB6732AE03367DF6F0D8BF3E736F16192EAA9DAC20C338D688B91C27521B1631` (Block `#1717409`)
- **Split #1 `CreateSplit`:** `1286A0E90F94660B030E0B6F39BD3A83AD4EDA1B0BE140FC804FC47F0F801CB9` (Block `#1717410`)
- **Split #1 `DistributeSplit`:** `01D55ABE6635F243C9FF273A7552CB56E8EC4C541B1657FB56BAA169BFD42B89` (Block `#1717411`)
- **Escrow #2 `CreateEscrow` + Releases (Completed):** `8E28D63D49B43D2057013FFC121AB395840B28ACBD53EB62451B8B51B0A30661` (Block `#1733203`), `916946AEDCB20A618AFD245E7DFE9E4E277571C5CE4B9EA9AE1DBC4D9C87C68A` (`#1733204`), `7A0FE4050E7BE4AB27BA6E51AC70BB55DB460C9E4E2742ECD2889D704F665490` (`#1733205`)
- **Escrow #3 `CreateEscrow` + `RaiseDispute` (Disputed):** `84C8B0D17B018F4E71620CF606BD3249B4D4C6098D8A10103BD8270E26EAC127` (Block `#1733206`), `54B0297D8339A6B352E6EB2BE1E72DA87F2FCD4CE32246143255EE0D25445146` (`#1733207`)

## Verified Automated Tests
- **Gno `v1.8.1` (`gno test`):** `19/19 PASS` (`2/2` unit suites in `realm/vaultflow_test.gno` + `17/17` security/revert `filetest`s in `realm/filetests/`). See `TEST_REPORT.md`.
- **Frontend (`npm test` / `tsc --noEmit` / `npm run build`):** All passing via GitHub Actions CI.
