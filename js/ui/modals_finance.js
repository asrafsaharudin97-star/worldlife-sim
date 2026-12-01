/* ==========================================================================
   WorldLife — Modul Modal Kewangan, Kerjaya Ringkas, Aset & Pinjaman
   ========================================================================== */

Object.assign(window.Modals, {
  // --------------------------------------------------------------------------
  // 2. MODAL SEKOLAH & KERJAYA (Mengikut Negara Semasa!)
  // --------------------------------------------------------------------------
  showOccupation(subTab = null) {
    if (window.CareerModals && CareerModals.showHub) {
      CareerModals.showHub(subTab);
      return;
    }
    const s = GameState.current;
    const c = Utils.getCountry(s.countryId);
    const ed = s.education;
    const isLocal = s.citizenships.includes(s.countryId) || s.residencyStatus === 'PR';
    const tuition = Math.round(c.education.uniTuitionAnnual * (isLocal ? 1 : 1.75));

    let html = '';

    html += `<div class="section-heading">🎓 Pendidikan (Sistem ${c.name})</div>`;
    if (ed.stage === 'infant') {
      html += `<div class="info-banner">Anda masih kecil! ${c.education.preschool.name} bermula pada umur ${c.education.preschool.startAge} tahun.</div>`;
    } else if (['preschool', 'primary', 'secondary'].includes(ed.stage)) {
      html += `
        <div class="info-banner">
          <strong>${Utils.escapeHtml(ed.schoolName)}</strong><br/>
          Sedang belajar dalam sistem sekolah ${c.name}. Peperiksaan utama seterusnya: <strong>${c.education.secondary.examName}</strong> pada umur ${c.education.secondary.examAge} tahun.
        </div>
        <div class="action-list">
          <button class="action-item" id="act-study-hard" ${s.yearlyActions.studyHard ? 'disabled' : ''}>
            <span class="ai-icon">📖</span>
            <span class="ai-content">
              <span class="ai-title">Belajar Bersungguh-sungguh</span>
              <span class="ai-desc">Pergi tuisyen &amp; ulang kaji nota pelajaran</span>
            </span>
          </button>
        </div>
      `;
    } else if (ed.stage === 'university') {
      html += `
        <div class="info-banner highlight">
          <strong>${Utils.escapeHtml(ed.universityName)}</strong> (baki ${ed.uniYearsLeft} tahun)<br/>
          Yuran tahunan: <strong>${Utils.formatMoney(tuition, s.countryId)}</strong> (${isLocal ? 'Kadar tempatan' : 'Kadar antarabangsa'})
        </div>
        <div class="action-list">
          <button class="action-item" id="act-study-hard" ${s.yearlyActions.studyHard ? 'disabled' : ''}>
            <span class="ai-icon">📚</span>
            <span class="ai-content">
              <span class="ai-title">Ulang Kaji Lewat Malam</span>
              <span class="ai-desc">Buat persediaan rapi untuk peperiksaan universiti</span>
            </span>
          </button>
        </div>
      `;
    } else if (ed.hasDegree) {
      html += `<div class="info-banner">🎓 <strong>Graduan Universiti</strong> (${Utils.escapeHtml(ed.universityName || c.name)}). Layak memohon kerjaya profesional di seluruh dunia!</div>`;
    } else if (s.age >= 17) {
      html += `
        <div class="info-banner">
          Tamat sekolah menengah (${Utils.escapeHtml(ed.examGrade || 'Lulus')}). Mahu sambung pengajian di universiti ${c.name}? Yuran: <strong>${Utils.formatMoney(tuition, s.countryId)}/thn</strong> (${c.education.uniDuration} tahun).
        </div>
        <div class="action-list">
          ${c.education.universities.map(u => `
            <button class="action-item uni-apply-btn" data-uni="${Utils.escapeHtml(u)}">
              <span class="ai-icon">🏛️</span>
              <span class="ai-content">
                <span class="ai-title">${Utils.escapeHtml(u)}</span>
                <span class="ai-desc">Program Ijazah ${c.education.uniDuration} Tahun di ${c.name}</span>
              </span>
              <span class="ai-right cost">${Utils.formatMoney(tuition, s.countryId)}/thn</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    html += `<div class="section-heading">💼 Kerjaya di ${c.name} ${c.flag}</div>`;
    if (s.job) {
      html += `
        <div class="info-banner highlight">
          <strong>${s.job.icon} ${Utils.escapeHtml(s.job.title)}</strong><br/>
          Gaji: <strong>${Utils.formatMoney(s.job.salary, s.countryId)}/thn</strong> • Cukai: ${Math.round(c.taxRate * 100)}% • ${c.retirementScheme} Aktif<br/>
          Prestasi: <strong>${s.job.performance}%</strong> • Tempoh: ${s.job.years} tahun
        </div>
        <div class="action-list">
          <button class="action-item" id="act-work-hard" ${s.yearlyActions.workHard ? 'disabled' : ''}>
            <span class="ai-icon">⚡</span>
            <span class="ai-content">
              <span class="ai-title">Kerja Lebih Rajin</span>
              <span class="ai-desc">Berikan komitmen penuh terhadap tugasan di tempat kerja</span>
            </span>
          </button>
          <button class="action-item" id="act-raise" ${s.yearlyActions.askedRaise ? 'disabled' : ''}>
            <span class="ai-icon">💰</span>
            <span class="ai-content">
              <span class="ai-title">Minta Kenaikan Gaji</span>
              <span class="ai-desc">Berunding dengan majikan untuk semakan gaji</span>
            </span>
          </button>
          <button class="action-item" id="act-quit-job">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title">Berhenti Kerja</span>
              <span class="ai-desc">Letak jawatan untuk cari peluang lain</span>
            </span>
            <span class="ai-right cost">Berhenti</span>
          </button>
        </div>
      `;
    } else if (s.age < 18) {
      html += `<div class="info-banner">Pekerjaan sepenuh masa di ${c.name} dibuka pada umur 18 tahun. Fokus pada pelajaran dahulu!</div>`;
    } else {
      html += `<div class="info-banner">Senarai jawatan kosong di <strong>${s.city}, ${c.name}</strong>:</div>`;
      html += `<div class="action-list">`;
      c.jobs.forEach(j => {
        const lockedDegree = j.reqDegree && !s.education.hasDegree;
        const lockedSmarts = j.reqSmarts && s.stats.smarts < j.reqSmarts;
        const reqNote = [
          j.reqDegree ? (s.education.hasDegree ? '✓ Ijazah' : '🔒 Perlu Ijazah') : null,
          j.reqSmarts ? `Pintar ${j.reqSmarts}%+` : null
        ].filter(Boolean).join(' • ');

        html += `
          <button class="action-item job-apply-btn" data-job-id="${j.id}" ${(lockedDegree || lockedSmarts) ? 'disabled' : ''}>
            <span class="ai-icon">${j.icon}</span>
            <span class="ai-content">
              <span class="ai-title">${Utils.escapeHtml(j.title)}</span>
              <span class="ai-desc">${Utils.escapeHtml(j.desc)} ${reqNote ? `(${reqNote})` : ''}</span>
            </span>
            <span class="ai-right">${Utils.formatMoney(j.salary, s.countryId)}/thn</span>
          </button>
        `;
      });
      html += `</div>`;
    }

    this.open({
      icon: '💼',
      title: 'Sekolah & Kerjaya',
      subtitle: `Pasaran Kerja & Pendidikan ${c.name} ${c.flag}`,
      bodyHtml: html
    });

    const studyBtn = document.getElementById('act-study-hard');
    if (studyBtn) {
      studyBtn.addEventListener('click', () => {
        s.yearlyActions.studyHard = true;
        GameState.adjustStats({ smarts: Utils.randInt(5, 9), happiness: -2 });
        GameState.addJournalEntry(`📖 Anda belajar bersungguh-sungguh tahun ini dan Kepintaran meningkat!`);
        GameState.save();
        App.renderAll();
        App.toast('Kepintaran meningkat!', 'success');
        this.showOccupation();
      });
    }

    document.querySelectorAll('.uni-apply-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Sim.enrollUniversity(btn.dataset.uni);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showOccupation();
      });
    });

    document.querySelectorAll('.job-apply-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const jobDef = c.jobs.find(j => j.id === btn.dataset.jobId);
        const res = Sim.applyJob(jobDef);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showOccupation();
      });
    });

    const workBtn = document.getElementById('act-work-hard');
    if (workBtn) {
      workBtn.addEventListener('click', () => {
        const res = Sim.workHarder();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showOccupation();
      });
    }

    const raiseBtn = document.getElementById('act-raise');
    if (raiseBtn) {
      raiseBtn.addEventListener('click', () => {
        const res = Sim.askForRaise();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showOccupation();
      });
    }

    const quitBtn = document.getElementById('act-quit-job');
    if (quitBtn) {
      quitBtn.addEventListener('click', () => {
        GameState.addJournalEntry(`🚪 Anda meletak jawatan sebagai ${s.job.title}.`);
        s.job = null;
        GameState.save();
        App.renderAll();
        App.toast('Berhenti kerja.', 'culture');
        this.showOccupation();
      });
    }
  },

  // --------------------------------------------------------------------------
  // 3. MODAL ASET, PELABURAN & KEWANGAN
  // --------------------------------------------------------------------------
  showAssets(subTab = null) {
    if (window.AssetModals && AssetModals.showHub) {
      AssetModals.showHub(subTab);
      return;
    }
    const s = GameState.current;
    const c = Utils.getCountry(s.countryId);
    const netWorth = GameState.getNetWorth();

    let html = `
      <div class="summary-grid">
        <div class="summary-stat">
          <span class="lbl">Tunai Bank (${c.currency.code})</span>
          <span class="val">${Utils.formatMoney(s.money, s.countryId)}</span>
        </div>
        <div class="summary-stat">
          <span class="lbl">Nilai Bersih</span>
          <span class="val">${Utils.formatMoney(netWorth, s.countryId)}</span>
        </div>
        <div class="summary-stat">
          <span class="lbl">${c.retirementScheme}</span>
          <span class="val">${Utils.formatMoney(s.retirementFund, s.countryId)}</span>
        </div>
        <div class="summary-stat">
          <span class="lbl">Kadar Cukai Pendapatan</span>
          <span class="val">${Math.round(c.taxRate * 100)}%</span>
        </div>
      </div>
    `;

    const inv = window.COUNTRY_INVESTMENTS[s.countryId];
    if (inv) {
      html += `
        <div class="section-heading">📈 Pelaburan Tempatan (${c.name} ${c.flag})</div>
        <div class="migration-card">
          <div class="mig-head">
            <div class="mig-title">${inv.icon} ${Utils.escapeHtml(inv.name)}</div>
            <span style="font-size:13px;font-weight:800;color:#16a34a;">${Utils.formatMoney(s.investments || 0, s.countryId)}</span>
          </div>
          <div style="font-size:12px;color:#475569;">${Utils.escapeHtml(inv.desc)} (Purata ${inv.minYield}–${inv.maxYield}%/thn)</div>
          <div class="mig-actions">
            <button class="btn-sm primary" id="btn-invest-half" ${s.money <= 0 ? 'disabled' : ''}>📈 Labur 50% Tunai</button>
            <button class="btn-sm secondary" id="btn-withdraw-inv" ${(s.investments || 0) <= 0 ? 'disabled' : ''}>💵 Keluarkan Semua</button>
          </div>
        </div>
      `;
    }

    const ownedAll = [
      ...s.assets.properties.map(p => ({ ...p, cat: 'properties' })),
      ...s.assets.vehicles.map(v => ({ ...v, cat: 'vehicles' }))
    ];
    if (ownedAll.length > 0) {
      html += `<div class="section-heading">🔑 Aset Milik Anda</div><div class="action-list">`;
      ownedAll.forEach(a => {
        html += `
          <div class="action-item" style="cursor:default;">
            <span class="ai-icon">${a.icon}</span>
            <span class="ai-content">
              <span class="ai-title">${Utils.escapeHtml(a.name)}</span>
              <span class="ai-desc">Nilai: ${Utils.formatMoney(a.value, s.countryId)} • Kos jaga: ${Utils.formatMoney(a.upkeep, s.countryId)}/thn</span>
            </span>
            <button class="btn-sm secondary sell-asset-btn" data-cat="${a.cat}" data-uid="${a.uid}">Jual</button>
          </div>
        `;
      });
      html += `</div>`;
    }

    html += `<div class="section-heading">🚗 Kenderaan di ${c.name} ${c.flag}</div><div class="action-list">`;
    c.assets.vehicles.forEach(v => {
      html += `
        <button class="action-item buy-asset-btn" data-cat="vehicles" data-id="${v.id}" ${s.money < v.price ? 'disabled' : ''}>
          <span class="ai-icon">${v.icon}</span>
          <span class="ai-content">
            <span class="ai-title">${Utils.escapeHtml(v.name)}</span>
            <span class="ai-desc">Kos jaga: ${Utils.formatMoney(v.upkeep, s.countryId)}/thn • Gembira +${v.happiness}</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(v.price, s.countryId)}</span>
        </button>
      `;
    });
    html += `</div>`;

    html += `<div class="section-heading">🏡 Hartanah di ${c.name} ${c.flag}</div><div class="action-list">`;
    c.assets.properties.forEach(p => {
      html += `
        <button class="action-item buy-asset-btn" data-cat="properties" data-id="${p.id}" ${s.money < p.price ? 'disabled' : ''}>
          <span class="ai-icon">${p.icon}</span>
          <span class="ai-content">
            <span class="ai-title">${Utils.escapeHtml(p.name)}</span>
            <span class="ai-desc">Nilai naik setiap tahun • Kos jaga: ${Utils.formatMoney(p.upkeep, s.countryId)}/thn</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(p.price, s.countryId)}</span>
        </button>
      `;
    });
    html += `</div>`;

    this.open({
      icon: '🏠',
      title: 'Aset & Kekayaan',
      subtitle: `Pasaran ${c.name} ${c.flag} (${c.currency.code})`,
      bodyHtml: html
    });

    document.querySelectorAll('.buy-asset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.cat;
        const item = c.assets[cat].find(x => x.id === btn.dataset.id);
        const res = Sim.buyAsset(cat, item);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showAssets();
      });
    });

    document.querySelectorAll('.sell-asset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Sim.sellAsset(btn.dataset.cat, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showAssets();
      });
    });

    const invBtn = document.getElementById('btn-invest-half');
    if (invBtn) {
      invBtn.addEventListener('click', () => {
        const res = Sim.investMoney(0.5);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showAssets();
      });
    }
    const wdrBtn = document.getElementById('btn-withdraw-inv');
    if (wdrBtn) {
      wdrBtn.addEventListener('click', () => {
        const res = Sim.withdrawInvestment();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showAssets();
      });
    }
  },

  showCashFlowStatementModal(filter = 'all') {
    const s = GameState.current;
    if (!s) return;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const acf = (s.annualCashFlow && typeof s.annualCashFlow === 'object') ? s.annualCashFlow : { in: {}, out: {} };
    const inMap = acf.in || {};
    const outMap = acf.out || {};
    const totIn = Object.values(inMap).reduce((a, b) => a + (Number(b) || 0), 0);
    const totOut = Object.values(outMap).reduce((a, b) => a + (Number(b) || 0), 0);
    const netFlow = totIn - totOut;

    const catLabels = {
      aset: 'Aset & Koleksi',
      keluarga: 'Keluarga & Pendidikan',
      guaman: 'Guaman & Saman',
      yayasan: 'Yayasan & Proksi',
      gaya_hidup: 'Gaya Hidup & Budaya',
      budaya: 'Budaya & Acara',
      cukai: 'Cukai & Imigresen',
      lain: 'Lain-lain'
    };
    const catName = (k) => catLabels[k] || k;
    const baseInCats = ['Gaji & Bonus', 'Hasil Sewa', 'Pelaburan/Dividen', 'Jualan Aset/Pusaka', 'Lain-lain'];
    const baseOutCats = ['Sara Hidup & Cukai', 'Penyelenggaraan Aset', 'Yuran/Perkhidmatan', 'Pembelian Aset/Pelaburan', 'Rawatan/Denda/Lain-lain'];
    const inCats = [...new Set([...baseInCats, ...Object.keys(inMap).filter(k => (Number(inMap[k]) || 0) > 0)])];
    const outCats = [...new Set([...baseOutCats, ...Object.keys(outMap).filter(k => (Number(outMap[k]) || 0) > 0)])];

    let lifetimeIn = typeof s.lifetimeCashIn === 'number' && Number.isFinite(s.lifetimeCashIn) ? Math.round(s.lifetimeCashIn) : null;
    let lifetimeOut = typeof s.lifetimeCashOut === 'number' && Number.isFinite(s.lifetimeCashOut) ? Math.round(s.lifetimeCashOut) : null;
    const logs = Array.isArray(s.cashFlowLog) ? s.cashFlowLog : [];
    if (lifetimeIn === null || lifetimeOut === null) {
      let sumIn = 0;
      let sumOut = 0;
      logs.forEach(tr => {
        if (!tr) return;
        const a = Math.abs(Number(tr.amount) || 0);
        if (tr.type === 'in') sumIn += a;
        else sumOut += a;
      });
      if (lifetimeIn === null) lifetimeIn = Math.round(sumIn);
      if (lifetimeOut === null) lifetimeOut = Math.round(sumOut);
    }
    const lifetimeNet = lifetimeIn - lifetimeOut;

    const filteredLogs = filter === 'in' ? logs.filter(x => x && x.type === 'in')
      : filter === 'out' ? logs.filter(x => x && x.type === 'out')
      : logs;

    this.open({
      icon: '📒',
      title: 'Penyata Aliran Tunai Peribadi',
      subtitle: `Ringkasan Tahun ${s.year || 2026} (Umur ${s.age || 0}) & Lejar Transaksi`,
      bodyHtml: `
        <div class="migration-card" style="padding:10px 12px;margin-bottom:10px;border-color:var(--border-subtle);">
          <div style="font-size:12px;font-weight:700;color:var(--text-main);margin-bottom:6px;">
            📊 Jumlah Aliran Tunai Sepanjang Hayat (Umur 0 – ${s.age || 0})
          </div>
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:11.5px;background:var(--bg-muted);padding:6px 8px;border-radius:6px;">
            <span>📈 Jumlah Masuk: <strong style="color:#16a34a;">+${fmt(lifetimeIn)}</strong></span>
            <span>📉 Jumlah Keluar: <strong style="color:#dc2626;">-${fmt(lifetimeOut)}</strong></span>
            <span>⚖️ Aliran Bersih: <strong style="color:${lifetimeNet >= 0 ? '#16a34a' : '#dc2626'};">${lifetimeNet >= 0 ? '+' : '-'}${fmt(Math.abs(lifetimeNet))}</strong></span>
          </div>
        </div>

        <div class="info-banner highlight" style="font-size:12px;line-height:1.6;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <span>📈 Masuk Tahun Ini: <strong style="color:#16a34a;">+${fmt(totIn)}</strong></span>
            <span>📉 Keluar Tahun Ini: <strong style="color:#dc2626;">-${fmt(totOut)}</strong></span>
          </div>
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:4px;padding-top:4px;border-top:1px solid rgba(0,0,0,0.08);">
            <span>⚖️ Bersih Tahun Ini: <strong style="color:${netFlow >= 0 ? '#16a34a' : '#dc2626'};">${netFlow >= 0 ? '+' : '-'}${fmt(Math.abs(netFlow))}</strong></span>
            <span>💰 Baki Semasa: <strong>${fmt(s.money || 0)}</strong></span>
          </div>
        </div>

        <div class="section-heading">📊 Pecahan Kategori Tahun Semasa</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:10px;">
          <div class="migration-card" style="padding:8px 10px;border-color:#86efac;">
            <div style="font-size:11.5px;font-weight:700;color:#166534;margin-bottom:4px;">Aliran Masuk (+)</div>
            ${inCats.map(k => `<div style="display:flex;justify-content:space-between;font-size:11px;color:#334155;margin-bottom:2px;"><span>${Utils.escapeHtml(catName(k))}</span><strong>+${fmt(inMap[k] || 0)}</strong></div>`).join('')}
          </div>
          <div class="migration-card" style="padding:8px 10px;border-color:#fca5a5;">
            <div style="font-size:11.5px;font-weight:700;color:#991b1b;margin-bottom:4px;">Aliran Keluar (-)</div>
            ${outCats.map(k => `<div style="display:flex;justify-content:space-between;font-size:11px;color:#334155;margin-bottom:2px;"><span>${Utils.escapeHtml(catName(k))}</span><strong>-${fmt(outMap[k] || 0)}</strong></div>`).join('')}
          </div>
        </div>

        <div class="section-heading">🧾 Lejar Transaksi Terkini (${filteredLogs.length}/200)</div>
        <div class="tab-pills" style="margin-bottom:8px;">
          <button type="button" class="tab-pill cf-filter-btn ${filter === 'all' ? 'active' : ''}" data-cf="all">Semua</button>
          <button type="button" class="tab-pill cf-filter-btn ${filter === 'in' ? 'active' : ''}" data-cf="in">Masuk (+)</button>
          <button type="button" class="tab-pill cf-filter-btn ${filter === 'out' ? 'active' : ''}" data-cf="out">Keluar (-)</button>
        </div>
        ${filteredLogs.length === 0 ? `
          <div class="info-banner" style="font-size:12px;">Belum ada rekod aliran tunai setakat ini.</div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;">
            ${filteredLogs.map(tr => `
              <div class="migration-card" style="padding:7px 9px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div style="min-width:0;">
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-main);">${Utils.escapeHtml(tr.label)}</div>
                  <div style="font-size:10.5px;color:var(--text-muted);">Umur ${tr.age} (${tr.year}) • ${Utils.escapeHtml(catName(tr.category))}</div>
                </div>
                <div style="text-align:right;white-space:nowrap;">
                  <div style="font-size:12px;font-weight:800;color:${tr.type === 'in' ? 'var(--green)' : 'var(--red)'};">${tr.type === 'in' ? '+' : '-'}${fmt(tr.amount)}</div>
                  <div style="font-size:10px;color:var(--text-muted);">Baki: ${fmt(tr.balanceAfter)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      `,
      footerHtml: `<button type="button" class="btn-sm secondary" id="btn-cf-close">Tutup</button>`
    });

    document.querySelectorAll('.cf-filter-btn').forEach(b => {
      b.addEventListener('click', () => this.showCashFlowStatementModal(b.dataset.cf || 'all'));
    });
    const closeBtn = document.getElementById('btn-cf-close');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
  },

  // ==========================================================================
  // PINJAMAN & HUTANG (PINJAMAN BANK, SKOR KREDIT & PINJAMAN AH LONG)
  // ==========================================================================
  showLoansModal(activeTab = 'bank') {
    const s = GameState.current;
    if (!s || !window.LoansEngine) return;
    LoansEngine.ensureFields(s);
    const prof = LoansEngine.calculateCreditProfile(s);
    const totalDebt = LoansEngine.getTotalDebt(s);
    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const loans = Array.isArray(s.loans) ? s.loans : [];

    const activeLoansHtml = loans.length === 0
      ? `<div class="info-banner" style="background:#f8fafc;margin-bottom:10px;">Tiada hutang aktif buat masa ini.</div>`
      : loans.map(l => {
          const isAl = l.lenderType === 'ahlong';
          const due = Math.min(l.balance, l.yearlyDue);
          return `
            <div class="migration-card" style="border-color:${isAl ? '#ef4444' : '#3b82f6'};margin-bottom:10px;">
              <div class="mig-head">
                <div class="mig-title">${isAl ? '🦈' : '🏦'} ${Utils.escapeHtml(l.lenderName)}</div>
                <strong style="color:#dc2626;">${Utils.formatMoney(l.balance, s.countryId)}</strong>
              </div>
              <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">
                Faedah Tahunan: <strong>${Math.round(l.interestRate * 100)}%/thn</strong> • Ansuran: <strong>${Utils.formatMoney(due, s.countryId)}/thn</strong>
                ${l.missedPayments > 0 ? `<br/><span style="color:#dc2626;font-weight:700;">⚠️ Tertunggak ${l.missedPayments} tahun!</span>` : ''}
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn-sm loan-pay-inst" data-loan-id="${l.id}" style="flex:1;" ${l.paidThisYear ? 'disabled' : ''}>
                  ${l.paidThisYear ? '✓ Ansuran Tahun Ini Dibayar' : '💵 Bayar Ansuran Tahun Ini'}
                </button>
                <button type="button" class="btn-sm secondary loan-pay-full" data-loan-id="${l.id}" style="flex:1;">
                  💰 Langsaikan Penuh
                </button>
              </div>
            </div>
          `;
        }).join('') + ((Array.isArray(s.retainedAssetLoans) && s.retainedAssetLoans.length > 0) ? `
          <div class="section-heading" style="margin-top:8px;">🏠 Pinjaman Aset Dikekalkan (Aset di Yayasan)</div>
          ${s.retainedAssetLoans.map(rl => `
            <div class="migration-card" style="padding:8px 10px;margin-bottom:6px;border-color:#fca5a5;">
              <div class="mig-head">
                <div class="mig-title">🏠 ${Utils.escapeHtml(rl.assetName || 'Aset Yayasan')}</div>
                <strong style="color:var(--red);">${fmt(rl.balance || 0)}</strong>
              </div>
              <div style="font-size:11px;color:var(--text-secondary);">
                Ansuran Tahunan: <strong>${fmt(rl.annualPayment || 0)}/thn</strong> • Baki Tempoh: <strong>${rl.yearsLeft || 0} tahun</strong>
              </div>
            </div>
          `).join('')}
        ` : '') + ((s.scholarshipDebt || 0) > 0 ? `
          <div class="section-heading" style="margin-top:8px;">🎓 Hutang Ganti Rugi Biasiswa</div>
          <div class="migration-card" style="padding:8px 10px;margin-bottom:6px;border-color:#f59e0b;">
            <div class="mig-head">
              <div class="mig-title">🎓 Hutang Ganti Rugi Biasiswa</div>
              <strong style="color:var(--red);">${Utils.formatMoney(s.scholarshipDebt, s.countryId)}</strong>
            </div>
            <div style="font-size:11px;color:var(--text-secondary);margin-bottom:6px;">
              <strong>0% Faedah (Tiada Peningkatan Tahunan)</strong>
            </div>
            <button type="button" class="btn-sm primary" id="btn-pay-scholarship-debt" style="width:100%;" ${(s.money || 0) <= 0 ? 'disabled' : ''}>
              💰 Bayar / Langsaikan Hutang Biasiswa
            </button>
          </div>
        ` : '');

    let tabBody = '';
    if (activeTab === 'bank') {
      const bankOffers = LoansEngine.getBankOffers(s);
      const bankCount = loans.filter(l => l.lenderType === 'bank').length;
      if (prof.autoReject) {
        tabBody = `<div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;">🔒 <strong>Permohonan Bank Ditolak:</strong> ${Utils.escapeHtml(prof.reason || 'Tidak layak memohon pinjaman bank buat masa ini.')}</div>`;
      } else {
        tabBody = `
          <div class="info-banner" style="margin-bottom:8px;">
            Pinjaman bank aktif: <strong>${bankCount}/${LoansEngine.MAX_BANK_LOANS}</strong> • Kadar faedah anggaran: <strong>${Math.round((prof.interestRate || 0.16) * 100)}%/thn</strong>
          </div>
          <div class="action-list">
            ${bankOffers.map(o => `
              <button type="button" class="action-item loan-apply-bank" data-offer-id="${o.id}" ${bankCount >= LoansEngine.MAX_BANK_LOANS || inPrison ? 'disabled' : ''}>
                <span class="ai-icon">🏦</span>
                <span class="ai-content">
                  <span class="ai-title">${Utils.escapeHtml(o.title)} (${Utils.formatMoney(o.principal, s.countryId)})</span>
                  <span class="ai-desc">Ansuran anggaran: ${Utils.formatMoney(o.yearlyDue, s.countryId)}/thn • Tempoh ${o.years} tahun</span>
                </span>
                <span class="ai-right free">Mohon</span>
              </button>
            `).join('')}
          </div>
        `;
      }
    } else {
      const alOffers = LoansEngine.getAhLongOffers(s);
      const alCount = loans.filter(l => l.lenderType === 'ahlong').length;
      tabBody = `
        <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;margin-bottom:8px;">
          ⚠️ <strong>Tiada semakan kredit • Faedah sangat tinggi • Risiko gangguan melampau jika lewat bayar!</strong><br/>
          Pinjaman Ah Long aktif: <strong>${alCount}/${LoansEngine.MAX_AHLONG_LOANS}</strong>
        </div>
        <div class="action-list">
          ${alOffers.map(o => `
            <button type="button" class="action-item loan-apply-ahlong" data-offer-id="${o.id}" ${alCount >= LoansEngine.MAX_AHLONG_LOANS || inPrison || s.age < 18 ? 'disabled' : ''}>
              <span class="ai-icon">🦈</span>
              <span class="ai-content">
                <span class="ai-title">${Utils.escapeHtml(o.title)} (${Utils.formatMoney(o.principal, s.countryId)})</span>
                <span class="ai-desc">Faedah ${Math.round(o.interestRate * 100)}%/thn berganda • Ansuran awal: ${Utils.formatMoney(o.yearlyDue, s.countryId)}/thn</span>
              </span>
              <span class="ai-right cost">Ambil Tunai</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    this.open({
      icon: '💳',
      title: 'Pinjaman & Hutang',
      subtitle: `Baki Bank: ${Utils.formatMoney(s.money, s.countryId)} • Jumlah Hutang: ${Utils.formatMoney(totalDebt, s.countryId)}`,
      bodyHtml: `
        <div class="info-banner" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;background:#f8fafc;">
          <span>📊 Skor Kredit: <strong>${prof.score}</strong> / 850</span>
          <span style="font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:${prof.bg};color:${prof.color};">${prof.label}</span>
        </div>

        <div class="section-heading">📋 Senarai Hutang Aktif (${loans.length})</div>
        ${activeLoansHtml}

        <div class="tab-pills" style="margin-top:10px;margin-bottom:10px;">
          <button type="button" class="tab-pill loan-tab-btn ${activeTab === 'bank' ? 'active' : ''}" data-loan-tab="bank">🏦 Pinjaman Bank</button>
          <button type="button" class="tab-pill loan-tab-btn ${activeTab === 'ahlong' ? 'active' : ''}" data-loan-tab="ahlong">🦈 Pinjaman Ah Long (Tanpa Syarat)</button>
        </div>

        ${tabBody}
      `
    });

    document.querySelectorAll('.loan-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showLoansModal(btn.dataset.loanTab));
    });

    document.querySelectorAll('.loan-apply-bank').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LoansEngine.takeBankLoan(s, btn.dataset.offerId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showLoansModal('bank');
      });
    });

    document.querySelectorAll('.loan-apply-ahlong').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LoansEngine.takeAhLongLoan(s, btn.dataset.offerId);
        App.toast(res.msg, res.ok ? 'culture' : 'error');
        App.renderAll();
        this.showLoansModal('ahlong');
      });
    });

    document.querySelectorAll('.loan-pay-inst').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LoansEngine.payInstallment(s, btn.dataset.loanId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showLoansModal(activeTab);
      });
    });

    document.querySelectorAll('.loan-pay-full').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LoansEngine.payOffLoan(s, btn.dataset.loanId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showLoansModal(activeTab);
      });
    });

    const paySchBtn = document.getElementById('btn-pay-scholarship-debt');
    if (paySchBtn && window.EduCareerEngine && EduCareerEngine.payScholarshipDebt) {
      paySchBtn.addEventListener('click', () => {
        const res = EduCareerEngine.payScholarshipDebt(s);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showLoansModal(activeTab);
      });
    }
  }
});
