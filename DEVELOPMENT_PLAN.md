# VaultFlow 3.0 — Development Plan (Gnome Tavern Hackathon)

## Audit Summary (7 Aralık 2026)

### Kritik Bulgular
1. **Yanlış Onyx Testnet Yapılandırması:** Eski kodda `https://rpc.onyx.gno.land:443` ve `onyx` kullanılıyordu. Resmî Gno.land dokümantasyonuna göre güncel değerler:
   - Chain ID: `onyx-1`
   - RPC URL: `https://rpc.onyx.testnets.gno.land:443`
   - Faucet: `https://onyx.testnets.gno.land/faucet`
   - Explorer: `https://gnoscope.com/?network=onyx`
2. **Sahte Blockchain İşlemleri:** `src/lib/adena.ts` içinde Adena cüzdanı yokken sahte `0x...` hash üreten simülasyon kodu bulunuyordu.
3. **Çift Sözleşme Kaynağı:** `realm/vaultflow.gno` ile `src/lib/realmSource.ts` birbirinden farklıydı (`CancelAndRefund`, `ClaimAfterDeadline` ve doğrulamalar eksikti).
4. **Sahte Veriler ve Desteklenmeyen Tokenlar:** `src/app/page.tsx` içinde sabit demo escrow/split/analitik verileri ve zincirde desteklenmeyen `GRC20-USDC` / `GRC20-WETH` seçenekleri vardı.

---

## Aşamalı Geliştirme Planı

- **Aşama 1 — Ağ Yapılandırması ve Sahte İşlemlerin Kaldırılması (Aktif)**
  - `src/lib/network.ts`: Tek merkezi Onyx Testnet (`onyx-1`) yapılandırması.
  - `src/lib/adena.ts`: Sahte hash üretiminin tamamen kaldırılması, gerçek Adena bağlantısı, yanlış ağ (`onyx-1`) kontrolü, bakiye okuma ve Onyx RPC üzerinden işlem doğrulama (`Pending` → `Confirmed` / `Failed`).
- **Aşama 2 — Tek Kaynaklı Akıllı Sözleşme & Güvenlik Sertleştirme**
  - `realm/vaultflow.gno`: Yalnızca gerçek `ugnot`, taşma koruması, hakem açıklaması, çift ödeme/iade engeli, `vm/qeval` ile zincirden gerçek veri okuma.
  - `src/lib/realmSource.ts`: `realm/vaultflow.gno` ile birebir senkronize tek kaynak.
  - `realm/vaultflow_test.gno`: 18+ güvenlik ve uç durum testi.
- **Aşama 3 — Gerçek Zincir Verili Dashboard & Profesyonel Arayüz**
  - Sol menülü koyu lacivert fintech düzeni (Dashboard, Create Escrow, My Escrows, Revenue Split, Disputes, Transaction History, Documentation).
  - Sabit demo sayıların kaldırılması; yalnızca gerçek Onyx RPC verileri ve boş/hata durumları.
- **Aşama 4 — Uçtan Uca Onyx Testnet Demo & Dokümantasyon**
  - `README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `TEST_REPORT.md`, `DEMO_GUIDE.md`, `HACKATHON_SUBMISSION.md`.
