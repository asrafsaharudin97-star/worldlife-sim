/* ==========================================================================
   WorldLife — Modul Modal Hab Aktiviti, Budaya, Hijrah & Jenayah
   ========================================================================== */

Object.assign(window.Modals, {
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
  }
});
