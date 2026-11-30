/* ==========================================================================
   WorldLife — Sistem Keselamatan Diri, Ancaman Dendam, Bodyguard,
   Seni Pertahankan Diri, Siasatan & Laporan Polis
   ========================================================================== */

window.SecurityThreats = {
  COMPLEXITY_CLUES: {
    low: 2,
    medium: 3,
    high: 4
  },

  COMPLEXITY_LABELS: {
    low: 'Rendah',
    medium: 'Sederhana',
    high: 'Tinggi'
  },

  STATUS_LABELS: {
    vague: 'Samar',
    suspicious: 'Mencurigakan',
    strong: 'Bukti Kukuh'
  },

  BODYGUARD_CONTRACTS: [
    { years: 5, annualFeeUsd: 16000, label: '5 Tahun' }
  ],

  SUBTLE_CLUES: [
    'Anda perasan barang peribadi di rumah kelihatan sedikit beralih daripada kedudukan asal.',
    'Panggilan misteri tanpa suara masuk ke telefon anda lewat malam sebelum terus terputus.',
    'Seseorang kelihatan memerhati pergerakan kereta anda dari seberang jalan.',
    'Mesej tanpa pengirim mengandungi sindiran tajam tentang masa lalu anda.',
    'Jiran memaklumkan ada individu tidak dikenali bertanyakan jadual keluar masuk rumah anda.',
    'Kunci pintu pagar kelihatan mempunyai kesan calar baharu yang mencurigakan.'
  ],

  ensureFields(s) {
    if (!s) return;
    if (!Array.isArray(s.threats)) s.threats = [];
    if (!('bodyguard' in s)) s.bodyguard = null;
    if (typeof s.martialArtsLevel !== 'number' || Number.isNaN(s.martialArtsLevel)) s.martialArtsLevel = 0;
    s.martialArtsLevel = Utils.clamp(Math.floor(s.martialArtsLevel), 0, 5);
  },

  registerThreat(s, { targetId = null, targetName, relationType = 'Kenalan', motive = 'Dendam peribadi', complexity = 'medium' }) {
    if (!s || !targetName) return null;
    this.ensureFields(s);
    const exists = s.threats.some(t => t && !t.resolved && ((targetId && t.targetId === targetId) || t.targetName === targetName));
    if (exists) return null;
    const comp = ['low', 'medium', 'high'].includes(complexity) ? complexity : 'medium';
    const req = this.COMPLEXITY_CLUES[comp];
    const threat = {
      id: `thr_${Date.now()}_${Utils.randInt(10, 99)}`,
      targetId,
      targetName: String(targetName),
      relationType: String(relationType),
      motive: String(motive),
      complexity: comp,
      cluesFound: 0,
      cluesRequired: req,
      status: 'vague',
      cluesLog: [],
      resolved: false
    };
    s.threats.push(threat);
    return threat;
  },

  disownChild(s, childId) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    const child = (s.relationships || []).find(r => r && r.id === childId && r.alive !== false);
    if (!child) return { ok: false, msg: 'Profil anak tidak ditemui.' };
    if (child.disowned) return { ok: false, msg: `${child.name} sudah pun dibuang daripada senarai keluarga.` };

    if (!child.originalRole && child.role && child.role !== 'Anak (Dibuang)') {
      child.originalRole = child.role;
    }
    child.disowned = true;
    child.disownedAtAge = s.age;
    child.closeness = 0;
    child.trust = 0;
    child.role = 'Anak (Dibuang)';

    this.registerThreat(s, {
      targetId: child.id,
      targetName: child.name,
      relationType: 'Bekas Anak',
      motive: 'Dendam selepas dibuang keluarga dan digugurkan hak warisan',
      complexity: 'high'
    });

    GameState.adjustStats({ happiness: -10 });
    if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 12, karma: -10 });
    GameState.addJournalEntry(
      `🚪 Anda membuang ${child.name} daripada keluarga dan menggugurkan semua hak warisannya. Hubungan kekeluargaan kini terputus secara rasmi.`,
      'warning'
    );
    if (window.WorldLifeAI && WorldLifeAI.generateFamilyLetterAsync) {
      WorldLifeAI.generateFamilyLetterAsync(s, 'disown_child', child, {});
    }
    GameState.save();
    return { ok: true, msg: `${child.name} telah dibuang daripada keluarga dan hilang hak warisan.` };
  },

  reconcileDisownedChild(s, relId) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.', message: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    const rel = (s.relationships || []).find(r => r && r.id === relId && r.alive !== false);
    if (!rel) return { ok: false, msg: 'Profil anak tidak ditemui.', message: 'Profil anak tidak ditemui.' };
    if (!rel.disowned && rel.role !== 'Anak (Dibuang)') {
      const m = `${rel.name} sudah berada dalam senarai keluarga anda.`;
      return { ok: false, msg: m, message: m };
    }
    if ((rel.age || 0) > 30) {
      const m = 'Tempoh untuk mengambil semula anak ini telah berakhir kerana umurnya melebihi 30 tahun.';
      return { ok: false, msg: m, message: m };
    }
    if (rel.lastReconcileAttemptAge === s.age) {
      const m = 'Anda sudah cuba memujuk anak ini tahun ini. Beri masa dan cuba lagi tahun hadapan.';
      return { ok: false, msg: m, message: m };
    }

    rel.lastReconcileAttemptAge = s.age;
    const yearsApart = typeof rel.disownedAtAge === 'number' ? Math.max(0, s.age - rel.disownedAtAge) : 1;
    const baseChance = 0.40 + Math.min(0.15, yearsApart * 0.03) + (((rel.closeness || 0) + (rel.trust || 0)) / 1000);
    const acceptChance = Utils.clamp(baseChance, 0.20, 0.70);

    if (Utils.chance(acceptChance)) {
      rel.disowned = false;
      rel.role = rel.originalRole || (rel.isAdopted ? 'Anak Angkat' : (rel.gender === 'F' ? 'Anak Perempuan' : 'Anak Lelaki'));
      rel.closeness = Math.max(rel.closeness || 0, Utils.randInt(35, 45));
      rel.trust = Math.max(rel.trust || 0, Utils.randInt(35, 45));

      if (Array.isArray(s.threats)) {
        s.threats.forEach(t => {
          if (t && t.status === 'active' && t.targetId === rel.id) {
            t.status = 'resolved';
            t.resolvedReason = 'Berdamai semula dengan keluarga';
          }
        });
      }

      GameState.adjustStats({ happiness: 8 });
      if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: -6, karma: 5 });
      GameState.addJournalEntry(
        `🤝 ${rel.name} akhirnya sudi menerima pelawaan anda untuk kembali ke pangkuan keluarga. Hubungan kalian mula dipulihkan secara perlahan.`,
        'milestone'
      );
      if (window.WorldLifeAI && WorldLifeAI.generateFamilyLetterAsync) {
        WorldLifeAI.generateFamilyLetterAsync(s, 'reconcile_child', rel, { accepted: true });
      }
      GameState.save();
      const m = `${rel.name} akhirnya sudi menerima pelawaan anda untuk kembali ke pangkuan keluarga!`;
      return { ok: true, accepted: true, msg: m, message: m };
    }

    GameState.adjustStats({ happiness: -4 });
    if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 6 });
    GameState.addJournalEntry(
      `💔 ${rel.name} menolak pelawaan anda. Luka lama masih mendalam dan dia enggan kembali buat masa ini.`,
      'warning'
    );
    if (window.WorldLifeAI && WorldLifeAI.generateFamilyLetterAsync) {
      WorldLifeAI.generateFamilyLetterAsync(s, 'reconcile_child', rel, { accepted: false });
    }
    GameState.save();
    const m = `${rel.name} menolak pelawaan anda. Luka lama masih mendalam dan dia enggan kembali buat masa ini.`;
    return { ok: true, accepted: false, msg: m, message: m };
  },

  hireBodyguard(s, years = 3) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak tersedia semasa dalam tahanan.' };
    const plan = this.BODYGUARD_CONTRACTS[0]; // Dikunci 5 tahun sahaja
    const firstYearFee = Utils.usdToLocal(plan.annualFeeUsd, s.countryId || 'MY');
    if ((s.money || 0) < firstYearFee) {
      return { ok: false, msg: `Baki tidak mencukupi — yuran tahun pertama pengawal peribadi ialah ${Utils.formatMoney(firstYearFee, s.countryId)}.` };
    }
    s.money -= firstYearFee;
    if (window.GameState && GameState.recordCashFlow) GameState.recordCashFlow(s, { type: 'out', category: 'Yuran/Perkhidmatan', label: 'Yuran Pengawal Peribadi (Kontrak 5 Thn)', amount: firstYearFee });
    s.bodyguard = {
      active: true,
      yearsLeft: plan.years,
      contractYears: plan.years,
      annualFeeUsd: plan.annualFeeUsd,
      autoRenew: false
    };
    s.bodyguardReminder = null;
    GameState.addJournalEntry(
      `🛡️ Anda melantik Pengawal Peribadi (Kontrak ${plan.years} tahun, yuran ${Utils.formatMoney(firstYearFee, s.countryId)}/thn — pembaharuan manual apabila tamat).`,
      'milestone'
    );
    GameState.save();
    return { ok: true, msg: `Pengawal Peribadi dilantik untuk kontrak ${plan.years} tahun!` };
  },

  toggleBodyguardAutoRenew(s) {
    if (!s || !s.bodyguard || !s.bodyguard.active) return { ok: false, msg: 'Tiada kontrak pengawal peribadi aktif.' };
    s.bodyguard.autoRenew = !s.bodyguard.autoRenew;
    GameState.save();
    return { ok: true, msg: s.bodyguard.autoRenew ? 'Auto-perbaharui Pengawal Peribadi diaktifkan.' : 'Auto-perbaharui Pengawal Peribadi dimatikan.' };
  },

  trainMartialArts(s) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Tidak tersedia semasa dalam tahanan.' };
    if (s.martialArtsLevel >= 5) return { ok: false, msg: 'Anda sudah mencapai tahap tertinggi Seni Pertahankan Diri (Tahap 5).' };
    if (s.martialArtsLastTrainedAge === s.age) {
      return { ok: false, msg: 'Anda sudah menjalani latihan seni pertahankan diri tahun ini. Cuba lagi tahun hadapan.' };
    }
    const fee = Utils.usdToLocal(600 + (s.martialArtsLevel * 350), s.countryId || 'MY');
    if ((s.money || 0) < fee) {
      return { ok: false, msg: `Baki tidak mencukupi — yuran latihan ialah ${Utils.formatMoney(fee, s.countryId)}.` };
    }
    s.money -= fee;
    if (window.GameState && GameState.recordCashFlow) GameState.recordCashFlow(s, { type: 'out', category: 'Yuran/Perkhidmatan', label: 'Latihan Seni Pertahankan Diri', amount: fee });
    s.martialArtsLevel += 1;
    s.martialArtsLastTrainedAge = s.age;
    GameState.adjustStats({ health: 4, happiness: 2 });
    GameState.addJournalEntry(`🥋 Anda menjalani latihan Seni Pertahankan Diri (kini Tahap ${s.martialArtsLevel}/5) dengan yuran ${Utils.formatMoney(fee, s.countryId)}.`);
    GameState.save();
    return { ok: true, msg: `Latihan selesai! Seni Pertahankan Diri kini Tahap ${s.martialArtsLevel}/5.` };
  },

  acceptLegacyCase(s, threatId) {
    if (!s || !Array.isArray(s.threats)) return { ok: false, msg: 'Fail kes tidak ditemui.' };
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Fail kes tidak ditemui.' };
    thr.optInStatus = 'active';
    GameState.addJournalEntry('📁 Anda membuka semula Fail Kes Legasi untuk siasatan lanjut.');
    GameState.save();
    return { ok: true, msg: 'Fail Kes Legasi diaktifkan untuk siasatan.' };
  },

  archiveLegacyCase(s, threatId) {
    if (!s || !Array.isArray(s.threats)) return { ok: false, msg: 'Fail kes tidak ditemui.' };
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Fail kes tidak ditemui.' };
    thr.resolved = true;
    thr.optInStatus = 'archived';
    GameState.addJournalEntry('🗄️ Anda menutup dan mengarkibkan Fail Kes Legasi dengan tenang tanpa sebarang penalti.');
    GameState.save();
    return { ok: true, msg: 'Fail Kes Legasi telah ditutup dan diarkibkan.' };
  },

  MAX_INVESTIGATIONS_PER_THREAT: 10,

  AI_WORKER_URL: (window.AINarrator && window.AINarrator.ENDPOINT)
    ? window.AINarrator.ENDPOINT
    : 'https://worldlife-ai.asraf-saharudin97.workers.dev/',

  buildDeductiveClueData(s, threat) {
    const suspects = this.ensureCaseSuspects(s, threat);
    const rels = (s && Array.isArray(s.relationships)) ? s.relationships : [];
    const culpritRel = rels.find(r => r && r.id === threat.targetId) || null;
    const culpritName = String((culpritRel && culpritRel.name) || threat.targetName || 'Individu Misteri');
    const genderText = (culpritRel && culpritRel.gender === 'F') ? 'wanita' : 'lelaki';
    const nextStep = (threat.cluesFound || 0) + 1;
    const req = Math.max(1, Number(threat.cluesRequired) || 3);

    let stage = 'Samar';
    if (nextStep >= req || nextStep >= this.MAX_INVESTIGATIONS_PER_THREAT) {
      stage = 'Bukti Kukuh';
    } else if (nextStep >= Math.ceil(req / 2)) {
      stage = 'Mencurigakan';
    }

    if (stage === 'Samar') {
      const factSummary = `Dalang mempunyai akses dalaman rumah (ahli keluarga, bukan orang luar) dan berjantina ${genderText}.`;
      const fallbackText = `Kesan masuk tanpa paksaan menunjukkan dalang mengenali selok-belok rumah anda (orang dalam keluarga), dan saksi mengesahkan susuk tubuhnya adalah seorang ${genderText}.`;
      return { stage, factSummary, fallbackText, culpritName };
    }

    if (stage === 'Mencurigakan') {
      const motiveRaw = String(threat.motive || '').toLowerCase();
      const motiveHint = motiveRaw.includes('wasiat')
        ? 'pertikaian wasiat pewaris tunggal'
        : (motiveRaw.includes('dibuang') ? 'dendam lama akibat dibuang daripada keluarga' : 'dendam peribadi yang mendalam');
      const existingLog = Array.isArray(threat.cluesLog) ? threat.cluesLog.join(' ') : '';
      const decoys = suspects.filter(x => x && !x.isCulprit && !x.cleared);
      const alibiSuspect = decoys.find(d => !existingLog.includes(d.name)) || decoys[0] || null;
      const alibiFact = alibiSuspect
        ? ` Alibi kukuh menyingkirkan ${alibiSuspect.name} (${alibiSuspect.roleLabel}) daripada senarai suspek.`
        : '';
      const alibiText = alibiSuspect
        ? ` Selain itu, semakan alibi kukuh mengesahkan ${alibiSuspect.name} tidak terlibat dalam insiden ini.`
        : '';
      const factSummary = `Motif utama berkait rapat dengan ${motiveHint}.${alibiFact}`;
      const fallbackText = `Jejak komunikasi dan latar belakang kes mengaitkan motif dengan ${motiveHint}.${alibiText}`;
      return { stage, factSummary, fallbackText, culpritName };
    }

    const rawAge = Number(culpritRel && culpritRel.age) || 25;
    const minAge = Math.max(15, rawAge - 3);
    const maxAge = rawAge + 3;
    const ageRange = `${minAge} hingga ${maxAge} tahun`;
    const initial = culpritName.trim().charAt(0).toUpperCase() || 'A';
    const factSummary = `Dalang berusia dalam lingkungan ${ageRange} dan pangkal namanya bermula dengan huruf "${initial}". Jangan sebut nama penuh.`;
    const fallbackText = `Profil forensik dan rekod panggilan mengecilkan sasaran kepada individu berusia sekitar ${ageRange} dengan pangkal nama huruf "${initial}".`;
    return { stage, factSummary, fallbackText, culpritName };
  },

  investigateThreat(s, threatId) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Siasatan disekat semasa dalam tahanan.' };
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Kes ancaman tidak ditemui.' };
    if (thr.lastInvestigatedAge === s.age || s.investigatedThreatThisYear || s.lastInvestigatedYear === s.year) {
      return { ok: false, msg: 'Siasatan bagi kes ini sudah dijalankan tahun ini. Sambung semula tahun hadapan.' };
    }
    const maxInv = this.MAX_INVESTIGATIONS_PER_THREAT;
    thr.maxInvestigations = maxInv;
    thr.investigationCount = Math.max(0, Math.min(maxInv, Number(thr.investigationCount ?? thr.cluesFound ?? 0) || 0));
    thr.cluesRequired = Math.max(1, Math.min(maxInv, Number(thr.cluesRequired) || maxInv));
    if (thr.status === 'strong') return { ok: false, msg: 'Kes ini sudah mencapai tahap Bukti Kukuh — anda boleh terus membuat Laporan Polis.' };
    if (thr.investigationCount >= maxInv) {
      thr.status = 'strong';
      GameState.save();
      return { ok: false, msg: 'Had maksimum 10 kali siasatan telah dicapai — bukti sudah mencukupi untuk Laporan Polis.' };
    }

    const fee = Utils.usdToLocal(1800, s.countryId || 'MY');
    if ((s.money || 0) < fee) {
      return { ok: false, msg: `Baki tidak mencukupi — kos siasatan persendirian ialah ${Utils.formatMoney(fee, s.countryId)}.` };
    }
    const clueData = this.buildDeductiveClueData(s, thr);
    s.money -= fee;
    if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -fee, 'Yuran Siasatan Persendirian', 'guaman');
    thr.lastInvestigatedAge = s.age;
    s.investigatedThreatThisYear = true;
    s.lastInvestigatedYear = s.year;
    thr.investigationCount = Math.min(maxInv, thr.investigationCount + 1);
    thr.cluesFound = Math.min(maxInv, (thr.cluesFound || 0) + 1);
    const clueText = clueData.fallbackText;
    if (!Array.isArray(thr.cluesLog)) thr.cluesLog = [];
    thr.cluesLog.push(`Tahun ${s.year}: ${clueText}`);

    if (thr.investigationCount >= maxInv || thr.cluesFound >= thr.cluesRequired) {
      thr.status = 'strong';
    } else if (thr.cluesFound >= Math.ceil(thr.cluesRequired / 2)) {
      thr.status = 'suspicious';
    } else {
      thr.status = 'vague';
    }

    const finalNote = thr.status === 'strong'
      ? ' Bukti kukuh telah dikumpulkan. Anda kini boleh meneliti semua petunjuk dan menuduh suspek kepada pihak polis.'
      : '';
    GameState.addJournalEntry(`🔎 Siasatan kes ancaman (${thr.investigationCount}/${maxInv} • ${this.STATUS_LABELS[thr.status]}): ${clueText}${finalNote}`);
    GameState.save();
    return { ok: true, status: thr.status, clue: clueText, msg: `Siasatan ${thr.investigationCount}/${maxInv} selesai! Status bukti: ${this.STATUS_LABELS[thr.status]}.${finalNote}` };
  },

  async investigateThreatAsync(s, threatId) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    if (s.prison && s.prison.inPrison) return { ok: false, msg: 'Siasatan disekat semasa dalam tahanan.' };
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Kes ancaman tidak ditemui.' };
    if (thr.lastInvestigatedAge === s.age || s.investigatedThreatThisYear || s.lastInvestigatedYear === s.year) {
      return { ok: false, msg: 'Siasatan bagi kes ini sudah dijalankan tahun ini. Sambung semula tahun hadapan.' };
    }
    const maxInv = this.MAX_INVESTIGATIONS_PER_THREAT;
    thr.maxInvestigations = maxInv;
    thr.investigationCount = Math.max(0, Math.min(maxInv, Number(thr.investigationCount ?? thr.cluesFound ?? 0) || 0));
    thr.cluesRequired = Math.max(1, Math.min(maxInv, Number(thr.cluesRequired) || maxInv));
    if (thr.status === 'strong') return { ok: false, msg: 'Kes ini sudah mencapai tahap Bukti Kukuh — anda boleh terus membuat Laporan Polis.' };
    if (thr.investigationCount >= maxInv) {
      thr.status = 'strong';
      GameState.save();
      return { ok: false, msg: 'Had maksimum 10 kali siasatan telah dicapai — bukti sudah mencukupi untuk Laporan Polis.' };
    }

    const fee = Utils.usdToLocal(1800, s.countryId || 'MY');
    if ((s.money || 0) < fee) {
      return { ok: false, msg: `Baki tidak mencukupi — kos siasatan persendirian ialah ${Utils.formatMoney(fee, s.countryId)}.` };
    }

    const clueData = this.buildDeductiveClueData(s, thr);
    if (!Array.isArray(thr.cluesLog)) thr.cluesLog = [];
    s.money -= fee;
    if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -fee, 'Yuran Siasatan Persendirian', 'guaman');
    thr.lastInvestigatedAge = s.age;
    s.investigatedThreatThisYear = true;
    s.lastInvestigatedYear = s.year;
    thr.investigationCount = Math.min(maxInv, thr.investigationCount + 1);
    thr.cluesFound = Math.min(maxInv, (thr.cluesFound || 0) + 1);

    let clueText = clueData.fallbackText;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(this.AI_WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'investigation_clue',
          stage: clueData.stage,
          factSummary: clueData.factSummary,
          culpritName: clueData.culpritName,
          avoidClues: thr.cluesLog,
          nonce: Date.now()
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (res && res.ok) {
        const data = await res.json();
        const candidate = data && typeof data.clue === 'string' ? data.clue.trim() : '';
        const leaksName = candidate && clueData.culpritName
          && candidate.toLowerCase().includes(clueData.culpritName.toLowerCase());
        const isDuplicate = candidate && thr.cluesLog.some(c => c.includes(candidate));
        if (candidate && !leaksName && !isDuplicate) {
          clueText = candidate;
        }
      }
    } catch (_) {
      // Fallback senyap ke clueData.fallbackText jika luar talian atau timeout
    }

    thr.cluesLog.push(`Tahun ${s.year}: ${clueText}`);

    if (thr.investigationCount >= maxInv || thr.cluesFound >= thr.cluesRequired) {
      thr.status = 'strong';
    } else if (thr.cluesFound >= Math.ceil(thr.cluesRequired / 2)) {
      thr.status = 'suspicious';
    } else {
      thr.status = 'vague';
    }

    const finalNote = thr.status === 'strong'
      ? ' Bukti kukuh telah dikumpulkan. Anda kini boleh meneliti semua petunjuk dan menuduh suspek kepada pihak polis.'
      : '';
    GameState.addJournalEntry(`🔎 Siasatan kes ancaman (${thr.investigationCount}/${maxInv} • ${this.STATUS_LABELS[thr.status]}): ${clueText}${finalNote}`);
    GameState.save();
    return { ok: true, status: thr.status, clue: clueText, msg: `Siasatan ${thr.investigationCount}/${maxInv} selesai! Status bukti: ${this.STATUS_LABELS[thr.status]}.${finalNote}` };
  },

  reportThreatToPolice(s, threatId, chosenSuspectName) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Kes ancaman tidak ditemui.' };
    if (thr.status !== 'strong') {
      return { ok: false, msg: 'Bukti belum mencukupi untuk tangkapan polis. Sila teruskan siasatan sehingga mencapai status Bukti Kukuh.' };
    }
    if (chosenSuspectName === thr.targetName) {
      thr.resolved = true;
      GameState.adjustStats({ happiness: 8 });
      if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: -10 });
      GameState.addJournalEntry(
        `🚓 LAPORAN POLIS BERJAYA: Berdasarkan bukti kukuh, polis menahan ${thr.targetName} (${thr.relationType}) atas cubaan ancaman terhadap anda. Ancaman kini tamat!`,
        'milestone'
      );
      GameState.save();
      return { ok: true, arrested: true, msg: `Tangkapan berjaya! ${thr.targetName} telah ditahan polis dan ancaman kini tamat.` };
    }
    GameState.addJournalEntry(
      `⚠️ Laporan polis terhadap ${chosenSuspectName} gagal menemui kaitan. Dalang sebenar kini lebih berwaspada dan ancaman masih aktif!`,
      'warning'
    );
    GameState.save();
    return { ok: false, arrested: false, msg: `Tangkapan gagal — ${chosenSuspectName} bukan dalang sebenar. Ancaman masih aktif!` };
  },

  ensureCaseSuspects(s, threat) {
    if (!threat) return [];
    if (Array.isArray(threat.suspects) && threat.suspects.length >= 3) return threat.suspects;
    const rawRole = String(threat.relationType || 'Ahli Keluarga');
    const neutralCulpritRole = /bekas anak|dibuang/i.test(rawRole) ? 'Ahli Keluarga' : (/anak/i.test(rawRole) ? 'Anak' : rawRole);
    const list = [{
      id: `susp_c_${threat.id}`,
      name: threat.targetName || 'Individu Misteri',
      roleLabel: neutralCulpritRole,
      relId: threat.targetId || null,
      isCulprit: true,
      cleared: false
    }];
    const usedNames = new Set([list[0].name]);
    const rels = (s && Array.isArray(s.relationships))
      ? s.relationships.filter(r => r && r.alive !== false && r.id !== threat.targetId && !usedNames.has(r.name))
      : [];
    const prioritizedRels = rels.slice().sort((a, b) => {
      const aChild = /anak/i.test(a.role || '') ? 0 : 1;
      const bChild = /anak/i.test(b.role || '') ? 0 : 1;
      return aChild - bChild;
    });
    prioritizedRels.slice(0, 2).forEach((r, idx) => {
      usedNames.add(r.name);
      const safeRole = /dibuang/i.test(r.role || '') ? 'Ahli Keluarga' : (/anak/i.test(r.role || '') ? 'Anak' : (r.role || 'Ahli Keluarga'));
      list.push({
        id: `susp_r_${idx}_${r.id}`,
        name: r.name,
        roleLabel: safeRole,
        relId: r.id,
        isCulprit: false,
        cleared: false
      });
    });
    const npcDecoys = [
      { name: 'Hafiz Rahman', roleLabel: 'Rakan Niaga Lama' },
      { name: 'Daniel Lim', roleLabel: 'Bekas Pengurus Aset' },
      { name: 'Farah Nabila', roleLabel: 'Orang Dalam Pejabat' }
    ];
    for (let i = 0; i < npcDecoys.length && list.length < 4; i++) {
      if (usedNames.has(npcDecoys[i].name)) continue;
      usedNames.add(npcDecoys[i].name);
      list.push({
        id: `susp_npc_${i}_${threat.id}`,
        name: npcDecoys[i].name,
        roleLabel: npcDecoys[i].roleLabel,
        relId: null,
        isCulprit: false,
        cleared: false
      });
    }
    // Kocok susunan supaya dalang sebenar tidak sentiasa di tempat pertama
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    threat.suspects = list;
    return threat.suspects;
  },

  accuseSuspect(s, threatId, suspectId) {
    if (!s) return { ok: false, msg: 'Keadaan watak tidak sah.' };
    this.ensureFields(s);
    const thr = s.threats.find(t => t && t.id === threatId && !t.resolved);
    if (!thr) return { ok: false, msg: 'Kes ancaman tidak ditemui.' };
    if (thr.status !== 'strong') {
      return { ok: false, msg: 'Bukti belum mencukupi untuk tangkapan polis. Sila teruskan siasatan sehingga mencapai status Bukti Kukuh.' };
    }
    if (thr.lastAccusationAge === s.age) {
      return { ok: false, msg: 'Pihak polis menangguhkan laporan baharu buat sementara waktu akibat kesilapan sebelum ini. Cuba lagi tahun hadapan.' };
    }
    const suspects = this.ensureCaseSuspects(s, thr);
    const suspect = suspects.find(x => x && x.id === suspectId);
    if (!suspect) return { ok: false, msg: 'Suspek pilihan tidak sah.' };
    if (suspect.cleared) return { ok: false, msg: `${suspect.name} telah pun dibebaskan daripada siasatan.` };

    // Cabang A: Tangkap Betul — serah terus kepada logik Lapor Polis sedia ada
    if (suspect.isCulprit) {
      return this.reportThreatToPolice(s, threatId, suspect.name);
    }

    // Cabang B: Salah Tangkap
    suspect.cleared = true;
    thr.lastAccusationAge = s.age;
    thr.wrongAccusations = (thr.wrongAccusations || 0) + 1;

    const minFine = Utils.usdToLocal(1200, s.countryId || 'MY');
    const maxFine = Utils.usdToLocal(25000, s.countryId || 'MY');
    const fine = Math.max(minFine, Math.min(maxFine, Math.round(Math.max(0, s.money || 0) * 0.08)));
    if (fine > 0) {
      s.money = Math.round((s.money || 0) - fine);
      if (window.GameState && GameState.logCashFlow) {
        GameState.logCashFlow(s, -fine, 'Denda Laporan Palsu & Saman Fitnah', 'guaman');
      }
    }

    let relHitNote = '';
    if (suspect.relId && Array.isArray(s.relationships)) {
      const rel = s.relationships.find(r => r && r.id === suspect.relId && r.alive !== false);
      if (rel) {
        const hit = Utils.randInt(35, 45);
        rel.closeness = Utils.clamp((rel.closeness ?? 50) - hit, 0, 100);
        rel.trust = Utils.clamp((rel.trust ?? 50) - hit, 0, 100);
        relHitNote = ` Hubungan anda dengan ${rel.name} rosak teruk akibat tuduhan palsu!`;
      }
    }

    if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 15 });
    if (window.Dynasty && Dynasty.adjustReputation) Dynasty.adjustReputation(-6);

    const fineStr = Utils.formatMoney(fine, s.countryId);
    GameState.addJournalEntry(
      `⚖️⚠️ SALAH TANGKAP: Tuduhan terhadap ${suspect.name} tidak berasas! Anda dikenakan denda & saman fitnah ${fineStr}.${relHitNote} Dalang sebenar masih bebas dan kini lebih berbahaya!`,
      'warning'
    );
    GameState.save();
    return {
      ok: false,
      arrested: false,
      wrongAccusation: true,
      fine,
      msg: `Salah tangkap! ${suspect.name} bukan dalang sebenar (denda & saman fitnah ${fineStr}).${relHitNote} Dalang sebenar masih bebas!`
    };
  },

  tickYearlySecurity(s) {
    if (!s || !s.alive) return null;
    this.ensureFields(s);
    s.investigatedThreatThisYear = false;

    // 1. Yuran & Peringatan Tamat Tempoh Kontrak Pengawal Peribadi (tiada auto-renew)
    if (s.bodyguard && s.bodyguard.active) {
      s.bodyguard.autoRenew = false;
      s.bodyguard.yearsLeft = (s.bodyguard.yearsLeft || 1) - 1;
      const annualFee = Utils.usdToLocal(s.bodyguard.annualFeeUsd || 18000, s.countryId || 'MY');
      if (s.bodyguard.yearsLeft > 0) {
        if ((s.money || 0) >= annualFee) {
          s.money -= annualFee;
          if (window.GameState && GameState.logCashFlow) GameState.logCashFlow(s, -annualFee, 'Yuran Tahunan Pengawal Peribadi', 'gaya_hidup');
          if (s.bodyguard.yearsLeft === 1) {
            s.bodyguardReminder = 'expiring';
            GameState.addJournalEntry('🛡️⏳ Peringatan: Kontrak Pengawal Peribadi anda berbaki 1 tahun sahaja lagi. Sila bersedia untuk memperbaharui secara manual.', 'warning');
          } else {
            s.bodyguardReminder = null;
          }
        } else {
          s.bodyguard = null;
          s.bodyguardReminder = 'expired';
          GameState.addJournalEntry('🛡️⚠️ Kontrak Pengawal Peribadi ditamatkan awal kerana baki tunai tidak mencukupi untuk yuran tahunan.', 'warning');
        }
      } else {
        s.bodyguard = null;
        s.bodyguardReminder = 'expired';
        GameState.addJournalEntry('🛡️🚨 Kontrak Pengawal Peribadi anda telah tamat tempoh! Sila perbaharui secara manual di menu Keselamatan & Ancaman.', 'warning');
      }
    }

    // 2. Petunjuk halus & risiko serangan bagi ancaman aktif (had umur keselamatan kanak-kanak)
    if (s.prison && s.prison.inPrison) return null;
    if ((s.age || 0) < 12) return null;
    const activeThreats = s.threats.filter(t => t && !t.resolved);
    if (activeThreats.length === 0) return null;

    const thr = Utils.pick(activeThreats);
    const caseNum = activeThreats.indexOf(thr) + 1;
    if (Utils.chance(0.45)) {
      const clue = Utils.pick(this.SUBTLE_CLUES);
      GameState.addJournalEntry(`👁️ Firasat tidak sedap hati (Kes #${caseNum}): ${clue}`, 'warning');
    }

    // Serangan fizikal / cubaan bunuh dendam HANYA dibenarkan untuk umur 18 tahun ke atas
    if ((s.age || 0) < 18) return null;
    if (!Utils.chance(0.18)) return null;

    const hasBodyguard = Boolean(s.bodyguard && s.bodyguard.active);
    const maLvl = s.martialArtsLevel || 0;

    if (hasBodyguard && Utils.chance(0.82)) {
      GameState.addJournalEntry('🛡️ SERANGAN DIPATAHKAN! Pengawal Peribadi anda berjaya memintas penyerang misteri sebelum sempat mencederakan anda!', 'milestone');
      return null;
    }

    // Seni pertahankan diri: membantu mengelak/kurangkan kecederaan, impak lebih rendah daripada bodyguard
    const evadeChance = Math.min(0.40, maLvl * 0.08);
    if (maLvl > 0 && Utils.chance(evadeChance)) {
      GameState.adjustStats({ health: -5 });
      GameState.addJournalEntry('🥋 Anda diserang hendap secara mengejut! Latihan Seni Pertahankan Diri membantu anda menepis serangan utama dengan kecederaan ringan sahaja.', 'warning');
      return null;
    }

    const dmg = hasBodyguard ? Utils.randInt(8, 16) : Math.max(12, Utils.randInt(22, 38) - (maLvl * 3));
    GameState.adjustStats({ health: -dmg, happiness: -12 });
    if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: 18 });
    GameState.addJournalEntry(
      `🚨 ANDA DISERANG! Penyerang tidak dikenali mencederakan anda secara mengejut. Segera siasat ancaman dan buat laporan polis!`,
      'warning'
    );
    return null;
  }
};
