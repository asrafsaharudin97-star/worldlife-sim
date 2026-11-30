/* ==========================================================================
   WorldLife — Antara Muka Pendidikan Sepanjang Hayat (Sehingga PhD),
   Sijil Profesional & Pasaran Kerja Rawak Dinamik (Bahasa Melayu)
   ========================================================================== */

window.CareerModals = {
  _activeTab: 'jobs',
  _industryFilter: 'ALL',
  _selectedField: 'computer_science',
  _selectedMode: 'full_time',
  _selectedFunding: 'cash',
  _browsingNewJob: false,

  showHub(subTab = null) {
    const s = GameState.current;
    if (!s) return;
    EduCareerEngine.ensureFields(s);
    const c = Utils.getCountry(s.countryId);

    if (subTab) this._activeTab = subTab;
    else if (s.age < 18 && this._activeTab === 'jobs') this._activeTab = 'education';

    const tab = this._activeTab;
    const tabsHtml = `
      <div class="tab-pills career-hub-tabs" style="flex-shrink:0;margin-bottom:10px;">
        <button type="button" class="tab-pill career-tab-pill ${tab === 'jobs' ? 'active' : ''}" data-ctab="jobs">💼 Pasaran Kerja</button>
        <button type="button" class="tab-pill career-tab-pill ${tab === 'education' ? 'active' : ''}" data-ctab="education">🎓 Pendidikan</button>
        <button type="button" class="tab-pill career-tab-pill ${tab === 'certs' ? 'active' : ''}" data-ctab="certs">📜 Sijil &amp; Kursus</button>
        <button type="button" class="tab-pill career-tab-pill ${tab === 'record' ? 'active' : ''}" data-ctab="record">🏆 Rekod</button>
      </div>
    `;

    let body = '';
    if (tab === 'jobs') body = this._renderJobsTab(s, c);
    else if (tab === 'education') body = this._renderEducationTab(s, c);
    else if (tab === 'certs') body = this._renderCertsTab(s, c);
    else body = this._renderRecordTab(s, c);

    const lvlInfo = EducationData.LEVEL_INFO[s.education.educationLevel] || EducationData.LEVEL_INFO.none;
    const drSuffix = (s.education.hasDoctorateTitle && !lvlInfo.short.includes('(Dr.)')) ? ' (Dr.)' : '';
    Modals.open({
      icon: '💼',
      title: 'Pendidikan & Kerjaya',
      subtitle: `${c.flag} ${c.name} • ${lvlInfo.icon} ${lvlInfo.short}${drSuffix}`,
      bodyHtml: `
        <div class="career-modal-layout">
          ${tabsHtml}
          <div id="career-tab-scroll" class="career-tab-scroll">
            ${body}
          </div>
        </div>
      `
    });

    const modalBodyEl = document.getElementById('modal-body');
    if (modalBodyEl) modalBodyEl.scrollTop = 0;
    const scrollEl = document.getElementById('career-tab-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;

    this._bindHandlers(s, c, tab);
  },

  // --------------------------------------------------------------------------
  // TAB 1: PASARAN KERJA RAWAK DINAMIK & PENGURUSAN KERJAYA AKTIF
  // --------------------------------------------------------------------------
  _renderJobsTab(s, c) {
    const activeStudy = s.education && s.education.activeStudy;
    const certCount = (s.education && Array.isArray(s.education.certificates)) ? s.education.certificates.length : 0;
    let html = `
      <div class="info-banner highlight" style="margin-bottom:10px;">
        <strong>📚 Pendidikan &amp; Kursus Profesional</strong><br/>
        <small style="opacity:0.88;">
          ${activeStudy
            ? `Pengajian aktif: <strong>${Utils.escapeHtml(activeStudy.fieldName)}</strong> (Tahun ${activeStudy.yearsCompleted}/${activeStudy.totalYears}) • `
            : 'Anda boleh sambung pengajian (Diploma/Ijazah/Master/PhD) atau ambil Kursus Profesional walaupun sedang bekerja atau dalam Mod Khas! • '}
          Sijil dimiliki: <strong>${certCount}</strong>
        </small>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
          <button type="button" class="secondary-btn" id="btn-jobs-open-edu" style="flex:1;min-width:140px;padding:7px 10px;font-size:12.5px;">🎓 Sambung Pengajian (PhD)</button>
          <button type="button" class="secondary-btn" id="btn-jobs-open-certs" style="flex:1;min-width:140px;padding:7px 10px;font-size:12.5px;">📜 Kursus Profesional</button>
        </div>
      </div>
    `;

    if ((s.isRetired || s.retired) && !s.job) {
      html += `
        <div class="info-banner" style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border-color:#6ee7b7;margin-bottom:10px;">
          <strong>🏖️ Status Semasa: Pesara Rasmi</strong><br/>
          Tempoh Kerjaya: <strong>${s.totalYearsWorked || 0} tahun</strong> • Pencen Tahunan: <strong>${s.pensionAnnual > 0 ? `${Utils.formatMoney(s.pensionAnnual, s.countryId)}/thn` : 'Tiada (Kumpulan Wang dikeluarkan penuh)'}</strong><br/>
          <small style="opacity:0.85;">Sebagai pesara, stres tahunan anda lebih rendah. Anda masih bebas mengambil Kursus Profesional, melabur, atau kembali bekerja (pencen dijeda sementara jika bekerja penuh masa).</small>
        </div>
      `;
    }

    if (s.job) {
      EduCareerEngine.ensureFields(s);
      const ladder = Array.isArray(s.job.ladder) ? s.job.ladder : [s.job.title];
      const rankIdx = s.job.rankIndex || 0;
      const nextRank = ladder[rankIdx + 1] || null;
      const pct = Math.round(((rankIdx + 1) / ladder.length) * 100);
      const currentTenure = s.yearsInCurrentJob ?? s.job.years ?? 0;
      const totalYrs = Math.max(s.totalYearsWorked || 0, currentTenure);
      const retElig = EduCareerEngine.canRetire(s);
      const PENSION_MIN_YEARS = 20;
      const isPensionEligible = retElig.ok;
      const yrsLeftForPension = Math.max(0, PENSION_MIN_YEARS - totalYrs);
      const ageLeftForPension = Math.max(0, 55 - s.age);
      const pensionBadgeText = isPensionEligible
        ? '✅ Layak Pencen'
        : yrsLeftForPension > 0
          ? `⏳ Baki ${yrsLeftForPension} tahun lagi untuk pencen`
          : `⏳ Baki ${ageLeftForPension} tahun umur untuk pencen`;
      const pensionBadgeStyle = isPensionEligible
        ? 'background:#dcfce7;color:#166534;border:1px solid #86efac;'
        : 'background:#fef3c7;color:#92400e;border:1px solid #fde68a;';

      html += `
        <div class="career-active-card">
          <div class="cac-top">
            <div>
              <div class="cac-title">${s.job.icon || '💼'} ${Utils.escapeHtml(s.job.title)}</div>
              <div class="cac-sub">Gaji: <strong>${Utils.formatMoney(s.job.salary, s.countryId)}/thn</strong> • Cukai ${Math.round((c.taxRate || 0) * 100)}%</div>
              <div class="cac-sub" style="margin-top:2px;">📅 Tempoh Berkhidmat: <strong>${currentTenure} tahun</strong></div>
              <div class="cac-sub" style="margin-top:2px;color:#059669;">🏦 Tabung Persaraan (${Utils.escapeHtml(c.retirementScheme || 'KWSP')}): <strong>${Utils.formatMoney(s.retirementFund || 0, s.countryId)}</strong> (+12%/thn)</div>
            </div>
            <span class="cat-badge synergy">Pangkat ${rankIdx + 1}/${ladder.length}</span>
          </div>
          <div class="cac-bars">
            <div>
              <div class="ph-bar-lbl"><span>Prestasi Kerja</span><strong>${s.job.performance}%</strong></div>
              <div class="mini-track" style="height:7px;"><div class="mini-fill" style="width:${s.job.performance}%;background:#22c55e;"></div></div>
            </div>
            <div>
              <div class="ph-bar-lbl"><span>Tangga Pangkat</span><strong>${pct}%</strong></div>
              <div class="mini-track" style="height:7px;"><div class="mini-fill" style="width:${pct}%;background:#3b82f6;"></div></div>
            </div>
          </div>
          ${nextRank ? `<div class="cac-next">🎯 Pangkat Seterusnya: <strong>${Utils.escapeHtml(nextRank)}</strong></div>` : '<div class="cac-next">👑 Anda telah mencapai puncak tangga kerjaya ini!</div>'}
        </div>

        <div class="info-banner" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;background:#f8fafc;">
          <span>📊 Jumlah Tahun Bekerja: <strong>${totalYrs} tahun</strong></span>
          <span style="font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;${pensionBadgeStyle}">${pensionBadgeText}</span>
        </div>

        <div class="action-list" style="margin-bottom:12px;">
          ${(() => {
            const usedActs = Array.isArray(s.jobActionsUsedThisYear) ? s.jobActionsUsedThisYear : [];
            const doneWorkHard = Boolean(usedActs.includes('work_hard') || (s.yearlyActions && s.yearlyActions.workHard));
            const doneWorkNet = Boolean(usedActs.includes('work_network') || (s.yearlyActions && s.yearlyActions.workNetwork));
            const doneRaise = Boolean(usedActs.includes('ask_raise') || (s.yearlyActions && s.yearlyActions.askedRaise));
            return `
          <button type="button" class="action-item ${doneWorkHard ? 'act-done-card' : ''}" id="act-work-hard" ${doneWorkHard ? 'disabled' : ''}>
            <span class="ai-icon">⚡</span>
            <span class="ai-content">
              <span class="ai-title">Kerja Keras &amp; Lebih Masa</span>
              <span class="ai-desc">Berikan komitmen tambahan untuk tugasan dan projek syarikat</span>
            </span>
            <span class="ai-right" ${doneWorkHard ? 'style="color:#64748b;"' : ''}>${doneWorkHard ? 'Selesai Tahun Ini' : 'Laksana'}</span>
          </button>
          <button type="button" class="action-item ${doneWorkNet ? 'act-done-card' : ''}" id="act-work-network" ${doneWorkNet ? 'disabled' : ''}>
            <span class="ai-icon">🤝</span>
            <span class="ai-content">
              <span class="ai-title">Bina Rangkaian (Networking)</span>
              <span class="ai-desc">Berkenalan dan bergaul dengan pengarah serta tokoh industri</span>
            </span>
            <span class="ai-right" ${doneWorkNet ? 'style="color:#64748b;"' : ''}>${doneWorkNet ? 'Selesai Tahun Ini' : 'Laksana'}</span>
          </button>
          <button type="button" class="action-item ${doneRaise ? 'act-done-card' : ''}" id="act-raise" ${doneRaise ? 'disabled' : ''}>
            <span class="ai-icon">💰</span>
            <span class="ai-content">
              <span class="ai-title">Minta Kenaikan Gaji</span>
              <span class="ai-desc">Berunding dengan majikan mengenai semakan gaji tahunan anda</span>
            </span>
            <span class="ai-right" ${doneRaise ? 'style="color:#64748b;"' : ''}>${doneRaise ? 'Selesai Tahun Ini' : 'Rundingan'}</span>
          </button>`;
          })()}
          ${(window.HealthMedicalEngine && HealthMedicalEngine.hasLegitimateJob(s) && Array.isArray(s.illnesses) && s.illnesses.length > 0) ? `
          <button type="button" class="action-item" id="act-request-mc" ${(s.mcCountThisYear || 0) >= HealthMedicalEngine.MAX_MC_PER_YEAR ? 'disabled' : ''}>
            <span class="ai-icon">📄</span>
            <span class="ai-content">
              <span class="ai-title">Minta Sijil Cuti Sakit (MC)</span>
              <span class="ai-desc">Berehat daripada kerja untuk pulihkan kesihatan (MC tahun ini: ${s.mcCountThisYear || 0}/${HealthMedicalEngine.MAX_MC_PER_YEAR})</span>
            </span>
            <span class="ai-right">${(s.mcCountThisYear || 0) >= HealthMedicalEngine.MAX_MC_PER_YEAR ? 'Had Tamat' : 'Mohon MC'}</span>
          </button>` : ''}
          <button type="button" class="action-item" id="act-retire-job" ${retElig.ok || s.job.isContract ? '' : 'style="opacity:0.75;"'}>
            <span class="ai-icon">🏖️</span>
            <span class="ai-content">
              <span class="ai-title">${s.job.isContract ? 'Bersara / Tamat Kontrak' : 'Bersara (Pencen)'}</span>
              <span class="ai-desc">${s.job.isContract ? 'Tamatkan kerja kontrak bila-bila masa tanpa menjejaskan pencen sedia ada' : retElig.ok ? `Layak bersara penuh! Keluarkan Tabung ${Utils.formatMoney(s.retirementFund || 0, s.countryId)} + Ganjaran${isPensionEligible ? ' & Pencen Tahunan (30%–60% gaji)' : ''}` : `Syarat: Umur 55+ (kini ${s.age}) atau 20+ tahun bekerja (kini ${totalYrs} thn)`}</span>
            </span>
            <span class="ai-right" style="color:${retElig.ok || s.job.isContract ? '#059669' : '#64748b'};font-weight:700;">${s.job.isContract ? 'Tamat Kontrak' : retElig.ok ? 'Bersara' : 'Belum Layak'}</span>
          </button>
          <button type="button" class="action-item" id="act-quit-job">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title">Letak Jawatan / Berhenti Kerja</span>
              <span class="ai-desc">Wajib letak jawatan dahulu sebelum boleh memohon pekerjaan lain di Pasaran Kerja</span>
            </span>
            <span class="ai-right cost">Letak Jawatan</span>
          </button>
        </div>
      `;
    }

    if (s.age < 18) {
      return html + `<div class="info-banner highlight">💼 Pasaran kerja sepenuh masa di ${c.name} dibuka pada umur <strong>18 tahun</strong>. Fokus pada pendidikan &amp; sijil dahulu!</div>`;
    }

    if (s.age >= 60) {
      const contracts = EduCareerEngine.getContractJobsForPlayer(s);
      const eduLbl = contracts[0] ? contracts[0].eduLabel : 'Asas';
      return html + `
        <div class="info-banner highlight" style="margin-bottom:10px;">
          <strong>📋 Kerja Kontrak Pesara (Umur 60+)</strong><br/>
          <small style="opacity:0.88;">Kerja tetap biasa ditutup pada umur 60+. Gaji kontrak dikira mengikut tahap akademik tertinggi anda (<strong>${Utils.escapeHtml(eduLbl)}</strong>) dan <strong>tidak menghilangkan pencen sedia ada</strong>.</small>
        </div>
        <div class="action-list">
          ${contracts.map(cj => `
            <button type="button" class="action-item contract-apply-btn" data-contract-id="${cj.id}" ${s.job || (s.prison && s.prison.inPrison) ? 'disabled' : ''}>
              <span class="ai-icon">${cj.icon}</span>
              <span class="ai-content">
                <span class="ai-title">${Utils.escapeHtml(cj.title)}</span>
                <span class="ai-desc">${Utils.escapeHtml(cj.desc)}</span>
              </span>
              <span class="ai-right free">${Utils.formatMoney(cj.salary, s.countryId)}/thn</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    if (s.careerMarket.openings.length === 0 || s.careerMarket.lastMarketYear !== s.year) {
      EduCareerEngine.generateYearlyJobMarket(s);
    }

    const roleLock = EduCareerEngine.getActiveRoleLock(s);
    const rLeft = s.careerMarket.refreshesLeft ?? 2;
    const appsLeft = s.careerMarket.applicationsLeft ?? EduCareerEngine.MAX_APPLICATIONS_YEAR;
    const rejectedIds = s.careerMarket.appliedJobIdsThisYear || [];
    const indFilter = this._industryFilter || 'ALL';
    const openingObjs = s.careerMarket.openings
      .map(id => CareersData.CAREERS.find(x => x.id === id))
      .filter(Boolean);

    const filtered = openingObjs.filter(j => indFilter === 'ALL' || j.industry === indFilter);

    // BANNER AMARAN KUNCI PERANAN KETAT ("WAJIB LETAK JAWATAN DAHULU")
    if (roleLock.locked) {
      if (roleLock.type === 'special_mode') {
        html += `
          <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;margin-bottom:10px;">
            <strong>🔒 WAJIB KELUAR MOD SEMASA DAHULU!</strong><br/>
            Anda sedang aktif dalam <strong>${Utils.escapeHtml(roleLock.roleName)}</strong>. Keluar daripada mod semasa terlebih dahulu sebelum memohon pekerjaan lain.
            <div style="margin-top:8px;">
              <button type="button" class="ghost-btn" id="btn-jump-special-mode-exit" style="border-color:#dc2626;color:#dc2626;font-weight:800;padding:6px 10px;">🚪 Pergi Ke Mod ${Utils.escapeHtml(roleLock.shortName)} Untuk Keluar →</button>
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;margin-bottom:10px;font-size:12px;">
            🔒 Anda sedang memegang jawatan <strong>${Utils.escapeHtml(roleLock.roleName)}</strong>. Gunakan butang <em>Letak Jawatan / Berhenti Kerja</em> di atas sebelum memohon kerja lain.
          </div>
        `;
      }
    }

    const isFugitiveNow = Boolean(s.fugitive && s.fugitive.isFugitive);
    const inPrison = Boolean(s.prison && s.prison.inPrison);
    const hasCrimNoJob = Boolean((s.hasCriminalRecord || (s.criminalRecord || 0) > 0) && !s.job);
    const showUnderground = (isFugitiveNow || hasCrimNoJob) && !inPrison;
    const appsUsed = typeof s.jobAppsThisYear === 'number' ? s.jobAppsThisYear : 0;
    const appsLeftJH = Math.max(0, EduCareerEngine.MAX_APPLICATIONS_YEAR - appsUsed);
    const quotaFull = appsLeftJH <= 0;

    if (showUnderground && Array.isArray(EduCareerEngine.UNDERGROUND_JOBS)) {
      html += `
        <div class="section-heading">🕶️ Kerja Bawah Tanah (Tanpa Dokumen)</div>
        <div class="info-banner" style="background:#f8fafc;border-color:#cbd5e1;color:#334155;margin-bottom:8px;">
          ${isFugitiveNow
            ? '🚨 <strong>Status Buruan Polis:</strong> Majikan sah menolak permohonan anda. Kerja bawah tanah menawarkan upah kecil sekadar bertahan hidup tanpa semakan dokumen, namun berisiko tinggi diserbu polis.'
            : '🕶️ <strong>Pilihan Alternatif Tanpa Semakan:</strong> Kerja bawah tanah terbuka tanpa syarat kelayakan atau semakan latar belakang, dengan upah sekadar sara hidup dan risiko serbuan.'}
        </div>
        <div class="action-list" style="margin-bottom:12px;">
          ${EduCareerEngine.UNDERGROUND_JOBS.map(ug => {
            const ugSal = EduCareerEngine.getUndergroundSalaryLocal(s, ug);
            return `
              <button type="button" class="action-item ug-apply-btn" data-ug-id="${ug.id}" ${roleLock.locked ? 'disabled' : ''}>
                <span class="ai-icon">${ug.icon}</span>
                <span class="ai-content">
                  <span class="ai-title">${Utils.escapeHtml(ug.title)}</span>
                  <span class="ai-desc">${Utils.escapeHtml(ug.desc)}</span>
                </span>
                <span class="ai-right">
                  <span class="act-status-pill ${roleLock.locked ? 'cost' : 'free'}">
                    ${roleLock.locked ? '🔒 Dikunci' : `${Utils.formatMoney(ugSal, s.countryId)}/thn`}
                  </span>
                </span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    html += `
      <div class="act-engine-header" style="margin-top:4px;">
        <div class="aeh-top">
          <div>
            <div class="aeh-title" style="display:flex;align-items:center;gap:6px;">💼 JobHunter — Portal Kerjaya ${Utils.renderFlagHtml(c.id, c.flag)}</div>
            <div class="aeh-sub">Baki Permohonan Tahun Ini: <strong>${appsLeftJH}/${EduCareerEngine.MAX_APPLICATIONS_YEAR}</strong> • Kekosongan dikemas kini setiap tahun</div>
          </div>
        </div>
      </div>
    `;

    // BAHAGIAN PEKERJAAN SAMBILAN (UMUR 15+)
    if (s.age >= 15) {
      html += `<div class="section-heading">🕒 Pekerjaan Sambilan</div>`;
      if (s.partTimeJob) {
        html += `
          <div class="migration-card" style="border-color:#3b82f6;margin-bottom:10px;">
            <div class="mig-head">
              <div class="mig-title">${s.partTimeJob.icon || '🕒'} ${Utils.escapeHtml(s.partTimeJob.title)} <span class="cat-badge synergy">Aktif</span></div>
              <strong>${Utils.formatMoney(s.partTimeJob.salary, s.countryId)}/thn</strong>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">
              Tempoh berkhidmat: <strong>${s.partTimeJob.years || 0} tahun</strong> • Maksimum 1 pekerjaan sambilan pada satu masa.
            </div>
            <button type="button" class="btn-sm secondary" id="btn-quit-part-time" style="width:100%;color:#dc2626;">🚪 Berhenti Kerja Sambilan</button>
          </div>
        `;
      } else if (isFugitiveNow || inPrison) {
        html += `<div class="info-banner" style="margin-bottom:10px;">🔒 Pekerjaan sambilan rasmi tidak tersedia bagi status tahanan atau buruan polis.</div>`;
      } else {
        const ptIds = Array.isArray(s.careerMarket.partTimeOpenings) ? s.careerMarket.partTimeOpenings : [];
        const ptList = ptIds.map(id => EduCareerEngine.PART_TIME_JOBS.find(x => x.id === id)).filter(Boolean);
        html += `<div class="action-list" style="margin-bottom:12px;">`;
        ptList.forEach(pt => {
          const ptSal = EduCareerEngine.getPartTimeSalaryLocal(s, pt);
          const ptRejected = rejectedIds.includes(pt.id);
          const ptDisabled = ptRejected || quotaFull || s.age < pt.minAge;
          html += `
            <button type="button" class="action-item pt-apply-btn ${ptRejected ? 'act-done-card' : ''}" data-pt-id="${pt.id}" ${ptDisabled ? 'disabled' : ''}>
              <span class="ai-icon">${pt.icon}</span>
              <span class="ai-content">
                <span class="ai-title">${Utils.escapeHtml(pt.title)}</span>
                <span class="ai-desc">${ptRejected ? 'Sudah dimohon tahun ini' : Utils.escapeHtml(pt.desc)}</span>
              </span>
              <span class="ai-right">
                <span class="act-status-pill ${ptRejected ? 'done' : quotaFull ? 'cost' : 'free'}">
                  ${ptRejected ? 'Ditolak' : quotaFull ? 'Had Permohonan Tahun Ini Tamat' : `${Utils.formatMoney(ptSal, s.countryId)}/thn`}
                </span>
              </span>
            </button>
          `;
        });
        html += `</div>`;
      }
    }

    html += `
      <div class="section-heading">💼 Kekosongan Sepenuh Masa (${openingObjs.length} Tawaran Tahun Ini)</div>
    `;

    if (filtered.length === 0) {
      html += `<div class="info-banner">Tiada kekosongan sepenuh masa tahun ini. Semak semula pada tahun hadapan!</div>`;
      return html;
    }

    html += `<div class="action-list">`;
    filtered.forEach(j => {
      const matched = EduCareerEngine.isCareerFieldMatched(s, j);
      const salary = EduCareerEngine.getCareerSalaryLocal(s, j, 0);
      const reqLvl = EducationData.LEVEL_INFO[j.minEducation] || EducationData.LEVEL_INFO.none;
      const wasRejected = rejectedIds.includes(j.id);
      const isDisabled = roleLock.locked || wasRejected || quotaFull || isFugitiveNow || inPrison;
      const fieldStr = j.requiredFields === 'any'
        ? 'Mana-mana bidang'
        : j.requiredFields.map(fid => (EducationData.getField(fid) || { short: fid }).short).join('/');

      html += `
        <button type="button" class="action-item career-apply-btn ${j.isRare ? 'rare-activity' : ''} ${wasRejected ? 'act-done-card' : ''}" data-career-id="${j.id}" ${isDisabled ? 'disabled' : ''}>
          <span class="ai-icon">${j.icon}</span>
          <span class="ai-content">
            <span class="ai-title">
              ${Utils.escapeHtml(j.title)}
              ${j.isRare ? '<span class="rare-gold-tag">🌟 HEADHUNTER</span>' : ''}
            </span>
            <span class="ai-desc">
              ${wasRejected
                ? '<span class="cat-badge" style="background:#fee2e2;color:#b91c1c;">❌ Ditolak / Tiada Maklum Balas</span>'
                : (matched ? '<span class="cat-badge synergy">✓ Sesuai Kelayakan</span>' : `<span class="cat-badge">🔒 ${reqLvl.short}${j.requiredFields !== 'any' ? ` (${fieldStr})` : ''}</span>`)
              }
              <br/>${Utils.escapeHtml(j.desc)}
            </span>
          </span>
          <span class="ai-right">
            <span class="act-status-pill ${wasRejected ? 'done' : (roleLock.locked || quotaFull) ? 'cost' : 'free'}">
              ${wasRejected ? 'Ditolak' : quotaFull ? 'Had Permohonan Tahun Ini Tamat' : roleLock.locked ? '🔒 Dikunci' : `${Utils.formatMoney(salary, s.countryId)}/thn`}
            </span>
          </span>
        </button>
      `;
    });
    html += `</div>`;
    return html;
  },

  // --------------------------------------------------------------------------
  // TAB 2: PENDIDIKAN SEPANJANG HAYAT (KELAS DEWASA -> DIPLOMA -> DEGREE -> MASTER -> PhD)
  // --------------------------------------------------------------------------
  _renderEducationTab(s, c) {
    const ed = s.education;
    const lvlInfo = EducationData.LEVEL_INFO[ed.educationLevel] || EducationData.LEVEL_INFO.none;
    const fieldObj = ed.educationField ? EducationData.getField(ed.educationField) : null;
    let html = '';

    // 1) Status kanak-kanak / sekolah biasa
    if (ed.stage === 'infant') {
      html += `<div class="info-banner">👶 Anda masih kecil! ${c.education.preschool.name} bermula pada umur ${c.education.preschool.startAge} tahun.</div>`;
      return html;
    }

    if (ed.pendingSecondaryChoice) {
      html += `
        <div class="info-banner highlight">
          <strong>🎓 Tamat Sekolah Rendah!</strong><br/>
          Sila pilih haluan sekolah menengah anda di ${c.name}.
        </div>
        <div class="action-list">
          <button type="button" class="action-item" id="btn-open-sec-choice">
            <span class="ai-icon">🏫</span>
            <span class="ai-content">
              <span class="ai-title">Pilih Sekolah Menengah</span>
              <span class="ai-desc">Pilih antara Sekolah Menengah Harian, Berasrama, Teknik/Vokasional, atau Tidak Mahu Belajar</span>
            </span>
            <span class="ai-right">Pilih</span>
          </button>
        </div>
      `;
      return html;
    }

    if (['preschool', 'primary', 'secondary'].includes(ed.stage) && !ed.activeStudy) {
      const canDropSec = ed.stage === 'secondary';
      html += `
        <div class="info-banner highlight">
          <strong>🏫 ${Utils.escapeHtml(ed.schoolName)}</strong><br/>
          Sedang belajar dalam sistem sekolah ${c.name}. Peperiksaan utama: <strong>${c.education.secondary.examName}</strong> (umur ${c.education.secondary.examAge}).
        </div>
        <div class="action-list">
          <button type="button" class="action-item" id="act-study-hard" ${s.yearlyActions.studyHard ? 'disabled' : ''}>
            <span class="ai-icon">📖</span>
            <span class="ai-content">
              <span class="ai-title">Belajar Bersungguh-sungguh</span>
              <span class="ai-desc">Ulang kaji pelajaran dan siapkan latihan sekolah dengan tekun</span>
            </span>
            <span class="ai-right">Belajar</span>
          </button>
          ${canDropSec ? `
            <button type="button" class="action-item" id="act-dropout-study" style="border-color:#fca5a5;">
              <span class="ai-icon">🚪</span>
              <span class="ai-content">
                <span class="ai-title" style="color:#b91c1c;">Berhenti Sekolah</span>
                <span class="ai-desc">Tamatkan persekolahan menengah tanpa sijil menengah (boleh sambung semula melalui Kelas Dewasa nanti)</span>
              </span>
              <span class="ai-right cost">Berhenti</span>
            </button>
          ` : ''}
        </div>
      `;
      return html;
    }

    // 2) Status pendidikan semasa dewasa
    const finalCgpaVal = typeof ed.graduatedCgpa === 'number' ? ed.graduatedCgpa : null;
    html += `
      <div class="info-banner highlight">
        <strong>${lvlInfo.icon} Tahap Akademik Tertinggi: ${lvlInfo.label}</strong>${fieldObj ? ` (${fieldObj.icon} ${fieldObj.name})` : ''}
        ${ed.hasDeansAward ? ` <span class="cat-badge rare">🏅 Anugerah Dekan (${ed.deansAwardCount || 1}x)</span>` : ''}<br/>
        Kepintaran: <strong>${s.stats.smarts}%</strong>${finalCgpaVal !== null ? ` • PNGK Akhir: <strong>${finalCgpaVal.toFixed(2)}</strong>` : ''} • Sijil Dimiliki: <strong>${ed.certificates.length}</strong>${ed.educationLoan > 0 ? ` • Hutang Pengajian: <strong>${Utils.formatMoney(ed.educationLoan, s.countryId)}</strong>` : ''}
      </div>
      ${(() => {
        const loanBal = Math.max(0, Math.round(ed.educationLoan || s.studentLoan || 0));
        if (loanBal <= 0) return '';
        const isStudying = Boolean(ed.activeStudy);
        const pay25 = Math.min(loanBal, Math.max(1, Math.round(loanBal * 0.25)));
        return `
          <div class="migration-card" style="margin-bottom:10px;border-color:#fca5a5;">
            <div class="mig-head">
              <div class="mig-title">💳 Pinjaman Pelajaran</div>
              <strong style="color:#dc2626;">${Utils.formatMoney(loanBal, s.countryId)}</strong>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">
              Status: <strong>${isStudying ? 'Tangguh Bayar — Sedang Belajar' : 'Aktif Bayar (Ansuran Tahunan)'}</strong>
            </div>
            <div class="mig-actions" style="grid-template-columns:1fr 1fr;gap:6px;">
              <button type="button" class="btn-sm secondary" id="btn-pay-student-loan-25" ${(s.money || 0) < pay25 ? 'disabled' : ''}>Bayar 25% (${Utils.formatMoney(pay25, s.countryId)})</button>
              <button type="button" class="btn-sm primary" id="btn-pay-student-loan-full" ${(s.money || 0) < loanBal ? 'disabled' : ''}>Langsaikan Penuh</button>
            </div>
          </div>
        `;
      })()}
    `;

    // 3) Jika sedang dalam pengajian aktif
    if (ed.activeStudy) {
      const st = ed.activeStudy;
      const prog = EducationData.PROGRAMS.find(p => p.id === st.level);
      const pct = Math.min(100, Math.round((st.yearsCompleted / st.totalYears) * 100));
      const cgpaNum = Number((st.currentCgpa ?? st.gpa ?? 3.15).toFixed(2));
      const didStudy = Boolean(st.studiedThisYear || ed.studiedThisYear || s.yearlyActions.studyHard);
      const cgpaBadgeStyle = cgpaNum >= 4.0
        ? 'background:#fef3c7;color:#92400e;border:1px solid #f59e0b;'
        : cgpaNum < 2.0
          ? 'background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;'
          : '';
      html += `
        <div class="career-active-card">
          <div class="cac-top">
            <div>
              <div class="cac-title">${prog ? prog.icon : '🎓'} ${Utils.escapeHtml(prog ? prog.title : st.level)} — ${Utils.escapeHtml(st.fieldName)}</div>
              <div class="cac-sub">${Utils.escapeHtml(st.institution)} • ${st.mode === 'part_time' ? 'Separuh Masa (Sambil Bekerja)' : 'Sepenuh Masa'} • ${Utils.escapeHtml(st.fundingLabel)}</div>
            </div>
            <span class="cat-badge synergy" ${cgpaBadgeStyle ? `style="${cgpaBadgeStyle}"` : ''}>PNGK ${cgpaNum.toFixed(2)}${cgpaNum >= 4.0 ? ' 🏅' : ''}</span>
          </div>
          <div style="margin-top:8px;">
            <div class="ph-bar-lbl"><span>Kemajuan Pengajian</span><strong>Tahun ${st.yearsCompleted}/${st.totalYears} (${pct}%)</strong></div>
            <div class="mini-track" style="height:8px;"><div class="mini-fill" style="width:${pct}%;background:#3b82f6;"></div></div>
          </div>
          ${!didStudy ? `
            <div style="margin-top:8px;padding:7px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12px;font-weight:600;">
              ⚠️ Anda belum mengulang kaji tahun ini! PNGK akan jatuh mendadak (-0.50 hingga -0.80) jika anda terus +UMUR tanpa belajar.
            </div>
          ` : `
            <div style="margin-top:8px;padding:6px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-size:12px;font-weight:600;">
              ✅ Usaha ulang kaji tahun ini direkodkan — PNGK akan meningkat/kekal pada +UMUR nanti.
            </div>
          `}
          ${cgpaNum < 2.0 ? `<div class="cac-next" style="color:#b91c1c;font-weight:700;">⚠️ Amaran Akademik: PNGK di bawah 2.00 — risiko gagal &amp; mengulang tahun!</div>` : ''}
          ${st.level === 'phd' ? `<div class="cac-next">📄 Penerbitan Jurnal PhD: <strong>${st.publications || 0} kertas</strong> • Ujian Viva menanti pada tahun akhir!</div>` : ''}
        </div>
        <div class="action-list">
          <button type="button" class="action-item" id="act-study-hard" ${didStudy ? 'disabled' : ''}>
            <span class="ai-icon">📖</span>
            <span class="ai-content">
              <span class="ai-title">Belajar / Ulang Kaji</span>
              <span class="ai-desc">${didStudy ? 'Sudah mengulang kaji tahun ini' : 'Ulang kaji kuliah, tugasan dan nota peperiksaan tahun ini'}</span>
            </span>
            <span class="ai-right">${didStudy ? '✓ Selesai' : 'Ulang Kaji'}</span>
          </button>
          <button type="button" class="action-item" id="act-dropout-study" style="border-color:#fca5a5;">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title" style="color:#b91c1c;">Berhenti Belajar</span>
              <span class="ai-desc">Batalkan pengajian semasa tanpa sijil/ijazah, hentikan yuran tahunan &amp; buka peluang kerja sepenuh masa</span>
            </span>
            <span class="ai-right cost">Berhenti</span>
          </button>
        </div>
      `;
      return html;
    }

    // 4) Borang Pendaftaran Pembelajaran Sepanjang Hayat (Dewasa / Peluang Kedua -> PhD)
    const selField = this._selectedField || 'computer_science';
    const selMode = this._selectedMode || 'full_time';
    const selFund = this._selectedFunding || 'cash';
    const famOk = EduCareerEngine.canUseFamilyFunding(s);

    html += `
      <div class="section-heading">⚙️ Tetapan Pendaftaran Pengajian</div>
      <div class="edu-config-box">
        <label class="edu-lbl">1. Pilih Bidang / Jurusan (10 Bidang):</label>
        <select id="edu-field-select" class="input-field" style="width:100%;margin-bottom:8px;">
          ${EducationData.FIELDS.map(f => `<option value="${f.id}" ${f.id === selField ? 'selected' : ''}>${f.icon} ${Utils.escapeHtml(f.name)}</option>`).join('')}
        </select>

        <label class="edu-lbl">2. Mod Pengajian:</label>
        <div class="tab-pills" style="margin-bottom:8px;">
          <button type="button" class="tab-pill edu-mode-btn ${selMode === 'full_time' ? 'active' : ''}" data-emode="full_time">🏫 Sepenuh Masa</button>
          <button type="button" class="tab-pill edu-mode-btn ${selMode === 'part_time' ? 'active' : ''}" data-emode="part_time">🌙 Separuh Masa (+1 thn, Kekal Kerja)</button>
        </div>

        <label class="edu-lbl">3. Kaedah Pembiayaan Yuran:</label>
        <div class="tab-pills">
          <button type="button" class="tab-pill edu-fund-btn ${selFund === 'cash' ? 'active' : ''}" data-efund="cash">💵 Bayar Tunai</button>
          <button type="button" class="tab-pill edu-fund-btn ${selFund === 'scholarship' && !s.scholarshipIvUsedThisYear ? 'active' : ''}" data-efund="scholarship" ${s.scholarshipIvUsedThisYear ? 'disabled' : ''}>${s.scholarshipIvUsedThisYear ? '🔒 Sudah jalani IV tahun ini' : '🏆 Mohon Biasiswa (IV)'}</button>
          <button type="button" class="tab-pill edu-fund-btn ${selFund === 'loan' ? 'active' : ''}" data-efund="loan">🏦 Pinjaman Pendidikan</button>
          <button type="button" class="tab-pill edu-fund-btn ${selFund === 'family' ? 'active' : ''}" data-efund="family" ${!famOk ? 'disabled' : ''}>👨‍👩‍👧 Tajaan Keluarga</button>
        </div>
      </div>

      <div class="section-heading">🎓 Pilih Peringkat Pengajian</div>
      <div class="action-list">
    `;

    const curRank = (EducationData.LEVEL_INFO && EducationData.LEVEL_INFO[ed.educationLevel]) ? EducationData.LEVEL_INFO[ed.educationLevel].rank : 0;
    EducationData.PROGRAMS.forEach(prog => {
      const pInfo = EducationData.LEVEL_INFO && EducationData.LEVEL_INFO[prog.id];
      const pRank = pInfo ? pInfo.rank : 0;
      if (curRank >= 4 && pRank > 0 && pRank < 4) return; // Sembunyikan tahap rendah bagi pemegang Ijazah/Sarjana/PhD
      const elig = EduCareerEngine.checkProgramEligibility(s, prog.id, prog.needsField ? selField : null);
      const yrs = EduCareerEngine.getProgramDuration(s, prog.id, prog.needsField ? selField : null, selMode);
      const tuition = EduCareerEngine.getTuitionAnnual(s, prog.id, prog.needsField ? selField : null);
      const isFastTrack = prog.id === 'bachelor' && ed.educationLevel === 'diploma' && ed.educationField === selField;

      html += `
        <button type="button" class="action-item edu-enroll-btn" data-level="${prog.id}" ${!elig.ok ? 'disabled' : ''}>
          <span class="ai-icon">${prog.icon}</span>
          <span class="ai-content">
            <span class="ai-title">
              ${Utils.escapeHtml(prog.title)}
              ${isFastTrack ? '<span class="cat-badge synergy">⚡ Laluan Pantas 2 Thn!</span>' : ''}
            </span>
            <span class="ai-desc">
              ${elig.ok ? `<span class="cat-badge synergy">✓ Layak • ${yrs} Tahun</span>` : `<span class="cat-badge">🔒 ${Utils.escapeHtml(elig.reason)}</span>`}
              <br/>${Utils.escapeHtml(prog.desc)}
            </span>
          </span>
          <span class="ai-right">
            <span class="act-status-pill cost">${Utils.formatMoney(tuition, s.countryId)}/thn</span>
          </span>
        </button>
      `;
    });

    html += `</div>`;
    return html;
  },

  // --------------------------------------------------------------------------
  // TAB 3: SIJIL PROFESIONAL & KEMAHIRAN (28 SIJIL BERASASKAN BIDANG)
  // --------------------------------------------------------------------------
  _renderCertsTab(s, c) {
    const ed = s.education;
    const groups = [...new Set(EducationData.CERTIFICATES.map(x => x.group))];
    const hasMoto = Boolean(s.licenses && s.licenses.moto);
    const hasCar = Boolean(s.licenses && s.licenses.car);
    const bothLic = hasMoto && hasCar;
    const inPrison = Boolean(s.prison && s.prison.inPrison);
    let html = `
      <div class="info-banner highlight">
        <strong>📜 Sijil Profesional &amp; Kemahiran (${ed.certificates.length}/${EducationData.CERTIFICATES.length} Dimiliki)</strong><br/>
        Sijil yang sepadan dengan bidang anda membuka kerjaya pakar dan meningkatkan peluang temu duga serta gaji tahunan!
      </div>
    `;

    groups.forEach(grp => {
      const list = EducationData.CERTIFICATES.filter(x => x.group === grp);
      html += `<div class="section-heading">📂 ${Utils.escapeHtml(grp)}</div><div class="action-list">`;
      list.forEach(cert => {
        const owned = ed.certificates.includes(cert.id);
        const elig = EduCareerEngine.checkCertificateEligibility(s, cert);
        const costLocal = Utils.usdToLocal(cert.costUsd, s.countryId);

        html += `
          <button type="button" class="action-item cert-take-btn ${owned ? 'act-done-card' : ''}" data-cert-id="${cert.id}" ${owned || !elig.ok || s.yearlyActions.tookCert ? 'disabled' : ''}>
            <span class="ai-icon">${cert.icon}</span>
            <span class="ai-content">
              <span class="ai-title">${Utils.escapeHtml(cert.title)}</span>
              <span class="ai-desc">
                ${owned ? '<span class="cat-badge synergy">✓ Dimiliki</span>' : elig.ok ? `<span class="cat-badge synergy">✓ Layak • Gaji +${cert.salaryBonusPct}%</span>` : `<span class="cat-badge">🔒 ${Utils.escapeHtml(elig.reason)}</span>`}
                <br/>${Utils.escapeHtml(cert.desc)}
              </span>
            </span>
            <span class="ai-right">
              <span class="act-status-pill ${owned ? 'done' : 'cost'}">${owned ? '✓ Lulus' : Utils.formatMoney(costLocal, s.countryId)}</span>
            </span>
          </button>
        `;
      });
      html += `</div>`;
    });

    return html;
  },

  // --------------------------------------------------------------------------
  // TAB 4: REKOD AKADEMIK, SIJIL & PINJAMAN PENDIDIKAN
  // --------------------------------------------------------------------------
  _renderRecordTab(s, c) {
    const ed = s.education;
    const lvlInfo = EducationData.LEVEL_INFO[ed.educationLevel] || EducationData.LEVEL_INFO.none;
    let html = `
      <div class="info-banner highlight">
        <strong>🎓 Profil Akademik ${Utils.escapeHtml(EduCareerEngine.getDisplayName(s))}</strong>
        ${ed.hasDeansAward ? ` <span class="cat-badge rare">🏅 Anugerah Dekan (${ed.deansAwardCount || 1}x)</span>` : ''}<br/>
        Tahap Tertinggi: <strong>${lvlInfo.icon} ${lvlInfo.label}</strong>${typeof ed.graduatedCgpa === 'number' ? ` • PNGK Akhir: <strong>${ed.graduatedCgpa.toFixed(2)}</strong>` : ''}<br/>
        Baki Pinjaman Pendidikan: <strong>${Utils.formatMoney(ed.educationLoan || 0, s.countryId)}</strong>
      </div>
    `;

    html += `<div class="section-heading">🏛️ Ijazah &amp; Kelayakan Tamat (${ed.completedDegrees.length})</div>`;
    if (ed.completedDegrees.length === 0) {
      html += `<div class="info-banner">Belum ada diploma atau ijazah tamat lagi.</div>`;
    } else {
      ed.completedDegrees.forEach(d => {
        const dGpa = typeof d.gpa === 'number' ? d.gpa.toFixed(2) : d.gpa;
        html += `
          <div class="info-banner">
            <strong>🎓 ${Utils.escapeHtml(d.title || d.level)} — ${Utils.escapeHtml(d.fieldName || 'Am')}</strong>${(d.deansAward || Number(d.gpa) >= 4.0) ? ' <span class="cat-badge rare">🏅 Anugerah Dekan</span>' : ''}<br/>
            ${Utils.escapeHtml(d.institution)} • Tahun ${d.year} • PNGK ${dGpa}${d.publications ? ` • ${d.publications} Jurnal` : ''}
          </div>
        `;
      });
    }

    html += `<div class="section-heading">📜 Sijil Profesional Dimiliki (${ed.certificates.length})</div>`;
    if (ed.certificates.length === 0) {
      html += `<div class="info-banner">Belum ada sijil profesional. Buka tab Sijil &amp; Kursus untuk meningkatkan nilai kerjaya anda!</div>`;
    } else {
      ed.certificates.forEach(cid => {
        const co = EducationData.CERTIFICATES.find(x => x.id === cid);
        if (!co) return;
        html += `
          <div class="info-banner">
            <strong>${co.icon} ${Utils.escapeHtml(co.title)}</strong><br/>
            Bonus Gaji +${co.salaryBonusPct}% • Bonus Temu Duga +${co.interviewBonus}%
          </div>
        `;
      });
    }

    const chList = Array.isArray(s.careerHistory) ? s.careerHistory : [];
    html += `<div class="section-heading">🏖️ Rekod Kerjaya &amp; Persaraan (${chList.length})</div>`;
    html += `
      <div class="info-banner" style="background:#f8fafc;">
        Jumlah Tahun Bekerja: <strong>${s.totalYearsWorked || 0} tahun</strong> •
        Tabung Persaraan (${Utils.escapeHtml(c.retirementScheme || 'KWSP')}): <strong>${Utils.formatMoney(s.retirementFund || 0, s.countryId)}</strong> •
        Pencen Tahunan: <strong>${(s.pensionAnnual || 0) > 0 ? `${Utils.formatMoney(s.pensionAnnual, s.countryId)}/thn` : 'Tiada'}</strong>
      </div>
    `;
    if (chList.length > 0) {
      chList.forEach(ch => {
        const yrsRole = ch.years ?? ch.yearsInRole ?? 0;
        const retAge = ch.ageRetired ?? ch.retiredAge ?? s.age;
        const retYear = ch.yearRetired ?? ch.retiredYear ?? s.year;
        const lump = ch.lumpSumPaid ?? ch.totalLumpSum ?? 0;
        const stLabel = ch.status || (lump > 0 || ch.pensionAnnual > 0 ? 'Bersara' : 'Tamat');
        html += `
          <div class="info-banner">
            <strong>${stLabel === 'Bersara' ? '🏖️' : '💼'} ${Utils.escapeHtml(ch.title)}</strong> <span class="cat-badge synergy">${Utils.escapeHtml(stLabel)}</span><br/>
            Tempoh: ${yrsRole} thn • Gaji Akhir: ${Utils.formatMoney(ch.finalSalary || 0, s.countryId)}/thn • Umur ${retAge} (${retYear})
            ${(ch.pensionAnnual > 0 || lump > 0) ? `<br/><small style="color:#059669;font-weight:700;">${ch.pensionAnnual > 0 ? `Pencen: ${Utils.formatMoney(ch.pensionAnnual, s.countryId)}/thn • ` : ''}Ganjaran &amp; Tabung: ${Utils.formatMoney(lump, s.countryId)}</small>` : ''}
          </div>
        `;
      });
    }

    return html;
  },

  // --------------------------------------------------------------------------
  // IKATAN PENDENGAR ACARA
  // --------------------------------------------------------------------------
  _bindHandlers(s, c, tab) {
    document.querySelectorAll('.career-tab-pill').forEach(pill => {
      pill.addEventListener('click', () => this.showHub(pill.dataset.ctab));
    });

    if (tab === 'jobs') {
      document.querySelectorAll('.contract-apply-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = EduCareerEngine.acceptContractJob(btn.dataset.contractId);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('jobs');
      });
    });

    const openEduBtn = document.getElementById('btn-jobs-open-edu');
      if (openEduBtn) openEduBtn.addEventListener('click', () => this.showHub('education'));

      const openCertsBtn = document.getElementById('btn-jobs-open-certs');
      if (openCertsBtn) openCertsBtn.addEventListener('click', () => this.showHub('certs'));

      const markJobActionUsed = (actionId) => {
        if (!Array.isArray(s.jobActionsUsedThisYear)) s.jobActionsUsedThisYear = [];
        if (!s.jobActionsUsedThisYear.includes(actionId)) {
          s.jobActionsUsedThisYear.push(actionId);
          GameState.save();
        }
      };

      const workBtn = document.getElementById('act-work-hard');
      if (workBtn) workBtn.addEventListener('click', () => {
        if (Array.isArray(s.jobActionsUsedThisYear) && s.jobActionsUsedThisYear.includes('work_hard')) return;
        const res = Sim.workHarder();
        markJobActionUsed('work_hard');
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('jobs');
      });

      const netBtn = document.getElementById('act-work-network');
      if (netBtn) netBtn.addEventListener('click', () => {
        if (Array.isArray(s.jobActionsUsedThisYear) && s.jobActionsUsedThisYear.includes('work_network')) return;
        const res = EduCareerEngine.networkAtWork();
        markJobActionUsed('work_network');
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('jobs');
      });

      const raiseBtn = document.getElementById('act-raise');
      if (raiseBtn) raiseBtn.addEventListener('click', () => {
        if (Array.isArray(s.jobActionsUsedThisYear) && s.jobActionsUsedThisYear.includes('ask_raise')) return;
        const res = Sim.askForRaise();
        markJobActionUsed('ask_raise');
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('jobs');
      });

      const mcBtn = document.getElementById('act-request-mc');
      if (mcBtn && window.HealthMedicalEngine) mcBtn.addEventListener('click', () => {
        const res = HealthMedicalEngine.requestMedicalLeave(s);
        App.toast(res.msg, res.fired ? 'error' : res.warning ? 'culture' : (res.ok ? 'success' : 'error'));
        App.renderAll();
        this.showHub('jobs');
      });

      const retireBtn = document.getElementById('act-retire-job');
      if (retireBtn) retireBtn.addEventListener('click', () => {
        const res = EduCareerEngine.retireFromJob(s);
        App.toast(res.msg, res.ok ? 'gold' : 'error');
        if (res.ok) {
          if (window.HealthMedicalEngine) HealthMedicalEngine.resetJobMcStats(s);
          this._browsingNewJob = false;
          App.renderAll();
          this.showHub('jobs');
        }
      });

      const quitJobAction = () => {
        if (!s.job) return;
        if (!Array.isArray(s.careerHistory)) s.careerHistory = [];
        s.careerHistory.push({
          title: s.job.title,
          careerId: s.job.careerId || s.job.id || 'job',
          yearsInRole: s.job.years || 0,
          totalYearsWorked: s.totalYearsWorked || s.job.years || 0,
          finalSalary: s.job.salary || 0,
          retiredAge: s.age,
          retiredYear: s.year,
          pensionAnnual: 0,
          totalLumpSum: 0,
          status: 'Letak Jawatan'
        });
        GameState.addJournalEntry(`🚪 Anda meletak jawatan sebagai ${s.job.title}.`, 'culture');
        s.job = null;
        s.yearsInCurrentJob = 0;
        this._browsingNewJob = false;
        GameState.save();
        App.renderAll();
        App.toast('Anda telah meletak jawatan — Pasaran Kerja kini dibuka semula!', 'culture');
        this.showHub('jobs');
      };

      const quitBtn = document.getElementById('act-quit-job');
      if (quitBtn) quitBtn.addEventListener('click', quitJobAction);

      const jumpResignBtn = document.getElementById('btn-jump-resign-job');
      if (jumpResignBtn) jumpResignBtn.addEventListener('click', quitJobAction);

      const refBtn = document.getElementById('btn-refresh-job-market');
      if (refBtn) refBtn.addEventListener('click', () => {
        const res = EduCareerEngine.refreshJobMarket();
        App.toast(res.msg, res.ok ? 'culture' : 'error');
        this.showHub('jobs');
      });

      document.querySelectorAll('.ind-filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          this._industryFilter = pill.dataset.ind || 'ALL';
          this.showHub('jobs');
        });
      });

      document.querySelectorAll('.ug-apply-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = EduCareerEngine.takeUndergroundJob(btn.dataset.ugId);
          App.toast(res.msg, res.ok ? 'success' : 'error');
          App.renderAll();
          if (res.ok) this._browsingNewJob = false;
          this.showHub('jobs');
        });
      });

      const quitPtBtn = document.getElementById('btn-quit-part-time');
      if (quitPtBtn) {
        quitPtBtn.addEventListener('click', () => {
          const res = EduCareerEngine.quitPartTimeJob();
          App.toast(res.msg, res.ok ? 'culture' : 'error');
          App.renderAll();
          this.showHub('jobs');
        });
      }

      document.querySelectorAll('.pt-apply-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = EduCareerEngine.applyForPartTimeJob(btn.dataset.ptId);
          App.toast(res.msg, res.ok ? 'success' : 'error');
          App.renderAll();
          this.showHub('jobs');
        });
      });

      document.querySelectorAll('.career-apply-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const careerId = btn.dataset.careerId;
          const jobObj = ((s.careerMarket && s.careerMarket.listings) || []).find(j => j && j.id === careerId) || null;
          if (jobObj && window.EduCareerEngine && typeof EduCareerEngine.isExecutiveRole === 'function' && EduCareerEngine.isExecutiveRole(jobObj) && typeof EduCareerEngine.fetchExecutiveInterviewQuestionsAsync === 'function') {
            if (btn.disabled) return;
            const origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<span class="ai-icon">⏳</span><div class="ai-text"><span class="ai-title">⏳ Menyediakan Panel Temuduga...</span></div>';
            try {
              const questions = await EduCareerEngine.fetchExecutiveInterviewQuestionsAsync(s, jobObj);
              this.showExecutiveInterviewModal(s, jobObj, questions);
              return;
            } catch (_) {
              btn.disabled = false;
              btn.innerHTML = origHtml;
            }
          }
          const res = EduCareerEngine.applyForCareer(careerId);
          App.renderAll();
          if (res.interviewEvent) {
            this._browsingNewJob = false;
            Modals.showEvent(res.interviewEvent);
            return;
          }
          App.toast(res.msg, res.ok ? 'success' : 'error');
          if (res.ok) this._browsingNewJob = false;
          this.showHub('jobs');
        });
      });
    } else if (tab === 'education') {
      const secChoiceBtn = document.getElementById('btn-open-sec-choice');
      if (secChoiceBtn) secChoiceBtn.addEventListener('click', () => {
        this.showSecondarySchoolChoiceModal(() => this.showHub('education'));
      });

      const studyBtn = document.getElementById('act-study-hard');
      if (studyBtn) studyBtn.addEventListener('click', () => {
        const res = EduCareerEngine.studyHarder();
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('education');
      });

      const dropoutBtn = document.getElementById('act-dropout-study');
      if (dropoutBtn) dropoutBtn.addEventListener('click', () => this.showDropoutConfirmation());

      const fieldSel = document.getElementById('edu-field-select');
      if (fieldSel) fieldSel.addEventListener('change', (e) => {
        this._selectedField = e.target.value;
        this.showHub('education');
      });

      document.querySelectorAll('.edu-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this._selectedMode = btn.dataset.emode;
          this.showHub('education');
        });
      });

      document.querySelectorAll('.edu-fund-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this._selectedFunding = btn.dataset.efund;
          this.showHub('education');
        });
      });

      const btnLoan25 = document.getElementById('btn-pay-student-loan-25');
      if (btnLoan25) btnLoan25.addEventListener('click', () => {
        const r = EduCareerEngine.payStudentLoan(0.25);
        App.toast(r.msg, r.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('education');
      });
      const btnLoanFull = document.getElementById('btn-pay-student-loan-full');
      if (btnLoanFull) btnLoanFull.addEventListener('click', () => {
        const r = EduCareerEngine.payStudentLoan(1);
        App.toast(r.msg, r.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('education');
      });
      document.querySelectorAll('.edu-enroll-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const level = btn.dataset.level;
          const prog = EducationData.PROGRAMS.find(p => p.id === level);
          const fieldId = prog && prog.needsField ? this._selectedField : null;
          if (this._selectedFunding === 'scholarship') {
            if (s.scholarshipIvUsedThisYear) {
              App.toast('Anda sudah menjalani temuduga biasiswa tahun ini.', 'error');
              return;
            }
            this.showScholarshipIvModal({ level, fieldId, mode: this._selectedMode });
            return;
          }
          const res = EduCareerEngine.enrollProgram({
            level,
            fieldId,
            mode: this._selectedMode,
            funding: this._selectedFunding
          });
          App.toast(res.msg, res.ok ? 'success' : 'error');
          App.renderAll();
          this.showHub('education');
        });
      });
    } else if (tab === 'certs') {
      const licBtn = document.getElementById('certs-open-license-hub');
      if (licBtn) {
        licBtn.addEventListener('click', () => {
          if (window.AssetModals && AssetModals.showLicenseHubModal) {
            AssetModals.showLicenseHubModal(() => this.showHub('certs'));
          }
        });
      }
      document.querySelectorAll('.cert-take-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = EduCareerEngine.takeCertificate(btn.dataset.certId);
          App.toast(res.msg, res.ok ? 'success' : 'error');
          App.renderAll();
          this.showHub('certs');
        });
      });
    }
  },

  // --------------------------------------------------------------------------
  // MODAL PENGESAHAN BERHENTI BELAJAR / BERHENTI SEKOLAH
  // --------------------------------------------------------------------------
  showDropoutConfirmation() {
    const s = GameState.current;
    if (!s || !EduCareerEngine.canDropOut(s)) return;
    const isSec = s.education && s.education.stage === 'secondary' && !s.education.activeStudy;
    const courseLabel = EduCareerEngine.getActiveStudyLabel(s);
    const lvlInfo = EducationData.LEVEL_INFO[s.education.educationLevel] || EducationData.LEVEL_INFO.none;
    const breach = (window.EduCareerEngine && EduCareerEngine.getScholarshipBreachPenalty)
      ? EduCareerEngine.getScholarshipBreachPenalty(s)
      : { hasPenalty: false, amount: 0 };
    const breachAmtStr = breach.hasPenalty ? Utils.formatMoney(breach.amount, s.countryId) : '';

    Modals.open({
      icon: '🚪',
      title: isSec ? 'Pengesahan Berhenti Sekolah' : 'Pengesahan Berhenti Belajar',
      subtitle: courseLabel,
      bodyHtml: `
        <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#7f1d1d;line-height:1.58;">
          <strong>⚠️ AMARAN SEBELUM ${isSec ? 'BERHENTI SEKOLAH' : 'BERHENTI BELAJAR'}</strong><br/>
          • Pengajian semasa anda (<strong>${Utils.escapeHtml(courseLabel)}</strong>) akan ditamatkan <strong>tanpa sebarang sijil atau ijazah</strong> — kelayakan tertinggi anda kekal pada tahap terakhir yang tamat (<strong>${lvlInfo.icon} ${Utils.escapeHtml(lvlInfo.label)}</strong>).<br/>
          ${isSec ? '• Status pelajar akan ditamatkan serta-merta dan kad sekolah akan dikeluarkan.' : '• <strong>Yuran atau pinjaman pengajian yang telah dibayar tidak akan dipulangkan.</strong><br/>• Yuran tahunan akan dihentikan serta-merta, stres berkurang, dan anda boleh terus memohon pekerjaan sepenuh masa (atau mendaftar semula pengajian pada masa hadapan).'}
          ${s.age < 23 ? '<br/>• Ibu bapa mungkin kecewa dengan keputusan ini.' : ''}
        </div>
        ${breach.hasPenalty ? `
          <div class="info-banner" style="background:#fffbeb;border-color:#f59e0b;color:#92400e;line-height:1.55;margin-top:8px;">
            <strong>🎓 AMARAN GANTI RUGI BIASISWA PENUH</strong><br/>
            • Anda sedang belajar di bawah tajaan biasiswa. Berhenti belajar akan mengenakan <strong>Ganti Rugi Biasiswa Penuh sebanyak ${breachAmtStr}</strong> (100% kos penuh program, walaupun mengambil separuh biasiswa).<br/>
            • Jika baki tunai anda tidak mencukupi, baki yang belum dibayar akan direkodkan sebagai <strong>Hutang Ganti Rugi Biasiswa (0% Faedah — tiada caj peningkatan tahunan)</strong>.
          </div>
        ` : ''}
        <div class="action-list">
          <button type="button" class="action-item" id="btn-confirm-dropout" style="border-color:#ef4444;">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title" style="color:#b91c1c;">${isSec ? 'Sah Berhenti Sekolah' : 'Sah Berhenti Belajar'}</span>
              <span class="ai-desc">${isSec ? 'Tamatkan persekolahan menengah sekarang' : 'Batalkan pengajian sekarang &amp; hentikan yuran tahunan'}</span>
            </span>
            <span class="ai-right cost">Sah Berhenti</span>
          </button>
          <button type="button" class="action-item" id="btn-cancel-dropout">
            <span class="ai-icon">↩️</span>
            <span class="ai-content">
              <span class="ai-title">Batal &amp; Teruskan ${isSec ? 'Sekolah' : 'Pengajian'}</span>
              <span class="ai-desc">Kembali ke panel Pendidikan</span>
            </span>
            <span class="ai-right">Kembali</span>
          </button>
        </div>
      `
    });

    const cancelBtn = document.getElementById('btn-cancel-dropout');
    if (cancelBtn) cancelBtn.addEventListener('click', () => this.showHub('education'));

    const confirmBtn = document.getElementById('btn-confirm-dropout');
    if (confirmBtn) confirmBtn.addEventListener('click', () => {
      const res = EduCareerEngine.dropOutOfStudy();
      App.renderAll();
      App.toast(res.msg, res.ok ? 'culture' : 'error');
      this.showHub(s.age >= 18 ? 'jobs' : 'education');
    });
  },

  // --------------------------------------------------------------------------
  // MODAL PILIHAN MASUK SEKOLAH MENENGAH (4 PILIHAN)
  // --------------------------------------------------------------------------
  showSecondarySchoolChoiceModal(onDone) {
    const s = GameState.current;
    if (!s) return;
    EduCareerEngine.ensureFields(s);
    const c = Utils.getCountry(s.countryId);
    const fee = EduCareerEngine.getBoardingSchoolFee(s.countryId);
    const smartsOk = (s.stats && s.stats.smarts || 0) >= 70;
    const moneyOk = (s.money || 0) >= fee;
    const canBoarding = smartsOk && moneyOk;
    const harianName = EduCareerEngine.getSecondarySchoolName(s, c, 'harian');
    const berasramaName = EduCareerEngine.getSecondarySchoolName(s, c, 'berasrama');
    const teknikName = EduCareerEngine.getSecondarySchoolName(s, c, 'teknik');

    Modals.open({
      icon: '🏫',
      title: 'Pilihan Masuk Sekolah Menengah',
      subtitle: `${c.flag} ${c.name} • Umur ${s.age} tahun`,
      bodyHtml: `
        <div class="info-banner highlight">
          Anda telah menamatkan sekolah rendah! Pilih haluan sekolah menengah anda di <strong>${Utils.escapeHtml(c.name)}</strong>:
        </div>
        <div class="action-list">
          <button type="button" class="action-item sec-choice-btn" data-choice="harian">
            <span class="ai-icon">🏫</span>
            <span class="ai-content">
              <span class="ai-title">Sekolah Menengah Harian</span>
              <span class="ai-desc">${Utils.escapeHtml(harianName)} • Laluan standard &amp; percuma</span>
            </span>
            <span class="ai-right free">Percuma</span>
          </button>
          <button type="button" class="action-item sec-choice-btn" data-choice="berasrama" ${!canBoarding ? 'disabled' : ''}>
            <span class="ai-icon">🏛️</span>
            <span class="ai-content">
              <span class="ai-title">Sekolah Berasrama</span>
              <span class="ai-desc">${Utils.escapeHtml(berasramaName)} • Bonus akademik &amp; peperiksaan (Syarat: Kepintaran ≥ 70%, Yuran ${Utils.formatMoney(fee, s.countryId)})</span>
            </span>
            <span class="ai-right ${canBoarding ? 'cost' : ''}">${canBoarding ? Utils.formatMoney(fee, s.countryId) : (!smartsOk ? 'Kepintaran < 70%' : 'Baki Kurang')}</span>
          </button>
          <button type="button" class="action-item sec-choice-btn" data-choice="teknik">
            <span class="ai-icon">🔧</span>
            <span class="ai-content">
              <span class="ai-title">Sekolah Teknik / Vokasional</span>
              <span class="ai-desc">${Utils.escapeHtml(teknikName)} • Bonus kemahiran &amp; kelebihan kerja teknikal</span>
            </span>
            <span class="ai-right free">Percuma</span>
          </button>
          <button type="button" class="action-item sec-choice-btn" data-choice="tidak_belajar" style="border-color:#fca5a5;">
            <span class="ai-icon">🚪</span>
            <span class="ai-content">
              <span class="ai-title" style="color:#b91c1c;">Tidak Mahu Belajar</span>
              <span class="ai-desc">Terus tamatkan sekolah sekarang tanpa sijil menengah</span>
            </span>
            <span class="ai-right cost">Tamat</span>
          </button>
        </div>
      `
    });

    document.querySelectorAll('.sec-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = EduCareerEngine.chooseSecondarySchool(btn.dataset.choice);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (!res.ok) return;
        Modals.close(true);
        App.renderAll();
        if (typeof onDone === 'function') onDone();
      });
    });
  }
,
  async showScholarshipIvModal({ level, fieldId, mode }) {
    const s = GameState.current;
    if (!s) return;
    const prog = EducationData.PROGRAMS.find(p => p.id === level);
    const fieldObj = fieldId ? EducationData.getField(fieldId) : null;
    const courseName = fieldObj ? fieldObj.name : (prog ? prog.title : 'Pengajian Am');
    const levelLabel = prog ? prog.title : level;
    const c = Utils.getCountry(s.countryId);

    Modals.open({
      icon: '🎓',
      title: 'Temuduga Biasiswa (IV)',
      subtitle: `${courseName} (${levelLabel})`,
      bodyHtml: `
        <div class="info-banner highlight" style="text-align:center;padding:18px 12px;font-size:13px;line-height:1.6;">
          ⏳ <strong>Panel penemuduga sedang menyediakan soalan untuk bidang ${Utils.escapeHtml(courseName)} (${Utils.escapeHtml(levelLabel)})...</strong>
        </div>
      `,
      footerHtml: ''
    });

    const ivRes = (window.AINarrator && AINarrator.fetchScholarshipIvQuestions)
      ? await AINarrator.fetchScholarshipIvQuestions({
          course: courseName,
          level: levelLabel,
          country: c ? c.name : s.countryId,
          age: s.age,
          smarts: (s.stats && s.stats.smarts) || 70,
          achievements: (s.job && s.job.title) ? `Pengalaman kerja: ${s.job.title}` : `Pendidikan: ${s.education || 'Sekolah Menengah'}`,
          avoidQuestions: Array.isArray(s.recentScholarshipIvQuestions) ? s.recentScholarshipIvQuestions.slice(0, 12) : []
        })
      : { questions: [], source: 'fallback' };

    const questions = ivRes.questions || [];
    if (questions.length < 3) {
      App.toast('Gagal memulakan sesi temuduga biasiswa.', 'error');
      this.showHub('education');
      return;
    }

    // Tandakan sudah jalani IV tahun ini sebaik soalan pertama dipaparkan (elak menipu ulang)
    s.scholarshipIvUsedThisYear = true;
    GameState.save();

    let qIdx = 0;
    let score = 0;
    const letters = ['A', 'B', 'C', 'D'];

    const renderQuestion = () => {
      const q = questions[qIdx];
      Modals.open({
        icon: '🎓',
        title: `Temuduga Biasiswa — Soalan ${qIdx + 1}/3`,
        subtitle: `${courseName} • ${levelLabel}`,
        bodyHtml: `
          <div style="margin-bottom:8px;">
            <span class="cat-badge synergy">📚 ${Utils.escapeHtml(courseName)}</span>
            <span class="cat-badge">${Utils.escapeHtml(levelLabel)}</span>
          </div>
          <div class="info-banner highlight" style="font-size:13px;line-height:1.55;margin-bottom:10px;">
            <strong>${Utils.escapeHtml(q.soalan)}</strong>
          </div>
          <div id="iv-options-wrap" style="display:flex;flex-direction:column;gap:7px;margin-bottom:10px;">
            ${q.pilihan.map((opt, idx) => `
              <button type="button" class="btn-sm secondary iv-opt-btn" data-idx="${idx}" style="text-align:left;padding:9px 11px;line-height:1.4;white-space:normal;">
                <strong>${letters[idx]}.</strong> ${Utils.escapeHtml(opt)}
              </button>
            `).join('')}
          </div>
          <div id="iv-explain-box" style="display:none;font-size:12px;line-height:1.5;padding:8px 10px;border-radius:8px;margin-bottom:10px;"></div>
          <button type="button" class="primary-btn" id="btn-iv-next" style="width:100%;display:none;">
            ${qIdx < 2 ? 'Soalan Seterusnya →' : 'Lihat Keputusan Temuduga →'}
          </button>
        `,
        footerHtml: ''
      });

      let answered = false;
      document.querySelectorAll('.iv-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (answered) return;
          answered = true;
          const picked = Number(btn.dataset.idx);
          const isCorrect = picked === q.jawapanBetul;
          if (isCorrect) score++;

          document.querySelectorAll('.iv-opt-btn').forEach(b => {
            b.disabled = true;
            const i = Number(b.dataset.idx);
            if (i === q.jawapanBetul) {
              b.style.background = '#dcfce7';
              b.style.borderColor = '#16a34a';
              b.style.color = '#166534';
            } else if (i === picked && !isCorrect) {
              b.style.background = '#fee2e2';
              b.style.borderColor = '#dc2626';
              b.style.color = '#991b1b';
            }
          });

          const expBox = document.getElementById('iv-explain-box');
          if (expBox) {
            expBox.style.display = 'block';
            expBox.style.background = isCorrect ? '#f0fdf4' : '#fef2f2';
            expBox.style.border = `1px solid ${isCorrect ? '#86efac' : '#fca5a5'}`;
            expBox.style.color = isCorrect ? '#166534' : '#991b1b';
            expBox.innerHTML = `<strong>${isCorrect ? '✅ Tepat!' : '❌ Kurang Tepat.'}</strong> ${Utils.escapeHtml(q.penjelasan)}`;
          }
          const nextBtn = document.getElementById('btn-iv-next');
          if (nextBtn) nextBtn.style.display = 'block';
        });
      });

      const nextBtn = document.getElementById('btn-iv-next');
      if (nextBtn) nextBtn.addEventListener('click', () => {
        if (qIdx < 2) {
          qIdx++;
          renderQuestion();
        } else {
          renderResult();
        }
      });
    };

    const renderResult = () => {
      const fullTuition = EduCareerEngine.getTuitionAnnual(s, level, fieldId);
      const halfTuition = Math.round(fullTuition * 0.5);
      const fmt = (v) => Utils.formatMoney(v, s.countryId);

      let statusTitle = 'Permohonan Biasiswa Ditolak';
      let statusBanner = 'background:#fef2f2;border-color:#fca5a5;color:#991b1b;';
      let statusDesc = 'Prestasi temuduga belum mencapai tahap kelayakan biasiswa. Anda masih boleh mendaftar melalui pembiayaan sendiri atau cuba semula tahun hadapan.';
      let actionsHtml = '';

      if (score === 3) {
        statusTitle = '🏆 Lulus Cemerlang — Biasiswa Penuh (Yuran Percuma 100%)';
        statusBanner = 'background:#f0fdf4;border-color:#86efac;color:#166534;';
        statusDesc = `Tahniah! Anda menjawab 3/3 soalan dengan tepat. Panel penemuduga menganugerahkan Biasiswa Penuh (kos yuran ${fmt(0)}).`;
        actionsHtml = `<button type="button" class="primary-btn" id="btn-iv-enroll-full" style="width:100%;margin-bottom:8px;">✅ Daftar Dengan Biasiswa Penuh</button>`;
        GameState.addJournalEntry(`🎓 Lulus Temuduga Biasiswa (${courseName} — 3/3): Dianugerahkan Biasiswa Penuh (100% percuma)!`, 'milestone');
      } else if (score === 2) {
        statusTitle = '🥈 Lulus — Biasiswa Separa (Diskaun 50% Yuran)';
        statusBanner = 'background:#fffbeb;border-color:#fde68a;color:#92400e;';
        statusDesc = `Anda menjawab 2/3 soalan dengan tepat dan layak menerima Biasiswa Separa dengan potongan 50% yuran (${fmt(halfTuition)}/thn berbanding ${fmt(fullTuition)}/thn).`;
        const canCash = (s.money || 0) >= halfTuition;
        actionsHtml = `
          <button type="button" class="primary-btn" id="btn-iv-enroll-partial" style="width:100%;margin-bottom:6px;" ${!canCash ? 'disabled' : ''}>✅ Daftar Dengan Biasiswa Separa (${fmt(halfTuition)}/thn)</button>
          ${!canCash ? `<button type="button" class="btn-sm secondary" id="btn-iv-enroll-partial-loan" style="width:100%;margin-bottom:8px;">🏦 Daftar Biasiswa Separa + Pinjaman Pendidikan (${fmt(halfTuition)}/thn)</button>` : ''}
        `;
        GameState.addJournalEntry(`🎓 Lulus Temuduga Biasiswa (${courseName} — 2/3): Dianugerahkan Biasiswa Separa (Diskaun 50% Yuran).`, 'culture');
      } else {
        GameState.addJournalEntry(`📝 Temuduga Biasiswa (${courseName} — ${score}/3): Permohonan biasiswa ditolak oleh panel penemuduga.`, 'warning');
      }
      GameState.save();

      Modals.open({
        icon: score >= 2 ? '🏆' : '📋',
        title: `Keputusan Temuduga Biasiswa (${score}/3)`,
        subtitle: `${courseName} • ${levelLabel}`,
        bodyHtml: `
          <div class="info-banner" style="${statusBanner}font-size:12.5px;line-height:1.58;margin-bottom:12px;">
            <strong>${statusTitle}</strong><br/>${statusDesc}
          </div>
          ${actionsHtml}
        `,
        footerHtml: `<button type="button" class="btn-sm secondary" id="btn-iv-back-edu">← Kembali ke Pendidikan</button>`
      });

      const doEnroll = (fundType) => {
        const res = EduCareerEngine.enrollProgram({ level, fieldId, mode, funding: fundType });
        App.toast(res.msg, res.ok ? 'success' : 'error');
        App.renderAll();
        this.showHub('education');
      };

      const btnFull = document.getElementById('btn-iv-enroll-full');
      if (btnFull) btnFull.addEventListener('click', () => doEnroll('scholarship'));
      const btnPart = document.getElementById('btn-iv-enroll-partial');
      if (btnPart) btnPart.addEventListener('click', () => doEnroll('scholarship_partial'));
      const btnPartLoan = document.getElementById('btn-iv-enroll-partial-loan');
      if (btnPartLoan) btnPartLoan.addEventListener('click', () => doEnroll('scholarship_partial_loan'));
      const btnBack = document.getElementById('btn-iv-back-edu');
      if (btnBack) btnBack.addEventListener('click', () => this.showHub('education'));
    };

    renderQuestion();
  },

  showExecutiveInterviewModal(s, job, questions) {
    if (!s || !job || !Array.isArray(questions) || questions.length === 0) {
      this.showHub('jobs');
      return;
    }
    const letters = ['A', 'B', 'C', 'D'];
    let idx = 0;
    let score = 0;

    const renderStep = () => {
      const qObj = questions[idx];
      Modals.open({
        icon: '💼',
        title: `Temuduga Eksekutif — ${job.title}`,
        subtitle: `Soalan ${idx + 1} daripada ${questions.length}`,
        bodyHtml: `
          <div class="info-banner" style="font-size:12.5px;line-height:1.5;margin-bottom:12px;">
            <strong>${Utils.escapeHtml(qObj.q)}</strong>
          </div>
          <div class="action-list">
            ${(qObj.options || []).map((opt, optIdx) => `
              <button type="button" class="action-item btn-exec-iv-opt" data-opt="${optIdx}">
                <span class="ai-icon" style="font-weight:700;font-size:13px;">${letters[optIdx] || (optIdx + 1)}</span>
                <div class="ai-text">
                  <span class="ai-title" style="font-weight:500;line-height:1.4;">${Utils.escapeHtml(opt)}</span>
                </div>
              </button>
            `).join('')}
          </div>
        `
      });

      document.querySelectorAll('.btn-exec-iv-opt').forEach(b => {
        b.addEventListener('click', () => {
          const picked = Number(b.dataset.opt);
          if (picked === Number(qObj.correctIdx)) score += 1;
          idx += 1;
          if (idx < questions.length) {
            renderStep();
          } else {
            const evalRes = EduCareerEngine.evaluateExecutiveInterview(s, job, score);
            App.renderAll();
            Modals.open({
              icon: evalRes.passed ? '🎉' : '📋',
              title: evalRes.passed ? 'Lulus Temuduga Eksekutif' : 'Keputusan Temuduga Eksekutif',
              subtitle: `${job.title} • Skor ${score}/${questions.length}`,
              bodyHtml: `
                <div class="info-banner" style="font-size:12.5px;line-height:1.5;margin-bottom:12px;">
                  ${Utils.escapeHtml(evalRes.msg)}
                </div>
                <button type="button" class="primary-btn" id="btn-exec-iv-done" style="width:100%;">Selesai</button>
              `
            });
            const doneBtn = document.getElementById('btn-exec-iv-done');
            if (doneBtn) doneBtn.addEventListener('click', () => {
              if (evalRes.passed) this._browsingNewJob = false;
              this.showHub('jobs');
            });
          }
        });
      });
    };

    renderStep();
  }
};
