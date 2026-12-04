const FUND_REPORT_WORKER_URL = "https://worldlife-fund-report.asraf-saharudin97.workers.dev";

/* ==========================================================================
   WorldLife — Enjin Undang-Undang Sivil, Perceraian & Pewarisan Wasiat
   Sistem Sivil & Wasiat Seragam untuk Semua Negara (Bahasa Melayu)
   ========================================================================== */

window.LegalInheritanceEngine = {

  // --------------------------------------------------------------------------
  // 1. INISIALISASI MEDAN UNDANG-UNDANG SIVIL & WASIAT
  // --------------------------------------------------------------------------
  ensureLegalFields(s) {
    if (!s) return;
    if (!s.legal || typeof s.legal !== 'object') {
      s.legal = {};
    }
    if (typeof s.legal.prenup !== 'boolean') s.legal.prenup = false;
    if (s.legal.prenupPartnerId === undefined) s.legal.prenupPartnerId = null;
    if (s.legal.marriedYear === undefined) s.legal.marriedYear = null;
    if (typeof s.legal.divorceCount !== 'number') s.legal.divorceCount = 0;
    if (!Array.isArray(s.legal.alimonyObligations)) s.legal.alimonyObligations = [];
    if (!Array.isArray(s.legal.alimonyIncome)) s.legal.alimonyIncome = [];
    if (!s.legal.wasiat || typeof s.legal.wasiat !== 'object') {
      s.legal.wasiat = {
        mode: 'equal', // 'equal' | 'spouse_all' | 'single_child' | 'charity'
        soleBeneficiaryId: null,
        charityPct: 0
      };
    }
    // Bersihkan medan warisan lama jika wujud daripada simpanan terdahulu
    delete s.legal.rujukDeadlineYear;
    delete s.legal.rujukExId;
    delete s.legal.rujukExName;
  },

  // --------------------------------------------------------------------------
  // 2. CUKAI HARTA PUSAKA MENGIKUT NEGARA (SIVIL)
  // --------------------------------------------------------------------------
  getCountryEstateTaxRate(countryId, netEstateUsd = 0) {
    if (netEstateUsd <= 0) return 0;
    const zeroTaxCountries = ['MY', 'SG', 'AU', 'NZ', 'CA', 'AE', 'SA', 'QA', 'KW', 'BN', 'ID', 'CN', 'IN', 'SE', 'NO'];
    if (zeroTaxCountries.includes(countryId)) return 0;
    if (countryId === 'US') return netEstateUsd > 1000000 ? 0.18 : 0.05;
    if (countryId === 'GB' || countryId === 'UK') return netEstateUsd > 400000 ? 0.20 : 0.05;
    if (countryId === 'JP' || countryId === 'KR') return netEstateUsd > 300000 ? 0.22 : 0.08;
    if (countryId === 'DE' || countryId === 'FR') return netEstateUsd > 400000 ? 0.15 : 0.05;
    return netEstateUsd > 500000 ? 0.10 : 0;
  },

  // --------------------------------------------------------------------------
  // 3. PERJANJIAN PRA-PERKAHWINAN (PRENUP) & REKOD PERKAHWINAN SIVIL
  // --------------------------------------------------------------------------
  getPrenupFeeLocal(countryId) {
    return Utils.usdToLocal(650, countryId);
  },

  recordMarriageStart(s, partner, hasPrenup = false) {
    this.ensureLegalFields(s);
    s.legal.prenup = Boolean(hasPrenup);
    s.legal.prenupPartnerId = hasPrenup && partner ? partner.id : null;
    s.legal.marriedYear = s.year;
    s.legal.preMarriageNetWorth = Math.max(0, GameState.getNetWorth());
  },

  // --------------------------------------------------------------------------
  // 4. PRATONTON & PELAKSANAAN PERCERAIAN SIVIL
  // --------------------------------------------------------------------------
  previewDivorce(s, partner, opts = {}) {
    this.ensureLegalFields(s);
    const mode = opts.settlementMode || 'mutual'; // 'mutual' | 'contested'
    const netWorth = Math.max(0, GameState.getNetWorth());
    const hasPrenup = Boolean(s.legal.prenup && (!s.legal.prenupPartnerId || s.legal.prenupPartnerId === (partner && partner.id)));
    const yearsMarried = Math.max(1, (s.year || 2025) - (s.legal.marriedYear || s.year || 2025));

    const legalFeeUsd = mode === 'contested' ? 2800 : 850;
    const legalFeeLocal = Utils.usdToLocal(legalFeeUsd, s.countryId);

    let splitPct = 0.50;
    if (hasPrenup) {
      splitPct = 0.10;
    } else if (mode === 'mutual') {
      splitPct = Math.min(0.45, 0.20 + yearsMarried * 0.03);
    } else {
      splitPct = 0.50;
    }

    const settlementLocal = Math.round(Math.max(0, s.money) * splitPct);
    const children = (s.relationships || []).filter(r => this._isChildRel(r) && r.alive && r.age < 18);
    const baseAlimony = hasPrenup ? 0 : Math.round(((s.job && s.job.salary) || 0) * (children.length > 0 ? 0.15 : 0.08));
    const alimonyYears = baseAlimony > 0 ? Math.min(8, Math.max(2, yearsMarried)) : 0;

    return {
      courtLabel: 'Mahkamah Sivil',
      hasPrenup,
      yearsMarried,
      splitPct: Math.round(splitPct * 100),
      legalFeeLocal,
      settlementLocal,
      alimonyAnnualLocal: baseAlimony,
      alimonyYears,
      childrenCount: children.length,
      summary: hasPrenup
        ? 'Perjanjian Pra-Perkahwinan aktif — sebahagian besar aset asal anda dilindungi.'
        : (mode === 'mutual'
          ? 'Perceraian persetujuan bersama — kos guaman lebih rendah dan pembahagian harta secara rundingan.'
          : 'Perceraian bertikai di Mahkamah Sivil — pembahagian harta sepencarian 50/50 serta kos guaman lebih tinggi.')
    };
  },

  executeDivorce(s, partnerId, opts = {}) {
    this.ensureLegalFields(s);
    const partner = (s.relationships || []).find(r => r.id === partnerId);
    if (!partner) return { ok: false, msg: 'Pasangan tidak ditemui.' };

    const prev = this.previewDivorce(s, partner, opts);
    const totalDeduct = prev.legalFeeLocal + prev.settlementLocal;
    s.money = Math.round(s.money - totalDeduct);

    if (prev.alimonyAnnualLocal > 0 && prev.alimonyYears > 0) {
      s.legal.alimonyObligations.push({
        exId: partner.id,
        exName: partner.name,
        annualLocal: prev.alimonyAnnualLocal,
        yearsLeft: prev.alimonyYears
      });
    }

    s.relationships = (s.relationships || []).filter(r => r && r.id !== partner.id);
    s.married = false;
    s.maritalStatus = 'Bercerai';
    s.partnerId = null;
    s.legal.prenup = false;
    s.legal.prenupPartnerId = null;
    s.legal.marriedYear = null;
    s.legal.divorceCount = (s.legal.divorceCount || 0) + 1;

    GameState.adjustStats({ happiness: -22 });
    if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 18 });

    const fmtCost = Utils.formatMoney(totalDeduct, s.countryId);
    GameState.addJournalEntry(
      `⚖️ Perceraian sivil dengan ${partner.name} dimuktamadkan di Mahkamah Sivil. Kos guaman & penyelesaian harta: ${fmtCost}.${prev.alimonyAnnualLocal > 0 ? ` Alimoni tahunan: ${Utils.formatMoney(prev.alimonyAnnualLocal, s.countryId)}/thn selama ${prev.alimonyYears} tahun.` : ''}`,
      'warning'
    );
    GameState.save();

    return {
      ok: true,
      msg: `Perceraian sivil dengan ${partner.name} selesai (${fmtCost}).`
    };
  },

  // --------------------------------------------------------------------------
  // 5. KUTIPAN / BAYARAN NAFKAH TAHUNAN
  // --------------------------------------------------------------------------
  tickYearlyLegal(s) {
    this.ensureLegalFields(s);
    if (s.legal.alimonyObligations.length > 0) {
      s.legal.alimonyObligations = s.legal.alimonyObligations.filter(ob => {
        if (ob.yearsLeft <= 0) return false;
        const pay = Math.max(0, Math.round(ob.annualLocal || 0));
        if (pay > 0) {
          s.money = Math.round(s.money - pay);
          if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -pay, 'Bayaran Nafkah Tahunan', 'guaman');
        }
        ob.yearsLeft -= 1;
        return ob.yearsLeft > 0;
      });
    }
    if (s.legal.alimonyIncome.length > 0) {
      s.legal.alimonyIncome = s.legal.alimonyIncome.filter(inc => {
        if (inc.yearsLeft <= 0) return false;
        const gain = Math.max(0, Math.round(inc.annualLocal || 0));
        if (gain > 0) {
          s.money = Math.round(s.money + gain);
          if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, gain, 'Terima Nafkah Tahunan', 'guaman');
        }
        inc.yearsLeft -= 1;
        return inc.yearsLeft > 0;
      });
    }
  },

  _getLivingFamilyHeirs(s) {
    return (s.relationships || []).filter(r =>
      r && r.alive && (
        r.id === s.partnerId ||
        r.category === 'family' ||
        r.category === 'spouse' ||
        r.category === 'partner' ||
        r.type === 'sibling' ||
        this._isChildRel(r) ||
        this._isParentRel(r)
      )
    );
  },

  ensureFamilyTrust(s) {
    if (!s) return null;
    if (!s.familyTrust || typeof s.familyTrust !== 'object') {
      s.familyTrust = {
        active: false,
        balance: 0,
        assets: [],
        investments: [],
        feeRate: 1.5,
        yearsActive: 0,
        fundManager: null,
        underAudit: false,
        lapsed: false,
        lastPaidAge: null,
        founderName: null,
        founderGen: null,
        foundedYear: null,
        prevTotalValue: 0,
        baselineValue: 0
      };
    }
    const ft = s.familyTrust;
    ft.active = Boolean(ft.active);
    ft.balance = Math.max(0, Math.round(Number(ft.balance) || 0));
    if (!Array.isArray(ft.cashFlowLog)) ft.cashFlowLog = [];
    if (!Array.isArray(ft.assets)) ft.assets = [];
    if (!Array.isArray(ft.investments)) ft.investments = [];
    ft.feeRate = 1.5;
    if (typeof ft.yearsActive !== 'number' || Number.isNaN(ft.yearsActive)) ft.yearsActive = 0;
    if (ft.fundManager && typeof ft.fundManager === 'object') {
      if (typeof ft.fundManager.yearsLeft !== 'number') ft.fundManager.yearsLeft = 1;
    } else {
      ft.fundManager = null;
    ft.latestFundReport = null;
    }
    ft.underAudit = Boolean(ft.underAudit);
    ft.lapsed = Boolean(ft.lapsed);
    if (ft.lastPaidAge === undefined) ft.lastPaidAge = null;
    if (ft.active && !ft.founderName) {
      ft.founderName = s.name || 'Pengasas';
      ft.founderGen = s.generation || 1;
      ft.foundedYear = s.year || 2026;
    }
    if (typeof ft.prevTotalValue !== 'number' || Number.isNaN(ft.prevTotalValue)) ft.prevTotalValue = 0;
    if (typeof ft.baselineValue !== 'number' || Number.isNaN(ft.baselineValue)) ft.baselineValue = 0;
    if (typeof ft.unpaidFees !== 'number' || Number.isNaN(ft.unpaidFees) || ft.unpaidFees < 0) ft.unpaidFees = 0;
    ft.unpaidFees = Math.round(ft.unpaidFees);
    // Selaraskan status Tergantung secara eksklusif dengan unpaidFees > 0 & bersihkan flag lama
    if (ft.unpaidFees > 0) ft.lapsed = true;
    if ('suspended' in ft) ft.suspended = false;
    if ('isSuspended' in ft) ft.isSuspended = false;
    if ('feeOverdue' in ft) ft.feeOverdue = false;
    this.pruneTrustCashFlowLog(s, ft);
    if (!Array.isArray(s.trustHistory)) s.trustHistory = [];

    // Migrasi selamat untuk simpanan lama yang pernah memilih pewaris tunggal 100%
    if (s.legal && s.legal.wasiat && (s.legal.wasiat.mode === 'sole_heir' || s.legal.wasiat.mode === 'single_child' || s.legal.wasiat.willType === 'sole_heir' || s.legal.wasiat.willType === 'single_child')) {
      s.legal.wasiat.mode = 'equal';
      s.legal.wasiat.willType = 'equal';
      s.legal.wasiat.soleHeirId = null;
      s.legal.wasiat.soleBeneficiaryId = null;
    }
    this.deduplicateTrustAssets(s);
    return ft;
  },

  _isTrustFlagged(x) {
    return !!(x && (x.inTrust || x.isInTrust || x.inFoundation || x.owner === 'trust'));
  },

  // Sanitasi save lama: pastikan aset/pelaburan Yayasan tidak wujud serentak dalam inventori peribadi
  deduplicateTrustAssets(s) {
    if (!s || !s.familyTrust || !s.assets) return 0;
    const ft = s.familyTrust;
    const trustAssets = Array.isArray(ft.assets) ? ft.assets : [];
    const uidSet = new Set();
    const sigSet = new Set();
    const sig = (a, type) => `${type}|${a.name || ''}|${Math.round(a.value || 0)}`;
    trustAssets.forEach(a => {
      if (!a) return;
      const type = a.trustAssetType || 'vehicle';
      if (a.uid != null) uidSet.add(String(a.uid));
      if (a.id != null) uidSet.add('id:' + String(a.id));
      if (a.uid == null && a.id == null) sigSet.add(sig(a, type));
    });
    let removed = 0;
    [['properties', 'property'], ['vehicles', 'vehicle'], ['collectibles', 'collectible']].forEach(([key, type]) => {
      const list = s.assets[key];
      if (!Array.isArray(list)) return;
      s.assets[key] = list.filter(x => {
        if (!x) return false;
        const dup = this._isTrustFlagged(x)
          || (x.uid != null && uidSet.has(String(x.uid)))
          || (x.id != null && uidSet.has('id:' + String(x.id)))
          || (x.uid == null && x.id == null && sigSet.has(sig(x, type)));
        if (dup) removed++;
        return !dup;
      });
    });
    // Portfolio: buang pegangan peribadi yang bertanda milik Yayasan
    // (pegangan instId sama tanpa tanda adalah sah — dibeli semula selepas pemindahan)
    const pf = s.assets.portfolio;
    if (pf && typeof pf === 'object') {
      Object.keys(pf).forEach(k => {
        if (this._isTrustFlagged(pf[k])) { delete pf[k]; removed++; }
      });
    }
    return removed;
  },

  TRUST_MAX_ARREARS_USD: 100000000, // Had maksimum tunggakan: $100M USD

  getTrustMaxArrearsLocal(s) {
    const cid = (s && s.countryId) || 'MY';
    return Math.max(1, Math.round(Utils.usdToLocal(this.TRUST_MAX_ARREARS_USD, cid)));
  },

  TAX_HAVEN_ISLAND_IDS: [
    'BS', 'BB', 'SC', 'MV', 'MU', 'VU',
    'AG', 'KN', 'LC', 'GD', 'DM',
    'PW', 'MH', 'NR', 'WS', 'TO', 'TV', 'KI', 'FJ',
    'MT', 'CY'
  ],

  getTrustCountryRates(countryOrId) {
    let c = null;
    if (countryOrId && typeof countryOrId === 'object' && countryOrId.id) {
      c = countryOrId;
    } else if (typeof countryOrId === 'string' && window.Utils && Utils.getCountry) {
      c = Utils.getCountry(countryOrId);
    } else if (countryOrId && typeof countryOrId === 'object' && countryOrId.countryId && window.Utils && Utils.getCountry) {
      c = Utils.getCountry(countryOrId.countryId);
    }
    const cid = c && c.id ? String(c.id).toUpperCase() : '';
    if (cid && this.TAX_HAVEN_ISLAND_IDS.includes(cid)) {
      return {
        categoryLabel: 'Negara Pulau Bebas Cukai',
        annualFeeRate: 0,
        annualFeeCapUsd: 0,
        corporateTaxRate: 0,
        isTaxHaven: true
      };
    }

    const rawCorp = (c && typeof c.corporateTaxRate === 'number')
      ? c.corporateTaxRate
      : (c && typeof c.taxRate === 'number' ? c.taxRate : 0.20);
    const corporateTaxRate = Math.min(0.25, Math.max(0.15, Number(rawCorp) || 0.20));
    const salMult = Number((c && c.salaryMultiplier) || 0.5);

    if (salMult >= 1.1) {
      return {
        categoryLabel: 'Negara Maju',
        annualFeeRate: 0.015,
        annualFeeCapUsd: 25000000,
        corporateTaxRate,
        isTaxHaven: false
      };
    }
    if (salMult >= 0.45) {
      return {
        categoryLabel: 'Negara Membangun',
        annualFeeRate: 0.005,
        annualFeeCapUsd: 10000000,
        corporateTaxRate,
        isTaxHaven: false
      };
    }
    return {
      categoryLabel: 'Negara Mundur',
      annualFeeRate: 0.001,
      annualFeeCapUsd: 2000000,
      corporateTaxRate,
      isTaxHaven: false
    };
  },

  getTrustDomicileCountry(s) {
    if (!s) return null;
    const domId = (s.familyTrust && s.familyTrust.domicileCountry) || s.countryId || 'MY';
    return (window.Utils && Utils.getCountry) ? Utils.getCountry(domId) : null;
  },

  getCorporateTaxRate(s) {
    const c = this.getTrustDomicileCountry(s);
    return this.getTrustCountryRates(c).corporateTaxRate;
  },

  getTrustSetupCost(s, targetCountryId = null) {
    const cid = (s && s.countryId) || 'MY';
    const base = this.getTrustSetupFee(s);
    const destId = targetCountryId || cid;
    if (destId === cid) {
      return { total: base, base, proxyFee: 0, isOffshore: false, rates: this.getTrustCountryRates(cid) };
    }
    const rates = this.getTrustCountryRates(destId);
    const proxyUsd = rates.isTaxHaven ? 250000 : 100000;
    const proxyFee = Utils.usdToLocal(proxyUsd, cid);
    return { total: base + proxyFee, base, proxyFee, isOffshore: true, rates };
  },

  getTrustRelocateFee(s) {
    if (!s) return 0;
    const cid = s.countryId || 'MY';
    const raw = Math.round(this.getTrustNetWorth(s) * 0.005);
    const minFee = Utils.usdToLocal(150000, cid);
    const maxFee = Utils.usdToLocal(5000000, cid);
    return Math.min(maxFee, Math.max(minFee, raw));
  },

  toggleTrustDomicileLock(s) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (!s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    s.familyTrust.isDomicileLocked = !s.familyTrust.isDomicileLocked;
    const domC = this.getTrustDomicileCountry(s);
    const domName = domC ? `${domC.flag} ${domC.name}` : (s.familyTrust.domicileCountry || s.countryId);
    GameState.addJournalEntry(
      s.familyTrust.isDomicileLocked
        ? `🔒 Domisil Tabung Yayasan Keluarga dikunci di ${domName} — kekal di negara ini walaupun anda berhijrah.`
        : `🔓 Kunci domisil Tabung Yayasan Keluarga dibuka — pendaftaran Yayasan akan mengikut negara baharu jika anda berhijrah.`
    );
    GameState.save();
    return {
      ok: true,
      msg: s.familyTrust.isDomicileLocked
        ? `Domisil Yayasan dikunci di ${domName}.`
        : 'Kunci domisil Yayasan dibuka.'
    };
  },

  relocateTrustDomicile(s, targetCountryId = null, paySource = 'auto') {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pemindahan pendaftaran disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pemindahan domisil dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }
    const destId = targetCountryId || s.countryId;
    if (s.familyTrust.domicileCountry === destId) {
      return { ok: false, msg: 'Yayasan sudah pun didaftarkan di negara tersebut.' };
    }
    const fee = this.getTrustRelocateFee(s);
    const trustBal = Math.max(0, Math.round(s.familyTrust.balance || 0));
    const persBal = Math.max(0, Math.round(s.money || 0));
    if (paySource === 'trust') {
      if (trustBal < fee) return { ok: false, msg: `Baki tunai Yayasan tidak mencukupi (Yuran Proksi: ${Utils.formatMoney(fee, s.countryId)}).` };
      s.familyTrust.balance -= fee;
      if (fee > 0) this.logTrustCashFlow(s, -fee, 'Yuran Proksi Pindah Domisil Yayasan', 'pengurusan');
    } else if (paySource === 'personal') {
      if (persBal < fee) return { ok: false, msg: `Baki tunai peribadi tidak mencukupi (Yuran Proksi: ${Utils.formatMoney(fee, s.countryId)}).` };
      s.money -= fee;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -fee, 'Yuran Proksi Penstrukturan Yayasan', 'yayasan');
    } else {
      if (trustBal >= fee) {
        s.familyTrust.balance -= fee;
        if (fee > 0) this.logTrustCashFlow(s, -fee, 'Yuran Proksi Pindah Domisil Yayasan', 'pengurusan');
      } else if (persBal >= fee) {
        s.money -= fee;
        if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -fee, 'Yuran Proksi Penstrukturan Yayasan', 'yayasan');
      } else if (trustBal + persBal >= fee) {
        const rem = fee - trustBal;
        s.familyTrust.balance = 0;
        if (trustBal > 0) this.logTrustCashFlow(s, -trustBal, 'Yuran Proksi Pindah Domisil Yayasan', 'pengurusan');
        s.money -= rem;
        if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -rem, 'Yuran Proksi Penstrukturan Yayasan', 'yayasan');
      } else {
        return { ok: false, msg: `Baki tidak mencukupi — yuran penstrukturan proksi ialah ${Utils.formatMoney(fee, s.countryId)}.` };
      }
    }
    const newC = (window.Utils && Utils.getCountry) ? Utils.getCountry(destId) : null;
    s.familyTrust.domicileCountry = destId;
    s.familyTrust.isDomicileLocked = true;
    const newRates = this.getTrustCountryRates(newC);
    s.familyTrust.feeRate = Number((newRates.annualFeeRate * 100).toFixed(2));
    GameState.addJournalEntry(
      `🌐 Firma proksi berjaya memindahkan pendaftaran domisil Tabung Yayasan Keluarga ke ${newC ? `${newC.flag} ${newC.name}` : destId} (${newRates.categoryLabel} • Yuran ${s.familyTrust.feeRate}%/thn) dengan yuran penstrukturan ${Utils.formatMoney(fee, s.countryId)}.`,
      'milestone'
    );
    GameState.save();
    return { ok: true, msg: `Domisil Yayasan berjaya dipindahkan ke ${newC ? newC.name : destId}!` };
  },

  pruneTrustCashFlowLog(s, ft) {
    if (!ft) return;
    if (!Array.isArray(ft.cashFlowLog)) ft.cashFlowLog = [];
    // Migrasi selamat untuk save lama sebelum pemangkasan
    if (typeof ft.lifetimeCashIn !== 'number' || Number.isNaN(ft.lifetimeCashIn) || typeof ft.lifetimeCashOut !== 'number' || Number.isNaN(ft.lifetimeCashOut)) {
      let sumIn = 0;
      let sumOut = 0;
      ft.cashFlowLog.forEach(tr => {
        if (!tr) return;
        const amt = Math.max(0, Math.round(Number(tr.amount) || 0));
        if (tr.type === 'in') sumIn += amt;
        else sumOut += amt;
      });
      if (typeof ft.lifetimeCashIn !== 'number' || Number.isNaN(ft.lifetimeCashIn)) ft.lifetimeCashIn = Math.round(sumIn);
      if (typeof ft.lifetimeCashOut !== 'number' || Number.isNaN(ft.lifetimeCashOut)) ft.lifetimeCashOut = Math.round(sumOut);
    }
    const curYear = Number(s && s.year) || 2026;
    const minYear = curYear - 2;
    ft.cashFlowLog = ft.cashFlowLog.filter(tr => tr && Number(tr.year) >= minYear);
    if (ft.cashFlowLog.length > 250) {
      ft.cashFlowLog = ft.cashFlowLog.slice(0, 250);
    }
  },

  logTrustCashFlow(s, delta, label = 'Transaksi Yayasan', category = 'yayasan') {
    if (!s || !s.familyTrust) return;
    const num = Math.round(Number(delta) || 0);
    if (!Number.isFinite(num) || num === 0) return;
    const ft = s.familyTrust;
    if (!Array.isArray(ft.cashFlowLog)) ft.cashFlowLog = [];
    if (typeof ft.lifetimeCashIn !== 'number' || typeof ft.lifetimeCashOut !== 'number') {
      this.pruneTrustCashFlowLog(s, ft);
    }
    const absAmt = Math.abs(num);
    if (num > 0) ft.lifetimeCashIn = Math.round((ft.lifetimeCashIn || 0) + absAmt);
    else ft.lifetimeCashOut = Math.round((ft.lifetimeCashOut || 0) + absAmt);

    ft.cashFlowLog.unshift({
      year: Number(s.year) || 2026,
      age: Number(s.age) || 0,
      type: num > 0 ? 'in' : 'out',
      amount: absAmt,
      balanceAfter: Math.max(0, Math.round(Number(ft.balance) || 0)),
      label: String(label).slice(0, 90),
      category: String(category || 'yayasan')
    });
    this.pruneTrustCashFlowLog(s, ft);
  },

  getTrustCashFlowSummary(s) {
    const ft = s && s.familyTrust;
    const logs = (ft && Array.isArray(ft.cashFlowLog)) ? ft.cashFlowLog : [];
    const curYear = Number(s && s.year) || 2026;
    let yearlyInflow = 0;
    let yearlyOutflow = 0;
    for (const tr of logs) {
      if (!tr || Number(tr.year) !== curYear) continue;
      const amt = Math.max(0, Math.round(Number(tr.amount) || 0));
      if (tr.type === 'in') yearlyInflow += amt;
      else yearlyOutflow += amt;
    }
    return {
      yearlyInflow,
      yearlyOutflow,
      netCashFlow: yearlyInflow - yearlyOutflow,
      recentTransactions: logs.slice(0, 6).map(tr => ({
        year: tr.year,
        type: tr.type,
        amount: tr.amount,
        label: tr.label
      }))
    };
  },

  convertTrustCurrency(s, fromId, toId) {
    if (!s || !s.familyTrust || !fromId || !toId || fromId === toId) return;
    if (!window.Utils || !Utils.convertMoney) return;
    const ft = s.familyTrust;
    ft.balance = Math.max(0, Utils.convertMoney(ft.balance || 0, fromId, toId));
    if (Array.isArray(ft.cashFlowLog)) {
      ft.cashFlowLog.forEach(tr => {
        if (!tr) return;
        if (typeof tr.amount === 'number' && Number.isFinite(tr.amount)) {
          tr.amount = Math.max(0, Math.round(Utils.convertMoney(tr.amount, fromId, toId)));
        }
        if (typeof tr.balanceAfter === 'number' && Number.isFinite(tr.balanceAfter)) {
          tr.balanceAfter = Math.max(0, Math.round(Utils.convertMoney(tr.balanceAfter, fromId, toId)));
        }
      });
    }
    if (ft.unpaidFees > 0) ft.unpaidFees = Math.max(0, Utils.convertMoney(ft.unpaidFees, fromId, toId));
    if (ft.prevTotalValue > 0) ft.prevTotalValue = Math.max(0, Utils.convertMoney(ft.prevTotalValue, fromId, toId));
    if (ft.baselineValue > 0) ft.baselineValue = Math.max(0, Utils.convertMoney(ft.baselineValue, fromId, toId));
    if (Array.isArray(ft.assets)) {
      ft.assets.forEach(a => {
        if (!a) return;
        if (typeof a.value === 'number') a.value = Math.max(0, Utils.convertMoney(a.value, fromId, toId));
        if (typeof a.purchasePrice === 'number') a.purchasePrice = Math.max(0, Utils.convertMoney(a.purchasePrice, fromId, toId));
        if (typeof a.upkeep === 'number') a.upkeep = Math.max(0, Utils.convertMoney(a.upkeep, fromId, toId));
      });
    }
    if (Array.isArray(ft.investments)) {
      ft.investments.forEach(h => {
        if (!h) return;
        if (typeof h.totalCost === 'number') h.totalCost = Math.max(0, Utils.convertMoney(h.totalCost, fromId, toId));
      });
    }
    ft.isDomicileLocked = true;
  },

  getTrustAssetsValue(s) {
    if (!s || !s.familyTrust || !Array.isArray(s.familyTrust.assets)) return 0;
    return Math.round(s.familyTrust.assets.reduce((acc, a) => acc + Math.max(0, Number(a && a.value) || 0), 0));
  },

  getTrustInvestmentUnitPrice(s, holding) {
    if (!s || !holding) return 100;
    const inst = (window.AssetsData && AssetsData.INVESTMENTS)
      ? AssetsData.INVESTMENTS.find(x => x.id === holding.instId)
      : null;
    const marketInfo = s.assetMarket && s.assetMarket.invPrices && s.assetMarket.invPrices[holding.instId];
    const fallback = (window.AssetsEngine && AssetsEngine._scaleUsdToLocal)
      ? AssetsEngine._scaleUsdToLocal(inst ? inst.baseUnitUsd : 100, s.countryId, false)
      : 100;
    let price = (marketInfo && marketInfo.price) || fallback;
    if (holding.instId === 'inv_fd_bank' && holding.units > 0) {
      const avgBuy = Math.round((holding.totalCost || 0) / holding.units);
      price = Math.max(price, avgBuy);
    }
    return Math.max(1, Math.round(price));
  },

  getTrustInvestmentsValue(s) {
    if (!s || !s.familyTrust || !Array.isArray(s.familyTrust.investments)) return 0;
    return Math.round(s.familyTrust.investments.reduce((acc, h) => {
      if (!h || (h.units || 0) <= 0) return acc;
      return acc + Math.round(h.units * this.getTrustInvestmentUnitPrice(s, h));
    }, 0));
  },

  getTrustNetWorth(s) {
    if (!s) return 0;
    this.ensureFamilyTrust(s);
    return Math.max(0, Math.round((s.familyTrust.balance || 0) + this.getTrustAssetsValue(s) + this.getTrustInvestmentsValue(s)));
  },

  getTrustPerformancePct(s) {
    if (!s) return { pct: 0, hasBaseline: false };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    const currentVal = this.getTrustNetWorth(s);
    const refVal = ft.prevTotalValue > 0 ? ft.prevTotalValue : ft.baselineValue;
    if (!refVal || refVal <= 0) return { pct: 0, hasBaseline: false };
    const pct = ((currentVal - refVal) / refVal) * 100;
    return { pct: Number(pct.toFixed(1)), hasBaseline: true };
  },

  _adjustTrustBasis(s, delta) {
    if (!s || !s.familyTrust) return;
    const ft = s.familyTrust;
    if (ft.prevTotalValue > 0) ft.prevTotalValue = Math.max(0, Math.round(ft.prevTotalValue + delta));
    ft.baselineValue = Math.max(0, Math.round((ft.baselineValue || 0) + delta));
  },

  getTrustSetupFee(s) {
    if (!s) return 0;
    return Utils.usdToLocal(5000, s.countryId || 'MY');
  },

  getTrustAnnualFee(s) {
    if (!s) return 0;
    this.ensureFamilyTrust(s);
    const c = this.getTrustDomicileCountry(s);
    const rates = this.getTrustCountryRates(c);
    if (!rates || rates.annualFeeRate <= 0) return 0;
    const trustWealth = this.getTrustNetWorth(s);
    const rawFee = Math.max(0, Math.round(trustWealth * rates.annualFeeRate));
    if (rates.annualFeeCapUsd > 0) {
      const capLocal = Utils.usdToLocal(rates.annualFeeCapUsd, s.countryId || 'MY');
      return Math.min(rawFee, capLocal);
    }
    return rawFee;
  },

  FUND_MANAGER_YEAR_DISCOUNT: {
    1: 1.00,
    2: 0.95,
    3: 0.90,
    5: 0.85
  },

  FUND_MANAGER_TIER_PRICING: {
    junior: { mult: 0.6, minUsd: 2500, maxUsd: 3000000 },
    profesional: { mult: 1.0, minUsd: 10000, maxUsd: 6000000 },
    elit: { mult: 1.5, minUsd: 25000, maxUsd: 10000000 }
  },

  calculateFundManagerFee(s, trust = null, managerTierOrId = 'profesional', years = 1) {
    const cid = (s && s.countryId) || 'MY';
    const yrs = Math.max(1, Math.round(Number(years) || 1));
    const discountMult = this.FUND_MANAGER_YEAR_DISCOUNT[yrs]
      ?? Math.max(0.85, Number((1 - Math.min(0.15, (yrs - 1) * 0.04)).toFixed(2)));
    const tierKey = String(managerTierOrId || 'profesional').toLowerCase();
    const tierCfg = this.FUND_MANAGER_TIER_PRICING[tierKey] || this.FUND_MANAGER_TIER_PRICING.profesional;

    const trustNetWorthLocal = trust && typeof trust.balance === 'number' && !s
      ? Math.max(0, trust.balance)
      : Math.max(0, this.getTrustNetWorth(s));
    const trustUsd = Utils.localToUsd(trustNetWorthLocal, cid);

    // Kadar berperingkat progresif tahunan (USD)
    const tier1 = Math.min(trustUsd, 10000000) * 0.005;                                          // $0 – $10M: 0.50%
    const tier2 = Math.max(0, Math.min(trustUsd, 100000000) - 10000000) * 0.0025;                // $10M – $100M: 0.25%
    const tier3 = Math.max(0, Math.min(trustUsd, 1000000000) - 100000000) * 0.001;               // $100M – $1B: 0.10%
    const tier4 = Math.max(0, trustUsd - 1000000000) * 0.0002;                                   // > $1B: 0.02%

    // Kenakan min & hard cap pada yuran TAHUNAN dahulu sebelum darab tempoh & diskaun
    const rawAnnualUsd = (tier1 + tier2 + tier3 + tier4) * tierCfg.mult;
    const isCapped = rawAnnualUsd > tierCfg.maxUsd;
    const annualUsd = Math.max(tierCfg.minUsd, Math.min(tierCfg.maxUsd, rawAnnualUsd));
    const annualFeeLocal = Math.max(1, Math.round(Utils.usdToLocal(annualUsd, cid)));

    const feeLocal = Math.max(1, Math.round(annualFeeLocal * yrs * discountMult));
    const feeUsd = Math.round(annualUsd * yrs * discountMult);
    const effectiveRatePct = trustUsd > 0 ? Number(((annualUsd / trustUsd) * 100).toFixed(2)) : 0;

    return {
      feeLocal,
      feeUsd,
      annualFeeLocal,
      annualUsd: Math.round(annualUsd),
      discountMult,
      effectiveRatePct,
      isCapped,
      minUsd: tierCfg.minUsd,
      maxUsd: tierCfg.maxUsd
    };
  },

  getFundManagerOffers(s, selectedYears = 1) {
    this.ensureFamilyTrust(s);
    const yrs = [1, 2, 3, 5].includes(Number(selectedYears)) ? Number(selectedYears) : 1;
    const tiers = [
      {
        tier: 'junior',
        icon: '📋',
        title: 'Pengurus Dana Junior',
        desc: 'Yuran lantikan mampu milik; pengurusan asas tetapi terdedah kepada kesilapan audit dan risiko pecah amanah.',
        mult: 0.6
      },
      {
        tier: 'profesional',
        icon: '💼',
        title: 'Pengurus Korporat Profesional',
        desc: 'Yuran sederhana; pematuhan cukai lebih teratur dan risiko terkawal.',
        mult: 1.0
      },
      {
        tier: 'elit',
        icon: '🏆',
        title: 'Pengurus Dana Elit (Padu)',
        desc: 'Yuran lantikan premium; pengurusan aset mantap serta perlindungan kukuh terhadap audit cukai dan pecah amanah.',
        mult: 1.5
      }
    ];
    return tiers.map(t => {
      const calc = this.calculateFundManagerFee(s, s.familyTrust, t.tier, yrs);
      return {
        ...t,
        years: yrs,
        ratePct: calc.effectiveRatePct,
        rateLabel: calc.isCapped ? `Had Maks (${calc.effectiveRatePct}%)` : `${calc.effectiveRatePct}%`,
        isCapped: calc.isCapped,
        cost: calc.feeLocal
      };
    });
  },

  FUND_REPORT_WORKER_URL,
  _fundReportLoading: false,
  MAX_FUND_MANAGER_YEARS: 10,
  MAX_TRUST_COLLECTIBLES: 20,

  hireFundManager(s, tier, selectedYears = 1) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh melantik pengurus dana semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Sila tubuhkan Tabung Yayasan Keluarga dahulu.' };

    const yrs = [1, 2, 3, 5].includes(Number(selectedYears)) ? Number(selectedYears) : 1;
    const curMgr = s.familyTrust.fundManager;
    const currentYears = (curMgr && Number(curMgr.yearsLeft)) || 0;
    if (currentYears >= this.MAX_FUND_MANAGER_YEARS) {
      return { ok: false, msg: 'Tempoh kontrak maksimum (10 tahun) telah dicapai.' };
    }
    if (currentYears + yrs > this.MAX_FUND_MANAGER_YEARS) {
      return { ok: false, msg: `Melebihi had maksimum 10 tahun (baki kontrak semasa: ${currentYears} tahun).` };
    }
    const offer = this.getFundManagerOffers(s, yrs).find(o => o.tier === tier);
    if (!offer) return { ok: false, msg: 'Pilihan pengurus dana tidak sah.' };

    if (s.money >= offer.cost) {
      s.money -= offer.cost;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -offer.cost, `Upah Pengurus Dana (${yrs} Thn)`, 'yayasan');
    } else if (s.familyTrust.balance >= offer.cost) {
      s.familyTrust.balance -= offer.cost;
      this.logTrustCashFlow(s, -offer.cost, `Upah Pengurus Dana (${yrs} Thn)`, 'pengurusan');
    } else {
      return { ok: false, msg: `Baki tidak mencukupi — yuran lantikan (${yrs} tahun) ialah ${Utils.formatMoney(offer.cost, s.countryId)}.` };
    }

    const names = {
      junior: ['Encik Hakim', 'Cik Nadia', 'Encik Faizal', 'Cik Aina'],
      profesional: ['Dato\' Farid', 'Puan Marisa', 'Encik Kenneth Tan', 'Puan Syafiqah'],
      elit: ['Tan Sri Dr. Iskandar', 'Puan Sri Evelyn Wong', 'Dato\' Seri Azlan', 'Dr. Marcus Vance']
    };
    const mgrName = (curMgr && curMgr.tier === tier && curMgr.name) ? curMgr.name : Utils.pick(names[tier] || names.junior);
    s.familyTrust.fundManager = {
      tier,
      name: mgrName,
      yearsLeft: currentYears + yrs
    };
    GameState.addJournalEntry(
      `👔 Anda melantik ${mgrName} (${offer.title}) sebagai Pengurus Dana Yayasan Keluarga untuk kontrak ${yrs} tahun (${Utils.formatMoney(offer.cost, s.countryId)}).`,
      'milestone'
    );
    GameState.save();
    return { ok: true, msg: `${mgrName} (${offer.title}) dilantik untuk kontrak ${yrs} tahun!` };
  },

  buildFundReportPortfolioSummary(s, ft) {
    const fmt = (v) => Utils.formatMoney(Math.abs(Math.round(Number(v) || 0)), s.countryId);
    const fmtSigned = (v) => {
      const n = Math.round(Number(v) || 0);
      return `${n > 0 ? '+' : n < 0 ? '-' : ''}${fmt(n)}`;
    };
    const currentNetWorth = this.getTrustNetWorth(s);
    const invDefs = (window.AssetsData && Array.isArray(AssetsData.INVESTMENTS)) ? AssetsData.INVESTMENTS : [];

    const invItems = (Array.isArray(ft.investments) ? ft.investments : [])
      .filter(h => h && (h.units || 0) > 0)
      .map(h => {
        const inst = invDefs.find(x => x.id === h.instId);
        const name = (inst && inst.name) || h.name || h.instId || 'Pelaburan';
        const unitPrice = this.getTrustInvestmentUnitPrice(s, h);
        const currentVal = Math.round(h.units * unitPrice);
        const costBasis = Math.round(Number(h.totalCost) || 0);
        const pnl = currentVal - costBasis;
        const pnlPct = costBasis > 0 ? Number(((pnl / costBasis) * 100).toFixed(1)) : 0;
        const divRate = Number(inst && (inst.divYield || inst.dividendYield)) || 0;
        const estDividend = Math.round(currentVal * divRate);
        return {
          name,
          currentVal,
          pnl,
          pnlPct,
          estDividend,
          value: fmt(currentVal),
          profitLoss: fmtSigned(pnl),
          annualDividend: fmt(estDividend)
        };
      });

    const weakInvestments = [...invItems]
      .sort((a, b) => (a.pnlPct - b.pnlPct) || (a.pnl - b.pnl))
      .slice(0, 3)
      .map(({ name, value, profitLoss, annualDividend }) => ({
        name, value, profitLoss, annualDividend
      }));

    const topInvestments = [...invItems]
      .sort((a, b) => ((b.pnl + b.estDividend) - (a.pnl + a.estDividend)) || (b.currentVal - a.currentVal))
      .slice(0, 3)
      .map(({ name, value, profitLoss, annualDividend }) => ({
        name, value, profitLoss, annualDividend
      }));

    const assetItems = (Array.isArray(ft.assets) ? ft.assets : [])
      .filter(a => a && typeof a === 'object')
      .map(a => {
        const val = Math.max(0, Math.round(Number(a.value) || 0));
        const upkeep = Math.max(0, Math.round(Number(a.upkeep) || 0));
        const cat = a.trustAssetType || 'aset';
        let income = 0;
        if (cat === 'property') {
          income = Math.max(0, Math.round(Number(a.rentalIncome || a.rent) || (a.isRented ? val * 0.04 : 0)));
        } else if (cat === 'collectible' && a.isDisplayed) {
          income = Math.round(val * 0.015);
        }
        const netYearly = income - upkeep;
        return {
          name: a.name || a.title || 'Aset Yayasan',
          category: cat === 'property' ? 'Hartanah' : cat === 'vehicle' ? 'Kenderaan' : cat === 'collectible' ? 'Koleksi' : 'Aset',
          valueNum: val,
          netYearly,
          value: fmt(val),
          netAnnualCashflow: fmtSigned(netYearly)
        };
      });

    const weakAssets = [...assetItems]
      .sort((a, b) => (a.netYearly - b.netYearly) || ((a.netYearly / Math.max(1, a.valueNum)) - (b.netYearly / Math.max(1, b.valueNum))))
      .slice(0, 3)
      .map(({ name, category, value, netAnnualCashflow }) => ({
        name, category, value, netAnnualCashflow
      }));

    const topAssets = [...assetItems]
      .sort((a, b) => (b.netYearly - a.netYearly) || (b.valueNum - a.valueNum))
      .slice(0, 3)
      .map(({ name, category, value, netAnnualCashflow }) => ({
        name, category, value, netAnnualCashflow
      }));

    const balance = Math.max(0, Math.round(ft.balance || 0));
    const idleCashPct = currentNetWorth > 0 ? Number(((balance / currentNetWorth) * 100).toFixed(1)) : 0;
    const bufferInfo = this.getTrustCashBuffer(s, ft);
    const bufferLocal = Math.max(0, Math.round(bufferInfo.bufferLocal || 0));
    const spendableLocal = Math.max(0, Math.round(balance - bufferLocal));
    const domC = this.getTrustDomicileCountry(s);
    const rates = this.getTrustCountryRates(domC);

    return {
      idleCashPct,
      spendableCash: fmt(spendableLocal),
      bufferCash: fmt(bufferLocal),
      spendableCashNum: spendableLocal,
      weakInvestments,
      topInvestments,
      weakAssets,
      topAssets,
      isTaxHaven: Boolean(rates.isTaxHaven),
      domicileName: domC ? domC.name : ft.domicileCountry
    };
  },

  _buildFallbackFundReport(payload) {
    const dir = payload.profitLossDirection;
    const nada = dir === 'untung' && payload.flaggedRisks.length <= 1
      ? 'Optimis'
      : (dir === 'rugi' || payload.flaggedRisks.length >= 2 ? 'Defensif' : 'Berhati-hati');
    const tajuk = dir === 'untung'
      ? `Prestasi Positif Yayasan Tahun ${payload.year}`
      : dir === 'rugi'
        ? `Semakan Semula Risiko & Pemulihan Tahun ${payload.year}`
        : `Kestabilan Aset Yayasan Tahun ${payload.year}`;

    const topInv = (payload.topInvestments || [])[0];
    const weakInv = (payload.weakInvestments || [])[0];
    const topAsset = (payload.topAssets || [])[0];
    const weakAsset = (payload.weakAssets || [])[0];

    const untungRugi = dir === 'untung'
      ? `Nilai bersih Yayasan naik ${payload.profitLossFormatted} kepada ${payload.netWorthFormatted}${topInv ? `, dipacu oleh ${topInv.name} (${topInv.profitLoss})` : ''}. Tunai melahu berada pada ${payload.idleCashPct || 0}% (${payload.cashBalanceFormatted}).`
      : dir === 'rugi'
        ? `Nilai bersih Yayasan susut ${payload.profitLossFormatted} kepada ${payload.netWorthFormatted}${weakInv ? `, ditekan oleh ${weakInv.name} (${weakInv.profitLoss})` : ''}. Tunai melahu semasa ialah ${payload.idleCashPct || 0}% (${payload.cashBalanceFormatted}).`
        : `Nilai bersih Yayasan kekal stabil pada ${payload.netWorthFormatted} dengan tunai melahu ${payload.idleCashPct || 0}% (${payload.cashBalanceFormatted}).`;

    const asetBerisiko = payload.flaggedRisks.length > 0
      ? payload.flaggedRisks.join(' • ')
      : 'Tiada risiko kritikal dikesan pada struktur aset dan kecairan Yayasan tahun ini.';

    const sellParts = [];
    if (weakInv) {
      sellParts.push(String(weakInv.profitLoss || '').startsWith('-')
        ? `Jual ${weakInv.name} (${weakInv.profitLoss}) untuk hentikan kerugian modal`
        : `Pertimbangkan kurangkan atau ambil untung separa pada ${weakInv.name} (${weakInv.profitLoss}) kerana pulangan paling perlahan`);
    }
    if (weakAsset && String(weakAsset.netAnnualCashflow || '').startsWith('-')) {
      sellParts.push(`Singkirkan ${weakAsset.name} (${weakAsset.category}, bersih ${weakAsset.netAnnualCashflow}/thn) yang mengeringkan tunai Yayasan`);
    }
    const cadanganJual = sellParts.length > 0
      ? `${sellParts.join('; ')}.`
      : 'Tiada aset atau pelaburan kritikal yang rugi; kekalkan pegangan sedia ada buat masa ini.';

    const keepParts = [];
    if (topInv) keepParts.push(`Kekalkan ${topInv.name} (${topInv.value}, dividen ${topInv.annualDividend}/thn) sebagai teras pelaburan`);
    if (topAsset) keepParts.push(`Pertahankan ${topAsset.name} (${topAsset.category}, bersih ${topAsset.netAnnualCashflow}/thn)`);
    if ((payload.idleCashPct || 0) >= 20 && payload.spendableCash) {
      keepParts.push(`Laburkan sebahagian baki boleh guna (${payload.spendableCash}) ke hartanah sewaan atau koleksi melalui belian terus Yayasan`);
    }
    const cadanganSimpan = keepParts.length > 0
      ? `${keepParts.join('. ')}.`
      : `Kekalkan rizab penampan tunai (${payload.bufferCash || payload.cashBalanceFormatted}) sementara menunggu peluang belian aset Yayasan.`;

    const actionSteps = [];
    if ((payload.auditHeat || 0) >= 0.5) {
      actionSteps.push(`Audit Heat kini ${payload.auditHeat} — pindahkan domisil Yayasan ke negara patuh cukai rendah atau pastikan rizab penampan ${payload.bufferCash || payload.cashBalanceFormatted} sedia untuk persediaan audit`);
    }
    if (payload.unpaidFees > 0) {
      actionSteps.push('Jelaskan tunggakan yuran Yayasan segera supaya status Yayasan tidak digantung');
    }
    if ((payload.idleCashPct || 0) >= 25 && payload.spendableCash) {
      actionSteps.push(`Gunakan baki boleh guna ${payload.spendableCash} di Tab Aset (pilihan Tunai Yayasan) untuk mengurangkan tunai melahu`);
    }
    if (actionSteps.length === 0) {
      actionSteps.push(`Kekalkan pematuhan domisil di ${payload.domicileCountry} dan pastikan tunai cair melebihi penampan ${payload.bufferCash || payload.cashBalanceFormatted}`);
    }
    const tindakanSegera = actionSteps.slice(0, 3).map((st, idx) => `${idx + 1}. ${st}.`).join(' ');

    const pelanJangkaPanjang = payload.flaggedRisks.length > 0
      ? `Utamakan kawalan risiko di ${payload.domicileCountry}, kekalkan baki penampan ${payload.bufferCash || payload.cashBalanceFormatted}, dan alihkan modal secara berperingkat ke aset penjana tunai.`
      : `Teruskan pengembangan aset teras${topInv ? ` seperti ${topInv.name}` : ''}${topAsset ? ` dan ${topAsset.name}` : ''} sambil mengekalkan disiplin penampan tunai Yayasan di ${payload.domicileCountry}.`;

    return {
      year: payload.year,
      tajuk,
      nadaPasaran: nada,
      untungRugi,
      asetBerisiko,
      cadanganJual,
      cadanganSimpan,
      tindakanSegera,
      pelanJangkaPanjang,
      profitLossFormatted: payload.profitLossFormatted,
      profitLossDirection: dir
    };
  },

  isFundManagerActive(s) {
    const fm = s && s.familyTrust && s.familyTrust.active && s.familyTrust.fundManager;
    return Boolean(fm && fm.active !== false && Number(fm.yearsLeft) > 0);
  },

  async generateYearlyFundReport(s, prevNetWorth) {
    if (!this.isFundManagerActive(s)) return null;
    if (!s || !s.familyTrust || !s.familyTrust.active) return null;
    const ft = s.familyTrust;
    if (!ft.fundManager || (ft.fundManager.yearsLeft || 0) <= 0) return null;

    const currentNetWorth = this.getTrustNetWorth(s);
    const prevVal = Math.max(0, Math.round(Number(prevNetWorth) || 0));
    const netProfitLoss = currentNetWorth - prevVal;
    const dir = netProfitLoss > 0 ? 'untung' : netProfitLoss < 0 ? 'rugi' : 'mendatar';
    const sign = netProfitLoss > 0 ? '+' : netProfitLoss < 0 ? '-' : '';
    const fmt = (v) => Utils.formatMoney(Math.abs(v), s.countryId);
    const profitLossFormatted = `${sign}${fmt(netProfitLoss)}`;

    const domC = this.getTrustDomicileCountry(s);
    const rates = this.getTrustCountryRates(domC);
    const nextAnnualFee = this.getTrustAnnualFee(s);
    const invVal = this.getTrustInvestmentsValue(s);
    const propCount = (ft.assets || []).filter(a => a && a.trustAssetType === 'property').length;
    const vehCount = (ft.assets || []).filter(a => a && a.trustAssetType === 'vehicle').length;
    const dispColCount = (ft.assets || []).filter(a => a && a.trustAssetType === 'collectible' && a.isDisplayed).length;

    const flaggedRisks = [];
    if (currentNetWorth > 0 && (invVal / currentNetWorth) > 0.60) {
      flaggedRisks.push('Pendedahan pelaburan/saham melebihi 60% daripada jumlah nilai bersih Yayasan.');
    }
    if (nextAnnualFee > 0 && (ft.balance || 0) < nextAnnualFee) {
      flaggedRisks.push('Baki tunai cair Yayasan tidak mencukupi untuk menampung anggaran yuran tahunan hadapan.');
    }
    if (!rates.isTaxHaven && rates.annualFeeRate >= 0.015) {
      flaggedRisks.push(`Domisil semasa (${domC ? domC.name : ft.domicileCountry}) mengenakan kadar yuran tahunan tinggi.`);
    }
    if ((ft.unpaidFees || 0) > 0) {
      flaggedRisks.push(`Terdapat tunggakan yuran Yayasan sebanyak ${fmt(ft.unpaidFees)}.`);
    }
    if ((ft.auditHeat || 0) >= 0.5) {
      flaggedRisks.push(`Tahap perhatian audit pihak berkuasa sedang meningkat (Audit Heat: ${Number(ft.auditHeat || 0)}).`);
    }

    const summary = this.buildFundReportPortfolioSummary(s, ft);

    const payload = {
      year: s.year || 2026,
      domicileCountry: `${domC ? domC.name : ft.domicileCountry} (${Number((rates.annualFeeRate * 100).toFixed(2))}%/thn)`,
      netWorthFormatted: fmt(currentNetWorth),
      profitLossFormatted,
      profitLossDirection: dir,
      cashBalanceFormatted: fmt(ft.balance || 0),
      idleCashPct: summary.idleCashPct,
      spendableCash: summary.spendableCash,
      bufferCash: summary.bufferCash,
      unpaidFees: Math.max(0, Math.round(ft.unpaidFees || 0)),
      auditHeat: Number(ft.auditHeat) || 0,
      contractYearsLeft: Number(ft.fundManager.yearsLeft) || 0,
      assetSummary: {
        pelaburanCount: (ft.investments || []).length,
        pelaburanValue: fmt(invVal),
        hartanahCount: propCount,
        kenderaanCount: vehCount,
        pusakaDipamerkanCount: dispColCount
      },
      weakInvestments: summary.weakInvestments,
      topInvestments: summary.topInvestments,
      weakAssets: summary.weakAssets,
      topAssets: summary.topAssets,
      flaggedRisks,
      cashFlowSummary: this.getTrustCashFlowSummary(s)
    };

    const fallbackReport = this._buildFallbackFundReport(payload);
    this._fundReportLoading = true;

    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
      try {
        const resp = await fetch(this.FUND_REPORT_WORKER_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (resp && resp.ok) {
          const data = await resp.json();
          if (data && data.untungRugi && data.asetBerisiko && data.pelanJangkaPanjang) {
            ft.latestFundReport = {
              year: payload.year,
              tajuk: String(data.tajuk || fallbackReport.tajuk).slice(0, 120),
              nadaPasaran: ['Optimis', 'Berhati-hati', 'Defensif'].includes(data.nadaPasaran) ? data.nadaPasaran : fallbackReport.nadaPasaran,
              untungRugi: String(data.untungRugi).slice(0, 360),
              asetBerisiko: String(data.asetBerisiko).slice(0, 360),
              cadanganJual: data.cadanganJual ? String(data.cadanganJual).slice(0, 360) : fallbackReport.cadanganJual,
              cadanganSimpan: data.cadanganSimpan ? String(data.cadanganSimpan).slice(0, 360) : fallbackReport.cadanganSimpan,
              tindakanSegera: data.tindakanSegera ? String(data.tindakanSegera).slice(0, 420) : fallbackReport.tindakanSegera,
              pelanJangkaPanjang: String(data.pelanJangkaPanjang).slice(0, 360),
              profitLossFormatted,
              profitLossDirection: dir
            };
          } else {
            ft.latestFundReport = fallbackReport;
          }
        } else {
          ft.latestFundReport = fallbackReport;
        }
      } catch (e) {
        if (timer) clearTimeout(timer);
        ft.latestFundReport = fallbackReport;
      }
    } catch (e) {
      ft.latestFundReport = fallbackReport;
    } finally {
      this._fundReportLoading = false;
      if (window.GameState && GameState.save) GameState.save();
      if (document.getElementById('trust-fund-report-card') && window.Modals && Modals.showWasiatModal) {
        Modals.showWasiatModal();
      }
    }
    return ft.latestFundReport;
  },

  getTrustDirectPurchaseFee(s, ft, baseCost, purchaseType = 'asset') {
    const cost = Math.max(0, Math.round(Number(baseCost) || 0));
    if (!s || !ft || cost <= 0 || !this.isTrustOffshore(s)) {
      return { fee: 0, rate: 0, label: '' };
    }
    const domC = this.getTrustDomicileCountry(s);
    const rates = this.getTrustCountryRates(domC);
    const isTaxHaven = Boolean(rates && rates.isTaxHaven);
    const isInv = purchaseType === 'investment';
    const rate = isInv ? (isTaxHaven ? 0.02 : 0.01) : (isTaxHaven ? 0.04 : 0.02);
    const label = isInv ? 'Yuran Brokeraj Luar Pesisir' : 'Yuran Perantara SPV';
    const minFee = Math.max(1, Math.round(Utils.usdToLocal(500, s.countryId || 'MY')));
    const fee = Math.max(minFee, Math.round(cost * rate));
    return { fee: Math.round(fee), rate, label };
  },

  buyAssetWithTrust(s, assetPayload, totalCost) {
    if (!s || !assetPayload) return { ok: false, msg: 'Maklumat pembelian aset Yayasan tidak sah.' };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pembelian aset disekat semasa dalam tahanan.' };
    if (!ft.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if (ft.lapsed) return { ok: false, msg: 'Pembelian menggunakan Tunai Yayasan disekat kerana Yayasan sedang digantung.' };

    const assetType = assetPayload.trustAssetType || 'property';
    if (assetType === 'collectible') {
      const trustColCount = (ft.assets || []).filter(x => x && x.trustAssetType === 'collectible').length;
      if (trustColCount >= this.MAX_TRUST_COLLECTIBLES) {
        return { ok: false, msg: `Peti besi pusaka Yayasan penuh (${trustColCount}/${this.MAX_TRUST_COLLECTIBLES}). Lelong item lama dahulu.` };
      }
    }

    const baseCost = Math.max(0, Math.round(Number(totalCost) || 0));
    const feeInfo = this.getTrustDirectPurchaseFee(s, ft, baseCost, 'asset');
    const totalDebit = baseCost + feeInfo.fee;
    const buf = this.getTrustCashBuffer(s, ft);
    if (buf.trustCashLocal < totalDebit) {
      return { ok: false, msg: 'Baki tunai Yayasan tidak mencukupi untuk pembelian aset ini (termasuk yuran berkaitan).' };
    }
    if (totalDebit > buf.spendableLocal) {
      return {
        ok: false,
        msg: `Jumlah tolakan (${Utils.formatMoney(totalDebit, s.countryId)}) melebihi baki boleh guna Yayasan (${Utils.formatMoney(buf.spendableLocal, s.countryId)}). Penampan keselamatan ${Utils.formatMoney(buf.bufferLocal, s.countryId)} wajib dikekalkan.`
      };
    }

    const assetName = String(assetPayload.name || 'Aset Yayasan');
    ft.balance = Math.round((ft.balance || 0) - totalDebit);
    if (baseCost > 0) this.logTrustCashFlow(s, -baseCost, `Pembelian Aset Yayasan: ${assetName}`, 'aset');
    if (feeInfo.fee > 0) this.logTrustCashFlow(s, -feeInfo.fee, `${feeInfo.label}: ${assetName}`, 'yuran');

    const trustAsset = {
      ...assetPayload,
      mortgage: 0,
      annualMortgage: 0,
      trustAssetType: assetType,
      owner: 'trust',
      inTrust: true,
      isInTrust: true
    };
    ft.assets.push(trustAsset);
    this.deduplicateTrustAssets(s);
    if (baseCost > 0) this._adjustTrustBasis(s, baseCost);

    const feeNote = feeInfo.fee > 0 ? ` + ${feeInfo.label} ${Utils.formatMoney(feeInfo.fee, s.countryId)}` : '';
    GameState.addJournalEntry(
      `🏛️ Tabung Yayasan Keluarga membeli terus ${trustAsset.icon || '🏛️'} ${assetName} secara tunai penuh (${Utils.formatMoney(baseCost, s.countryId)}${feeNote}) daripada Tunai Yayasan.`,
      'milestone'
    );
    GameState.save();
    return { ok: true, asset: trustAsset, msg: `${assetName} dibeli terus ke dalam Tabung Yayasan Keluarga!` };
  },

  buyInvestmentWithTrust(s, instId, amountLocal) {
    if (!s || !instId) return { ok: false, msg: 'Maklumat pelaburan Yayasan tidak sah.' };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Akaun dagangan disekat semasa dalam tahanan.' };
    if (!ft.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if (ft.lapsed) return { ok: false, msg: 'Pembelian menggunakan Tunai Yayasan disekat kerana Yayasan sedang digantung.' };

    const inst = (window.AssetsData && Array.isArray(AssetsData.INVESTMENTS))
      ? AssetsData.INVESTMENTS.find(x => x.id === instId)
      : null;
    if (!inst) return { ok: false, msg: 'Instrumen pelaburan tidak ditemui.' };

    const mPrice = (s.assetMarket && s.assetMarket.invPrices && s.assetMarket.invPrices[instId] && s.assetMarket.invPrices[instId].price)
      || (window.AssetsEngine && AssetsEngine._scaleUsdToLocal ? AssetsEngine._scaleUsdToLocal(inst.baseUnitUsd, s.countryId, false) : 100);
    const unitPrice = Math.max(1, Math.round(Number(mPrice) || 100));

    const baseCost = Math.max(0, Math.round(Number(amountLocal) || 0));
    if (baseCost <= 0) return { ok: false, msg: 'Amaun pelaburan tidak sah.' };

    const feeInfo = this.getTrustDirectPurchaseFee(s, ft, baseCost, 'investment');
    const totalDebit = baseCost + feeInfo.fee;
    const buf = this.getTrustCashBuffer(s, ft);
    if (buf.trustCashLocal < totalDebit) {
      return { ok: false, msg: 'Baki tunai Yayasan tidak mencukupi untuk pelaburan ini (termasuk yuran brokeraj).' };
    }
    if (totalDebit > buf.spendableLocal) {
      return {
        ok: false,
        msg: `Jumlah tolakan (${Utils.formatMoney(totalDebit, s.countryId)}) melebihi baki boleh guna Yayasan (${Utils.formatMoney(buf.spendableLocal, s.countryId)}). Penampan keselamatan ${Utils.formatMoney(buf.bufferLocal, s.countryId)} wajib dikekalkan.`
      };
    }

    const unitsBought = baseCost / unitPrice;
    const existing = ft.investments.find(h => h && h.instId === instId);
    if (existing) {
      existing.units += unitsBought;
      existing.totalCost = Math.round((existing.totalCost || 0) + baseCost);
    } else {
      ft.investments.push({ instId, units: unitsBought, totalCost: baseCost });
    }

    ft.balance = Math.round((ft.balance || 0) - totalDebit);
    this.logTrustCashFlow(s, -baseCost, `Pelaburan Yayasan: ${inst.name}`, 'pelaburan');
    if (feeInfo.fee > 0) this.logTrustCashFlow(s, -feeInfo.fee, `${feeInfo.label}: ${inst.name}`, 'yuran');
    this._adjustTrustBasis(s, baseCost);

    const feeNote = feeInfo.fee > 0 ? ` + ${feeInfo.label} ${Utils.formatMoney(feeInfo.fee, s.countryId)}` : '';
    GameState.addJournalEntry(
      `📈 Tabung Yayasan Keluarga melabur ${Utils.formatMoney(baseCost, s.countryId)}${feeNote} dalam ${inst.icon || '📈'} ${inst.name} daripada Tunai Yayasan.`
    );
    GameState.save();
    return { ok: true, msg: `Yayasan berjaya melabur ${Utils.formatMoney(baseCost, s.countryId)} dalam ${inst.name}!` };
  },

  getTrustPropertyUpgradeInfo(s, ft, assetIndex) {
    const labels = ['Asas', 'Moden', 'Mewah', 'Mercu Tanda'];
    const trust = ft || (s && s.familyTrust);
    if (!s || !trust || !Array.isArray(trust.assets)) return null;
    const idx = typeof assetIndex === 'number'
      ? assetIndex
      : trust.assets.findIndex(x => x && x.uid === assetIndex);
    const asset = idx >= 0 ? trust.assets[idx] : null;
    if (!asset || asset.trustAssetType !== 'property') return null;

    const level = Math.max(0, Math.min(3, Math.round(Number(asset.upgradeLevel) || 0)));
    const maxLevel = 3;
    const minCost = Math.max(1, Math.round(Utils.usdToLocal(5000, s.countryId || 'MY')));
    const cost = Math.max(minCost, Math.round((Number(asset.value) || 0) * 0.15));
    const upgradedThisYear = Number(asset.lastUpgradedYear) === Number(s.year);
    const buf = this.getTrustCashBuffer(s, trust);
    const affordable = !trust.lapsed && cost <= buf.spendableLocal;

    return {
      assetIndex: idx,
      level,
      maxLevel,
      label: labels[level] || 'Asas',
      nextLabel: level < maxLevel ? labels[level + 1] : null,
      cost,
      upgradedThisYear,
      spendableLocal: buf.spendableLocal,
      bufferLocal: buf.bufferLocal,
      canUpgrade: Boolean(trust.active && !trust.lapsed && level < maxLevel && !upgradedThisYear && affordable)
    };
  },

  upgradeTrustProperty(s, assetIndex) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tindakan disekat semasa dalam tahanan.' };
    if (!ft.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if (ft.lapsed) return { ok: false, msg: 'Naik taraf hartanah disekat kerana Yayasan sedang digantung.' };

    const info = this.getTrustPropertyUpgradeInfo(s, ft, assetIndex);
    if (!info) return { ok: false, msg: 'Hartanah Yayasan tidak ditemui atau tidak layak dinaik taraf.' };
    const asset = ft.assets[info.assetIndex];
    if (info.level >= info.maxLevel) {
      return { ok: false, msg: `${asset.name} telah mencapai tahap maksimum (${info.label}).` };
    }
    if (info.upgradedThisYear) {
      return { ok: false, msg: `${asset.name} sudah dinaik taraf pada tahun ini. Cuba lagi tahun hadapan.` };
    }
    if (info.cost > info.spendableLocal) {
      return {
        ok: false,
        msg: `Kos naik taraf (${Utils.formatMoney(info.cost, s.countryId)}) melebihi baki boleh guna Yayasan (${Utils.formatMoney(info.spendableLocal, s.countryId)}). Penampan keselamatan ${Utils.formatMoney(info.bufferLocal, s.countryId)} wajib dikekalkan.`
      };
    }

    ft.balance = Math.round((ft.balance || 0) - info.cost);
    this.logTrustCashFlow(s, -info.cost, `Naik Taraf Hartanah Yayasan: ${asset.name}`, 'aset');

    asset.value = Math.max(100, Math.round((Number(asset.value) || 0) * 1.20));
    if (typeof asset.rent === 'number' && asset.rent > 0) asset.rent = Math.round(asset.rent * 1.20);
    if (typeof asset.rentalIncome === 'number' && asset.rentalIncome > 0) asset.rentalIncome = Math.round(asset.rentalIncome * 1.20);
    asset.upgradeLevel = info.level + 1;
    asset.lastUpgradedYear = s.year;
    if (typeof asset.condition === 'number') asset.condition = 100;

    const nextLabel = ['Asas', 'Moden', 'Mewah', 'Mercu Tanda'][asset.upgradeLevel] || 'Moden';
    GameState.addJournalEntry(
      `🔨 Hartanah Yayasan ${asset.name} dinaik taraf ke tahap ${nextLabel} (${Utils.formatMoney(info.cost, s.countryId)} daripada Tunai Yayasan). Nilai pasaran kini ${Utils.formatMoney(asset.value, s.countryId)}.`,
      'milestone'
    );
    GameState.save();
    return { ok: true, asset, msg: `${asset.name} berjaya dinaik taraf ke tahap ${nextLabel}!` };
  },

  transferAssetToTrust(s, assetType, uid, proxyChannel = null, paymentSource = 'personal') {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pemindahan aset disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Sila tubuhkan Tabung Yayasan Keluarga dahulu.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pemindahan aset dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }

    const listKey = assetType === 'property' ? 'properties' : assetType === 'collectible' ? 'collectibles' : 'vehicles';
    if (!s.assets || !Array.isArray(s.assets[listKey])) return { ok: false, msg: 'Aset tidak ditemui.' };
    const idx = s.assets[listKey].findIndex(x => x && x.uid === uid);
    if (idx === -1) return { ok: false, msg: 'Aset tidak ditemui.' };

    if (assetType === 'collectible') {
      const trustColCount = (s.familyTrust.assets || []).filter(x => x && x.trustAssetType === 'collectible').length;
      if (trustColCount >= this.MAX_TRUST_COLLECTIBLES) {
        return { ok: false, msg: `Peti besi pusaka Yayasan penuh (${trustColCount}/${this.MAX_TRUST_COLLECTIBLES}). Lelong item lama dahulu.` };
      }
    }
    const targetAsset = s.assets[listKey][idx];
    let proxyRes = null;
    if (this.isTrustOffshore(s)) {
      proxyRes = this._chargeOffshoreAssetProxy(s, 'in', targetAsset.value || 0, proxyChannel, targetAsset.name, paymentSource);
      if (!proxyRes.ok) {
        if (proxyRes.intercepted) {
          s.assets[listKey].splice(idx, 1);
          GameState.save();
        }
        return proxyRes;
      }
    }

    const [asset] = s.assets[listKey].splice(idx, 1);
    const mortBal = this.getAssetDebtBalance(asset);
    if (mortBal > 0) {
      if (!Array.isArray(s.retainedAssetLoans)) s.retainedAssetLoans = [];
      const yrsLeft = Math.max(1, Math.round((asset.mortgage && asset.mortgage.yearsLeft) || 10));
      const annPay = Math.max(1, Math.round((asset.mortgage && asset.mortgage.annualPayment) || (mortBal / yrsLeft)));
      s.retainedAssetLoans.push({
        id: `retloan_${Date.now()}_${Utils.randInt(10, 99)}`,
        assetName: asset.name || 'Aset Yayasan',
        balance: mortBal,
        annualPayment: annPay,
        yearsLeft: yrsLeft
      });
      if (asset.mortgage) asset.mortgage = null;
      asset.mortgageBalance = 0;
      asset.loanBalance = 0;
    }
    s.familyTrust.assets.push({
      ...asset,
      condition: typeof asset.condition === 'number' ? asset.condition : 100,
      trustAssetType: assetType
    });
    this._adjustTrustBasis(s, Math.max(0, Math.round(asset.value || 0)));
    if (proxyRes) {
      const domC = this.getTrustDomicileCountry(s);
      const domName = domC ? domC.name : (s.familyTrust.domicileCountry || 'luar negara');
      GameState.addJournalEntry(`🌐 Anda memindahkan aset ${asset.name} (${Utils.formatMoney(asset.value || 0, s.countryId)}) ke Yayasan di ${domName} melalui ${proxyRes.channelLabel} (Yuran proksi: -${Utils.formatMoney(proxyRes.proxyFee, s.countryId)}).`);
      GameState.save();
      return { ok: true, msg: `${asset.name} dipindahkan ke Yayasan di ${domName} melalui ${proxyRes.channelLabel}!` };
    }
    GameState.addJournalEntry(`🏛️ Aset ${asset.name} (${Utils.formatMoney(asset.value || 0, s.countryId)}) dipindahkan ke dalam Tabung Yayasan Keluarga.`);
    GameState.save();
    return { ok: true, msg: `${asset.name} berjaya dipindahkan ke Yayasan Keluarga!` };
  },

  maintainTrustCollectible(s, uid) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Penyelenggaraan koleksi disekat semasa dalam tahanan.' };
    const col = (s.familyTrust.assets || []).find(x => x && x.uid === uid && x.trustAssetType === 'collectible');
    if (!col) return { ok: false, msg: 'Koleksi Yayasan tidak ditemui.' };
    const curCond = typeof col.condition === 'number' ? col.condition : 100;
    if (curCond >= 100) return { ok: false, msg: `${col.name} sudah berada dalam keadaan sempurna (100%).` };
    const cost = (window.AssetsEngine && AssetsEngine.getCollectibleMaintainCost)
      ? AssetsEngine.getCollectibleMaintainCost(s, col)
      : Math.max(Math.max(1, Utils.usdToLocal(100, s.countryId || 'MY')), Math.round((col.value || col.purchasePrice || 0) * 0.03));
    let sourceLabel = 'Tabung Yayasan';
    if ((s.familyTrust.balance || 0) >= cost) {
      s.familyTrust.balance = Math.max(0, Math.round((s.familyTrust.balance || 0) - cost));
      this.logTrustCashFlow(s, -cost, `Selenggara Koleksi Yayasan (${col.name})`, 'penyelenggaraan');
    } else if ((s.money || 0) >= cost) {
      sourceLabel = 'akaun peribadi';
      s.money = Math.round((s.money || 0) - cost);
      if (window.GameState && GameState.logCashFlow) {
        GameState.logCashFlow(s, -cost, `Selenggara Koleksi Yayasan (${col.name})`, 'yayasan');
      }
    } else {
      return { ok: false, msg: `Baki Tabung Yayasan dan tunai peribadi tidak mencukupi — kos selenggara ialah ${Utils.formatMoney(cost, s.countryId)}.` };
    }
    col.condition = 100;
    GameState.addJournalEntry(`🛠️ Koleksi Yayasan (${col.name}) diselenggara sepenuhnya ke 100% (${Utils.formatMoney(cost, s.countryId)} daripada ${sourceLabel}).`);
    GameState.save();
    return { ok: true, msg: `${col.name} selesai diselenggara ke 100% (ditolak daripada ${sourceLabel})!` };
  },

  withdrawAssetFromTrust(s, uid, proxyChannel = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pengeluaran aset disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pengeluaran aset dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }

    const idx = s.familyTrust.assets.findIndex(x => x && x.uid === uid);
    if (idx === -1) return { ok: false, msg: 'Aset yayasan tidak ditemui.' };

    const targetAsset = s.familyTrust.assets[idx];
    if (targetAsset && targetAsset.trustAssetType === 'collectible') {
      const persColCount = ((s.assets && s.assets.collectibles) || []).length;
      if (persColCount >= 10) {
        return { ok: false, msg: `Peti besi koleksi peribadi penuh (${persColCount}/10). Jual atau lelong item lama dahulu.` };
      }
    }
    let proxyRes = null;
    if (this.isTrustOffshore(s)) {
      proxyRes = this._chargeOffshoreAssetProxy(s, 'out', targetAsset.value || 0, proxyChannel, targetAsset.name);
      if (!proxyRes.ok) {
        if (proxyRes.intercepted) {
          s.familyTrust.assets.splice(idx, 1);
          GameState.save();
        }
        return proxyRes;
      }
    }

    const [asset] = s.familyTrust.assets.splice(idx, 1);
    const listKey = asset.trustAssetType === 'property' ? 'properties' : asset.trustAssetType === 'collectible' ? 'collectibles' : 'vehicles';
    delete asset.trustAssetType;
    delete asset.inTrust; delete asset.isInTrust; delete asset.inFoundation; if (asset.owner === 'trust') delete asset.owner;
    if (!s.assets) s.assets = { properties: [], vehicles: [], collectibles: [] };
    if (!Array.isArray(s.assets[listKey])) s.assets[listKey] = [];
    s.assets[listKey].push(asset);
    this._adjustTrustBasis(s, -Math.max(0, Math.round(asset.value || 0)));

    GameState.addJournalEntry(`📤 Aset ${asset.name} dikeluarkan daripada Tabung Yayasan Keluarga ke pemilikan peribadi.`);
    GameState.save();
    return { ok: true, msg: `${asset.name} dikeluarkan ke aset peribadi.` };
  },

  toggleDisplayTrustCollectible(s, uid) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh menguruskan pameran semasa dalam tahanan.' };
    const col = (s.familyTrust.assets || []).find(x => x && x.uid === uid && x.trustAssetType === 'collectible');
    if (!col) return { ok: false, msg: 'Koleksi yayasan tidak ditemui.' };
    col.isDisplayed = !col.isDisplayed;
    GameState.addJournalEntry(
      col.isDisplayed
        ? `🏛️ Koleksi Yayasan (${col.name}) kini dipamerkan di galeri — royalti bersih akan dikreditkan terus ke Tabung Yayasan Keluarga.`
        : `📦 Koleksi Yayasan (${col.name}) ditarik balik daripada pameran galeri.`
    );
    GameState.save();
    return { ok: true, msg: col.isDisplayed ? `${col.name} (Yayasan) kini dipamerkan!` : `${col.name} ditarik balik daripada pameran.` };
  },

  transferInvestmentToTrust(s, instId, proxyChannel = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pemindahan pelaburan disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Sila tubuhkan Tabung Yayasan Keluarga dahulu.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pemindahan pelaburan dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }

    const portfolio = s.assets && s.assets.portfolio;
    if (!portfolio || !portfolio[instId] || portfolio[instId].units <= 0) {
      return { ok: false, msg: 'Pegangan pelaburan tidak ditemui.' };
    }
    const pos = portfolio[instId];
    const existing = s.familyTrust.investments.find(x => x && x.instId === instId);
    const unitPrice = this.getTrustInvestmentUnitPrice(s, { instId, units: pos.units, totalCost: pos.totalCost });
    const moveVal = Math.round(pos.units * unitPrice);
    if (this.isTrustOffshore(s)) {
      const proxyRes = this._chargeOffshoreAssetProxy(s, 'in', moveVal, proxyChannel);
      if (!proxyRes.ok) return proxyRes;
    }

    if (existing) {
      existing.units += pos.units;
      existing.totalCost = Math.round((existing.totalCost || 0) + (pos.totalCost || 0));
    } else {
      s.familyTrust.investments.push({
        instId,
        units: pos.units,
        totalCost: Math.round(pos.totalCost || 0)
      });
    }
    delete portfolio[instId];
    this._adjustTrustBasis(s, moveVal);
    const inst = (window.AssetsData && AssetsData.INVESTMENTS) ? AssetsData.INVESTMENTS.find(x => x.id === instId) : null;
    GameState.addJournalEntry(`📈 Pelaburan ${inst ? inst.name : instId} (${Utils.formatMoney(moveVal, s.countryId)}) dipindahkan ke dalam Tabung Yayasan Keluarga.`);
    GameState.save();
    return { ok: true, msg: `${inst ? inst.name : instId} dipindahkan ke Yayasan Keluarga!` };
  },

  withdrawInvestmentFromTrust(s, instId, proxyChannel = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pengeluaran pelaburan disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pengeluaran pelaburan dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }

    const idx = s.familyTrust.investments.findIndex(x => x && x.instId === instId);
    if (idx === -1) return { ok: false, msg: 'Pelaburan yayasan tidak ditemui.' };
    const previewHolding = s.familyTrust.investments[idx];
    const unitPrice = this.getTrustInvestmentUnitPrice(s, previewHolding);
    const moveVal = Math.round(previewHolding.units * unitPrice);
    if (this.isTrustOffshore(s)) {
      const proxyRes = this._chargeOffshoreAssetProxy(s, 'out', moveVal, proxyChannel);
      if (!proxyRes.ok) return proxyRes;
    }
    const [holding] = s.familyTrust.investments.splice(idx, 1);

    if (!s.assets) s.assets = { properties: [], vehicles: [], portfolio: {} };
    if (!s.assets.portfolio) s.assets.portfolio = {};
    if (s.assets.portfolio[instId]) {
      s.assets.portfolio[instId].units += holding.units;
      s.assets.portfolio[instId].totalCost = Math.round((s.assets.portfolio[instId].totalCost || 0) + (holding.totalCost || 0));
    } else {
      s.assets.portfolio[instId] = { units: holding.units, totalCost: Math.round(holding.totalCost || 0) };
    }
    this._adjustTrustBasis(s, -moveVal);
    const inst = (window.AssetsData && AssetsData.INVESTMENTS) ? AssetsData.INVESTMENTS.find(x => x.id === instId) : null;
    GameState.addJournalEntry(`📤 Pelaburan ${inst ? inst.name : instId} dikeluarkan daripada Yayasan Keluarga ke portfolio peribadi.`);
    GameState.save();
    return { ok: true, msg: `${inst ? inst.name : instId} dikeluarkan ke portfolio peribadi.` };
  },

  toggleRentTrustProperty(s, uid) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh menguruskan penyewaan semasa dalam tahanan.' };
    const p = (s.familyTrust.assets || []).find(x => x && x.uid === uid && x.trustAssetType === 'property');
    if (!p) return { ok: false, msg: 'Hartanah yayasan tidak ditemui.' };
    if (!p.rented && (p.condition ?? 80) <= 50) {
      return { ok: false, msg: 'Keadaan rumah terlalu daif (≤50%). Sila baik pulih dahulu sebelum disewakan.' };
    }
    p.rented = !p.rented;
    const estRent = Math.round((p.value || 0) * ((p.yieldPct || 5.5) / 100));
    GameState.addJournalEntry(
      p.rented
        ? `🔑 Hartanah Yayasan (${p.name}) kini disewakan (~${Utils.formatMoney(estRent, s.countryId)}/thn terus ke akaun Yayasan).`
        : `🏠 Penyewaan hartanah Yayasan (${p.name}) ditamatkan.`
    );
    GameState.save();
    return { ok: true, msg: p.rented ? `Hartanah yayasan disewakan (~${Utils.formatMoney(estRent, s.countryId)}/thn)!` : 'Penyewaan hartanah yayasan ditamatkan.' };
  },

  repairTrustProperty(s, uid) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh membaik pulih hartanah semasa dalam tahanan.' };
    const p = (s.familyTrust.assets || []).find(x => x && x.uid === uid && x.trustAssetType === 'property');
    if (!p) return { ok: false, msg: 'Hartanah yayasan tidak ditemui.' };
    if ((p.condition ?? 80) >= 100) return { ok: false, msg: 'Hartanah yayasan sudah berada pada kondisi 100%.' };
    const cost = (window.AssetsEngine && AssetsEngine.getPropertyRepairCost)
      ? AssetsEngine.getPropertyRepairCost(s, p)
      : Math.max(Utils.usdToLocal(200, s.countryId), Math.round((p.value || 0) * 0.04));

    if (s.familyTrust.balance >= cost) {
      s.familyTrust.balance -= cost;
      this.logTrustCashFlow(s, -cost, `Baik Pulih Hartanah (${p.name})`, 'penyelenggaraan');
    } else if (s.money >= cost) {
      s.money -= cost;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -cost, `Baik Pulih Hartanah Yayasan (${p.name})`, 'yayasan');
    } else {
      return { ok: false, msg: `Baki tidak mencukupi — kos baik pulih ialah ${Utils.formatMoney(cost, s.countryId)}.` };
    }
    p.condition = 100;
    GameState.addJournalEntry(`🔧 Hartanah Yayasan (${p.name}) dibaik pulih sepenuhnya (100%) dengan kos ${Utils.formatMoney(cost, s.countryId)}.`);
    GameState.save();
    return { ok: true, msg: `${p.name} selesai dibaik pulih (Kondisi kini 100%)!` };
  },

  sellTrustAsset(s, uid) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Jualan aset yayasan disekat semasa dalam tahanan.' };
    const idx = (s.familyTrust.assets || []).findIndex(x => x && x.uid === uid);
    if (idx === -1) return { ok: false, msg: 'Aset yayasan tidak ditemui.' };
    const asset = s.familyTrust.assets[idx];
    const gross = (asset.trustAssetType === 'property' && window.AssetsEngine && AssetsEngine.getPropertyResalePrice)
      ? AssetsEngine.getPropertyResalePrice(asset)
      : Math.max(0, Math.round(asset.value || 0));
    const corpRate = this.getCorporateTaxRate(s);
    const corpTax = Math.round(gross * corpRate);
    const net = Math.max(0, gross - corpTax);

    s.familyTrust.assets.splice(idx, 1);
    s.familyTrust.balance += net;
    this.logTrustCashFlow(s, net, `Jualan Aset Yayasan (${asset.name})`, 'jualan');
    GameState.addJournalEntry(
      `💵 Jualan Terus Aset Yayasan (${asset.name}): Kasar ${Utils.formatMoney(gross, s.countryId)} — Cukai Korporat (${Math.round(corpRate * 100)}%: -${Utils.formatMoney(corpTax, s.countryId)}) → Bersih ${Utils.formatMoney(net, s.countryId)} dikreditkan ke Tabung Yayasan.`,
      'milestone'
    );
    GameState.save();
    return { ok: true, msg: `${asset.name} terjual! ${Utils.formatMoney(net, s.countryId)} dikreditkan ke Yayasan (selepas Cukai Korporat ${Math.round(corpRate * 100)}%).` };
  },

  sellTrustInvestment(s, instId, fraction = 1) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Jualan pelaburan yayasan disekat semasa dalam tahanan.' };
    const idx = (s.familyTrust.investments || []).findIndex(x => x && x.instId === instId);
    if (idx === -1) return { ok: false, msg: 'Pelaburan yayasan tidak ditemui.' };
    const holding = s.familyTrust.investments[idx];
    const frac = Math.min(1, Math.max(0.1, Number(fraction) || 1));
    const sellUnits = frac >= 0.99 ? holding.units : Math.max(0.01, holding.units * frac);
    const unitPrice = this.getTrustInvestmentUnitPrice(s, holding);
    const gross = Math.round(sellUnits * unitPrice);
    const corpRate = this.getCorporateTaxRate(s);
    const corpTax = Math.round(gross * corpRate);
    const net = Math.max(0, gross - corpTax);

    if (frac >= 0.99 || sellUnits >= holding.units) {
      s.familyTrust.investments.splice(idx, 1);
    } else {
      holding.units = Math.max(0, holding.units - sellUnits);
      holding.totalCost = Math.round((holding.totalCost || 0) * (1 - frac));
    }
    s.familyTrust.balance += net;
    const inst = (window.AssetsData && AssetsData.INVESTMENTS) ? AssetsData.INVESTMENTS.find(x => x.id === instId) : null;
    this.logTrustCashFlow(s, net, `Jualan Pelaburan (${inst ? inst.name : instId})`, 'jualan');
    GameState.addJournalEntry(
      `📈💵 Jualan Pelaburan Yayasan (${inst ? inst.name : instId} ${Math.round(frac * 100)}%): Kasar ${Utils.formatMoney(gross, s.countryId)} — Cukai Korporat (${Math.round(corpRate * 100)}%: -${Utils.formatMoney(corpTax, s.countryId)}) → Bersih ${Utils.formatMoney(net, s.countryId)} dikreditkan ke Yayasan.`
    );
    GameState.save();
    return { ok: true, msg: `Terjual! ${Utils.formatMoney(net, s.countryId)} dikreditkan ke Tabung Yayasan (Cukai Korporat ${Math.round(corpRate * 100)}%).` };
  },

  setupFamilyTrust(s, targetCountryId = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureLegalFields(s);
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Anda mesti berumur 18 tahun ke atas untuk menubuhkan Yayasan Keluarga.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh menubuhkan Yayasan Keluarga semasa dalam tahanan.' };
    if (s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga sudah pun aktif.' };
    const destId = targetCountryId || s.countryId || 'MY';
    const costInfo = this.getTrustSetupCost(s, destId);
    if (s.money < costInfo.total) {
      return { ok: false, msg: `Baki tidak mencukupi — jumlah kos penubuhan ialah ${Utils.formatMoney(costInfo.total, s.countryId)}.` };
    }
    s.money -= costInfo.total;
    if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -costInfo.total, 'Kos Penubuhan Yayasan Keluarga', 'yayasan');
    s.familyTrust.active = true;
    s.familyTrust.lapsed = false;
    s.familyTrust.unpaidFees = 0;
    s.familyTrust.unpaidStreakYears = 0;
    s.familyTrust.lastPaidAge = s.age;
    s.familyTrust.feeRate = Number((costInfo.rates.annualFeeRate * 100).toFixed(2));
    s.familyTrust.yearsActive = 0;
    s.familyTrust.founderName = s.name || 'Pengasas';
    s.familyTrust.founderGen = s.generation || 1;
    s.familyTrust.foundedYear = s.year || 2026;
    s.familyTrust.prevTotalValue = 0;
    s.familyTrust.baselineValue = 0;
    s.familyTrust.domicileCountry = destId;
    s.familyTrust.isDomicileLocked = true;
    const destC = (window.Utils && Utils.getCountry) ? Utils.getCountry(destId) : null;
    const destName = destC ? `${destC.flag} ${destC.name}` : destId;
    GameState.addJournalEntry(
      costInfo.isOffshore
        ? `🌐 Anda menubuhkan Tabung Yayasan Keluarga Luar Pesisir di ${destName} melalui Proksi Guaman (Jumlah kos: ${Utils.formatMoney(costInfo.total, s.countryId)}).`
        : `🏛️ Anda menubuhkan Tabung Yayasan Keluarga di ${destName} dengan yuran pendaftaran ${Utils.formatMoney(costInfo.total, s.countryId)}. Harta dalam yayasan kini dilindungi bebas cukai pusaka untuk pewaris pemain!`,
      'milestone'
    );
    GameState.save();
    return { ok: true, msg: `Tabung Yayasan Keluarga berjaya ditubuhkan di ${destC ? destC.name : destId}!` };
  },

  OFFSHORE_PROXY_RATES: {
    official: 0.035,
    legal: 0.035,
    shadow: 0.015
  },

  OFFSHORE_PROXY_LIMITS: {
    official: { feeRate: 0.035, minTrustUsd: 1000000, minTxUsd: 100000, annualLimitUsd: 25000000 },
    shadow:   { feeRate: 0.015, minTrustUsd: 0,       minTxUsd: 10000,  annualLimitUsd: 5000000 }
  },

  getTrustNetWorthUsd(s) {
    if (!s) return 0;
    const localVal = this.getTrustNetWorth(s);
    return (window.Utils && Utils.localToUsd) ? Math.round(Utils.localToUsd(localVal, s.countryId)) : Math.round(localVal / 4.5);
  },

  validateOffshoreProxyTransfer(s, amt, proxyChannel) {
    this.ensureFamilyTrust(s);
    const channel = proxyChannel === 'shadow' ? 'shadow' : 'official';
    const cfg = this.OFFSHORE_PROXY_LIMITS[channel];
    const amountUsd = Math.round((window.Utils && Utils.localToUsd) ? Utils.localToUsd(amt, s.countryId) : (amt / 4.5));
    const trustUsd = this.getTrustNetWorthUsd(s);
    const usedUsd = Math.max(0, Math.round((s.familyTrust.proxyUsedUsdThisYear && s.familyTrust.proxyUsedUsdThisYear[channel]) || 0));
    const remainingUsd = Math.max(0, cfg.annualLimitUsd - usedUsd);

    if (cfg.minTrustUsd > 0 && trustUsd < cfg.minTrustUsd) {
      return { ok: false, msg: 'Firma Guaman Rasmi memerlukan Nilai Bersih Yayasan sekurang-kurangnya $1M USD.' };
    }
    if (remainingUsd <= 0) {
      return { ok: false, msg: 'Had pemindahan tahunan bagi saluran ini telah dicapai — akan reset tahun hadapan.' };
    }
    if (amountUsd < cfg.minTxUsd) {
      const minLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(cfg.minTxUsd, s.countryId) : cfg.minTxUsd;
      return { ok: false, msg: `Transaksi minimum bagi saluran ini ialah $${(cfg.minTxUsd / 1000).toLocaleString('en-US')}K USD (${Utils.formatMoney(minLocal, s.countryId)}).` };
    }
    if (usedUsd + amountUsd > cfg.annualLimitUsd) {
      const remLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(remainingUsd, s.countryId) : remainingUsd;
      return { ok: false, msg: `Jumlah melebihi baki had tahunan saluran ini (${Utils.formatMoney(remLocal, s.countryId)} / $${remainingUsd.toLocaleString('en-US')} USD).` };
    }
    return { ok: true, channel, cfg, amountUsd, usedUsd, remainingUsd };
  },

  isTrustOffshore(s) {
    return Boolean(
      s && s.familyTrust && s.familyTrust.active &&
      s.familyTrust.domicileCountry && s.familyTrust.domicileCountry !== s.countryId
    );
  },

  getTrustCashBuffer(s, trust = null) {
    const cid = (s && s.countryId) || 'MY';
    const ft = trust || (s && s.familyTrust) || {};
    const trustCashLocal = Math.max(0, Math.round(ft.balance || 0));
    const trustCashUSD = Utils.localToUsd(trustCashLocal, cid);
    const bufferUsd = Math.min(5000000, Math.max(10000, trustCashUSD * 0.05));
    const bufferLocal = Math.max(0, Math.round(Utils.usdToLocal(bufferUsd, cid)));
    const spendableLocal = Math.max(0, trustCashLocal - bufferLocal);
    return { bufferLocal, spendableLocal, trustCashLocal };
  },

  _chargeOffshoreAssetProxy(s, direction, assetValue, proxyChannel, assetName = '', paymentSource = 'personal') {
    const val = Math.max(0, Math.round(Number(assetValue) || 0));
    const check = this.validateOffshoreProxyTransfer(s, val, proxyChannel);
    if (!check.ok) return check;
    const { channel, cfg, amountUsd } = check;
    const proxyFee = Math.max(1, Math.round(val * cfg.feeRate));
    const src = paymentSource === 'trust' ? 'trust' : 'personal';
    const feeLabel = assetName ? `Yuran Pemindahan Aset ke Yayasan (${assetName})` : 'Yuran Pemindahan Aset ke Yayasan';
    if (direction === 'in') {
      if (src === 'trust') {
        const buf = this.getTrustCashBuffer(s, s.familyTrust);
        if (buf.trustCashLocal < proxyFee) {
          return { ok: false, msg: 'Baki tunai Yayasan tidak mencukupi untuk membayar yuran pemindahan.' };
        }
        if (proxyFee > buf.spendableLocal) {
          return { ok: false, msg: `Baki tunai Yayasan selepas yuran mesti mengekalkan penampan keselamatan sekurang-kurangnya ${Utils.formatMoney(buf.bufferLocal, s.countryId)}. Baki boleh guna: ${Utils.formatMoney(buf.spendableLocal, s.countryId)}.` };
        }
        s.familyTrust.balance = Math.round((s.familyTrust.balance || 0) - proxyFee);
        if (proxyFee > 0) this.logTrustCashFlow(s, -proxyFee, feeLabel, 'pengurusan');
      } else {
        if ((s.money || 0) < proxyFee) {
          return { ok: false, msg: `Tunai peribadi tidak cukup untuk yuran pemindahan (${Utils.formatMoney(proxyFee, s.countryId)}).` };
        }
        s.money = Math.round((s.money || 0) - proxyFee);
        if (proxyFee > 0 && window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -proxyFee, feeLabel, 'yayasan');
      }
    } else {
      if ((s.familyTrust.balance || 0) >= proxyFee) {
        s.familyTrust.balance -= proxyFee;
        if (proxyFee > 0) this.logTrustCashFlow(s, -proxyFee, 'Yuran Proksi Aset Luar Pesisir', 'pengurusan');
      } else if ((s.money || 0) >= proxyFee) {
        s.money -= proxyFee;
        if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -proxyFee, 'Yuran Proksi Guaman Luar Pesisir', 'yayasan');
      } else {
        return { ok: false, msg: `Baki tunai Yayasan dan tunai peribadi tidak mencukupi untuk yuran proksi (${Utils.formatMoney(proxyFee, s.countryId)}).` };
      }
    }
    s.familyTrust.proxyUsedUsdThisYear[channel] = Math.round((s.familyTrust.proxyUsedUsdThisYear[channel] || 0) + amountUsd);
    if (channel === 'shadow') {
      const riskRes = this._applyShadowProxyRisk(s, val);
      if (riskRes && riskRes.intercepted) {
        const fineBase = riskRes.extraFine || 0;
        let paidFine = 0;
        if (direction === 'out' && (s.familyTrust.balance || 0) > 0) {
          paidFine = Math.min(Math.max(0, Math.round(s.familyTrust.balance || 0)), fineBase);
          s.familyTrust.balance = Math.max(0, Math.round((s.familyTrust.balance || 0) - paidFine));
          if (paidFine > 0) this.logTrustCashFlow(s, -paidFine, 'Denda Sitaan Aset (Proksi Bayangan)', 'denda');
        } else {
          paidFine = Math.min(Math.max(0, Math.round(s.money || 0)), fineBase);
          s.money = Math.max(0, Math.round((s.money || 0) - paidFine));
          if (paidFine > 0 && window.GameState && GameState.logCashFlow) {
            GameState.logCashFlow(s, -paidFine, 'Denda Sitaan Aset (Proksi Bayangan)', 'guaman');
          }
        }
        return {
          ok: false,
          intercepted: true,
          extraFine: paidFine,
          msg: `🚨 Aset dipintas pihak berkuasa melalui Proksi Bayangan! Keseluruhan aset disita 100% dan denda tambahan ${Utils.formatMoney(paidFine, s.countryId)} dikenakan.`
        };
      }
    }
    const channelLabel = channel === 'shadow' ? 'Ejen Proksi Bayangan' : 'Firma Guaman Rasmi';
    return { ok: true, channel, proxyFee, channelLabel };
  },

  _applyShadowProxyRisk(s, amt) {
    const ft = s.familyTrust;
    const usdVal = (window.Utils && Utils.localToUsd) ? Utils.localToUsd(amt, s.countryId) : (amt / 4.5);
    const usesBefore = Math.max(0, Math.floor(Number(ft.shadowUsesThisYear) || 0));
    let interceptProb = 0.20;
    if (usdVal >= 1000000) interceptProb += 0.25;
    else if (usdVal >= 100000) interceptProb += 0.15;
    interceptProb += usesBefore * 0.10;
    interceptProb += Math.floor(ft.auditHeat || 0) * 0.05;
    interceptProb = Math.min(0.65, Number(interceptProb.toFixed(2)));

    ft.shadowUsesThisYear = usesBefore + 1;
    if (window.GameState && GameState.recordSecret) GameState.recordSecret('shadow_proxy', s);

    if (window.Utils && Utils.chance && Utils.chance(interceptProb)) {
      const seized = Math.max(0, Math.round(Number(amt) || 0));
      const finePct = 0.20 + Math.random() * 0.15;
      const extraFine = Math.max(Utils.usdToLocal(2500, s.countryId || 'MY'), Math.round(seized * finePct));
      const heatGain = usdVal >= 1000000 ? 35 : usdVal >= 100000 ? 30 : 25;
      ft.underAudit = true;
      ft.auditHeat = Math.min(5, Number(((ft.auditHeat || 0) + 2.5).toFixed(2)));
      ft.offshoreAuditRisk = Math.min(0.90, Number(((ft.offshoreAuditRisk || 0) + 0.45).toFixed(2)));
      s.criminalRecord = (Number(s.criminalRecord) || 0) + 1;
      if (!Array.isArray(s.criminalOffenses)) s.criminalOffenses = [];
      s.criminalOffenses.push({ year: s.year || 2026, offense: 'Pengubahan Wang Haram (Proksi Bayangan)' });
      if (window.KarmaEndings && KarmaEndings.adjustAlignment) {
        KarmaEndings.adjustAlignment({ notoriety: heatGain, karma: -15, stress: 18 });
      } else if (s.alignment) {
        s.alignment.notoriety = Math.min(100, Math.max(0, (Number(s.alignment.notoriety) || 0) + heatGain));
        s.alignment.karma = Math.min(100, Math.max(-100, (Number(s.alignment.karma) || 0) - 15));
      }
      GameState.addJournalEntry(
        `🚨 Pemindahan melalui Proksi Bayangan dipintas pihak berkuasa kewangan & polis! Keseluruhan nilai ${Utils.formatMoney(seized, s.countryId)} disita 100% bersama denda tambahan ${Utils.formatMoney(extraFine, s.countryId)}, dan rekod jenayah kewangan dicatatkan.`,
        'warning'
      );
      return { intercepted: true, seized, extraFine, returned: 0 };
    }

    ft.offshoreAuditRisk = Math.min(0.75, Number(((ft.offshoreAuditRisk || 0) + 0.10).toFixed(2)));
    ft.auditHeat = Math.min(5, Number(((ft.auditHeat || 0) + 1).toFixed(2)));
    return { intercepted: false, seized: 0, extraFine: 0, returned: 0 };
  },

  depositFamilyTrust(s, amount, proxyChannel = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Transaksi yayasan disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Sila tubuhkan Tabung Yayasan Keluarga dahulu.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Kemasukan dana dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }
    const amt = Math.round(Number(amount) || 0);
    if (amt <= 0) return { ok: false, msg: 'Masukkan jumlah dana yang sah.' };
    if (s.money < amt) return { ok: false, msg: 'Baki bank tidak mencukupi.' };

    if (this.isTrustOffshore(s)) {
      const check = this.validateOffshoreProxyTransfer(s, amt, proxyChannel);
      if (!check.ok) return check;
      const { channel, cfg, amountUsd } = check;
      const proxyFee = Math.max(1, Math.round(amt * cfg.feeRate));
      const netAmt = Math.max(0, amt - proxyFee);
      const domC = this.getTrustDomicileCountry(s);
      const domName = domC ? domC.name : (s.familyTrust.domicileCountry || 'luar negara');
      const channelLabel = channel === 'shadow' ? 'Ejen Proksi Bayangan' : 'Firma Guaman Rasmi';
      if (channel === 'shadow') {
        const riskRes = this._applyShadowProxyRisk(s, amt);
        if (riskRes && riskRes.intercepted) {
          const seizedAmt = Math.min(Math.max(0, Math.round(s.money || 0)), riskRes.seized);
          s.money = Math.max(0, Math.round((s.money || 0) - seizedAmt));
          const paidFine = Math.min(Math.max(0, Math.round(s.money || 0)), riskRes.extraFine || 0);
          s.money = Math.max(0, Math.round((s.money || 0) - paidFine));
          if (seizedAmt > 0 && window.GameState && GameState.logCashFlow) {
            GameState.logCashFlow(s, -seizedAmt, 'Wang Disita (Proksi Bayangan)', 'guaman');
          }
          if (paidFine > 0 && window.GameState && GameState.logCashFlow) {
            GameState.logCashFlow(s, -paidFine, 'Denda Sitaan (Proksi Bayangan)', 'guaman');
          }
          s.familyTrust.proxyUsedUsdThisYear[channel] = Math.round((s.familyTrust.proxyUsedUsdThisYear[channel] || 0) + amountUsd);
          GameState.save();
          return { ok: false, intercepted: true, msg: `🚨 Dipintas pihak berkuasa! Keseluruhan ${Utils.formatMoney(seizedAmt, s.countryId)} disita 100% dan denda tambahan ${Utils.formatMoney(paidFine, s.countryId)} dikenakan.` };
        }
      }
      s.money -= amt;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -amt, `Suntikan Yayasan Luar Pesisir (${channelLabel})`, 'yayasan');
      s.familyTrust.balance += netAmt;
      this.logTrustCashFlow(s, netAmt, `Suntikan Tunai Luar Pesisir (${channelLabel})`, 'suntikan');
      s.familyTrust.proxyUsedUsdThisYear[channel] = Math.round((s.familyTrust.proxyUsedUsdThisYear[channel] || 0) + amountUsd);
      this._adjustTrustBasis(s, netAmt);
      GameState.addJournalEntry(
        `🌐 Anda menyalurkan ${Utils.formatMoney(amt, s.countryId)} ke Yayasan di ${domName} melalui ${channelLabel} (Yuran proksi: -${Utils.formatMoney(proxyFee, s.countryId)} • Bersih diterima: ${Utils.formatMoney(netAmt, s.countryId)}).`
      );
      GameState.save();
      return { ok: true, msg: `Dana bersih ${Utils.formatMoney(netAmt, s.countryId)} disalurkan ke Yayasan di ${domName} melalui ${channelLabel}.` };
    }

    s.money -= amt;
    if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -amt, 'Suntikan Tunai ke Yayasan', 'yayasan');
    s.familyTrust.balance += amt;
    this.logTrustCashFlow(s, amt, 'Suntikan Tunai Domestik', 'suntikan');
    this._adjustTrustBasis(s, amt);
    GameState.addJournalEntry(`🏛️ Memasukkan ${Utils.formatMoney(amt, s.countryId)} ke dalam Tabung Yayasan Keluarga (Dana Yayasan: ${Utils.formatMoney(s.familyTrust.balance, s.countryId)}).`);
    GameState.save();
    return { ok: true, msg: `Dana ${Utils.formatMoney(amt, s.countryId)} dimasukkan ke Yayasan Keluarga.` };
  },

  withdrawFamilyTrust(s, amount, proxyChannel = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Transaksi yayasan disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pengeluaran dana dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }
    const amt = Math.round(Number(amount) || 0);
    if (amt <= 0) return { ok: false, msg: 'Masukkan jumlah pengeluaran yang sah.' };
    if (s.familyTrust.balance < amt) return { ok: false, msg: 'Dana dalam Yayasan Keluarga tidak mencukupi.' };

    if (this.isTrustOffshore(s)) {
      const check = this.validateOffshoreProxyTransfer(s, amt, proxyChannel);
      if (!check.ok) return check;
      const { channel, cfg, amountUsd } = check;
      const proxyFee = Math.max(1, Math.round(amt * cfg.feeRate));
      const netAmt = Math.max(0, amt - proxyFee);
      const domC = this.getTrustDomicileCountry(s);
      const domName = domC ? domC.name : (s.familyTrust.domicileCountry || 'luar negara');
      const channelLabel = channel === 'shadow' ? 'Ejen Proksi Bayangan' : 'Firma Guaman Rasmi';
      if (channel === 'shadow') {
        const riskRes = this._applyShadowProxyRisk(s, amt);
        if (riskRes && riskRes.intercepted) {
          const seizedAmt = Math.min(Math.max(0, Math.round(s.familyTrust.balance || 0)), riskRes.seized);
          s.familyTrust.balance = Math.max(0, Math.round((s.familyTrust.balance || 0) - seizedAmt));
          const paidFine = Math.min(Math.max(0, Math.round(s.familyTrust.balance || 0)), riskRes.extraFine || 0);
          s.familyTrust.balance = Math.max(0, Math.round((s.familyTrust.balance || 0) - paidFine));
          if (seizedAmt > 0) this.logTrustCashFlow(s, -seizedAmt, 'Wang Disita (Proksi Bayangan)', 'denda');
          if (paidFine > 0) this.logTrustCashFlow(s, -paidFine, 'Denda Sitaan (Proksi Bayangan)', 'denda');
          s.familyTrust.proxyUsedUsdThisYear[channel] = Math.round((s.familyTrust.proxyUsedUsdThisYear[channel] || 0) + amountUsd);
          GameState.save();
          return { ok: false, intercepted: true, msg: `🚨 Pengeluaran dipintas pihak berkuasa! Keseluruhan ${Utils.formatMoney(seizedAmt, s.countryId)} disita 100% dan denda tambahan ${Utils.formatMoney(paidFine, s.countryId)} ditolak daripada Tabung Yayasan.` };
        }
      }
      s.familyTrust.balance -= amt;
      this.logTrustCashFlow(s, -amt, `Pengeluaran Luar Pesisir (${channelLabel})`, 'pengeluaran');
      s.money += netAmt;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, netAmt, `Pengeluaran Yayasan Luar Pesisir (${channelLabel})`, 'yayasan');
      s.familyTrust.proxyUsedUsdThisYear[channel] = Math.round((s.familyTrust.proxyUsedUsdThisYear[channel] || 0) + amountUsd);
      this._adjustTrustBasis(s, -amt);
      GameState.addJournalEntry(
        `🌐 Anda mengeluarkan ${Utils.formatMoney(amt, s.countryId)} daripada Yayasan di ${domName} melalui ${channelLabel} (Yuran proksi: -${Utils.formatMoney(proxyFee, s.countryId)} • Bersih diterima: ${Utils.formatMoney(netAmt, s.countryId)}).`
      );
      GameState.save();
      return { ok: true, msg: `Dana bersih ${Utils.formatMoney(netAmt, s.countryId)} diterima ke akaun bank melalui ${channelLabel}.` };
    }

    s.familyTrust.balance -= amt;
    this.logTrustCashFlow(s, -amt, 'Pengeluaran Tunai ke Akaun Peribadi', 'pengeluaran');
    s.money += amt;
    if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, amt, 'Pengeluaran Tunai dari Yayasan', 'yayasan');
    this._adjustTrustBasis(s, -amt);
    GameState.addJournalEntry(`💵 Mengeluarkan ${Utils.formatMoney(amt, s.countryId)} daripada Tabung Yayasan Keluarga ke akaun bank.`);
    GameState.save();
    return { ok: true, msg: `Dana ${Utils.formatMoney(amt, s.countryId)} dikeluarkan ke akaun bank.` };
  },

  getBulkTransferPreview(s) {
    if (!s) return { cash: 0, invCount: 0, propCount: 0, vehCount: 0, colCount: 0, hasAny: false };
    const cash = Math.max(0, Math.floor(s.money || 0));
    const pf = (s.assets && s.assets.portfolio) || {};
    const invCount = Object.values(pf).filter(p => p && p.units > 0 && !this._isTrustFlagged(p)).length;
    const propCount = ((s.assets && s.assets.properties) || []).filter(x => x && !this._isTrustFlagged(x)).length;
    const vehCount = ((s.assets && s.assets.vehicles) || []).filter(x => x && !this._isTrustFlagged(x)).length;
    const colCount = ((s.assets && s.assets.collectibles) || []).filter(x => x && !this._isTrustFlagged(x)).length;
    return {
      cash,
      invCount,
      propCount,
      vehCount,
      colCount,
      hasNonCash: (invCount + propCount + vehCount + colCount) > 0,
      hasAny: cash > 0 || (invCount + propCount + vehCount + colCount) > 0
    };
  },

  getOffshoreBulkProxyFee(s) {
    if (!s) return 0;
    let totalVal = 0;
    const pf = (s.assets && s.assets.portfolio) || {};
    Object.keys(pf).forEach(instId => {
      const pos = pf[instId];
      if (!pos || pos.units <= 0 || this._isTrustFlagged(pos)) return;
      const uPrice = this.getTrustInvestmentUnitPrice(s, { instId, units: pos.units, totalCost: pos.totalCost });
      totalVal += Math.round(pos.units * uPrice);
    });
    ['properties', 'vehicles', 'collectibles'].forEach(k => {
      ((s.assets && s.assets[k]) || []).forEach(item => {
        if (item && !this._isTrustFlagged(item)) totalVal += Math.max(0, Math.round(item.value || 0));
      });
    });
    const cid = s.countryId || 'MY';
    const raw = Math.round(totalVal * 0.005);
    const minFee = Utils.usdToLocal(150000, cid);
    const maxFee = Utils.usdToLocal(5000000, cid);
    return Math.min(maxFee, Math.max(minFee, raw));
  },

  transferAllPersonalWealthToTrust(s, opts = {}) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.age < 18) return { ok: false, msg: 'Hanya dibuka untuk umur 18 tahun ke atas.' };
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Pemindahan aset disekat semasa dalam tahanan.' };
    if (!s.familyTrust.active) return { ok: false, msg: 'Sila tubuhkan Tabung Yayasan Keluarga dahulu.' };
    if ((s.familyTrust.unpaidFees || 0) > 0) {
      return { ok: false, msg: `Pemindahan pukal dikunci selagi tunggakan yuran (${Utils.formatMoney(s.familyTrust.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }
    const isOffshore = this.isTrustOffshore(s);
    const preview = this.getBulkTransferPreview(s);
    const paymentSource = (opts && opts.paymentSource === 'trust') ? 'trust' : 'personal';
    let offshoreProxyFee = 0;
    if (isOffshore) {
      if (!preview.hasNonCash) {
        return { ok: false, msg: 'Tiada aset atau pusaka peribadi yang layak untuk dipindahkan.' };
      }
      offshoreProxyFee = this.getOffshoreBulkProxyFee(s);
      if (paymentSource === 'trust') {
        const buf = this.getTrustCashBuffer(s, s.familyTrust);
        if (buf.trustCashLocal < offshoreProxyFee) {
          return { ok: false, msg: 'Baki tunai Yayasan tidak mencukupi untuk membayar yuran pemindahan.' };
        }
        if (offshoreProxyFee > buf.spendableLocal) {
          return { ok: false, msg: `Baki tunai Yayasan selepas yuran mesti mengekalkan penampan keselamatan sekurang-kurangnya ${Utils.formatMoney(buf.bufferLocal, s.countryId)}. Baki boleh guna: ${Utils.formatMoney(buf.spendableLocal, s.countryId)}.` };
        }
        s.familyTrust.balance = Math.round((s.familyTrust.balance || 0) - offshoreProxyFee);
        if (offshoreProxyFee > 0) this.logTrustCashFlow(s, -offshoreProxyFee, 'Yuran Pemindahan Pukal Aset ke Yayasan', 'pengurusan');
      } else {
        if ((s.money || 0) < offshoreProxyFee) {
          return { ok: false, msg: `Tunai peribadi tidak mencukupi untuk menampung yuran Proksi Guaman Luar Pesisir (${Utils.formatMoney(offshoreProxyFee, s.countryId)}).` };
        }
        s.money = Math.round((s.money || 0) - offshoreProxyFee);
        if (offshoreProxyFee > 0 && window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -offshoreProxyFee, 'Yuran Pemindahan Pukal Aset ke Yayasan', 'yayasan');
      }
    } else if (!preview.hasAny) {
      return { ok: false, msg: 'Tiada harta peribadi yang layak untuk dipindahkan.' };
    }

    let totalBasisDelta = 0;
    // Dalam mod Luar Pesisir (Offshore), baki tunai peribadi, baki tunai Yayasan & kuota Proksi TIDAK disentuh
    if (!isOffshore && preview.cash > 0) {
      const keepPct = opts && opts.keepEmergency10 ? 0.10 : 0;
      const moveCash = keepPct > 0 ? Math.floor(preview.cash * (1 - keepPct)) : preview.cash;
      if (moveCash > 0) {
        s.money = Math.max(0, Math.round((s.money || 0) - moveCash));
        if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -moveCash, 'Pindahan Pukal Tunai ke Yayasan', 'yayasan');
        s.familyTrust.balance = Math.round((s.familyTrust.balance || 0) + moveCash);
        this.logTrustCashFlow(s, moveCash, 'Pindahan Pukal Tunai ke Yayasan', 'suntikan');
        totalBasisDelta += moveCash;
      }
    }

    const pf = s.assets && s.assets.portfolio;
    if (pf && typeof pf === 'object') {
      Object.keys(pf).forEach(instId => {
        const pos = pf[instId];
        if (!pos || pos.units <= 0 || this._isTrustFlagged(pos)) return;
        const unitPrice = this.getTrustInvestmentUnitPrice(s, { instId, units: pos.units, totalCost: pos.totalCost });
        totalBasisDelta += Math.round(pos.units * unitPrice);
        const existing = s.familyTrust.investments.find(x => x && x.instId === instId);
        if (existing) {
          existing.units += pos.units;
          existing.totalCost = Math.round((existing.totalCost || 0) + (pos.totalCost || 0));
        } else {
          s.familyTrust.investments.push({ instId, units: pos.units, totalCost: Math.round(pos.totalCost || 0) });
        }
        delete pf[instId];
      });
    }

    [['properties', 'property'], ['vehicles', 'vehicle'], ['collectibles', 'collectible']].forEach(([listKey, assetType]) => {
      const list = s.assets && Array.isArray(s.assets[listKey]) ? s.assets[listKey] : null;
      if (!list || list.length === 0) return;
      list.forEach(item => {
        if (!item || this._isTrustFlagged(item)) return;
        s.familyTrust.assets.push({ ...item, trustAssetType: assetType });
        totalBasisDelta += Math.max(0, Math.round(item.value || 0));
      });
      s.assets[listKey] = [];
    });

    this.deduplicateTrustAssets(s);
    if (totalBasisDelta > 0) this._adjustTrustBasis(s, totalBasisDelta);
    const logText = isOffshore
      ? `📦 Semua aset pelaburan, hartanah, dan pusaka peribadi telah dipindahkan ke dalam Tabung Yayasan Keluarga melalui Proksi Guaman (Yuran Proksi: -${Utils.formatMoney(offshoreProxyFee, s.countryId)}).`
      : '📦 Semua harta peribadi layak telah dipindahkan serentak ke dalam Tabung Yayasan Keluarga.';
    GameState.addJournalEntry(logText, 'milestone');
    GameState.save();
    return { ok: true, msg: isOffshore ? 'Semua aset & pusaka peribadi berjaya dipindahkan ke Yayasan!' : 'Semua harta peribadi layak berjaya dipindahkan ke Tabung Yayasan Keluarga!' };
  },

  payTrustUnpaidFees(s, amount = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh membayar tunggakan yayasan semasa dalam tahanan.' };
    const ft = s.familyTrust;
    const due = Math.max(0, Math.round(ft.unpaidFees || 0));
    if (!ft.active || due <= 0) {
      ft.unpaidFees = 0;
      ft.unpaidStreakYears = 0;
      ft.lapsed = false;
      return { ok: false, msg: 'Yayasan tidak mempunyai tunggakan yuran.' };
    }
    const availableTotal = Math.max(0, Math.round(ft.balance || 0)) + Math.max(0, Math.round(s.money || 0));
    if (availableTotal <= 0) {
      return { ok: false, msg: 'Tiada baki tunai peribadi atau tunai Yayasan untuk membayar tunggakan.' };
    }
    const requested = (amount !== null && amount !== undefined && Number(amount) > 0)
      ? Math.round(Number(amount))
      : due;
    const payAmt = Math.min(due, requested, availableTotal);
    if (payAmt <= 0) return { ok: false, msg: 'Masukkan jumlah bayaran yang sah.' };

    // Guna baki tunai Yayasan dahulu, selebihnya daripada tunai peribadi
    const fromTrust = Math.min(Math.max(0, Math.round(ft.balance || 0)), payAmt);
    const fromPersonal = payAmt - fromTrust;
    ft.balance = Math.max(0, Math.round((ft.balance || 0) - fromTrust));
    if (fromTrust > 0) this.logTrustCashFlow(s, -fromTrust, 'Bayaran Tunggakan Yuran Yayasan', 'pengurusan');
    s.money = Math.round((s.money || 0) - fromPersonal);
    if (fromPersonal > 0 && window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -fromPersonal, 'Bayaran Tunggakan Yuran Yayasan', 'yayasan');
    ft.unpaidFees = Math.max(0, due - payAmt);

    if (ft.unpaidFees <= 0) {
      ft.unpaidFees = 0;
      ft.lapsed = false;
      ft.lastPaidAge = s.age;
      GameState.addJournalEntry(
        `🔄 Tunggakan yuran Tabung Yayasan Keluarga (${Utils.formatMoney(payAmt, s.countryId)}) telah dilangsaikan sepenuhnya. Semua transaksi & perlindungan Yayasan dibuka semula!`,
        'milestone'
      );
      GameState.save();
      return { ok: true, cleared: true, paid: payAmt, msg: 'Semua tunggakan yuran Yayasan dilangsaikan! Akses dibuka semula.' };
    }

    GameState.addJournalEntry(
      `🏛️ Bayaran separa tunggakan yuran Yayasan (${Utils.formatMoney(payAmt, s.countryId)}) direkodkan. Baki tunggakan: ${Utils.formatMoney(ft.unpaidFees, s.countryId)}.`
    );
    GameState.save();
    return {
      ok: true,
      cleared: false,
      paid: payAmt,
      remaining: ft.unpaidFees,
      msg: `Bayaran separa ${Utils.formatMoney(payAmt, s.countryId)} berjaya. Baki tunggakan: ${Utils.formatMoney(ft.unpaidFees, s.countryId)}.`
    };
  },

  payTrustArrearsAndReactivate(s, amount = null) {
    return this.payTrustUnpaidFees(s, amount);
  },

  extinguishTrustOnNoHeir(s) {
    if (!s || !s.familyTrust || !s.familyTrust.active) return { extinguished: false, lostValue: 0 };
    const ft = s.familyTrust;
    const lostValue = this.getTrustNetWorth(s);
    if (!Array.isArray(s.trustHistory)) s.trustHistory = [];
    s.trustHistory.push({
      year: s.year || 2026,
      age: s.age || 0,
      generation: s.generation || 1,
      founderName: ft.founderName || s.name || 'Pengasas',
      totalTrustValue: lostValue,
      debtDue: 0,
      reason: 'Yayasan pupus — dinasti tamat tanpa pewaris sah'
    });
    ft.active = false;
    const _extBal = Math.max(0, Math.round(ft.balance || 0));
    if (_extBal > 0) this.logTrustCashFlow(s, -_extBal, 'Pelupusan Baki Yayasan (Tiada Pewaris)', 'pengeluaran');
    ft.balance = 0;
    ft.assets = [];
    ft.investments = [];
    ft.unpaidFees = 0;
    ft.unpaidStreakYears = 0;
    ft.lapsed = false;
    ft.fundManager = null;
    ft.latestFundReport = null;
    GameState.save();
    return { extinguished: true, lostValue };
  },

  forceDissolveTrustForDebt(state) {
    if (!state || !state.familyTrust) return { triggered: false };
    this.ensureFamilyTrust(state);
    const ft = state.familyTrust;
    if (!ft.active) return { triggered: false };

    const totalTrustValue = this.getTrustNetWorth(state);
    const debtDue = Math.max(0, Math.round(ft.unpaidFees || 0));
    const countryId = state.countryId || 'MY';

    if (!Array.isArray(state.trustHistory)) state.trustHistory = [];
    state.trustHistory.push({
      year: state.year || 2026,
      age: state.age || 0,
      generation: state.generation || 1,
      founderName: ft.founderName || state.name || 'Pengasas',
      totalTrustValue,
      debtDue,
      reason: 'Dibubarkan secara paksa — gagal melangsaikan tunggakan yuran melebihi tempoh 3 tahun'
    });
    if (window.WorldLifeAI && WorldLifeAI.triggerBreakingNewsAsync) {
      WorldLifeAI.triggerBreakingNewsAsync(state, 'trust_dissolved', `Yayasan Keluarga milik ${state.name} dibubarkan secara paksa akibat tunggakan yuran dan hutang.`);
    }

    let surplus = 0;
    let shortfall = 0;
    if (totalTrustValue >= debtDue) {
      // KES A: Nilai Yayasan mencukupi — langsaikan hutang dan pulangkan baki lebihan ke tunai peribadi
      surplus = Math.max(0, totalTrustValue - debtDue);
      state.money = Math.round((state.money || 0) + surplus);
      if (surplus > 0 && window.GameState && GameState.logCashFlow) GameState.logCashFlow(state, surplus, 'Baki Pembubaran Paksa Yayasan', 'yayasan');
      GameState.addJournalEntry(
        `🚨🏛️ PEMBUBARAN PAKSA YAYASAN: Tunggakan yuran mencapai had maksimum $100M USD! Semua aset Yayasan dicairkan untuk melangsaikan hutang ${Utils.formatMoney(debtDue, countryId)}, dan baki lebihan ${Utils.formatMoney(surplus, countryId)} telah dipulangkan ke akaun tunai peribadi anda.`,
        'warning'
      );
    } else {
      // KES B: Nilai Yayasan tidak mencukupi — sita semua aset Yayasan dan jadikan baki kekurangan sebagai Hutang Generasi
      shortfall = Math.max(1, debtDue - totalTrustValue);
      if (!Array.isArray(state.loans)) state.loans = [];
      state.loans.push({
        id: 'gendebt_' + Date.now() + '_' + Utils.randInt(10, 99),
        lenderType: 'bank',
        isGenerational: true,
        lenderName: 'Hutang Generasi (Tunggakan Yayasan)',
        principal: shortfall,
        balance: shortfall,
        interestRate: 0.04,
        yearlyDue: Math.max(1, Math.round(shortfall / 5)),
        yearsElapsed: 0,
        missedPayments: 0,
        paidThisYear: false
      });
      GameState.addJournalEntry(
        `🚨🏛️ PEMBUBARAN PAKSA YAYASAN: Tunggakan yuran mencapai had maksimum $100M USD! Kesemua aset Yayasan (${Utils.formatMoney(totalTrustValue, countryId)}) telah disita dan baki kekurangan ${Utils.formatMoney(shortfall, countryId)} direkodkan sebagai Hutang Generasi yang akan diwarisi merentas generasi sehingga dilangsaikan.`,
        'warning'
      );
    }

    // Tutup dan reset familyTrust kepada tidak aktif
    ft.assets = [];
    ft.investments = [];
    const _fdBal = Math.max(0, Math.round(ft.balance || 0));
    if (_fdBal > 0) this.logTrustCashFlow(s, -_fdBal, 'Pembubaran Paksa Yayasan (Tunggakan Yuran)', 'pengeluaran');
    ft.balance = 0;
    ft.unpaidFees = 0;
    ft.unpaidStreakYears = 0;
    ft.active = false;
    ft.lapsed = false;
    ft.underAudit = false;
    ft.fundManager = null;
    ft.lastPaidAge = null;
    ft.founderName = null;
    ft.founderGen = null;
    ft.foundedYear = null;
    ft.yearsActive = 0;
    ft.feeRate = 1.5;
    ft.prevTotalValue = 0;
    ft.baselineValue = 0;

    GameState.save();
    return { triggered: true, totalTrustValue, debtDue, surplus, shortfall };
  },

  getTrustReinstatementFee(s, trust = null) {
    const cid = (s && s.countryId) || 'MY';
    const ft = trust || (s && s.familyTrust) || {};
    const trustNetLocal = Math.max(0, this.getTrustNetWorth(s));
    const trustNetUsd = Utils.localToUsd(trustNetLocal, cid);
    const feeUsd = Math.min(5000000, Math.max(5000, Math.round(trustNetUsd * 0.02)));
    return Math.max(1, Math.round(Utils.usdToLocal(feeUsd, cid)));
  },

  reinstateFamilyTrust(s, paymentSource = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    if (s.prison && s.prison.inPrison) {
      return { ok: false, msg: 'Yayasan hanya boleh diaktifkan semula selepas anda bebas daripada penjara.' };
    }
    if (!ft.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };
    if (!ft.lapsed) return { ok: false, msg: 'Tabung Yayasan Keluarga sudah aktif.' };

    const fee = this.getTrustReinstatementFee(s, ft);
    const trustBal = Math.max(0, Math.round(ft.balance || 0));
    const persBal = Math.max(0, Math.round(s.money || 0));
    let paidFrom = null;

    if (paymentSource !== 'personal' && trustBal >= fee) {
      ft.balance = Math.round(trustBal - fee);
      this.logTrustCashFlow(s, -fee, 'Yuran Pengaktifan Semula Yayasan', 'yuran');
      paidFrom = 'trust';
    } else if (persBal >= fee) {
      s.money = Math.round((s.money || 0) - fee);
      if (window.GameState && GameState.logCashFlow) {
        GameState.logCashFlow(s, -fee, 'Yuran Pengaktifan Semula Yayasan', 'guaman');
      }
      paidFrom = 'personal';
    } else {
      return {
        ok: false,
        msg: `Baki tidak mencukupi — yuran pengaktifan semula Yayasan ialah ${Utils.formatMoney(fee, s.countryId)}.`
      };
    }

    ft.lapsed = false;
    ft.underAudit = false;
    ft.unpaidFees = 0;
    const srcText = paidFrom === 'trust' ? 'Tunai Yayasan' : 'Duit Peribadi';
    GameState.addJournalEntry(
      `✅ Tabung Yayasan Keluarga berjaya diaktifkan semula dengan yuran pemulihan ${Utils.formatMoney(fee, s.countryId)} (dibayar melalui ${srcText}).`,
      'milestone'
    );
    GameState.save();
    return {
      ok: true,
      fee,
      paidFrom,
      msg: `Yayasan berjaya diaktifkan semula! Yuran ${Utils.formatMoney(fee, s.countryId)} dibayar melalui ${srcText}.`
    };
  },

  dissolveFamilyTrust(s) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak boleh membubarkan yayasan semasa dalam tahanan.' };
    if (!ft.active) return { ok: false, msg: 'Tabung Yayasan Keluarga tidak aktif.' };

    const isEmptyTrust = (Math.max(0, Math.round(ft.balance || 0)) <= 0)
      && (!Array.isArray(ft.assets) || ft.assets.length === 0)
      && (!Array.isArray(ft.investments) || ft.investments.length === 0);

    if ((ft.unpaidFees || 0) > 0 && !(ft.lapsed && isEmptyTrust)) {
      return { ok: false, msg: `Pembubaran sukarela dikunci selagi tunggakan yuran (${Utils.formatMoney(ft.unpaidFees, s.countryId)}) belum dilangsaikan.` };
    }

    const totalTrustValue = this.getTrustNetWorth(s);
    const returned = Math.max(0, Math.round(ft.balance || 0));
    if (!Array.isArray(s.trustHistory)) s.trustHistory = [];
    s.trustHistory.push({
      year: s.year || 2026,
      age: s.age || 0,
      generation: s.generation || 1,
      founderName: ft.founderName || s.name || 'Pengasas',
      totalTrustValue,
      debtDue: Math.max(0, Math.round(ft.unpaidFees || 0)),
      reason: (ft.lapsed && isEmptyTrust)
        ? 'Dibubarkan secara bersih tanpa kos selepas digantung dengan baki kosong'
        : 'Pembubaran sukarela oleh pemilik Yayasan'
    });

    if (returned > 0) {
      s.money += returned;
      if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, returned, 'Pulangan Pembubaran Yayasan', 'yayasan');
    }
    if (!s.assets) s.assets = { properties: [], vehicles: [], collectibles: [], portfolio: {} };
    if (!Array.isArray(s.assets.properties)) s.assets.properties = [];
    if (!Array.isArray(s.assets.vehicles)) s.assets.vehicles = [];
    if (!Array.isArray(s.assets.collectibles)) s.assets.collectibles = [];
    if (!s.assets.portfolio) s.assets.portfolio = {};
    (ft.assets || []).forEach(a => {
      const listKey = a.trustAssetType === 'property' ? 'properties' : a.trustAssetType === 'collectible' ? 'collectibles' : 'vehicles';
      const copy = { ...a };
      delete copy.trustAssetType;
      delete copy.inTrust; delete copy.isInTrust; delete copy.inFoundation; if (copy.owner === 'trust') delete copy.owner;
      s.assets[listKey].push(copy);
    });
    (ft.investments || []).forEach(h => {
      if (!h || (h.units || 0) <= 0) return;
      if (s.assets.portfolio[h.instId]) {
        s.assets.portfolio[h.instId].units += h.units;
        s.assets.portfolio[h.instId].totalCost = Math.round((s.assets.portfolio[h.instId].totalCost || 0) + (h.totalCost || 0));
      } else {
        s.assets.portfolio[h.instId] = { units: h.units, totalCost: Math.round(h.totalCost || 0) };
      }
    });
    ft.assets = [];
    ft.investments = [];
    if (returned > 0) this.logTrustCashFlow(s, -returned, 'Pembubaran Sukarela Yayasan ke Akaun Peribadi', 'pengeluaran');
    ft.balance = 0;
    ft.unpaidFees = 0;
    ft.active = false;
    ft.lapsed = false;
    ft.underAudit = false;
    ft.fundManager = null;
    ft.latestFundReport = null;
    ft.lastPaidAge = null;
    ft.founderName = null;
    ft.founderGen = null;
    ft.foundedYear = null;
    ft.yearsActive = 0;
    ft.feeRate = 1.5;
    ft.prevTotalValue = 0;
    ft.baselineValue = 0;
    const msgText = isEmptyTrust
      ? '❌ Tabung Yayasan Keluarga yang kosong telah dibubarkan secara bersih tanpa sebarang kos tambahan.'
      : `❌ Tabung Yayasan Keluarga dibubarkan. Dana ${Utils.formatMoney(returned, s.countryId)}, aset & pelaburan dikembalikan ke pemilikan peribadi.`;
    GameState.addJournalEntry(msgText, 'warning');
    GameState.save();
    return { ok: true, msg: `Yayasan Keluarga dibubarkan. ${Utils.formatMoney(returned, s.countryId)} serta semua aset & pelaburan dikembalikan.` };
  },

  tickYearlyFamilyTrust(s) {
    if (!s || !s.alive) return null;
    this.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    ft.proxyUsedUsdThisYear = { official: 0, shadow: 0 };
    ft.shadowUsesThisYear = 0;
    if (!ft.active) return null;

    // 0. Simpan nilai tahun sebelumnya untuk kiraan prestasi
    const valueBeforeYear = this.getTrustNetWorth(s);
    if (valueBeforeYear > 0) ft.prevTotalValue = valueBeforeYear;

    // 1. Pengasingan Aliran Tunai Ketat: semua sewa hartanah yayasan & dividen/faedah pelaburan masuk ke ft.balance
    let trustRentNet = 0;
    let trustDivIncome = 0;
    let trustDisplayNet = 0;
    let trustDisplayedCount = 0;
    for (const a of ft.assets) {
      if (!a) continue;
      if (a.trustAssetType === 'collectible') {
        const curCond = typeof a.condition === 'number' ? a.condition : 100;
        a.condition = Utils.clamp(curCond - Utils.randInt(3, 7), 10, 100);
        if (a.condition <= 40) {
          GameState.addJournalEntry(
            `⚠️ Keadaan koleksi Yayasan (${a.name}) merosot ke tahap kritikal (${a.condition}%) dan memerlukan penyelenggaraan segera!`,
            'warning'
          );
        }
        if (window.AssetsEngine && AssetsEngine.applyCollectibleYearlyAppreciation) {
          AssetsEngine.applyCollectibleYearlyAppreciation(s, a);
        }
        if (a.isDisplayed && window.AssetsEngine && AssetsEngine.getCollectibleDisplayFinances) {
          const fin = AssetsEngine.getCollectibleDisplayFinances(s, a);
          if (ft.balance < fin.annualInsurance) {
            a.isDisplayed = false;
            GameState.addJournalEntry(
              `🏛️⚠️ Pameran koleksi Yayasan (${a.name}) dibatalkan secara automatik kerana baki Yayasan tidak mencukupi untuk insurans (${Utils.formatMoney(fin.annualInsurance, s.countryId)}).`,
              'warning'
            );
          } else {
            trustDisplayNet += fin.netRoyalty;
            trustDisplayedCount++;
          }
        }
        continue;
      }
      if (a.trustAssetType !== 'property') continue;
      const propShift = (s.assetMarket && s.assetMarket.trend && Array.isArray(s.assetMarket.trend.propShift))
        ? s.assetMarket.trend.propShift
        : [-0.01, 0.05];
      const appr = (Number(propShift[0]) || -0.01) + Math.random() * ((Number(propShift[1]) || 0.05) - (Number(propShift[0]) || -0.01));
      if (Number.isFinite(appr) && (a.value || 0) > 0) {
        a.value = Math.max(100, Math.round(a.value * (1 + appr)));
      }
      const wear = a.rented ? Utils.randInt(6, 12) : Utils.randInt(4, 9);
      a.condition = Utils.clamp((typeof a.condition === 'number' ? a.condition : 80) - wear, 0, 100);
      if (a.rented && a.condition <= 50) {
        a.rented = false;
        GameState.addJournalEntry(`🏠⚠️ Penyewa di hartanah Yayasan (${a.name}) mengadu keadaan rumah terlalu uzur dan terus keluar berpindah!`, 'warning');
      }
      const tax = Math.round((a.value || 0) * 0.005);
      const upkeep = a.upkeep || 0;
      const rent = a.rented ? Math.round((a.value || 0) * ((a.yieldPct || 5.5) / 100)) : 0;
      trustRentNet += (rent - tax - upkeep);
    }

    for (const h of ft.investments) {
      if (!h || (h.units || 0) <= 0) continue;
      const inst = this.getInvestmentById(h.instId);
      if (inst && inst.divPct > 0) {
        const curVal = Math.round(h.units * this.getTrustInvestmentUnitPrice(s, h));
        trustDivIncome += Math.round(curVal * inst.divPct);
      }
    }

    const totalTrustYield = trustRentNet + trustDivIncome + trustDisplayNet;
    if (totalTrustYield !== 0) {
      ft.balance = Math.max(0, Math.round(ft.balance + totalTrustYield));
      if (trustRentNet !== 0) this.logTrustCashFlow(s, trustRentNet, 'Hasil Sewa Bersih Hartanah Yayasan', 'pendapatan');
      if (trustDivIncome > 0) this.logTrustCashFlow(s, trustDivIncome, 'Dividen & Pulangan Pelaburan Yayasan', 'pendapatan');
      if (trustDisplayNet > 0) this.logTrustCashFlow(s, trustDisplayNet, 'Royalti Pameran Pusaka Yayasan', 'pendapatan');
      if (trustRentNet + trustDivIncome > 0) {
        GameState.addJournalEntry(`🏛️ Pendapatan Pasif Yayasan: +${Utils.formatMoney(trustRentNet + trustDivIncome, s.countryId)} (Sewa Bersih & Dividen/Faedah) dikreditkan terus ke Tabung Yayasan Keluarga.`);
      }
    }
    if (trustDisplayNet > 0) {
      GameState.addJournalEntry(`🏛️ Pameran galeri pusaka Yayasan menjana royalti bersih sebanyak ${Utils.formatMoney(trustDisplayNet, s.countryId)} ke dalam akaun Yayasan.`);
    }
    if (trustDisplayedCount > 0 && window.KarmaEndings) {
      KarmaEndings.adjustAlignment({ fame: 1 });
    }

    // 2. Yuran pengurusan tahunan mengikut kategori ekonomi negara domisil Yayasan
    ft.yearsActive = (ft.yearsActive || 0) + 1;
    const domCountry = this.getTrustDomicileCountry(s);
    const rates = this.getTrustCountryRates(domCountry);
    ft.feeRate = Number((rates.annualFeeRate * 100).toFixed(2));

    if (rates.annualFeeRate > 0) {
      const fee = this.getTrustAnnualFee(s);
      if (fee > 0) {
        const paidFromTrust = Math.min(Math.max(0, Math.round(ft.balance || 0)), fee);
        ft.balance = Math.max(0, Math.round((ft.balance || 0) - paidFromTrust));
        if (paidFromTrust > 0) this.logTrustCashFlow(s, -paidFromTrust, `Yuran Pengurusan Tahunan Yayasan (${ft.feeRate}%)`, 'pengurusan');
        const shortfall = Math.max(0, fee - paidFromTrust);
        if (shortfall === 0) {
          ft.lastPaidAge = s.age;
          if ((ft.unpaidFees || 0) <= 0) ft.lapsed = false;
          GameState.addJournalEntry(
            `🏛️ Yuran tahunan Tabung Yayasan Keluarga (${rates.categoryLabel} • ${ft.feeRate}%/thn) ditolak daripada dana Yayasan (-${Utils.formatMoney(fee, s.countryId)}).`
          );
        } else {
          ft.unpaidFees = Math.round((ft.unpaidFees || 0) + shortfall);
          ft.lapsed = true;
          GameState.addJournalEntry(
            `⚠️ Baki tunai Yayasan tidak mencukupi untuk yuran tahunan (${Utils.formatMoney(fee, s.countryId)}). Baki ${Utils.formatMoney(shortfall, s.countryId)} ditambah ke tunggakan yuran (Jumlah tunggakan: ${Utils.formatMoney(ft.unpaidFees, s.countryId)}).`,
            'warning'
          );
        }
      }
    }

    // Brek had hutang kumulatif: $100M USD (menghentikan pertambahan hutang tanpa bubar mengejut)
    const maxArrearsLocal = this.getTrustMaxArrearsLocal(s);
    if ((ft.unpaidFees || 0) > maxArrearsLocal) {
      ft.unpaidFees = maxArrearsLocal;
    }

    // Pencetus pembubaran paksa: tempoh bertenang 3 tahun berturut-turut (1 -> 2 -> 3 -> 4 Bubar)
    if ((ft.unpaidFees || 0) > 0) {
      ft.unpaidStreakYears = (ft.unpaidStreakYears || 0) + 1;
      const fmtM = (v) => Utils.formatMoney(v, s.countryId);
      const usdEq = (window.Utils && Utils.formatUsdEquivalent) ? Utils.formatUsdEquivalent(ft.unpaidFees, s.countryId) : null;
      const debtStr = `${fmtM(ft.unpaidFees)}${usdEq ? ` (${usdEq})` : ''}`;

      if (ft.unpaidStreakYears >= 4) {
        const diss = this.forceDissolveTrustForDebt(s);
        const summaryMsg = diss && diss.surplus > 0
          ? `Semua aset Yayasan dicairkan untuk melangsaikan hutang ${fmtM(diss.debtDue)}, dan baki lebihan ${fmtM(diss.surplus)} dipulangkan ke akaun tunai peribadi anda.`
          : `Semua aset Yayasan dicairkan dan baki kekurangan ${fmtM((diss && diss.shortfall) || 0)} direkodkan sebagai Hutang Generasi dalam menu Pinjaman & Hutang.`;
        return {
          id: 'trust_force_dissolve_' + s.year,
          icon: '🚨',
          title: 'Laporan Pembubaran Paksa Tabung Yayasan Keluarga',
          text: `Tabung Yayasan Keluarga telah dibubarkan secara paksa selepas gagal melangsaikan tunggakan yuran melebihi tempoh bertenang 3 tahun berturut-turut. ${summaryMsg}`,
          choices: [
            { label: 'Tutup', action: () => 'Tabung Yayasan Keluarga telah dibubarkan secara paksa.' }
          ]
        };
      }

      const remYears = Math.max(1, 4 - ft.unpaidStreakYears);
      const warnTitle = ft.unpaidStreakYears === 1
        ? '⚠️ Amaran Awal: Tunggakan Yuran Yayasan'
        : ft.unpaidStreakYears === 2
          ? '🟠 Amaran Keras: Tunggakan Tahun Kedua'
          : '🚨 NOTIS TERAKHIR: Pembubaran Paksa Yayasan';
      const warnText = ft.unpaidStreakYears === 1
        ? `Yuran tahunan Tabung Yayasan Keluarga anda tertunggak sebanyak ${debtStr}. Anda mempunyai baki ${remYears} tahun lagi sebelum pembubaran paksa dijalankan.`
        : ft.unpaidStreakYears === 2
          ? `Tunggakan yuran Yayasan (${debtStr}) kini memasuki tahun kedua! Sila langsaikan segera — baki ${remYears} tahun lagi sebelum pembubaran paksa.`
          : `AMARAN TERAKHIR! Tunggakan yuran Yayasan (${debtStr}) memasuki tahun ketiga. Baki ${remYears} tahun lagi sebelum semua aset Yayasan dicairkan secara paksa!`;
      return {
        id: `trust_arrears_warn_${ft.unpaidStreakYears}_${s.year}`,
        icon: ft.unpaidStreakYears === 3 ? '🚨' : '⚠️',
        title: warnTitle,
        text: warnText,
        choices: [
          {
            label: `💳 Langsaikan Tunggakan (${fmtM(ft.unpaidFees)})`,
            action: () => {
              const r = this.payTrustUnpaidFees(s);
              return r.msg;
            }
          },
          {
            label: '🏛️ Buka Tabung Yayasan',
            action: () => {
              setTimeout(() => { if (window.Modals && Modals.showWasiatModal) Modals.showWasiatModal(); }, 60);
              return 'Membuka papan pemuka Tabung Yayasan Keluarga untuk pengurusan tunggakan.';
            }
          },
          {
            label: 'Tutup',
            action: () => `Notis tunggakan yuran Yayasan (baki ${remYears} tahun lagi) direkodkan.`
          }
        ]
      };
    } else {
      ft.unpaidStreakYears = 0;
    }

    // 2B. Jana Laporan Tahunan Pengurus Dana AI (Non-Blocking)
    if (this.isFundManagerActive(s)) {
      this.generateYearlyFundReport(s, valueBeforeYear);
    }

    // 3. Kontrak Pengurus Dana
    if (ft.fundManager) {
      ft.fundManager.yearsLeft = (ft.fundManager.yearsLeft || 1) - 1;
      if (ft.fundManager.yearsLeft <= 0) {
        ft.fundManager = null;
        GameState.addJournalEntry(
          '⚠️ Kontrak Pengurus Dana Yayasan Keluarga telah tamat. Sila lantik pengurus baharu segera untuk mengelakkan risiko pecah amanah dan pemantauan kerajaan!',
          'warning'
        );
      }
    }

    // 4. Risiko Tadbir Urus (Pecah Amanah & Audit Lari Cukai — 2 pilihan sahaja)
    const trustNet = this.getTrustNetWorth(s);
    if ((s.prison && s.prison.inPrison) || trustNet <= 0 || s.age < 18) return null;

    const tier = ft.fundManager ? ft.fundManager.tier : 'none';
    const heat = (s.alignment && s.alignment.notoriety) || 0;
    const embezzleChance = tier === 'none' ? 0.20 : tier === 'junior' ? 0.13 : tier === 'profesional' ? 0.04 : 0.01;
    const auditChance = Math.min(0.38, (tier === 'none' ? 0.18 : tier === 'junior' ? 0.12 : tier === 'profesional' ? 0.05 : 0.015) + (heat * 0.002));

    // Peristiwa A: Skandal Pecah Amanah Yayasan
    if (ft.balance > 0 && Utils.chance(embezzleChance)) {
      const pct = 0.15 + Math.random() * 0.20;
      const stolen = Math.max(1, Math.round(ft.balance * pct));
      const legalFee = Utils.usdToLocal(3500, s.countryId);
      const culprit = ft.fundManager ? ft.fundManager.name : 'pemegang amanah luar';
      return {
        id: 'trust_embezzle_' + s.year,
        icon: '⚠️',
        title: 'Skandal Pecah Amanah Yayasan!',
        text: `Audit dalaman mendedahkan ${culprit} telah menyeleweng dana Tabung Yayasan Keluarga sebanyak ${Utils.formatMoney(stolen, s.countryId)}!`,
        choices: [
          {
            label: `⚖️ Bawa ke Mahkamah & Bekukan Akaun (${Utils.formatMoney(legalFee, s.countryId)})`,
            action: () => {
              if (ft.balance >= legalFee) { ft.balance -= legalFee; if (legalFee > 0) this.logTrustCashFlow(s, -legalFee, 'Yuran Guaman Pertahanan Audit Yayasan', 'pengurusan'); }
              else {
                s.money -= legalFee;
                if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -legalFee, 'Yuran Guaman Kes Pecah Amanah Yayasan', 'guaman');
              }
              if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 14 });
              if (Utils.chance(0.58)) {
                const recovered = Math.round(stolen * 0.65);
                const netLoss = stolen - recovered;
                const _bLoss = ft.balance || 0; ft.balance = Math.max(0, ft.balance - netLoss); if (ft.balance < _bLoss) this.logTrustCashFlow(s, ft.balance - _bLoss, 'Kerugian Pelaburan Pengurus Dana', 'pengurusan');
                return `Mahkamah berjaya membekukan sebahagian akaun suspek! Anda memulihkan ${Utils.formatMoney(recovered, s.countryId)}, namun kerugian bersih ialah ${Utils.formatMoney(netLoss, s.countryId)}.`;
              }
              { const _bSt = ft.balance || 0; ft.balance = Math.max(0, ft.balance - stolen); if (ft.balance < _bSt) this.logTrustCashFlow(s, ft.balance - _bSt, 'Penyelewengan Dana oleh Pengurus Dana', 'denda'); }
              GameState.adjustStats({ happiness: -12 });
              return `Suspek melarikan wang ke akaun luar pesisir. Anda kehilangan ${Utils.formatMoney(stolen, s.countryId)} walaupun selepas prosiding mahkamah.`;
            }
          },
          {
            label: '🤐 Tutup Kes & Tanggung Kerugian',
            action: () => {
              { const _bSt = ft.balance || 0; ft.balance = Math.max(0, ft.balance - stolen); if (ft.balance < _bSt) this.logTrustCashFlow(s, ft.balance - _bSt, 'Penyelewengan Dana oleh Pengurus Dana', 'denda'); }
              GameState.adjustStats({ happiness: -14 });
              if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 18 });
              return `Anda memilih untuk menutup skandal ini bagi menjaga nama baik keluarga dan menanggung kerugian ${Utils.formatMoney(stolen, s.countryId)}.`;
            }
          }
        ]
      };
    }

    // Susutkan auditHeat secara perlahan setiap tahun (+Umur)
    ft.auditHeat = Math.max(0, Number(((ft.auditHeat || 0) - 0.25).toFixed(2)));

    // Peristiwa B: Pemantauan Kerajaan & Siasatan Lari Cukai (2 PILIHAN SAHAJA)
    const effectiveAuditChance = Math.min(0.92, auditChance + (ft.offshoreAuditRisk || 0));
    ft.offshoreAuditRisk = Math.max(0, Number(((ft.offshoreAuditRisk || 0) - 0.15).toFixed(2)));
    if (Utils.chance(effectiveAuditChance)) {
      ft.underAudit = true;
      ft.offshoreAuditRisk = 0;
      const pen = this.calculateTrustAuditPenalty(s, trustNet);
      const penalty = pen.basePenalty;
      const heavyFine = pen.heavyPenalty;
      const smartsBonus = ((s.stats && s.stats.smarts) || 0) >= 80 ? 0.05 : 0;
      const mgrBonus = tier === 'elit' ? 0.10 : tier === 'profesional' ? 0.06 : tier === 'junior' ? 0.03 : 0;
      const cappedBase = Math.min(0.58, 0.45 + Math.min(0.15, smartsBonus + mgrBonus));
      const heatPenalty = Math.floor(ft.auditHeat || 0) * 0.15;
      const hideSuccessChance = Math.max(0.10, Number((cappedBase - heatPenalty).toFixed(2)));
      const heatNarrative = (ft.auditHeat || 0) >= 2
        ? ' Pihak berkuasa kini memantau rapat rekod kewangan Yayasan anda.'
        : '';
      return {
        id: 'trust_tax_audit_' + s.year,
        icon: '🏛️',
        title: 'Pemantauan Kerajaan & Siasatan Lari Cukai!',
        text: `Pihak berkuasa hasil mengesyaki Tabung Yayasan Keluarga anda digunakan untuk mengelak cukai secara haram. Siasatan rasmi telah dibuka! Denda ditanggung sepenuhnya oleh Tabung Yayasan (bukan tunai peribadi). Jika tunai Yayasan tidak mencukupi, aset Yayasan akan dicairkan secara paksa dan Yayasan berisiko digantung sekiranya masih gagal melunaskan baki denda.${heatNarrative}`,
        choices: [
          {
            label: `💵 Bayar Denda (${Utils.formatMoney(penalty, s.countryId)})`,
            action: () => {
              ft.underAudit = false;
              ft.auditHeat = Math.max(0, Number(((ft.auditHeat || 0) - 2).toFixed(2)));
              const res = this.settleTrustPenaltyStrictly(s, ft, penalty, 'Penalti Audit Luar Pesisir Yayasan');
              if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 10 });
              const liqNote = res.liquidatedNames.length > 0
                ? ` Sebanyak ${res.liquidatedNames.length} aset Yayasan (${res.liquidatedNames.slice(0, 3).join(', ')}${res.liquidatedNames.length > 3 ? ', dll.' : ''}) terpaksa dicairkan bagi menampung denda.`
                : '';
              const suspNote = res.suspendedByShortfall
                ? ` Baki denda sebanyak ${Utils.formatMoney(res.shortfall, s.countryId)} masih gagal dilunaskan — Tabung Yayasan digantung buat sementara waktu.`
                : ' Siasatan kerajaan ditutup secara rasmi.';
              return `Tabung Yayasan membayar denda cukai sebanyak ${Utils.formatMoney(res.paid, s.countryId)}.${liqNote}${suspNote}`;
            }
          },
          {
            label: '🕶️ Sorokkan Dokumen',
            action: () => {
              ft.underAudit = false;
              if (Utils.chance(hideSuccessChance)) {
                s.hiddenDocumentsCount = (Number(s.hiddenDocumentsCount) || 0) + 1;
                s.hasHiddenDocuments = true;
                ft.auditHeat = Math.max(0, Number(((ft.auditHeat || 0) - 0.5).toFixed(2)));
                if (window.GameState && GameState.recordSecret) GameState.recordSecret('audit_coverup', s);
                if (window.KarmaEndings) KarmaEndings.adjustAlignment({ notoriety: 10, stress: 10 });
                return 'Dokumen kewangan berjaya disembunyikan daripada semakan rasmi buat sementara waktu. Tekanan audit reda seketika, namun risiko serbuan forensik kini menghantui anda.';
              }
              const res = this.settleTrustPenaltyStrictly(s, ft, heavyFine, 'Denda Berat Audit Luar Pesisir Yayasan');
              ft.lapsed = true;
              ft.auditHeat = 1;
              if (window.KarmaEndings) KarmaEndings.adjustAlignment({ notoriety: 35, stress: 28, karma: -18 });
              if (window.PrisonFugitive && PrisonFugitive.enterPrisonState) {
                PrisonFugitive.enterPrisonState(s, 'Pengelakan Cukai & Pemalsuan Dokumen Yayasan', 5, 'maximum');
              }
              let deportNote = '';
              const isNonCitizenAbroad = Boolean(s.countryId && s.birthCountryId && s.countryId !== s.birthCountryId && s.immigrationStatus && s.immigrationStatus !== 'citizen');
              if (isNonCitizenAbroad) {
                s.immigrationStatus = 'revoked';
                s.visaExpiryAge = null;
                s.pendingDeportationOnRelease = true;
                deportNote = ' Status Visa/PR anda dibatalkan serta-merta dan anda akan diusir pulang ke negara asal sebaik tamat hukuman penjara.';
                GameState.addJournalEntry(
                  '🛂🚫 Status Visa/PR anda dibatalkan serta-merta akibat sabitan pemalsuan dokumen Yayasan. Arahan pengusiran pulang akan dilaksanakan sebaik tamat hukuman penjara.',
                  'warning'
                );
              }
              const liqNote = res.liquidatedNames.length > 0
                ? ` Sebanyak ${res.liquidatedNames.length} aset Yayasan (${res.liquidatedNames.slice(0, 3).join(', ')}${res.liquidatedNames.length > 3 ? ', dll.' : ''}) dicairkan paksa.`
                : '';
              return `KANTOI! Dokumen yang disorokkan terbongkar oleh juruaudit kerajaan. Tabung Yayasan membayar penalti berat ${Utils.formatMoney(res.paid, s.countryId)} daripada ${Utils.formatMoney(heavyFine, s.countryId)},${liqNote} Yayasan digantung, dan anda dijatuhi hukuman PENJARA 5 TAHUN!${deportNote}`;
            }
          }
        ]
      };
    }

    return null;
  },

  calculateTrustAuditPenalty(s, trustNetLocal) {
    const cid = (s && s.countryId) || 'MY';
    const netLocal = Math.max(0, Number(trustNetLocal) || 0);
    const netUsd = Utils.localToUsd(netLocal, cid);

    const t1 = Math.min(netUsd, 10000000) * 0.12;                                      // $0 – $10M: 12%
    const t2 = Math.max(0, Math.min(netUsd, 100000000) - 10000000) * 0.06;             // $10M – $100M: 6%
    const t3 = Math.max(0, Math.min(netUsd, 1000000000) - 100000000) * 0.025;          // $100M – $1B: 2.5%
    const t4 = Math.max(0, netUsd - 1000000000) * 0.005;                               // > $1B: 0.5%

    const baseUsd = Math.max(4000, Math.min(150000000, t1 + t2 + t3 + t4));
    const basePenalty = Math.max(1, Math.round(Utils.usdToLocal(baseUsd, cid)));
    const maxHeavyLocal = Math.max(1, Math.round(Utils.usdToLocal(250000000, cid)));
    const heavyPenalty = Math.min(maxHeavyLocal, Math.round(basePenalty * 1.45));
    return { basePenalty, heavyPenalty, baseUsd: Math.round(baseUsd) };
  },

  settleTrustPenaltyStrictly(s, ft, penaltyAmount, reasonLabel) {
    const target = Math.max(0, Math.round(Number(penaltyAmount) || 0));
    ft.balance = Math.max(0, Math.round(ft.balance || 0));
    const liquidatedNames = [];

    if (ft.balance >= target) {
      ft.balance = Math.round(ft.balance - target);
      if (target > 0) this.logTrustCashFlow(s, -target, reasonLabel, 'denda');
      return { paid: target, shortfall: 0, liquidatedNames, suspendedByShortfall: false };
    }

    // Langkah B1: Cairkan pelaburan Yayasan (paling cair, nilai terkecil dahulu) pada 85% nilai pasaran
    if (Array.isArray(ft.investments) && ft.investments.length > 0 && ft.balance < target) {
      const invWithVal = ft.investments
        .map(h => ({
          holding: h,
          val: Math.max(0, Math.round((Number(h && h.units) || 0) * this.getTrustInvestmentUnitPrice(s, h)))
        }))
        .sort((a, b) => a.val - b.val);
      const keepInvs = [];
      for (const item of invWithVal) {
        if (ft.balance < target && item.val > 0) {
          const inst = this.getInvestmentById(item.holding.instId);
          const instName = (inst && inst.name) ? inst.name : String(item.holding.instId || 'Pelaburan Yayasan');
          const proceeds = Math.max(1, Math.round(item.val * 0.85));
          ft.balance = Math.round(ft.balance + proceeds);
          this.logTrustCashFlow(s, proceeds, `Pencairan Paksa Aset Yayasan: ${instName}`, 'aset');
          liquidatedNames.push(instName);
        } else {
          keepInvs.push(item.holding);
        }
      }
      ft.investments = keepInvs;
    }

    // Langkah B2: Cairkan aset fizikal/pusaka Yayasan (nilai terkecil dahulu) pada 85% nilai pasaran
    if (Array.isArray(ft.assets) && ft.assets.length > 0 && ft.balance < target) {
      const assetsSorted = ft.assets
        .map(a => ({ asset: a, val: Math.max(0, Math.round((a && a.value) || 0)) }))
        .sort((a, b) => a.val - b.val);
      const keepAssets = [];
      for (const item of assetsSorted) {
        if (ft.balance < target && item.val > 0) {
          const assetName = String((item.asset && item.asset.name) || 'Aset Yayasan');
          const proceeds = Math.max(1, Math.round(item.val * 0.85));
          ft.balance = Math.round(ft.balance + proceeds);
          this.logTrustCashFlow(s, proceeds, `Pencairan Paksa Aset Yayasan: ${assetName}`, 'aset');
          liquidatedNames.push(assetName);
        } else {
          keepAssets.push(item.asset);
        }
      }
      ft.assets = keepAssets;
    }

    const paid = Math.min(ft.balance, target);
    ft.balance = Math.max(0, Math.round(ft.balance - paid));
    if (paid > 0) this.logTrustCashFlow(s, -paid, reasonLabel, 'denda');

    const shortfall = Math.max(0, target - paid);
    let suspendedByShortfall = false;
    if (shortfall > 0) {
      ft.balance = 0;
      ft.lapsed = true;
      suspendedByShortfall = true;
    }

    return { paid, shortfall, liquidatedNames, suspendedByShortfall };
  },

  getWasiatSummary(s) {
    this.ensureLegalFields(s);
    this.ensureFamilyTrust(s);
    const mode = (s.legal.wasiat && (s.legal.wasiat.willType || s.legal.wasiat.mode)) || 'equal';
    const labels = {
      equal: 'Pembahagian Sama Rata',
      spouse_all: '100% Kepada Pasangan',
      charity: '100% Yayasan Kebajikan'
    };
    const base = labels[mode] || labels.equal;
    if (s.familyTrust.active && !s.familyTrust.lapsed) {
      return `${base} + Tabung Yayasan Keluarga (Bebas Cukai Pusaka)`;
    }
    return base;
  },

  // --------------------------------------------------------------------------
  // 6. PENGURUSAN WASIAT SIVIL (CUSTOMIZABLE WILL)
  // --------------------------------------------------------------------------
  setCivilWasiat(s, mode) {
    this.ensureLegalFields(s);
    this.ensureFamilyTrust(s);
    const validModes = ['equal', 'spouse_all', 'charity'];
    if (!validModes.includes(mode)) {
      return { ok: false, msg: 'Mod wasiat tidak sah.' };
    }

    s.legal.wasiat.mode = mode;
    s.legal.wasiat.willType = mode;
    s.legal.wasiat.soleBeneficiaryId = null;
    s.legal.wasiat.soleHeirId = null;
    s.legal.wasiat.charityPct = mode === 'charity' ? 100 : 0;

    const labels = {
      equal: 'Pembahagian Sama Rata (Pasangan & Semua Anak)',
      spouse_all: '100% Kepada Pasangan',
      charity: '100% Didermakan Kepada Yayasan Kebajikan'
    };
    GameState.addJournalEntry(`📜 Wasiat sivil dikemas kini: ${labels[mode]}.`, 'milestone');
    GameState.save();
    return { ok: true, msg: `Wasiat sivil ditetapkan: ${labels[mode]}.` };
  },

  _isChildRel(r) {
    return Boolean(r && (r.type === 'child' || r.isAdopted === true || ['Anak', 'Anak Lelaki', 'Anak Perempuan', 'Anak Angkat', 'Son', 'Daughter', 'Adopted Son', 'Adopted Daughter'].includes(r.role)));
  },

  _isParentRel(r) {
    return Boolean(r && (r.type === 'parent' || ['Ibu', 'Ayah', 'Bapa', 'Ibu Angkat', 'Ayah Angkat', 'Mother', 'Father'].includes(r.role)));
  },

  getInvestmentById(instId) {
    if (!instId || !window.AssetsData || !Array.isArray(AssetsData.INVESTMENTS)) return null;
    if (!this._investmentMap || this._investmentMapSize !== AssetsData.INVESTMENTS.length) {
      this._investmentMap = new Map(AssetsData.INVESTMENTS.map(x => [x.id, x]));
      this._investmentMapSize = AssetsData.INVESTMENTS.length;
    }
    return this._investmentMap.get(instId) || null;
  },

  getAssetDebtBalance(asset) {
    if (!asset) return 0;
    return Math.max(0, Math.round((asset.mortgage && asset.mortgage.balance) || asset.mortgageBalance || asset.loanBalance || 0));
  },

  getEligibleWillHeirs(s) {
    if (!s || !Array.isArray(s.relationships)) return [];
    return s.relationships.filter(r => r && r.alive && !r.disowned && r.role !== 'Anak (Dibuang)' && (r.id === s.partnerId || this._isChildRel(r)));
  },

  setSoleHeirWill(s, soleHeirId = null) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureLegalFields(s);
    if (!soleHeirId) {
      s.legal.wasiat = { willType: 'equal', mode: 'equal', soleHeirId: null };
      GameState.addJournalEntry('📜 Wasiat dikemas kini kepada pembahagian Sama Rata bagi semua waris sah.');
      GameState.save();
      return { ok: true, msg: 'Wasiat ditetapkan kepada Bahagi Sama Rata.' };
    }
    const eligible = this.getEligibleWillHeirs(s);
    const chosen = eligible.find(r => r.id === soleHeirId);
    if (!chosen) return { ok: false, msg: 'Waris pilihan tidak sah atau tidak layak.' };
    s.legal.wasiat = { willType: 'single', mode: 'single', soleHeirId: chosen.id };
    const sidelined = eligible.filter(r => r.id !== chosen.id && this._isChildRel(r));
    if (sidelined.length > 0) {
      sidelined.forEach(kid => {
        kid.closeness = Utils.clamp((kid.closeness ?? 60) - 18, 0, 100);
        kid.trust = Utils.clamp((kid.trust ?? 60) - 15, 0, 100);
        if (kid.closeness < 35 && window.SecurityThreats && SecurityThreats.registerThreat && Utils.chance(0.25)) {
          SecurityThreats.registerThreat(s, {
            targetId: kid.id,
            targetName: kid.name,
            relationType: kid.role || 'Anak',
            motive: 'Tidak berpuas hati kerana diketepikan daripada wasiat pewaris tunggal',
            complexity: 'medium'
          });
        }
      });
      if (window.WorldLifeAI && WorldLifeAI.generateFamilyLetterAsync && sidelined[0]) {
        WorldLifeAI.generateFamilyLetterAsync(s, 'single_heir_will', sidelined[0], { chosenHeirName: chosen.name });
      }
      if (window.KarmaEndings && KarmaEndings.adjustAlignment) KarmaEndings.adjustAlignment({ stress: 8 });
    }
    GameState.addJournalEntry(`📜 Wasiat rasmi dikemas kini: ${chosen.name} ditetapkan sebagai Pewaris Tunggal bagi harta pusaka peribadi.`);
    GameState.save();
    return { ok: true, msg: `Wasiat dikemas kini: ${chosen.name} kini Pewaris Tunggal!` };
  },

  // --------------------------------------------------------------------------
  // 7. PENYATA & PEMBAHAGIAN HARTA PUSAKA (UNDANG-UNDANG SIVIL & WASIAT)
  // --------------------------------------------------------------------------
  calculateEstateStatement(s) {
    this.ensureLegalFields(s);
    this.ensureFamilyTrust(s);
    const countryId = s.countryId || 'MY';
    const c = (window.Utils && Utils.getCountry) ? Utils.getCountry(countryId) : { name: countryId };
    const trustBalance = Math.max(0, Math.round((s.familyTrust && s.familyTrust.balance) || 0));
    const trustNetWorth = this.getTrustNetWorth(s);
    const trustActive = Boolean(s.familyTrust && s.familyTrust.active);
    const trustProtected = Boolean(trustActive && !s.familyTrust.lapsed && (s.familyTrust.unpaidFees || 0) <= 0);

    // PRINSIP WAJIB: Harta Peribadi dan Tabung Yayasan Keluarga ialah DUA ENTITI BERBEZA.
    // Cukai Pusaka & Wasiat HANYA dikenakan ke atas Harta Peribadi (getPersonalNetWorth) — TIDAK PERNAH termasuk familyTrust.
    const personalNet = (window.GameState && GameState.getPersonalNetWorth)
      ? GameState.getPersonalNetWorth(s)
      : Math.round(s.money || 0);
    const assetSum = window.AssetsEngine ? AssetsEngine.getAssetCashflowSummary(s) : { totalAssetValue: 0, totalDebt: 0 };
    const personalLoans = (window.LoansEngine && LoansEngine.getTotalDebt) ? LoansEngine.getTotalDebt(s) : 0;
    const retainedDebt = Array.isArray(s.retainedAssetLoans)
      ? s.retainedAssetLoans.reduce((acc, l) => acc + Math.max(0, Math.round((l && l.balance) || 0)), 0)
      : 0;
    const totalDebt = Math.round(assetSum.totalDebt || 0) + personalLoans + retainedDebt + (s.money < 0 ? Math.abs(Math.round(s.money)) : 0);
    const grossEstate = Math.max(0, personalNet + totalDebt);
    const netBeforeTax = Math.max(0, personalNet);

    const netUsd = Utils.localToUsd ? Utils.localToUsd(netBeforeTax, countryId) : netBeforeTax;
    const taxRate = this.getCountryEstateTaxRate(countryId, netUsd);
    const estateTax = Math.round(netBeforeTax * taxRate);
    const distributable = Math.max(0, netBeforeTax - estateTax);

    const spouse = s.married && s.partnerId
      ? (s.relationships || []).find(r => r.id === s.partnerId && r.alive)
      : null;
    const children = (s.relationships || []).filter(r => this._isChildRel(r) && r.alive && !r.disowned && r.role !== 'Anak (Dibuang)');
    const parents = (s.relationships || []).filter(r => this._isParentRel(r) && r.alive);

    const mode = (s.legal.wasiat && (s.legal.wasiat.willType || s.legal.wasiat.mode)) || 'equal';
    const soleHeirId = (s.legal.wasiat && s.legal.wasiat.soleHeirId) || null;
    const shares = [];

    if (distributable > 0) {
      if (mode === 'single' && soleHeirId) {
        const eligiblePool = [...(spouse ? [spouse] : []), ...children];
        const soleHeir = eligiblePool.find(r => r && r.id === soleHeirId);
        if (soleHeir) {
          shares.push({
            id: soleHeir.id,
            isEntity: false,
            name: soleHeir.name,
            role: soleHeir.role || 'Pewaris Tunggal',
            fractionLabel: 'Pewaris Tunggal (Wasiat)',
            pct: 100,
            amount: distributable
          });
        }
      } else if (mode === 'charity') {
        shares.push({ id: 'charity', isEntity: true, name: 'Yayasan Kebajikan Awam', role: 'Derma Wasiat', fractionLabel: 'Wasiat Kebajikan', pct: 100, amount: distributable });
      } else if (mode === 'spouse_all' && spouse) {
        shares.push({ id: spouse.id, isEntity: false, name: spouse.name, role: spouse.role || 'Pasangan', fractionLabel: 'Wasiat Penuh Pasangan', pct: 100, amount: distributable });
      }

      if (shares.length === 0) {
        if (spouse && children.length > 0) {
          const spouseAmt = Math.round(distributable * 0.5);
          const childPool = distributable - spouseAmt;
          const perChild = Math.round(childPool / children.length);
          shares.push({ id: spouse.id, isEntity: false, name: spouse.name, role: spouse.role || 'Pasangan', fractionLabel: 'Bahagian Pasangan (1/2)', pct: 50, amount: spouseAmt });
          children.forEach(ch => {
            shares.push({
              id: ch.id,
              isEntity: false,
              name: ch.name,
              role: ch.isAdopted ? 'Anak Angkat' : (ch.role || 'Anak'),
              fractionLabel: `Bahagian Anak (1/${children.length * 2})`,
              pct: Math.round((50 / children.length) * 10) / 10,
              amount: perChild
            });
          });
        } else if (children.length > 0) {
          const perChild = Math.round(distributable / children.length);
          children.forEach(ch => {
            shares.push({
              id: ch.id,
              isEntity: false,
              name: ch.name,
              role: ch.isAdopted ? 'Anak Angkat' : (ch.role || 'Anak'),
              fractionLabel: `Bahagian Sama Rata (1/${children.length})`,
              pct: Math.round((100 / children.length) * 10) / 10,
              amount: perChild
            });
          });
        } else if (spouse) {
          shares.push({ id: spouse.id, isEntity: false, name: spouse.name, role: spouse.role || 'Pasangan', fractionLabel: 'Waris Tunggal Pasangan', pct: 100, amount: distributable });
        } else if (parents.length > 0) {
          const perParent = Math.round(distributable / parents.length);
          parents.forEach(par => {
            shares.push({
              id: par.id,
              isEntity: false,
              name: par.name,
              role: par.role || 'Ibu Bapa',
              fractionLabel: `Bahagian Ibu Bapa (1/${parents.length})`,
              pct: Math.round((100 / parents.length) * 10) / 10,
              amount: perParent
            });
          });
        } else {
          shares.push({ id: 'state', isEntity: true, name: 'Tabung Amanah Awam', role: 'Tiada Waris Kandung', fractionLabel: 'Pewaris Waris Jauh / Amanah', pct: 100, amount: distributable });
        }
      }
    }

    const heirlooms = ((s.assets && s.assets.collectibles) || []).filter(col => col && col.isHeirloom);
    const taxRatePct = Math.round(taxRate * 100);
    const systemName = 'Undang-Undang Sivil & Wasiat';

    return {
      countryId,
      countryName: c.name || countryId,
      systemName,
      systemLabel: systemName,
      trustActive,
      trustProtected,
      trustBalance,
      trustNetWorth,
      personalNetWorth: personalNet,
      grossEstate,
      totalDebt,
      totalDebts: totalDebt,
      netBeforeTax,
      netEstate: netBeforeTax,
      taxRatePct,
      estateTaxRate: taxRatePct,
      estateTax,
      estateTaxAmount: estateTax,
      distributable,
      distributableEstate: distributable,
      wasiatMode: mode,
      wasiatLabel: this.getWasiatSummary(s),
      heirlooms,
      shares,
      getHeirAmount(heirId) {
        const found = shares.find(sh => sh.id === heirId);
        return found ? found.amount : 0;
      }
    };
  }
};
