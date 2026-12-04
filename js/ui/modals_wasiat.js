/* ==========================================================================
   WorldLife — Modul Modal Wasiat & Tabung Yayasan Keluarga
   ========================================================================== */

Object.assign(window.Modals, {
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
        <div class="migration-card" style="border-color:${ft.active && !ft.lapsed && !hasArrears ? '#22c55e' : (ft.lapsed || hasArrears) ? '#f59e0b' : '#cbd5e1'};margin-bottom:12px;">
          <div class="mig-head">
            <div class="mig-title">🏛️ Tabung Yayasan Keluarga</div>
            <span class="cat-badge" style="background:${trustStatusBg};color:${trustStatusColor};">${trustStatusLabel}</span>
          </div>
          ${(ft.active && ft.lapsed) ? (() => {
            const inPrison = Boolean(s.prison && s.prison.inPrison);
            const rFee = LegalInheritanceEngine.getTrustReinstatementFee ? LegalInheritanceEngine.getTrustReinstatementFee(s, ft) : 0;
            const trustCanPay = (ft.balance || 0) >= rFee;
            const persCanPay = (s.money || 0) >= rFee;
            const canReinstate = !inPrison && (trustCanPay || persCanPay);
            const paySrcLbl = trustCanPay ? 'Tunai Yayasan' : 'Duit Peribadi';
            const isEmpty = (ft.balance || 0) <= 0 && (!ft.assets || ft.assets.length === 0) && (!ft.investments || ft.investments.length === 0);
            return `
              <div class="info-banner" style="background:#fef2f2;border-color:#fca5a5;color:#991b1b;font-size:12px;margin-bottom:8px;line-height:1.5;">
                <strong>⛔ Yayasan Digantung Sementara</strong><br/>
                Operasi harian Yayasan dibekukan. ${inPrison ? 'Anda perlu bebas daripada penjara terlebih dahulu untuk mengaktifkan semula atau membubarkan Yayasan.' : 'Sila aktifkan semula Yayasan atau bubarkan secara kekal.'}
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  <button type="button" class="btn-sm primary" id="btn-trust-reinstate" style="flex:1;min-width:140px;" ${canReinstate ? '' : 'disabled'}>✅ Aktifkan Semula (${fmt(rFee)} • ${paySrcLbl})</button>
                  <button type="button" class="btn-sm secondary" id="btn-trust-dissolve-lapsed" style="flex:1;min-width:120px;color:#dc2626;" ${inPrison ? 'disabled' : ''}>❌ Bubar Yayasan${isEmpty ? ' (Percuma)' : ''}</button>
                </div>
                ${(!inPrison && !canReinstate) ? `<div style="font-size:11px;margin-top:5px;">Baki Tunai Yayasan dan Duit Peribadi belum mencukupi untuk yuran pemulihan (${fmt(rFee)}).</div>` : ''}
              </div>
            `;
          })() : ''}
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
                  Yuran pengurusan berperingkat mengikut tahap (had maks tahunan setara $3M–$10M USD; kontrak lebih panjang menikmati penjimatan komitmen).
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
                  ? allLogs.filter(tr => tr && Number(tr.year) >= currentYear - 2)
                  : allLogs.filter(tr => tr && Number(tr.year) === targetYear);
                const inflow = filtered.reduce((sum, tr) => sum + (tr.type === 'in' ? (Number(tr.amount) || 0) : 0), 0);
                const outflow = filtered.reduce((sum, tr) => sum + (tr.type !== 'in' ? (Number(tr.amount) || 0) : 0), 0);
                const net = inflow - outflow;
                const lifeIn = typeof ft.lifetimeCashIn === 'number' ? Math.round(ft.lifetimeCashIn) : inflow;
                const lifeOut = typeof ft.lifetimeCashOut === 'number' ? Math.round(ft.lifetimeCashOut) : outflow;
                const lifeNet = lifeIn - lifeOut;
                const titleText = isAll
                  ? '📒 Penyata Aliran Tunai Yayasan (3 Tahun Terkini)'
                  : `📒 Penyata Aliran Tunai Yayasan (Tahun ${targetYear})`;
                const pillStyle = (active) => active
                  ? 'background:var(--primary,#2563eb);color:#fff;border:1px solid var(--primary,#2563eb);'
                  : 'background:var(--bg-card);color:var(--text-main);border:1px solid var(--border-subtle);';
                return `
                  <div style="font-size:10.5px;background:var(--bg-muted);border:1px solid var(--border-subtle);border-radius:6px;padding:5px 8px;margin-bottom:6px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
                    <span style="font-weight:700;color:var(--text-main);">📊 Sepanjang Hayat:</span>
                    <span>Masuk <strong style="color:var(--green);">+${fmt(lifeIn)}</strong></span>
                    <span>Keluar <strong style="color:var(--red);">-${fmt(lifeOut)}</strong></span>
                    <span>Bersih <strong style="color:${lifeNet >= 0 ? 'var(--green)' : 'var(--red)'};">${lifeNet >= 0 ? '+' : '-'}${fmt(Math.abs(lifeNet))}</strong></span>
                  </div>
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-main);margin-bottom:4px;">${titleText}</div>
                  <div style="font-size:10px;color:var(--text-muted);margin-bottom:5px;">Rekod transaksi terperinci disimpan bagi 3 tahun terkini sahaja.</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="${currentYear}" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(String(filterMode) === String(currentYear))}">Tahun ${currentYear}</button>
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="${currentYear - 1}" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(String(filterMode) === String(currentYear - 1))}">Tahun ${currentYear - 1}</button>
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="${currentYear - 2}" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(String(filterMode) === String(currentYear - 2))}">Tahun ${currentYear - 2}</button>
                    <button type="button" class="btn-trust-cf-filter" data-tcf-filter="all" style="font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:999px;cursor:pointer;${pillStyle(isAll)}">3 Tahun</button>
                  </div>
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:11px;margin-bottom:6px;background:var(--bg-muted);padding:6px 8px;border-radius:6px;">
                    <span>Masuk: <strong style="color:var(--green);">+${fmt(inflow)}</strong></span>
                    <span>Keluar: <strong style="color:var(--red);">-${fmt(outflow)}</strong></span>
                    <span>Bersih: <strong style="color:${net >= 0 ? 'var(--green)' : 'var(--red)'};">${net >= 0 ? '+' : '-'}${fmt(Math.abs(net))}</strong></span>
                  </div>
                  ${filtered.length === 0 ? `<div style="font-size:11px;color:var(--text-muted);">Tiada transaksi direkodkan bagi tempoh ini.</div>` : `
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
                    <div><strong>📈 Untung &amp; Rugi:</strong> ${Utils.escapeHtml(rep.untungRugi || rep.ringkasanPrestasi || '')}</div>
                    <div><strong>⚠️ Aset &amp; Faktor Berisiko:</strong> ${Utils.escapeHtml(rep.asetBerisiko || '')}</div>
                    ${rep.cadanganJual ? `<div><strong>🔴 Cadangan Jual / Kurangkan:</strong> ${Utils.escapeHtml(rep.cadanganJual)}</div>` : ''}
                    ${rep.cadanganSimpan ? `<div><strong>🟢 Cadangan Simpan / Kembangkan:</strong> ${Utils.escapeHtml(rep.cadanganSimpan)}</div>` : ''}
                    ${rep.tindakanSegera ? `<div><strong>⚡ Tindakan Segera:</strong> ${Utils.escapeHtml(rep.tindakanSegera)}</div>` : ''}
                    <div><strong>🧭 Pelan Jangka Panjang:</strong> ${Utils.escapeHtml(rep.pelanJangkaPanjang || rep.pelanTindakan || '')}</div>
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
                const upgInfo = (isProp && window.LegalInheritanceEngine && LegalInheritanceEngine.getTrustPropertyUpgradeInfo)
                  ? LegalInheritanceEngine.getTrustPropertyUpgradeInfo(s, ft, a.uid)
                  : null;
                const upgBadge = upgInfo && upgInfo.level > 0
                  ? `<span class="cat-badge" style="background:${upgInfo.level >= 3 ? '#fef3c7;color:#92400e;' : '#e0f2fe;color:#075985;'}">${upgInfo.level >= 3 ? '👑' : '✨'} ${Utils.escapeHtml(upgInfo.label)}</span>`
                  : '';
                const colFin = (isCol && window.AssetsEngine && AssetsEngine.getCollectibleDisplayFinances)
                  ? AssetsEngine.getCollectibleDisplayFinances(s, a)
                  : null;
                const propTax = isProp ? Math.round((a.value || 0) * 0.005) : 0;
                const propUpkeep = isProp ? Math.round(Number(a.upkeep) || 0) : 0;
                const propTotalMaint = propUpkeep + propTax;
                const propRent = (isProp && a.rented) ? Math.round((a.value || 0) * ((a.yieldPct || 5.5) / 100)) : 0;
                const propNet = propRent - propTotalMaint;
                const propBuyCost = (isProp && typeof a.purchasePrice === 'number' && a.purchasePrice > 0) ? Math.round(a.purchasePrice) : 0;
                const propCapGain = propBuyCost > 0 ? Math.round((a.value || 0) - propBuyCost) : 0;
                return `
                  <div class="migration-card" style="padding:8px 10px;margin-bottom:8px;">
                    <div class="mig-head" style="flex-wrap:wrap;gap:4px;">
                      <div class="mig-title">${a.icon || '🏛️'} ${Utils.escapeHtml(a.name)} ${upgBadge}${isProp && a.rented ? '<span class="cat-badge synergy">Disewakan</span>' : ''}${isCol && a.isDisplayed ? '<span class="cat-badge synergy">🏛️ Dipamerkan</span>' : ''}</div>
                      <strong>${fmt(a.value || 0)}</strong>
                    </div>
                    <div style="font-size:11px;color:#475569;margin-bottom:6px;">
                      ${isProp
                        ? `
                          <div style="display:flex;flex-wrap:wrap;gap:4px 10px;margin-bottom:4px;">
                            <span>Sewa: <strong style="color:${propRent > 0 ? '#16a34a' : '#64748b'};">${propRent > 0 ? `+${fmt(propRent)}/thn` : `${fmt(0)} (Tiada Sewaan)`}</strong></span>
                            <span>Penyelenggaraan: <strong style="color:#dc2626;">-${fmt(propTotalMaint)}/thn</strong></span>
                            <span>Bersih: <strong style="color:${propNet >= 0 ? '#16a34a' : '#dc2626'};">${propNet >= 0 ? '+' : '-'}${fmt(Math.abs(propNet))}/thn</strong></span>
                          </div>
                          <div style="display:flex;flex-wrap:wrap;gap:4px 10px;font-size:10.5px;color:#64748b;">
                            <span>Kondisi: <strong style="color:${cond <= 50 ? '#dc2626' : '#334155'};">${cond}%</strong>${cond <= 50 ? ' (Perlu baik pulih >50%)' : ''}</span>
                            ${propBuyCost > 0 ? `<span>Harga Beli: <strong>${fmt(propBuyCost)}</strong> (<strong style="color:${propCapGain >= 0 ? '#16a34a' : '#dc2626'};">${propCapGain >= 0 ? '+' : '-'}${fmt(Math.abs(propCapGain))}</strong>)</span>` : ''}
                          </div>
                        `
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
                      ${(isProp && upgInfo && !ft.lapsed) ? (
                        upgInfo.level >= upgInfo.maxLevel
                          ? `<span class="cat-badge" style="background:#fef3c7;color:#92400e;display:inline-flex;align-items:center;padding:4px 8px;">👑 Tahap Maksimum</span>`
                          : upgInfo.upgradedThisYear
                            ? `<button type="button" class="btn-sm secondary" style="flex:1;" disabled>Sudah Dinaik Taraf Tahun Ini</button>`
                            : (upgInfo.cost > upgInfo.spendableLocal)
                              ? `<button type="button" class="btn-sm secondary" style="flex:1;" disabled title="Baki boleh guna Yayasan tidak mencukupi">🔨 Naik Taraf — ${fmt(upgInfo.cost)} (Baki Kurang)</button>`
                              : `<button type="button" class="btn-sm primary btn-trust-upgrade-prop" data-uid="${a.uid}" style="flex:1;">🔨 Naik Taraf — ${fmt(upgInfo.cost)}</button>`
                      ) : ''}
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
                const costBasis = Math.max(0, Math.round(Number(h.totalCost) || 0));
                const pl = curVal - costBasis;
                const plPct = costBasis > 0 ? ((pl / costBasis) * 100) : 0;
                const changePct = Number((s.assetMarket && s.assetMarket.invPrices && s.assetMarket.invPrices[h.instId] && s.assetMarket.invPrices[h.instId].changePct) ?? 0);
                let changeBadge = '';
                if (h.instId === 'inv_fd_bank') {
                  changeBadge = `<span class="cat-badge" style="background:#f1f5f9;color:#475569;font-size:10px;">🔒 Modal Tetap</span>`;
                } else if (changePct > 0) {
                  changeBadge = `<span class="cat-badge" style="background:#dcfce7;color:#166534;font-size:10px;">▲ +${changePct.toFixed(1)}%/thn</span>`;
                } else if (changePct < 0) {
                  changeBadge = `<span class="cat-badge" style="background:#fee2e2;color:#991b1b;font-size:10px;">▼ ${changePct.toFixed(1)}%/thn</span>`;
                } else {
                  changeBadge = `<span class="cat-badge" style="background:#f1f5f9;color:#64748b;font-size:10px;">▬ 0.0%/thn</span>`;
                }
                const plColor = pl > 0 ? '#16a34a' : pl < 0 ? '#dc2626' : '#64748b';
                const plSign = pl > 0 ? '+' : pl < 0 ? '-' : '';
                const plPctSign = plPct > 0 ? '+' : '';
                return `
                  <div class="migration-card" style="padding:8px 10px;margin-bottom:8px;">
                    <div class="mig-head" style="flex-wrap:wrap;gap:4px;">
                      <div class="mig-title" style="display:flex;align-items:center;flex-wrap:wrap;gap:5px;">
                        <span>${inst ? inst.icon : '📈'} ${Utils.escapeHtml(inst ? inst.name : h.instId)}</span>
                        ${changeBadge}
                      </div>
                      <strong>${fmt(curVal)}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;font-size:11px;color:#475569;margin-top:4px;">
                      <span>Modal Asal: <strong>${fmt(costBasis)}</strong></span>
                      <span>Untung/Rugi: <strong style="color:${plColor};">${plSign}${fmt(Math.abs(pl))} (${plPctSign}${plPct.toFixed(1)}%)</strong></span>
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

    document.querySelectorAll('.btn-trust-upgrade-prop').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = LegalInheritanceEngine.upgradeTrustProperty(s, btn.dataset.uid);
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

    const reinstateBtn = document.getElementById('btn-trust-reinstate');
    if (reinstateBtn) reinstateBtn.addEventListener('click', () => {
      const res = LegalInheritanceEngine.reinstateFamilyTrust(s);
      App.toast(res.msg, res.ok ? 'success' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    });

    const handleDissolve = () => {
      const res = LegalInheritanceEngine.dissolveFamilyTrust(s);
      App.toast(res.msg, res.ok ? 'culture' : 'error');
      App.renderAll();
      this.showWasiatModal(onBack);
    };
    const disBtn = document.getElementById('btn-trust-dissolve');
    if (disBtn) disBtn.addEventListener('click', handleDissolve);
    const disLapsedBtn = document.getElementById('btn-trust-dissolve-lapsed');
    if (disLapsedBtn) disLapsedBtn.addEventListener('click', handleDissolve);

    document.getElementById('btn-wasiat-back').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
      else this.close();
    });
  }
});
