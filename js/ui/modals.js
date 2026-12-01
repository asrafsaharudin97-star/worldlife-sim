/* ==========================================================================
   WorldLife — Modal Interaktif (Peristiwa, Kerjaya, Aset, Hijrah, Pasport)
   Bahasa Melayu
   ========================================================================== */

window.Modals = {
  locked: false,
  _slotModalReqId: 0,

  open({ icon = '✨', title, subtitle = '', bodyHtml = '', locked = false, _isSlotModalRender = false }) {
    if (!_isSlotModalRender) this._slotModalReqId += 1;
    if (window.PrisonModals && typeof PrisonModals._cleanupMiniGame === 'function') {
      PrisonModals._cleanupMiniGame();
    }
    this.locked = locked;
    document.getElementById('modal-icon').textContent = icon;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-subtitle').textContent = subtitle;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-close').classList.toggle('hidden', locked);
    document.getElementById('modal-backdrop').classList.remove('hidden');
  },

  close(force = false) {
    if (this.locked && !force) return;
    this._slotModalReqId += 1;
    if (window.PrisonModals && typeof PrisonModals._cleanupMiniGame === 'function') {
      PrisonModals._cleanupMiniGame();
    }
    this.locked = false;
    document.getElementById('modal-backdrop').classList.add('hidden');
  },

  // --------------------------------------------------------------------------
  // 1. MODAL PERISTIWA PILIHAN
  // --------------------------------------------------------------------------
  showEvent(event) {
    const s = GameState.current;
    const c = Utils.getCountry(s.countryId);

    const choicesHtml = (event.choices || []).map((ch, idx) => `
      <button class="choice-btn" data-choice-idx="${idx}" style="white-space:normal;word-break:break-word;text-align:left;">
        <span class="choice-title" style="display:block;width:100%;max-width:100%;white-space:normal;word-break:break-word;">${Utils.escapeHtml(ch.label)}</span>
      </button>
    `).join('');

    this.open({
      icon: event.icon || '✨',
      title: event.title,
      subtitle: `Umur ${s.age} • ${s.city}, ${c.name} ${c.flag}`,
      locked: true,
      bodyHtml: `
        <div class="event-text">${Utils.escapeHtml(event.text)}</div>
        <div class="action-list event-choices-scroll" style="max-height:52vh;overflow-y:auto;padding-right:4px;">${choicesHtml}</div>
      `
    });

    document.querySelectorAll('#modal-body .choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.choiceIdx);
        const choice = event.choices[idx];
        const res = Sim.resolveEventChoice(event, choice) || {};
        if (GameState.current && !GameState.current.alive) {
          this.close(true);
          App.renderAll();
          setTimeout(() => this.showDeathSummary(), 200);
          return;
        }
        if (res.openDivorceModal) {
          this.showDivorceModal(res.openDivorceModal.partnerId, res.openDivorceModal);
          return;
        }
        if (res.nextEvent) {
          this.showEvent(res.nextEvent);
          return;
        }
        this.close(true);
        App.renderAll();
        const msg = res.outcome || choice.outcome || '';
        if (msg) {
          App.toast(msg.slice(0, 88) + (msg.length > 88 ? '...' : ''), res.toastType || 'culture');
        }
      });
    });
  },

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

  // --------------------------------------------------------------------------
  // --------------------------------------------------------------------------
  // 4. MODAL HUBUNGAN (Keluarga, Rakan, Pasangan & Perkahwinan)
  // --------------------------------------------------------------------------
  showRelationships() {
    const s = GameState.current;
    GameState.ensureUpgradedState();
    const c = Utils.getCountry(s.countryId);
    const living = s.relationships.filter(r => r.alive);

    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const partnerList = living.filter(r => r.id === s.partnerId);
    const friendsList = living.filter(r => r.category === 'friend' && r.id !== s.partnerId);
    const familyList = living.filter(r => r.id !== s.partnerId && r.category !== 'friend' && r.category !== 'ex');

    let html = '<div class="action-list">';
    if (inPrison) {
      html += `
        <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;line-height:1.55;margin-bottom:8px;">
          🔒 <strong>Terputus Hubungan — Anda tidak dibenarkan berjumpa keluarga, rakan, atau pasangan sehingga hari dibebaskan.</strong><br/>
          Segala pertemuan, panggilan, pemberian hadiah dan tindakan luar dikunci sepenuhnya sepanjang tempoh tahanan.
        </div>
      `;
    }
    if (s.pregnancy && s.pregnancy.active) {
      html += `
        <div class="info-banner highlight" style="background:#fdf2f8;border-color:#fbcfe8;">
          🤰 <strong>Kehamilan Sedang Berlangsung!</strong> Bayi dijangka lahir apabila anda menekan <strong>+UMUR</strong> (usia ibu: ${s.pregnancy.motherAge} thn). Jaga kesihatan &amp; kurangkan stres!
        </div>
      `;
    }
    if (s.maritalStatus && !s.married) {
      html += `
        <div class="info-banner" style="background:#f8fafc;border-color:#cbd5e1;">
          🕊️ Status Perkahwinan Semasa: <strong>${Utils.escapeHtml(this._fmtMaritalStatus(s.maritalStatus))}</strong>
        </div>
      `;
    }
    if (s.age >= 7) {
      const friendSrc = s.age < 18 || s.education.stage === 'university' ? 'Sekolah / Kampus' : (s.job ? 'Tempat Kerja / Komuniti' : 'Komuniti');
      html += `
        <button class="action-item" id="btn-meet-friend" ${s.yearlyActions.meetFriend || inPrison ? 'disabled' : ''}>
          <span class="ai-icon">🤝</span>
          <span class="ai-content">
            <span class="ai-title">Kenali Rakan Baru (${friendSrc})</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Bina lingkaran sosial untuk sokongan emosi, rujukan kerja &amp; peluang'}</span>
          </span>
          <span class="ai-right">Kenali</span>
        </button>
      `;
    }

    const minLoveAge = 16;
    if (!s.partnerId && s.age >= minLoveAge) {
      html += `
        <button class="action-item" id="btn-find-love" ${inPrison ? 'disabled' : ''}>
          <span class="ai-icon">💘</span>
          <span class="ai-content">
            <span class="ai-title">Sesi Date (${s.city}, ${c.name} ${Utils.renderFlagHtml(c.id, c.flag)})</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Kenali calon pasangan baharu melalui Sesi Date'}</span>
          </span>
          <span class="ai-right">Sesi Date</span>
        </button>
      `;
    }
    if (s.partnerId && partnerList.length > 0) {
      html += `
        <button class="action-item" id="btn-cheat-partner" ${s.yearlyActions.cheatedThisYear || inPrison ? 'disabled' : ''}>
          <span class="ai-icon">💔</span>
          <span class="ai-content">
            <span class="ai-title">Curang dengan Orang Lain</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : (s.yearlyActions.cheatedThisYear ? 'Sudah bermain kayu tiga tahun ini' : 'Menjalin hubungan sulit di belakang pasangan')}</span>
          </span>
        </button>
      `;
    }
    if (s.age >= 21) {
      const adoptCost = Utils.usdToLocal(900, s.countryId);
      html += `
        <button class="action-item" id="btn-adopt-child" ${s.yearlyActions.adoptedChild || inPrison ? 'disabled' : ''}>
          <span class="ai-icon">🏡</span>
          <span class="ai-content">
            <span class="ai-title">Ambil Anak Angkat</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Beri rumah yang penyayang kepada anak angkat baru'}</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(adoptCost, s.countryId)}</span>
        </button>
      `;
    }
    if (s.age >= 18 && window.LegalInheritanceEngine) {
      html += `
        <button class="action-item" id="btn-open-wasiat-rel" ${inPrison ? 'disabled' : ''}>
          <span class="ai-icon">📜</span>
          <span class="ai-content">
            <span class="ai-title">Urus Wasiat &amp; Harta Pusaka</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : `Tetapkan Wasiat Sivil ${c.name} (Sama Rata / 1 Waris / Amal)`}</span>
          </span>
          <span class="ai-right">Wasiat</span>
        </button>
      `;
    }
    if (window.SecurityThreats) {
      SecurityThreats.ensureFields(s);
      const actThr = (s.threats || []).filter(x => x && !x.resolved).length;
      const bgExp = Boolean((s.bodyguard && s.bodyguard.active && s.bodyguard.yearsLeft === 1) || s.bodyguardReminder === 'expiring');
      const bgEnd = Boolean((!s.bodyguard || !s.bodyguard.active) && s.bodyguardReminder === 'expired');
      const bgBadge = bgEnd
        ? `<span class="cat-badge" style="background:#fee2e2;color:#991b1b;">🔴 Kontrak BG Tamat</span>`
        : bgExp
          ? `<span class="cat-badge" style="background:#fef3c7;color:#92400e;">⏳ BG Baki 1 Thn</span>`
          : '';
      html += `
        <button class="action-item" id="btn-open-security-hub">
          <span class="ai-icon">🛡️</span>
          <span class="ai-content">
            <span class="ai-title">Keselamatan &amp; Ancaman ${actThr > 0 ? `<span class="cat-badge" style="background:#fee2e2;color:#991b1b;">${actThr} Kes</span>` : ''} ${bgBadge}</span>
            <span class="ai-desc">Pengawal Peribadi (Bodyguard), Seni Pertahankan Diri, Siasatan &amp; Lapor Polis</span>
          </span>
          <span class="ai-right">${actThr > 0 ? '⚠️ Urus' : 'Buka'}</span>
        </button>
      `;
    }
    html += '</div>';

    const renderList = (items) => items.map(r => {
      const rc = Utils.getCountry(r.countryId);
      const isPartner = r.id === s.partnerId;
      const isChildItem = ['Anak Lelaki', 'Anak Perempuan', 'Son', 'Daughter'].includes(r.role);
      if (isChildItem && window.Relationships && Relationships.ensureChildEducationFields) {
        Relationships.ensureChildEducationFields(s, r);
      }
            const distLabel = r.countryId !== s.countryId ? ` • ${rc.flag} Luar Negara` : '';
      const adoptTag = isChildItem ? (r.isAdopted ? ' • <span class="cat-badge" style="background:#fef3c7;color:#92400e;font-size:10px;">Anak Angkat</span>' : ' • <span class="cat-badge synergy" style="font-size:10px;">Anak Kandung</span>') : '';
      const childSchoolTag = (isChildItem && r.schoolLabel)
        ? ` • 🏫 ${Utils.escapeHtml(r.schoolLabel)}${r.yearlySchoolFee > 0 ? ` (${Utils.formatMoney(r.yearlySchoolFee, s.countryId)}/thn)` : ''}`
        : '';
      const icon = isPartner ? (s.married ? '💍' : '💑')
        : r.category === 'friend' ? '🧑‍🤝‍🧑'
        : isChildItem ? '👶'
        : '👤';
      return `
        <button class="action-item rel-open-btn" data-rel-id="${r.id}">
          <span class="ai-icon">${icon}</span>
          <span class="ai-content">
            <span class="ai-title">${Utils.escapeHtml(r.name)} <small style="font-weight:600;color:#64748b;">(${r.role}, ${r.age})</small></span>
            <span class="ai-desc">Kepercayaan ${r.trust ?? 65}%${childSchoolTag}${adoptTag}${distLabel}</span>
            <div class="rel-meter">
              <div class="rel-meter-fill" style="width:${r.closeness}%;background:${Utils.getStatColor(r.closeness)}"></div>
            </div>
          </span>
          <span class="ai-right neutral">${r.closeness}%</span>
        </button>
      `;
    }).join('');

    const childRoles = ['Anak Lelaki', 'Anak Perempuan', 'Son', 'Daughter'];
    const ownChildrenList = familyList.filter(r => r && childRoles.includes(r.role) && !r.disowned);
    const disownedList = familyList.filter(r => r && (r.disowned || r.role === 'Anak (Dibuang)'));
    const originFamilyList = familyList.filter(r => r && !childRoles.includes(r.role) && !r.disowned && r.role !== 'Anak (Dibuang)');
    const ownFamilyList = [...partnerList, ...ownChildrenList];
    const socialAndOtherList = [...friendsList, ...disownedList];

    if (ownFamilyList.length > 0) {
      html += `<div class="section-heading">👨‍👩‍👧‍👦 Keluarga Sendiri (${ownFamilyList.length})</div><div class="action-list">${renderList(ownFamilyList)}</div>`;
    }

    html += `<div class="section-heading">🏡 Keluarga Asal &amp; Adik-Beradik (${originFamilyList.length})</div>`;
    if (originFamilyList.length > 0) {
      html += `<div class="action-list">${renderList(originFamilyList)}</div>`;
    } else {
      html += `<div class="info-banner">Tiada ahli keluarga asal yang masih hidup.</div>`;
    }

    html += `<div class="section-heading">🤝 Rakan &amp; Kenalan / Bekas Pasangan (${socialAndOtherList.length})</div>`;
    if (socialAndOtherList.length > 0) {
      html += `<div class="action-list">${renderList(socialAndOtherList)}</div>`;
    } else {
      html += `<div class="info-banner">Belum ada rakan rapat. Tekan "Kenali Rakan Baru" untuk mula membina lingkaran sosial anda!</div>`;
    }

    const deceasedList = Array.isArray(s.deceasedHistory) ? s.deceasedHistory : [];
    if (deceasedList.length > 0) {
      html += `<div class="section-heading">🕊️ Dalam Kenangan / Sejarah Kematian (${deceasedList.length})</div>`;
      html += `<div class="action-list">${deceasedList.map(d => `
        <div class="info-banner" style="margin-bottom:6px;">
          <strong>🕊️ ${Utils.escapeHtml(d.name)}</strong> <small style="color:#64748b;">(${Utils.escapeHtml(d.role)} • Umur ${d.age} thn)</small><br/>
          <small style="color:#475569;">Punca: ${Utils.escapeHtml(d.cause)} • Tahun ${d.year} (Umur anda: ${d.playerAge} thn)</small>
        </div>
      `).join('')}</div>`;
    }

    this.open({
      icon: '❤️',
      title: 'Hubungan & Sosial',
      subtitle: 'Keluarga, Rakan, Cinta & Perkahwinan',
      bodyHtml: html
    });

    const cheatBtn = document.getElementById('btn-cheat-partner');
    if (cheatBtn) {
      cheatBtn.addEventListener('click', () => {
        const res = Relationships.attemptCheat();
        if (res.confrontation) {
          this.showCheatConfrontationModal(res.confrontation);
          return;
        }
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showRelationships();
      });
    }

    const wasiatRelBtn = document.getElementById('btn-open-wasiat-rel');
    if (wasiatRelBtn) {
      wasiatRelBtn.addEventListener('click', () => this.showWasiatModal(() => this.showRelationships()));
    }
    const secHubBtn = document.getElementById('btn-open-security-hub');
    if (secHubBtn) {
      secHubBtn.addEventListener('click', () => this.showSecurityThreatsModal(() => this.showRelationships()));
    }

    const friendBtn = document.getElementById('btn-meet-friend');
    if (friendBtn) {
      friendBtn.addEventListener('click', () => {
        const res = Sim.meetFriend('auto');
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showRelationships();
      });
    }

    const loveBtn = document.getElementById('btn-find-love');
    if (loveBtn) {
      loveBtn.addEventListener('click', () => {
        if (window.ModeModals && ModeModals.showSocialHub) {
          ModeModals.showSocialHub('dating');
          return;
        }
        const res = Sim.meetLocalDate();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        if (res.followUpEvent) {
          this.showEvent(res.followUpEvent);
        } else {
          this.showRelationships();
        }
      });
    }

    const adoptBtn = document.getElementById('btn-adopt-child');
    if (adoptBtn) {
      adoptBtn.addEventListener('click', () => {
        const res = Sim.adoptChild();
        if (res.openBabyNamingModal) {
          this.showBabyNamingModal(res.openBabyNamingModal, () => this.showRelationships());
          return;
        }
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showRelationships();
      });
    }

    document.querySelectorAll('.rel-open-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showRelationDetail(btn.dataset.relId));
    });
  },

  showRelationDetail(relId) {
    const s = GameState.current;
    GameState.ensureUpgradedState();
    const rel = s.relationships.find(r => r.id === relId);
    if (!rel) return;

    const isPartner = rel.id === s.partnerId;
    const isParent = ['Ibu', 'Ayah', 'Mother', 'Father'].includes(rel.role);
    const isSibling = /Abang|Kakak|Adik|Sibling/i.test(rel.role || '');
    const isFriend = rel.category === 'friend';
    const canAskMoney = s.age >= 6 && (isParent || isPartner || isSibling || isFriend);
    const askedMoneyThisYear = Boolean(s.yearlyActions[`rel_${rel.id}_ask_money`]);
    const canStealMoney = s.age >= 7 && (isParent || isPartner || isSibling || isFriend);
    const stoleMoneyThisYear = Array.isArray(s.stoleMoneyIdsThisYear) && s.stoleMoneyIdsThisYear.includes(rel.id);
    const childIsAlive = (rel.alive !== false && rel.isAlive !== false);
    const isChild = (window.Relationships && typeof Relationships.isChildRelation === 'function')
      ? Relationships.isChildRelation(rel)
      : (['Anak Lelaki', 'Anak Perempuan', 'Anak Angkat', 'Anak Tiri', 'Son', 'Daughter', 'Adopted Son', 'Adopted Daughter', 'Anak (Dibuang)'].includes(rel.role) || Boolean(rel.isAdopted || rel.isStepChild || rel.disowned));
    if (isChild && childIsAlive && window.Relationships && Relationships.ensureChildEducationFields) {
      Relationships.ensureChildEducationFields(s, rel);
    }
    const isMinorChild = isChild && childIsAlive && (Number(rel.age) || 0) < 18;
    const longDist = rel.countryId !== s.countryId;
    const rc = Utils.getCountry(rel.countryId);

    const stageLabel = isPartner
      ? (s.married ? 'Berkahwin' : rel.stage === 'engaged' ? 'Bertunang' : rel.stage === 'cohabiting' ? 'Tinggal Bersama' : 'Sesi Date')
      : (rel.origin || rel.role);

    const trustVal = rel.trust ?? 65;
    const hasPrenupBadge = (isPartner && s.married && s.marriageMeta && s.marriageMeta.hasPrenup)
      ? ' • 🛡️ Dilindungi Prenup'
      : '';

    const parentCountUsed = s.yearlyActions[`parent_cnt_${rel.id}`] || 0;
    const eduMeta = (isMinorChild && window.Relationships && Relationships.getChildEduActionMeta)
      ? Relationships.getChildEduActionMeta(rel.age)
      : { icon: '📚', title: 'Kelas Tuisyen Tambahan (Pilihan)', desc: 'Tuisyen sampingan luar waktu sekolah', costUsd: 110 };
    const eduCost = Utils.usdToLocal(eduMeta.costUsd || 110, s.countryId);
    const healthCost = Utils.usdToLocal(120, s.countryId);

    const childSchoolFeeText = (rel.yearlySchoolFee || 0) > 0
      ? `${Utils.formatMoney(rel.yearlySchoolFee, s.countryId)}/thn`
      : 'Percuma';

    const eduLevelLabels = {
      phd: 'PhD',
      master: 'Sarjana',
      bachelor: 'Ijazah Sarjana Muda',
      diploma: 'Diploma',
      high_school: 'Tamat Sekolah Menengah'
    };
    const adultHighestEdu = eduLevelLabels[rel.education] || '';
    const rawLabel = String(rel.schoolLabel || '').trim();
    const cleanJob = String(rel.job || '').trim();
    const isGenericJob = !cleanJob || /^(belia\s*\/\s*bekerja|bekerja|dewasa\s*\/\s*bekerja)$/i.test(cleanJob);
    const isStaleSchoolLabel = /smk|sbp|mrsm|sekolah rendah|sekolah menengah|tadika/i.test(rawLabel);
    const adultStatusText = !childIsAlive
      ? (rawLabel || (!isGenericJob ? cleanJob : 'Meninggal Dunia'))
      : (rel.uniEnrolled && (Number(rel.uniYearsLeft) || 0) > 0)
        ? `Pelajar Universiti${rel.major ? ` — ${rel.major}` : ''}`
        : ((Number(rel.age) || 0) >= 60 || rel.schoolStage === 'retired')
          ? 'Pesara'
          : !isGenericJob
            ? `Bekerja — ${cleanJob}`
            : (cleanJob ? 'Bekerja' : (!isStaleSchoolLabel && rawLabel ? rawLabel : 'Mencari Kerja'));

    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const childUpbringingHtml = isMinorChild ? `
      <div class="info-banner ${rel.isDelinquent ? '' : 'highlight'}" style="${rel.isDelinquent ? 'background:#fef2f2;border-color:#fecaca;' : ''}line-height:1.6;">
        <strong>👶 Perkembangan &amp; Persekolahan Anak (Umur ${rel.age}/17)</strong>
        ${rel.isDelinquent ? ' <span class="cat-badge" style="background:#dc2626;color:#fff;">⚠️ DELINKUEN</span>' : ''}<br/>
        🏫 Sekolah Semasa: <strong>${Utils.escapeHtml(rel.schoolLabel || 'Belum Bersekolah')}</strong> (Yuran: <strong>${childSchoolFeeText}</strong>)<br/>
        🧠 Kepintaran: <strong>${(rel.stats && rel.stats.smarts) ?? 65}%</strong> • 📚 Penjagaan Pendidikan: <strong>${rel.educationCare ?? 65}%</strong><br/>
        🩺 Penjagaan Kesihatan: <strong>${rel.healthCare ?? 75}%</strong> (Kesihatan: ${(rel.stats && rel.stats.health) ?? 80}%)<br/>
        🌟 Akhlak &amp; Moral: <strong>${rel.morals ?? 70}%</strong> • 🔥 Pemberontakan: <strong style="color:${(rel.rebelliousness ?? 10) > 65 ? '#dc2626' : 'inherit'};">${rel.rebelliousness ?? 10}%</strong><br/>
        <small style="opacity:0.8;">Tindakan keibubapaan tahun ini: <strong>${parentCountUsed}/3</strong></small>
      </div>
      ${(!inPrison && childIsAlive && rel.age < 18) ? `
      <div class="section-heading">👨‍👩‍👧 Persekolahan &amp; Tindakan Keibubapaan (${parentCountUsed}/3 Tahun Ini)</div>
      <div class="action-list" style="margin-bottom:10px;">
        ${(childIsAlive && rel.age >= 4 && rel.age <= 17) ? `
          <button class="action-item" id="btn-change-child-school" style="background:#eff6ff;border-color:#93c5fd;">
            <span class="ai-icon">🏫</span>
            <span class="ai-content">
              <span class="ai-title">${rel.age <= 6 ? 'Daftar / Tukar Tadika & Prasekolah' : 'Tukar Pilihan Sekolah Anak'}</span>
              <span class="ai-desc">Semasa: ${Utils.escapeHtml(rel.schoolLabel || 'Belum Daftar')} (${childSchoolFeeText})</span>
            </span>
            <span class="ai-right" style="color:#1d4ed8;">Pilih →</span>
          </button>
        ` : ''}
        <button class="action-item parent-act-btn" data-pact="education" ${parentCountUsed >= 3 || s.yearlyActions[`parent_${rel.id}_education`] ? 'disabled' : ''}>
          <span class="ai-icon">${eduMeta.icon}</span>
          <span class="ai-content">
            <span class="ai-title">${Utils.escapeHtml(eduMeta.title)}</span>
            <span class="ai-desc">${Utils.escapeHtml(eduMeta.desc)}</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(eduCost, s.countryId)}</span>
        </button>
        <button class="action-item parent-act-btn" data-pact="health" ${parentCountUsed >= 3 || s.yearlyActions[`parent_${rel.id}_health`] ? 'disabled' : ''}>
          <span class="ai-icon">🩺</span>
          <span class="ai-content">
            <span class="ai-title">Jaga Kesihatan / Rawatan</span>
            <span class="ai-desc">Tingkatkan Kesihatan anak &amp; kurangkan risiko sakit tenat</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(healthCost, s.countryId)}</span>
        </button>
        <button class="action-item parent-act-btn" data-pact="morals" ${parentCountUsed >= 3 || s.yearlyActions[`parent_${rel.id}_morals`] ? 'disabled' : ''}>
          <span class="ai-icon">🌟</span>
          <span class="ai-content">
            <span class="ai-title">Didikan Akhlak &amp; Moral</span>
            <span class="ai-desc">Bentuk akhlak mulia &amp; turunkan tahap pemberontakan</span>
          </span>
          <span class="ai-right">Percuma</span>
        </button>
        <button class="action-item parent-act-btn" data-pact="quality_time" ${parentCountUsed >= 3 || s.yearlyActions[`parent_${rel.id}_quality_time`] ? 'disabled' : ''}>
          <span class="ai-icon">🎡</span>
          <span class="ai-content">
            <span class="ai-title">Luangkan Masa Bersama Anak</span>
            <span class="ai-desc">Eratkan kasih sayang &amp; tingkatkan kegembiraan keluarga</span>
          </span>
          <span class="ai-right">Percuma</span>
        </button>
      </div>
      ` : ''}
    ` : (isChild && (Number(rel.age) >= 18 || !childIsAlive) ? `
      <div class="info-banner highlight" style="line-height:1.6;">
        <strong>🎓 Status Pengajian &amp; Kerjaya</strong><br/>
        Status: <strong>${Utils.escapeHtml(adultStatusText)}</strong><br/>
        ${adultHighestEdu ? `Kelayakan Tertinggi: <strong>${Utils.escapeHtml(adultHighestEdu)}</strong><br/>` : ''}
        ${rel.university ? `Institusi: <strong>${Utils.escapeHtml(rel.university)}</strong> • Bidang: <strong>${Utils.escapeHtml(rel.major || '-')}</strong><br/>` : ''}
        ${typeof rel.currentCgpa === 'number' ? `PNGK Semasa: <strong>${rel.currentCgpa.toFixed(2)}</strong>${rel.uniEnrolled ? ` • Baki Pengajian: <strong>${rel.uniYearsLeft} tahun</strong>` : ''}<br/>` : ''}
        🧠 Kepintaran: <strong>${(rel.stats && rel.stats.smarts) ?? 70}%</strong> • ❤️ Kesihatan: <strong>${(rel.stats && rel.stats.health) ?? 80}%</strong>
      </div>
    ` : '');

    const html = `
      <div class="info-banner">
        <strong>${Utils.escapeHtml(rel.name)}</strong> (${rel.role}, Umur ${rel.age})<br/>
        Status: <strong>${stageLabel}${hasPrenupBadge}</strong><br/>
        Kemesraan: <strong>${rel.closeness}%</strong> • Kepercayaan: <strong>${trustVal}%</strong> • Keserasian: <strong>${rel.compatibility ?? 75}%</strong><br/>
        ${isPartner ? `
          <div style="margin-top:6px;">
            <small style="opacity:0.8;">🤝 Tahap Kepercayaan (${trustVal}%)${trustVal < 30 ? ' — ⚠️ Risiko Cerai!' : ''}</small>
            <div class="rel-meter" style="margin-top:3px;">
              <div class="rel-meter-fill" style="width:${trustVal}%;background:${Utils.getStatColor(trustVal)}"></div>
            </div>
          </div>
        ` : ''}
        Lokasi: ${rc.flag} ${rc.name}${(!isChild && rel.job) ? ` • ${Utils.escapeHtml(rel.job)}` : ''}
      </div>
      ${inPrison ? `
        <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;line-height:1.55;">
          🔒 <strong>Terputus Hubungan — Anda tidak dibenarkan berjumpa keluarga, rakan, atau pasangan sehingga hari dibebaskan.</strong>
        </div>
      ` : ''}
      ${isPartner && s.pregnancy && s.pregnancy.active ? `
        <div class="info-banner" style="background:#fdf2f8;border-color:#fbcfe8;">
          🤰 <strong>Sedang Hamil:</strong> Cahaya mata dijangka lahir tahun hadapan!
        </div>
      ` : ''}
      ${isPartner && s.infertilityDiagnosed ? `
        <div class="info-banner" style="background:#fff7ed;border-color:#fdba74;">
          🩺 <strong>Nota Kesuburan:</strong> Diagnosis ketidaksuburan telah direkodkan. Anda boleh memilih <strong>Ambil Anak Angkat</strong> di tab Hubungan sebagai alternatif.
        </div>
      ` : ''}
      ${childUpbringingHtml}
      
      <div class="action-list">
        <button class="action-item rel-act-btn" data-act="spend_time" ${inPrison ? 'disabled' : ''}>
          <span class="ai-icon">${longDist ? '📱' : '☕'}</span>
          <span class="ai-content">
            <span class="ai-title">${longDist ? 'Panggilan Video & Tanya Khabar' : (isPartner && !s.married ? 'Sesi Date' : 'Luangkan Masa Bersama')}</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Luangkan masa berkualiti bersama'}</span>
          </span>
          <span class="ai-right">Percuma</span>
        </button>
        <button class="action-item rel-act-btn" data-act="gift" ${inPrison ? 'disabled' : ''}>
          <span class="ai-icon">🎁</span>
          <span class="ai-content">
            <span class="ai-title">Beri Hadiah Istimewa</span>
            <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Berikan hadiah sebagai tanda ingatan'}</span>
          </span>
          <span class="ai-right cost">${Utils.formatMoney(Utils.usdToLocal(45, s.countryId), s.countryId)}</span>
        </button>
        ${canAskMoney ? `
          <button class="action-item rel-act-btn" data-act="ask_money" ${askedMoneyThisYear || inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💸</span>
            <span class="ai-content">
              <span class="ai-title">Minta Duit</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : (askedMoneyThisYear ? 'Sudah meminta bantuan wang tahun ini' : 'Cuba minta bantuan wang tunai')}</span>
            </span>
          </button>
        ` : ''}
        ${canStealMoney ? `
          <button class="action-item rel-act-btn" data-act="steal_money" ${stoleMoneyThisYear || inPrison ? 'disabled' : ''}>
            <span class="ai-icon">🕵️</span>
            <span class="ai-content">
              <span class="ai-title">Curi Duit</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : (stoleMoneyThisYear ? 'Sudah mencuba mencuri wang daripadanya tahun ini' : 'Cuba ambil wang tunai secara senyap-senyap')}</span>
            </span>
          </button>
        ` : ''}

        ${isFriend && s.age >= 18 ? `
          <button class="action-item rel-act-btn" data-act="ask_referral" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💼</span>
            <span class="ai-content">
              <span class="ai-title">Minta Rujukan Kerja / Peluang Projek</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Perlukan Kemesraan 70%+ &amp; Kepercayaan 70%+'}</span>
            </span>
            <span class="ai-right">Minta</span>
          </button>
        ` : ''}

        ${isFriend && s.age >= 6 ? `
          <button class="action-item rel-act-btn" data-act="cut_ties" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💔</span>
            <span class="ai-content">
              <span class="ai-title">Putus Kawan</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Tamatkan persahabatan ini secara muktamad'}</span>
            </span>
          </button>
        ` : ''}

        ${isPartner && !s.married && rel.stage !== 'cohabiting' ? `
          <button class="action-item rel-act-btn" data-act="cohabit" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">🏠</span>
            <span class="ai-content">
              <span class="ai-title">Tinggal Bersama</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Tinggal sebumbung bersama pasangan (perlu kemesraan 65%+)'}</span>
            </span>
            <span class="ai-right">Percuma</span>
          </button>
        ` : ''}

        ${(['Anak Lelaki', 'Anak Perempuan', 'Anak Angkat', 'Son', 'Daughter', 'Adopted Son', 'Adopted Daughter', 'Anak (Dibuang)'].includes(rel.role) || rel.disowned) ? `
          <div style="margin:6px 0 4px;">
            <span class="cat-badge ${rel.isAdopted ? '' : 'synergy'}" style="${rel.isAdopted ? 'background:#fef3c7;color:#92400e;' : ''}">${rel.isAdopted ? 'Anak Angkat' : 'Anak Kandung'}</span>
            ${(rel.disowned || rel.role === 'Anak (Dibuang)') ? '<span class="cat-badge" style="background:#fee2e2;color:#991b1b;margin-left:4px;">Dibuang Keluarga</span>' : ''}
          </div>
          ${window.SecurityThreats ? `
            <button class="action-item" id="btn-rel-disown-child" ${(rel.disowned || rel.role === 'Anak (Dibuang)') ? 'disabled' : ''}>
              <span class="ai-icon">🚫</span>
              <span class="ai-content">
                <span class="ai-title">${(rel.disowned || rel.role === 'Anak (Dibuang)') ? 'Dibuang Keluarga' : 'Buang Anak'}</span>
                <span class="ai-desc">${(rel.disowned || rel.role === 'Anak (Dibuang)') ? 'Anak ini telah digugurkan hak warisan &amp; terputus hubungan.' : 'Gugurkan hak warisan/wasiat peribadi dan putuskan hubungan keluarga.'}</span>
              </span>
              <span class="ai-right cost">${(rel.disowned || rel.role === 'Anak (Dibuang)') ? 'Dibuang' : 'Putus'}</span>
            </button>
            ${((rel.disowned || rel.role === 'Anak (Dibuang)') && rel.alive !== false) ? (() => {
              const overAge = (rel.age || 0) > 30;
              const triedThisYear = !overAge && rel.lastReconcileAttemptAge === s.age;
              const disabled = overAge || triedThisYear;
              const title = overAge
                ? '🔒 Tidak Boleh Diambil Semula (Umur &gt; 30)'
                : triedThisYear
                  ? '✓ Sudah Dipujuk Tahun Ini'
                  : '🤝 Pujuk &amp; Ambil Semula';
              const desc = overAge
                ? 'Had umur maksimum 30 tahun telah dilepasi.'
                : triedThisYear
                  ? 'Anda sudah cuba memujuk anak ini tahun ini. Cuba lagi tahun hadapan.'
                  : 'Ajak anak ini kembali ke pangkuan keluarga (terhad sehingga umur 30 tahun — anak berhak menerima atau menolak).';
              const right = overAge ? 'Terkunci' : triedThisYear ? 'Tahun Depan' : 'Pujuk';
              return `
                <button class="action-item ${disabled ? 'act-done-card' : ''}" id="btn-rel-reconcile-child" ${disabled ? 'disabled' : ''}>
                  <span class="ai-icon">${overAge ? '🔒' : '🤝'}</span>
                  <span class="ai-content">
                    <span class="ai-title">${title}</span>
                    <span class="ai-desc">${desc}</span>
                  </span>
                  <span class="ai-right ${disabled ? '' : 'free'}">${right}</span>
                </button>
              `;
            })() : ''}
          ` : ''}
        ` : ''}

        ${rel.isRoyal ? `
          <div style="margin:6px 0 4px;">
            <span class="cat-badge" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;">👑 Kerabat Diraja${rel.royalRank ? ` • ${Utils.escapeHtml(rel.royalRank)}` : ''}</span>
          </div>
        ` : ''}

        ${(isPartner && !s.married && window.Relationships && Relationships.getRingPrice) ? `
          <button class="action-item" id="btn-rel-buy-ring" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💍</span>
            <span class="ai-content">
              <span class="ai-title">Beli Cincin Rasmi (Dimiliki: ${s.ringCount || 0})</span>
              <span class="ai-desc">Diperlukan sebelum bertunang atau berkahwin secara formal.</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(Relationships.getRingPrice(s), s.countryId)}</span>
          </button>
          <button class="action-item rel-act-btn ${rel.isRoyal ? 'act-done-card' : ''}" data-act="elope" ${(inPrison || rel.isRoyal) ? 'disabled' : ''}>
            <span class="ai-icon">${rel.isRoyal ? '👑' : '🏃'}</span>
            <span class="ai-content">
              <span class="ai-title">${rel.isRoyal ? 'Kahwin Lompat (Disekat)' : 'Kahwin Lompat'}</span>
              <span class="ai-desc">${rel.isRoyal ? 'Protokol istana mewajibkan perkahwinan rasmi dengan cincin.' : 'Ajak berkahwin terus tanpa cincin atau majlis besar.'}</span>
            </span>
            <span class="ai-right">${rel.isRoyal ? 'Protokol' : 'Percuma'}</span>
          </button>
        ` : ''}

        ${isPartner && !s.married && rel.stage !== 'engaged' ? `
          <button class="action-item rel-act-btn" data-act="engage" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💐</span>
            <span class="ai-content">
              <span class="ai-title">Bertunang</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Langkah rasmi menuju perkahwinan (perlu kemesraan 60%+)'}</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(Utils.usdToLocal(350, s.countryId), s.countryId)}</span>
          </button>
        ` : ''}

        ${isPartner && !s.married ? `
          <button class="action-item rel-act-btn" data-act="propose" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💍</span>
            <span class="ai-content">
              <span class="ai-title">Lamar &amp; Majlis Perkahwinan</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Sah bergelar suami isteri (perlu kemesraan 70%+)'}</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(Utils.usdToLocal(1800, s.countryId), s.countryId)}</span>
          </button>
        ` : ''}

        ${isPartner && s.married ? `
          <button class="action-item rel-act-btn" data-act="family_trip" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">✈️</span>
            <span class="ai-content">
              <span class="ai-title">Percutian Harmoni Rumah Tangga</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Luangkan masa bercuti bersama pasangan'}</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(Utils.usdToLocal(450, s.countryId), s.countryId)}</span>
          </button>
        ` : ''}

        ${isPartner && s.age >= 18 ? `
          <button class="action-item rel-act-btn" data-act="have_kid" ${!s.married || inPrison ? 'disabled' : ''}>
            <span class="ai-icon">👶</span>
            <span class="ai-content">
              <span class="ai-title">Timang Cahaya Mata</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : (!s.married ? 'Perlu berkahwin terlebih dahulu' : `Anak akan lahir di ${Utils.getCountry(s.countryId).name} ${Utils.getCountry(s.countryId).flag}`)}</span>
            </span>
            <span class="ai-right">${!s.married ? '🔒 Kunci' : 'Rancang'}</span>
          </button>
        ` : ''}

        ${isPartner ? `
          <button class="action-item rel-act-btn" data-act="breakup" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">💔</span>
            <span class="ai-content">
              <span class="ai-title">${s.married ? 'Cerai' : 'Putus Pasangan'}</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Bawa haluan masing-masing'}</span>
            </span>
          </button>
        ` : ''}
        ${isChild && rel.alive ? `
          <button class="action-item" id="btn-switch-to-child" style="background:#f5f3ff;border-color:#c4b5fd;" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">🔄</span>
            <span class="ai-content">
              <span class="ai-title">Teruskan Sebagai Anak Ini</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : `Serah legasi semasa hidup — kawalan berpindah ke Gen ${(s.generation || 1) + 1} sambil anda kekal hidup sebagai NPC`}</span>
            </span>
            <span class="ai-right" style="color:#6d28d9;">Tukar →</span>
          </button>
        ` : ''}
      </div>
      <button class="ghost-btn" id="rel-back-btn">← Kembali ke Hubungan</button>
    `;

    this.open({
      icon: isPartner ? (s.married ? '💍' : '💑') : isFriend ? '🧑‍🤝‍🧑' : '👤',
      title: rel.name,
      subtitle: `${rel.role} • ${rc.flag} ${rc.name}`,
      bodyHtml: html
    });

    const changeSchoolBtn = document.getElementById('btn-change-child-school');
    if (changeSchoolBtn) {
      changeSchoolBtn.addEventListener('click', () => {
        this.showChildSchoolSelectionModal(relId, () => this.showRelationDetail(relId), false);
      });
    }

    const switchBtn = document.getElementById('btn-switch-to-child');
    if (switchBtn) {
      switchBtn.addEventListener('click', () => this.showSwitchToChildModal(relId));
    }

    const buyRingBtn = document.getElementById('btn-rel-buy-ring');
    if (buyRingBtn) buyRingBtn.addEventListener('click', () => {
      const r = Relationships.buyRing(s);
      App.toast(r.msg, r.ok ? 'success' : 'error');
      App.renderAll();
      this.showRelDetail(rel.id);
    });
    const disownBtn = document.getElementById('btn-rel-disown-child');
    if (disownBtn) disownBtn.addEventListener('click', () => {
      if (!confirm(`Pasti mahu membuang ${rel.name} daripada keluarga? Hubungan kekeluargaan akan diputuskan dan hak warisan akan digugurkan.`)) return;
      const r = SecurityThreats.disownChild(s, rel.id);
      App.toast(r.msg, r.ok ? 'warning' : 'error');
      App.renderAll();
      if (r.ok && s.lastFamilyLetter && !s.lastFamilyLetter.seen) {
        this.showFamilyLetterModal(() => this.showRelDetail(rel.id));
        return;
      }
      this.showRelDetail(rel.id);
    });
    const reconcileBtn = document.getElementById('btn-rel-reconcile-child');
    if (reconcileBtn && window.SecurityThreats && SecurityThreats.reconcileDisownedChild) {
      reconcileBtn.addEventListener('click', () => {
        const r = SecurityThreats.reconcileDisownedChild(s, rel.id);
        App.toast(r.message || r.msg, r.ok && r.accepted ? 'success' : (r.ok ? 'warning' : 'error'));
        App.renderAll();
        if (r.ok && s.lastFamilyLetter && !s.lastFamilyLetter.seen) {
          this.showFamilyLetterModal(() => this.showRelDetail(rel.id));
          return;
        }
        this.showRelDetail(rel.id);
      });
    }

    document.querySelectorAll('.rel-act-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'propose' && window.LegalInheritanceEngine) {
          this.showCivilMarriagePrenupModal(relId);
          return;
        }
        const res = Sim.interactRelation(relId, act);
        if (res.openDivorceModal) {
          this.showDivorceModal(res.openDivorceModal.partnerId, res.openDivorceModal);
          return;
        }
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        if (res.followUpEvent) {
          this.showEvent(res.followUpEvent);
        } else if (act === 'breakup' || act === 'cut_ties' || res.brokeUp || res.weddingCancelled) {
          this.showRelationships();
        } else {
          this.showRelationDetail(relId);
        }
      });
    });

    document.querySelectorAll('.parent-act-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Sim.parentChild(relId, btn.dataset.pact);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showRelationDetail(relId);
      });
    });

    document.getElementById('rel-back-btn').addEventListener('click', () => this.showRelationships());
  },

  showCheatConfrontationModal(info) {
    const titleText = info.wasMarried ? 'Konfrontasi Curang!' : 'Kantoi Curang!';
    const descText = `${info.partnerName} menemui bukti anda curang dengan orang lain dan kini bersemuka dengan anda dalam keadaan marah. Apa tindakan anda?`;

    this.open({
      icon: '💔',
      title: titleText,
      subtitle: `Bersemuka dengan ${info.partnerName}`,
      locked: true,
      bodyHtml: `
        <div class="event-text">${Utils.escapeHtml(descText)}</div>
        <div class="action-list">
          <button class="choice-btn cheat-choice-btn" data-choice="lie" style="white-space:normal;text-align:left;">
            <span class="choice-title">🤥 Tipu &amp; Berdalih</span>
          </button>
          <button class="choice-btn cheat-choice-btn" data-choice="apologize" style="white-space:normal;text-align:left;">
            <span class="choice-title">😔 Mengaku &amp; Minta Maaf</span>
          </button>
          <button class="choice-btn cheat-choice-btn" data-choice="breakup" style="white-space:normal;text-align:left;">
            <span class="choice-title">🚪 Mengaku &amp; Putus Terus</span>
          </button>
        </div>
      `
    });

    document.querySelectorAll('#modal-body .cheat-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Relationships.resolveCheatConfrontation(info.partnerId, btn.dataset.choice);
        this.close(true);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showRelationships();
      });
    });
  },

  // --------------------------------------------------------------------------
  // 4A-SCH. MODAL PENDAFTARAN SEKOLAH ANAK (UMUR 4–6 TADIKA, 7 RENDAH, 13 MENENGAH)
  // --------------------------------------------------------------------------
  showChildSchoolSelectionModal(childId, onDone = null, isMilestonePrompt = true) {
    const s = GameState.current;
    if (!s || !s.alive) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const child = (s.relationships || []).find(r => r.id === childId && r.alive);
    if (!child || !window.Relationships) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    Relationships.ensureChildEducationFields(s, child);
    const stage = Relationships.getSchoolStageForAge(child.age);
    const options = Relationships.getSchoolOptionsForStage(stage, child);
    const stageName = stage === 'tadika'
      ? 'Tadika / Prasekolah (Umur 4–6)'
      : stage === 'primary'
      ? 'Sekolah Rendah (Umur 7–12)'
      : 'Sekolah Menengah (Umur 13–17)';
    const smarts = (child.stats && child.stats.smarts) ?? 65;

    this.open({
      icon: '🏫',
      title: '🏫 Pendaftaran Sekolah Anak',
      subtitle: `${child.name} (Umur ${child.age} tahun) • ${stageName}`,
      locked: Boolean(isMilestonePrompt),
      bodyHtml: `
        <div class="info-banner highlight" style="line-height:1.6;">
          <strong>👧👦 ${Utils.escapeHtml(child.name)}</strong> kini memasuki peringkat <strong>${stageName}</strong>!<br/>
          🧠 Kepintaran Semasa: <strong>${smarts}%</strong> • 🌟 Akhlak: <strong>${child.morals ?? 70}%</strong><br/>
          <small style="opacity:0.85;">Pilih aliran sekolah untuk anak anda. Yuran sekolah akan ditolak secara automatik setiap tahun semasa +UMUR.</small>
        </div>
        <div class="action-list">
          ${options.map(opt => {
            const feeLocal = opt.feeUsd > 0 ? Utils.usdToLocal(opt.feeUsd, s.countryId) : 0;
            const feeLabel = feeLocal > 0 ? `${Utils.formatMoney(feeLocal, s.countryId)}/thn` : 'PERCUMA';
            const isCurrent = child.schoolType === opt.id;
            return `
              <button type="button" class="action-item child-school-opt-btn ${isCurrent ? 'highlight' : ''}" data-school-id="${opt.id}" ${opt.locked ? 'disabled' : ''}>
                <span class="ai-icon">${opt.icon}</span>
                <span class="ai-content">
                  <span class="ai-title">${Utils.escapeHtml(opt.label)} ${isCurrent ? '✓' : ''}</span>
                  <span class="ai-desc">${Utils.escapeHtml(opt.desc)}${opt.lockReason ? `<br/><strong style="color:#dc2626;">🔒 ${Utils.escapeHtml(opt.lockReason)}</strong>` : ''}</span>
                </span>
                <span class="ai-right ${feeLocal > 0 ? 'cost' : ''}">${feeLabel}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${!isMilestonePrompt ? `<button type="button" class="ghost-btn" id="btn-school-cancel" style="margin-top:8px;">← Kembali</button>` : ''}
      `
    });

    document.querySelectorAll('.child-school-opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Relationships.enrollChildSchool(childId, btn.dataset.schoolId);
        if (!res.ok) {
          App.toast(res.msg, 'error');
          return;
        }
        this.close(true);
        App.renderAll();
        App.toast(res.msg, 'success');
        if (typeof onDone === 'function') onDone(res);
      });
    });

    const cancelBtn = document.getElementById('btn-school-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (typeof onDone === 'function') onDone();
        else this.close(true);
      });
    }
  },

  // --------------------------------------------------------------------------
  // 4A-UNI. MODAL PILIHAN UNIVERSITI ANAK PADA UMUR 18 TAHUN
  // --------------------------------------------------------------------------
  showChildUniversityModal(childId, onDone = null) {
    const s = GameState.current;
    if (!s || !s.alive) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const child = (s.relationships || []).find(r => r.id === childId && r.alive);
    if (!child || !window.Relationships) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const pref = child._uniPref || Relationships.generateChildUniPreference(s, child);
    child._uniPref = pref;
    const smarts = (child.stats && child.stats.smarts) ?? 65;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);

    this.open({
      icon: '🎓',
      title: `🎓 Masa Depan & Universiti ${child.name}`,
      subtitle: `${child.name} (Umur 18 Tahun) • Tamat Sekolah Menengah`,
      locked: true,
      bodyHtml: `
        <div class="info-banner highlight" style="line-height:1.65;">
          <strong>🎓 Hasrat &amp; Pilihan Pengajian ${Utils.escapeHtml(child.name)}</strong><br/>
          🧠 Kepintaran: <strong>${smarts}%</strong> • 🌟 Akhlak: <strong>${child.morals ?? 70}%</strong> • 🔥 Pemberontakan: <strong>${child.rebelliousness ?? 10}%</strong><br/>
          Bidang Pilihan Anak: <strong>${Utils.escapeHtml(pref.major.label)}</strong> (${pref.major.years} tahun)<br/>
          Institusi Sasaran: <strong>${pref.tier.icon} ${Utils.escapeHtml(pref.tier.label)}</strong><br/>
          Anggaran Yuran: <strong>${fmt(pref.yearlyFeeLocal)}/thn</strong> (Jumlah: ${fmt(pref.totalFeeLocal)})
        </div>

        <div class="section-heading">Pilih Keputusan Anda Sebagai Ibu Bapa</div>
        <div class="action-list">
          <button type="button" class="action-item child-uni-choice-btn" data-decision="sponsor_full">
            <span class="ai-icon">💰</span>
            <span class="ai-content">
              <span class="ai-title">Taja Sepenuhnya</span>
              <span class="ai-desc">Bayar yuran tahunan di ${Utils.escapeHtml(pref.tier.short)} (${Utils.escapeHtml(pref.major.label)})</span>
            </span>
            <span class="ai-right cost">${fmt(pref.yearlyFeeLocal)}/thn</span>
          </button>

          <button type="button" class="action-item child-uni-choice-btn" data-decision="scholarship_loan">
            <span class="ai-icon">📜</span>
            <span class="ai-content">
              <span class="ai-title">Galak Mohon Biasiswa / Pinjaman</span>
              <span class="ai-desc">Anak memohon biasiswa atau pinjaman pelajaran sendiri tanpa kos kepada ibu bapa</span>
            </span>
            <span class="ai-right">Percuma</span>
          </button>

          <button type="button" class="action-item child-uni-choice-btn" data-decision="suggest_cheaper">
            <span class="ai-icon">🔄</span>
            <span class="ai-content">
              <span class="ai-title">Cadang Universiti / Bidang Lebih Murah</span>
              <span class="ai-desc">Cadangkan ${Utils.escapeHtml(pref.cheaperMajor.label)} di ${Utils.escapeHtml(pref.cheaperTier.short)}</span>
            </span>
            <span class="ai-right cost">${fmt(pref.cheaperFeeLocal)}/thn</span>
          </button>

          <button type="button" class="action-item child-uni-choice-btn" data-decision="work_immediately">
            <span class="ai-icon">💼</span>
            <span class="ai-content">
              <span class="ai-title">Suruh Terus Bekerja</span>
              <span class="ai-desc">Anak tidak ke universiti &amp; terus masuk alam pekerjaan</span>
            </span>
            <span class="ai-right">Terus Kerja</span>
          </button>
        </div>
      `
    });

    document.querySelectorAll('.child-uni-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Relationships.resolveChildUniversityChoice(childId, btn.dataset.decision);
        this.close(true);
        App.renderAll();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (typeof onDone === 'function') onDone(res);
      });
    });
  },

  // --------------------------------------------------------------------------
  // 4A0B. MODAL DILEMA ANAK MAHU BERHENTI BELAJAR (UMUR 15–22)
  // --------------------------------------------------------------------------
  showChildDropoutModal(childId, reason = '', onDone = null) {
    const s = GameState.current;
    if (!s || !s.alive) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const child = (s.relationships || []).find(r => r.id === childId && r.alive);
    if (!child || !window.Relationships) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    const smarts = (child.stats && child.stats.smarts) ?? 65;
    const rebel = child.rebelliousness ?? 15;
    const closeness = child.closeness ?? 70;
    const wasUni = Boolean(child.uniEnrolled) || child.schoolStage === 'university';
    const stageText = wasUni
      ? `${child.university || 'Universiti'}${child.major ? ` — ${child.major}` : ''}`
      : (child.schoolLabel || 'Sekolah Menengah');
    const feeVal = Number(child.yearlySchoolFee) || 0;
    const reasonText = reason || Relationships.pickChildDropoutReason(child);

    this.open({
      icon: '⚠️',
      title: `⚠️ ${child.name} Mahu Berhenti Belajar!`,
      subtitle: `${child.name} (${child.age} Tahun) • ${stageText}`,
      locked: true,
      bodyHtml: `
        <div class="info-banner" style="background:#fffbeb;border-color:#fde68a;color:#78350f;line-height:1.6;">
          <strong>🗣️ Luahan ${Utils.escapeHtml(child.name)}:</strong><br/>
          ${Utils.escapeHtml(child.name)} datang berjumpa anda dan menyuarakan hasrat untuk berhenti belajar daripada <strong>${Utils.escapeHtml(stageText)}</strong> kerana <em>${Utils.escapeHtml(reasonText)}</em>.<br/><br/>
          🧠 Kepintaran: <strong>${smarts}%</strong> • ❤️ Hubungan: <strong>${closeness}%</strong> • 🔥 Pemberontakan: <strong>${rebel}%</strong>${typeof child.currentCgpa === 'number' ? ` • 📊 PNGK: <strong>${child.currentCgpa.toFixed(2)}</strong>` : ''}${feeVal > 0 ? `<br/>💰 Yuran Tahunan Semasa: <strong>${Utils.formatMoney(feeVal, s.countryId)}/thn</strong>` : ''}
        </div>

        <div class="section-heading">Pilih Tindakan Anda Sebagai Ibu Bapa</div>
        <div class="action-list">
          <button type="button" class="action-item child-dropout-choice-btn" data-decision="persuade">
            <span class="ai-icon">💬</span>
            <span class="ai-content">
              <span class="ai-title">Pujuk &amp; Nasihat Baik-Baik</span>
              <span class="ai-desc">Berbincang dari hati ke hati untuk memujuk anak meneruskan pengajian</span>
            </span>
            <span class="ai-right">Pujuk</span>
          </button>

          <button type="button" class="action-item child-dropout-choice-btn" data-decision="respect">
            <span class="ai-icon">🤝</span>
            <span class="ai-content">
              <span class="ai-title">Hormati Keputusan Anak</span>
              <span class="ai-desc">Benarkan anak berhenti secara baik, hentikan yuran tahunan &amp; biarkan dia mula bekerja</span>
            </span>
            <span class="ai-right">Hormati</span>
          </button>

          <button type="button" class="action-item child-dropout-choice-btn" data-decision="force">
            <span class="ai-icon">😠</span>
            <span class="ai-content">
              <span class="ai-title">Bertegas &amp; Paksa Teruskan</span>
              <span class="ai-desc">Bertegas meminta anak meneruskan pengajian walaupun dia membantah</span>
            </span>
            <span class="ai-right cost">Bertegas</span>
          </button>
        </div>
      `
    });

    document.querySelectorAll('.child-dropout-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Relationships.resolveChildDropoutChoice(childId, btn.dataset.decision, reasonText);
        this.close(true);
        App.renderAll();
        App.toast(res.msg, res.stayed ? 'success' : 'culture');
        if (typeof onDone === 'function') onDone(res);
      });
    });
  },

  // --------------------------------------------------------------------------
  // 4A0. MODAL SERAH LEGASI / TUKAR KE ANAK SEMASA HIDUP
  // --------------------------------------------------------------------------
  showSwitchToChildModal(childId) {
    const s = GameState.current;
    if (!s || !s.alive) return;
    const child = (s.relationships || []).find(r => r.id === childId && r.alive);
    if (!child) return;

    const maxCash = Math.max(0, Math.floor(s.money || 0));
    const maxGift = Math.floor(maxCash * 0.5);
    const defaultGift = Math.floor(maxCash * 0.1);

    this.open({
      icon: '🔄',
      title: 'Serah Legasi / Tukar ke Anak',
      subtitle: `Berpindah ke Generasi ${(s.generation || 1) + 1} (${child.name}, Umur ${child.age})`,
      bodyHtml: `
        <div class="info-banner" style="background:#fff7ed;border-color:#fdba74;line-height:1.6;">
          <strong>⚠️ Pengesahan Serah Legasi Semasa Hidup</strong><br/>
          Kawalan permainan akan berpindah <strong>secara kekal</strong> kepada anak anda, <strong>${Utils.escapeHtml(child.name)}</strong> (Umur ${child.age} tahun).<br/>
          Watak semasa anda (<strong>${Utils.escapeHtml(s.name)}</strong>) akan terus hidup sebagai <strong>NPC ${s.gender === 'male' ? 'Bapa' : 'Ibu'}</strong> — tiada kematian, Obituari atau pembahagian harta pusaka pramatang akan berlaku sekarang.
        </div>

        ${maxGift > 0 ? `
          <div class="info-banner highlight" style="line-height:1.6;">
            <strong>🎁 Hadiah Permulaan / Elaun (Pilihan)</strong><br/>
            <small style="opacity:0.85;">Berikan sebahagian wang tunai anda (maks. 50% baki tunai) sebagai modal permulaan anak anda sebelum bertukar:</small>
            <div style="display:flex;align-items:center;gap:10px;margin-top:8px;">
              <input type="range" id="switch-gift-slider" min="0" max="${maxGift}" step="${Math.max(1, Math.floor(maxGift / 50))}" value="${defaultGift}" style="flex:1;" />
            </div>
            <div id="switch-gift-display" style="margin-top:4px;font-weight:700;color:#0f766e;">
              Hadiah Permulaan: ${Utils.formatMoney(defaultGift, s.countryId)}
            </div>
          </div>
        ` : `<div class="info-banner"><small>Tiada baki tunai tersedia untuk Hadiah Permulaan.</small></div>`}

        <button type="button" class="primary-btn" id="btn-confirm-switch-child" style="background:linear-gradient(135deg,#6d28d9,#4f46e5);">
          🔄 Sahkan &amp; Teruskan Sebagai ${Utils.escapeHtml(child.name)}
        </button>
        <button type="button" class="ghost-btn" id="btn-cancel-switch-child" style="margin-top:8px;">← Kembali</button>
      `
    });

    const slider = document.getElementById('switch-gift-slider');
    const disp = document.getElementById('switch-gift-display');
    if (slider && disp) {
      slider.addEventListener('input', (e) => {
        disp.textContent = `Hadiah Permulaan: ${Utils.formatMoney(Number(e.target.value) || 0, s.countryId)}`;
      });
    }

    document.getElementById('btn-confirm-switch-child').addEventListener('click', () => {
      const giftAmt = slider ? Number(slider.value) || 0 : 0;
      const next = GameState.switchToLivingChild(childId, giftAmt);
      if (next) {
        this.close(true);
        App.renderAll();
        App.toast(`🔄 Anda kini bermain sebagai ${next.name} (Gen ${next.generation})!`, 'culture');
        if (window.LegacyModals && LegacyModals.checkAndToastPendingPrime) {
          setTimeout(() => LegacyModals.checkAndToastPendingPrime(), 350);
        }
      }
    });

    document.getElementById('btn-cancel-switch-child').addEventListener('click', () => {
      this.showRelationDetail(childId);
    });
  },

  // --------------------------------------------------------------------------
  // 4A. MODAL PENAMAAN BAYI / ANAK ANGKAT (CUSTOM ATAU NAMA RAWAK)
  // --------------------------------------------------------------------------
  showBabyNamingModal(draft, onDone = null) {
    const s = GameState.current;
    if (!s || !draft) return;
    const c = Utils.getCountry(s.countryId);
    const isBoy = draft.gender === 'male';
    const genderLabel = isBoy ? '♂ Lelaki' : '♀ Perempuan';
    const stats = draft.stats || { smarts: 70, health: 85, looks: 75 };

    this.open({
      icon: draft.isAdopted ? '🏡' : '👶',
      title: draft.isAdopted ? 'Anak Angkat Baharu!' : 'Bayi Dilahirkan!',
      subtitle: `${genderLabel} • ${s.city}, ${c.name} ${c.flag}`,
      locked: true,
      bodyHtml: `
        <div class="info-banner highlight" style="text-align:center;">
          <div style="font-size:38px;line-height:1;">${isBoy ? '👶🏻' : '👧🏻'}</div>
          <div style="margin-top:6px;font-weight:700;">
            ${draft.isAdopted
              ? `Anak angkat ${isBoy ? 'lelaki' : 'perempuan'} (${draft.kidAge} tahun) kini menyertai keluarga anda!`
              : `Tahniah! Bayi ${isBoy ? 'lelaki' : 'perempuan'} anda selamat dilahirkan!`}
          </div>
          <div class="preview-tags" style="justify-content:center;margin-top:8px;">
            <span class="preview-tag">Jantina: ${genderLabel}</span>
            <span class="preview-tag">❤️ Kesihatan: ${stats.health}%</span>
            <span class="preview-tag">🧠 Kepintaran: ${stats.smarts}%</span>
            <span class="preview-tag">✨ Penampilan: ${stats.looks}%</span>
          </div>
        </div>

        <div class="creator-section" style="margin-top:10px;">
          <label class="creator-label" for="baby-name-input">Masukkan Nama Anak</label>
          <div class="name-input-row">
            <input type="text" id="baby-name-input" class="input-field" value="${Utils.escapeHtml(draft.suggestedName)}" maxlength="48" placeholder="Masukkan nama anak..." />
            <button type="button" id="btn-baby-random-name" class="secondary-btn" title="Jana nama rawak mengikut budaya">🎲 Nama Rawak</button>
          </div>
          
        </div>

        <button type="button" class="primary-btn" id="btn-baby-confirm-name" style="margin-top:12px;">✅ Sahkan Nama</button>
      `
    });

    const inputEl = document.getElementById('baby-name-input');
    const randBtn = document.getElementById('btn-baby-random-name');
    const confirmBtn = document.getElementById('btn-baby-confirm-name');

    if (randBtn) {
      randBtn.addEventListener('click', () => {
        const fresh = Relationships.generateBabyDraft(s, {
          gender: draft.gender,
          isAdopted: draft.isAdopted,
          isOutOfWedlock: draft.isOutOfWedlock,
          kidAge: draft.kidAge,
          partnerId: draft.partnerId,
          partnerName: draft.partnerName,
          stats: draft.stats
        });
        draft.suggestedName = fresh.suggestedName;
        if (inputEl) inputEl.value = fresh.suggestedName;
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const chosen = inputEl ? inputEl.value.trim() : draft.suggestedName;
        const res = Relationships.finalizeChildBirth(s, draft, chosen);
        this.close(true);
        App.renderAll();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (typeof onDone === 'function') onDone(res);
      });
    }
  },

  // --------------------------------------------------------------------------
  // 4B. MODAL PERJANJIAN PRA-PERKAHWINAN (PRENUP) UNTUK PERKAHWINAN SIVIL
  // --------------------------------------------------------------------------
  showCivilMarriagePrenupModal(relId) {
    const s = GameState.current;
    const rel = s.relationships.find(r => r.id === relId);
    if (!rel) return;
    const c = Utils.getCountry(s.countryId);
    const ringCost = Utils.usdToLocal(1800, s.countryId);
    const prenupFee = LegalInheritanceEngine.getPrenupFeeLocal(s.countryId);
    const curNet = Math.max(0, GameState.getNetWorth());

    this.open({
      icon: '💍',
      title: `Perkahwinan Sivil (${c.name})`,
      subtitle: `Pilihan Perjanjian Pra-Perkahwinan (Prenup) bersama ${rel.name}`,
      bodyHtml: `
        <div class="info-banner highlight">
          <strong>🛡️ Lindungi Aset Sebelum Kahwin?</strong><br/>
          Nilai aset bersih anda sekarang ialah <strong>${Utils.formatMoney(curNet, s.countryId)}</strong>.<br/>
          Dalam Undang-undang Sivil ${c.name}, penceraian tanpa Prenup melibatkan pembahagian <strong>40–50% aset perkahwinan</strong> serta kemungkinan <strong>Alimoni</strong>.
        </div>
        <div class="action-list">
          <button class="action-item" id="btn-marry-with-prenup">
            <span class="ai-icon">🛡️</span>
            <span class="ai-content">
              <span class="ai-title">Berkahwin Dengan Perjanjian Pra-Perkahwinan (Prenup)</span>
              <span class="ai-desc">Melindungi 100% aset sebelum kahwin &amp; mengecualikan Alimoni jika bercerai</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(ringCost + prenupFee, s.countryId)}</span>
          </button>
          <button class="action-item" id="btn-marry-no-prenup">
            <span class="ai-icon">💍</span>
            <span class="ai-content">
              <span class="ai-title">Berkahwin Tanpa Prenup</span>
              <span class="ai-desc">Perkahwinan sivil biasa tanpa perjanjian pra-perkahwinan</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(ringCost, s.countryId)}</span>
          </button>
        </div>
        <button class="ghost-btn" id="btn-prenup-back">← Kembali</button>
      `
    });

    const handleCivilPropose = (hasPrenup) => {
      const res = Sim.interactRelation(relId, 'propose', { hasPrenup });
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      if (res.followUpEvent) {
        this.showEvent(res.followUpEvent);
      } else if (res.brokeUp || res.weddingCancelled) {
        this.showRelationships();
      } else {
        this.showRelationDetail(relId);
      }
    };
    document.getElementById('btn-marry-with-prenup').addEventListener('click', () => handleCivilPropose(true));
    document.getElementById('btn-marry-no-prenup').addEventListener('click', () => handleCivilPropose(false));
    document.getElementById('btn-prenup-back').addEventListener('click', () => this.showRelationDetail(relId));
  },

  // --------------------------------------------------------------------------
  // 4C. MODAL PROSIDING PENCERAIAN (MAHKAMAH SIVIL)
  // --------------------------------------------------------------------------
  showDivorceModal(partnerId, meta = {}, opts = {}) {
    const s = GameState.current;
    const partner = (s.relationships || []).find(r => r.id === partnerId);
    if (!partner || !window.LegalInheritanceEngine) {
      this.showRelationships();
      return;
    }

    const selectedMode = opts.settlementMode || 'mutual';
    const prev = LegalInheritanceEngine.previewDivorce(s, partner, { settlementMode: selectedMode });
    const fmt = (v) => Utils.formatMoney(v, s.countryId);

    this.open({
      icon: '⚖️',
      title: 'Prosiding Perceraian Sivil',
      subtitle: `${partner.name} • ${prev.courtLabel}`,
      bodyHtml: `
        <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;">
          <strong>⚖️ ${prev.courtLabel}:</strong> ${Utils.escapeHtml(prev.summary)}
        </div>

        <div class="section-heading">Pilih Laluan Penyelesaian</div>
        <div class="tab-pills" style="margin-bottom:8px;">
          <button type="button" class="tab-pill div-mode-pill ${selectedMode === 'mutual' ? 'active' : ''}" data-mode="mutual">🤝 Persetujuan Bersama</button>
          <button type="button" class="tab-pill div-mode-pill ${selectedMode === 'contested' ? 'active' : ''}" data-mode="contested">⚖️ Bertikai di Mahkamah</button>
        </div>

        <div class="info-banner">
          <div>💼 Yuran Guaman: <strong>${fmt(prev.legalFeeLocal)}</strong></div>
          <div>🏠 Pembahagian Harta (${prev.splitPct}%): <strong>${fmt(prev.settlementLocal)}</strong></div>
          ${prev.alimonyAnnualLocal > 0 ? `<div>📅 Nafkah Tahunan: <strong>${fmt(prev.alimonyAnnualLocal)}/thn</strong> (${prev.alimonyYears} tahun)</div>` : '<div>✅ Tiada nafkah berkala dikenakan.</div>'}
          ${prev.hasPrenup ? '<div style="color:#16a34a;margin-top:4px;">🛡️ Perjanjian Pra-Perkahwinan (Prenup) aktif.</div>' : ''}
        </div>

        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" class="primary-btn" id="btn-confirm-divorce" style="flex:1;background:#dc2626;">⚖️ Sahkan Perceraian</button>
          <button type="button" class="secondary-btn" id="btn-cancel-divorce" style="flex:1;">Batal</button>
        </div>
      `
    });

    document.querySelectorAll('.div-mode-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        this.showDivorceModal(partnerId, meta, { settlementMode: pill.dataset.mode });
      });
    });

    document.getElementById('btn-cancel-divorce').addEventListener('click', () => this.showRelationships());
    document.getElementById('btn-confirm-divorce').addEventListener('click', () => {
      const res = LegalInheritanceEngine.executeDivorce(s, partnerId, { settlementMode: selectedMode });
      App.renderAll();
      App.toast(res.msg, res.ok ? 'warning' : 'error');
      this.showRelationships();
    });
  },

  showOffshoreProxyModal(mode, amt, onBack = null, assetCtx = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    LegalInheritanceEngine.ensureFamilyTrust(s);
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const fmtUsdShort = (u) => {
      const n = Math.max(0, Math.round(Number(u) || 0));
      if (n >= 1000000) return `$${Number((n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1))}M`;
      if (n >= 1000) return `$${Number((n / 1000).toFixed(n % 1000 === 0 ? 0 : 1))}K`;
      return `$${n.toLocaleString('en-US')}`;
    };
    const domC = LegalInheritanceEngine.getTrustDomicileCountry(s);
    const curC = Utils.getCountry(s.countryId);
    const domLabel = domC ? `${domC.flag || ''} ${domC.name}` : (s.familyTrust.domicileCountry || 'Luar Negara');
    const curLabel = curC ? `${curC.flag || ''} ${curC.name}` : s.countryId;
    const isDeposit = mode === 'deposit';
    const usdEq = Utils.formatUsdEquivalent ? Utils.formatUsdEquivalent(amt, s.countryId) : null;
    const amountUsd = Math.round((window.Utils && Utils.localToUsd) ? Utils.localToUsd(amt, s.countryId) : (amt / 4.5));
    const trustUsd = LegalInheritanceEngine.getTrustNetWorthUsd(s);

    const limOff = LegalInheritanceEngine.OFFSHORE_PROXY_LIMITS.official;
    const limShd = LegalInheritanceEngine.OFFSHORE_PROXY_LIMITS.shadow;
    const usedOff = Math.max(0, Math.round((s.familyTrust.proxyUsedUsdThisYear && s.familyTrust.proxyUsedUsdThisYear.official) || 0));
    const usedShd = Math.max(0, Math.round((s.familyTrust.proxyUsedUsdThisYear && s.familyTrust.proxyUsedUsdThisYear.shadow) || 0));
    const remOffUsd = Math.max(0, limOff.annualLimitUsd - usedOff);
    const remShdUsd = Math.max(0, limShd.annualLimitUsd - usedShd);
    const remOffLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(remOffUsd, s.countryId) : remOffUsd;
    const remShdLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(remShdUsd, s.countryId) : remShdUsd;

    const isAsset = Boolean(assetCtx);
    const isAssetIn = isAsset && assetCtx.direction === 'in';
    const minOffLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(limOff.minTxUsd, s.countryId) : limOff.minTxUsd;
    const minShdLocal = (window.Utils && Utils.usdToLocal) ? Utils.usdToLocal(limShd.minTxUsd, s.countryId) : limShd.minTxUsd;
    const legalFee = Math.max(1, Math.round(amt * limOff.feeRate));
    const legalNet = Math.max(0, amt - legalFee);
    const shadowFee = Math.max(1, Math.round(amt * limShd.feeRate));
    const shadowNet = Math.max(0, amt - shadowFee);
    const canPayFee = (fee) => {
      if (!isAsset) return true;
      if (isAssetIn) return (s.money || 0) >= fee;
      return (s.familyTrust.balance || 0) >= fee || (s.money || 0) >= fee;
    };
    const feePaySource = isAssetIn ? 'Ditolak daripada Tunai Peribadi' : 'Ditolak daripada Tunai Yayasan / Tunai Peribadi';
    const exceedsMaxSingle = isAsset && amountUsd > limOff.annualLimitUsd;

    let offDisabled = false;
    let offBtnLabel = '✅ Sahkan Melalui Firma Guaman Rasmi';
    if (trustUsd < limOff.minTrustUsd) {
      offDisabled = true;
      offBtnLabel = '🔒 Perlu Nilai Bersih Yayasan ≥ $1M USD';
    } else if (remOffUsd <= 0) {
      offDisabled = true;
      offBtnLabel = '🔒 Had tahunan dicapai — reset tahun hadapan';
    } else if (amountUsd < limOff.minTxUsd) {
      offDisabled = true;
      offBtnLabel = '🔒 Transaksi minimum $100K USD';
    } else if (amountUsd > remOffUsd) {
      offDisabled = true;
      offBtnLabel = '🔒 Melebihi baki had tahunan proksi';
    } else if (!canPayFee(legalFee)) {
      offDisabled = true;
      offBtnLabel = isAssetIn ? '🔒 Tunai peribadi tidak cukup untuk yuran proksi' : '🔒 Baki tunai tidak cukup untuk yuran proksi';
    }

    let shdDisabled = false;
    let shdBtnLabel = '🕶️ Sahkan Melalui Ejen Proksi Bayangan';
    if (remShdUsd <= 0) {
      shdDisabled = true;
      shdBtnLabel = '🔒 Had tahunan dicapai — reset tahun hadapan';
    } else if (amountUsd < limShd.minTxUsd) {
      shdDisabled = true;
      shdBtnLabel = '🔒 Transaksi minimum $10K USD';
    } else if (amountUsd > remShdUsd) {
      shdDisabled = true;
      shdBtnLabel = '🔒 Melebihi baki had tahunan proksi';
    } else if (!canPayFee(shadowFee)) {
      shdDisabled = true;
      shdBtnLabel = isAssetIn ? '🔒 Tunai peribadi tidak cukup untuk yuran proksi' : '🔒 Baki tunai tidak cukup untuk yuran proksi';
    }

    this.open({
      icon: '🌐',
      title: 'Saluran Proksi Luar Pesisir',
      subtitle: isDeposit ? `Pemindahan dari ${curLabel} ke Yayasan di ${domLabel}` : `Pengeluaran daripada Yayasan di ${domLabel} ke ${curLabel}`,
      bodyHtml: `
        <div class="info-banner highlight" style="margin-bottom:10px;font-size:12px;">
          <strong>${isAsset ? `${isAssetIn ? '📥 Pindah Masuk' : '📤 Keluarkan'}: ${Utils.escapeHtml(assetCtx.name || 'Aset')}` : (isDeposit ? '📥 Masukkan Dana ke Yayasan Luar Pesisir' : '📤 Keluarkan Dana daripada Yayasan Luar Pesisir')}</strong><br/>
          ${isAsset ? 'Nilai Pasaran Aset' : 'Jumlah Dipindahkan'}: <strong>${fmt(amt)}</strong>${usdEq ? ` <span style="color:#64748b;">(${usdEq})</span>` : ''}
          ${isAsset ? `<br/><span style="font-size:11px;color:#475569;">Sumber Yuran Proksi: ${feePaySource}</span>` : ''}
        </div>
        ${exceedsMaxSingle ? `<div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;font-size:11.5px;margin-bottom:10px;">⚠️ Nilai aset ini melebihi had tahunan Proksi Luar Pesisir ($25M USD). Cairkan aset atau uruskan pemindahan secara domestik di negara domisil Yayasan.</div>` : ''}

        <div class="migration-card" style="border-color:${offDisabled ? '#cbd5e1' : '#22c55e'};margin-bottom:10px;${offDisabled ? 'opacity:0.82;' : ''}">
          <div class="mig-head">
            <div class="mig-title">⚖️ Firma Guaman &amp; Pemegang Amanah Rasmi</div>
            <span class="cat-badge" style="background:#dcfce7;color:#166534;">Yuran 3.5%</span>
          </div>
          <p style="font-size:12px;color:#475569;margin:6px 0 6px;">Pemindahan rentas sempadan secara rasmi melalui pemegang amanah berlesen. Selamat daripada siasatan pihak berkuasa.</p>
          <div style="font-size:11px;color:#334155;margin-bottom:6px;line-height:1.5;">
            📊 Baki Had Tahun Ini: <strong>${fmtUsdShort(remOffUsd)} / $25M USD</strong> <span style="color:#64748b;">(~${fmt(remOffLocal)})</span><br/>
            💵 Min: <strong>$100K USD</strong> <span style="color:#64748b;">(~${fmt(minOffLocal)})</span> • Syarat: <strong>Nilai Bersih Yayasan ≥ $1M USD</strong>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:7px 9px;font-size:11.5px;margin-bottom:8px;line-height:1.55;">
            Jumlah Dipindahkan: <strong>${fmt(amt)}</strong><br/>
            Yuran Proksi (3.5%): <strong style="color:#dc2626;">-${fmt(legalFee)}</strong><br/>
            Jumlah Bersih Diterima: <strong style="color:#059669;">${fmt(legalNet)}</strong>
          </div>
          <button class="btn-sm ${offDisabled ? 'secondary' : 'primary'}" id="btn-proxy-confirm-legal" style="width:100%;" ${offDisabled ? 'disabled' : ''}>${offBtnLabel}</button>
        </div>

        <div class="migration-card" style="border-color:${shdDisabled ? '#cbd5e1' : '#f59e0b'};margin-bottom:10px;${shdDisabled ? 'opacity:0.82;' : ''}">
          <div class="mig-head">
            <div class="mig-title">🕶️ Ejen Proksi Bayangan (Kurier Luar Pesisir)</div>
            <span class="cat-badge" style="background:#fef3c7;color:#92400e;">Yuran 1.5%</span>
          </div>
          <p style="font-size:12px;color:#b45309;margin:6px 0 6px;"><strong>Risiko tinggi:</strong> jika dipintas pihak berkuasa, keseluruhan aset/dana akan disita sepenuhnya dan anda akan dikenakan denda berat.</p>
          <div style="font-size:11px;color:#334155;margin-bottom:6px;line-height:1.5;">
            📊 Baki Had Tahun Ini: <strong>${fmtUsdShort(remShdUsd)} / $5M USD</strong> <span style="color:#64748b;">(~${fmt(remShdLocal)})</span><br/>
            💵 Min: <strong>$10K USD</strong> <span style="color:#64748b;">(~${fmt(minShdLocal)})</span> • Terbuka kepada semua Yayasan aktif
          </div>
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:7px 9px;font-size:11.5px;margin-bottom:8px;line-height:1.55;">
            Jumlah Dipindahkan: <strong>${fmt(amt)}</strong><br/>
            Yuran Proksi (1.5%): <strong style="color:#b45309;">-${fmt(shadowFee)}</strong><br/>
            Jumlah Bersih Diterima: <strong style="color:#059669;">${fmt(shadowNet)}</strong>
          </div>
          <button class="btn-sm ${shdDisabled ? 'secondary' : 'warning'}" id="btn-proxy-confirm-shadow" style="width:100%;" ${shdDisabled ? 'disabled' : ''}>${shdBtnLabel}</button>
        </div>
        ${(isAsset && assetCtx && assetCtx.direction === 'in') ? (() => {
          const buf = LegalInheritanceEngine.getTrustCashBuffer(s, s.familyTrust);
          const persBal = Math.round(s.money || 0);
          const smartSrc = (persBal < legalFee && buf.spendableLocal >= legalFee) ? 'trust' : 'personal';
          return `
            <div class="migration-card" style="padding:8px 10px;margin-bottom:10px;border-color:var(--border-subtle);" id="proxy-pay-src-box" data-selected-src="${smartSrc}">
              <div style="font-size:11.5px;font-weight:700;color:var(--text-main);margin-bottom:6px;">Sumber Bayaran Yuran Pemindahan</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                <button type="button" class="tab-pill btn-proxy-pay-src ${smartSrc === 'personal' ? 'active' : ''}" data-psrc="personal" style="flex:1;min-width:130px;">💳 Duit Peribadi (${fmt(persBal)})</button>
                <button type="button" class="tab-pill btn-proxy-pay-src ${smartSrc === 'trust' ? 'active' : ''}" data-psrc="trust" style="flex:1;min-width:130px;">🏛️ Tunai Yayasan (Boleh Guna: ${fmt(buf.spendableLocal)})</button>
              </div>
              <div style="font-size:10.5px;color:#64748b;">🛡️ Penampan keselamatan Yayasan dilindungi: <strong>${fmt(buf.bufferLocal)}</strong></div>
            </div>
          `;
        })() : ''}
      `,
      footerHtml: `<button class="btn-sm secondary" id="btn-proxy-back">← Kembali ke Yayasan</button>`
    });

    const paySrcBox = document.getElementById('proxy-pay-src-box');
    let selectedPaySource = paySrcBox ? (paySrcBox.dataset.selectedSrc || 'personal') : 'personal';
    document.querySelectorAll('.btn-proxy-pay-src').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedPaySource = btn.dataset.psrc === 'trust' ? 'trust' : 'personal';
        document.querySelectorAll('.btn-proxy-pay-src').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    const exec = (channel) => {
      let res;
      if (isAsset) {
        if (assetCtx.kind === 'asset' && assetCtx.direction === 'in') {
          res = LegalInheritanceEngine.transferAssetToTrust(s, assetCtx.assetType, assetCtx.uid, channel, selectedPaySource);
        } else if (assetCtx.kind === 'asset' && assetCtx.direction === 'out') {
          res = LegalInheritanceEngine.withdrawAssetFromTrust(s, assetCtx.uid, channel);
        } else if (assetCtx.kind === 'investment' && assetCtx.direction === 'in') {
          res = LegalInheritanceEngine.transferInvestmentToTrust(s, assetCtx.instId, channel);
        } else {
          res = LegalInheritanceEngine.withdrawInvestmentFromTrust(s, assetCtx.instId, channel);
        }
      } else {
        res = isDeposit
          ? LegalInheritanceEngine.depositFamilyTrust(s, amt, channel)
          : LegalInheritanceEngine.withdrawFamilyTrust(s, amt, channel);
      }
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      if (isAsset && typeof assetCtx.onDone === 'function') {
        assetCtx.onDone();
      } else {
        this.showWasiatModal(onBack);
      }
    };

    const btnLegal = document.getElementById('btn-proxy-confirm-legal');
    if (btnLegal) btnLegal.addEventListener('click', () => exec('official'));
    const btnShadow = document.getElementById('btn-proxy-confirm-shadow');
    if (btnShadow) btnShadow.addEventListener('click', () => exec('shadow'));
    const btnBack = document.getElementById('btn-proxy-back');
    if (btnBack) btnBack.addEventListener('click', () => this.showWasiatModal(onBack));
  },

  showBulkTransferToTrustModal(onBack = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const isOffshore = LegalInheritanceEngine.isTrustOffshore(s);
    const bp = LegalInheritanceEngine.getBulkTransferPreview(s);
    const propVehCount = bp.propCount + bp.vehCount;

    this.open({
      icon: '📦',
      title: isOffshore ? 'Sahkan Pindah Semua Aset & Pusaka ke Yayasan' : 'Sahkan Pindah Semua Harta ke Yayasan',
      subtitle: isOffshore ? 'Pemindahan pukal aset bukan tunai (Mod Luar Pesisir)' : 'Pemindahan pukal semua harta peribadi layak',
      bodyHtml: `
        <div class="info-banner highlight" style="margin-bottom:10px;font-size:12px;line-height:1.6;">
          <strong>${isOffshore ? 'Senarai Aset &amp; Pusaka Yang Akan Dipindahkan:' : 'Senarai Harta Peribadi Yang Akan Dipindahkan:'}</strong><br/>
          ${isOffshore ? '' : `• Baki Tunai Peribadi: <strong>${fmt(bp.cash)}</strong><br/>`}
          • Pelaburan (Saham, Bon &amp; FD): <strong>${bp.invCount} item</strong><br/>
          • Hartanah &amp; Aset Fizikal: <strong>${propVehCount} item</strong><br/>
          • Koleksi &amp; Pusaka Peribadi: <strong>${bp.colCount} item</strong>
        </div>
        ${isOffshore ? '' : `
          <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#334155;margin-bottom:10px;cursor:pointer;">
            <input type="checkbox" id="chk-bulk-keep-10" />
            <span>Kekalkan sedikit tunai kecemasan di poket (10%)</span>
          </label>
        `}
        ${isOffshore ? (() => {
          const bulkFee = LegalInheritanceEngine.getOffshoreBulkProxyFee(s);
          const persBal = Math.round(s.money || 0);
          const buf = LegalInheritanceEngine.getTrustCashBuffer(s, s.familyTrust);
          const smartSrc = (persBal < bulkFee && buf.spendableLocal >= bulkFee) ? 'trust' : 'personal';
          const canPay = smartSrc === 'trust' ? buf.spendableLocal >= bulkFee : persBal >= bulkFee;
          return `
            <div style="font-size:11.5px;color:#64748b;line-height:1.5;margin-bottom:8px;">
              Yuran Proksi Guaman Luar Pesisir: <strong>${fmt(bulkFee)}</strong>. Pilih sumber bayaran yuran:
            </div>
            <div id="bulk-pay-src-box" data-selected-src="${smartSrc}" data-fee="${bulkFee}" data-spendable="${buf.spendableLocal}" data-buffer="${buf.bufferLocal}" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
              <button type="button" class="tab-pill btn-bulk-pay-src ${smartSrc === 'personal' ? 'active' : ''}" data-psrc="personal" style="flex:1;min-width:130px;">💳 Duit Peribadi (${fmt(persBal)})</button>
              <button type="button" class="tab-pill btn-bulk-pay-src ${smartSrc === 'trust' ? 'active' : ''}" data-psrc="trust" style="flex:1;min-width:130px;">🏛️ Tunai Yayasan (Boleh Guna: ${fmt(buf.spendableLocal)})</button>
            </div>
            <div style="font-size:10.5px;color:#64748b;margin-bottom:8px;">🛡️ Penampan keselamatan Yayasan dilindungi: <strong>${fmt(buf.bufferLocal)}</strong></div>
            <div id="bulk-pay-src-warn" style="font-size:11.5px;color:#b91c1c;margin-bottom:8px;${canPay ? 'display:none;' : ''}">
              ⚠️ ${smartSrc === 'trust'
                ? `Yuran melebihi baki boleh guna Yayasan (${fmt(buf.spendableLocal)}). Penampan keselamatan ${fmt(buf.bufferLocal)} wajib dikekalkan.`
                : `Baki Duit Peribadi tidak mencukupi untuk menampung yuran pemindahan (${fmt(bulkFee)}).`}
            </div>
            <button type="button" class="btn-sm primary" id="btn-bulk-confirm-go" style="width:100%;" ${canPay ? '' : 'disabled'}>✅ Sahkan Pindah Semua Aset &amp; Pusaka</button>
          `;
        })() : `
          <div style="font-size:11.5px;color:#64748b;line-height:1.5;margin-bottom:12px;">
            Aset yang dipindahkan menjadi milik Tabung Yayasan Keluarga sepenuhnya. Perniagaan aktif dan hutang peribadi kekal pada akaun peribadi.
          </div>
          <button type="button" class="btn-sm primary" id="btn-bulk-confirm-go" style="width:100%;">✅ Sahkan Pindah Semua ke Yayasan</button>
        `}
      `,
      footerHtml: `<button type="button" class="btn-sm secondary" id="btn-bulk-back">← Kembali ke Yayasan</button>`
    });

    const bulkSrcBox = document.getElementById('bulk-pay-src-box');
    let bulkPaySource = bulkSrcBox ? (bulkSrcBox.dataset.selectedSrc || 'personal') : 'personal';
    const bulkFeeVal = bulkSrcBox ? (Number(bulkSrcBox.dataset.fee) || 0) : 0;
    const bulkSpendable = bulkSrcBox ? (Number(bulkSrcBox.dataset.spendable) || 0) : 0;
    const bulkBuffer = bulkSrcBox ? (Number(bulkSrcBox.dataset.buffer) || 0) : 0;
    const bulkWarn = document.getElementById('bulk-pay-src-warn');
    const btnGo = document.getElementById('btn-bulk-confirm-go');

    document.querySelectorAll('.btn-bulk-pay-src').forEach(btn => {
      btn.addEventListener('click', () => {
        bulkPaySource = btn.dataset.psrc === 'trust' ? 'trust' : 'personal';
        document.querySelectorAll('.btn-bulk-pay-src').forEach(b => b.classList.toggle('active', b === btn));
        const avail = bulkPaySource === 'trust' ? bulkSpendable : Math.round(s.money || 0);
        const ok = avail >= bulkFeeVal;
        if (bulkWarn) {
          bulkWarn.style.display = ok ? 'none' : '';
          bulkWarn.textContent = bulkPaySource === 'trust'
            ? `⚠️ Yuran melebihi baki boleh guna Yayasan (${fmt(bulkSpendable)}). Penampan keselamatan ${fmt(bulkBuffer)} wajib dikekalkan.`
            : `⚠️ Baki Duit Peribadi tidak mencukupi untuk menampung yuran pemindahan (${fmt(bulkFeeVal)}).`;
        }
        if (btnGo) btnGo.disabled = !ok;
      });
    });

    if (btnGo) btnGo.addEventListener('click', () => {
      const keep10 = Boolean(document.getElementById('chk-bulk-keep-10') && document.getElementById('chk-bulk-keep-10').checked);
      const res = LegalInheritanceEngine.transferAllPersonalWealthToTrust(s, { keepEmergency10: keep10, paymentSource: bulkPaySource });
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });
    const btnBack = document.getElementById('btn-bulk-back');
    if (btnBack) btnBack.addEventListener('click', () => this.showWasiatModal(onBack));
  },

  _buildTrustCountryOptionsHtml(excludeId = null) {
    const all = (window.COUNTRIES && typeof window.COUNTRIES === 'object') ? Object.values(window.COUNTRIES) : [];
    const havens = [];
    const others = [];
    all.forEach(c => {
      if (!c || !c.id || c.id === excludeId) return;
      const r = LegalInheritanceEngine.getTrustCountryRates(c);
      const feeStr = r.annualFeeRate === 0 ? '0%' : `${Number((r.annualFeeRate * 100).toFixed(2))}%`;
      const corpStr = `${Math.round(r.corporateTaxRate * 100)}%`;
      const opt = { id: c.id, name: c.name, label: `${c.flag || ''} ${c.name} — Yuran ${feeStr}/thn • Cukai ${corpStr}` };
      if (r.isTaxHaven) havens.push(opt);
      else others.push(opt);
    });
    havens.sort((a, b) => a.name.localeCompare(b.name, 'ms'));
    others.sort((a, b) => a.name.localeCompare(b.name, 'ms'));
    return `
      <optgroup label="🏝️ Negara Pulau Bebas Cukai (0% Yuran • 0% Cukai)">
        ${havens.map(o => `<option value="${o.id}">${Utils.escapeHtml(o.label)}</option>`).join('')}
      </optgroup>
      <optgroup label="🌍 Negara Lain">
        ${others.map(o => `<option value="${o.id}">${Utils.escapeHtml(o.label)}</option>`).join('')}
      </optgroup>
    `;
  },

  showOffshoreSetupTrustModal(onBack = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const optsHtml = this._buildTrustCountryOptionsHtml(s.countryId);

    this.open({
      icon: '🌐',
      title: 'Daftar Yayasan Luar Pesisir (Proksi)',
      subtitle: 'Tubuhkan Tabung Yayasan di luar negara tanpa perlu berhijrah',
      bodyHtml: `
        <div style="font-size:12px;color:#475569;margin-bottom:8px;line-height:1.5;">
          Pilih negara pendaftaran domisil Yayasan anda. Domisil akan dikunci secara automatik walaupun anda berhijrah atau menyambung generasi.
        </div>
        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">Negara Domisil Sasaran:</label>
        <select id="sel-offshore-setup-country" class="form-input" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--text);margin-bottom:10px;">
          ${optsHtml}
        </select>
        <div id="offshore-setup-preview" class="info-banner highlight" style="font-size:12px;line-height:1.6;margin-bottom:10px;"></div>
        <button type="button" class="primary-btn" id="btn-confirm-offshore-setup" style="width:100%;">✅ Sahkan &amp; Tubuhkan Yayasan Luar Pesisir</button>
      `,
      footerHtml: `<button type="button" class="btn-sm secondary" id="btn-offshore-setup-back">← Kembali ke Yayasan</button>`
    });

    const sel = document.getElementById('sel-offshore-setup-country');
    const prev = document.getElementById('offshore-setup-preview');
    const btnGo = document.getElementById('btn-confirm-offshore-setup');
    const updatePreview = () => {
      const destId = sel ? sel.value : 'BS';
      const destC = Utils.getCountry(destId);
      const ci = LegalInheritanceEngine.getTrustSetupCost(s, destId);
      const feeStr = ci.rates.annualFeeRate === 0 ? '0%/thn (Bebas Cukai)' : `${Number((ci.rates.annualFeeRate * 100).toFixed(2))}%/thn`;
      const corpStr = `${Math.round(ci.rates.corporateTaxRate * 100)}%`;
      const canAfford = (s.money || 0) >= ci.total;
      if (prev) {
        prev.innerHTML = `
          <strong>${destC ? `${destC.flag} ${Utils.escapeHtml(destC.name)}` : destId}</strong> (${Utils.escapeHtml(ci.rates.categoryLabel)})<br/>
          • Yuran Tahunan Yayasan: <strong>${feeStr}</strong> • Cukai Korporat: <strong>${corpStr}</strong><br/>
          • Kos Penubuhan Asas: <strong>${fmt(ci.base)}</strong><br/>
          • Caj Proksi Guaman (${ci.rates.isTaxHaven ? '$250K USD' : '$100K USD'}): <strong>${fmt(ci.proxyFee)}</strong><br/>
          • Jumlah Bayaran: <strong style="color:${canAfford ? '#059669' : '#dc2626'};">${fmt(ci.total)}</strong>
        `;
      }
      if (btnGo) {
        btnGo.disabled = !canAfford;
        btnGo.textContent = canAfford ? `✅ Sahkan & Tubuhkan (${fmt(ci.total)})` : '🔒 Baki Tunai Peribadi Tidak Mencukupi';
      }
    };
    if (sel) sel.addEventListener('change', updatePreview);
    updatePreview();

    if (btnGo) btnGo.addEventListener('click', () => {
      const res = LegalInheritanceEngine.setupFamilyTrust(s, sel ? sel.value : null);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });
    const btnBack = document.getElementById('btn-offshore-setup-back');
    if (btnBack) btnBack.addEventListener('click', () => this.showWasiatModal(onBack));
  },

  showRelocateDomicileModal(onBack = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    LegalInheritanceEngine.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const oldDomC = LegalInheritanceEngine.getTrustDomicileCountry(s);
    const oldRates = LegalInheritanceEngine.getTrustCountryRates(oldDomC);
    const fee = LegalInheritanceEngine.getTrustRelocateFee(s);
    const feeUsd = Utils.formatUsdEquivalent ? Utils.formatUsdEquivalent(fee, s.countryId) : '';
    const optsHtml = this._buildTrustCountryOptionsHtml(ft.domicileCountry);

    this.open({
      icon: '🌐',
      title: 'Pindah Domisil Yayasan (Proksi Guaman)',
      subtitle: 'Pindahkan pendaftaran Yayasan ke mana-mana negara tanpa membubarkannya',
      bodyHtml: `
        <div style="font-size:12px;color:#475569;margin-bottom:8px;line-height:1.5;">
          Semua aset, pelaburan, pusaka, Pengasas, dan tempoh aktif Yayasan kekal 100% utuh.
        </div>
        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">Negara Domisil Baharu:</label>
        <select id="sel-relocate-domicile-country" class="form-input" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--text);margin-bottom:8px;">
          ${optsHtml}
        </select>
        <label style="font-size:11.5px;font-weight:700;display:block;margin-bottom:4px;">Sumber Bayaran Yuran Proksi:</label>
        <select id="sel-relocate-pay-source" class="form-input" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--text);margin-bottom:10px;">
          <option value="auto">Gabungan Automatik (Tunai Yayasan dahulu, baki Tunai Peribadi)</option>
          <option value="trust">Baki Tunai Yayasan (${fmt(ft.balance || 0)})</option>
          <option value="personal">Baki Tunai Peribadi (${fmt(Math.max(0, s.money || 0))})</option>
        </select>
        <div id="relocate-domicile-preview" class="info-banner highlight" style="font-size:12px;line-height:1.6;margin-bottom:10px;"></div>
        <button type="button" class="primary-btn" id="btn-confirm-relocate-domicile" style="width:100%;">✅ Sahkan Pindah Domisil Yayasan</button>
      `,
      footerHtml: `<button type="button" class="btn-sm secondary" id="btn-relocate-domicile-back">← Kembali ke Yayasan</button>`
    });

    const selC = document.getElementById('sel-relocate-domicile-country');
    const selPay = document.getElementById('sel-relocate-pay-source');
    const prev = document.getElementById('relocate-domicile-preview');
    const btnGo = document.getElementById('btn-confirm-relocate-domicile');

    const updatePreview = () => {
      const destId = selC ? selC.value : 'BS';
      const destC = Utils.getCountry(destId);
      const newRates = LegalInheritanceEngine.getTrustCountryRates(destC);
      const oldFeeStr = oldRates.annualFeeRate === 0 ? '0%' : `${Number((oldRates.annualFeeRate * 100).toFixed(2))}%`;
      const newFeeStr = newRates.annualFeeRate === 0 ? '0%' : `${Number((newRates.annualFeeRate * 100).toFixed(2))}%`;
      const paySrc = selPay ? selPay.value : 'auto';
      const tBal = Math.max(0, Math.round(ft.balance || 0));
      const pBal = Math.max(0, Math.round(s.money || 0));
      const canPay = paySrc === 'trust' ? tBal >= fee : paySrc === 'personal' ? pBal >= fee : (tBal + pBal) >= fee;

      if (prev) {
        prev.innerHTML = `
          <strong>Domisil Semasa:</strong> ${oldDomC ? `${oldDomC.flag} ${Utils.escapeHtml(oldDomC.name)}` : ft.domicileCountry} (${oldFeeStr}/thn • Cukai ${Math.round(oldRates.corporateTaxRate * 100)}%)<br/>
          <strong>Domisil Baharu:</strong> ${destC ? `${destC.flag} ${Utils.escapeHtml(destC.name)}` : destId} (${newFeeStr}/thn • Cukai ${Math.round(newRates.corporateTaxRate * 100)}%)<br/>
          <strong>Yuran Penstrukturan Proksi (0.5%, Min $150K – Maks $5M USD):</strong> <strong style="color:${canPay ? '#059669' : '#dc2626'};">${fmt(fee)}</strong>${feeUsd ? ` <span style="color:#64748b;">(${feeUsd})</span>` : ''}
        `;
      }
      if (btnGo) {
        btnGo.disabled = !canPay;
        btnGo.textContent = canPay ? `✅ Sahkan Pindah ke ${destC ? destC.name : destId}` : '🔒 Baki Sumber Bayaran Tidak Mencukupi';
      }
    };
    if (selC) selC.addEventListener('change', updatePreview);
    if (selPay) selPay.addEventListener('change', updatePreview);
    updatePreview();

    if (btnGo) btnGo.addEventListener('click', () => {
      const res = LegalInheritanceEngine.relocateTrustDomicile(s, selC ? selC.value : null, selPay ? selPay.value : 'auto');
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });
    const btnBack = document.getElementById('btn-relocate-domicile-back');
    if (btnBack) btnBack.addEventListener('click', () => this.showWasiatModal(onBack));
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

  showFamilyLetterModal(onClose = null) {
    const s = GameState.current;
    const letter = s && s.lastFamilyLetter;
    if (!letter || !letter.body) {
      if (typeof onClose === 'function') onClose();
      return;
    }
    this.open({
      icon: '✉️',
      title: `Nota daripada ${letter.senderName || 'Ahli Keluarga'}`,
      subtitle: 'Kiriman Peribadi Keluarga',
      bodyHtml: `
        <div class="info-banner" style="background:#fdfbf7;border-color:#d6cbb8;border-left:4px solid #64748b;color:#1e293b;font-size:12.5px;line-height:1.6;margin-bottom:12px;">
          <div style="font-weight:700;margin-bottom:6px;">${Utils.escapeHtml(letter.salutation || 'Kepada Anda,')}</div>
          <div>${Utils.escapeHtml(letter.body)}</div>
          <div style="margin-top:8px;font-size:11.5px;color:#475569;text-align:right;">— ${Utils.escapeHtml(letter.senderName || 'Ahli Keluarga')}</div>
        </div>
        <button type="button" class="primary-btn" id="btn-family-letter-close" style="width:100%;">Tutup Surat</button>
      `
    });
    const closeBtn = document.getElementById('btn-family-letter-close');
    if (closeBtn) closeBtn.addEventListener('click', () => {
      if (s.lastFamilyLetter) {
        s.lastFamilyLetter.seen = true;
        GameState.save();
      }
      if (typeof onClose === 'function') onClose();
      else this.close();
    });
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

  showTrustCashFlowModal(filter = 'all', onBack = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    LegalInheritanceEngine.ensureFamilyTrust(s);
    const ft = s.familyTrust;
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const tcf = LegalInheritanceEngine.getTrustCashFlowSummary
      ? LegalInheritanceEngine.getTrustCashFlowSummary(s)
      : { yearlyInflow: 0, yearlyOutflow: 0, netCashFlow: 0 };
    const tCatLabels = {
      suntikan: 'Suntikan Dana',
      pengeluaran: 'Pengeluaran & Pembubaran',
      jualan: 'Jualan Aset / Pelaburan',
      pendapatan: 'Pendapatan Yayasan',
      pengurusan: 'Pengurusan & Proksi',
      penyelenggaraan: 'Penyelenggaraan Aset',
      denda: 'Denda & Sitaan',
      yayasan: 'Transaksi Yayasan'
    };
    const logs = Array.isArray(ft.cashFlowLog) ? ft.cashFlowLog : [];
    const filtered = filter === 'in' ? logs.filter(x => x && x.type === 'in')
      : filter === 'out' ? logs.filter(x => x && x.type === 'out')
      : logs;

    this.open({
      icon: '📒',
      title: 'Penyata Aliran Tunai Yayasan',
      subtitle: `Baki Tunai Yayasan: ${fmt(ft.balance || 0)} • Tahun ${s.year || 2026}`,
      bodyHtml: `
        <div class="info-banner highlight" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;">
          <span>Masuk (+): <strong style="color:var(--green);">+${fmt(tcf.yearlyInflow || 0)}</strong></span>
          <span>Keluar (-): <strong style="color:var(--red);">-${fmt(tcf.yearlyOutflow || 0)}</strong></span>
          <span>Bersih: <strong style="color:${(tcf.netCashFlow || 0) >= 0 ? 'var(--green)' : 'var(--red)'};">${(tcf.netCashFlow || 0) >= 0 ? '+' : '-'}${fmt(Math.abs(tcf.netCashFlow || 0))}</strong></span>
        </div>
        <div class="tab-pills" style="margin:10px 0;">
          <button type="button" class="tab-pill tcf-filter-btn ${filter === 'all' ? 'active' : ''}" data-tcf-filter="all">Semua (${logs.length})</button>
          <button type="button" class="tab-pill tcf-filter-btn ${filter === 'in' ? 'active' : ''}" data-tcf-filter="in">Masuk (+)</button>
          <button type="button" class="tab-pill tcf-filter-btn ${filter === 'out' ? 'active' : ''}" data-tcf-filter="out">Keluar (-)</button>
        </div>
        ${filtered.length === 0 ? `
          <div class="info-banner" style="font-size:12px;color:var(--text-muted);">Tiada rekod aliran tunai Yayasan untuk tapisan ini.</div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:6px;max-height:360px;overflow-y:auto;">
            ${filtered.map(tr => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:8px;font-size:12px;">
                <div style="min-width:0;">
                  <div style="font-weight:700;color:var(--text-main);">${Utils.escapeHtml(tr.label || 'Transaksi Yayasan')}</div>
                  <div style="font-size:10.5px;color:var(--text-muted);">${Utils.escapeHtml(tCatLabels[tr.category] || 'Transaksi Yayasan')} • Tahun ${tr.year || s.year} (Umur ${tr.age ?? s.age})</div>
                </div>
                <div style="text-align:right;white-space:nowrap;">
                  <div style="font-weight:700;color:${tr.type === 'in' ? 'var(--green)' : 'var(--red)'};">${tr.type === 'in' ? '+' : '-'}${fmt(tr.amount || 0)}</div>
                  <div style="font-size:10px;color:var(--text-muted);">Baki: ${fmt(tr.balanceAfter || 0)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
        <button type="button" class="secondary-btn" id="btn-tcf-back" style="width:100%;margin-top:10px;">← Kembali ke Yayasan</button>
      `
    });

    document.querySelectorAll('.tcf-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showTrustCashFlowModal(btn.dataset.tcfFilter, onBack));
    });
    const backBtn = document.getElementById('btn-tcf-back');
    if (backBtn) backBtn.addEventListener('click', () => this.showWasiatModal(onBack));
  },

  showWasiatModal(onBack = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    LegalInheritanceEngine.ensureLegalFields(s);
    LegalInheritanceEngine.ensureFamilyTrust(s);
    const report = LegalInheritanceEngine.calculateEstateStatement(s);
    const fmt = (v) => Utils.formatMoney(v, s.countryId);
    const curMode = (s.legal.wasiat && (s.legal.wasiat.willType || s.legal.wasiat.mode)) || 'equal';
    const ft = s.familyTrust;
    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const trustLocked = s.age < 18 || inPrison;
    const setupFee = LegalInheritanceEngine.getTrustSetupFee(s);
    const annualFee = LegalInheritanceEngine.getTrustAnnualFee(s);
    const trustAssetsVal = LegalInheritanceEngine.getTrustAssetsValue(s);
    const trustInvsVal = LegalInheritanceEngine.getTrustInvestmentsValue(s);
    const trustNetWorth = LegalInheritanceEngine.getTrustNetWorth(s);
    const perf = LegalInheritanceEngine.getTrustPerformancePct(s);
    const domC = LegalInheritanceEngine.getTrustDomicileCountry(s) || Utils.getCountry(s.countryId);
    const trustRates = LegalInheritanceEngine.getTrustCountryRates(domC);
    const isOffshore = Boolean(domC && domC.id && domC.id !== s.countryId);
    const relocateFee = LegalInheritanceEngine.getTrustRelocateFee ? LegalInheritanceEngine.getTrustRelocateFee(s) : 0;
    const annualFeePctStr = trustRates.annualFeeRate === 0 ? '0%' : `${Number((trustRates.annualFeeRate * 100).toFixed(2))}%`;
    const corpTaxPct = Math.round(trustRates.corporateTaxRate * 100);
    const unpaidFees = Math.max(0, Math.round(ft.unpaidFees || 0));
    const hasArrears = unpaidFees > 0;
    const arrearsRatioPct = trustNetWorth > 0 ? Math.min(100, Math.round((unpaidFees / trustNetWorth) * 100)) : (hasArrears ? 100 : 0);
    const selectedMgrYears = [1, 2, 3, 5].includes(Number(this._trustMgrYears)) ? Number(this._trustMgrYears) : 1;
    this._trustMgrYears = selectedMgrYears;
    const mgrOffers = LegalInheritanceEngine.getFundManagerOffers(s, selectedMgrYears);
    const ownedProps = (s.assets && Array.isArray(s.assets.properties)) ? s.assets.properties : [];
    const ownedInvs = Object.entries((s.assets && s.assets.portfolio) || {}).filter(([, p]) => p && p.units > 0);
    const trustAssets = Array.isArray(ft.assets) ? ft.assets : [];
    const trustInvs = Array.isArray(ft.investments) ? ft.investments.filter(h => h && h.units > 0) : [];
    const trustStatusLabel = !ft.active
      ? 'Tidak Aktif'
      : hasArrears
        ? '⚠️ Tergantung (Tunggakan Yuran)'
        : 'Aktif (Bebas Cukai Pusaka)';
    const trustStatusBg = !ft.active ? '#f1f5f9' : hasArrears ? '#fef3c7' : '#dcfce7';
    const trustStatusColor = !ft.active ? '#475569' : hasArrears ? '#92400e' : '#166534';
    const unpaidUsdEq = hasArrears && Utils.formatUsdEquivalent ? Utils.formatUsdEquivalent(unpaidFees, s.countryId) : null;
    const mgrTierLabels = { junior: 'Pengurus Dana Junior', profesional: 'Pengurus Korporat Profesional', elit: 'Pengurus Dana Elit (Padu)' };
    const perfBadge = perf.hasBaseline
      ? `<span class="cat-badge" style="background:${perf.pct >= 0 ? '#dcfce7' : '#fee2e2'};color:${perf.pct >= 0 ? '#166534' : '#991b1b'};">${perf.pct >= 0 ? '📈 +' : '📉 '}${perf.pct}%</span>`
      : `<span class="cat-badge" style="background:#f1f5f9;color:#475569;">📊 0.0%</span>`;

    this.open({
      icon: '📜',
      title: 'Pengurusan Wasiat & Yayasan Keluarga',
      subtitle: 'Undang-Undang Sivil & Tabung Yayasan Keluarga',
      bodyHtml: `
        <div class="info-banner highlight">
          <strong>🏛️ Sistem Pewarisan:</strong> ${Utils.escapeHtml(report.systemName)}<br/>
          <strong>📜 Wasiat Semasa:</strong> ${(() => {
            const wObj = s.legal && s.legal.wasiat;
            if (wObj && (wObj.mode === 'single' || wObj.willType === 'single') && wObj.soleHeirId) {
              const sole = (s.relationships || []).find(r => r && r.id === wObj.soleHeirId && r.alive && !r.disowned);
              if (sole) return `Pewaris Tunggal — ${Utils.escapeHtml(sole.name)}`;
            }
            return Utils.escapeHtml(LegalInheritanceEngine.getWasiatSummary(s));
          })()}<br/>
          Harta Peribadi Boleh Agih: <strong>${fmt(Math.max(0, report.distributable || 0))}</strong>${report.taxRatePct > 0 ? ` (Cukai Pusaka ${report.taxRatePct}%)` : ' (0% Cukai Pusaka)'}
          ${(() => {
            const aSum = (window.AssetsEngine && AssetsEngine.getAssetCashflowSummary) ? AssetsEngine.getAssetCashflowSummary(s) : null;
            const cashVal = Math.max(0, Math.round(s.money || 0));
            const invVal = Math.round(((aSum && aSum.invVal) || 0) + (s.investments || 0));
            const assetColVal = Math.round(((aSum && aSum.propVal) || 0) + ((aSum && aSum.vehVal) || 0) + ((aSum && aSum.colVal) || 0));
            const bizVal = 0;
            const loansVal = (window.LoansEngine && LoansEngine.getTotalDebt) ? Math.round(LoansEngine.getTotalDebt(s) || 0) : 0;
            const totalDebtVal = Math.round(((aSum && aSum.totalDebt) || 0) + loansVal + (s.money < 0 ? Math.abs(Math.round(s.money)) : 0));
            const parts = [];
            if (cashVal > 0) parts.push(`Tunai ${fmt(cashVal)}`);
            if (invVal > 0) parts.push(`Pelaburan ${fmt(invVal)}`);
            if (assetColVal > 0) parts.push(`Aset/Pusaka ${fmt(assetColVal)}`);
            if (bizVal > 0) parts.push(`Perniagaan ${fmt(bizVal)}`);
            if (totalDebtVal > 0) parts.push(`Hutang -${fmt(totalDebtVal)}`);
            const breakdownLine = parts.length > 0 ? `Pecahan Peribadi: ${parts.join(' • ')}` : 'Pecahan Peribadi: Tiada aset peribadi';
            const trustNote = ft.active ? ' • Tidak termasuk Tabung Yayasan Keluarga' : '';
            return `<div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.45;">${breakdownLine}${trustNote}</div>`;
          })()}
        </div>
        ${(window.GameState && GameState.getEligibleHeirs && GameState.getEligibleHeirs(s).length === 0) ? `
          <div class="info-banner" style="background:#fffbeb;border-color:#fde68a;color:#92400e;font-size:12px;margin-top:8px;">
            ⚠️ <strong>Tiada Pewaris Aktif:</strong> Anda belum mempunyai anak kandung atau anak angkat yang masih hidup. Jika anda meninggal dunia sekarang, legasi &amp; yayasan akan tamat dan anda perlu memulakan watak baharu.
          </div>
        ` : ''}

        <div class="section-heading">🏛️ Tabung Yayasan Keluarga (Eksklusif Pewaris Pemain)</div>
        <div class="migration-card" style="border-color:${ft.active && !hasArrears ? '#22c55e' : hasArrears ? '#f59e0b' : '#cbd5e1'};margin-bottom:12px;">
          <div class="mig-head">
            <div class="mig-title">🏛️ Tabung Yayasan Keluarga</div>
            <span class="cat-badge" style="background:${trustStatusBg};color:${trustStatusColor};">${trustStatusLabel}</span>
          </div>
          ${ft.active ? (() => {
            const curC = Utils.getCountry(s.countryId);
            const isUsd = !curC || (curC.currency && curC.currency.code === 'USD') || Number(curC.usdRate) === 1;
            const rateStr = curC && typeof curC.usdRate === 'number'
              ? (curC.usdRate >= 10 ? curC.usdRate.toLocaleString('en-US', { maximumFractionDigits: 2 }) : curC.usdRate.toFixed(2))
              : '1';
            const rateLabel = isUsd
              ? 'Mata Wang Semasa: <strong>USD (Asas)</strong>'
              : `Kadar Tukaran: <strong>1 USD = ${rateStr} ${Utils.escapeHtml((curC.currency && curC.currency.code) || '')}</strong>`;
            const netUsdEq = Utils.formatUsdEquivalent ? Utils.formatUsdEquivalent(trustNetWorth, s.countryId) : null;
            const cashUsdEq = Utils.formatUsdEquivalent ? Utils.formatUsdEquivalent(ft.balance, s.countryId) : null;
            return `
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:12px;line-height:1.58;">
              <div>👑 <strong>Pengasas:</strong> ${Utils.escapeHtml(ft.founderName || s.name)} (Gen ${ft.founderGen || s.generation || 1}) • <strong>Aktif: ${ft.yearsActive || 0} tahun</strong></div>
              <div style="font-size:11.5px;margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span>🏛️ Domisil Yayasan: <strong>${domC ? `${domC.flag || ''} ${Utils.escapeHtml(domC.name)}` : Utils.escapeHtml(ft.domicileCountry || s.countryId)}</strong></span>
                <span class="cat-badge" style="background:${isOffshore ? '#e0f2fe' : '#f1f5f9'};color:${isOffshore ? '#0369a1' : '#475569'};">${isOffshore ? '🌐 Luar Pesisir (Offshore)' : '📍 Domestik'}</span>
              </div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">💱 ${rateLabel}</div>
              <div style="font-size:11.5px;margin-top:3px;color:${trustRates.isTaxHaven ? '#15803d' : '#334155'};">
                🏝️ Kategori Domisil: <strong>${Utils.escapeHtml(trustRates.categoryLabel)}</strong>${trustRates.isTaxHaven ? ' <span class="cat-badge synergy">Bebas Cukai</span>' : ''}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                <button type="button" class="btn-sm secondary" id="btn-open-relocate-domicile" style="font-size:11px;padding:4px 10px;" ${hasArrears ? 'disabled' : ''}>${hasArrears ? '🔒 Pindah Domisil (Langsaikan Tunggakan Dahulu)' : '🌐 Pindah Domisil (Proksi)'}</button>
                <button type="button" class="btn-sm secondary" id="btn-open-trust-cashflow" style="font-size:11px;padding:4px 10px;">📒 Aliran Tunai Yayasan</button>
              </div>
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:6px;">
                <div>
                  <span>💰 <strong>Jumlah Nilai Bersih Yayasan:</strong> <strong style="color:#059669;">${fmt(trustNetWorth)}</strong></span>
                  ${netUsdEq ? `<div style="font-size:11px;color:#64748b;line-height:1.3;">${netUsdEq}</div>` : ''}
                </div>
                <span>Prestasi: ${perfBadge}</span>
              </div>
              <div style="font-size:11.5px;color:#475569;margin-top:5px;">
                <div>
                  Baki Tunai Yayasan: <strong>${fmt(ft.balance)}</strong>
                  ${cashUsdEq ? `<span style="font-size:10.5px;color:#64748b;margin-left:4px;">(${cashUsdEq})</span>` : ''}
                </div>
                Pelaburan (${trustInvs.length}): <strong>${fmt(trustInvsVal)}</strong> • Aset (${trustAssets.length}): <strong>${fmt(trustAssetsVal)}</strong><br/>
                ${(() => {
                  const totalGalleryNet = (window.AssetsEngine && AssetsEngine.getCollectibleDisplayFinances)
                    ? trustAssets.filter(x => x && x.trustAssetType === 'collectible' && x.isDisplayed).reduce((acc, x) => acc + (AssetsEngine.getCollectibleDisplayFinances(s, x).netRoyalty || 0), 0)
                    : 0;
                  return totalGalleryNet > 0 ? `Royalti Pameran Galeri: <strong style="color:#16a34a;">+${fmt(totalGalleryNet)}/thn</strong><br/>` : '';
                })()}
                Kadar Yuran Tahunan: <strong>${trustRates.isTaxHaven ? '0%/thn — Bebas Cukai' : `${annualFeePctStr}/thn (Maks: $${Math.round((trustRates.annualFeeCapUsd || 0) / 1000000)}M USD/thn)`}</strong> (${fmt(annualFee)}/thn) • Cukai Korporat Jualan: <strong>${corpTaxPct}%</strong>
              </div>
            </div>`;
          })() : `
            <div style="font-size:12px;color:#475569;line-height:1.55;margin-bottom:10px;">
              Tubuhkan Tabung Yayasan Keluarga untuk melindungi tunai, hartanah, pusaka &amp; pelaburan agar 100% diwarisi eksklusif oleh watak pemain generasi seterusnya (0% cukai pusaka &amp; 0% bahagian NPC).<br/>
              <span style="font-size:11.5px;color:#334155;">🏝️ Kategori Negara Semasa: <strong>${Utils.escapeHtml(trustRates.categoryLabel)}</strong> • Yuran: <strong>${annualFeePctStr}/thn</strong> • Cukai Korporat: <strong>${corpTaxPct}%</strong></span>
            </div>
          `}
          ${trustLocked ? `
            <div class="info-banner" style="font-size:11.5px;margin-bottom:0;">
              🔒 Pengurusan Tabung Yayasan Keluarga hanya dibenarkan untuk umur 18+ dan di luar tahanan.
            </div>
          ` : !ft.active ? `
            <button type="button" class="primary-btn" id="btn-trust-setup" style="width:100%;margin-bottom:6px;">
              🏛️ Daftar Domestik — ${Utils.escapeHtml((Utils.getCountry(s.countryId) || {}).name || s.countryId)} (${fmt(setupFee)})
            </button>
            <button type="button" class="btn-sm secondary" id="btn-trust-setup-offshore" style="width:100%;">
              🌐 Daftar Luar Pesisir (Melalui Proksi Guaman)
            </button>
          ` : `
            ${hasArrears ? `
              <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;font-size:12px;line-height:1.5;margin-bottom:8px;">
                <strong>⚠️ Tunggakan Yuran: ${fmt(unpaidFees)}${unpaidUsdEq ? ` (${unpaidUsdEq})` : ''}</strong><br/>
                ⏳ <strong>Pembubaran paksa dalam ${Math.max(1, 4 - (ft.unpaidStreakYears || 0))} tahun</strong> • Brek Had Hutang Kumulatif: <strong>$100M USD</strong>.<br/>
                Kemasukan/pengeluaran dana, pemindahan aset, dan pembubaran sukarela dikunci sehingga semua tunggakan dilangsaikan (jualan aset/pelaburan Yayasan kekal dibuka).
              </div>
              <button type="button" class="primary-btn" id="btn-trust-reactivate" style="width:100%;margin-bottom:8px;background:#d97706;">
                💳 Langsaikan Tunggakan Yuran (${fmt(unpaidFees)})
              </button>
            ` : ''}
            <div style="display:flex;gap:6px;margin-bottom:6px;">
              <input type="number" id="input-trust-amount" class="form-input" min="1" placeholder="${hasArrears ? 'Jumlah bayaran tunggakan (kosong = bayar penuh)' : `Jumlah (${Utils.getCountry(s.countryId).currency.symbol})`}" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--text);" />
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <button type="button" class="tab-pill" id="btn-trust-fill-50" style="font-size:11px;padding:3px 10px;" ${(hasArrears || (s.money || 0) <= 0) ? 'disabled' : ''}>50% Tunai</button>
              <button type="button" class="tab-pill" id="btn-trust-fill-100" style="font-size:11px;padding:3px 10px;" ${(hasArrears || (s.money || 0) <= 0) ? 'disabled' : ''}>Semua Tunai</button>
            </div>
            <div style="display:flex;gap:6px;margin-bottom:8px;">
              <button type="button" class="btn-sm primary" id="btn-trust-deposit" style="flex:1;" ${hasArrears ? 'disabled' : ''}>${hasArrears ? '🔒 Masukkan Dana' : '💰 Masukkan Dana ke Yayasan'}</button>
              <button type="button" class="btn-sm secondary" id="btn-trust-withdraw" style="flex:1;" ${hasArrears ? 'disabled' : ''}>${hasArrears ? '🔒 Keluarkan Dana' : '💵 Keluarkan Dana Yayasan'}</button>
            </div>
            ${(() => {
              const bp = LegalInheritanceEngine.getBulkTransferPreview ? LegalInheritanceEngine.getBulkTransferPreview(s) : { hasAny: false, hasNonCash: false };
              const bulkDisabled = hasArrears || (isOffshore ? !bp.hasNonCash : !bp.hasAny);
              const bulkLabel = isOffshore ? '📦 Pindah Semua Aset & Pusaka ke Yayasan' : '📦 Pindah Semua Harta Peribadi ke Yayasan';
              return `
                <button type="button" class="btn-sm secondary" id="btn-trust-bulk-all" style="width:100%;margin-bottom:10px;border:1px dashed #94a3b8;" ${bulkDisabled ? 'disabled' : ''}>
                  ${bulkLabel}
                </button>
              `;
            })()}

            <div class="section-heading" style="margin-top:6px;">👔 Pengurus Dana Yayasan</div>
            <div class="info-banner" style="font-size:11.5px;margin-bottom:8px;background:${ft.fundManager ? '#f0fdf4' : '#fef2f2'};border-color:${ft.fundManager ? '#86efac' : '#fca5a5'};color:${ft.fundManager ? '#166534' : '#991b1b'};">
              ${ft.fundManager
                ? `👔 Aktif: <strong>${Utils.escapeHtml(ft.fundManager.name)}</strong> (${mgrTierLabels[ft.fundManager.tier] || ft.fundManager.tier}) • <strong>Baki Kontrak: ${ft.fundManager.yearsLeft} tahun</strong>`
                : '⚠️ <strong>Tiada Pengurus Dana Aktif!</strong> Yayasan tanpa pengurus berisiko tinggi menghadapi pecah amanah dan pemantauan kerajaan.'}
            </div>
            ${(() => {
              const curMgrYrs = (ft.fundManager && Number(ft.fundManager.yearsLeft)) || 0;
              const maxMgrYrs = (LegalInheritanceEngine && LegalInheritanceEngine.MAX_FUND_MANAGER_YEARS) || 10;
              const atMax = curMgrYrs >= maxMgrYrs;
              const overCap = curMgrYrs + selectedMgrYears > maxMgrYrs;
              return `
                <div style="font-size:11px;color:var(--text-secondary);margin-bottom:6px;">
                  Yuran pengurusan berperingkat mengikut tahap (had maks setara $3M–$10M USD mengikut tahap).
                </div>
                <div class="tab-pills" style="margin-bottom:8px;">
                  ${[1, 2, 3, 5].map(y => {
                    const dis = curMgrYrs + y > maxMgrYrs;
                    return `<button type="button" class="tab-pill btn-trust-mgr-years ${selectedMgrYears === y ? 'active' : ''}" data-years="${y}" ${dis ? 'disabled' : ''}>${y} Tahun</button>`;
                  }).join('')}
                </div>
                ${atMax ? `<div style="font-size:11.5px;color:#64748b;margin-bottom:8px;">Tempoh kontrak maksimum (10 tahun) telah dicapai.</div>` : ''}
                <div class="action-list" style="margin-bottom:10px;">
                  ${mgrOffers.map(m => {
                    const feeInfo = (LegalInheritanceEngine && typeof LegalInheritanceEngine.calculateFundManagerFee === 'function')
                      ? LegalInheritanceEngine.calculateFundManagerFee(s, ft, m.tier, m.years)
                      : { feeLocal: m.cost };
                    const feeAmt = feeInfo.feeLocal;
                    return `
                    <button type="button" class="action-item btn-hire-trust-mgr" data-tier="${m.tier}" data-years="${m.years}" ${(atMax || overCap) ? 'disabled' : ''}>
                      <span class="ai-icon">${m.icon}</span>
                      <span class="ai-content">
                        <span class="ai-title">${Utils.escapeHtml(m.title)} (${m.years} Thn)</span>
                        <span class="ai-desc">${overCap ? 'Melebihi had maks 10 thn' : Utils.escapeHtml(m.desc)}</span>
                      </span>
                      <span class="ai-right cost">${fmt(feeAmt)}</span>
                    </button>
                  `;
                  }).join('')}
                </div>
              `;
            })()}

            ${(LegalInheritanceEngine && LegalInheritanceEngine.isFundManagerActive && LegalInheritanceEngine.isFundManagerActive(s)) ? (() => {
              const rep = ft.latestFundReport;
              const isLoading = Boolean(LegalInheritanceEngine && LegalInheritanceEngine._fundReportLoading);
              const currentYear = s.year || 2026;
              const renderTrustCfHtml = (filterMode) => {
                const allLogs = Array.isArray(ft.cashFlowLog) ? ft.cashFlowLog : [];
                const isAll = filterMode === 'all';
                const targetYear = isAll ? null : Number(filterMode);
                const filtered = isAll
                  ? allLogs
                  : allLogs.filter(tr => tr && Number(tr.year) === targetYear);
                const inflow = filtered.reduce((sum, tr) => sum + (tr.type === 'in' ? (Number(tr.amount) || 0) : 0), 0);
                const outflow = filtered.reduce((sum, tr) => sum + (tr.type !== 'in' ? (Number(tr.amount) || 0) : 0), 0);
                const net = inflow - outflow;
                const titleText = isAll
                  ? '📒 Penyata Aliran Tunai Yayasan (Semua Tahun)'
                  : `📒 Penyata Aliran Tunai Yayasan (Tahun ${targetYear})`;
                const pillStyle = (active) => active
                  ? 'background:var(--primary,#2563eb);color:#fff;border:1px solid var(--primary,#2563eb);'
                  : 'background:var(--bg-card);color:var(--text-main);border:1px solid var(--border-subtle);';
                return `
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-main);margin-bottom:5px;">${titleText}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="${currentYear}" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(String(filterMode) === String(currentYear))}">Tahun ${currentYear}</button>
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="${currentYear - 1}" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(String(filterMode) === String(currentYear - 1))}">Tahun ${currentYear - 1}</button>
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="all" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(isAll)}">Semua</button>
                  </div>
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:11px;margin-bottom:6px;background:var(--bg-muted);padding:6px 8px;border-radius:6px;">
                    <span>Masuk: <strong style="color:var(--green);">+${fmt(inflow)}</strong></span>
                    <span>Keluar: <strong style="color:var(--red);">-${fmt(outflow)}</strong></span>
                    <span>Bersih: <strong style="color:${net >= 0 ? 'var(--green)' : 'var(--red)'};">${net >= 0 ? '+' : '-'}${fmt(Math.abs(net))}</strong></span>
                  </div>
                  ${filtered.length === 0 ? `<div style="font-size:11px;color:var(--text-muted);">Tiada transaksi direkodkan bagi tahun ini.</div>` : `
                    <div style="display:flex;flex-direction:column;gap:4px;max-height:160px;overflow-y:auto;">
                      ${filtered.map(tr => `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10.5px;padding:4px 6px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:6px;">
                          <div style="min-width:0;">
                            <div style="font-weight:600;color:var(--text-main);">${Utils.escapeHtml(tr.label)}</div>
                            <div style="color:var(--text-muted);font-size:9.5px;">Tahun ${tr.year} (Umur ${tr.age})</div>
                          </div>
                          <div style="text-align:right;white-space:nowrap;">
                            <div style="font-weight:700;color:${tr.type === 'in' ? 'var(--green)' : 'var(--red)'};">${tr.type === 'in' ? '+' : '-'}${fmt(tr.amount)}</div>
                            <div style="color:var(--text-muted);font-size:9.5px;">Baki: ${fmt(tr.balanceAfter)}</div>
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  `}
                `;
              };
              this._renderTrustCfHtml = renderTrustCfHtml;
              const trustCfHtml = `<div id="trust-cf-section" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle);">${renderTrustCfHtml(String(currentYear))}</div>`;
              if (isLoading) {
                return `
                  <div id="trust-fund-report-card" class="migration-card" style="border-color:#94a3b8;margin-bottom:10px;padding:10px;">
                    <div style="font-size:12px;color:#475569;">⏳ <strong>Pengurus Dana sedang menyusun laporan tahunan...</strong></div>
                    ${trustCfHtml}
                  </div>
                `;
              }
              if (!rep) {
                return `
                  <div id="trust-fund-report-card" class="migration-card" style="border-color:#cbd5e1;margin-bottom:10px;padding:10px;">
                    <div style="font-size:11.5px;color:#475569;">📊 Laporan tahunan pertama daripada Pengurus Dana akan diterbitkan selepas pusingan tahun hadapan.</div>
                    ${trustCfHtml}
                  </div>
                `;
              }
              const nadaBg = rep.nadaPasaran === 'Optimis' ? '#dcfce7' : rep.nadaPasaran === 'Defensif' ? '#fee2e2' : '#fef3c7';
              const nadaCol = rep.nadaPasaran === 'Optimis' ? '#166534' : rep.nadaPasaran === 'Defensif' ? '#991b1b' : '#92400e';
              const plBg = rep.profitLossDirection === 'untung' ? '#dcfce7' : rep.profitLossDirection === 'rugi' ? '#fee2e2' : '#f1f5f9';
              const plCol = rep.profitLossDirection === 'untung' ? '#166534' : rep.profitLossDirection === 'rugi' ? '#991b1b' : '#475569';
              return `
                <div id="trust-fund-report-card" class="migration-card" style="border-color:#cbd5e1;margin-bottom:10px;padding:10px;">
                  <div class="mig-head" style="margin-bottom:6px;flex-wrap:wrap;gap:4px;">
                    <div class="mig-title" style="font-size:12.5px;">📊 Laporan Tahunan Pengurus Dana (Tahun ${rep.year})</div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;">
                      <span class="cat-badge" style="background:${nadaBg};color:${nadaCol};">${Utils.escapeHtml(rep.nadaPasaran)}</span>
                      <span class="cat-badge" style="background:${plBg};color:${plCol};">${Utils.escapeHtml(rep.profitLossFormatted)}</span>
                    </div>
                  </div>
                  <div style="font-size:12px;font-weight:700;color:#1e293b;margin-bottom:6px;">${Utils.escapeHtml(rep.tajuk)}</div>
                  <div style="font-size:11.5px;color:#334155;line-height:1.5;display:flex;flex-direction:column;gap:5px;">
                    <div><strong>📈 Untung &amp; Rugi:</strong> ${Utils.escapeHtml(rep.untungRugi)}</div>
                    <div><strong>⚠️ Aset &amp; Faktor Berisiko:</strong> ${Utils.escapeHtml(rep.asetBerisiko)}</div>
                    <div><strong>🧭 Pelan Jangka Panjang:</strong> ${Utils.escapeHtml(rep.pelanJangkaPanjang)}</div>
                  </div>
                  ${trustCfHtml}
                </div>
              `;
            })() : ''}

            ${trustAssets.length > 0 ? (() => {
              const catDefs = [
                { key: 'property', title: '🏠 Hartanah', match: a => a.trustAssetType === 'property' },
                { key: 'investment', title: '📈 Saham & Pelaburan', match: a => a.trustAssetType === 'investment' || a.trustAssetType === 'stock' },
                { key: 'business', title: '🏢 Perniagaan & Syarikat', match: a => a.trustAssetType === 'business' || a.trustAssetType === 'company' },
                { key: 'collectible', title: '🏺 Pusaka & Barangan Mewah', match: a => a.trustAssetType === 'collectible' || a.trustAssetType === 'heirloom' },
                { key: 'other', title: '📦 Aset Lain', match: () => true }
              ];
              const buckets = catDefs.map(d => ({ ...d, items: [] }));
              trustAssets.forEach(a => {
                if (!a) return;
                const b = buckets.find(cat => cat.match(a)) || buckets[buckets.length - 1];
                b.items.push(a);
              });
              const renderTrustAssetCard = (a) => {
                const isProp = a.trustAssetType === 'property';
                const isCol = a.trustAssetType === 'collectible';
                const cond = Utils.clamp(typeof a.condition === 'number' ? a.condition : 80, 0, 100);
                const repairCost = isProp && window.AssetsEngine ? AssetsEngine.getPropertyRepairCost(s, a) : 0;
                const colFin = (isCol && window.AssetsEngine && AssetsEngine.getCollectibleDisplayFinances)
                  ? AssetsEngine.getCollectibleDisplayFinances(s, a)
                  : null;
                return `
                  <div class="migration-card" style="padding:8px 10px;margin-bottom:8px;">
                    <div class="mig-head">
                      <div class="mig-title">${a.icon || '🏛️'} ${Utils.escapeHtml(a.name)} ${isProp && a.rented ? '<span class="cat-badge synergy">Disewakan</span>' : ''}${isCol && a.isDisplayed ? '<span class="cat-badge synergy">🏛️ Dipamerkan</span>' : ''}</div>
                      <strong>${fmt(a.value || 0)}</strong>
                    </div>
                    <div style="font-size:11.5px;color:#475569;margin-bottom:6px;">
                      ${isProp
                        ? `Hartanah Yayasan • Kondisi: <strong>${cond}%</strong>${cond <= 50 ? ' (Perlu baik pulih >50%)' : ''}`
                        : isCol
                          ? (() => {
                              const { cond: tc, color: tcColor, label: tcLabel } = AssetsEngine.getCollectibleConditionMeta(a);
                              return `Keadaan: <strong style="color:${tcColor};">${tc}% (${tcLabel})</strong> • ${a.isDisplayed && colFin
                                ? `🏛️ Dipamerkan di Galeri • Royalti Bersih: <strong style="color:#16a34a;">+${fmt(colFin.netRoyalty)}/thn</strong>`
                                : `📦 Disimpan dalam peti Yayasan`}`;
                            })()
                          : 'Aset Yayasan'}
                    </div>
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                      ${isProp ? `<button type="button" class="btn-sm primary btn-trust-rent-prop" data-uid="${a.uid}" style="flex:1;">${a.rented ? 'Henti Sewa' : '🔑 Sewakan'}</button>` : ''}
                      ${isProp ? `<button type="button" class="btn-sm secondary btn-trust-repair-prop" data-uid="${a.uid}" style="flex:1;" ${cond >= 100 ? 'disabled' : ''}>🔧 Baik Pulih${cond < 100 ? ` (${fmt(repairCost)})` : ''}</button>` : ''}
                      ${isCol ? (() => {
                        const cCond = typeof a.condition === 'number' ? Utils.clamp(Math.round(a.condition), 0, 100) : 100;
                        const cMaint = (window.AssetsEngine && AssetsEngine.getCollectibleMaintainCost) ? AssetsEngine.getCollectibleMaintainCost(s, a) : Math.max(1, Utils.usdToLocal(100, s.countryId || 'MY'));
                        return `<button type="button" class="btn-sm ${cCond < 100 ? 'primary' : 'secondary'} btn-trust-col-maintain" data-uid="${a.uid}" style="flex:1;" ${cCond >= 100 ? 'disabled' : ''}>${cCond < 100 ? `🛠️ Selenggara (${fmt(cMaint)})` : '✓ Keadaan Sempurna'}</button>`;
                      })() : ''}
                      ${isCol ? `<button type="button" class="btn-sm primary btn-trust-disp-col" data-uid="${a.uid}" style="flex:1;">${a.isDisplayed ? '📦 Henti Pamer' : '🏛️ Pamerkan'}</button>` : ''}
                      <button type="button" class="btn-sm secondary btn-trust-sell-asset" data-uid="${a.uid}" style="flex:1;color:#dc2626;">${isCol ? '🔨 Lelong' : '💵 Jual'} (Cukai ${corpTaxPct}%)</button>
                      <button type="button" class="btn-sm secondary btn-trust-out-asset" data-uid="${a.uid}" style="flex:1;">📤 Keluarkan</button>
                    </div>
                  </div>
                `;
              };
              return `
                <div class="section-heading" style="margin-top:6px;">🏛️ Aset Dalam Yayasan (${trustAssets.length})</div>
                ${buckets.filter(cat => cat.items.length > 0).map(cat => {
                  const sorted = cat.items.slice().sort((x, y) => (Number(y.value) || 0) - (Number(x.value) || 0));
                  const subTotal = sorted.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
                  return `
                    <div style="font-size:11.5px;font-weight:700;color:var(--text-main);margin:8px 0 5px;padding:4px 8px;background:var(--bg-muted);border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span>${cat.title} (${sorted.length})</span>
                      <span>${fmt(subTotal)}</span>
                    </div>
                    ${sorted.map(renderTrustAssetCard).join('')}
                  `;
                }).join('')}
              `;
            })() : ''}

            ${trustInvs.length > 0 ? `
              <div class="section-heading" style="margin-top:6px;">📈 Pelaburan Dalam Yayasan (${trustInvs.length})</div>
              ${trustInvs.map(h => {
                const inst = LegalInheritanceEngine.getInvestmentById(h.instId);
                const uPrice = LegalInheritanceEngine.getTrustInvestmentUnitPrice(s, h);
                const curVal = Math.round(h.units * uPrice);
                return `
                  <div class="migration-card" style="padding:8px 10px;margin-bottom:8px;">
                    <div class="mig-head">
                      <div class="mig-title">${inst ? inst.icon : '📈'} ${Utils.escapeHtml(inst ? inst.name : h.instId)}</div>
                      <strong>${fmt(curVal)}</strong>
                    </div>
                    <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                      <button type="button" class="btn-sm secondary btn-trust-sell-inv" data-inst="${h.instId}" data-frac="0.25" style="flex:1;">Jual 25%</button>
                      <button type="button" class="btn-sm secondary btn-trust-sell-inv" data-inst="${h.instId}" data-frac="0.5" style="flex:1;">Jual 50%</button>
                      <button type="button" class="btn-sm primary btn-trust-sell-inv" data-inst="${h.instId}" data-frac="1" style="flex:1;">Jual 100%</button>
                      <button type="button" class="btn-sm secondary btn-trust-out-inv" data-inst="${h.instId}" style="flex:1;">📤 Keluarkan</button>
                    </div>
                  </div>
                `;
              }).join('')}
            ` : ''}

            <div class="section-heading" style="margin-top:6px;">🏠 Pindahkan Aset &amp; Pelaburan ke Yayasan</div>
            ${(ownedProps.length + ownedInvs.length) === 0 ? `
              <div style="font-size:11.5px;color:#64748b;margin-bottom:8px;">Tiada hartanah atau pelaburan peribadi untuk dipindahkan.</div>
            ` : `
              ${ownedProps.some(p => LegalInheritanceEngine.getAssetDebtBalance(p) > 0) ? `
                <div class="info-banner" style="font-size:11.5px;margin-bottom:8px;border-left:4px solid #f59e0b;">
                  <strong>Nota:</strong> Baki pinjaman pembelian aset ini akan kekal sebagai tanggungan hutang peribadi anda dan terus dibayar setiap tahun walaupun aset dipindahkan ke Yayasan.
                </div>
              ` : ''}
              <div class="action-list" style="margin-bottom:10px;">
                ${ownedProps.map(p => {
                  const hasDebt = LegalInheritanceEngine.getAssetDebtBalance(p) > 0;
                  return `
                  <button type="button" class="action-item btn-trust-in-asset" data-atype="property" data-uid="${p.uid}">
                    <span class="ai-icon">${p.icon || '🏠'}</span>
                    <span class="ai-content">
                      <span class="ai-title">${Utils.escapeHtml(p.name)}</span>
                      <span class="ai-desc">Hartanah • Nilai: ${fmt(p.value || 0)}${hasDebt ? ' • ⚠️ Masih berhutang (hutang kekal peribadi)' : ''}</span>
                    </span>
                    <span class="ai-right free">Pindah →</span>
                  </button>
                `;
                }).join('')}
                ${ownedInvs.map(([instId, pos]) => {
                  const inst = LegalInheritanceEngine.getInvestmentById(instId);
                  const uPrice = LegalInheritanceEngine.getTrustInvestmentUnitPrice(s, { instId, units: pos.units, totalCost: pos.totalCost });
                  const val = Math.round(pos.units * uPrice);
                  return `
                  <button type="button" class="action-item btn-trust-in-inv" data-inst="${instId}">
                    <span class="ai-icon">${inst ? inst.icon : '📈'}</span>
                    <span class="ai-content">
                      <span class="ai-title">${Utils.escapeHtml(inst ? inst.name : instId)}</span>
                      <span class="ai-desc">Pelaburan • Nilai Semasa: ${fmt(val)}</span>
                    </span>
                    <span class="ai-right free">Pindah →</span>
                  </button>`;
                }).join('')}
              </div>
            `}

            <button type="button" class="ghost-btn" id="btn-trust-dissolve" style="width:100%;border-color:#fca5a5;color:#dc2626;font-weight:700;" ${hasArrears ? 'disabled' : ''}>
              ${hasArrears ? '🔒 Bubarkan Yayasan (Langsaikan Tunggakan Dahulu)' : '❌ Bubarkan Yayasan'}
            </button>
          `}
        </div>

        ${this._renderPersonalWillSection(s, curMode)}

        <button type="button" class="secondary-btn" id="btn-wasiat-back" style="width:100%;margin-top:8px;">← Kembali</button>
      `
    });

    this._bindWasiatEvents(s, ft, onBack);
  },

  _renderPersonalWillSection(s, curMode) {
    const eligibleHeirs = LegalInheritanceEngine.getEligibleWillHeirs(s);
    const curSoleId = (s.legal && s.legal.wasiat && s.legal.wasiat.soleHeirId) || '';
    const activeSole = curMode === 'single' ? eligibleHeirs.find(h => h.id === curSoleId) : null;

    return `
      <div class="section-heading">Pilih Mod Pembahagian Wasiat (Harta Peribadi)</div>
      <div class="action-list">
        <button type="button" class="action-item civil-wasiat-btn" data-mode="equal">
          <span class="ai-icon">⚖️</span>
          <span class="ai-content">
            <span class="ai-title">Pembahagian Sama Rata ${curMode === 'equal' ? '✓' : ''}</span>
            <span class="ai-desc">Pasangan &amp; semua anak (kandung serta anak angkat) menerima bahagian adil</span>
          </span>
        </button>
        <div class="action-item" style="flex-direction:column;align-items:stretch;gap:8px;cursor:default;${curMode === 'single' ? 'border-color:var(--primary);' : ''}">
          <div style="display:flex;align-items:flex-start;gap:10px;">
            <span class="ai-icon">👑</span>
            <span class="ai-content">
              <span class="ai-title">100% Kepada Seorang Pewaris (Pewaris Tunggal) ${curMode === 'single' ? '✓' : ''}</span>
              <span class="ai-desc">Seluruh harta pusaka peribadi diserahkan kepada seorang waris pilihan anda${activeSole ? ` • <strong>Aktif: ${Utils.escapeHtml(activeSole.name)}</strong>` : ''}</span>
            </span>
          </div>
          ${eligibleHeirs.length > 0 ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <select class="form-input" id="sel-sole-heir" style="flex:1;min-width:160px;padding:6px 8px;border-radius:6px;font-size:12px;">
                ${eligibleHeirs.map(h => `<option value="${h.id}" ${h.id === curSoleId ? 'selected' : ''}>${Utils.escapeHtml(h.name)} (${Utils.escapeHtml(h.role || 'Waris')})</option>`).join('')}
              </select>
              <button type="button" class="btn-sm ${curMode === 'single' ? 'primary' : 'secondary'}" id="btn-will-save-single">👑 Simpan Pewaris Tunggal</button>
            </div>
            <div style="font-size:11px;color:var(--text-muted);">Nota: Mengetepikan waris lain boleh menjejaskan hubungan keluarga.</div>
          ` : `<div style="font-size:11px;color:var(--text-muted);">Tiada pasangan atau anak sah yang layak untuk Pewaris Tunggal buat masa ini.</div>`}
        </div>
        <button type="button" class="action-item civil-wasiat-btn" data-mode="spouse_all">
          <span class="ai-icon">💍</span>
          <span class="ai-content">
            <span class="ai-title">100% Kepada Pasangan ${curMode === 'spouse_all' ? '✓' : ''}</span>
            <span class="ai-desc">Seluruh harta pusaka peribadi diserahkan kepada pasangan hidup anda</span>
          </span>
        </button>
        <button type="button" class="action-item civil-wasiat-btn" data-mode="charity">
          <span class="ai-icon">🤝</span>
          <span class="ai-content">
            <span class="ai-title">100% Yayasan Kebajikan ${curMode === 'charity' ? '✓' : ''}</span>
            <span class="ai-desc">Dermakan seluruh harta pusaka peribadi kepada tabung kebajikan awam</span>
          </span>
        </button>
      </div>
    `;
  },

  _bindWasiatEvents(s, ft, onBack) {
    document.querySelectorAll('.civil-wasiat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.setCivilWasiat(s, btn.dataset.mode);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    const setupBtn = document.getElementById('btn-trust-setup');
    if (setupBtn) setupBtn.addEventListener('click', () => {
      const res = LegalInheritanceEngine.setupFamilyTrust(s);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    const setupOffBtn = document.getElementById('btn-trust-setup-offshore');
    if (setupOffBtn) setupOffBtn.addEventListener('click', () => {
      this.showOffshoreSetupTrustModal(onBack);
    });

    const openRelocBtn = document.getElementById('btn-open-relocate-domicile');
    if (openRelocBtn) openRelocBtn.addEventListener('click', () => {
      this.showRelocateDomicileModal(onBack);
    });

    const openTrustCfBtn = document.getElementById('btn-open-trust-cashflow');
    if (openTrustCfBtn) openTrustCfBtn.addEventListener('click', () => {
      this.showTrustCashFlowModal('all', onBack);
    });

    const reactBtn = document.getElementById('btn-trust-reactivate');
    if (reactBtn) reactBtn.addEventListener('click', () => {
      const inp = document.getElementById('input-trust-amount');
      const amt = inp && inp.value && Number(inp.value) > 0 ? Number(inp.value) : null;
      const res = LegalInheritanceEngine.payTrustArrearsAndReactivate(s, amt);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    const fill50Btn = document.getElementById('btn-trust-fill-50');
    if (fill50Btn) fill50Btn.addEventListener('click', () => {
      const inp = document.getElementById('input-trust-amount');
      if (inp && (s.money || 0) > 0) inp.value = Math.floor(s.money * 0.5);
    });

    const fill100Btn = document.getElementById('btn-trust-fill-100');
    if (fill100Btn) fill100Btn.addEventListener('click', () => {
      const inp = document.getElementById('input-trust-amount');
      if (inp && (s.money || 0) > 0) inp.value = Math.floor(s.money);
    });

    const bulkBtn = document.getElementById('btn-trust-bulk-all');
    if (bulkBtn) bulkBtn.addEventListener('click', () => {
      this.showBulkTransferToTrustModal(onBack);
    });

    const depBtn = document.getElementById('btn-trust-deposit');
    if (depBtn) depBtn.addEventListener('click', () => {
      const inp = document.getElementById('input-trust-amount');
      const amt = Math.round(inp && inp.value ? Number(inp.value) : Math.max(0, Math.round(s.money * 0.25)));
      if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0 && amt > 0 && s.money >= amt && s.age >= 18 && !(s.prison && s.prison.inPrison)) {
        this.showOffshoreProxyModal('deposit', amt, onBack);
        return;
      }
      const res = LegalInheritanceEngine.depositFamilyTrust(s, amt);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    const wdrBtn = document.getElementById('btn-trust-withdraw');
    if (wdrBtn) wdrBtn.addEventListener('click', () => {
      const inp = document.getElementById('input-trust-amount');
      const amt = Math.round(inp && inp.value ? Number(inp.value) : Math.max(0, Math.round(ft.balance * 0.25)));
      if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0 && amt > 0 && ft.balance >= amt && s.age >= 18 && !(s.prison && s.prison.inPrison)) {
        this.showOffshoreProxyModal('withdraw', amt, onBack);
        return;
      }
      const res = LegalInheritanceEngine.withdrawFamilyTrust(s, amt);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    document.querySelectorAll('.btn-trust-mgr-years').forEach(btn => {
      btn.addEventListener('click', () => {
        this._trustMgrYears = Number(btn.dataset.years) || 1;
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-hire-trust-mgr').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.hireFundManager(s, btn.dataset.tier, Number(btn.dataset.years) || 1);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    const trustCfSec = document.getElementById('trust-cf-section');
    if (trustCfSec && typeof this._renderTrustCfHtml === 'function') {
      trustCfSec.addEventListener('click', (ev) => {
        const pill = ev.target && ev.target.closest ? ev.target.closest('.btn-trust-cf-filter') : null;
        if (!pill) return;
        trustCfSec.innerHTML = this._renderTrustCfHtml(pill.dataset.tcfFilter || 'all');
      });
    }

    const btnWillSingle = document.getElementById('btn-will-save-single');
    if (btnWillSingle) btnWillSingle.addEventListener('click', () => {
      const sel = document.getElementById('sel-sole-heir');
      const res = LegalInheritanceEngine.setSoleHeirWill(s, sel ? sel.value : null);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      if (res.ok && s.lastFamilyLetter && !s.lastFamilyLetter.seen) {
        this.showFamilyLetterModal(() => this.showWasiatModal(onBack));
        return;
      }
      this.showWasiatModal(onBack);
    });
    document.querySelectorAll('.btn-trust-in-asset').forEach(btn => {
      btn.addEventListener('click', () => {
        const atype = btn.dataset.atype, uid = btn.dataset.uid;
        if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0) {
          const listKey = atype === 'property' ? 'properties' : atype === 'collectible' ? 'collectibles' : 'vehicles';
          const item = ((s.assets && s.assets[listKey]) || []).find(x => x && x.uid === uid);
          if (item) {
            this.showOffshoreProxyModal('deposit', Math.max(0, Math.round(item.value || 0)), onBack, { kind: 'asset', direction: 'in', assetType: atype, uid, name: item.name });
            return;
          }
        }
        const res = LegalInheritanceEngine.transferAssetToTrust(s, atype, uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-out-asset').forEach(btn => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.uid;
        if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0) {
          const item = (ft.assets || []).find(x => x && x.uid === uid);
          if (item) {
            this.showOffshoreProxyModal('withdraw', Math.max(0, Math.round(item.value || 0)), onBack, { kind: 'asset', direction: 'out', uid, name: item.name });
            return;
          }
        }
        const res = LegalInheritanceEngine.withdrawAssetFromTrust(s, uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-in-inv').forEach(btn => {
      btn.addEventListener('click', () => {
        const instId = btn.dataset.inst;
        if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0) {
          const pos = s.assets && s.assets.portfolio && s.assets.portfolio[instId];
          if (pos && pos.units > 0) {
            const inst = (window.AssetsData && AssetsData.INVESTMENTS) ? AssetsData.INVESTMENTS.find(x => x.id === instId) : null;
            const uPrice = LegalInheritanceEngine.getTrustInvestmentUnitPrice(s, { instId, units: pos.units, totalCost: pos.totalCost });
            this.showOffshoreProxyModal('deposit', Math.max(0, Math.round(pos.units * uPrice)), onBack, { kind: 'investment', direction: 'in', instId, name: inst ? inst.name : instId });
            return;
          }
        }
        const res = LegalInheritanceEngine.transferInvestmentToTrust(s, instId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-out-inv').forEach(btn => {
      btn.addEventListener('click', () => {
        const instId = btn.dataset.inst;
        if (LegalInheritanceEngine.isTrustOffshore(s) && (ft.unpaidFees || 0) <= 0) {
          const h = (ft.investments || []).find(x => x && x.instId === instId);
          if (h && h.units > 0) {
            const inst = (window.AssetsData && AssetsData.INVESTMENTS) ? AssetsData.INVESTMENTS.find(x => x.id === instId) : null;
            const uPrice = LegalInheritanceEngine.getTrustInvestmentUnitPrice(s, h);
            this.showOffshoreProxyModal('withdraw', Math.max(0, Math.round(h.units * uPrice)), onBack, { kind: 'investment', direction: 'out', instId, name: inst ? inst.name : instId });
            return;
          }
        }
        const res = LegalInheritanceEngine.withdrawInvestmentFromTrust(s, instId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-rent-prop').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.toggleRentTrustProperty(s, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-repair-prop').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.repairTrustProperty(s, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-col-maintain').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.maintainTrustCollectible(s, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-disp-col').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.toggleDisplayTrustCollectible(s, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-sell-asset').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.sellTrustAsset(s, btn.dataset.uid);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    document.querySelectorAll('.btn-trust-sell-inv').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.sellTrustInvestment(s, btn.dataset.inst, Number(btn.dataset.frac) || 1);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showWasiatModal(onBack);
      });
    });

    const disBtn = document.getElementById('btn-trust-dissolve');
    if (disBtn) disBtn.addEventListener('click', () => {
      const res = LegalInheritanceEngine.dissolveFamilyTrust(s);
      App.toast(res.msg, res.ok ? 'culture' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    document.getElementById('btn-wasiat-back').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
      else this.close();
    });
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

  showEstateStatementModal(preselectedKidId = null) {
    const s = GameState.current;
    if (!s || !window.LegalInheritanceEngine) return;
    const report = LegalInheritanceEngine.calculateEstateStatement(s);
    const fmt = (val) => Utils.formatMoney(val, report.countryId);
    const livingKids = s.relationships.filter(r => ['Anak Lelaki', 'Anak Perempuan', 'Son', 'Daughter'].includes(r.role) && r.alive);

    const sharesRowsHtml = report.shares.map(sh => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.25);font-size:12.5px;">
        <div>
          <strong>${Utils.escapeHtml(sh.name)}</strong> <small style="opacity:0.75;">(${Utils.escapeHtml(sh.role)})</small><br/>
          <small style="opacity:0.8;">${Utils.escapeHtml(sh.fractionLabel)} • ${sh.pct}%</small>
        </div>
        <strong style="color:#0f766e;">${fmt(sh.amount)}</strong>
      </div>
    `).join('');

    const heirloomsHtml = report.heirlooms.length > 0
      ? `
        <div class="info-banner" style="background:#fefce8;border-color:#fde047;">
          <strong>🏛️ Pusaka Keluarga Bertanda (${report.heirlooms.length}):</strong><br/>
          ${report.heirlooms.map(h => `• ${Utils.escapeHtml(h.name)} (${fmt(h.value)})`).join('<br/>')}
          <br/><small>Semua Pusaka Keluarga bertanda akan diwarisi secara terus oleh pewaris pilihan anda.</small>
        </div>
      `
      : '';

    const heirButtonsHtml = livingKids.length > 0
      ? `
        <div class="section-heading">👑 Pilih Pewaris Untuk Sambung Generasi ${(s.generation || 1) + 1}</div>
        <div class="action-list">
          ${livingKids.map(k => {
            const exactAmt = report.getHeirAmount(k.id);
            const isPre = preselectedKidId && preselectedKidId === k.id;
            return `
              <button class="action-item estate-continue-kid-btn ${isPre ? 'highlight' : ''}" data-kid-id="${k.id}">
                <span class="ai-icon">${k.gender === 'female' ? '👧' : '👦'}</span>
                <span class="ai-content">
                  <span class="ai-title">Sambung sebagai ${Utils.escapeHtml(k.name)} (Umur ${k.age})</span>
                  <span class="ai-desc">Mewarisi bahagian tepat: <strong>${fmt(exactAmt)}</strong>${report.heirlooms.length > 0 ? ` + ${report.heirlooms.length} Pusaka Keluarga` : ''}</span>
                </span>
                <span class="ai-right">Warisi →</span>
              </button>
            `;
          }).join('')}
        </div>
      `
      : `
        <button class="primary-btn" id="btn-estate-continue-fallback" style="margin-top:8px;background:linear-gradient(135deg,#6d28d9,#4f46e5);">
          👑 Sahkan &amp; Sambung Sebagai Pewaris Waris Terdekat (Gen ${(s.generation || 1) + 1})
        </button>
      `;

    const jurisdictionBadge = `<div class=\"info-banner\" style=\"background:#eff6ff;border-color:#bfdbfe;margin-bottom:8px;font-weight:700;\">⚖️ Sistem Pewarisan: ${Utils.escapeHtml(report.systemName || 'Undang-Undang Sivil & Wasiat')}</div>`;

    this.open({
      icon: '📜',
      title: 'Penyata Harta Pusaka',
      subtitle: `${report.systemLabel} • ${s.name}`,
      locked: true,
      bodyHtml: `
        ${jurisdictionBadge}
        <div class="info-banner highlight" style="line-height:1.65;">
          <strong>📊 Ringkasan Pengiraan Harta Pusaka</strong><br/>
          Sistem Undang-undang: <strong>${Utils.escapeHtml(report.systemLabel)}</strong><br/>
          Jumlah Harta Kasar: <strong>${fmt(report.grossEstate)}</strong><br/>
          Tolak Hutang &amp; Gadai Janji: <strong style="color:#dc2626;">-${fmt(report.totalDebts)}</strong><br/>
          <strong>Harta Pusaka Bersih: ${fmt(report.netEstate)}</strong><br/>
          ${report.estateTax > 0 ? `Tolak Cukai Pusaka ${Utils.escapeHtml(report.countryName)} (${report.estateTaxRate}%): <strong style="color:#dc2626;">-${fmt(report.estateTaxAmount)}</strong><br/>` : ''}
          Status Wasiat: <strong>${Utils.escapeHtml(report.wasiatLabel)}</strong><br/>
          <strong>Jumlah Diagihkan Kepada Waris: ${fmt(report.distributableEstate)}</strong>
        </div>

        <div class="section-heading">🧾 Pecahan Agihan Harta Pusaka</div>
        <div class="info-banner" style="padding:8px 12px;">
          ${sharesRowsHtml || '<small>Tiada baki harta bersih untuk diagihkan.</small>'}
        </div>

        ${heirloomsHtml}
        ${heirButtonsHtml}
        <button class="ghost-btn" id="btn-estate-back-obituary" style="margin-top:8px;">← Kembali ke Obituari</button>
      `
    });

    document.querySelectorAll('.estate-continue-kid-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = GameState.continueFamilyLegacy(btn.dataset.kidId, report);
        if (next) {
          this.close(true);
          App.renderAll();
          App.toast(`👑 Menyambung legasi sebagai ${next.name} (Gen ${next.generation})!`, 'culture');
          if (window.LegacyModals && LegacyModals.checkAndToastPendingPrime) {
            setTimeout(() => LegacyModals.checkAndToastPendingPrime(), 350);
          }
        }
      });
    });

    const fbBtn = document.getElementById('btn-estate-continue-fallback');
    if (fbBtn) {
      fbBtn.addEventListener('click', () => {
        const next = GameState.continueFamilyLegacy(null, report);
        if (next) {
          this.close(true);
          App.renderAll();
          App.toast(`👑 Menyambung Dinasti Gen ${next.generation} sebagai ${next.name}!`, 'culture');
          if (window.LegacyModals && LegacyModals.checkAndToastPendingPrime) {
            setTimeout(() => LegacyModals.checkAndToastPendingPrime(), 350);
          }
        }
      });
    }

    document.getElementById('btn-estate-back-obituary').addEventListener('click', () => {
      this.showDeathSummary();
    });
  },

  // --------------------------------------------------------------------------
  // 5. HAB AKTIVITI (Budaya Tempatan, Hijrah, Pasport, Kesihatan & Lain)
  // --------------------------------------------------------------------------
  showActivities(activeSubTab = 'deck') {
    const s = GameState.current;
    // Semasa ditahan, semua aktiviti dunia luar disembunyikan sepenuhnya
    if (s && s.prison && s.prison.inPrison && s.prison.yearsLeft > 0 && window.PrisonModals) {
      PrisonModals.showDetentionActivities();
      return;
    }
    const c = Utils.getCountry(s.countryId);

    const tabsHtml = `
      <div class="tab-pills">
        <button class="tab-pill ${activeSubTab === 'deck' ? 'active' : ''}" data-sub="deck">🎲 Dek Aktiviti</button>
        <button class="tab-pill ${activeSubTab === 'culture' ? 'active' : ''}" data-sub="culture">${Utils.renderFlagHtml(c.id, c.flag)} Budaya</button>
        <button class="tab-pill ${activeSubTab === 'migrate' ? 'active' : ''}" data-sub="migrate">✈️ Hijrah</button>
        <button class="tab-pill ${activeSubTab === 'passport' ? 'active' : ''}" data-sub="passport">🛂 Pasport</button>
        <button class="tab-pill ${activeSubTab === 'lifestyle' ? 'active' : ''}" data-sub="lifestyle">💪 Gaya Hidup</button>
        <button class="tab-pill ${activeSubTab === 'crime' ? 'active' : ''}" data-sub="crime">🕶️ Jenayah</button>
      </div>
    `;

    let contentHtml = '';

    if (activeSubTab === 'deck' && window.LegacyModals && LegacyModals.renderDynamicActivitiesTab) {
      contentHtml += LegacyModals.renderDynamicActivitiesTab(s, c);
    } else if (activeSubTab === 'culture') {
      const adapt = GameState.getCurrentAdaptation();
      const parentCovers = s.age < 18 && GameState.hasLivingParent(s);
      const cultureDone = Boolean(s.cultureVisitedThisYear);
      contentHtml += `
        <div class="info-banner culture-box">
          <strong>${Utils.renderFlagHtml(c.id, c.flag)} Kehidupan di ${s.city}, ${c.name}</strong><br/>
          ${Utils.escapeHtml(c.tagline)}<br/>
          ${s.countryId !== s.birthCountryId ? `<div style="margin-top:5px;">🌍 Penyesuaian Budaya: <strong>${adapt}%</strong> (Sertai budaya tempatan untuk layak memohon PR/Warganegara!)</div>` : ''}
        </div>
        <div class="action-list">
          ${c.cultureActivities.map(act => {
            const done = cultureDone || Boolean(s.yearlyActions[act.id]);
            return `
            <button class="action-item culture-act-btn" data-act-id="${act.id}" ${done ? 'disabled' : ''}>
              <span class="ai-icon">${act.icon}</span>
              <span class="ai-content">
                <span class="ai-title">${Utils.escapeHtml(act.title)}</span>
                <span class="ai-desc">${done ? 'Selesai tahun ini' : Utils.escapeHtml(act.desc)}</span>
              </span>
              <span class="ai-right cost">${done ? 'Selesai tahun ini' : (parentCovers ? 'Mak Ayah Bayar' : Utils.formatMoney(act.cost, s.countryId))}</span>
            </button>
          `;
          }).join('')}
        </div>
      `;

      if (s.countryId !== s.birthCountryId) {
        const home = Utils.getCountry(s.birthCountryId);
        const tripCost = Utils.usdToLocal(home.flightBaseUsd + 220, s.countryId);
        contentHtml += `
          <div class="section-heading">🏡 Balik Kampung &amp; Akar Budaya</div>
          <button class="action-item" id="btn-visit-home" ${s.yearlyActions.visitHome ? 'disabled' : ''}>
            <span class="ai-icon">🛫</span>
            <span class="ai-content">
              <span class="ai-title">Bercuti Pulang ke ${home.name} ${Utils.renderFlagHtml(home.id, home.flag)}</span>
              <span class="ai-desc">Jumpa keluarga tersayang &amp; makan juadah kegemaran zaman kecil!</span>
            </span>
            <span class="ai-right cost">${Utils.formatMoney(tripCost, s.countryId)}</span>
          </button>
        `;
      }
    } else if (activeSubTab === 'migrate') {
      if (s.age < 18) {
        contentHtml += `
          <div class="info-banner highlight">
            ✈️ <strong>Hijrah Dibuka Pada Umur 18 Tahun!</strong><br/>
            Apabila cukup 18 tahun, anda boleh berhijrah ke mana-mana daripada <strong>195 negara di dunia</strong>. Mata wang anda akan ditukar secara automatik!
          </div>
        `;
      } else {
        this._migFilter = this._migFilter || { continent: 'ALL', search: '' };
        const conts = window.WORLD_CONTINENTS || [{ id: 'ALL', label: 'Semua' }];
        const q = (this._migFilter.search || '').toLowerCase();
        const cont = this._migFilter.continent || 'ALL';

        contentHtml += `
          <div class="info-banner highlight">
            ✈️ <strong>Berhijrah dari ${c.flag} ${c.name} ke 195 Negara</strong><br/>
            Simpanan anda (${Utils.formatMoney(s.money, s.countryId)}) akan ditukar ke mata wang negara destinasi!
          </div>
          <div class="country-picker-head" style="margin-bottom:6px;">
            <input type="text" id="mig-search-input" class="input-field" value="${Utils.escapeHtml(this._migFilter.search || '')}" placeholder="🔍 Cari negara destinasi (cth: Switzerland, Brazil, Jepun)..." style="flex:1;" />
            <button type="button" id="btn-mig-random" class="random-country-btn">🎲 Rawak</button>
          </div>
          <div class="tab-pills" style="margin-bottom:8px;">
            ${conts.map(ct => `<button type="button" class="tab-pill mig-cont-pill ${ct.id === cont ? 'active' : ''}" data-mcont="${ct.id}">${ct.label}</button>`).join('')}
          </div>
        `;

        const others = Object.values(window.COUNTRIES)
          .filter(x => {
            if (x.id === s.countryId) return false;
            if (cont !== 'ALL' && x.continent !== cont) return false;
            if (q && !`${x.name} ${x.id} ${x.continent || ''} ${x.currencyCode || ''}`.toLowerCase().includes(q)) return false;
            return true;
          })
          .sort((a, b) => a.name.localeCompare(b.name));

        const shown = others.slice(0, 35);
        if (shown.length === 0) {
          contentHtml += `<div class="info-banner">Tiada negara sepadan dengan carian anda.</div>`;
        } else {
          if (others.length > shown.length) {
            contentHtml += `<div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">Memaparkan ${shown.length} daripada ${others.length} negara — gunakan kotak carian atau penapis benua di atas.</div>`;
          }
          shown.forEach(dest => {
            const isCit = s.citizenships.includes(dest.id);
            const banStatus = (window.Sim && Sim.getCountryBanStatus) ? Sim.getCountryBanStatus(dest.id, s) : { banned: false };
            const isBanned = Boolean(banStatus && banStatus.banned);
            const costLocal = Sim.getMigrationCostLocal(dest.id);
            const afterCost = Math.max(0, s.money - costLocal);
            const converted = Utils.convertMoney(afterCost, s.countryId, dest.id);
            const econTier = (dest.salaryMultiplier || 0.5) >= 1.1 ? 'Ekonomi Tinggi' : (dest.salaryMultiplier || 0.5) >= 0.5 ? 'Sederhana' : 'Membangun';

            contentHtml += `
              <div class="migration-card" style="${isBanned ? 'opacity:0.78;border-color:#fecaca;background:#fef2f2;' : ''}">
                <div class="mig-head">
                  <div class="mig-title">${dest.flag} ${Utils.escapeHtml(dest.name)} ${isCit ? '<span class="residency-badge citizen">Warganegara</span>' : ''}</div>
                  ${isBanned
                    ? `<span style="font-size:11.5px;font-weight:800;color:#dc2626;">🚫 ${Utils.escapeHtml(banStatus.label)}</span>`
                    : `<span style="font-size:12px;font-weight:800;color:#dc2626;">Kos: ${Utils.formatMoney(costLocal, s.countryId)}</span>`}
                </div>
                <div class="mig-tags">
                  <span class="mig-tag">💱 ${dest.currency.code}</span>
                  <span class="mig-tag">💰 ${econTier}</span>
                  <span class="mig-tag">🧾 Cukai ${Math.round((dest.taxRate || 0) * 100)}%</span>
                  <span class="mig-tag">🛡️ ${dest.safetyIndex || 70}%</span>
                </div>
                <div class="mig-rate">
                  Anggaran baki selepas tiba: <strong>${Utils.formatMoney(converted, dest.id)}</strong>
                </div>
                <div class="mig-actions">
                  ${isBanned ? `
                    <button class="btn-sm secondary" style="grid-column:span 2;color:#b91c1c;" disabled>
                      🔒 ${Utils.escapeHtml(banStatus.label)}
                    </button>
                  ` : isCit ? `
                    <button class="btn-sm primary mig-go-btn" style="grid-column:span 2;" data-dest="${dest.id}" data-visa="work">
                      ✈️ Pulang ke ${Utils.escapeHtml(dest.name)} (Tanpa Visa!)
                    </button>
                  ` : `
                    <button class="btn-sm primary mig-go-btn" data-dest="${dest.id}" data-visa="work">💼 Visa Kerja</button>
                    <button class="btn-sm secondary mig-go-btn" data-dest="${dest.id}" data-visa="${s.education.hasDegree ? 'investor' : 'student'}">
                      ${s.education.hasDegree ? '💎 Visa Pelabur' : '🎓 Visa Pelajar'}
                    </button>
                  `}
                </div>
              </div>
            `;
          });
        }
      }
    } else if (activeSubTab === 'passport') {
      const birthC = Utils.getCountry(s.birthCountryId);
      const adapt = GameState.getCurrentAdaptation();
      const isCitizen = s.citizenships.includes(s.countryId);

      const displayName = window.CharacterStatus ? CharacterStatus.getDisplayNameWithTitles(s) : s.name;
      const occ = window.CharacterStatus ? CharacterStatus.getDisplayOccupation(s) : { title: 'Tiada Pekerjaan', badge: '—', secondaryRole: null };
      const inc = window.CharacterStatus ? CharacterStatus.getTotalAnnualIncome(s) : { grossLocal: 0, netLocal: 0, breakdown: [] };
      const incBreakdownStr = inc.breakdown.length > 0
        ? `<br/><small style="opacity:0.85;">Sumber: ${inc.breakdown.map(b => `${b.icon} ${Utils.escapeHtml(b.label)} (${Utils.formatMoney(b.gross, s.countryId)}/thn)`).join(' • ')}</small>`
        : '';

      const wasiatSummary = (window.LegalInheritanceEngine && LegalInheritanceEngine.getWasiatSummary)
        ? LegalInheritanceEngine.getWasiatSummary(s)
        : ((s.legal && s.legal.wasiat && s.legal.wasiat.mode) ? `Mod Wasiat: ${s.legal.wasiat.mode}` : 'Pembahagian Sama Rata');

      const edObj = s.education || {};
      const edLvlInfo = (window.EducationData && EducationData.LEVEL_INFO[edObj.educationLevel || 'none']) || { icon: '📄', label: 'Tiada/Sekolah' };
      const edFieldObj = (window.EducationData && edObj.educationField) ? EducationData.getField(edObj.educationField) : null;
      const earnedCerts = (window.EducationData && Array.isArray(edObj.certificates))
        ? edObj.certificates.map(cid => EducationData.CERTIFICATES.find(x => x.id === cid)).filter(Boolean)
        : [];

      if (window.EduCareerEngine && EduCareerEngine.ensureFields) EduCareerEngine.ensureFields(s);
      const activeCgpa = (edObj.activeStudy && typeof edObj.activeStudy.currentCgpa === 'number') ? edObj.activeStudy.currentCgpa : null;
      const shownCgpa = activeCgpa !== null ? activeCgpa : (typeof edObj.graduatedCgpa === 'number' ? edObj.graduatedCgpa : null);
      const cgpaLabel = shownCgpa !== null ? ` • PNGK ${activeCgpa !== null ? 'Semasa' : 'Akhir'}: <strong>${shownCgpa.toFixed(2)}</strong>` : '';
      const deansBadge = edObj.hasDeansAward ? ` <span class="cat-badge rare">🏅 Anugerah Dekan (${edObj.deansAwardCount || 1}x)</span>` : '';
      contentHtml += `
        <div class="info-banner highlight">
          <strong>🛂 Biodata &amp; Pasport ${Utils.escapeHtml(displayName)}</strong><br/>
          Pekerjaan / Peranan: <strong>${occ.icon || '👤'} ${Utils.escapeHtml(occ.title)}</strong> <span class="cat-badge synergy">${Utils.escapeHtml(occ.badge)}</span>${occ.secondaryRole ? `<br/>Peranan Sampingan: <strong>${Utils.escapeHtml(occ.secondaryRole)}</strong>` : ''}<br/>
          Jumlah Tahun Bekerja: <strong>${s.totalYearsWorked || 0} tahun</strong> • Tabung (${Utils.escapeHtml(c.retirementScheme || 'KWSP')}): <strong>${Utils.formatMoney(s.retirementFund || 0, s.countryId)}</strong>${(s.pensionAnnual || 0) > 0 ? ` • Pencen: <strong>${Utils.formatMoney(s.pensionAnnual, s.countryId)}/thn</strong>` : ''}<br/>
          Pendidikan Tertinggi: <strong>${edLvlInfo.icon} ${Utils.escapeHtml(edLvlInfo.label)}${edFieldObj ? ` — ${Utils.escapeHtml(edFieldObj.name)}` : ''}</strong>${cgpaLabel}${deansBadge}<br/>
          Pendapatan Tahunan: <strong>${Utils.formatMoney(inc.grossLocal, s.countryId)}/thn</strong> (Bersih: ${Utils.formatMoney(inc.netLocal, s.countryId)}/thn)${incBreakdownStr}<br/>
          Tempat Lahir: ${birthC.flag} ${s.birthCity}, ${birthC.name} (${s.heritageLabel})<br/>
          Status Perkahwinan: <strong>${s.married ? '💍 Berkahwin' : (s.maritalStatus ? `🕊️ ${Utils.escapeHtml(this._fmtMaritalStatus(s.maritalStatus))}` : 'Bujang')}</strong><br/>
          Status Wasiat: <strong>${Utils.escapeHtml(wasiatSummary)}</strong><br/>
          Status Semasa: <strong>${c.flag} ${c.name} — ${App._residencyLabel(s.residencyStatus)}</strong> (${s.yearsInCurrentCountry} tahun)<br/>
          Kewarganegaraan: ${s.citizenships.map(id => `${Utils.getCountry(id).flag} ${Utils.getCountry(id).name}`).join(', ')}
        </div>
        ${earnedCerts.length > 0 ? `
          <div class="info-banner" style="background:#f0fdf4;border-color:#bbf7d0;">
            <strong>📜 Sijil &amp; Kursus Profesional Dimiliki (${earnedCerts.length})</strong><br/>
            ${earnedCerts.map(ct => `• ${ct.icon} <strong>${Utils.escapeHtml(ct.title)}</strong> <small style="opacity:0.8;">(${Utils.escapeHtml(ct.group)} • +${ct.salaryBonusPct}% gaji)</small>`).join('<br/>')}
          </div>
        ` : ''}
        ${s.age >= 18 && window.LegalInheritanceEngine ? `<button class="secondary-btn" id="btn-biodata-wasiat" style="width:100%;margin-bottom:10px;">📜 Urus Wasiat &amp; Perancangan Pusaka</button>` : ''}
      `;


      if (!isCitizen) {
        const nextStep = s.residencyStatus === 'PR' ? `Warganegara ${c.name}` : `Penduduk Tetap (PR)`;
        const reqYears = s.residencyStatus === 'PR' ? 20 : 7;
        const reqText = s.residencyStatus === 'PR'
          ? `Memerlukan 20+ tahun menetap (${s.yearsInCurrentCountry}/20 thn) & 65%+ Penyesuaian Budaya`
          : `Memerlukan 7+ tahun menetap (${s.yearsInCurrentCountry}/7 thn) & 40%+ Penyesuaian Budaya`;
        const renewalInfo = (window.Sim && Sim.getImmigrationRenewalInfo) ? Sim.getImmigrationRenewalInfo(s) : { applies: false };
        const renewalHtml = renewalInfo && renewalInfo.applies ? `
          <div style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:11.5px;color:#334155;">
            🔄 Pembaharuan ${Utils.escapeHtml(renewalInfo.label)}: <strong>setiap ${renewalInfo.intervalYears} tahun</strong> (auto-tolak)<br/>
            ⏳ Pembaharuan Seterusnya: <strong>${renewalInfo.yearsUntilRenewal} tahun lagi</strong> (Umur ${renewalInfo.nextRenewalAge}) • Anggaran Yuran: <strong>${Utils.formatMoney(renewalInfo.feeLocal, s.countryId)}</strong>
          </div>
        ` : '';
        contentHtml += `
          <div class="info-banner culture-box">
            <strong>🌍 Penyesuaian Budaya di ${c.name}: ${adapt}%</strong><br/>
            Langkah Seterusnya: <strong>Mohon ${nextStep}</strong><br/>
            <small>${reqText}</small>
            ${renewalHtml}
          </div>
          <button class="primary-btn" id="btn-upgrade-residency">🛂 Mohon ${nextStep}</button>
        `;
      }

      contentHtml += `<div class="section-heading">📖 Cop Pasport (${s.passportStamps.length})</div><div class="stamps-grid">`;
      s.passportStamps.forEach((st, i) => {
        const sc = Utils.getCountry(st.countryId);
        contentHtml += `
          <div class="stamp-card ${i === s.passportStamps.length - 1 ? 'active' : ''}">
            <div class="stamp-top"><span>${sc.flag} ${sc.name}</span><span>${st.year}</span></div>
            <div class="stamp-meta">${Utils.escapeHtml(st.city)} • Umur ${st.age}</div>
            <div class="stamp-meta"><strong>${Utils.escapeHtml(st.type)}</strong></div>
          </div>
        `;
      });
      contentHtml += `</div>`;
    } else if (activeSubTab === 'lifestyle') {
      const gymCost = Utils.usdToLocal(25, s.countryId);
      const vacationCost = s.age < 18 ? Utils.usdToLocal(40, s.countryId) : Utils.usdToLocal(180, s.countryId);
      const therapyCost = s.age < 18 ? 0 : Utils.usdToLocal(120, s.countryId);
            const charityCost = Utils.usdToLocal(35, s.countryId);
      const curStress = Math.round((s.alignment && s.alignment.stress) || 0);
      const stressTierLabel = curStress >= 90
        ? '🚨 Tekanan Melampau (Risiko Masuk Hospital / Strok)'
        : curStress >= 75
        ? '⚠️ Burnout / Kritikal (Jejas Kesihatan & Emosi)'
        : curStress >= 50
        ? '🟠 Stres Tinggi (-10% Peluang Kerjaya / Misi)'
        : '🟢 Terkawal';
      const stressColor = curStress >= 75 ? '#ef4444' : curStress >= 50 ? '#f59e0b' : '#22c55e';
      const activeStressIllnesses = Array.isArray(s.stressIllnesses) && s.stressIllnesses.length > 0
        ? `<div style="margin-top:4px;font-size:0.78rem;color:#fca5a5;">🩺 Penyakit Akibat Stres: <strong>${s.stressIllnesses.map(i => Utils.escapeHtml(i)).join(', ')}</strong></div>`
        : '';
      const usedActs = Array.isArray(s.yearlyActions.usedActivitiesThisYear) ? s.yearlyActions.usedActivitiesThisYear : [];
      const docPubDone = usedActs.includes('doc_pub');
      const docPrivDone = usedActs.includes('doc_priv');
      const canAffordPub = c.healthcare.doctorCost === 0 || s.money >= c.healthcare.doctorCost;
      const canAffordPriv = c.healthcare.privateCost === 0 || s.money >= c.healthcare.privateCost;
      const canAffordGym = s.age < 18 || s.money >= gymCost;
      const canAffordVac = s.money >= vacationCost;
      const canAffordTherapy = s.age < 18 || s.money >= therapyCost;
      const canAffordCharity = s.age < 18 || s.money >= charityCost;
      contentHtml += `
        <div class="section-heading">🏥 Kesihatan di ${c.name} (${c.healthcare.type})</div>
        <div class="info-banner">${Utils.escapeHtml(c.healthcare.desc)}</div>
        <div class="info-banner" style="border-left:3px solid ${stressColor};margin-top:6px;">
          <div>🧠 <strong>Tahap Stres Semasa: ${curStress}%</strong> — <span style="color:${stressColor};font-weight:700;">${stressTierLabel}</span></div>
          ${activeStressIllnesses}
        </div>
        <div class="action-list">
          <button class="action-item" id="btn-open-hospital" style="border-color:${Array.isArray(s.illnesses) && s.illnesses.length > 0 ? '#ef4444' : '#3b82f6'};">
            <span class="ai-icon">🏥</span>
            <span class="ai-content">
              <span class="ai-title">Hospital &amp; Klinik${Array.isArray(s.illnesses) && s.illnesses.length > 0 ? ` (${s.illnesses.length} Penyakit Aktif)` : ''}</span>
              <span class="ai-desc">${(s.prison && s.prison.inPrison) ? 'Klinik Penjara — rawatan asas semasa dalam tahanan' : 'Pemeriksaan kesihatan, Klinik Awam, Hospital Pakar Swasta, rawatan penyakit &amp; Cuti Sakit (MC)'}</span>
            </span>
            <span class="ai-right">${Array.isArray(s.illnesses) && s.illnesses.length > 0 ? 'Rawat →' : 'Buka →'}</span>
          </button>
        </div>

        <div class="section-heading">🧘‍♂️ Pengurusan Stres &amp; Kesihatan Mental</div>
        <div class="action-list">
          <button class="action-item" id="act-gym" ${s.yearlyActions.gym || !canAffordGym ? 'disabled' : ''}>
            <span class="ai-icon">🏃‍♂️</span>
            <span class="ai-content">
              <span class="ai-title">Bersenam / Joging</span>
              <span class="ai-desc">${s.yearlyActions.gym ? 'Selesai tahun ini' : 'Lakukan aktiviti kecergasan fizikal secara aktif'}</span>
            </span>
            <span class="ai-right cost">${s.yearlyActions.gym ? 'Selesai tahun ini' : (s.age < 18 ? 'Percuma' : Utils.formatMoney(gymCost, s.countryId))}</span>
          </button>
          <button class="action-item" id="act-vacation-rest" ${s.yearlyActions.vacationRest || !canAffordVac ? 'disabled' : ''}>
            <span class="ai-icon">🏖️</span>
            <span class="ai-content">
              <span class="ai-title">Bercuti / Rehat</span>
              <span class="ai-desc">${s.yearlyActions.vacationRest ? 'Selesai tahun ini' : 'Luangkan masa bercuti &amp; rehatkan minda'}</span>
            </span>
            <span class="ai-right cost">${s.yearlyActions.vacationRest ? 'Selesai tahun ini' : Utils.formatMoney(vacationCost, s.countryId)}</span>
          </button>
          <button class="action-item" id="act-counseling" ${s.yearlyActions.counselingTherapy || !canAffordTherapy ? 'disabled' : ''}>
            <span class="ai-icon">🛋️</span>
            <span class="ai-content">
              <span class="ai-title">Sesi Kaunseling / Terapi</span>
              <span class="ai-desc">${s.yearlyActions.counselingTherapy ? 'Selesai tahun ini' : 'Dapatkan bantuan pakar psikologi untuk kesejahteraan mental'}</span>
            </span>
            <span class="ai-right cost">${s.yearlyActions.counselingTherapy ? 'Selesai tahun ini' : (s.age < 18 ? 'Percuma' : Utils.formatMoney(therapyCost, s.countryId))}</span>
          </button>
          <button class="action-item" id="act-family-hobby" ${s.yearlyActions.familyHobby ? 'disabled' : ''}>
            <span class="ai-icon">🎨</span>
            <span class="ai-content">
              <span class="ai-title">Luangkan Masa Bersama Keluarga / Hobi</span>
              <span class="ai-desc">${s.yearlyActions.familyHobby ? 'Selesai tahun ini' : 'Aktiviti santai bersama orang tersayang &amp; hobi kegemaran'}</span>
            </span>
            <span class="ai-right">${s.yearlyActions.familyHobby ? 'Selesai tahun ini' : 'Percuma'}</span>
          </button>
          <button class="action-item" id="act-meditate" ${s.yearlyActions.meditate ? 'disabled' : ''}>
            <span class="ai-icon">🧘</span>
            <span class="ai-content">
              <span class="ai-title">Tenangkan Fikiran di Taman</span>
              <span class="ai-desc">${s.yearlyActions.meditate ? 'Selesai tahun ini' : 'Ambil angin segar &amp; tenangkan fikiran di taman'}</span>
            </span>
            <span class="ai-right">${s.yearlyActions.meditate ? 'Selesai tahun ini' : 'Percuma'}</span>
          </button>
        </div>

        <div class="section-heading">💪 Minda &amp; Pembangunan Diri</div>
        <div class="action-list">
          <button class="action-item" id="act-community-charity" ${s.yearlyActions.communityCharity || !canAffordCharity ? 'disabled' : ''}>
            <span class="ai-icon">🤝</span>
            <span class="ai-content">
              <span class="ai-title">Sukarelawan &amp; Kebajikan Komuniti</span>
              <span class="ai-desc">${s.yearlyActions.communityCharity ? 'Selesai tahun ini' : 'Luangkan masa membantu komuniti setempat dan menyumbang kepada kebajikan'}</span>
            </span>
            <span class="ai-right cost">${s.yearlyActions.communityCharity ? 'Selesai tahun ini' : (s.age < 18 ? 'Percuma' : Utils.formatMoney(charityCost, s.countryId))}</span>
          </button>
          <button class="action-item" id="act-library" ${s.yearlyActions.library ? 'disabled' : ''}>
            <span class="ai-icon">📚</span>
            <span class="ai-content">
              <span class="ai-title">Ke Perpustakaan Awam</span>
              <span class="ai-desc">${s.yearlyActions.library ? 'Selesai tahun ini' : 'Luangkan masa membaca bahan ilmiah di perpustakaan'}</span>
            </span>
            <span class="ai-right">${s.yearlyActions.library ? 'Selesai tahun ini' : 'Percuma'}</span>
          </button>
        </div>

        ${(s.age >= 18 || (s.age >= 16 && !(s.licenses && s.licenses.moto && s.licenses.car))) ? `
          <div class="section-heading">🏛️ Perkhidmatan &amp; Urusan Rasmi</div>
          <div class="action-list">
            ${s.age >= 18 ? `
              <button class="action-item" id="btn-open-loans" style="border-color:${Array.isArray(s.loans) && s.loans.length > 0 ? '#f59e0b' : '#3b82f6'};">
                <span class="ai-icon">💳</span>
                <span class="ai-content">
                  <span class="ai-title">Pinjaman &amp; Hutang${Array.isArray(s.loans) && s.loans.length > 0 ? ` (${s.loans.length} Aktif)` : ''}</span>
                  <span class="ai-desc">Pinjaman Bank, Skor Kredit, Pinjaman Ah Long &amp; bayaran ansuran hutang</span>
                </span>
                <span class="ai-right">Buka →</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      `;
    } else if (activeSubTab === 'crime') {
      const crimeOpts = s.age >= 14 ? Sim.getYearlyCrimeOptions(s) : [];
      const doneIds = Array.isArray(s.yearlyActions.crimesDoneIds) ? s.yearlyActions.crimesDoneIds : [];
      const usedAttempts = s.yearlyActions.crimeCount || 0;
      const maxAttempts = 3;
      const crimesDoneTotal = s.crimesCommitted || 0;
      const crimRep = s.criminalRep || 0;
      const heat = (s.alignment && s.alignment.notoriety) || 0;
      const mafiaCardHtml = '';

      contentHtml += `
        <div class="info-banner" style="border-left:4px solid #334155;">
          <strong>🕶️ Jenayah &amp; Aktiviti Gelap</strong><br/>
          <span style="font-size:12px;">Operasi Berjaya: <strong>${crimesDoneTotal}</strong> • Reputasi Gelap: <strong>${crimRep}%</strong> • Haba Polis: <strong>${heat}%</strong></span>
        </div>
        ${heat > 0 ? `
          <div class="action-list" style="margin-bottom:10px;">
            <button type="button" class="action-item" id="btn-cool-police-heat" ${s.yearlyActions.coolHeatTried ? 'disabled' : ''}>
              <span class="ai-icon">🕵️</span>
              <span class="ai-content">
                <span class="ai-title">Aktiviti Rawak Kurangkan Haba Polis</span>
                <span class="ai-desc">${s.yearlyActions.coolHeatTried ? 'Sudah dicuba tahun ini' : 'Cuba aktiviti rawak untuk sejukkan haba polis (mungkin berkurangan atau tiada perubahan)'}</span>
              </span>
            </button>
          </div>
        ` : ''}
        <div class="section-heading">🕶️ Sindiket Mafia</div>
        <div class="action-list" style="margin-bottom:10px;">
          ${mafiaCardHtml}
        </div>
        ${(() => {
          const rawDarkList = (s.age >= 7 && window.Sim && Sim.getYearlyDarkActivities) ? Sim.getYearlyDarkActivities(s) : [];
          const hasCyberScam = crimeOpts.some(cr => /siber|penipuan|scam/i.test(`${cr.id} ${cr.title}`));
          const darkList = rawDarkList.filter(act => !(hasCyberScam && /penipuan dalam talian|scam|siber/i.test(`${act.id} ${act.title}`)));
          const doneDark = Array.isArray(s.yearlyActions.darkDoneIds) ? s.yearlyActions.darkDoneIds : [];
          const totalUsed = (usedAttempts || 0) + (s.yearlyActions.darkCount || 0);
          const canShowDark = s.age >= 14 || darkList.length > 0;
          if (!canShowDark) {
            return `<div class="info-banner">Aktiviti jenayah jalanan dibuka pada umur 14+, manakala Sindiket Mafia terbuka pada umur 18+.</div>`;
          }
          return `
            <div class="section-heading">Pilihan Aktiviti Gelap Tahun Ini (Percubaan: ${Math.min(maxAttempts, totalUsed)}/${maxAttempts})</div>
            <div class="action-list">
              ${s.age >= 14 ? crimeOpts.map(cr => {
                const isDone = doneIds.includes(cr.id) || totalUsed >= maxAttempts;
                return `
                  <button class="action-item crime-btn" data-crime="${cr.id}" ${isDone ? 'disabled' : ''}>
                    <span class="ai-icon">${cr.icon}</span>
                    <span class="ai-content">
                      <span class="ai-title">${Utils.escapeHtml(cr.title)}</span>
                      <span class="ai-desc">${Utils.escapeHtml(cr.desc)}</span>
                    </span>
                  </button>
                `;
              }).join('') : ''}
              ${darkList.map(act => {
                const isDone = doneDark.includes(act.id) || totalUsed >= maxAttempts || Boolean(s.prison && s.prison.inPrison);
                return `
                  <button type="button" class="action-item dark-deck-btn ${doneDark.includes(act.id) ? 'act-done-card' : ''}" data-dark-id="${act.id}" ${isDone ? 'disabled' : ''}>
                    <span class="ai-icon">${act.icon}</span>
                    <span class="ai-content">
                      <span class="ai-title">${Utils.escapeHtml(act.title)}</span>
                      <span class="ai-desc">${Utils.escapeHtml(act.desc)}</span>
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          `;
        })()}
      `;
    }

    this.open({
      icon: '🌍',
      title: 'Aktiviti & Dunia',
      subtitle: `${c.flag} ${s.city}, ${c.name}`,
      bodyHtml: tabsHtml + contentHtml
    });

    document.querySelectorAll('.tab-pill').forEach(pill => {
      pill.addEventListener('click', () => this.showActivities(pill.dataset.sub));
    });

    if ((activeSubTab === 'deck' || activeSubTab === 'crime') && window.LegacyModals && LegacyModals.bindDynamicActivities) {
      LegacyModals.bindDynamicActivities(() => this.showActivities(activeSubTab));
    }

    document.querySelectorAll('.culture-act-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = c.cultureActivities.find(a => a.id === btn.dataset.actId);
        const res = Sim.doCultureActivity(act);
        App.toast(res.msg, res.ok ? 'culture' : 'error');
        App.renderAll();
        this.showActivities('culture');
      });
    });

    const visitHomeBtn = document.getElementById('btn-visit-home');
    if (visitHomeBtn) {
      visitHomeBtn.addEventListener('click', () => {
        const home = Utils.getCountry(s.birthCountryId);
        const cost = Utils.usdToLocal(home.flightBaseUsd + 220, s.countryId);
        if (s.money < cost) {
          App.toast(`Perlukan ${Utils.formatMoney(cost, s.countryId)} untuk tiket pulang!`, 'error');
          return;
        }
        s.money -= cost;
        if (cost > 0 && window.GameState && GameState.logCashFlow) {
          GameState.logCashFlow(s, -cost, `Tiket Pulang Bercuti (${home.name})`, 'gaya_hidup');
        }
        s.yearlyActions.visitHome = true;
        GameState.adjustStats({ happiness: 20, health: 4 });
        s.relationships.filter(r => r.alive && r.countryId === s.birthCountryId).forEach(r => {
          r.closeness = Utils.clamp(r.closeness + 15);
        });
        GameState.addJournalEntry(
          `🛫 Terbang pulang bercuti ke ${home.name} ${home.flag}! Melepas rindu dengan keluarga dan menikmati juadah tanah air!`,
          'culture'
        );
        GameState.save();
        App.renderAll();
        App.toast(`Percutian indah ke ${home.name}!`, 'success');
        this.showActivities('culture');
      });
    }

    const migSearch = document.getElementById('mig-search-input');
    if (migSearch) {
      migSearch.addEventListener('input', (e) => {
        this._migFilter = this._migFilter || { continent: 'ALL', search: '' };
        this._migFilter.search = e.target.value;
        const pos = e.target.selectionStart;
        Utils.debounceKey('mig-country-search', () => {
          this.showActivities('migrate');
          const nextInput = document.getElementById('mig-search-input');
          if (nextInput) {
            nextInput.focus();
            try { nextInput.setSelectionRange(pos, pos); } catch (err) {}
          }
        }, 160);
      });
    }

    document.querySelectorAll('.mig-cont-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        this._migFilter = this._migFilter || { continent: 'ALL', search: '' };
        this._migFilter.continent = pill.dataset.mcont;
        this.showActivities('migrate');
      });
    });

    const migRand = document.getElementById('btn-mig-random');
    if (migRand) {
      migRand.addEventListener('click', () => {
        const others = Object.values(window.COUNTRIES).filter(x => x.id !== s.countryId);
        const picked = Utils.pick(others);
        if (picked) {
          this._migFilter = { continent: 'ALL', search: picked.name };
          this.showActivities('migrate');
        }
      });
    }

    document.querySelectorAll('.mig-go-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const destId = btn.dataset.dest;
        const visaType = btn.dataset.visa;
        const spouse = Sim.getMarriedSpouse ? Sim.getMarriedSpouse(s) : null;
        if (spouse) {
          this.showSpouseMigrationDiscussionModal(destId, visaType);
          return;
        }
        const res = Sim.migrateToCountry(destId, visaType);
        if (res.ok) {
          this.close(true);
          App.renderAll();
          App.toast(res.msg, 'culture');
          if (res.arrivalEvent) {
            setTimeout(() => this.showEvent(res.arrivalEvent), 260);
          }
        } else {
          App.toast(res.msg, 'error');
          App.renderAll();
        }
      });
    });

    const biodataWasiatBtn = document.getElementById('btn-biodata-wasiat');
    if (biodataWasiatBtn) {
      biodataWasiatBtn.addEventListener('click', () => {
        this.showWasiatModal(() => this.showActivities('passport'));
      });
    }

    const resBtn = document.getElementById('btn-upgrade-residency');
    if (resBtn) {
      resBtn.addEventListener('click', () => {
        const res = Sim.upgradeResidency();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showActivities('passport');
      });
    }

    const openHospitalBtn = document.getElementById('btn-open-hospital');
    if (openHospitalBtn) openHospitalBtn.addEventListener('click', () => {
      this.showHospitalModal();
    });

    const openLoansBtn = document.getElementById('btn-open-loans');
    if (openLoansBtn) openLoansBtn.addEventListener('click', () => {
      this.showLoansModal('bank');
    });

    const docPub = document.getElementById('act-doc-pub');
    if (docPub) docPub.addEventListener('click', () => {
      const res = Sim.visitDoctor(false);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });
    const docPriv = document.getElementById('act-doc-priv');
    if (docPriv) docPriv.addEventListener('click', () => {
      const res = Sim.visitDoctor(true);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const charityBtn = document.getElementById('act-community-charity');
    if (charityBtn) charityBtn.addEventListener('click', () => {
      const res = Sim.doCommunityCharity();
      App.toast(res.msg, res.ok ? 'culture' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const gymBtn = document.getElementById('act-gym');
    if (gymBtn) gymBtn.addEventListener('click', () => {
      const res = Sim.doExerciseJogging();
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const vacRestBtn = document.getElementById('act-vacation-rest');
    if (vacRestBtn) vacRestBtn.addEventListener('click', () => {
      const res = Sim.takeVacationRest();
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const counselBtn = document.getElementById('act-counseling');
    if (counselBtn) counselBtn.addEventListener('click', () => {
      const res = Sim.attendCounselingTherapy();
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const famHobbyBtn = document.getElementById('act-family-hobby');
    if (famHobbyBtn) famHobbyBtn.addEventListener('click', () => {
      const res = Sim.spendFamilyHobbyTime();
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const libBtn = document.getElementById('act-library');
    if (libBtn) libBtn.addEventListener('click', () => {
      s.yearlyActions.library = true;
      const gain = Utils.randInt(1, 3);
      GameState.adjustStats({ smarts: gain, happiness: 2 });
      GameState.addJournalEntry(`📚 Meluangkan petang yang tenang membaca di Perpustakaan Awam ${s.city}.`);
      GameState.save();
      App.renderAll();
      App.toast(`Sesi membaca selesai!`, 'success');
      this.showActivities('lifestyle');
    });

    const medBtn = document.getElementById('act-meditate');
    if (medBtn) medBtn.addEventListener('click', () => {
      s.yearlyActions.meditate = true;
      GameState.adjustStats({ happiness: 8, health: 4 });
      if (window.KarmaEndings) KarmaEndings.adjustAlignment({ stress: -6 });
      GameState.addJournalEntry(`🧘 Bertenang dan berjalan santai di taman rekreasi.`);
      GameState.save();
      App.renderAll();
      App.toast('Fikiran lebih tenang!', 'success');
      this.showActivities('lifestyle');
    });

    const driveBtn = document.getElementById('act-driving-test');
    if (driveBtn) driveBtn.addEventListener('click', () => {
      if (window.AssetModals && AssetModals.showLicenseHubModal) {
        AssetModals.showLicenseHubModal(() => this.showActivities('lifestyle'));
        return;
      }
      const res = Sim.takeDrivingTest('car');
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showActivities('lifestyle');
    });

    const coolHeatBtn = document.getElementById('btn-cool-police-heat');
    if (coolHeatBtn) {
      coolHeatBtn.addEventListener('click', () => {
        const res = Sim.tryRandomCoolHeatActivity();
        App.toast(res.msg, !res.ok ? 'error' : (res.unchanged ? 'info' : 'success'));
        App.renderAll();
        this.showActivities('crime');
      });
    }

    document.querySelectorAll('.crime-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = Sim.commitCrime(btn.dataset.crime);
        App.toast(res.msg, res.ok ? 'culture' : 'error');
        App.renderAll();
        if (res.arrestEvent) {
          this.showEvent(res.arrestEvent);
        } else {
          this.showActivities('crime');
        }
      });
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

  // --------------------------------------------------------------------------
  // 5B. PENGURUS SLOT SIMPANAN (5 SLOT + GOOGLE CLOUD SAVE)
  // --------------------------------------------------------------------------
  _formatSlotTime(ts) {
    if (!ts) return 'Baru disimpan';
    try {
      const d = new Date(ts);
      return d.toLocaleString('ms-MY', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return 'Baru disimpan';
    }
  },

  async showSaveSlotsModal(confirmDeleteSlotId = null, lastOpError = null, openedFrom = null, useCache = false) {
    const fb = window.FirebaseService;
    const reqId = ++this._slotModalReqId;
    if (openedFrom !== null && openedFrom !== undefined) {
      this._slotModalOpenedFrom = openedFrom;
    } else if (!this._slotModalOpenedFrom) {
      this._slotModalOpenedFrom = 'main';
    }
    const backSource = this._slotModalOpenedFrom;

    const canReuseCache = Boolean((confirmDeleteSlotId !== null || useCache) && this._cachedSlotsSnapshot && (Date.now() - (this._cachedSlotsAt || 0) < 30000));
    let mergedRes;
    if (canReuseCache) {
      mergedRes = this._cachedSlotsSnapshot;
    } else {
      this.open({
        icon: '☁️',
        title: 'Slot Simpanan & Cloud Save',
        subtitle: 'Urus sehingga 5 kehidupan berasingan (Slot 1 – Slot 5)',
        bodyHtml: `<div class="info-banner">🔄 Memuatkan senarai slot...</div>`,
        _isSlotModalRender: true
      });
      const timeoutFallback = new Promise(resolve => setTimeout(() => resolve({
        slots: (this._cachedSlotsSnapshot && this._cachedSlotsSnapshot.slots) || [],
        isCloud: Boolean(fb && fb.isSignedIn && fb.isSignedIn()),
        activeSlotId: GameState.activeSlotId || 'slot_1',
        cloudError: true,
        offline: true,
        source: 'timeout',
        totalBytes: 0,
        errorDetail: 'Sambungan Cloud perlahan',
        errorMsg: 'Sambungan ke pelayan Cloud mengambil masa terlalu lama.'
      }), 5000));
      mergedRes = await Promise.race([GameState.getMergedSlots(), timeoutFallback]);
      if (mergedRes && mergedRes.source !== 'timeout') {
        this._cachedSlotsSnapshot = mergedRes;
        this._cachedSlotsAt = Date.now();
      }
    }

    const {
      slots,
      isCloud,
      activeSlotId,
      cloudError,
      offline,
      source,
      totalBytes,
      errorDetail,
      errorMsg
    } = mergedRes;
    if (reqId !== this._slotModalReqId) return;
    if (window.App && App.renderStartAuthBar) App.renderStartAuthBar();

    const formatSyncTime = (ts) => {
      if (!ts) return '';
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    };
    const formatKB = (bytes) => {
      const b = Number(bytes || 0);
      if (!b || b <= 0) return '0 KB';
      if (b < 1024) return '1 KB';
      return `${Math.round(b / 1024)} KB`;
    };

    const isGuest = Boolean(window.GameState && GameState.isGuest && GameState.isGuest());
    const syncTimeStr = (isCloud && fb.syncState === 'synced' && fb.lastSyncAt) ? ` (${formatSyncTime(fb.lastSyncAt)})` : '';
    let syncBadgeText = isGuest ? '👤 Mod Tetamu (Tiada Simpanan)' : '💾 Mod Tempatan';
    let syncBadgeColor = '#475569';
    if (isCloud) {
      if (fb.syncState === 'syncing') {
        syncBadgeText = '🔄 Menyegerak...';
        syncBadgeColor = '#2563eb';
      } else if (fb.syncState === 'offline' || offline) {
        syncBadgeText = '⚠️ Mod Luar Talian';
        syncBadgeColor = '#d97706';
      } else if (fb.syncState === 'error' || cloudError) {
        syncBadgeText = `⚠️ Ralat Sync${fb.syncErrorDetail ? `: ${Utils.escapeHtml(fb.syncErrorDetail)}` : ''}`;
        syncBadgeColor = '#dc2626';
      } else if (fb.syncState === 'synced') {
        syncBadgeText = `☁️ Disegerakkan${syncTimeStr}`;
        syncBadgeColor = '#16a34a';
      } else {
        syncBadgeText = '☁️ Sedia';
        syncBadgeColor = '#475569';
      }
    }

    const backBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <button type="button" id="slots-btn-back" class="secondary-btn" style="padding:6px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">
          ← Kembali${backSource === 'menu' ? ' ke Menu' : ''}
        </button>
        ${isCloud ? `<button type="button" id="slots-btn-force-sync" class="btn-sm primary" style="padding:6px 10px;font-size:11.5px;">🔄 Segerak Cloud Sekarang</button>` : ''}
      </div>
    `;

    let authBarHtml = '';
    if (isCloud) {
      const u = fb.user;
      const shortUid = (fb.getShortUid && fb.getShortUid()) || String(u.uid || '').slice(-6);
      const effectiveSource = source || fb.lastSyncSource;
      const sourceLabel = effectiveSource === 'server'
        ? 'Pelayan'
        : effectiveSource === 'cache'
          ? 'Cache'
          : '—';
      const bytesForDiag = totalBytes || fb.lastPayloadBytes || 0;
      const avatar = u.photoURL
        ? `<img src="${Utils.escapeHtml(u.photoURL)}" alt="" style="width:34px;height:34px;border-radius:999px;object-fit:cover;flex-shrink:0;" referrerpolicy="no-referrer" />`
        : `<span style="width:34px;height:34px;border-radius:999px;background:#e0e7ff;display:grid;place-items:center;font-size:16px;flex-shrink:0;">👤</span>`;
      authBarHtml = `
        <div class="info-banner" style="background:#f8fafc;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            ${avatar}
            <div style="min-width:0;flex:1;">
              <div style="font-weight:700;font-size:13px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${Utils.escapeHtml(u.displayName || u.email || 'Pengguna Google')}</div>
              <div style="font-size:11.5px;font-weight:600;color:${syncBadgeColor};">${syncBadgeText}</div>
            </div>
          </div>
          <div style="margin-top:8px;padding-top:7px;border-top:1px dashed #e2e8f0;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:#64748b;font-weight:600;">
            <span>🪪 ID: <code style="background:#e2e8f0;color:#0f172a;padding:1px 5px;border-radius:4px;">${Utils.escapeHtml(shortUid)}</code></span>
            <span>•</span>
            <span>📡 Sumber: <strong style="color:${effectiveSource === 'server' ? '#15803d' : '#b45309'};">${sourceLabel}</strong></span>
            <span>•</span>
            <span>📦 Saiz: <strong>${formatKB(bytesForDiag)}</strong></span>
          </div>
        </div>
      `;
    } else {
      const authErr = fb && fb.lastAuthError ? fb.lastAuthError : null;
      const errHost = (authErr && authErr.hostname) || (window.location && window.location.hostname) || '';
      const errBoxHtml = authErr ? `
        <div id="slots-auth-error-box" style="margin-top:8px;padding:9px 11px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:12px;line-height:1.48;">
          <strong>⚠️ Log Masuk Google Gagal</strong><br/>
          Kod Ralat: <code style="background:#fee2e2;padding:1px 5px;border-radius:4px;font-weight:700;">${Utils.escapeHtml(authErr.code)}</code><br/>
          Domain Semasa: <code style="background:#fee2e2;padding:1px 5px;border-radius:4px;font-weight:700;user-select:all;">${Utils.escapeHtml(errHost)}</code><br/>
          <span style="display:block;margin-top:4px;color:#7f1d1d;">${Utils.escapeHtml(authErr.hint || authErr.msg)}</span>
        </div>
      ` : '';
      authBarHtml = `
        <div class="info-banner" style="background:${isGuest ? '#fffbeb' : '#f8fafc'};${isGuest ? 'border-color:#fde68a;color:#92400e;' : ''}">
          <div style="font-size:12px;color:${isGuest ? '#92400e' : '#475569'};margin-bottom:8px;">
            ${isGuest
              ? '⚠️ <strong>Mod Tetamu:</strong> Progres sesi ini disimpan sementara dalam memori sahaja dan <strong>TIDAK disimpan</strong> secara tempatan atau ke Cloud. Log masuk dengan Google untuk menyimpan permainan anda.'
              : '💾 <strong>Mod Tempatan:</strong> Simpanan anda kini disimpan dalam pelayar ini. Log masuk Google untuk menyegerakkan semua 5 slot ke Cloud.'}
          </div>
          <button type="button" id="slots-btn-login" class="primary-btn" style="width:100%;">🔐 Log Masuk dengan Google (Cloud Save)</button>
          ${errBoxHtml}
        </div>
      `;
    }

    const opErrorBanner = lastOpError ? `
      <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;font-size:12px;line-height:1.45;">
        <strong>❌ Operasi Cloud Gagal</strong><br/>
        <span>${Utils.escapeHtml(lastOpError)}</span>
      </div>
    ` : '';

    const cloudErrorBanner = cloudError ? (offline ? `
      <div class="info-banner" style="background:#fffbeb;border-color:#fde68a;color:#92400e;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="font-size:12px;line-height:1.45;">
          <strong>⚠️ Mod Luar Talian</strong> (${Utils.escapeHtml(errorDetail || 'offline')})<br/>
          ${source === 'cache'
            ? 'Memaparkan salinan daripada <strong>Cache</strong> pelayar. Sambung internet &amp; tekan <em>Segerak Cloud Sekarang</em> untuk menarik data terkini dari pelayan.'
            : `${Utils.escapeHtml(errorMsg || 'Tiada sambungan internet ke pelayan Cloud.')}`}
          <br/><span style="opacity:0.9;">Tindakan menulis/memadam dikunci sementara bagi melindungi simpanan Cloud anda.</span>
        </div>
        <button type="button" id="slots-btn-retry-cloud" class="btn-sm primary" style="background:#d97706;">🔄 Cuba Lagi</button>
      </div>
    ` : `
      <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="font-size:12px;line-height:1.45;">
          <strong>❌ Ralat Pelayan Cloud</strong> (<code style="background:#fee2e2;padding:1px 4px;border-radius:4px;">${Utils.escapeHtml(errorDetail || 'unknown')}</code>)<br/>
          ${Utils.escapeHtml(errorMsg || 'Gagal memuatkan senarai slot dari pelayan Firestore.')}<br/>
          Tindakan menimpa atau mencipta slot baru dikunci sementara bagi melindungi simpanan Cloud anda.
        </div>
        <button type="button" id="slots-btn-retry-cloud" class="btn-sm primary" style="background:#dc2626;">🔄 Cuba Lagi</button>
      </div>
    `) : '';

    const canSaveCurrentHere = Boolean(isCloud && !cloudError && !GameState.isGuestMode && GameState.current);

    const slotsHtml = GameState.SLOT_IDS.map((slotId, idx) => {
      const slotNum = idx + 1;
      const item = slots[slotId];
      const isActive = slotId === activeSlotId;
      if (!item) {
        return `
          <div class="migration-card" style="border-style:dashed;background:#f8fafc;">
            <div class="mig-head">
              <div class="mig-title">📂 Slot ${slotNum} ${isActive ? '<span class="cat-badge synergy">Aktif</span>' : ''}</div>
              <span style="font-size:11.5px;color:#64748b;">${cloudError ? 'Status Cloud Tidak Pasti' : 'Kosong'}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">
              ${canSaveCurrentHere ? `
                <button type="button" class="btn-sm primary slot-save-current-btn" data-slot="${slotId}" style="width:100%;" ${cloudError ? 'disabled' : ''}>
                  💾 Simpan Permainan Semasa di Sini
                </button>
              ` : ''}
              <button type="button" class="btn-sm ${canSaveCurrentHere ? 'secondary' : 'primary'} slot-new-btn" data-slot="${slotId}" style="width:100%;" ${cloudError ? 'disabled' : ''}>
                ${cloudError ? '🔒 Dikunci (Luar Talian / Ralat)' : '➕ Mula Kehidupan Baru di Slot Ini'}
              </button>
            </div>
          </div>
        `;
      }

      const confirming = confirmDeleteSlotId === slotId;
      const srcBadge = isCloud
        ? (item.source === 'cache'
            ? '<span class="cat-badge" style="background:#fef3c7;color:#92400e;">📦 Cache</span>'
            : '<span class="cat-badge synergy">☁️ Cloud</span>')
        : '<span class="cat-badge">💾 Tempatan</span>';

      return `
        <div class="migration-card" style="${isActive ? 'border-color:#3b82f6;' : ''}">
          <div class="mig-head">
            <div class="mig-title">
              ${item.countryFlag || '🌍'} ${Utils.escapeHtml(item.characterName)}
              ${isActive ? '<span class="cat-badge synergy">Aktif</span>' : ''}
            </div>
            ${srcBadge}
          </div>
          <div style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:8px;">
            <strong>Slot ${slotNum}</strong> • Umur <strong>${item.age} thn</strong> • Gen ${item.generation || 1} • ${Utils.escapeHtml(item.country || 'Dunia')}<br/>
            💼 ${Utils.escapeHtml(item.career || 'Tiada Kerjaya')} • 💰 <strong>${Utils.escapeHtml(item.netWorthFormatted || String(item.netWorth || 0))}</strong><br/>
            <span style="font-size:11px;opacity:0.8;">🕒 Disimpan: ${Utils.escapeHtml(this._formatSlotTime(item.updatedAt || item.savedAt))}</span>
          </div>
          ${confirming ? `
            <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px;margin-bottom:6px;font-size:12px;color:#991b1b;">
              ⚠️ Pasti mahu memadam <strong>Slot ${slotNum} (${Utils.escapeHtml(item.characterName)})</strong> secara kekal dari Cloud? Slot lain tidak akan terjejas.
              <div style="display:flex;gap:6px;margin-top:6px;">
                <button type="button" class="btn-sm primary slot-confirm-del-btn" data-slot="${slotId}" style="flex:1;background:#dc2626;" ${cloudError ? 'disabled' : ''}>🗑️ Ya, Padam</button>
                <button type="button" class="btn-sm secondary slot-cancel-del-btn" style="flex:1;">Batal</button>
              </div>
            </div>
          ` : `
            ${canSaveCurrentHere ? `
              <button type="button" class="btn-sm primary slot-save-current-btn" data-slot="${slotId}" style="width:100%;margin-bottom:6px;">
                ${isActive ? '💾 Kemas Kini Simpanan' : '💾 Timpa dengan Permainan Semasa'}
              </button>
            ` : ''}
            <div class="mig-actions" style="grid-template-columns:repeat(2,1fr);">
              <button type="button" class="btn-sm ${canSaveCurrentHere ? 'secondary' : 'primary'} slot-load-btn" data-slot="${slotId}">▶ Muatkan</button>
              <button type="button" class="btn-sm secondary slot-del-btn" data-slot="${slotId}" style="color:#dc2626;" ${cloudError ? 'disabled' : ''}>🗑️ Padam</button>
            </div>
          `}
        </div>
      `;
    }).join('');

    this.open({
      icon: '☁️',
      title: 'Slot Simpanan & Cloud Save',
      subtitle: 'Urus sehingga 5 kehidupan berasingan (Slot 1 – Slot 5)',
      bodyHtml: `
        ${backBarHtml}
        ${authBarHtml}
        ${opErrorBanner}
        ${cloudErrorBanner}
        <div class="section-heading">📂 Senarai Slot Simpanan (Slot 1 – Slot 5)</div>
        ${slotsHtml}
      `
    });

    const backBtn = document.getElementById('slots-btn-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (backSource === 'menu') {
          this.showMenu();
        } else {
          this.close(true);
        }
      });
    }

    const retryCloudBtn = document.getElementById('slots-btn-retry-cloud');
    if (retryCloudBtn) {
      retryCloudBtn.addEventListener('click', () => this.showSaveSlotsModal(null, null));
    }

    const forceSyncBtn = document.getElementById('slots-btn-force-sync');
    if (forceSyncBtn) {
      forceSyncBtn.addEventListener('click', async () => {
        forceSyncBtn.disabled = true;
        forceSyncBtn.textContent = '🔄 Menyegerak...';
        const res = await GameState.pullCloudAndRefreshActive();
        if (res && res.cloudError) {
          const errText = `${res.errorDetail || 'error'}: ${res.errorMsg || 'Gagal menghubungi pelayan Cloud.'}`;
          App.toast(`⚠️ ${errText}`, 'error');
          this.showSaveSlotsModal(null, errText);
          return;
        }
        if (res && res.updated) {
          App.renderAll();
          App.toast('☁️ Simpanan terkini berjaya ditarik terus dari pelayan Cloud!', 'success');
        } else {
          App.toast('☁️ Semua slot sudah 100% selaras dengan pelayan Cloud.', 'success');
        }
        this.showSaveSlotsModal(null, null);
      });
    }

    const loginBtn = document.getElementById('slots-btn-login');
    if (loginBtn) {
      loginBtn.addEventListener('click', async () => {
        if (!window.FirebaseService) {
          App.toast('Perkhidmatan Firebase sedang dimuatkan...', 'error');
          return;
        }
        const res = await FirebaseService.signInWithGoogle();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (App.renderStartAuthBar) App.renderStartAuthBar();
        this.showSaveSlotsModal();
      });
    }

    document.querySelectorAll('.slot-load-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.slot;
        const item = slots[sid];
        if (!item) return;
        const res = await App.runWithCloudProgress('load', async () => {
          const curActive = GameState.getActiveSlotId({ allowNull: true });
          if (GameState.current && curActive && curActive !== sid) {
            await GameState.syncActiveSlotToCloud('switch_slot');
          }
          GameState.loadSlotPayload(sid, item);
          return { ok: true };
        });
        if (res && res.busy) return;
        this.close(true);
        App.showGameScreen();
        App.renderAll();
        if (GameState.current && !GameState.current.alive) {
          setTimeout(() => this.showDeathSummary(), 200);
        } else {
          App.toast(`▶ Menyambung Slot ${sid.replace('slot_', '')}: ${item.characterName}`, 'success');
        }
      });
    });

    document.querySelectorAll('.slot-save-current-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.slot;
        if (!sid) return;
        const res = await App.handleSaveCurrentToSlot(sid, slots[sid] || null);
        if (res && (res.busy || res.cancelled)) return;
        this.showSaveSlotsModal(null, res && res.ok === false ? (res.msg || 'Gagal menyimpan ke pelayan Cloud.') : null);
      });
    });

    document.querySelectorAll('#modal-body .slot-new-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const sid = btn.dataset.slot;
        if (!sid) return;
        btn.disabled = true;

        // 1. Jika sedang bermain di slot lain, simpan & segerakkan slot semasa dahulu secara selamat sebelum menukar activeSlotId
        const prevSlotId = GameState.getActiveSlotId({ allowNull: true });
        if (GameState.current && prevSlotId && prevSlotId !== sid) {
          const syncRes = await App.runWithCloudProgress('save', async () => {
            try {
              return await GameState.saveSlotDirectToCloud(prevSlotId, GameState.current);
            } catch (err) {
              console.warn('[Slots] Gagal segerak cloud sebelum tukar slot:', err);
              return { ok: false, msg: 'Gagal menyegerak slot sebelum ini ke Cloud.' };
            }
          });
          if (syncRes && syncRes.busy) {
            btn.disabled = false;
            return;
          }
          if (syncRes && syncRes.ok === false) {
            App.toast(syncRes.msg || 'Cloud Save gagal, meneruskan ke slot baharu...', 'error');
          }
        }

        // 2. Kosongkan watak aktif dalam memori sebelum menukar activeSlotId supaya slot baharu tidak ditimpa
        GameState.cancelPendingAutoSave();
        GameState.current = null;
        GameState.setActiveSlotId(sid);

        // 3. Tutup modal serta-merta dan buka skrin Cipta Watak Baru untuk slot ini
        this.close(true);
        App.showStartScreen({ targetSlotId: sid, skipSave: true });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        App.toast(`📂 Sedia mencipta watak baru di Slot ${sid.replace('slot_', '')}!`, 'culture');
      });
    });

    document.querySelectorAll('.slot-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showSaveSlotsModal(btn.dataset.slot);
      });
    });

    document.querySelectorAll('.slot-cancel-del-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showSaveSlotsModal(null, null, null, true));
    });

    document.querySelectorAll('.slot-confirm-del-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.slot;
        let res = null;
        try {
          if (this._slotActionInProgress) return;
          this._slotActionInProgress = true;
          try {
            res = await App.runWithCloudProgress('delete', () => GameState.deleteSlot(sid));
            this._cachedSlotsSnapshot = null;
          } finally {
            this._slotActionInProgress = false;
          }
          if (res && res.busy) return;
          App.toast((res && res.msg) || 'Slot telah dipadam.', res && res.ok === false ? 'error' : 'culture');
        } catch (err) {
          res = { ok: false, msg: 'Gagal memadam slot simpanan.' };
          App.toast(res.msg, 'error');
        } finally {
          if (App.cloudProgress && App.cloudProgress.active) {
            App.cloudProgress.active = false;
            App.renderCloudProgressOverlay();
          }
          if (!res || !res.busy) {
            this.showSaveSlotsModal(null, res && res.ok === false ? (res.msg || 'Gagal memadam slot.') : null);
          }
        }
      });
    });
  },

  // --------------------------------------------------------------------------
  // 6. MENU & DEWAN LEGASI
  // --------------------------------------------------------------------------
  showMenu() {
    const history = GameState.getHistory();
    const unlocked = window.KarmaEndings ? KarmaEndings.getUnlocked() : { endings: [], modes: [] };
    const totalEndings = window.KarmaEndings ? KarmaEndings.ENDINGS_CATALOG.length : 12;
    const totalModes = window.KarmaEndings ? KarmaEndings.MODES_LIST.length : 6;

    let histHtml = history.length === 0
      ? `<div class="info-banner">Belum ada rekod kehidupan tamat. Jalani kehidupan penuh untuk membuka penamat rahsia!</div>`
      : history.map(h => `
          <div class="info-banner">
            <strong>${h.ribbon.icon} ${Utils.escapeHtml(h.name)}</strong> — Umur ${h.age} thn • <strong>${h.ribbon.name}</strong><br/>
            Negara: ${h.countriesLivedIn.map(id => Utils.getCountry(id).flag).join(' → ')} • Harta Akhir: ${h.netWorthFormatted}
          </div>
        `).join('');

    const endingsHtml = window.KarmaEndings ? `
      <div class="section-heading">🗝️ Penamat Rahsia (${unlocked.endings.length}/${totalEndings}) • Mod Dicuba (${unlocked.modes.length}/${totalModes})</div>
      <div class="endings-grid">
        ${KarmaEndings.ENDINGS_CATALOG.map(e => {
          const has = unlocked.endings.includes(e.id);
          return `<div class="ending-chip ${has ? 'unlocked' : 'locked'}"><span>${has ? e.icon : '🔒'}</span><span>${has ? e.title : 'Penamat Rahsia'}</span></div>`;
        }).join('')}
      </div>
    ` : '';

    const isMuted = Utils.isMuted ? Utils.isMuted() : !!window._wlMuted;
    const activeSlotNum = GameState.getActiveSlotId().replace('slot_', '');
    const isCloudLoggedIn = Boolean(window.FirebaseService && FirebaseService.isLoggedIn());
    const toddlerLocked = Boolean(window.App && App._isToddlerLocked && App._isToddlerLocked());
    const inPrison = Boolean(GameState.current && GameState.current.prison && GameState.current.prison.inPrison);

    this.open({
      icon: '🌍',
      title: 'Menu WorldLife',
      subtitle: `Slot Aktif: Slot ${activeSlotNum} • Legasi, Tetapan & Cloud Save`,
      bodyHtml: `
        <div class="action-list">
          <button class="action-item" id="menu-open-slots">
            <span class="ai-icon">📂</span>
            <span class="ai-content">
              <span class="ai-title">Urus Slot Simpanan (Slot 1 – Slot 5)</span>
              <span class="ai-desc">${isCloudLoggedIn ? '☁️ Cloud Save Aktif — Tukar, sambung atau padam slot' : 'Simpanan tempatan & Log Masuk Google Cloud Save'}</span>
            </span>
          </button>
          <button class="action-item" id="menu-cloud-sync">
            <span class="ai-icon">☁️</span>
            <span class="ai-content">
              <span class="ai-title">Simpan ke Cloud (Slot ${activeSlotNum})</span>
              <span class="ai-desc">${isCloudLoggedIn ? 'Segerakkan kemajuan terkini ke Firestore Cloud' : 'Log masuk Google untuk menyimpan ke Cloud'}</span>
            </span>
          </button>
          <button class="action-item" id="menu-open-legacy" ${toddlerLocked ? 'disabled' : ''}>
            <span class="ai-icon">👑</span>
            <span class="ai-content">
              <span class="ai-title">Legasi Keluarga &amp; Pencapaian Dinasti</span>
              <span class="ai-desc">${toddlerLocked ? 'Dibuka selepas umur 4 tahun' : 'Salasilah, Reputasi Keluarga, Status Legasi &amp; Generasi Perdana'}</span>
            </span>
          </button>
          <button class="action-item" id="menu-open-social" ${toddlerLocked || inPrison ? 'disabled' : ''}>
            <span class="ai-icon">📱</span>
            <span class="ai-content">
              <span class="ai-title">Laman Sosial, Viral &amp; Sesi Date</span>
              <span class="ai-desc">${inPrison ? 'Akses telefon dan media sosial diharamkan sepenuhnya di dalam tahanan.' : (toddlerLocked ? 'Dibuka selepas umur 4 tahun' : 'Bina pengikut, kerjaya viral &amp; cari pasangan')}</span>
            </span>
          </button>
          <button class="action-item" id="menu-open-passport" ${toddlerLocked || inPrison ? 'disabled' : ''}>
            <span class="ai-icon">🛂</span>
            <span class="ai-content">
              <span class="ai-title">Lihat Pasport &amp; Profil</span>
              <span class="ai-desc">${inPrison ? 'Pasport ditahan sehingga hari pembebasan' : (toddlerLocked ? 'Dibuka selepas umur 4 tahun' : 'Semak negara, cop pasport &amp; biodata')}</span>
            </span>
          </button>
          <button class="action-item" id="menu-new-life">
            <span class="ai-icon">✨</span>
            <span class="ai-content">
              <span class="ai-title">Kembali ke Menu Utama / Watak Baru</span>
              <span class="ai-desc">Simpan automatik &amp; kembali ke skrin utama</span>
            </span>
          </button>
        </div>

        <div class="section-heading">⚙️ Tetapan Bunyi &amp; Sandaran Data (.json)</div>
        <div class="action-list">
          <button class="action-item" id="menu-toggle-sound">
            <span class="ai-icon">${isMuted ? '🔇' : '🔊'}</span>
            <span class="ai-content">
              <span class="ai-title">Kesan Bunyi: ${isMuted ? 'Senyap (Dimatikan)' : 'Aktif'}</span>
              <span class="ai-desc">Klik untuk ${isMuted ? 'mengaktifkan semula' : 'mematikan'} kesan bunyi sintetizer ringan (0 KB)</span>
            </span>
            <span class="ai-right">${isMuted ? 'Hidupkan' : 'Senyapkan'}</span>
          </button>
          <button class="action-item" id="menu-export-save">
            <span class="ai-icon">💾</span>
            <span class="ai-content">
              <span class="ai-title">Eksport Save (.json)</span>
              <span class="ai-desc">Muat turun fail sandaran watak semasa, legasi dinasti &amp; penamat rahsia</span>
            </span>
            <span class="ai-right">Muat Turun</span>
          </button>
          <button class="action-item" id="menu-import-save">
            <span class="ai-icon">📂</span>
            <span class="ai-content">
              <span class="ai-title">Import Save (.json)</span>
              <span class="ai-desc">Muat naik &amp; sahkan fail sandaran .json untuk memulihkan permainan</span>
            </span>
            <span class="ai-right">Pilih Fail</span>
          </button>
          <input type="file" id="menu-import-file-input" accept=".json,application/json" class="hidden" />
          ${isCloudLoggedIn ? `
          <button class="action-item" id="menu-logout" style="border-color:#fecaca;background:#fef2f2;">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title" style="color:#b91c1c;">Log Keluar Akaun Google</span>
              <span class="ai-desc" style="color:#991b1b;">Tutup sesi Cloud Save dan kembali ke skrin log masuk</span>
            </span>
            <span class="ai-right" style="color:#dc2626;font-weight:700;">Log Keluar</span>
          </button>` : ''}
        </div>

        ${endingsHtml}
        <div class="section-heading">🏆 Dewan Kehidupan Lalu (${history.length})</div>
        ${histHtml}
      `
    });

    document.getElementById('menu-open-slots').addEventListener('click', () => {
      this.showSaveSlotsModal(null, null, 'menu');
    });
    document.getElementById('menu-cloud-sync').addEventListener('click', async () => {
      if (!window.FirebaseService || !FirebaseService.isLoggedIn()) {
        this.showSaveSlotsModal(null, null, 'menu');
        return;
      }
      const res = await App.runWithCloudProgress('save', () => GameState.syncActiveSlotToCloud('manual'));
      if (res && res.busy) return;
      App.toast(res.msg, res.ok ? 'success' : 'error');
    });
    document.getElementById('menu-open-legacy').addEventListener('click', () => {
      if (GameState.current && window.LegacyModals) LegacyModals.showFamilyLegacy();
    });
    document.getElementById('menu-open-social').addEventListener('click', () => {
      if (GameState.current && GameState.current.alive && window.ModeModals) ModeModals.showSocialHub('social');
    });
    document.getElementById('menu-new-life').addEventListener('click', () => {
      this.close(true);
      App.showStartScreen();
    });
    document.getElementById('menu-open-passport').addEventListener('click', () => {
      this.showActivities('passport');
    });

    document.getElementById('menu-toggle-sound').addEventListener('click', () => {
      const nextMuted = !(Utils.isMuted ? Utils.isMuted() : !!window._wlMuted);
      if (Utils.setMuted) Utils.setMuted(nextMuted);
      else window._wlMuted = nextMuted;
      if (!nextMuted && Utils.playTone) Utils.playTone('success');
      App.toast(nextMuted ? '🔇 Kesan bunyi dimatikan.' : '🔊 Kesan bunyi diaktifkan!', 'culture');
      this.showMenu();
    });

    const menuLogoutBtn = document.getElementById('menu-logout');
    if (menuLogoutBtn) {
      menuLogoutBtn.addEventListener('click', async () => {
        const confirmed = window.confirm('Pasti mahu log keluar daripada akaun ini? Pastikan kemajuan terkini sudah disimpan.');
        if (!confirmed) return;
        const uidBefore = (window.FirebaseService && FirebaseService.user && FirebaseService.user.uid) || null;
        const res = await FirebaseService.signOutUser();
        if (res && res.ok) {
          if (uidBefore && GameState.clearAccountLocalCache) GameState.clearAccountLocalCache(uidBefore);
          GameState.resetSessionState({ clearCurrent: true });
          this.close(true);
          if (window.App) {
            if (App.renderStartAuthBar) App.renderStartAuthBar();
            if (App.showEntryGate) App.showEntryGate();
          }
        }
        App.toast((res && res.msg) || 'Anda telah log keluar.', res && res.ok ? 'culture' : 'error');
      });
    }

    document.getElementById('menu-export-save').addEventListener('click', () => {
      const bundle = GameState.buildExportBundle();
      const jsonStr = JSON.stringify(bundle, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const gen = (bundle.dynasty && bundle.dynasty.generation) || (bundle.current && bundle.current.generation) || 1;
      const safeName = ((bundle.current && bundle.current.name) || 'worldlife')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      a.href = url;
      a.download = `worldlife-save-gen${gen}-${safeName || 'backup'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      App.toast('💾 Fail sandaran .json berjaya dimuat turun!', 'success');
    });

    const importBtn = document.getElementById('menu-import-save');
    const fileInput = document.getElementById('menu-import-file-input');
    importBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const res = GameState.importBundle(parsed);
          if (!res.ok) {
            App.toast(`❌ Import gagal: ${res.msg}`, 'error');
            return;
          }
          this.close(true);
          if (GameState.current && GameState.current.alive) {
            App.showGameScreen();
            App.renderAll();
          } else {
            App.showStartScreen();
          }
          App.toast(`✅ ${res.msg}`, 'success');
        } catch (err) {
          App.toast('❌ Fail JSON tidak sah atau rosak.', 'error');
        }
      };
      reader.readAsText(file);
    });
  },

  // --------------------------------------------------------------------------
  // 7. RINGKASAN AKHIR HAYAT & SAMBUNG SEBAGAI ANAK
  // --------------------------------------------------------------------------
  _fmtMaritalStatus(val) {
    if (!val) return 'Bujang';
    const low = String(val).trim().toLowerCase();
    if (low === 'divorced') return 'Bercerai';
    if (low === 'single') return 'Bujang';
    if (low === 'widowed') return 'Balu / Duda';
    if (low === 'married') return 'Berkahwin';
    if (low === 'engaged') return 'Bertunang';
    return String(val);
  },

  showDeathSummary() {
    if (window.ModeModals && ModeModals.showLegacyObituary) {
      ModeModals.showLegacyObituary();
      return;
    }
    const s = GameState.current;
    const ribbon = GameState.computeRibbon(s);
    const c = Utils.getCountry(s.countryId);
    const birthC = Utils.getCountry(s.birthCountryId);
    const livingKids = (window.GameState && GameState.getEligibleHeirs)
      ? GameState.getEligibleHeirs(s)
      : s.relationships.filter(r => (r.role === 'Anak Lelaki' || r.role === 'Anak Perempuan' || r.role === 'Son' || r.role === 'Daughter') && r.alive && !r.disowned);
    const trustExt = (livingKids.length === 0 && window.LegalInheritanceEngine && LegalInheritanceEngine.extinguishTrustOnNoHeir)
      ? LegalInheritanceEngine.extinguishTrustOnNoHeir(s)
      : { extinguished: false, lostValue: 0 };
    const fullDisplayName = (window.CharacterStatus && CharacterStatus.getDisplayNameWithTitles)
      ? CharacterStatus.getDisplayNameWithTitles(s)
      : s.name;
    const noHeirBanner = livingKids.length === 0 ? `
      <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#991b1b;font-size:12.5px;line-height:1.6;margin:10px 0;">
        <strong>🕯️ GAME OVER — Dinasti Terputus Tanpa Pewaris</strong><br/>
        Perjalanan ${Utils.escapeHtml(fullDisplayName)} berakhir pada umur ${s.age} tahun (Generasi ${s.generation || 1}) tanpa sebarang pewaris sah untuk menyambung legasi keluarga.
        ${trustExt.extinguished ? `<br/>🏛️ <strong>Tabung Yayasan Keluarga Pupus:</strong> Seluruh aset dan dana bernilai <strong>${Utils.formatMoney(trustExt.lostValue, s.countryId, true)}</strong> dalam Yayasan telah terhapus bersama berakhirnya dinasti.` : ''}
      </div>
    ` : '';

    const kidsHtml = livingKids.length > 0 ? `
      <div class="section-heading">👑 Sambung Legasi Sebagai Anak (Gen ${(s.generation || 1) + 1})</div>
      <div class="action-list">
        ${livingKids.map(k => {
          const kc = Utils.getCountry(k.countryId);
          return `
            <button class="action-item continue-kid-btn" data-kid-id="${k.id}">
              <span class="ai-icon">${k.gender === 'female' ? '👧' : '👦'}</span>
              <span class="ai-content">
                <span class="ai-title">Main sebagai ${Utils.escapeHtml(k.name)} (Umur ${k.age})</span>
                <span class="ai-desc">Lahir di ${kc.flag} ${kc.name} • Mewarisi bahagian harta anda</span>
              </span>
              <span class="ai-right">Sambung →</span>
            </button>
          `;
        }).join('')}
      </div>
    ` : '';

    this.open({
      icon: '🕊️',
      title: 'Penghujung Perjalanan',
      subtitle: `${fullDisplayName} • Gen ${s.generation || 1} (${s.year - s.age} – ${s.year})`,
      locked: true,
      bodyHtml: `
        <div class="ribbon-hero">
          <div style="font-size:40px;line-height:1;">${ribbon.icon}</div>
          <h3 style="margin:6px 0 2px;font-family:'Outfit',sans-serif;">${Utils.escapeHtml(fullDisplayName)}</h3>
          <div style="font-size:12.5px;opacity:0.85;">Meninggal dunia pada umur ${s.age} tahun di ${s.city}, ${c.name} ${c.flag}</div>
          <div class="ribbon-badge">🏆 Reben: ${ribbon.name}</div>
          <div style="font-size:12px;margin-top:8px;opacity:0.9;">${Utils.escapeHtml(ribbon.desc)}</div>
        </div>
        <div class="summary-grid">
          <div class="summary-stat">
            <span class="lbl">Tempat Lahir</span>
            <span class="val">${birthC.flag} ${birthC.name}</span>
          </div>
          <div class="summary-stat">
            <span class="lbl">Negara Didiami</span>
            <span class="val">${s.countriesLivedIn.map(id => Utils.getCountry(id).flag).join(' → ')} (${s.countriesLivedIn.length})</span>
          </div>
          <div class="summary-stat">
            <span class="lbl">Nilai Harta Akhir</span>
            <span class="val">${Utils.formatMoney(GameState.getNetWorth(), s.countryId, true)}</span>
          </div>
          <div class="summary-stat">
            <span class="lbl">Kewarganegaraan</span>
            <span class="val">${s.citizenships.map(id => Utils.getCountry(id).flag).join(' ')}</span>
          </div>
          <div class="summary-stat" style="grid-column: span 2;">
            <span class="lbl">Pegangan / Kepercayaan Akhir</span>
          </div>
        </div>
        ${noHeirBanner}${kidsHtml}
        <button class="primary-btn" id="btn-death-new-life">✨ Buka Watak Baharu</button>
      `
    });

    document.querySelectorAll('.continue-kid-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.LegalInheritanceEngine) {
          this.showEstateStatementModal(btn.dataset.kidId);
          return;
        }
        const next = GameState.continueAsChild(btn.dataset.kidId);
        if (next) {
          this.close(true);
          App.renderAll();
          App.toast(`Menyambung legasi sebagai ${next.name} (Gen ${next.generation})!`, 'culture');
        }
      });
    });

    document.getElementById('btn-death-new-life').addEventListener('click', () => {
      GameState.clearSave();
      this.close(true);
      App.showStartScreen();
    });
  },

  // --------------------------------------------------------------------------
  // 7. MODAL BINCANG HIJRAH BERSAMA PASANGAN (WAJIB BAGI PEMAIN BERKAHWIN)
  // --------------------------------------------------------------------------
  showSpouseMigrationDiscussionModal(destCountryId, visaType = 'work', stateOverride = null) {
    const s = GameState.current;
    if (!s) return;
    const spouse = Sim.getMarriedSpouse ? Sim.getMarriedSpouse(s) : null;
    if (!spouse) {
      const res = Sim.migrateToCountry(destCountryId, visaType);
      if (res.ok) {
        this.close(true);
        App.renderAll();
        App.toast(res.msg, 'culture');
      } else {
        App.toast(res.msg, 'error');
      }
      return;
    }

    const fromC = Utils.getCountry(s.countryId);
    const toC = Utils.getCountry(destCountryId);
    const kids = Sim.getDependentChildren ? Sim.getDependentChildren(s) : [];
    const costLocal = Sim.getMigrationCostLocal(destCountryId);

    if (s.money < costLocal) {
      App.toast(`Anda perlukan ${Utils.formatMoney(costLocal, s.countryId)} untuk tiket & yuran visa ke ${toC.name}.`, 'error');
      return;
    }

    const roll = stateOverride || Sim.rollSpouseMigrationDecision(s, destCountryId);
    const agreed = Boolean(roll.agreed);
    const persuasionUsed = Boolean(roll.persuasionUsed);
    const courtLabel = `Mahkamah Sivil ${fromC.name}`;

    let bodyHtml = `
      <div class="info-banner highlight" style="line-height:1.6;">
        <strong>✈️ Cadangan Hijrah: ${fromC.flag} ${Utils.escapeHtml(fromC.name)} → ${toC.flag} ${Utils.escapeHtml(toC.name)}</strong><br/>
        Pasangan: <strong>${Utils.escapeHtml(spouse.name)}</strong> (${Utils.escapeHtml(spouse.role)}, Kemesraan ${spouse.closeness ?? 70}%, Kepercayaan ${spouse.trust ?? 70}%)<br/>
        Anak Tanggungan (Umur &lt; 18): <strong>${kids.length > 0 ? `${kids.length} orang (${kids.map(k => Utils.escapeHtml(k.name)).join(', ')})` : 'Tiada'}</strong>
      </div>
    `;

    if (agreed) {
      bodyHtml += `
        <div class="info-banner" style="background:#f0fdf4;border-color:#86efac;color:#166534;line-height:1.6;">
          <strong>💚 ${Utils.escapeHtml(spouse.name)} Bersetuju Mengikut Anda!</strong><br/>
          <em>"${Utils.escapeHtml(roll.dialogue)}"</em><br/>
          <small style="opacity:0.9;">Pasangan anda${kids.length > 0 ? ` dan kesemua ${kids.length} orang anak tanggungan` : ''} akan berpindah bersama-sama ke ${Utils.escapeHtml(toC.name)}.</small>
        </div>
        <button type="button" class="primary-btn" id="btn-mig-spouse-confirm">
          ✈️ Teruskan Hijrah Sekeluarga ke ${Utils.escapeHtml(toC.name)} (${Utils.formatMoney(costLocal, s.countryId)})
        </button>
        <button type="button" class="ghost-btn" id="btn-mig-spouse-cancel" style="margin-top:8px;">← Batalkan &amp; Kembali</button>
      `;
    } else {
      bodyHtml += `
        <div class="info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;line-height:1.6;">
          <strong>💔 ${Utils.escapeHtml(spouse.name)} Enggan Berhijrah ke ${Utils.escapeHtml(toC.name)}!</strong><br/>
          <em>"${Utils.escapeHtml(roll.dialogue)}"</em>
        </div>

        <div class="action-list">
          <button type="button" class="action-item" id="btn-mig-persuade" ${persuasionUsed ? 'disabled' : ''}>
            <span class="ai-icon">💬</span>
            <span class="ai-content">
              <span class="ai-title">Pujuk Pasangan</span>
              <span class="ai-desc">${persuasionUsed ? 'Cubaan memujuk telah digunakan dan gagal melembutkan hatinya' : '1 cubaan memujuk (~30%–45% peluang ikut Kemesraan, Kepercayaan & Kepintaran)'}</span>
            </span>
            <span class="ai-right">${persuasionUsed ? 'Gagal' : 'Cuba Pujuk'}</span>
          </button>

          <button type="button" class="action-item" id="btn-mig-spouse-cancel">
            <span class="ai-icon">❌</span>
            <span class="ai-content">
              <span class="ai-title">Batalkan Hijrah</span>
              <span class="ai-desc">Kekal menetap di ${Utils.escapeHtml(fromC.name)} demi menyelamatkan rumah tangga</span>
            </span>
            <span class="ai-right">Kekal</span>
          </button>

          <button type="button" class="action-item" id="btn-mig-stubborn-go" style="border-color:#fca5a5;background:#fff1f2;">
            <span class="ai-icon">✈️</span>
            <span class="ai-content">
              <span class="ai-title" style="color:#b91c1c;">Berkeras Hijrah Juga (Auto-Cerai)</span>
              <span class="ai-desc">Teruskan hijrah ke ${Utils.escapeHtml(toC.name)} — mencetuskan penceraian automatik (${Utils.escapeHtml(courtLabel)}). ${Utils.escapeHtml(spouse.name)} tinggal di ${Utils.escapeHtml(fromC.name)}, manakala anak-anak bawah umur (${kids.length} orang) ikut berpindah bersama anda!</span>
            </span>
            <span class="ai-right cost">Cerai &amp; Pergi</span>
          </button>
        </div>
      `;
    }

    this.open({
      icon: '✈️',
      title: '✈️ Bincang Hijrah Bersama Pasangan',
      subtitle: `${spouse.name} • Destinasi: ${toC.flag} ${toC.name}`,
      locked: true,
      bodyHtml
    });

    const confirmBtn = document.getElementById('btn-mig-spouse-confirm');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const res = Sim.migrateToCountry(destCountryId, visaType, { spouseFollows: true });
        if (res.ok) {
          this.close(true);
          App.renderAll();
          App.toast(res.msg, 'culture');
          if (res.arrivalEvent) {
            setTimeout(() => this.showEvent(res.arrivalEvent), 260);
          }
        } else {
          App.toast(res.msg, 'error');
          App.renderAll();
          this.showActivities('migrate');
        }
      });
    }

    const persuadeBtn = document.getElementById('btn-mig-persuade');
    if (persuadeBtn && !persuasionUsed) {
      persuadeBtn.addEventListener('click', () => {
        const pRes = Sim.persuadeSpouseToMigrate(s, destCountryId);
        App.toast(pRes.msg, pRes.agreed ? 'success' : 'error');
        App.renderAll();
        this.showSpouseMigrationDiscussionModal(destCountryId, visaType, {
          agreed: pRes.agreed,
          dialogue: pRes.dialogue,
          persuasionUsed: true
        });
      });
    }

    const cancelBtn = document.getElementById('btn-mig-spouse-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        GameState.addJournalEntry(`🏡 Anda membatalkan hasrat berhijrah ke ${toC.name} demi menjaga keharmonian rumah tangga bersama ${spouse.name}.`);
        GameState.save();
        App.renderAll();
        App.toast(`Hijrah ke ${toC.name} dibatalkan — perkahwinan kekal utuh.`, 'culture');
        this.showActivities('migrate');
      });
    }

    const stubbornBtn = document.getElementById('btn-mig-stubborn-go');
    if (stubbornBtn) {
      stubbornBtn.addEventListener('click', () => {
        const res = Sim.migrateToCountry(destCountryId, visaType, {
          spouseFollows: false,
          stubbornAutoDivorce: true
        });
        if (res.ok) {
          this.close(true);
          App.renderAll();
          App.toast(res.msg, 'error');
          if (res.arrivalEvent) {
            setTimeout(() => this.showEvent(res.arrivalEvent), 260);
          }
        } else {
          App.toast(res.msg, 'error');
          App.renderAll();
          this.showActivities('migrate');
        }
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
};
