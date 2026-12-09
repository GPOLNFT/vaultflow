# VaultFlow 3.0 — Hackathon Submission

- **Project Name:** VaultFlow 3.0
- **Tagline:** Secure Escrow. Transparent Payments. On-Chain Trust.
- **Live Application:** https://vaultflow-sepia.vercel.app
- **GitHub Repository:** https://github.com/GPOLNFT/vaultflow
- **Network:** Gno.land Onyx Testnet (`onyx-1`)
- **Active Production Realm (`v6`):** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v6/vaultflow` (Block `#1717348`, Tx `9048B0A90B432E18FA8F72D5248EBCE2274BDFF66C59AC0B7D33CB46CCE24893`)
- **Previous Testnet Realm (`v5`):** `gno.land/r/g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry/v5/vaultflow` (Block `#1695870`, Tx `C84845767DDE7E223730C360B195AA66660B63D474F56AF6B11DDD19DCF51276`)

## Summary
VaultFlow 3.0 is a non-custodial GNOT milestone escrow, arbiter dispute resolution, and atomic revenue splitter built for freelancers, DAOs, and teams on Gno.land. Every transaction is signed via Adena Wallet and verified directly against Onyx Testnet (`onyx-1`) via a same-origin RPC proxy (`/api/onyx/*`) with zero simulated data and zero protocol fees.

## Verified On-Chain E2E Transactions (`v6/vaultflow`)
- **Deploy (`AddPackage`):** `9048B0A90B432E18FA8F72D5248EBCE2274BDFF66C59AC0B7D33CB46CCE24893` (Block `#1717348`)
- **Escrow #1 `CreateEscrow` (Active):** `5FD89131A3ED1F04DA2D5078ED9955EE0590AB33F3D6042D35A527B4DA1EBE2B` (Block `#1717408`)
- **Escrow #1 `ReleaseMilestone` #0:** `AB6732AE03367DF6F0D8BF3E736F16192EAA9DAC20C338D688B91C27521B1631` (Block `#1717409`)
- **Split #1 `CreateSplit`:** `1286A0E90F94660B030E0B6F39BD3A83AD4EDA1B0BE140FC804FC47F0F801CB9` (Block `#1717410`)
- **Split #1 `DistributeSplit`:** `01D55ABE6635F243C9FF273A7552CB56E8EC4C541B1657FB56BAA169BFD42B89` (Block `#1717411`)
- **Escrow #2 `CreateEscrow` + Releases (Completed):** `8E28D63D49B43D2057013FFC121AB395840B28ACBD53EB62451B8B51B0A30661` (Block `#1733203`), `916946AEDCB20A618AFD245E7DFE9E4E277571C5CE4B9EA9AE1DBC4D9C87C68A` (`#1733204`), `7A0FE4050E7BE4AB27BA6E51AC70BB55DB460C9E4E2742ECD2889D704F665490` (`#1733205`)
- **Escrow #3 `CreateEscrow` + `RaiseDispute` (Disputed):** `84C8B0D17B018F4E71620CF606BD3249B4D4C6098D8A10103BD8270E26EAC127` (Block `#1733206`), `54B0297D8339A6B352E6EB2BE1E72DA87F2FCD4CE32246143255EE0D25445146` (`#1733207`)
