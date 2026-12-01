/* ==========================================================================
   WorldLife — Modul Modal Keselamatan, Ancaman, Hospital, Imigresen & Gelaran
   ========================================================================== */

Object.assign(window.Modals, {
  showSecurityThreatsModal(onBack = null) {
    const s = GameState.current;
    if (!s || !window.SecurityThreats) return;
    SecurityThreats.ensureFields(s);
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const bg = s.bodyguard;
    const maLvl = s.martialArtsLevel || 0;
    const maFee = Utils.usdToLocal(600 + (maLvl * 350), s.countryId || 'MY');
    const allThreats = (s.threats || []).filter(x => x && !x.resolved);
    const legacyPending = allThreats.filter(x => x.isLegacyCase && x.optInStatus === 'pending');
    const activeThreats = allThreats.filter(x => !x.isLegacyCase || x.optInStatus !== 'pending');

    const suspectPool = [...new Set([
      ...activeThreats.map(x => x.targetName),
      ...(s.relationships || []).filter(r => r && r.name).slice(0, 6).map(r => r.name),
      'Bekas Kenalan Sindiket'
    ])];

    this.open({
      icon: '🛡️',
      title: 'Keselamatan Diri & Siasatan Ancaman',
      subtitle: 'Bodyguard, Seni Pertahankan Diri, Siasatan & Laporan Polis',
      bodyHtml: `
        <div class="section-heading">🛡️ Perlindungan Diri</div>
        <div class="migration-card" style="margin-bottom:10px;padding:10px;">
          ${(() => {
            const bgExpiring = Boolean((bg && bg.active && bg.yearsLeft === 1) || s.bodyguardReminder === 'expiring');
            const bgExpired = Boolean((!bg || !bg.active) && s.bodyguardReminder === 'expired');
            if (bgExpired) {
              return `<div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#991b1b;font-size:11.5px;margin-bottom:8px;">🚨 <strong>Peringatan:</strong> Kontrak Pengawal Peribadi anda telah tamat tempoh — sila perbaharui segera!</div>`;
            }
            if (bgExpiring) {
              return `<div class="info-banner" style="background:#fffbeb;border-color:#fde68a;color:#92400e;font-size:11.5px;margin-bottom:8px;">⏳ <strong>Peringatan:</strong> Kontrak Pengawal Peribadi anda hampir tamat (baki 1 tahun). Sila bersedia untuk memperbaharui secara manual.</div>`;
            }
            return '';
          })()}
          <div class="mig-head">
            <div class="mig-title">🕶️ Pengawal Peribadi (Bodyguard)</div>
            <span class="cat-badge" style="background:${bg && bg.active ? '#dcfce7' : '#f1f5f9'};color:${bg && bg.active ? '#166534' : '#475569'};">${bg && bg.active ? `Aktif (${bg.yearsLeft} Thn)` : 'Tiada'}</span>
          </div>
          ${bg && bg.active ? `
            <div style="font-size:11.5px;color:#475569;margin:6px 0;">
              Baki Kontrak: <strong>${bg.yearsLeft} tahun</strong> • Pembaharuan: <strong>Manual apabila tamat</strong>
            </div>
          ` : `
            <div style="font-size:11.5px;color:#475569;margin:6px 0;line-height:1.45;">Kontrak rasmi 5 tahun. Yuran ditolak setiap tahun dan anda perlu memperbaharui secara manual apabila tempoh tamat:</div>
            <button type="button" class="btn-sm primary btn-sec-hire-bg" data-years="5" style="width:100%;margin-bottom:6px;">
              🛡️ Kontrak 5 Tahun — ${fmt(Utils.usdToLocal(16000, s.countryId))}/thn
            </button>
          `}
          <div style="border-top:1px solid #e2e8f0;margin-top:8px;padding-top:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-size:12px;">🥋 <strong>Seni Pertahankan Diri:</strong> Tahap ${maLvl}/5</div>
            ${(() => {
              const maTrainedThisYear = s.martialArtsLastTrainedAge === s.age;
              const maDisabled = maLvl >= 5 || maTrainedThisYear;
              const maLabel = maLvl >= 5 ? '✓ Tahap Maksimum' : (maTrainedThisYear ? '✓ Sudah Berlatih Tahun Ini' : `🥋 Latih (${fmt(maFee)})`);
              return `<button type="button" class="btn-sm secondary" id="btn-sec-train-ma" ${maDisabled ? 'disabled' : ''}>${maLabel}</button>`;
            })()}
          </div>
        </div>

        ${legacyPending.length > 0 ? `
          <div class="section-heading">📁 Fail Kes Legasi (${legacyPending.length})</div>
          ${legacyPending.map((t, lIdx) => `
            <div class="migration-card" style="border-color:#f59e0b;margin-bottom:8px;padding:10px;">
              <div class="mig-head">
                <div class="mig-title">📁 Fail Kes Legasi #${lIdx + 1}</div>
                <span class="cat-badge" style="background:#fef3c7;color:#92400e;">Pilihan Pewaris</span>
              </div>
              <div style="font-size:11.5px;color:#475569;margin:6px 0;">Motif: ${Utils.escapeHtml(t.motive)}</div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn-sm primary btn-sec-leg-accept" data-tid="${t.id}" style="flex:1;">🔎 Teruskan Siasatan</button>
                <button type="button" class="btn-sm secondary btn-sec-leg-archive" data-tid="${t.id}" style="flex:1;">🗄️ Tutup / Arkibkan</button>
              </div>
            </div>
          `).join('')}
        ` : ''}

        <div class="section-heading">🚨 Ancaman Aktif &amp; Siasatan (${activeThreats.length})</div>
        ${activeThreats.length === 0 ? `
          <div class="info-banner" style="font-size:12px;">Tiada ancaman dendam aktif dikesan buat masa ini.</div>
        ` : activeThreats.map((t, idx) => {
          const compLabel = SecurityThreats.COMPLEXITY_LABELS[t.complexity] || 'Sederhana';
          const stLabel = SecurityThreats.STATUS_LABELS[t.status] || 'Samar';
          const isStrong = t.status === 'strong';
          const maxInv = SecurityThreats.MAX_INVESTIGATIONS_PER_THREAT || 10;
          const invCount = Math.max(0, Math.min(maxInv, Number(t.investigationCount ?? t.cluesFound ?? 0) || 0));
          const invDoneThisYear = Boolean(t.lastInvestigatedAge === s.age || s.investigatedThreatThisYear || s.lastInvestigatedYear === s.year);
          const invDisabled = isStrong || invDoneThisYear || invCount >= maxInv;
          const invBtnLabel = isStrong
            ? '✓ Bukti Kukuh'
            : (invDoneThisYear ? '✓ Sudah Disiasat Tahun Ini' : `🔍 Siasat (${fmt(Utils.usdToLocal(1800, s.countryId))})`);
          return `
            <div class="migration-card" style="border-color:${isStrong ? 'var(--green)' : '#f59e0b'};margin-bottom:8px;padding:10px;">
              <div class="mig-head">
                <div class="mig-title">👁️ Kes Ancaman #${idx + 1}</div>
                <span class="cat-badge" style="background:${isStrong ? 'var(--green-soft)' : '#fef3c7'};color:${isStrong ? '#166534' : '#92400e'};">${stLabel}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);margin:5px 0;">
                Kerumitan: <strong>${compLabel}</strong> • Siasatan: <strong>${invCount}/${maxInv}</strong> • Petunjuk: <strong>${t.cluesFound || 0}/${t.cluesRequired}</strong>
              </div>
              ${(t.cluesLog && t.cluesLog.length > 0) ? `
                <div style="font-size:11px;color:var(--text-main);background:var(--bg-muted);border-radius:6px;padding:6px 8px;margin-bottom:6px;line-height:1.45;">
                  ${t.cluesLog.slice(-3).map(c => `• ${Utils.escapeHtml(c)}`).join('<br/>')}
                </div>
              ` : ''}
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn-sm secondary btn-sec-investigate" data-tid="${t.id}" style="flex:1;" ${invDisabled ? 'disabled' : ''}>
                  ${invBtnLabel}
                </button>
                <button type="button" class="btn-sm ${isStrong ? 'primary' : 'secondary'} btn-sec-report" data-tid="${t.id}" style="flex:1;">
                  ${isStrong ? '🚔 Lapor Polis &amp; Tuduh Dalang' : '🚔 Lapor Polis'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
        <button type="button" class="secondary-btn" id="btn-sec-back" style="width:100%;margin-top:10px;">← Kembali ke Hubungan</button>
      `
    });

    const reopen = () => { App.renderAll(); this.showSecurityThreatsModal(onBack); };
    document.querySelectorAll('.btn-sec-hire-bg').forEach(b => b.addEventListener('click', () => {
      const r = SecurityThreats.hireBodyguard(s, 5);
      App.toast(r.msg, r.ok ? 'success' : 'error');
      reopen();
    }));
    const maBtn = document.getElementById('btn-sec-train-ma');
    if (maBtn) maBtn.addEventListener('click', () => {
      const r = SecurityThreats.trainMartialArts(s);
      App.toast(r.msg, r.ok ? 'success' : 'error');
      reopen();
    });
    document.querySelectorAll('.btn-sec-leg-accept').forEach(b => b.addEventListener('click', () => {
      const r = SecurityThreats.acceptLegacyCase(s, b.dataset.tid);
      App.toast(r.msg, r.ok ? 'success' : 'error');
      reopen();
    }));
    document.querySelectorAll('.btn-sec-leg-archive').forEach(b => b.addEventListener('click', () => {
      const r = SecurityThreats.archiveLegacyCase(s, b.dataset.tid);
      App.toast(r.msg, r.ok ? 'success' : 'error');
      reopen();
    }));
    document.querySelectorAll('.btn-sec-investigate').forEach(b => b.addEventListener('click', async () => {
      if (b.disabled) return;
      const origHtml = b.innerHTML;
      b.disabled = true;
      b.textContent = '⏳ Menganalisis Petunjuk...';
      try {
        const r = typeof SecurityThreats.investigateThreatAsync === 'function'
          ? await SecurityThreats.investigateThreatAsync(s, b.dataset.tid)
          : SecurityThreats.investigateThreat(s, b.dataset.tid);
        App.toast(r.msg, r.ok ? 'success' : 'error');
      } catch (_) {
        b.innerHTML = origHtml;
        App.toast('Siasatan gagal dijalankan buat sementara waktu.', 'error');
      } finally {
        reopen();
      }
    }));
    document.querySelectorAll('.btn-sec-report').forEach(b => b.addEventListener('click', () => {
      const thr = (s.threats || []).find(x => x && x.id === b.dataset.tid && !x.resolved);
      if (thr && thr.status === 'strong') {
        this.showSuspectAccusationModal(thr.id, onBack);
        return;
      }
      const r = SecurityThreats.reportThreatToPolice(s, b.dataset.tid, '');
      App.toast(r.msg, r.ok ? 'success' : 'error');
      reopen();
    }));
    const backBtn = document.getElementById('btn-sec-back');
    if (backBtn) backBtn.addEventListener('click', () => { if (typeof onBack === 'function') onBack(); else this.showRelationships(); });
  },

  showSuspectAccusationModal(threatId, onBack = null) {
    const s = GameState.current;
    if (!s || !window.SecurityThreats) return;
    SecurityThreats.ensureFields(s);
    const thr = (s.threats || []).find(t => t && t.id === threatId && !t.resolved);
    if (!thr) {
      this.showSecurityThreatsModal(onBack);
      return;
    }
    const suspects = SecurityThreats.ensureCaseSuspects(s, thr);
    const deferredThisYear = thr.lastAccusationAge === s.age;
    const clues = Array.isArray(thr.cluesLog) ? thr.cluesLog : [];

    this.open({
      icon: '🚔',
      title: 'Lapor Polis & Tuduh Dalang',
      subtitle: 'Pilih suspek berdasarkan bukti siasatan',
      bodyHtml: `
        <div class="info-banner" style="background:#fffbeb;border-color:#f59e0b;color:#92400e;font-size:12px;margin-bottom:10px;">
          ⚠️ Pilih dengan teliti berdasarkan petunjuk. Tuduhan salah boleh mengundang saman fitnah dan merosakkan hubungan.
        </div>
        ${deferredThisYear ? `
          <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#991b1b;font-size:12px;margin-bottom:10px;">
            <strong>⏳ Laporan Polis Ditangguhkan Sehingga Tahun Hadapan</strong>
          </div>
        ` : ''}
        ${clues.length > 0 ? `
          <div class="section-heading">🔍 Ringkasan Petunjuk Siasatan</div>
          <div class="info-banner" style="font-size:11.5px;line-height:1.5;margin-bottom:10px;">
            ${clues.slice(-4).map(c => `• ${Utils.escapeHtml(c)}`).join('<br/>')}
          </div>
        ` : ''}
        <div class="section-heading">🕵️ Senarai Suspek (${suspects.length})</div>
        <div class="action-list">
          ${suspects.map(susp => {
            const isDisabled = deferredThisYear || Boolean(susp.cleared);
            return `
              <button type="button" class="action-item btn-sec-accuse-suspect ${isDisabled ? 'act-done-card' : ''}" data-sid="${susp.id}" ${isDisabled ? 'disabled' : ''}>
                <span class="ai-icon">${susp.cleared ? '✓' : '👤'}</span>
                <span class="ai-content">
                  <span class="ai-title">${Utils.escapeHtml(susp.name)}</span>
                  <span class="ai-desc">${Utils.escapeHtml(susp.roleLabel || 'Suspek')}${susp.cleared ? ' • ✓ Dibebaskan (Bukan Dalang)' : ''}</span>
                </span>
                <span class="ai-right ${isDisabled ? '' : 'cost'}">${susp.cleared ? 'Dibebaskan' : deferredThisYear ? 'Ditangguh' : 'Tuduh Suspek Ini'}</span>
              </button>
            `;
          }).join('')}
        </div>
        <button type="button" class="secondary-btn" id="btn-accuse-back" style="width:100%;margin-top:10px;">← Kembali</button>
      `
    });

    document.querySelectorAll('.btn-sec-accuse-suspect').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = SecurityThreats.accuseSuspect(s, thr.id, btn.dataset.sid);
        App.toast(r.msg, r.ok ? 'success' : 'warning');
        App.renderAll();
        this.showSecurityThreatsModal(onBack);
      });
    });
    const accBack = document.getElementById('btn-accuse-back');
    if (accBack) accBack.addEventListener('click', () => this.showSecurityThreatsModal(onBack));
  },

  showRoyalHonorOfferModal(offer, onDone = null) {
    const s = GameState.current;
    if (!s || !offer || !window.CharacterStatus) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const a = s.alignment || {};
    const stats = s.stats || {};
    const netWorth = (window.GameState && GameState.getPersonalNetWorth) ? GameState.getPersonalNetWorth(s) : (s.money || 0);
    const wealth = Math.max(0, netWorth || 0);

    this.open({
      icon: offer.icon || '🏅',
      title: 'Istiadat Pengurniaan Darjah Kebesaran',
      subtitle: `Tawaran Gelaran "${offer.title}"`,
      bodyHtml: `
        <div class="info-banner highlight" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border-color:#f59e0b;color:#78350f;">
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">${offer.icon} Tahniah! Anda Layak Dianugerahkan Gelaran "${Utils.escapeHtml(offer.title)}"</div>
          <div style="font-size:13px;line-height:1.45;">${Utils.escapeHtml(offer.desc)}</div>
        </div>

        <div class="section-heading">Syarat Kelayakan Yang Dipenuhi</div>
        <div class="info-banner" style="font-size:12.5px;line-height:1.6;">
          ⭐ Populariti: <strong>${a.fame || 0}%</strong> (&gt; 70%) ✓<br/>
          ✨ Penampilan: <strong>${stats.looks || 0}%</strong> (&gt; 50%) ✓<br/>
          🚔 Haba Polis: <strong>${a.notoriety || 0}%</strong> (= 0%) ✓<br/>
          ⚖️ Karma: <strong>${(a.karma || 0) >= 0 ? '+' : ''}${a.karma || 0}</strong> (Baik) ✓<br/>
          💰 Harta Peribadi Semasa: <strong>${fmt(wealth)}</strong> (${Utils.escapeHtml(offer.wealthLabel)}) ✓
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
          <button type="button" class="primary-btn" id="btn-accept-royal-honor" style="width:100%;">
            ${offer.icon} Terima Gelaran ${Utils.escapeHtml(offer.title)}
          </button>
          <button type="button" class="secondary-btn" id="btn-decline-royal-honor" style="width:100%;">
            🙏 Tolak Pangkat Ini
          </button>
        </div>
      `
    });

    document.getElementById('btn-accept-royal-honor').addEventListener('click', () => {
      CharacterStatus.acceptRoyalHonor(s, offer);
      App.toast(`Tahniah! Gelaran ${offer.title} kini terpapar di dashboard anda!`, 'success');
      App.renderAll();
      this.close();
      if (typeof onDone === 'function') onDone();
    });

    document.getElementById('btn-decline-royal-honor').addEventListener('click', () => {
      CharacterStatus.declineRoyalHonor(s, offer);
      App.toast(`Anda menolak pangkat ${offer.title} dengan penuh rendah diri.`, 'info');
      App.renderAll();
      this.close();
      if (typeof onDone === 'function') onDone();
    });
  },

  showImmigrationEnforcementModal(info, onDone) {
    if (!info) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const s = GameState.current;
    const canPay = Boolean(s && (s.money || 0) >= info.fineLocal);
    const fineStr = Utils.formatMoney(info.fineLocal, info.countryId);
    const balStr = Utils.formatMoney((s && s.money) || 0, info.countryId);

    this.open({
      icon: '🚨',
      title: 'Notis Penguatkuasaan Imigresen',
      subtitle: `${info.countryFlag} ${info.countryName} • ${info.label} Tamat Tempoh`,
      locked: true,
      bodyHtml: `
        <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;line-height:1.55;">
          <strong>⚠️ Status Tanpa Dokumen Sah</strong><br/>
          Anda gagal memperbaharui <strong>${Utils.escapeHtml(info.label)}</strong> di <strong>${Utils.escapeHtml(info.countryName)}</strong>. Pihak imigresen mengenakan denda tinggi sebanyak <strong>${Utils.escapeHtml(fineStr)}</strong>.<br/>
          <span style="font-size:12px;">Baki tunai semasa anda: <strong>${Utils.escapeHtml(balStr)}</strong></span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
          <button type="button" id="btn-imm-pay-fine" class="primary-btn" style="width:100%;" ${canPay ? '' : 'disabled'}>
            💳 Bayar Denda (${Utils.escapeHtml(fineStr)}) &amp; Kekal
          </button>
          <button type="button" id="btn-imm-deport" class="secondary-btn" style="width:100%;color:#b91c1c;border-color:#fca5a5;background:#fef2f2;font-weight:700;">
            ✈️ Enggan Bayar / Tidak Mampu (Dihalau Pulang &amp; Sekatan 5 Tahun)
          </button>
        </div>
      `
    });

    const payBtn = document.getElementById('btn-imm-pay-fine');
    if (payBtn) {
      payBtn.addEventListener('click', () => {
        const res = Sim.resolveVisaEnforcementPay(info);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (res.ok) {
          this.close(true);
          App.renderAll();
          if (typeof onDone === 'function') onDone();
        }
      });
    }

    const deportBtn = document.getElementById('btn-imm-deport');
    if (deportBtn) {
      deportBtn.addEventListener('click', () => {
        const res = Sim.resolveVisaEnforcementDeport(info);
        this.close(true);
        App.renderAll();
        App.toast(res.msg, 'error');
        if (typeof onDone === 'function') onDone();
      });
    }
  },

  // ==========================================================================
  // HOSPITAL & KLINIK (PENYAKIT RAWAK, RAWATAN & CUTI SAKIT MC)
  // ==========================================================================
  showHospitalModal() {
    const s = GameState.current;
    if (!s || !window.HealthMedicalEngine) return;
    HealthMedicalEngine.ensureFields(s);
    const c = Utils.getCountry(s.countryId);
    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const illnesses = Array.isArray(s.illnesses) ? s.illnesses : [];
    const pubCostInfo = HealthMedicalEngine.getTreatmentCost(s, inPrison ? 'prison' : 'public');
    const privCostInfo = HealthMedicalEngine.getTreatmentCost(s, 'private');
    const treatedThisYear = s.clinicLastTreatedAge === s.age;
    const canTakeMc = HealthMedicalEngine.hasLegitimateJob(s) && illnesses.length > 0;
    const mcLeft = Math.max(0, HealthMedicalEngine.MAX_MC_PER_YEAR - (s.mcCountThisYear || 0));

    const fmtCost = (info) => info.parentCovers
      ? 'Mak Ayah Bayar'
      : (info.cost <= 0 ? 'PERCUMA' : Utils.formatMoney(info.cost, s.countryId));

    const illnessHtml = illnesses.length === 0
      ? `<div class="info-banner" style="background:#ecfdf5;border-color:#6ee7b7;color:#065f46;margin-bottom:10px;">
           🌿 <strong>Anda sedang sihat!</strong> Tiada penyakit aktif dikesan buat masa ini.
         </div>`
      : illnesses.map(ill => {
          const sev = HealthMedicalEngine.SEVERITY_META[ill.severity] || HealthMedicalEngine.SEVERITY_META.ringan;
          return `
            <div class="migration-card" style="border-color:${sev.border};margin-bottom:10px;">
              <div class="mig-head">
                <div class="mig-title">${ill.icon || '🤒'} ${Utils.escapeHtml(ill.name)}</div>
                <span class="cat-badge" style="background:${sev.bg};color:${sev.color};border:1px solid ${sev.border};">${sev.label}</span>
              </div>
              <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">
                Tempoh dihidapi: <strong>${ill.yearsActive || 0} tahun</strong>
              </div>
              <div class="action-list">
                ${inPrison ? `
                  <button type="button" class="action-item hosp-treat-btn ${treatedThisYear ? 'act-done-card' : ''}" data-ill-id="${ill.id}" data-tier="prison" ${treatedThisYear ? 'disabled' : ''}>
                    <span class="ai-icon">🏥</span>
                    <span class="ai-content">
                      <span class="ai-title">${treatedThisYear ? '✓ Rawatan Tahun Ini Telah Digunakan' : 'Rawatan Klinik Penjara'}</span>
                      <span class="ai-desc">Rawatan asas dan ubat tahan sakit daripada pegawai perubatan penjara</span>
                    </span>
                    <span class="ai-right free">${treatedThisYear ? 'Had 1x/Thn' : 'PERCUMA'}</span>
                  </button>
                ` : `
                  <button type="button" class="action-item hosp-treat-btn ${treatedThisYear ? 'act-done-card' : ''}" data-ill-id="${ill.id}" data-tier="public" ${treatedThisYear ? 'disabled' : ''}>
                    <span class="ai-icon">🏥</span>
                    <span class="ai-content">
                      <span class="ai-title">${treatedThisYear ? '✓ Rawatan Tahun Ini Telah Digunakan' : 'Rawatan Klinik / Hospital Kerajaan'}</span>
                      <span class="ai-desc">Rawatan bersubsidi oleh doktor bertauliah dengan kos mampu milik</span>
                    </span>
                    <span class="ai-right cost">${treatedThisYear ? 'Had 1x/Thn' : fmtCost(pubCostInfo)}</span>
                  </button>
                  <button type="button" class="action-item hosp-treat-btn ${treatedThisYear ? 'act-done-card' : ''}" data-ill-id="${ill.id}" data-tier="private" ${treatedThisYear ? 'disabled' : ''}>
                    <span class="ai-icon">🩺</span>
                    <span class="ai-content">
                      <span class="ai-title">${treatedThisYear ? '✓ Rawatan Tahun Ini Telah Digunakan' : 'Hospital Pakar Swasta'}</span>
                      <span class="ai-desc">Rawatan pakar menyeluruh dengan peralatan moden untuk penyakit sederhana &amp; kritikal</span>
                    </span>
                    <span class="ai-right cost">${treatedThisYear ? 'Had 1x/Thn' : fmtCost(privCostInfo)}</span>
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('');

    this.open({
      icon: '🏥',
      title: inPrison ? 'Klinik Penjara' : 'Hospital & Klinik',
      subtitle: inPrison ? 'Rawatan asas semasa dalam tahanan' : `${c.name} • Kesihatan: ${Math.round(s.stats.health)}%`,
      bodyHtml: `
        ${inPrison ? `
          <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;margin-bottom:10px;">
            🔒 <strong>Akses Hospital Luar Disekat:</strong> Anda hanya boleh menggunakan Klinik Penjara sehingga dibebaskan.
          </div>
        ` : ''}

        <div class="section-heading">🤒 Status Penyakit Aktif (${illnesses.length})</div>
        ${illnessHtml}

        ${canTakeMc ? `
          <div class="section-heading">📄 Cuti Sakit (MC) Pekerjaan</div>
          <div class="action-list" style="margin-bottom:12px;">
            <button type="button" class="action-item" id="hosp-request-mc" ${mcLeft <= 0 ? 'disabled' : ''}>
              <span class="ai-icon">📄</span>
              <span class="ai-content">
                <span class="ai-title">Minta Sijil Cuti Sakit (MC)</span>
                <span class="ai-desc">Rehatkan diri daripada tugas kerja (MC tahun ini: ${s.mcCountThisYear || 0}/${HealthMedicalEngine.MAX_MC_PER_YEAR}${s.mcWarnings > 0 ? ` • Amaran HR: ${s.mcWarnings}` : ''})</span>
              </span>
              <span class="ai-right">${mcLeft <= 0 ? 'Had Tamat' : 'Mohon MC'}</span>
            </button>
          </div>
        ` : ''}

        <button type="button" class="secondary-btn" id="btn-hosp-back" style="width:100%;margin-top:10px;">← Kembali ke Aktiviti</button>
      `
    });

    document.querySelectorAll('.hosp-treat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = HealthMedicalEngine.treatIllness(s, btn.dataset.illId, btn.dataset.tier);
        App.toast(res.msg, res.ok ? (res.cured ? 'success' : 'culture') : 'error');
        App.renderAll();
        this.showHospitalModal();
      });
    });

    const hospMcBtn = document.getElementById('hosp-request-mc');
    if (hospMcBtn) {
      hospMcBtn.addEventListener('click', () => {
        const res = HealthMedicalEngine.requestMedicalLeave(s);
        App.toast(res.msg, res.fired ? 'error' : res.warning ? 'culture' : (res.ok ? 'success' : 'error'));
        App.renderAll();
        this.showHospitalModal();
      });
    }

    const hospBackBtn = document.getElementById('btn-hosp-back');
    if (hospBackBtn) {
      hospBackBtn.addEventListener('click', () => this.showActivities('lifestyle'));
    }
  }
});
