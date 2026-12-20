# CODE_MAP.md — Rujukan Pantas Projek WorldLife

## 1. Peraturan Projek (Wajib Patuh)
- **Bahasa & Nada:** Bahasa Melayu moden, santai, semula jadi; **100% bebas unsur agama**.
- **UI Bersih:** DILARANG memaparkan `%` RNG atau nombor ganjaran stat (`+5`, `-10`) pada butang aksi.
- **HUD Muka Depan:** Kekalkan bersih — JANGAN tambah tab, butang, kad, atau ikon baharu pada HUD tanpa arahan.
- **Keserasian & Kualiti:** Kekalkan keserasian *save* lama (tiada `undefined`/`NaN`), wajib jalankan `node --check` pada setiap `.js` yang diubah, dan **DILARANG** menjalankan `git commit` / `git push` kecuali diminta.

---

## 2. Peta Fail & Tanggungjawab

| Fail | Peranan Utama | Fungsi / Objek Penting |
|---|---|---|
| `index.html` | Struktur HUD, modal tunggal, skrip (`?v=...`) | `#char-wealth-box`, `#char-money`, `#modal-overlay`, `#modal-body` |
| `css/styles.css` | Gaya penuh desktop & mudah alih | `.char-wealth`, `.wealth-amount`, `.migration-card`, `.action-item` |
| `js/engine/storage.js` | Lapisan `localStorage` kalis kuota | `SafeStorage` (`getJSON`, `setJSON`, `registerTrimmer`) |
| `js/engine/utils.js` | Utiliti mata wang, RNG, sanitasi, audio | `Utils` (`formatMoney`, `usdToLocal`, `convertMoney`, `chance`, `escapeHtml`) |
| `js/engine/state.js` | State watak, slot simpanan, generasi, aliran tunai (`s.lifetimeCashIn`, `s.lifetimeCashOut`), pembantu AI berpusat (`s.obituary`, `s.latestBreakingNews`, `s.lastFamilyLetter`, `s.prison.judgeRemark`) | `GameState` (`newCharacter`, `continueAsChild`, `ensureUpgradedState`, `logCashFlow`, `recordCashFlow`, `convertCashFlowCurrency`, `save`), `WorldLifeAI` (`requestStructured`, `generateCharacterObituaryAsync`, `triggerBreakingNewsAsync`, `generateFamilyLetterAsync`, `generateCourtVerdictAsync`) |
| `js/engine/simulation.js` | Enjin `+Umur`, peristiwa, hijrah, imigresen, jenayah | `Sim` (`ageUp`, `_ageUpCore`, `_pickYearlyEvent`, `resolveEventChoice`, `buildBlackmailEvent`, `migrateToCountry`) |
| `js/engine/legalInheritanceEngine.js` | Wasiat, Tabung Yayasan, Proksi Offshore, Pengurus Dana (yuran berperingkat + had `$3M–$10M` USD, laporan AI konkrit), penampan tunai Yayasan, belian terus aset & pelaburan Yayasan (yuran SPV/brokeraj luar pesisir), naik taraf hartanah Yayasan (3 tahap + apresiasi tahunan), Audit berperingkat & pencairan paksa aset Yayasan, pemangkasan aliran tunai 3 tahun (`ft.lifetimeCashIn`/`ft.lifetimeCashOut`) | `LegalInheritanceEngine`, `FUND_REPORT_WORKER_URL`, `calculateFundManagerFee`, `getTrustCashBuffer`, `getTrustDirectPurchaseFee`, `buyAssetWithTrust`, `buyInvestmentWithTrust`, `getTrustPropertyUpgradeInfo`, `upgradeTrustProperty`, `buildFundReportPortfolioSummary`, `pruneTrustCashFlowLog`, `logTrustCashFlow`, `calculateTrustAuditPenalty`, `settleTrustPenaltyStrictly`, `depositFamilyTrust`, `withdrawFamilyTrust`, `maintainTrustCollectible`, `tickFamilyTrust` |
| `js/engine/assets_engine.js` | Hartanah, pelaburan, pasaran global, koleksi & lelongan | `AssetsEngine` (`generateYearlyMarket`, `checkCollectibleEligibility`, `buyCollectible`, `resolveCollectibleAuction`, `maintainCollectionItem`) |
| `js/engine/relationships.js` | Keluarga, pasangan, calon kerabat diraja organik (`MY/GB/JP/TH/AE`, elit 6%–10%, `s.marriedIntoRoyalty`, `s.royalConsortTitle`), penyelarasan status anak dewasa, cincin, kahwin/kahwin lompat, perceraian | `Relationships` (`isChildRelation`, `normalizeChildStatus`, `buyRing`, `interactPartner`, `elope`) |
| `js/engine/security_threats.js` | Pengawal Peribadi (5 thn), Seni Pertahankan Diri (1x/thn), Ugutan, Buang & Pujuk Anak (`<= 30` thn), Siasatan Deduktif AI (1x/thn), Suspek & Tuduhan | `SecurityThreats` (`hireBodyguard`, `trainMartialArts`, `disownChild`, `reconcileDisownedChild`, `buildDeductiveClueData`, `investigateThreat`, `investigateThreatAsync`, `ensureCaseSuspects`, `accuseSuspect`, `reportThreatToPolice`, `tickYearlySecurity`) |
| `js/engine/education_career.js` | Sekolah, universiti, PhD (had maks 8 thn & gugur taraf jika PNGK < 2.0), biasiswa (`getScholarshipBreachPenalty`, `s.scholarshipDebt` 0% faedah), kerjaya & temuduga eksekutif AI | `EduCareerEngine` (`isExecutiveRole`, `fetchExecutiveInterviewQuestionsAsync`, `evaluateExecutiveInterview`) |
| `js/engine/health_medical.js` | Penyakit, rawatan klinik (had 1x/thn via `clinicLastTreatedAge`, tiada pemeriksaan kesihatan), MC | `HealthMedicalEngine` (`treatIllness`, `requestMedicalLeave`) |
| `js/engine/loans_engine.js` | Pinjaman bank, lintah darat & hutang generasi | `LoansEngine` |
| `js/engine/prison_fugitive.js` | Penjara, hukuman, cubaan lari, status buruan & deportasi selepas bebas (`pendingDeportationOnRelease`) | `PrisonFugitive` |
| `js/engine/karma_endings.js` | Karma, populariti, haba polis, stres & pengakhiran | `KarmaEndings` |
| `js/engine/dynasty.js` | Reputasi dinasti & rekod merentas generasi | `Dynasty` |
| `js/engine/character_status.js` | Gelaran kehormat & ringkasan status watak | `CharacterStatus` (`getDisplayNameWithTitles`) |
| `js/services/ai_narrator.js` | Penjana naratif AI pilihan (fallback tempatan), `TIMEOUT_MS` dialog 6.5s | `AINarrator` |
| `worker/worldlife-ai.js` | Cloudflare Worker AI OpenRouter (CORS whitelist ketat, `AI_MODEL` + `AI_FALLBACK_MODELS`, fallback tanpa `response_format` bila HTTP 400) | Mod `dialogue`, `scholarship_iv`, `obituary`, `breaking_news`, `family_letter`, `court_verdict`, `executive_iv`, `investigation_clue` |
| `worker/worldlife-fund-report.js` | Cloudflare Worker Laporan Tahunan Pengurus Dana Yayasan (CORS whitelist ketat, `temperature: 0.55`, `max_tokens: 1100`, validasi ketat 8 medan wajib, larangan nama kunci JSON teknikal) | `buildFundReportMessages`, `validateFundReport`, medan `tajuk`, `nadaPasaran`, `untungRugi`, `asetBerisiko`, `cadanganJual`, `cadanganSimpan`, `tindakanSegera`, `pelanJangkaPanjang` |
| `src/services/firebase.js` | Auth Google & Cloud Sync Slot ke Firestore | `FirebaseService` |
| `js/data/*.js` | Bank data statik (negara, peristiwa, drama, aktiviti, aset, kerjaya, pendidikan, sosial, petikan) | `COUNTRIES`, `GAME_EVENTS`, `LIFE_EVENTS`, `RelationshipDramaData`, `ActivitiesData`, `ActivitiesDeck`, `AssetsData`, `CareersData`, `EducationData`, `SocialMedia`, `Quotes` |
| `js/ui/app.js` | Kitaran hidup UI, `renderAll()`, pengikatan HUD & butang utama | `App` (`bindEvents`, `renderAll`, `toast`) |
| `js/ui/modals.js` | Teras modal & helper kongsi (buka/tutup modal, peristiwa pilihan, format utiliti) | `Modals` (`open`, `close`, `showEvent`, `_formatSlotTime`, `_fmtMaritalStatus`) |
| `js/ui/modals_relationships.js` | Senarai Hubungan & profil terperinci ahli keluarga/pasangan/anak (`Object.assign(window.Modals, ...)`) | `showRelationships`, `showRelationDetail` |
| `js/ui/modals_family_lifecycle.js` | Kitaran keluarga: sekolah/universiti/berhenti anak, bayi, kahwin/prenup, cerai, surat keluarga, hijrah pasangan | `showChildSchoolSelectionModal`, `showChildUniversityModal`, `showChildDropoutModal`, `showSwitchToChildModal`, `showBabyNamingModal`, `showCivilMarriagePrenupModal`, `showDivorceModal`, `showCheatConfrontationModal`, `showFamilyLetterModal`, `showSpouseMigrationDiscussionModal` |
| `js/ui/modals_wasiat.js` | Modal utama Wasiat Peribadi & Tabung Yayasan Keluarga | `showWasiatModal`, `_renderPersonalWillSection`, `_bindWasiatEvents` |
| `js/ui/modals_trust_ops.js` | Proksi luar pesisir, pindahan pukal, penubuhan/pindah domisil Yayasan, lejar Yayasan & penyata pusaka | `showOffshoreProxyModal`, `showBulkTransferToTrustModal`, `_buildTrustCountryOptionsHtml`, `showOffshoreSetupTrustModal`, `showRelocateDomicileModal`, `showTrustCashFlowModal`, `showEstateStatementModal` |
| `js/ui/modals_finance.js` | Modal kerjaya ringkas, aset ringkas, Penyata Aliran Tunai Peribadi & pinjaman/hutang | `showOccupation`, `showAssets`, `showCashFlowStatementModal`, `showLoansModal` |
| `js/ui/modals_activities.js` | Hab Aktiviti, budaya tempatan, hijrah, pasport & jenayah | `showActivities` |
| `js/ui/modals_security_health.js` | Keselamatan/ancaman, tuduh suspek, darjah kebesaran, penguatkuasaan imigresen & hospital/klinik | `showSecurityThreatsModal`, `showSuspectAccusationModal`, `showRoyalHonorOfferModal`, `showImmigrationEnforcementModal`, `showHospitalModal` |
| `js/ui/modals_system.js` | Slot simpanan (tempatan + Cloud), Menu utama & ringkasan akhir hayat | `showSaveSlotsModal`, `showMenu`, `showDeathSummary` |
| `js/ui/modals_assets.js` | Hab Aset, pasaran tempatan/global, lelongan koleksi | `AssetModals` (`showHub`, `showAssets`, `showCollectibleAuctionModal`) |
| `js/ui/modals_legacy.js` | Render Dek Aktiviti dinamik & legasi keluarga | `LegacyModals` (`renderDynamicActivities`, `bindDynamicActivities`, `showFamilyLegacy`) |
| `js/ui/modals_career.js` | Hab Pendidikan & Kerjaya | `CareerModals` |
| `js/ui/modals_prison.js` | Hab Penjara & Buruan | `PrisonModals` |
| `js/ui/modals_modes.js` | Hab Laman Sosial & Ringkasan Legasi | `ModeModals` |

---

## 3. Peta ID UI & Modal Penting (Disahkan dari Kod Sebenar)
- **HUD Baki Bank & Penyata Aliran Tunai:**
  - Kotak boleh klik: `#char-wealth-box` (`.char-wealth`, `index.html:52`) mengandungi `#char-money` (`.wealth-amount`).
  - Listener di `js/ui/app.js` (`#char-wealth-box`) -> memanggil `Modals.showCashFlowStatementModal('all')` (`js/ui/modals_finance.js`).
- **Modal Aktiviti & Dunia:**
  - Pembuka: `Modals.showActivities(subTab)` (`js/ui/modals_activities.js`).
  - Tab **Dek Aktiviti (`'deck'`)**: dirender oleh `LegacyModals.renderDynamicActivities()` (`js/ui/modals_legacy.js`) dengan penapis `.act-cat-filter` (**Semua**, **Sosial**, dll.) — 100% bebas aktiviti gelap.
  - Tab **Jenayah (`'crime'`)**: dirender dalam `Modals.showActivities('crime')` (`js/ui/modals_activities.js`), menempatkan semua aktiviti gelap (`crime-btn` & `dark-deck-btn`) dengan kaunter percubaan kongsi `0/3`.
- **Tabung Yayasan Keluarga & Laporan Pengurus Dana:**
  - Pembuka: `Modals.showWasiatModal()` (`js/ui/modals_wasiat.js`), memaparkan panel Yayasan & kad laporan `ft.latestFundReport`; operasi Proksi/Pindah Pukal/Pusaka berada dalam `js/ui/modals_trust_ops.js`.
- **Modal Keselamatan & Ancaman:**
  - Pembuka: `Modals.showSecurityThreatsModal()` (`js/ui/modals_security_health.js`).
- **Modal Popup Pilihan / Dilema & Misteri:**
  - Pembuka: `Modals.showEvent(event)` (`js/ui/modals.js`) -> klik `.choice-btn` memanggil `Sim.resolveEventChoice(event, choice)` (`js/engine/simulation.js`).
- **Modal Slot Simpanan & Sync Firestore:**
  - Pembuka: `Modals.showSaveSlotsModal()` (`js/ui/modals_system.js`), disambungkan ke `GameState` + `FirebaseService`.

---

## 4. Peta Aliran Rentas Fail (Cross-File Map)
- **Aliran `+Umur` (`Sim.ageUp` -> `Sim._ageUpCore` dalam `js/engine/simulation.js`):**
  1. `ageUp()` merakam baki mula (`_m0`), memanggil `_ageUpCore()`, merekod gaji/sewa/dividen/penyelenggaraan serta pelarasan baki tidak terjelas tahunan (hanya bagi selisih dalam pusingan `+Umur` itu).
  2. `_ageUpCore()` menaikkan `age`/`year`, memanggil `GameState.resetAnnualCashFlow(s)`, dan mereset bendera tahunan: `cultureVisitedThisYear`, `scholarshipIvUsedThisYear`, `hospitalVisitedThisYear`, `collectibleAcquisitionsThisYear`, `jobAppsThisYear`, `jobActionsUsedThisYear`, `stoleMoneyIdsThisYear`, `askedMoneyCountThisYear`, `yearlyActions`, serta `martialArtsTrainedThisYear` (dalam `SecurityThreats.tickYearlySecurity`).
  3. Menjalankan `SecurityThreats.tickYearlySecurity`, `LegalInheritanceEngine.tickYearlyLegal` & `tickFamilyTrust`, `AssetsEngine.generateYearlyMarket`, `_processImmigrationRenewal`, dan memilih peristiwa tahunan (`_pickYearlyEvent`).
- **Mutasi Tunai (`money` & `GameState.logCashFlow`):**
  - Fail yang mengubah `s.money`: `simulation.js`, `legalInheritanceEngine.js`, `assets_engine.js`, `relationships.js`, `security_threats.js`, `education_career.js`, `loans_engine.js`, `activities_deck.js`, `life_events.js`, `relationshipDramaData.js`, `social_media.js`, `events.js`, `state.js`.
  - Peraturan: Panggil `GameState.logCashFlow(s, delta, label, category)` **selepas** `s.money` dikemas kini; had `state.cashFlowLog` ialah **200 rekod**. `Sim.resolveEventChoice` turut menangkap mutasi tunai popup secara automatik jika belum direkod.
- **Watak Baharu & Sambung Generasi (`js/engine/state.js`):**
  - `GameState.newCharacter()` mereset state penuh termasuk `cashFlowLog: []`, `recentPopupIds: []`, `collectibleAcquisitionsThisYear: 0`.
  - `GameState.continueAsChild()` memindahkan warisan & Yayasan, mereset `recentPopupIds: []`, dan menyemai 1 entri `"Baki Awal / Warisan Tunai"` dalam `cashFlowLog` jika ada warisan tunai.
  - Hijrah negara (`Sim.migrateToCountry`) memanggil `GameState.convertCashFlowCurrency(s, fromId, toId)`.
- **Popup & Anti-Ulangan:**
  - Bank data: `js/data/events.js`, `js/data/life_events.js`, `js/data/relationshipDramaData.js`, serta penjana dalam `simulation.js` (termasuk `buildBlackmailEvent`).
  - Pemilihan & penapisan anti-ulangan: `Sim._pickYearlyEvent(s, c)` (`js/engine/simulation.js:1563`) mengurus `s.recentPopupIds` (tetingkap 20 ID terakhir).
- **Simpanan, Slot & Backend:**
  - Tempatan: `SafeStorage` (`js/engine/storage.js`) + `GameState` (`js/engine/state.js`).
  - Cloud: `FirebaseService` (`src/services/firebase.js`).
  - Worker / AI: `AINarrator` (`js/services/ai_narrator.js`) dan `FUND_REPORT_WORKER_URL` (`js/engine/legalInheritanceEngine.js:1`). Sumber Worker berada dalam `worker/worldlife-ai.js` dan `worker/worldlife-fund-report.js`.

---

## 5. Protokol Wajib Sebelum Edit (Untuk Agen Masa Depan)
1. Baca `CODE_MAP.md` dan `.antigravity/rules.md` dahulu sebelum menyentuh kod.
2. Jalankan carian `rg` / `grep` seluruh projek bagi ID, fungsi, atau kunci state sebelum membuat edit rentas fail agar tiada duplikat atau sasaran tersilap.
3. Selepas edit, jalankan `node --check <fail.js>` bagi semua fail yang diubah dan kemas kini `?v=...` dalam `index.html` jika perlu.
4. **Had Saiz Fail (Soft Cap 600 baris / Hard Cap 800 baris):** Sebelum menambah ciri baharu ke mana-mana fail yang menghampiri 600 baris, wajib rancang atau pecahkan kepada modul domain berasingan (guna corak `Object.assign` / modul terasing) dan jangan longgokkan domain berlainan dalam satu fail monolith.
