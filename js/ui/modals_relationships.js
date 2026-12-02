/* ==========================================================================
   WorldLife — Modul Modal Hubungan (Senarai & Profil Terperinci)
   ========================================================================== */

Object.assign(window.Modals, {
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
      ${(isMinorChild && !inPrison) ? `<div class="section-heading">💬 Tindakan Hubungan Am</div>` : ''}
      <div class="action-list">
        ${!(isMinorChild && !inPrison) ? `
          <button class="action-item rel-act-btn" data-act="spend_time" ${inPrison ? 'disabled' : ''}>
            <span class="ai-icon">${longDist ? '📱' : '☕'}</span>
            <span class="ai-content">
              <span class="ai-title">${longDist ? 'Panggilan Video & Tanya Khabar' : (isPartner && !s.married ? 'Sesi Date' : 'Luangkan Masa Bersama')}</span>
              <span class="ai-desc">${inPrison ? 'Dikunci semasa dalam tahanan' : 'Luangkan masa berkualiti bersama'}</span>
            </span>
            <span class="ai-right">Percuma</span>
          </button>
        ` : ''}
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
      this.showRelationDetail(rel.id);
    });
    const disownBtn = document.getElementById('btn-rel-disown-child');
    if (disownBtn) disownBtn.addEventListener('click', () => {
      if (!confirm(`Pasti mahu membuang ${rel.name} daripada keluarga? Hubungan kekeluargaan akan diputuskan dan hak warisan akan digugurkan.`)) return;
      const r = SecurityThreats.disownChild(s, rel.id);
      App.toast(r.msg, r.ok ? 'warning' : 'error');
      App.renderAll();
      if (r.ok && s.lastFamilyLetter && !s.lastFamilyLetter.seen) {
        this.showFamilyLetterModal(() => this.showRelationDetail(rel.id));
        return;
      }
      this.showRelationDetail(rel.id);
    });
    const reconcileBtn = document.getElementById('btn-rel-reconcile-child');
    if (reconcileBtn && window.SecurityThreats && SecurityThreats.reconcileDisownedChild) {
      reconcileBtn.addEventListener('click', () => {
        const r = SecurityThreats.reconcileDisownedChild(s, rel.id);
        App.toast(r.message || r.msg, r.ok && r.accepted ? 'success' : (r.ok ? 'warning' : 'error'));
        App.renderAll();
        if (r.ok && s.lastFamilyLetter && !s.lastFamilyLetter.seen) {
          this.showFamilyLetterModal(() => this.showRelationDetail(rel.id));
          return;
        }
        this.showRelationDetail(rel.id);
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
  }
});
