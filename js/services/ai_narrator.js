/* ==========================================================================
   WorldLife — Servis Dialog AI Dinamik (Cloudflare Worker, Non-Blocking)
   Bahasa Melayu — Anti-Halusinasi Keluarga, Anti-Pengulangan & Sudut Sinematik
   ========================================================================== */

window.AINarrator = {
  ENDPOINT: 'https://worldlife-ai.asraf-saharudin97.workers.dev/',
  STORAGE_KEY: 'wl_ai_enabled',
  COOLDOWN_MS: 2500,
  TIMEOUT_MS: 15000,
  _lastCallTime: 0,
  _recentAiHistory: [],
  _lastSceneAngle: null,

  isEnabled() {
    // AI Dinamik (+Umur) sentiasa aktif secara kekal walaupun terdapat rekod lama 'false' dalam localStorage
    return true;
  },

  setEnabled() {
    return true;
  },

  _band(val) {
    const n = Number(val) || 0;
    if (n < 35) return 'rendah';
    if (n < 70) return 'sederhana';
    return 'tinggi';
  },

  _stripHtml(str) {
    return String(str || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  },

  _getWealthTier(s) {
    const nw = (window.GameState && GameState.getNetWorth) ? GameState.getNetWorth(s) : (s.money || 0);
    const usd = (window.Utils && Utils.localToUsd) ? Utils.localToUsd(nw, s.countryId) : (nw / 4.5);
    if (usd >= 1000000000) return 'bilionair';
    if (usd >= 1000000) return 'kaya';
    if (usd >= 25000) return 'sederhana';
    return 'miskin';
  },

  _extractLivingFamily(s) {
    const rels = Array.isArray(s.relationships)
      ? s.relationships.filter(r => r && r.alive !== false && !r.isDead && !r.deceased)
      : [];

    const parentRoleRe = /^(ibu|bapa|ayah|mak|mother|father|ibu tiri|bapa tiri|ibu angkat|bapa angkat)$/i;
    const childRoleRe = /^(anak|anak lelaki|anak perempuan|son|daughter|anak angkat)$/i;
    const siblingRoleRe = /^(abang|kakak|adik|adik lelaki|adik perempuan|brother|sister)$/i;

    const livingParents = rels
      .filter(r => parentRoleRe.test(String(r.role || '').trim()))
      .map(r => `${r.role}: ${r.name}`);

    const partner = s.partnerId ? rels.find(r => r.id === s.partnerId) : null;
    const livingSpouse = (s.married && partner) ? partner.name : null;
    const livingPartner = partner ? `${partner.name} (${partner.role || 'Pasangan'})` : null;

    const livingChildren = rels
      .filter(r => childRoleRe.test(String(r.role || '').trim()))
      .slice(0, 3)
      .map(r => r.name);

    const livingSiblings = rels
      .filter(r => siblingRoleRe.test(String(r.role || '').trim()))
      .slice(0, 2)
      .map(r => r.name);

    const hasLivingFamily = livingParents.length > 0 || Boolean(livingSpouse) || livingChildren.length > 0 || livingSiblings.length > 0;

    return {
      livingParents,
      livingSpouse,
      livingPartner,
      livingChildren,
      livingSiblings,
      hasLivingFamily,
      totalLivingFamily: rels.filter(r => r.category === 'family' || r.category === 'spouse').length
    };
  },

  _pickSceneAngle(ctx) {
    let pool = [];
    if (ctx.isInPrison) {
      pool = [
        'Suasana sunyi dan bunyi besi sel penjara pada waktu malam',
        'Perbualan pendek dan berhati-hati dengan banduan lain di halaman penjara',
        'Monolog dalaman menghitung hari bebas dan kesilapan silam',
        'Drama kecil di dewan makan penjara atau pemeriksaan mengejut warden'
      ];
    } else if (ctx.age <= 12) {
      pool = [
        'Gelagat lucu rakan sekelas dan suasana rehat di sekolah',
        'Rasa ingin tahu kanak-kanak meneroka lorong kejiranan atau taman permainan',
        'Mimpi besar zaman kecil yang polos tetapi mencuit hati',
        'Kejadian kecil di kedai runcit atau pasar tempatan bersama kawan'
      ];
      if (ctx.hasLivingFamily) {
        pool.push('Momen ringkas dan hangat bersama ahli keluarga yang masih hidup');
      }
    } else {
      pool = [
        'Suasana, bunyi, dan budaya harian bandar serta negara tempat tinggal semasa',
        'Drama kecil atau gosip halus di tempat kerja atau kampus',
        'Pertemuan singkat yang pelik atau bermakna dengan pemandu teksi atau jiran',
        'Perbualan spontan dengan pelanggan, barista, atau pengembara asing',
        'Monolog dalaman tentang perjalanan hidup, penyesalan kecil, atau cita-cita terpendam',
        'Sindiran halus dan humor kering berkaitan taraf kewangan semasa',
        'Kejadian kecil luar jangka di kafe, pasar malam, atau pengangkutan awam',
        'Khabar angin dunia, trend media sosial, atau perubahan wajah kejiranan',
        'Detik refleksi sunyi melihat langit petang atau hujan di tingkap',
        'Pemerhatian tajam terhadap ragam manusia di pusat bandar',
        'Cabaran kecil rutin harian yang tiba-tiba mencuit hati',
        'Perasaan bangga atau letih yang jujur terhadap fasa hidup sekarang',
        'Bau makanan tempatan dan hiruk-pikuk jalanan yang membangkitkan nostalgia',
        'Khabar tentang kejayaan atau kejatuhan kenalan lama dari jauh'
      ];
      if (ctx.hasLivingFamily) {
        pool.push('Momen spontan bersama ahli keluarga atau pasangan yang masih hidup');
      }
      if (ctx.isRoyal) {
        pool.push('Suasana protokol istana dan pandangan rakyat di luar pagar diraja');
      }
      if (ctx.isFamous) {
        pool.push('Reaksi peminat yang mengejutkan di tempat awam dan tekanan populariti');
      }
      if (ctx.hasOffshoreTrust) {
        pool.push('Bisikan tenang tentang percaturan kewangan antarabangsa dan rahsia kekayaan');
      }
    }

    const filtered = pool.length > 1
      ? pool.filter(a => a !== this._lastSceneAngle)
      : pool;
    const chosen = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
    this._lastSceneAngle = chosen;
    return chosen;
  },

  _isHallucinatedDeadParent(speaker, dialog, livingParents) {
    if (Array.isArray(livingParents) && livingParents.length > 0) return false;
    const spk = String(speaker || '');
    const dlg = String(dialog || '');
    const parentWord = /\b(ayah|ibu|mak|bapa|abah|mama|papa)\b/i;
    if (parentWord.test(spk)) return true;
    if (/\b(ayah|ibu|mak|bapa|abah|mama|papa)\s*:/i.test(dlg)) return true;
    if (/(ajak|makan bersama|masak|telefon|pesan|kata|tanya|senyum|peluk|pulang ke rumah).{0,25}\b(ayah|ibu|mak|bapa|abah)\b/i.test(dlg)) return true;
    if (/\b(ayah|ibu|mak|bapa|abah)\b.{0,25}(ajak|masak|telefon|pesan|kata|tanya|senyum|peluk|menunggu di rumah)/i.test(dlg)) return true;
    return false;
  },

  buildSummary(s, latestYearLogs = []) {
    if (!s) return {};
    const c = (window.Utils && Utils.getCountry) ? Utils.getCountry(s.countryId) : { name: s.countryId || 'Dunia' };

    let kerja = 'Tiada kerja';
    if (s.job && s.job.title) {
      kerja = s.job.isUnderground ? `${s.job.title} (Bawah Tanah)` : s.job.title;
    } else if (s.partTimeJob && s.partTimeJob.title) {
      kerja = `${s.partTimeJob.title} (Sambilan)`;
    }

    let pendidikan = 'Tiada';
    if (s.education) {
      if (s.education.activeStudy && s.education.activeStudy.title) {
        pendidikan = s.education.activeStudy.title;
      } else if (s.education.schoolName) {
        pendidikan = s.education.schoolName;
      } else if (s.education.stage && s.education.stage !== 'none' && s.education.stage !== 'done') {
        pendidikan = s.education.stage;
      }
    }

    const fam = this._extractLivingFamily(s);
    const illnesses = Array.isArray(s.illnesses) ? s.illnesses.map(i => i && i.name).filter(Boolean) : [];
    const loans = Array.isArray(s.loans) ? s.loans : [];
    const hutangAhLong = loans.some(l => l && l.lenderType === 'ahlong');
    const adaPinjamanBank = loans.some(l => l && l.lenderType === 'bank');

    const stats = s.stats || {};
    const stress = (s.alignment && s.alignment.stress) || 0;
    const isInPrison = Boolean(s.prison && s.prison.inPrison);
    const isSick = illnesses.length > 0;
    const isRoyal = Boolean(s.activeSpecialMode && s.activeSpecialMode.modeId === 'royalty');
    const isFamous = ((s.alignment && s.alignment.fame) || 0) >= 65 || Boolean(s.activeSpecialMode && s.activeSpecialMode.modeId === 'celebrity');
    const isMafia = Boolean(s.activeSpecialMode && s.activeSpecialMode.modeId === 'mafia');
    const hasOffshoreTrust = Boolean(window.LegalInheritanceEngine && LegalInheritanceEngine.isTrustOffshore && LegalInheritanceEngine.isTrustOffshore(s));
    const wealthTier = this._getWealthTier(s);

    const ageNum = Number(s.age) || 0;
    const looksVal = Math.max(0, Math.min(100, Math.round(Number(stats.looks ?? s.looks ?? 50) || 50)));
    const isEmployed = Boolean((s.job && s.job.title) || (s.partTimeJob && s.partTimeJob.title));
    const isStudent = Boolean(
      (s.education && s.education.activeStudy && s.education.activeStudy.title) ||
      (ageNum >= 7 && ageNum <= 17 && s.education && s.education.stage && s.education.stage !== 'none' && s.education.stage !== 'done')
    );
    const isRetired = Boolean(s.retired || (s.job && s.job.isRetired));
    const isUnemployedAdult = ageNum >= 18 && !isEmployed && !isStudent && !isRetired;
    const jobName = isEmployed ? String(kerja).slice(0, 70) : '';

    const sceneAngle = (ageNum <= 6 || isUnemployedAdult)
      ? ''
      : this._pickSceneAngle({
          age: ageNum,
          isInPrison,
          hasLivingFamily: fam.hasLivingFamily,
          isRoyal,
          isFamous,
          hasOffshoreTrust
        });

    const cleanLogs = (Array.isArray(latestYearLogs) ? latestYearLogs : [])
      .map(entry => this._stripHtml(typeof entry === 'string' ? entry : (entry && entry.text) || ''))
      .filter(Boolean)
      .slice(-3);

    const systemPrompt = [
      'Anda ialah pencerita kreatif permainan simulasi kehidupan WorldLife dalam Bahasa Melayu semula jadi (bebas unsur agama).',
      'PERATURAN KELUARGA MUTLAK: HANYA dibenarkan menyebut ahli keluarga yang disenaraikan dalam livingFamily. Jika livingParents kosong, DILARANG KERAS menyebut, memunculkan, atau menulis dialog Ibu, Ayah, Mak, atau Bapa.',
      'GAYA HIDUP & SINEMATIK: Tulis 1–2 ayat padat dan hidup (show, don\'t tell: suasana, bunyi, reaksi spontan, humor halus atau emosi jujur) berpandukan sceneAngle.',
      'LARANGAN KLISE & SKRIP KAKU: DILARANG menulis format skrip seperti "Ayah: ..." atau "Kawan: ...". DILARANG memulakan ayat dengan "Pada tahun ini", "Suatu hari", "Tiba-tiba", atau "Anda berasa".',
      'LARANGAN ULANG: Bandingkan dengan recentLines dan pastikan topik, struktur ayat, serta pembuka ayat 100% berbeza.'
    ].join(' ');

    return {
      nama: String(s.name || 'Watak').slice(0, 60),
      age: ageNum,
      umur: ageNum,
      looks: looksVal,
      generasi: Number(s.generation) || 1,
      negara: String(c.name || s.countryId || 'Dunia').slice(0, 50),
      bandar: String(s.city || '').slice(0, 50),
      job: jobName,
      kerja: String(kerja).slice(0, 70),
      isEmployed,
      isStudent,
      isRetired,
      pendidikan: String(pendidikan).slice(0, 70),
      wealthTier,
      stressLevel: this._band(stress),
      statusAktif: {
        isInPrison,
        isSick,
        isRoyal,
        isFamous,
        isMafia,
        hasOffshoreTrust,
        isEmployed,
        isStudent,
        isRetired
      },
      livingFamily: {
        livingParents: fam.livingParents,
        livingSpouse: fam.livingSpouse,
        livingChildren: fam.livingChildren,
        livingSiblings: fam.livingSiblings
      },
      ...(sceneAngle ? { sceneAngle } : {}),
      recentLines: this._recentAiHistory.slice(-5),
      systemPrompt,
      generationConfig: {
        temperature: 0.9,
        topP: 0.92
      },
      // Medan serasi ke belakang untuk Worker sedia ada
      penjara: {
        inPrison: isInPrison,
        deathRow: Boolean(s.prison && s.prison.deathRow)
      },
      buruan: Boolean(s.fugitive && s.fugitive.isFugitive),
      sakit: illnesses.slice(0, 3),
      hutangAhLong,
      adaPinjamanBank,
      pasangan: String(fam.livingPartner || 'Tiada').slice(0, 70),
      bilanganKeluarga: fam.totalLivingFamily,
      suasana: {
        kesihatan: this._band(stats.health ?? 70),
        kebahagiaan: this._band(stats.happiness ?? 70),
        stres: this._band(stress)
      },
      logTerkini: cleanLogs
    };
  },

  async generateDialogue(s, latestYearLogs = []) {
    try {
      if (!this.isEnabled()) return null;
      if (!s || !s.alive) return null;

      const now = Date.now();
      if (now - this._lastCallTime < this.COOLDOWN_MS) return null;
      this._lastCallTime = now;

      const payload = this.buildSummary(s, latestYearLogs);
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), this.TIMEOUT_MS) : null;

      try {
        const resp = await fetch(this.ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!resp || !resp.ok) return null;

        const parsed = await resp.json();
        if (!parsed || typeof parsed.dialog !== 'string') return null;

        const cleanDialog = this._stripHtml(parsed.dialog).replace(/^["“]+|["”]+$/g, '').trim().slice(0, 240);
        if (!cleanDialog) return null;

        const cleanSpeaker = this._stripHtml(parsed.penutur || 'Pencerita').slice(0, 50) || 'Pencerita';

        // Penapis keselamatan frontend: sekat halusinasi ibu/ayah jika livingParents kosong
        const livingParents = (payload.livingFamily && payload.livingFamily.livingParents) || [];
        if (this._isHallucinatedDeadParent(cleanSpeaker, cleanDialog, livingParents)) {
          return null;
        }

        // Simpan dalam memori sesi (maks 5 baris terakhir, tidak disimpan ke Firestore)
        this._recentAiHistory.push(cleanDialog);
        if (this._recentAiHistory.length > 5) {
          this._recentAiHistory = this._recentAiHistory.slice(-5);
        }

        return {
          penutur: cleanSpeaker,
          dialog: cleanDialog
        };
      } catch (fetchErr) {
        if (timer) clearTimeout(timer);
        return null;
      }
    } catch (err) {
      return null;
    }
  }
,
  SCHOLARSHIP_IV_ANGLES: [
    'dilema etika pelajar dan integriti akademik',
    'kajian kes praktikal dalam bidang pengajian',
    'sumbangan konkrit kepada negara dan komuniti setempat',
    'pengalaman kegagalan dan strategi bangkit semula',
    'isu semasa dan cabaran industri di negara semasa',
    'pengurusan kewangan, disiplin, dan komitmen pengajian',
    'kerja berpasukan, kepimpinan, dan penyelesaian konflik'
  ],

  _recentIvQuestions: [],
  IV_STORAGE_KEY: 'worldlife_recent_iv_questions',

  _getRecentIvQuestions() {
    let stored = [];
    try {
      const raw = localStorage.getItem(this.IV_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) stored = parsed.map(x => String(x || '').trim()).filter(Boolean);
    } catch (_) {}
    const s = (window.GameState && GameState.current) ? GameState.current : null;
    const fromState = (s && Array.isArray(s.recentScholarshipIvQuestions))
      ? s.recentScholarshipIvQuestions.map(x => String(x || '').trim()).filter(Boolean)
      : [];
    const seen = new Set();
    const merged = [];
    for (const q of [...fromState, ...stored, ...this._recentIvQuestions]) {
      if (!q || seen.has(q)) continue;
      seen.add(q);
      merged.push(q);
      if (merged.length >= 30) break;
    }
    this._recentIvQuestions = merged;
    if (s) s.recentScholarshipIvQuestions = merged.slice(0, 30);
    return merged;
  },

  _recordRecentIvQuestions(questions = []) {
    const texts = questions.map(q => String(q && q.soalan || '').trim()).filter(Boolean);
    if (!texts.length) return;
    const s = (window.GameState && GameState.current) ? GameState.current : null;
    const prev = this._getRecentIvQuestions();
    const merged = [...texts, ...prev.filter(t => !texts.includes(t))].slice(0, 30);
    this._recentIvQuestions = merged;
    if (s) s.recentScholarshipIvQuestions = merged;
    try {
      localStorage.setItem(this.IV_STORAGE_KEY, JSON.stringify(merged));
    } catch (_) {}
  },

  _parseWorkerJson(rawText) {
    const cleaned = String(rawText || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch (_) {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try { return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)); } catch (__) {}
      }
      const firstArr = cleaned.indexOf('[');
      const lastArr = cleaned.lastIndexOf(']');
      if (firstArr !== -1 && lastArr > firstArr) {
        try { return JSON.parse(cleaned.slice(firstArr, lastArr + 1)); } catch (__) {}
      }
      return null;
    }
  },

  SCHOLARSHIP_FALLBACK_BANK: {
    stem: [
      { soalan: 'Dalam kaedah saintifik, apakah tujuan utama kumpulan kawalan (control group) dalam sesuatu eksperimen?', pilihan: ['Mempercepatkan tempoh pencerapan makmal supaya keputusan dapat diterbitkan lebih awal', 'Menjadi penanda aras perbandingan bagi mengasingkan kesan pemboleh ubah ujian', 'Menggantikan keperluan merangka hipotesis awal sebelum pengumpulan data bermula', 'Mengurangkan bilangan sampel kajian agar kos peralatan makmal kekal rendah'], jawapanBetul: 1, penjelasan: 'Kumpulan kawalan membolehkan penyelidik memastikan perubahan hasil benar-benar berpunca daripada pemboleh ubah yang diuji.' },
      { soalan: 'Apakah kelebihan utama algoritma yang mempunyai kerumitan masa O(log n) berbanding O(n²)?', pilihan: ['Penggunaan memori kekal sifar walaupun memproses jutaan rekod pangkalan data', 'Masa pemprosesan meningkat jauh lebih perlahan apabila saiz data membesar', 'Struktur kodnya hanya memerlukan satu baris arahan tanpa gelung ulangan', 'Ia berfungsi secara automatik tanpa memerlukan sebarang struktur data tersusun'], jawapanBetul: 1, penjelasan: 'Kerumitan logaritma kekal pantas walaupun set data membesar ke jutaan rekod.' },
      { soalan: 'Mengapakah faktor keselamatan (factor of safety) diterapkan dalam reka bentuk kejuruteraan struktur?', pilihan: ['Untuk menaikkan anggaran bajet bahan binaan bagi projek infrastruktur berskala besar', 'Untuk menampung beban luar jangka serta ketidakpastian kekuatan bahan struktur', 'Untuk memendekkan tempoh jangka hayat bangunan agar mudah dibina semula', 'Untuk menghapuskan keperluan menjalankan pemeriksaan berkala selepas pembinaan siap'], jawapanBetul: 1, penjelasan: 'Faktor keselamatan melindungi struktur daripada kegagalan apabila menghadapi beban atau keadaan ekstrem.' },
      { soalan: 'Apakah risiko utama apabila model kecerdasan buatan dilatih menggunakan set data yang berat sebelah?', pilihan: ['Kelajuan pemprosesan cip pelayan merosot teruk ketika menjalankan tugas harian', 'Keputusan model mewarisi dan memperbesar ketidakadilan yang wujud dalam data', 'Saiz fail model mengecil secara drastik sehingga kehilangan semua parameter', 'Sistem komputer tidak lagi dapat menyambung kepada rangkaian internet tempatan'], jawapanBetul: 1, penjelasan: 'Bias dalam data latihan menghasilkan ramalan yang tidak adil dan kurang tepat dalam dunia sebenar.' },
      { soalan: 'Mengapakah ujian unit (unit testing) penting sebelum melancarkan sistem perisian berskala besar?', pilihan: ['Untuk memanjangkan jumlah baris kod sumber supaya projek kelihatan kompleks', 'Untuk mengesan ralat pada modul kecil lebih awal sebelum proses integrasi', 'Untuk menggantikan sepenuhnya keperluan menulis dokumentasi teknikal bagi pasukan', 'Untuk menghapuskan peranan pengguna akhir dalam sesi pengujian penerimaan sistem'], jawapanBetul: 1, penjelasan: 'Ujian unit mengurangkan kos pembaikan pepijat dengan mengesahkan setiap modul berfungsi seperti dijangka.' },
      { soalan: 'Dalam penyelidikan makmal, apakah tindakan beretika jika data eksperimen bercanggah dengan hipotesis awal anda?', pilihan: ['Memadam rekod yang bercanggah supaya graf laporan akhir kelihatan lebih konsisten', 'Melaporkan data sebenar secara telus dan menganalisis punca perbezaan tersebut', 'Melaraskan angka pengukuran secara manual agar sepadan dengan jangkaan teori', 'Menyembunyikan butiran kaedah eksperimen daripada pengetahuan panel penilai jurnal'], jawapanBetul: 1, penjelasan: 'Integriti saintifik menuntut pelaporan jujur kerana hasil negatif tetap bernilai kepada ilmu.' }
    ],
    business: [
      { soalan: 'Apakah maksud prinsip kepelbagaian (diversification) dalam pengurusan portfolio pelaburan?', pilihan: ['Menumpukan seluruh modal syarikat kepada satu saham berisiko tinggi sahaja', 'Mengagihkan pelaburan merentas pelbagai aset bagi mengurangkan risiko keseluruhan', 'Menyimpan keseluruhan dana operasi dalam bentuk tunai tanpa sebarang pulangan', 'Meminjam modal maksimum daripada institusi kewangan bagi setiap transaksi pasaran'], jawapanBetul: 1, penjelasan: 'Kepelbagaian mengurangkan kesan kejatuhan satu aset terhadap keseluruhan portfolio.' },
      { soalan: 'Dalam perakaunan, apakah yang digambarkan oleh penyata aliran tunai (cash flow statement)?', pilihan: ['Anggaran nilai pasaran jenama syarikat berdasarkan tinjauan persepsi pengguna semasa', 'Pergerakan masuk dan keluar wang tunai organisasi dalam tempoh tertentu', 'Jumlah keseluruhan kakitangan tetap serta kadar pusing ganti tenaga kerja', 'Kadar cukai pendapatan peribadi yang perlu dibayar oleh lembaga pengarah'], jawapanBetul: 1, penjelasan: 'Penyata aliran tunai mengukur kecairan sebenar operasi, pelaburan, dan pembiayaan.' },
      { soalan: 'Apakah tujuan utama kontrak bertulis yang jelas dalam urus niaga komersial?', pilihan: ['Mengelakkan kewajipan pembayaran cukai jualan serta duti setem kepada kerajaan', 'Menetapkan hak, tanggungjawab, dan mekanisme penyelesaian pertikaian secara sah', 'Menghapuskan keperluan mengeluarkan invois rasmi bagi setiap pembayaran pelanggan', 'Memastikan harga bahan mentah kekal tidak berubah selama puluhan tahun'], jawapanBetul: 1, penjelasan: 'Kontrak bertulis melindungi kedua-dua pihak dengan terma yang boleh dikuatkuasakan.' },
      { soalan: 'Mengapakah analisis pulang modal (break-even analysis) kritikal sebelum melancarkan produk baharu?', pilihan: ['Untuk menentukan skema warna identiti korporat serta reka bentuk pembungkusan', 'Untuk mengenal pasti jumlah jualan minimum bagi menampung semua kos operasi', 'Untuk menghapuskan keseluruhan perbelanjaan pemasaran digital sepanjang tahun pertama', 'Untuk menjamin syarikat meraih keuntungan bersih serta-merta pada hari pelancaran'], jawapanBetul: 1, penjelasan: 'Titik pulang modal membantu pengurus menetapkan sasaran harga dan jualan yang realistik.' },
      { soalan: 'Apakah kesan jangka panjang jika sesebuah syarikat mengabaikan tadbir urus korporat yang telus?', pilihan: ['Keyakinan pelabur serta reputasi pasaran syarikat merosot secara ketara', 'Kos audit kewangan luaran dapat dikurangkan kepada sifar buat selama-lamanya', 'Permintaan pelanggan terhadap produk meningkat secara automatik tanpa kempen iklan', 'Pihak pengurusan tidak lagi terikat dengan sebarang kontrak pekerjaan rasmi'], jawapanBetul: 0, penjelasan: 'Tadbir urus yang lemah mendedahkan syarikat kepada skandal, denda, dan kehilangan kepercayaan pelabur.' },
      { soalan: 'Dalam strategi pemasaran moden, mengapakah segmentasi pelanggan penting?', pilihan: ['Untuk menyekat kumpulan pengguna tertentu daripada membeli produk di pasaran', 'Untuk menyesuaikan tawaran produk dan mesej mengikut keperluan kumpulan sasaran', 'Untuk meningkatkan perbelanjaan pengiklanan media massa tanpa menetapkan had bajet', 'Untuk mengelakkan pasukan jualan daripada menerima sebarang maklum balas pelanggan'], jawapanBetul: 1, penjelasan: 'Segmentasi memastikan sumber pemasaran tertumpu kepada kumpulan yang paling relevan.' }
    ],
    medical: [
      { soalan: 'Mengapakah rawatan antibiotik perlu dihabiskan mengikut tempoh preskripsi walaupun gejala sudah reda?', pilihan: ['Untuk menjimatkan kos pembelian ubat tambahan di farmasi pada masa hadapan', 'Untuk mencegah bakteria berbaki daripada membentuk kerintangan terhadap antibiotik', 'Untuk meningkatkan bacaan tekanan darah pesakit ke paras normal lebih cepat', 'Untuk menggantikan sepenuhnya keperluan pengambilan vaksin pencegahan berkala'], jawapanBetul: 1, penjelasan: 'Menghentikan antibiotik terlalu awal boleh meninggalkan bakteria tahan ubat yang lebih sukar dirawat.' },
      { soalan: 'Apakah peranan utama kajian klinikal rawak terkawal (RCT) dalam perubatan berasaskan bukti?', pilihan: ['Menilai keberkesanan dan keselamatan rawatan sambil meminimumkan risiko bias', 'Mempercepatkan kelulusan pemasaran ubat baharu tanpa melalui ujian keselamatan makmal', 'Menggantikan keperluan pemeriksaan fizikal secara bersemuka oleh doktor bertugas', 'Menghapuskan keperluan menyimpan rekod sejarah perubatan pesakit di hospital'], jawapanBetul: 0, penjelasan: 'RCT ialah piawaian emas bagi menilai keberkesanan intervensi perubatan secara objektif.' },
      { soalan: 'Apakah fungsi utama sistem imun adaptif dalam tubuh manusia?', pilihan: ['Mengawal kestabilan kadar pernafasan serta denyutan nadi ketika sedang tidur', 'Mengenali dan mengingati patogen spesifik untuk tindak balas lebih pantas', 'Menghasilkan sumber tenaga kimia secara langsung daripada pendedahan cahaya matahari', 'Menggantikan fungsi penapisan sisa toksik yang dijalankan oleh buah pinggang'], jawapanBetul: 1, penjelasan: 'Imuniti adaptif membina memori imunologi bagi melindungi tubuh daripada jangkitan berulang.' },
      { soalan: 'Mengapakah persetujuan termaklum (informed consent) wajib diperoleh sebelum prosedur perubatan bukan kecemasan?', pilihan: ['Untuk mempercepatkan proses pengeluaran bil rawatan serta tuntutan insurans hospital', 'Untuk menghormati autonomi pesakit agar memahami risiko dan manfaat rawatan', 'Untuk mengelakkan doktor daripada perlu menerangkan pilihan rawatan alternatif lain', 'Untuk menggantikan keperluan menjalankan ujian darah sebelum pembedahan dijalankan'], jawapanBetul: 1, penjelasan: 'Persetujuan termaklum memastikan pesakit membuat keputusan kesihatan secara sedar dan sukarela.' },
      { soalan: 'Apakah manfaat utama pencegahan primer seperti saringan awal dan gaya hidup sihat terhadap sistem kesihatan awam?', pilihan: ['Mengurangkan beban penyakit kronik serta kos rawatan jangka panjang negara', 'Menghapuskan keperluan membina hospital serta klinik kesihatan awam sepenuhnya', 'Meningkatkan kadar kemasukan pesakit ke wad kecemasan pada setiap bulan', 'Mengurangkan bilangan doktor pakar yang diperlukan dalam sistem kesihatan moden'], jawapanBetul: 0, penjelasan: 'Pencegahan awal mengesan risiko sebelum komplikasi serius berlaku dan menjimatkan sumber kesihatan.' },
      { soalan: 'Apakah tindakan paling wajar jika seorang pengamal perubatan mengesan kesilapan dos ubat sebelum diberikan kepada pesakit?', pilihan: ['Meneruskan pemberian dos tersebut supaya tidak menjejaskan reputasi rakan sekerja', 'Menghentikan pemberian segera, membetulkan dos, dan melapor mengikut protokol keselamatan', 'Mengabaikan catatan preskripsi asal tanpa memaklumkan kepada pegawai farmasi bertugas', 'Menyalahkan pesakit atas kekeliruan maklumat pada borang pendaftaran klinik'], jawapanBetul: 1, penjelasan: 'Keselamatan pesakit adalah keutamaan tertinggi dan pelaporan telus mencegah kesilapan berulang.' }
    ],
    general: [
      { soalan: 'Apakah ciri utama hujah akademik yang kukuh dalam penulisan ilmiah?', pilihan: ['Bergantung sepenuhnya pada pengalaman peribadi penulis tanpa menyertakan sebarang rujukan', 'Disokong bukti empirikal, logik konsisten, serta sumber akademik yang berwibawa', 'Menggunakan struktur ayat yang panjang lebar tanpa pembahagian perenggan jelas', 'Mengabaikan semua pandangan balas supaya kesimpulan awal kelihatan sentiasa benar'], jawapanBetul: 1, penjelasan: 'Penulisan ilmiah menuntut bukti sahih, penaakulan jelas, dan rujukan yang boleh disemak.' },
      { soalan: 'Dalam pengurusan projek, mengapakah penetapan garis masa dan pencapaian (milestones) amat penting?', pilihan: ['Untuk menambah dokumen pentadbiran yang perlu disemak oleh ketua jabatan', 'Untuk memantau kemajuan kerja dan mengesan risiko kelewatan lebih awal', 'Untuk mengurangkan kekerapan mesyuarat penyelarasan antara semua ahli pasukan', 'Untuk menghapuskan keperluan merancang bajet kewangan sepanjang pelaksanaan projek'], jawapanBetul: 1, penjelasan: 'Pencapaian berkala membantu pasukan mengenal pasti risiko kelewatan sebelum menjejaskan tarikh akhir.' },
      { soalan: 'Apakah langkah paling berkesan apabila berdepan maklumat bercanggah semasa menjalankan penyelidikan?', pilihan: ['Memilih maklumat pertama yang ditemui dalam enjin carian tanpa semakan lanjut', 'Menyemak silang sumber primer dan menilai metodologi bagi setiap kajian', 'Memadam semua data rujukan yang tidak menyokong jangkaan awal penyelidik', 'Membuat kesimpulan pantas berdasarkan andaian umum tanpa analisis statistik'], jawapanBetul: 1, penjelasan: 'Semakan silang sumber primer dan metodologi memastikan kesimpulan kajian kekal objektif.' },
      { soalan: 'Jika rakan sepasukan gagal menyiapkan tugasan penting menjelang tarikh akhir, apakah pendekatan kepimpinan terbaik?', pilihan: ['Membiarkan projek gagal begitu sahaja tanpa sebarang perbincangan dengan pasukan', 'Berbincang secara konstruktif, kenal pasti halangan, dan selaraskan semula keutamaan', 'Menegur kesalahan rakan tersebut secara terbuka di hadapan khalayak umum', 'Menarik diri daripada kumpulan projek serta-merta bagi menjaga rekod peribadi'], jawapanBetul: 1, penjelasan: 'Komunikasi terbuka dan penyelarasan semula membantu pasukan menyelesaikan masalah tanpa menjejaskan kualiti.' },
      { soalan: 'Mengapakah kemahiran pembelajaran sepanjang hayat penting bagi penerima biasiswa moden?', pilihan: ['Kerana teknologi dan keperluan industri global berubah dengan sangat pantas', 'Kerana sijil kelulusan akademik universiti hanya sah digunakan selama setahun', 'Untuk mengelakkan keperluan bekerjasama dengan profesional daripada generasi lebih muda', 'Supaya graduan tidak perlu mempraktikkan kemahiran asas di tempat kerja'], jawapanBetul: 0, penjelasan: 'Keupayaan menyesuaikan diri dengan ilmu baharu memastikan graduan kekal relevan dan berdaya saing.' },
      { soalan: 'Apakah prinsip utama apabila menguruskan dana biasiswa sepanjang tempoh pengajian?', pilihan: ['Membelanjakan keseluruhan elaun semester pada minggu pertama untuk barangan mewah', 'Menyusun bajet berkala bagi keperluan akademik, sara hidup, dan simpanan kecemasan', 'Mengabaikan rekod perbelanjaan bulanan selagi baki akaun bank masih positif', 'Menggunakan dana pengajian untuk pelaburan spekulatif yang berisiko tinggi'], jawapanBetul: 1, penjelasan: 'Disiplin kewangan memastikan fokus pengajian tidak terganggu oleh masalah tunai.' }
    ]
  },

  _pickFallbackScholarshipQuestions(course = '', avoidList = []) {
    const c = String(course || '').toLowerCase();
    let key = 'general';
    if (/(kejuruteraan|sains|komputer|it|teknologi|data|fizik|kimia|matematik)/.test(c)) key = 'stem';
    else if (/(perniagaan|kewangan|ekonomi|akaun|undang|pengurusan|pemasaran)/.test(c)) key = 'business';
    else if (/(perubatan|kesihatan|farmasi|kejururawatan|pergigian|biologi)/.test(c)) key = 'medical';

    const pool = this.SCHOLARSHIP_FALLBACK_BANK[key] || this.SCHOLARSHIP_FALLBACK_BANK.general;
    const avoidSet = new Set((avoidList || []).map(x => String(x || '').trim()));
    const shuffleArr = (arr) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    const fresh = shuffleArr(pool.filter(q => !avoidSet.has(q.soalan)));
    const used = shuffleArr(pool.filter(q => avoidSet.has(q.soalan)));
    const picked = [...fresh, ...used].slice(0, 3);
    return picked.map(q => {
      const indexed = q.pilihan.map((text, idx) => ({ text, isCorrect: idx === q.jawapanBetul }));
      const shuffledOpts = shuffleArr(indexed);
      const newAnsIdx = shuffledOpts.findIndex(o => o.isCorrect);
      return {
        ...q,
        pilihan: shuffledOpts.map(o => o.text),
        jawapanBetul: newAnsIdx >= 0 ? newAnsIdx : 0
      };
    });
  },

  async fetchScholarshipIvQuestions({ course, level, country, age, smarts, achievements, avoidQuestions }) {
    const combinedAvoid = [
      ...(Array.isArray(avoidQuestions) ? avoidQuestions : []),
      ...this._getRecentIvQuestions()
    ];
    const recentAvoid = [...new Set(combinedAvoid.map(q => String(q || '').trim()).filter(Boolean))].slice(0, 25);
    const fallback = this._pickFallbackScholarshipQuestions(course, recentAvoid);
    const angle = this.SCHOLARSHIP_IV_ANGLES[Math.floor(Math.random() * this.SCHOLARSHIP_IV_ANGLES.length)];
    const nonce = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
      try {
        const resp = await fetch(this.ENDPOINT, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'scholarship_iv',
            course: String(course || 'Pengajian Am').slice(0, 80),
            level: String(level || 'Ijazah').slice(0, 60),
            country: String(country || 'Malaysia').slice(0, 50),
            age: Number(age) || 18,
            smarts: Number(smarts) || 70,
            achievements: String(achievements || '').slice(0, 140),
            angle,
            nonce,
            avoidQuestions: recentAvoid.map(q => String(q).slice(0, 120))
          }),
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!resp || !resp.ok) {
          console.warn('[AINarrator][scholarship_iv] Worker HTTP error, fallback digunakan:', resp ? resp.status : 'no-response');
          this._recordRecentIvQuestions(fallback);
          return { questions: fallback, source: 'fallback' };
        }
        const rawText = await resp.text();
        const data = this._parseWorkerJson(rawText);
        const list = Array.isArray(data)
          ? data
          : (Array.isArray(data && data.questions) ? data.questions : (Array.isArray(data && data.soalan) ? data.soalan : null));
        if (!list || list.length < 3) {
          console.warn('[AINarrator][scholarship_iv] Format JSON Worker tidak lengkap, fallback digunakan.', rawText.slice(0, 180));
          this._recordRecentIvQuestions(fallback);
          return { questions: fallback, source: 'fallback' };
        }
        const valid = list.slice(0, 3).map(q => {
          const text = this._stripHtml(q.soalan || q.question || '');
          const opts = Array.isArray(q.pilihan || q.options) ? (q.pilihan || q.options).map(o => this._stripHtml(o)) : [];
          const ans = Number(q.jawapanBetul ?? q.correctIndex ?? q.answer);
          const exp = this._stripHtml(q.penjelasan || q.explanation || 'Jawapan berdasarkan prinsip teras bidang ini.');
          if (!text || opts.length !== 4 || Number.isNaN(ans) || ans < 0 || ans > 3) return null;
          return { soalan: text, pilihan: opts, jawapanBetul: ans, penjelasan: exp };
        }).filter(Boolean);
        if (valid.length === 3) {
          this._recordRecentIvQuestions(valid);
          return { questions: valid, source: 'ai' };
        }
        console.warn('[AINarrator][scholarship_iv] Soalan Worker gagal pengesahan struktur (valid=' + valid.length + '), fallback digunakan.');
        this._recordRecentIvQuestions(fallback);
        return { questions: fallback, source: 'fallback' };
      } catch (e) {
        if (timer) clearTimeout(timer);
        console.warn('[AINarrator][scholarship_iv] Panggilan Worker gagal/timeout, fallback digunakan:', e && e.message ? e.message : e);
        this._recordRecentIvQuestions(fallback);
        return { questions: fallback, source: 'fallback' };
      }
    } catch (e) {
      console.warn('[AINarrator][scholarship_iv] Ralat luar jangka, fallback digunakan:', e && e.message ? e.message : e);
      this._recordRecentIvQuestions(fallback);
      return { questions: fallback, source: 'fallback' };
    }
  }
};
