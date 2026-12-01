/* ==========================================================================
   WorldLife — Modul Modal Operasi Yayasan, Proksi Luar Pesisir & Pusaka
   ========================================================================== */

Object.assign(window.Modals, {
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
  }
});
