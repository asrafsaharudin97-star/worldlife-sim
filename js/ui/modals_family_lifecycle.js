/* ==========================================================================
   WorldLife — Modul Modal Kitaran Keluarga (Anak, Kahwin, Cerai, Hijrah Pasangan)
   ========================================================================== */

Object.assign(window.Modals, {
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
  }
});
