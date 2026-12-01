/* ==========================================================================
   WorldLife — Modul Modal Sistem (Slot Simpanan, Menu & Ringkasan Kematian)
   ========================================================================== */

Object.assign(window.Modals, {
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
  }
});
