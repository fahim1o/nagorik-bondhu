/* =========================================================
   CITIZEN DOMAIN SERVICES (NagorikBondhu v5.0)
   Preserves 100% of original features with XSS escaping
   and role-aware persistence.
   ========================================================= */
const Services = {
  mapInstance: null,
  mapMarkers: [],
  pendingComplaintPhoto: null,
  pendingEmergency: null,

  // --- COMPLAINT PHOTO UPLOAD (Auto-compressed Base64) ---
  handleComplaintPhoto(event) {
    const file = event.target?.files?.[0];
    const isBn = Store.state.lang === 'bn';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return App.toast(isBn ? 'অনুগ্রহ করে একটি বৈধ ছবি (JPG/PNG) নির্বাচন করুন।' : 'Please select a valid image file.', 'warn');
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 640;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.pendingComplaintPhoto = canvas.toDataURL('image/jpeg', 0.72);
        Validator.clear(['errCompPhoto']);
        const prevImg = document.getElementById('compPhotoPreviewImg');
        const prevWrap = document.getElementById('compPhotoPreviewWrap');
        if (prevImg) prevImg.src = this.pendingComplaintPhoto;
        if (prevWrap) prevWrap.classList.remove('hidden');
        this.analyzeComplaintEmergency();
        App.toast(isBn ? 'ছবি সংযুক্ত হয়েছে! AI বিশ্লেষণ চলছে...' : 'Photo attached! Running AI analysis...');
        this.runGeminiAnalysis(true);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  clearComplaintPhoto() {
    this.pendingComplaintPhoto = null;
    const inp = document.getElementById('compPhotoInput');
    const prevWrap = document.getElementById('compPhotoPreviewWrap');
    if (inp) inp.value = '';
    if (prevWrap) prevWrap.classList.add('hidden');
    this.analyzeComplaintEmergency();
  },

  // --- AUTO AI EMERGENCY SEVERITY DETECTOR ---
  analyzeComplaintEmergency() {
    const desc = (document.getElementById('compDesc')?.value || '').normalize('NFC').toLowerCase();
    const cat = document.getElementById('compCategory')?.value || 'road';
    const isBn = Store.state.lang === 'bn';
    const banner = document.getElementById('aiEmergencyBanner');

    if (!desc.trim() && !this.pendingComplaintPhoto) {
      this.pendingEmergency = null;
      if (banner) banner.classList.add('hidden');
      return null;
    }

    let score = 18;
    const reasonsBn = [];
    const reasonsEn = [];

    const criticalWords = [
      'আগুন', 'fire', 'বিস্ফোরণ', 'blast', 'গ্যাস', 'gas leak', 'বিদ্যুতের তার', 'live wire', 'শক', 'electric',
      'ধসে', 'collapse', 'ম্যানহোল', 'open manhole', 'ঢাকনা', 'ডাক না', 'খোলা ম্যানহোল', 'দুর্ঘটনা', 'accident', 'মৃত্যু', 'death', 'আহত', 'injured',
      'জরুরি', 'emergency', 'urgent', 'প্রাণহানি', 'হুমকি', 'threat', 'আক্রমণ', 'attack', 'বন্যা', 'flood'
    ];
    const highWords = [
      'জলাবদ্ধতা', 'waterlogging', 'ঘুষ', 'bribe', 'দুর্নীতি', 'corruption', 'ভাঙা', 'broken', 'বড় গর্ত', 'pothole',
      'ডেঙ্গু', 'dengue', 'হাসপাতাল', 'hospital', 'অন্ধকার', 'dark', 'বিপজ্জনক', 'dangerous', 'বন্ধ', 'blocked',
      'পানি নেই', 'no water', 'ড্রেন', 'drain', 'ড্রেন উপচে', 'overflow', 'পানি জমে', 'ভাঙ্গা', 'গর্ত', 'অবৈধ', 'illegal'
    ];
    const mediumWords = [
      'ময়লা', 'বর্জ্য', 'garbage', 'waste', 'সড়কবাতি', 'streetlight', 'মশা', 'mosha', 'mosquito', 'ফগিং', 'fogging', 'অতিরিক্ত দাম', 'overcharge',
      'ভেজাল', 'adulterated', 'দুর্গন্ধ', 'smell', 'ফুটপাত', 'footpath'
    ];

    let critHit = criticalWords.filter(w => desc.includes(w));
    let highHit = highWords.filter(w => desc.includes(w));
    let medHit = mediumWords.filter(w => desc.includes(w));

    if (critHit.length) {
      score += 55 + Math.min(20, (critHit.length - 1) * 10);
      reasonsBn.push('জীবনহানি বা তাৎক্ষণিক ঝুঁকির শব্দ শনাক্ত হয়েছে');
      reasonsEn.push('Life-safety / immediate hazard keywords detected');
    }
    if (highHit.length) {
      score += 28 + Math.min(15, (highHit.length - 1) * 7);
      reasonsBn.push('উচ্চ জনদুর্ভোগের লক্ষণ পাওয়া গেছে');
      reasonsEn.push('High public impact indicators found');
    }
    if (medHit.length) {
      score += 14;
      reasonsBn.push('নিয়মিত নাগরিক সেবার ব্যাঘাত শনাক্ত হয়েছে');
      reasonsEn.push('Civic service disruption detected');
    }

    if (cat === 'corruption') {
      score += 22;
      reasonsBn.push('দুর্নীতি/ঘুষ ক্যাটাগরি (অগ্রাধিকার)');
      reasonsEn.push('Anti-corruption priority category');
    } else if (cat === 'water' || cat === 'road') {
      score += 10;
    }

    if (this.pendingComplaintPhoto) {
      score += 10;
      reasonsBn.push('প্রমাণ হিসেবে ছবি সংযুক্ত');
      reasonsEn.push('Visual photo evidence attached');
    }

    score = Math.min(99, score);

    let level = 'Low', labelBn = 'সাধারণ (Low)', labelEn = 'Low Priority', cls = 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300', icon = '🟢';
    if (score >= 75) {
      level = 'Critical'; labelBn = 'অতি জরুরি (Critical)'; labelEn = 'Critical Emergency';
      cls = 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'; icon = '🚨';
    } else if (score >= 50) {
      level = 'High'; labelBn = 'উচ্চ জরুরি (High)'; labelEn = 'High Urgency';
      cls = 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-orange-800 dark:text-orange-300'; icon = '⚠️';
    } else if (score >= 30) {
      level = 'Medium'; labelBn = 'মাঝারি (Medium)'; labelEn = 'Medium Priority';
      cls = 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'; icon = '🟡';
    }

    const result = {
      level,
      score,
      labelBn,
      labelEn,
      reasonBn: reasonsBn.join(' · ') || 'সাধারণ নাগরিক অভিযোগ হিসেবে শ্রেণীবদ্ধ',
      reasonEn: reasonsEn.join(' · ') || 'Classified as standard civic grievance'
    };
    this.pendingEmergency = result;

    result.source = 'Instant AI';
    const selDist = document.getElementById('compDistrict')?.value || 'বাংলাদেশ';
    result.recommendedDept = cat === 'corruption'
      ? 'ACC / দুদক (106)'
      : cat === 'consumer'
        ? 'DNCRP / ভোক্তা অধিকার (16121)'
        : cat === 'water'
          ? `${selDist} — WASA / DPHE / Pourashava`
          : `${selDist} — City Corporation / Pourashava / LGED`;
    result.immediateActionBn = score >= 75 ? 'অবিলম্বে নিরাপদ দূরত্ব বজায় রাখুন এবং প্রয়োজনে ৯৯৯-এ কল করুন।' : '';
    result.immediateActionEn = score >= 75 ? 'Stay at a safe distance and call 999 if immediate danger persists.' : '';
    this.pendingEmergency = result;
    this.renderEmergencyBanner(result);
    return result;
  },

  renderEmergencyBanner(info) {
    const banner = document.getElementById('aiEmergencyBanner');
    if (!banner || !info) return;
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const score = Number(info.score || 20);
    const level = info.level || 'Low';

    let labelBn = 'সাধারণ (Low)', labelEn = 'Low Priority', cls = 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300', barCls = 'bg-slate-400', icon = '🟢';
    if (level === 'Critical') {
      labelBn = 'অতি জরুরি (Critical)'; labelEn = 'Critical Emergency';
      cls = 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300';
      barCls = 'bg-red-600'; icon = '🚨';
    } else if (level === 'High') {
      labelBn = 'উচ্চ জরুরি (High)'; labelEn = 'High Urgency';
      cls = 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-orange-800 dark:text-orange-300';
      barCls = 'bg-orange-500'; icon = '⚠️';
    } else if (level === 'Medium') {
      labelBn = 'মাঝারি (Medium)'; labelEn = 'Medium Priority';
      cls = 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300';
      barCls = 'bg-amber-500'; icon = '🟡';
    }

    const sourceTag = info.source === 'Gemini AI'
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">✨ Gemini AI</span>'
      : '<span class="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">⚡ Auto AI</span>';

    const actionTip = isBn ? info.immediateActionBn : info.immediateActionEn;
    const tags = isBn ? (info.tagsBn || []) : (info.tagsEn || []);
    const tagsHtml = tags.length
      ? `<div class="flex flex-wrap gap-1.5 pt-0.5">${tags.map(t => `<span class="px-2 py-0.5 rounded-md bg-white/75 dark:bg-slate-900/70 border border-current/15 text-[10.5px] font-bold"># ${esc(t)}</span>`).join('')}</div>`
      : '';

    let matchHtml = '';
    if (info.photoMatch === 'match') {
      matchHtml = `<span class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">✅ ${isBn ? 'ছবি ও বিবরণ মিলেছে' : 'Photo Verified'}</span>`;
    } else if (info.photoMatch === 'mismatch') {
      matchHtml = `<span class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-bold">⚠️ ${isBn ? 'ছবি ও বিবরণে ভিন্নতা' : 'Photo-Text Mismatch'}</span>`;
    }

    const slaHtml = info.sla ? `<span class="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-[10px] font-mono font-bold">⏱️ SLA: ${esc(info.sla)}</span>` : '';
    const suggestedDesc = isBn ? (info.suggestedDescBn || '') : (info.suggestedDescEn || '');
    const applyDescBtn = suggestedDesc
      ? `<button type="button" onclick="Services.applyAiDescription()" class="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 hover:bg-white border border-current/20 text-[11px] font-bold shadow-xs transition">✨ ${isBn ? 'ছবি অনুযায়ী বিবরণ অটো-বসান' : 'Auto-fill Description from Photo'}</button>`
      : '';

    banner.className = `p-3.5 rounded-xl border text-xs sm:text-sm space-y-2 transition ${cls}`;
    banner.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 font-bold">
        <span class="flex flex-wrap items-center gap-1.5">${icon} ${isBn ? labelBn : labelEn} ${sourceTag} ${matchHtml} ${slaHtml}</span>
        <span class="font-mono px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-xs">${score}%</span>
      </div>
      <div class="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div class="h-full ${barCls} transition-all duration-500" style="width:${score}%"></div>
      </div>
      ${tagsHtml}
      <p class="text-xs opacity-95">${esc(isBn ? (info.reasonBn || info.reasonEn) : (info.reasonEn || info.reasonBn))}</p>
      ${info.recommendedDept ? `<p class="text-[11px] font-semibold">🏛️ ${isBn ? 'প্রস্তাবিত দপ্তর:' : 'Recommended Authority:'} ${esc(info.recommendedDept)}</p>` : ''}
      ${actionTip ? `<p class="text-[11px] font-semibold">🛡️ ${esc(actionTip)}</p>` : ''}
      ${applyDescBtn}
    `;
    banner.classList.remove('hidden');
  },

  applyAiDescription() {
    const info = this.pendingEmergency;
    if (!info) return;
    const isBn = Store.state.lang === 'bn';
    const desc = isBn ? (info.suggestedDescBn || info.reasonBn) : (info.suggestedDescEn || info.reasonEn);
    const el = document.getElementById('compDesc');
    if (el && desc) {
      el.value = desc;
      App.toast(isBn ? '✨ ছবির বিবরণ অটো-বসানো হয়েছে!' : '✨ Photo description applied!');
    }
  },

  async runGeminiAnalysis(silent = false) {
    const desc = (document.getElementById('compDesc')?.value || '').trim();
    const cat = document.getElementById('compCategory')?.value || 'road';
    const district = document.getElementById('compDistrict')?.value || '';
    const area = (document.getElementById('compArea')?.value || '').trim();
    const isBn = Store.state.lang === 'bn';

    if (!desc && !this.pendingComplaintPhoto) {
      if (!silent) App.toast(isBn ? 'বিশ্লেষণের জন্য সমস্যার বিবরণ লিখুন বা ছবি আপলোড করুন।' : 'Write a description or attach a photo first.', 'warn');
      return this.pendingEmergency;
    }

    const btn = document.getElementById('btnRunGeminiAI');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>⏳</span><span>${isBn ? 'AI বিশ্লেষণ চলছে...' : 'Analyzing...'}</span>`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: desc,
          category: cat,
          district,
          area,
          imageBase64: this.pendingComplaintPhoto || ''
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      let fallbackReason = '';
      if (resp.ok) {
        const data = await resp.json();
        if (data && !data.fallback && data.level) {
          if (data.detectedCategory) {
            const catEl = document.getElementById('compCategory');
            if (catEl && Array.from(catEl.options).some(o => o.value === data.detectedCategory)) {
              catEl.value = data.detectedCategory;
            }
          }
          this.pendingEmergency = data;
          this.renderEmergencyBanner(data);
          if (!silent) App.toast(isBn ? `✨ Gemini AI বিশ্লেষণ সম্পন্ন: ${data.level} (${data.score}%)` : `✨ Gemini AI: ${data.level} (${data.score}%)`);
          return data;
        }
        fallbackReason = data?.reason || '';
      } else {
        fallbackReason = `API HTTP ${resp.status}`;
      }
      if (fallbackReason) console.warn('Gemini AI fallback:', fallbackReason);
      // Graceful fallback to instant local AI
      const localRes = this.analyzeComplaintEmergency();
      if (!silent) {
        const msg = isBn
          ? `⚡ Auto AI: ${localRes?.level || 'Low'} (${localRes?.score || 20}%)${fallbackReason ? ' · ' + fallbackReason : ''}`
          : `Auto AI: ${localRes?.level || 'Low'}${fallbackReason ? ' · ' + fallbackReason : ''}`;
        App.toast(msg, fallbackReason ? 'warn' : 'ok');
      }
      return localRes;
    } catch (_) {
      clearTimeout(timer);
      return this.analyzeComplaintEmergency();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  },

  // --- CIVIC TIER & LEADERBOARD ---
  getTierInfo(pts) {
    const isBn = Store.state.lang === 'bn';
    if (pts >= 400) return { name: isBn ? 'নগর নায়ক' : 'Civic Hero', next: null, nextPts: 500, pct: 100 };
    if (pts >= 300) return { name: isBn ? 'জনদরদী' : 'Community Champion', next: isBn ? 'নগর নায়ক' : 'Civic Hero', nextPts: 400, pct: Math.round(((pts - 300) / 100) * 100) };
    if (pts >= 150) return { name: isBn ? 'সমাজসেবক' : 'Active Contributor', next: isBn ? 'জনদরদী' : 'Community Champion', nextPts: 300, pct: Math.round(((pts - 150) / 150) * 100) };
    return { name: isBn ? 'সচেতন নাগরিক' : 'Aware Citizen', next: isBn ? 'সমাজসেবক' : 'Active Contributor', nextPts: 150, pct: Math.round((pts / 150) * 100) };
  },

  renderLeaderboard() {
    const isBn = Store.state.lang === 'bn';
    const period = document.getElementById('lbPeriodFilter')?.value || 'monthly';
    const distFilter = document.getElementById('lbDistrictFilter')?.value || 'ALL';
    const scoreKey = period === 'monthly' ? 'monthlyPoints' : 'points';
    const esc = Validator.escapeHtml;

    const allSorted = [...Store.state.users].sort((a, b) => (b[scoreKey] || 0) - (a[scoreKey] || 0));
    const me = Store.getCurrentUser();
    const myBox = document.getElementById('lbMyRankBanner');
    if (myBox) {
      if (me) {
        const myRank = allSorted.findIndex(u => u.id === me.id) + 1;
        const tier = this.getTierInfo(me.points || 0);
        myBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 text-xs font-bold">#${myRank} · ${esc(tier.name)}</span>
                <span class="text-xs text-slate-500 font-semibold">${esc(me.district || 'ঢাকা')}</span>
              </div>
              <h3 class="text-lg font-bold">${esc(me.name)}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                ${isBn ? `মোট পয়েন্ট: <strong>${me.points || 0}</strong> · স্ট্রিক: 🔥 ${me.streak || 1} দিন` : `Total Points: <strong>${me.points || 0}</strong> · Streak: 🔥 ${me.streak || 1}d`}
              </p>
            </div>
            <div class="w-full sm:w-56 space-y-1.5">
              <div class="flex justify-between text-xs font-semibold">
                <span>${tier.next ? (isBn ? `পরবর্তী ধাপ: ${esc(tier.next)}` : `Next: ${esc(tier.next)}`) : (isBn ? 'সর্বোচ্চ পর্যায়!' : 'Max Tier!')}</span>
                <span class="font-mono">${tier.pct}%</span>
              </div>
              <div class="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-civic-primary progress-bar-fill" style="width:${tier.pct}%"></div>
              </div>
            </div>
          </div>`;
      } else {
        myBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-bold text-slate-800 dark:text-slate-100">${isBn ? 'নিজের র‍্যাংক ও পয়েন্ট দেখুন' : 'Track Your Civic Rank & Points'}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">${isBn ? 'অভিযোগ দাখিল, ম্যাপ পিন, রক্তদান ও কুইজে পয়েন্ট অর্জন করুন।' : 'Earn points by filing complaints, pinning hazards, donating blood, and quizzes.'}</p>
            </div>
            <button onclick="App.openAuthModal('login')" class="px-4 py-2 rounded-xl bg-civic-primary text-white text-sm font-bold hover:bg-civic-dark transition">${isBn ? 'লগইন করুন' : 'Sign In'}</button>
          </div>`;
      }
    }

    // Weekly Missions
    const mBox = document.getElementById('weeklyMissionsBox');
    if (mBox) {
      mBox.innerHTML = Store.state.missions.map(m => {
        const done = m.progress >= m.target;
        const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
        return `
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm font-semibold">${esc(isBn ? m.titleBn : m.titleEn)}</p>
              <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 shrink-0">+${m.reward}</span>
            </div>
            <div class="flex items-center gap-3">
              <div class="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div class="h-full bg-civic-primary progress-bar-fill" style="width:${pct}%"></div>
              </div>
              ${m.claimed
                ? `<span class="text-xs font-bold text-civic-primary dark:text-emerald-400">✓ ${isBn ? 'সংগৃহীত' : 'Claimed'}</span>`
                : done
                  ? `<button onclick="Services.claimMission('${esc(m.id)}')" class="px-3 py-1 rounded-lg bg-civic-primary text-white text-xs font-bold hover:bg-civic-dark">${isBn ? 'সংগ্রহ' : 'Claim'}</button>`
                  : `<span class="text-xs font-mono text-slate-500">${m.progress}/${m.target}</span>`}
            </div>
          </div>`;
      }).join('');
    }

    // Daily Quiz
    this.renderDailyQuiz();

    // District Battle
    const distTotals = {};
    Store.state.users.forEach(u => {
      const d = u.district || 'ঢাকা';
      distTotals[d] = (distTotals[d] || 0) + (u[scoreKey] || 0);
    });
    const distSorted = Object.entries(distTotals).sort((a, b) => b[1] - a[1]);
    const maxDist = distSorted[0]?.[1] || 1;
    const topBadge = document.getElementById('topDistrictBadge');
    if (topBadge) topBadge.textContent = `#1 ${distSorted[0]?.[0] || 'ঢাকা'}`;

    const dBox = document.getElementById('districtBattleList');
    if (dBox) {
      dBox.innerHTML = distSorted.slice(0, 6).map(([d, pts], idx) => {
        const pct = Math.round((pts / maxDist) * 100);
        return `
          <div class="space-y-1 text-sm">
            <div class="flex justify-between font-semibold">
              <span>#${idx + 1} ${esc(window.tDyn ? tDyn(d) : d)}</span>
              <span class="font-mono text-civic-primary dark:text-emerald-400">${pts} pts</span>
            </div>
            <div class="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div class="h-full bg-civic-primary progress-bar-fill" style="width:${pct}%"></div>
            </div>
          </div>`;
      }).join('');
    }

    // Live Feed
    const feedBox = document.getElementById('liveActivityFeed');
    if (feedBox) {
      feedBox.innerHTML = Store.state.activities.slice(0, 6).map(a => `
        <div class="flex items-start justify-between gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 text-sm">
          <p class="text-slate-700 dark:text-slate-300">${esc(isBn ? a.bn : a.en)}</p>
          <span class="text-xs text-slate-400 shrink-0">${esc(window.tDyn ? tDyn(a.time || '') : (a.time || ''))}</span>
        </div>`).join('');
    }

    // Filtered Citizens Ranking Table
    const filtered = allSorted.filter(u => distFilter === 'ALL' || u.district === distFilter);
    const listBox = document.getElementById('leaderboardList');
    if (listBox) {
      listBox.innerHTML = filtered.length ? filtered.map((u, idx) => {
        const tier = this.getTierInfo(u.points || 0);
        const given = Store.state.kudosGivenIds.includes(u.id) || u.id === Store.state.currentUserId;
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
        return `
          <div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 flex items-center justify-center font-bold text-sm shrink-0">${medal}</div>
              <div class="min-w-0">
                <p class="font-bold text-sm truncate">${esc(window.tDyn ? tDyn(u.name) : u.name)}</p>
                <p class="text-xs text-slate-500">${esc(window.tDyn ? tDyn(u.district || 'ঢাকা') : (u.district || 'ঢাকা'))} · ${esc(tier.name)} · 👏 ${u.kudos || 0}</p>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <span class="font-mono font-bold text-civic-primary dark:text-emerald-400">${u[scoreKey] || 0} pts</span>
              <button ${given ? 'disabled' : ''} onclick="Services.sendKudos('${esc(u.id)}')" class="px-3 py-1.5 rounded-lg text-xs font-bold border transition ${given ? 'border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed' : 'border-civic-primary/40 text-civic-primary hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}">
                👏 ${isBn ? 'ধন্যবাদ' : 'Kudos'}
              </button>
            </div>
          </div>`;
      }).join('') : `<p class="text-sm text-slate-500 py-4 text-center">${isBn ? 'এই জেলায় কোনো তথ্য পাওয়া যায়নি।' : 'No citizens found in this district.'}</p>`;
    }
  },

  claimMission(missionId) {
    const m = Store.state.missions.find(x => x.id === missionId);
    if (!m || m.claimed || m.progress < m.target) return;
    if (!Store.getCurrentUser()) {
      App.toast(Store.state.lang === 'bn' ? 'পুরস্কার নিতে আগে লগইন করুন।' : 'Sign in to claim rewards.', 'warn');
      return App.openAuthModal('login');
    }
    m.claimed = true;
    Store.awardPoints(m.reward);
    App.toast(Store.state.lang === 'bn' ? `মিশন সম্পন্ন! +${m.reward} পয়েন্ট যুক্ত হয়েছে।` : `Mission claimed! +${m.reward} points.`);
  },

  renderDailyQuiz() {
    const isBn = Store.state.lang === 'bn';
    const qEl = document.getElementById('quizQuestionText');
    const optEl = document.getElementById('quizOptionsBox');
    const fb = document.getElementById('quizFeedbackBox');
    if (!qEl || !optEl || !fb) return;

    qEl.textContent = isBn
      ? 'ভোক্তা অধিকার লঙ্ঘনের (অতিরিক্ত দাম) অভিযোগ প্রমাণিত হলে জরিমানার কত শতাংশ অভিযোগকারী পুরস্কার হিসেবে পান?'
      : 'When a consumer rights complaint (overcharging) is proven with DNCRP (16121), what percentage of the fine is awarded to the complainant?';

    const options = isBn
      ? [{ k: 'a', t: '১০ শতাংশ' }, { k: 'b', t: '২৫ শতাংশ' }, { k: 'c', t: '৫০ শতাংশ' }]
      : [{ k: 'a', t: '10 Percent' }, { k: 'b', t: '25 Percent' }, { k: 'c', t: '50 Percent' }];

    optEl.innerHTML = options.map(o => `
      <button ${Store.state.quizDone ? 'disabled' : ''} onclick="Services.answerQuiz('${o.k}')" class="w-full text-left px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-civic-primary text-sm font-semibold transition ${Store.state.quizDone ? 'opacity-60 cursor-not-allowed' : ''}">
        ${o.t}
      </button>`).join('');

    if (Store.state.quizDone) {
      fb.className = 'p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-civic-primary dark:text-emerald-400 text-xs font-bold';
      fb.textContent = isBn ? 'আজকের কুইজ সম্পন্ন হয়েছে (+১৫ পয়েন্ট অর্জিত)!' : 'Daily quiz completed (+15 pts earned)!';
      fb.classList.remove('hidden');
    } else {
      fb.classList.add('hidden');
    }
  },

  answerQuiz(choice) {
    if (Store.state.quizDone) return;
    const isBn = Store.state.lang === 'bn';
    const fb = document.getElementById('quizFeedbackBox');
    if (choice === 'b') {
      Store.state.quizDone = true;
      Store.addActivity('দৈনিক নাগরিক কুইজে সঠিক উত্তর দিয়ে +১৫ পয়েন্ট অর্জন করেছেন।', 'Answered the Daily Civic Quiz correctly (+15 pts).');
      Store.awardPoints(15);
      App.toast(isBn ? 'সঠিক উত্তর! +১৫ পয়েন্ট যুক্ত হয়েছে।' : 'Correct! +15 points awarded.');
    } else if (fb) {
      fb.className = 'p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-civic-crimson dark:text-red-400 text-xs font-bold';
      fb.textContent = isBn ? 'ভুল উত্তর! আবার চেষ্টা করুন (ইঙ্গিত: ভোক্তা অধিকার আইন, ২০০৯)।' : 'Incorrect! Try again (Hint: Consumers Right Protection Act, 2009).';
      fb.classList.remove('hidden');
    }
  },

  sendKudos(targetUserId) {
    const me = Store.getCurrentUser();
    if (!me) {
      App.toast(Store.state.lang === 'bn' ? 'ধন্যবাদ জানাতে আগে লগইন করুন।' : 'Please sign in to send Kudos.', 'warn');
      return App.openAuthModal('login');
    }
    if (Store.state.kudosGivenIds.includes(targetUserId) || targetUserId === me.id) return;
    const target = Store.state.users.find(u => u.id === targetUserId);
    if (!target) return;
    target.kudos = (target.kudos || 0) + 1;
    target.points = (target.points || 0) + 5;
    target.monthlyPoints = (target.monthlyPoints || 0) + 5;
    Store.state.kudosGivenIds.push(targetUserId);
    Store.sendKudosRemote(target);
    Store.awardPoints(2, null, 'm_kudos');
    App.toast(Store.state.lang === 'bn' ? `${target.name}-কে ধন্যবাদ জানানো হয়েছে (+২ পয়েন্ট)!` : `Sent Kudos to ${target.name} (+2 pts)!`);
  },

  // --- 12 CITY CORPS & 64 DISTRICTS HUB ---
  setHubMode(mode) {
    Store.state.hubMode = mode;
    Store.save();
    this.renderCityHub();
  },

  selectCityCorp(code) {
    Store.state.selectedCityCode = code;
    Store.save();
    this.renderCityHub();
  },

  onDivisionChange() {
    const div = document.getElementById('hubDivisionSelect')?.value;
    if (!div || !NBData.DIVISIONS_DISTRICTS[div]) return;
    Store.state.selectedDivision = div;
    Store.state.selectedDistrict = NBData.DIVISIONS_DISTRICTS[div][0];
    Store.save();
    this.renderCityHub();
  },

  onDistrictChange() {
    const dist = document.getElementById('hubDistrictSelect')?.value;
    if (!dist) return;
    Store.state.selectedDistrict = dist;
    Store.save();
    this.renderCityHub();
  },

  draftComplaintToSelectedAuthority() {
    const isCity = Store.state.hubMode === 'city';
    const areaName = isCity
      ? (NBData.CITY_CORPS.find(c => c.code === Store.state.selectedCityCode)?.nameBn || Store.state.selectedCityCode)
      : Store.state.selectedDistrict;
    App.switchTab('complaints');
    const areaEl = document.getElementById('compArea');
    if (areaEl) areaEl.value = areaName;
    App.toast(Store.state.lang === 'bn' ? `${areaName} বরাবর অভিযোগ ফর্ম প্রস্তুত হয়েছে।` : `Complaint form pre-filled for ${areaName}.`);
  },

  renderCityHub() {
    const isBn = Store.state.lang === 'bn';
    const isCity = Store.state.hubMode === 'city';
    const esc = Validator.escapeHtml;

    const btnCity = document.getElementById('hubModeCityBtn');
    const btnDist = document.getElementById('hubModeDistrictBtn');
    if (btnCity && btnDist) {
      btnCity.className = isCity
        ? 'px-4 py-2 rounded-xl bg-civic-primary text-white text-sm font-bold shadow-sm transition'
        : 'px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold transition';
      btnDist.className = !isCity
        ? 'px-4 py-2 rounded-xl bg-civic-primary text-white text-sm font-bold shadow-sm transition'
        : 'px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold transition';
    }

    document.getElementById('hubCitySelectorWrap')?.classList.toggle('hidden', !isCity);
    document.getElementById('hubDistrictSelectorWrap')?.classList.toggle('hidden', isCity);

    const cityBox = document.getElementById('hubCitySelectorBox');
    if (cityBox) {
      cityBox.innerHTML = NBData.CITY_CORPS.map(c => {
        const sel = c.code === Store.state.selectedCityCode;
        return `<button onclick="Services.selectCityCorp('${c.code}')" class="px-3 py-1.5 rounded-lg text-xs font-bold border transition ${sel ? 'bg-civic-primary text-white border-civic-primary' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-civic-primary'}">${esc(isBn ? c.nameBn : c.nameEn)}</button>`;
      }).join('');
    }

    const divSel = document.getElementById('hubDivisionSelect');
    const distSel = document.getElementById('hubDistrictSelect');
    if (divSel && distSel) {
      const divs = Object.keys(NBData.DIVISIONS_DISTRICTS);
      divSel.innerHTML = divs.map(d => `<option value="${esc(d)}" ${d === Store.state.selectedDivision ? 'selected' : ''}>${esc(d)}</option>`).join('');
      const dists = NBData.DIVISIONS_DISTRICTS[Store.state.selectedDivision] || NBData.DIVISIONS_DISTRICTS[divs[0]];
      distSel.innerHTML = dists.map(d => `<option value="${esc(d)}" ${d === Store.state.selectedDistrict ? 'selected' : ''}>${esc(d)}</option>`).join('');
    }

    const banner = document.getElementById('hubAuthorityCard');
    if (banner) {
      if (isCity) {
        const c = NBData.CITY_CORPS.find(x => x.code === Store.state.selectedCityCode) || NBData.CITY_CORPS[0];
        banner.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="space-y-1">
              <span class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 text-xs font-mono font-bold">${esc(c.code)} · ${esc(c.wards)}</span>
              <h3 class="text-lg font-bold">${esc(isBn ? c.nameBn : c.nameEn)}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">${esc(isBn ? c.officeBn : c.officeEn)}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <a href="${Validator.safeUrl('tel:' + c.helpline)}" class="px-3.5 py-2 rounded-xl bg-civic-primary text-white text-xs font-bold hover:bg-civic-dark">📞 ${esc(c.helpline)}</a>
              <a href="${Validator.safeUrl(c.portal)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-civic-primary">${isBn ? 'অফিসিয়াল পোর্টাল ↗' : 'Official Portal ↗'}</a>
              <button onclick="Services.draftComplaintToSelectedAuthority()" class="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold">${isBn ? 'অভিযোগ লিখুন' : 'File Complaint'}</button>
            </div>
          </div>`;
      } else {
        banner.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="space-y-1">
              <span class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 text-xs font-bold">${esc(Store.state.selectedDivision)}</span>
              <h3 class="text-lg font-bold">${esc(Store.state.selectedDistrict)} (${isBn ? 'জেলা প্রশাসন / LGED / পৌরসভা' : 'DC Office / LGED / Pourashava'})</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">${isBn ? 'জাতীয় তথ্য বাতায়ন ও কেন্দ্রীয় অভিযোগ প্রতিকার ব্যবস্থা (GRS)' : 'National Portal & Central Grievance Redress System (GRS)'}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <a href="tel:333" class="px-3.5 py-2 rounded-xl bg-civic-primary text-white text-xs font-bold">📞 333 (${isBn ? 'জাতীয় তথ্য' : 'National Info'})</a>
              <button onclick="Services.draftComplaintToSelectedAuthority()" class="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold">${isBn ? 'জেলা প্রশাসক বরাবর অভিযোগ' : 'File to District Office'}</button>
            </div>
          </div>`;
      }
    }

    this.setCitySubTab(Store.state.activeCitySubTab || 'projects', false);
    this.renderProjects();
    this.renderSanitationMonitor();
    this.renderDiggingTracker();
    this.calcCityFees();
    this.renderCityTickets();
    this.renderWardBudgetPoll();
  },

  setCitySubTab(subTab, save = true) {
    if (save) {
      Store.state.activeCitySubTab = subTab;
      Store.save();
    }
    document.querySelectorAll('.city-sub-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById(`citySubPanel-${subTab}`)?.classList.remove('hidden');
    document.querySelectorAll('.city-sub-btn').forEach(btn => {
      const active = btn.id === `citySubBtn-${subTab}`;
      btn.className = active
        ? 'city-sub-btn shrink-0 px-3.5 py-2 rounded-xl bg-civic-primary text-white text-xs sm:text-sm font-bold shadow-sm transition'
        : 'city-sub-btn shrink-0 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-semibold hover:border-civic-primary transition';
    });
  },

  renderProjects() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const mode = document.getElementById('hubProjectFilter')?.value || 'ALL';
    const target = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : 'DISTRICT';
    let list = mode === 'SELECTED' ? Store.state.projects.filter(p => p.area === target) : Store.state.projects;
    if (!list.length) list = Store.state.projects;

    const box = document.getElementById('cityProjectsList');
    if (!box) return;
    box.innerHTML = list.map(p => {
      const avg = p.ratingCount ? (p.ratingSum / p.ratingCount).toFixed(1) : '0.0';
      const rated = Store.state.ratedProjectIds.includes(p.id);
      return `
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-xs font-mono font-bold text-civic-primary dark:text-emerald-400">${esc(p.area)} · ${esc(p.budget)}</span>
              <h4 class="font-bold text-sm sm:text-base mt-0.5">${esc(isBn ? p.titleBn : p.titleEn)}</h4>
              <p class="text-xs text-slate-500">${isBn ? 'ঠিকাদার' : 'Contractor'}: ${esc(p.contractor)}</p>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-mono font-bold shrink-0">★ ${avg} (${p.ratingCount || 0})</span>
          </div>
          <div class="space-y-1">
            <div class="flex justify-between text-xs font-semibold">
              <span>${isBn ? 'কাজের অগ্রগতি' : 'Work Progress'}</span>
              <span class="font-mono">${p.progress || 0}%</span>
            </div>
            <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div class="h-full bg-civic-primary progress-bar-fill" style="width:${p.progress || 0}%"></div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="flex items-center gap-1">
              ${[1,2,3,4,5].map(st => `<button ${rated ? 'disabled' : ''} onclick="Services.rateProject('${esc(p.id)}', ${st})" class="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-amber-50 dark:hover:bg-amber-950/40 ${rated ? 'opacity-50 cursor-not-allowed' : ''}">★${st}</button>`).join('')}
            </div>
            <button onclick="Services.reportProjectDefect('${esc(p.id)}')" class="text-xs font-bold text-civic-crimson hover:underline">${isBn ? 'নিম্নমানের কাজ রিপোর্ট' : 'Report Defect'}</button>
          </div>
        </div>`;
    }).join('');
  },

  rateProject(id, stars) {
    if (!Store.getCurrentUser()) {
      App.toast(Store.state.lang === 'bn' ? 'রেটিং দিতে আগে লগইন করুন।' : 'Sign in to rate projects.', 'warn');
      return App.openAuthModal('login');
    }
    if (Store.state.ratedProjectIds.includes(id)) return;
    const p = Store.state.projects.find(x => x.id === id);
    if (!p) return;
    p.ratingSum = (p.ratingSum || 0) + stars;
    p.ratingCount = (p.ratingCount || 0) + 1;
    Store.state.ratedProjectIds.push(id);
    Store.rateProjectRemote(p);
    Store.awardPoints(5);
    this.renderProjects();
    App.toast(Store.state.lang === 'bn' ? 'মতামত যুক্ত হয়েছে (+৫ পয়েন্ট)।' : 'Rating saved (+5 pts).');
  },

  reportProjectDefect(id) {
    const p = Store.state.projects.find(x => x.id === id);
    if (!p) return;
    App.switchTab('complaints');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');
    if (areaEl) areaEl.value = p.area;
    if (descEl) descEl.value = Store.state.lang === 'bn'
      ? `প্রকল্প "${p.titleBn}" (ঠিকাদার: ${p.contractor}) এর কাজের মান নিম্নমানের ও নির্ধারিত সময়সীমা মানা হচ্ছে না।`
      : `Project "${p.titleEn}" (Contractor: ${p.contractor}) shows substandard construction quality.`;
    App.toast(Store.state.lang === 'bn' ? 'অভিযোগ ফর্মে প্রকল্পের তথ্য বসানো হয়েছে।' : 'Project details pre-filled in complaint form.');
  },

  renderSanitationMonitor() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const box = document.getElementById('sanitationMonitorList');
    if (!box) return;
    box.innerHTML = Store.state.sanitation.map(s => `
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-sm">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-slate-900 dark:text-slate-100">${esc(isBn ? s.wardBn : s.wardEn)}</strong>
          <span class="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 text-xs font-mono font-bold">${esc(s.area)}</span>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-400">🦟 ${isBn ? 'ফগিং' : 'Fogging'}: <strong>${esc(window.tDyn ? tDyn(s.fogging) : s.fogging)}</strong></p>
        <p class="text-xs text-slate-600 dark:text-slate-400">🚛 ${isBn ? 'বর্জ্য (STS)' : 'Waste (STS)'}: <strong>${esc(window.tDyn ? tDyn(s.stsStatus) : s.stsStatus)}</strong></p>
      </div>`).join('');
  },

  dispatchSanitationReport() {
    const area = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : Store.state.selectedDistrict;
    App.switchTab('complaints');
    const catEl = document.getElementById('compCategory');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');
    if (catEl) catEl.value = 'waste';
    if (areaEl) areaEl.value = area;
    if (descEl) descEl.value = Store.state.lang === 'bn'
      ? `${area} এলাকায় নিয়মিত ডেঙ্গু মশক নিধন ফগিং ও বর্জ্য সংগ্রহ করা হচ্ছে না।`
      : `Missed dengue fogging and irregular waste pickup in ${area}.`;
  },

  renderDiggingTracker() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const target = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : 'DISTRICT';
    let list = Store.state.diggingPermits.filter(d => d.area === target);
    if (!list.length) list = Store.state.diggingPermits;

    const box = document.getElementById('diggingTrackerList');
    if (!box) return;
    box.innerHTML = list.map(d => `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border ${d.expired ? 'border-red-300 dark:border-red-900' : 'border-slate-200 dark:border-slate-800'} flex flex-wrap items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded text-xs font-mono font-bold ${d.expired ? 'bg-red-100 dark:bg-red-950/60 text-civic-crimson dark:text-red-300' : 'bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300'}">${d.expired ? (isBn ? 'মেয়াদোত্তীর্ণ' : 'EXPIRED') : (isBn ? 'বৈধ পারমিট' : 'ACTIVE')}</span>
            <span class="text-xs font-mono text-slate-500">${esc(d.area)} · ${esc(d.agency)}</span>
          </div>
          <p class="font-bold text-sm sm:text-base">${esc(isBn ? d.roadBn : d.roadEn)}</p>
          <p class="text-xs text-slate-500">${isBn ? 'মেয়াদ শেষ' : 'Expiry'}: <span class="font-mono font-semibold">${esc(d.expiry)}</span></p>
        </div>
        <button onclick="Services.reportIllegalDigging('${esc(d.id)}')" class="px-3.5 py-2 rounded-xl bg-civic-crimson hover:bg-red-800 text-white text-xs font-bold transition">${isBn ? 'অবৈধ খোঁড়াখুঁড়ি রিপোর্ট' : 'Report Violation'}</button>
      </div>`).join('');
  },

  reportIllegalDigging(id) {
    const d = Store.state.diggingPermits.find(x => x.id === id);
    if (!d) return;
    App.switchTab('complaints');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');
    if (areaEl) areaEl.value = d.roadBn;
    if (descEl) descEl.value = Store.state.lang === 'bn'
      ? `${d.agency} কর্তৃক "${d.roadBn}" সড়কে মেয়াদ (${d.expiry}) শেষ হওয়ার পরও রাস্তা খোঁড়াখুঁড়ি অব্যাহত আছে।`
      : `Road digging by ${d.agency} at "${d.roadEn}" continues past permit expiry (${d.expiry}).`;
  },

  calcCityFees() {
    const isBn = Store.state.lang === 'bn';
    const type = document.getElementById('taxCalcType')?.value || 'holding_res';
    const sqft = parseFloat(document.getElementById('taxCalcSqft')?.value) || 0;
    const signSqft = parseFloat(document.getElementById('taxCalcSignboard')?.value) || 0;
    const rebate = document.getElementById('taxCalcRebate')?.checked;

    let baseFee = 0, signFee = 0;
    if (type === 'holding_res') baseFee = Math.round(sqft * 3.5);
    else if (type === 'holding_com') baseFee = Math.round(sqft * 7.5);
    else if (type === 'trade_small') { baseFee = 1500; signFee = signSqft * 80; }
    else if (type === 'trade_med') { baseFee = 3500; signFee = signSqft * 100; }
    else if (type === 'trade_ltd') { baseFee = 8000; signFee = signSqft * 120; }

    const isTrade = type.startsWith('trade_');
    const vat = isTrade ? Math.round((baseFee + signFee) * 0.15) : 0;
    const rebateAmt = (!isTrade && rebate) ? Math.round(baseFee * 0.10) : 0;
    const total = Math.max(0, baseFee + signFee + vat - rebateAmt);

    const out = document.getElementById('taxCalcOutput');
    if (!out) return;
    out.innerHTML = `
      <p class="text-xs font-mono font-bold uppercase text-civic-primary dark:text-emerald-400">${isBn ? 'আনুমানিক সরকারি হিসাব' : 'ESTIMATED OFFICIAL FEE'}</p>
      <div class="space-y-1.5 text-sm">
        <div class="flex justify-between"><span>${isBn ? 'মূল সরকারি ফি' : 'Base Official Fee'}:</span><strong class="font-mono">৳${baseFee}</strong></div>
        ${signFee > 0 ? `<div class="flex justify-between"><span>${isBn ? 'সাইনবোর্ড কর' : 'Signboard Tax'}:</span><strong class="font-mono">৳${signFee}</strong></div>` : ''}
        ${vat > 0 ? `<div class="flex justify-between"><span>${isBn ? '১৫% ভ্যাট (VAT)' : '15% VAT'}:</span><strong class="font-mono">৳${vat}</strong></div>` : ''}
        ${rebateAmt > 0 ? `<div class="flex justify-between text-civic-primary dark:text-emerald-400"><span>${isBn ? '১০% অগ্রিম রেয়াত' : '10% Early Rebate'}:</span><strong class="font-mono">-৳${rebateAmt}</strong></div>` : ''}
      </div>
      <div class="pt-3 border-t border-civic-primary/25 flex justify-between items-center text-lg font-bold">
        <span>${isBn ? 'সর্বমোট প্রদেয়' : 'Total Payable'}:</span>
        <span class="font-mono text-civic-primary dark:text-emerald-400">৳${total}</span>
      </div>`;
  },

  async submitCityTicket() {
    const me = Store.getCurrentUser();
    const isBn = Store.state.lang === 'bn';
    if (!me) {
      App.toast(isBn ? 'টিকিট খুলতে আগে লগইন করুন।' : 'Please sign in to submit a 24h ticket.', 'warn');
      return App.openAuthModal('login');
    }
    const type = document.getElementById('ccTicketType')?.value || '';
    const location = Validator.cleanText(document.getElementById('ccTicketLocation')?.value, 160);
    if (location.length < 3) {
      return App.toast(isBn ? 'সঠিক ওয়ার্ড ও রাস্তার ঠিকানা লিখুন।' : 'Enter valid ward & street address.', 'warn');
    }
    const area = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : Store.state.selectedDistrict;
    const tid = `NB-CC-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    const sla = type.includes('ফুটপাত') ? '48h' : '24h';

    await Store.createCityTicket({
      id: tid,
      userId: me.id,
      authorName: me.name,
      area,
      type,
      location,
      sla,
      step: 1,
      date: new Date().toISOString().split('T')[0],
      adminRemark: ''
    });
    document.getElementById('ccTicketLocation').value = '';
    Store.addActivity(`${me.name} ${area}-এ নতুন সিটি টিকিট খুলেছেন (+১৫)।`, `${me.name} opened a city SLA ticket in ${area} (+15 pts).`);
    Store.awardPoints(15);
    this.renderCityTickets();
    App.toast(isBn ? `টিকিট দাখিল হয়েছে (${tid})! প্রশাসন যাচাই করবে।` : `Ticket filed (${tid})! Administration will review.`);
  },

  renderCityTickets() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const steps = isBn ? ['দাখিল', 'যাচাই', 'টিম প্রেরণ', 'সমাধান'] : ['Filed', 'Verified', 'Dispatched', 'Resolved'];
    const box = document.getElementById('cityTicketsList');
    if (!box) return;

    const list = Store.state.cityTickets || [];
    if (!list.length) {
      box.innerHTML = `<p class="text-sm text-slate-500 py-6 text-center">${isBn ? 'এখনো কোনো টিকিট নেই। নতুন টিকিট দাখিল করুন।' : 'No tickets yet. Submit one to track 24h SLA progress.'}</p>`;
      return;
    }

    box.innerHTML = list.map(t => `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="font-mono text-xs font-bold text-civic-primary dark:text-emerald-400">${esc(t.id)} · ${esc(t.area)} · SLA ${esc(t.sla)}</span>
            <h4 class="font-bold text-sm sm:text-base">${esc(window.tDyn ? tDyn(t.type) : t.type)}</h4>
            <p class="text-xs text-slate-500">📍 ${esc(window.tDyn ? tDyn(t.location) : t.location)} · ${esc(t.date || '')}</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${t.step >= 4 ? 'bg-emerald-100 text-civic-primary' : 'bg-amber-100 text-amber-800'}">${esc(steps[(t.step || 1) - 1])}</span>
        </div>
        <div class="grid grid-cols-4 gap-1.5">
          ${steps.map((st, i) => `
            <div class="text-center">
              <div class="h-1.5 rounded-full ${i + 1 <= (t.step || 1) ? 'bg-civic-primary' : 'bg-slate-200 dark:bg-slate-800'}"></div>
              <span class="block text-[11px] mt-1 font-semibold ${i + 1 <= (t.step || 1) ? 'text-civic-primary dark:text-emerald-400' : 'text-slate-400'}">${st}</span>
            </div>`).join('')}
        </div>
        ${t.adminRemark ? `<div class="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 text-xs"><strong>${isBn ? 'প্রশাসনের মন্তব্য:' : 'Official Remark:'}</strong> ${esc(window.tDyn ? tDyn(t.adminRemark) : t.adminRemark)}</div>` : ''}
      </div>`).join('');
  },

  voteWardBudget(pollId) {
    if (!Store.getCurrentUser()) {
      App.toast(Store.state.lang === 'bn' ? 'ভোট দিতে আগে লগইন করুন।' : 'Please sign in to vote.', 'warn');
      return App.openAuthModal('login');
    }
    const area = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : Store.state.selectedDistrict;
    if (Store.state.budgetVotedAreas.includes(area)) return;
    const item = Store.state.budgetPoll.find(x => x.id === pollId);
    if (!item) return;
    item.votes = (item.votes || 0) + 1;
    Store.state.budgetVotedAreas.push(area);
    Store.voteBudgetRemote(item);
    Store.awardPoints(10);
    this.renderWardBudgetPoll();
    App.toast(Store.state.lang === 'bn' ? 'ওয়ার্ড বাজেটে আপনার ভোট গৃহীত হয়েছে (+১০ পয়েন্ট)!' : 'Your budget vote has been recorded (+10 pts)!');
  },

  renderWardBudgetPoll() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const area = Store.state.hubMode === 'city' ? Store.state.selectedCityCode : Store.state.selectedDistrict;
    const voted = Store.state.budgetVotedAreas.includes(area);
    const total = Store.state.budgetPoll.reduce((sum, x) => sum + (x.votes || 0), 0) || 1;
    const box = document.getElementById('wardBudgetPollBox');
    if (!box) return;

    box.innerHTML = Store.state.budgetPoll.map(item => {
      const pct = Math.round(((item.votes || 0) / total) * 100);
      return `
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
          <div class="flex items-center justify-between gap-3">
            <span class="font-bold text-sm">${esc(isBn ? item.labelBn : item.labelEn)}</span>
            <button ${voted ? 'disabled' : ''} onclick="Services.voteWardBudget('${esc(item.id)}')" class="px-3 py-1 rounded-lg text-xs font-bold transition ${voted ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-civic-primary text-white hover:bg-civic-dark'}">${voted ? `${pct}%` : (isBn ? 'ভোট দিন' : 'Vote')}</button>
          </div>
          <div class="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div class="h-full bg-civic-primary progress-bar-fill" style="width:${pct}%"></div>
          </div>
          <p class="text-xs text-slate-500 font-mono">${item.votes || 0} ${isBn ? 'ভোট' : 'votes'} (${pct}%)</p>
        </div>`;
    }).join('');
  },

  // --- EMERGENCY SOS DISPATCH ---
  dispatchEmergency(preset) {
    const input = document.getElementById('emergencyQueryInput');
    const q = (preset || input?.value || '').toLowerCase().trim();
    const isBn = Store.state.lang === 'bn';
    if (!q) return App.toast(isBn ? 'অনুগ্রহ করে ঘটনার ধরন লিখুন।' : 'Please enter an emergency type.', 'warn');
    if (preset && input) input.value = preset;

    let unit = {
      badge: 'NATIONAL EMERGENCY',
      name: isBn ? 'জাতীয় জরুরি সেবা (পুলিশ / অ্যাম্বুলেন্স / ফায়ার)' : 'National Emergency Service (999)',
      desc: isBn ? 'যেকোনো জরুরি অপরাধ, দুর্ঘটনা বা জীবনরক্ষাকারী সহায়তা।' : 'Immediate police, fire, or medical dispatch across Bangladesh.',
      num: '999',
      steps: isBn
        ? ['নিরাপদ স্থানে অবস্থান করুন এবং শান্ত থাকুন।', 'অপারেটরকে আপনার সঠিক ঠিকানা ও ল্যান্ডমার্ক বলুন।']
        : ['Move to a safe location and stay calm.', 'Provide your exact address and nearby landmark to the operator.']
    };

    if (q.includes('fire') || q.includes('আগুন') || q.includes('agun')) {
      unit = {
        badge: 'FIRE SERVICE & CIVIL DEFENCE',
        name: isBn ? 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স' : 'Fire Service & Civil Defence',
        desc: isBn ? 'অগ্নিকাণ্ড ও উদ্ধার অভিযানের জন্য সরাসরি কল করুন।' : 'Direct dispatch for fire and rescue emergencies.',
        num: '16163',
        steps: isBn
          ? ['লিফট ব্যবহার করবেন না; সিঁড়ি দিয়ে দ্রুত নিচে নামুন।', 'ভবনের মেইন বিদ্যুৎ ও গ্যাস সুইচ বন্ধ করুন।', 'ধোঁয়া থাকলে নাক-মুখ ভেজা কাপড় দিয়ে ঢেকে রাখুন।']
          : ['Do not use elevators; evacuate via stairs immediately.', 'Turn off main electricity and gas valves if safe.', 'Cover nose and mouth with a wet cloth if smoke is present.']
      };
    } else if (q.includes('ambulance') || q.includes('অ্যাম্বুলেন্স') || q.includes('hospital') || q.includes('health')) {
      unit = {
        badge: 'HEALTH BATAYON',
        name: isBn ? 'স্বাস্থ্য বাতায়ন ও জরুরি অ্যাম্বুলেন্স' : 'Shastho Batayon & Ambulance',
        desc: isBn ? '২৪/৭ সরকারি চিকিৎসক পরামর্শ ও অ্যাম্বুলেন্স সহায়তা।' : '24/7 government medical advice and ambulance coordination.',
        num: '16263',
        steps: isBn
          ? ['রোগীর শ্বাস-প্রশ্বাস ও জ্ঞান আছে কিনা পরীক্ষা করুন।', 'রোগীর পূর্বের প্রেসক্রিপশন ও NID সাথে রাখুন।']
          : ['Check patient breathing and responsiveness.', 'Keep previous prescriptions and NID ready.']
      };
    } else if (q.includes('bribe') || q.includes('ঘুষ') || q.includes('দুর্নীতি') || q.includes('acc')) {
      unit = {
        badge: 'ANTI-CORRUPTION COMMISSION',
        name: isBn ? 'দুর্নীতি দমন কমিশন (দুদক)' : 'Anti-Corruption Commission (ACC)',
        desc: isBn ? 'ঘুষ দাবি বা সরকারি অর্থ আত্মসাতের অভিযোগ জানান।' : 'Report bribery demands or public corruption.',
        num: '106',
        steps: isBn
          ? ['ঘটনার তারিখ, দপ্তরের নাম ও কর্মকর্তার পদবি লিখে রাখুন।', 'কোনো রসিদ বা প্রমাণ থাকলে সংরক্ষণ করুন।']
          : ['Note the date, office name, and official designation.', 'Preserve any receipts or written evidence.']
      };
    } else if (q.includes('gas') || q.includes('গ্যাস')) {
      unit = {
        badge: 'TITAS GAS EMERGENCY',
        name: isBn ? 'তিতাস গ্যাস জরুরি কন্ট্রোল রুম' : 'Titas Gas Emergency Control',
        desc: isBn ? 'গ্যাস লিকেজ বা পাইপলাইন দুর্ঘটনায় কল করুন।' : 'Call immediately for gas pipeline leaks.',
        num: '16496',
        steps: isBn
          ? ['দেশলাই, লাইটার বা কোনো ইলেকট্রিক সুইচ অন/অফ করবেন না।', 'দরজা-জানালা খুলে দিয়ে গ্যাস বের হতে দিন এবং রাইজার বন্ধ করুন।']
          : ['Do NOT use matches, lighters, or electrical switches.', 'Open windows/doors for ventilation and shut off the main riser valve.']
      };
    }

    document.getElementById('dispUnitBadge').textContent = unit.badge;
    document.getElementById('dispUnitName').textContent = unit.name;
    document.getElementById('dispUnitDesc').textContent = unit.desc;
    document.getElementById('dispCallNumber').textContent = unit.num;
    document.getElementById('dispCallLink').href = `tel:${unit.num}`;
    document.getElementById('dispSmsLink').href = `sms:${unit.num}?body=${encodeURIComponent(`EMERGENCY (${unit.badge}): Need urgent help.`)}`;
    document.getElementById('dispChecklist').innerHTML = unit.steps.map(s => `<li>${Validator.escapeHtml(s)}</li>`).join('');
    document.getElementById('dispatchResultPanel').classList.remove('hidden');
  },

  // --- COMPLAINTS & LEGAL HELPDESK ---
  generateComplaintDraft() {
    Validator.clear(['errCompArea', 'errCompDesc', 'errCompPhoto']);
    const district = document.getElementById('compDistrict').value;
    const area = Validator.cleanText(document.getElementById('compArea').value, 120);
    const cat = document.getElementById('compCategory').value;
    const desc = Validator.cleanText(document.getElementById('compDesc').value, 1500);
    const isBn = Store.state.lang === 'bn';

    if (!area) return Validator.showError('errCompArea', isBn ? 'এলাকার নাম লিখুন।' : 'Area name is required.');
    if (desc.length < 10) return Validator.showError('errCompDesc', isBn ? 'অন্তত ১০ অক্ষরে বিবরণ লিখুন।' : 'Please write at least 10 characters.');
    if (!this.pendingComplaintPhoto) {
      Validator.showError('errCompPhoto', isBn ? 'অভিযোগ দাখিলের জন্য সমস্যার ছবি আপলোড করা বাধ্যতামূলক।' : 'Uploading a photo of the issue is mandatory.');
      return App.toast(isBn ? 'অনুগ্রহ করে আগে সমস্যার ছবি আপলোড করুন।' : 'Please upload a photo of the issue first.', 'warn');
    }

    const map = {
      road: { dept: 'City Corporation / LGED', law: 'Local Government Act, 2009' },
      water: { dept: 'WASA / City Corporation', law: 'WASA & Municipal Drainage Act' },
      waste: { dept: 'City Corporation Waste Mgmt', law: 'Solid Waste Management Rules, 2021' },
      consumer: { dept: 'DNCRP (16121)', law: 'Consumers Right Protection Act, 2009' },
      corruption: { dept: 'ACC / দুদক (106)', law: 'Prevention of Corruption Act, 1947' }
    }[cat];

    const draft = isBn
      ? `বরাবর,\nদায়িত্বপ্রাপ্ত কর্মকর্তা,\n${map.dept}\nজেলা: ${district}, এলাকা: ${area}\n\nবিষয়: নাগরিক সমস্যা নিরসনে আনুষ্ঠানিক অভিযোগ।\n\nজনাব,\nবিনীত নিবেদন এই যে, আমি ${district} জেলার ${area} এলাকার একজন সচেতন নাগরিক। আমাদের এলাকায় নিচের সমস্যাটি জনদুর্ভোগ সৃষ্টি করছে:\n"${desc}"\n\nপ্রযোজ্য আইন (${map.law}) অনুযায়ী দ্রুত তদন্তপূর্বক প্রয়োজনীয় ব্যবস্থা গ্রহণের অনুরোধ জানাচ্ছি।\n\nবিনীত নিবেদক,\n${Store.getCurrentUser()?.name || 'একজন সচেতন নাগরিক'}`
      : `To,\nThe Concerned Officer,\n${map.dept}\nDistrict: ${district}, Area: ${area}\n\nSubject: Formal Civic Complaint Regarding Public Issue.\n\nSir/Madam,\nI am a resident of ${area}, ${district}. I would like to formally report the following issue causing public inconvenience:\n"${desc}"\n\nUnder the relevant provision (${map.law}), I kindly request prompt inspection and remedial action.\n\nSincerely,\n${Store.getCurrentUser()?.name || 'Concerned Citizen'}`;

    const aiInfo = this.analyzeComplaintEmergency();
    const emTag = aiInfo ? ` · 🤖 ${aiInfo.level} (${aiInfo.score}%)` : '';
    document.getElementById('compMetaBadge').textContent = `${map.dept} · ${map.law}${emTag}`;
    document.getElementById('compDraftText').value = draft;
    document.getElementById('compDraftContainer').classList.remove('hidden');
  },

  async saveComplaint() {
    const me = Store.getCurrentUser();
    const isBn = Store.state.lang === 'bn';
    if (!me) {
      App.toast(isBn ? 'অভিযোগ সংরক্ষণ ও ট্র্যাক করতে আগে লগইন করুন।' : 'Please sign in to submit and track your complaint.', 'warn');
      return App.openAuthModal('login');
    }
    if (!this.pendingComplaintPhoto) {
      Validator.showError('errCompPhoto', isBn ? 'অভিযোগ দাখিলের জন্য সমস্যার ছবি আপলোড করা বাধ্যতামূলক।' : 'Uploading a photo of the issue is mandatory.');
      return App.toast(isBn ? 'ছবি ছাড়া অভিযোগ দাখিল করা যাবে না।' : 'Cannot submit complaint without a photo.', 'warn');
    }
    const draft = Validator.cleanText(document.getElementById('compDraftText').value, 4500);
    if (draft.length < 10) return;

    const tid = `NB-2026-${Math.floor(5000 + Math.random() * 4999)}`;
    const area = Validator.cleanText(document.getElementById('compArea').value, 120);
    const dept = (document.getElementById('compMetaBadge').textContent.split('·')[0] || 'City Corporation').trim();

    const aiInfo = this.pendingEmergency || this.analyzeComplaintEmergency() || { level: 'Low', score: 20, reasonBn: '', source: 'Instant AI', recommendedDept: '' };
    await Store.createComplaint({
      id: tid,
      userId: me.id,
      authorName: me.name,
      date: new Date().toISOString().split('T')[0],
      category: document.getElementById('compCategory').value,
      department: aiInfo.recommendedDept || dept,
      district: document.getElementById('compDistrict').value,
      area,
      status: 'Submitted',
      draft,
      photoData: this.pendingComplaintPhoto || '',
      emergencyLevel: aiInfo.level,
      emergencyScore: aiInfo.score,
      emergencyReason: aiInfo.reasonBn || aiInfo.reasonEn || '',
      emergencySource: aiInfo.source || 'Instant AI',
      adminRemark: ''
    });
    this.clearComplaintPhoto();

    Store.addActivity(`${me.name} ${area} এলাকায় নতুন অভিযোগ দাখিল করেছেন (+৩০)।`, `${me.name} filed a complaint in ${area} (+30 pts).`);
    Store.awardPoints(30, 'complaints', 'm_comp');
    App.renderDashboardKPIs();
    this.renderMyComplaintsList();
    App.toast(isBn ? `অভিযোগ দাখিল হয়েছে (${tid}) · +৩০ পয়েন্ট` : `Complaint submitted (${tid}) · +30 pts`);
  },

  getComplaintTrackingMeta(c) {
    const isBn = Store.state.lang === 'bn';
    const status = c.status || 'Submitted';
    const lvl = c.emergencyLevel || 'Medium';

    // Default SLA days based on AI emergency priority (unless admin set custom estimatedDays)
    const defaultDays = lvl === 'Critical' ? 2 : lvl === 'High' ? 3 : lvl === 'Medium' ? 5 : 7;
    const totalDays = Math.max(1, parseInt(c.estimatedDays, 10) || defaultDays);

    let elapsed = 0;
    if (c.date) {
      const dt = new Date(c.date);
      if (!isNaN(dt.getTime())) {
        elapsed = Math.max(0, Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24)));
      }
    }
    const remaining = Math.max(0, totalDays - elapsed);

    let step = 1;
    let stageLabel = isBn ? 'দাখিলকৃত (দপ্তরে যাচাইয়ের অপেক্ষায়)' : 'Submitted (Awaiting Authority Review)';
    if (status === 'Submitted' && c.adminRemark) {
      step = 2;
      stageLabel = isBn ? 'যাচাইকৃত ও দপ্তরে প্রেরিত' : 'Verified & Assigned to Department';
    } else if (status === 'In Progress') {
      step = 3;
      stageLabel = isBn ? 'ফিল্ড টিম মাঠে কাজ করছে' : 'Field Team Working on Site';
    } else if (status === 'Resolved') {
      step = 4;
      stageLabel = isBn ? 'সমাধান সম্পন্ন ও যাচাইকৃত' : 'Resolved & Verified';
    } else if (status === 'Rejected') {
      step = 0;
      stageLabel = isBn ? 'বাতিল / পুনঃযাচাই প্রয়োজন' : 'Rejected / Needs Review';
    }

    let etaText = '';
    if (status === 'Resolved') {
      etaText = isBn ? '✅ নির্ধারিত সময়ের মধ্যে সমাধান সম্পন্ন' : '✅ Resolution Completed';
    } else if (status === 'Rejected') {
      etaText = isBn ? '❌ প্রশাসনের মন্তব্য দেখুন' : '❌ See official remark';
    } else if (remaining === 0 && elapsed > 0) {
      etaText = isBn
        ? `⏳ আনুমানিক সময়: ${totalDays} দিন · আজই সমাধানের লক্ষ্য (অগ্রাধিকার)`
        : `⏳ Est. ${totalDays} days · Due today (High Priority)`;
    } else {
      etaText = isBn
        ? `⏳ আনুমানিক লাগবে: ${totalDays} দিন (বাকি ~${remaining || totalDays} দিন)`
        : `⏳ Est. ${totalDays} days (~${remaining || totalDays}d remaining)`;
    }

    return { step, stageLabel, etaText, totalDays, remaining };
  },

  buildComplaintTrackerHtml(c) {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const meta = this.getComplaintTrackingMeta(c);
    const steps = isBn
      ? ['দাখিল', 'যাচাই', 'কাজ চলমান', 'সমাধান']
      : ['Submitted', 'Verified', 'In Progress', 'Resolved'];

    if (meta.step === 0) {
      return `
        <div class="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[11px] font-bold text-civic-crimson dark:text-red-300">
          ❌ ${esc(meta.stageLabel)}
        </div>`;
    }

    return `
      <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
          <span class="font-bold text-slate-700 dark:text-slate-200">📍 ${isBn ? 'বর্তমান পর্যায়:' : 'Stage:'} <span class="text-civic-primary dark:text-emerald-400">${esc(meta.stageLabel)}</span></span>
          <span class="font-mono font-bold ${meta.step === 4 ? 'text-civic-primary dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}">${esc(meta.etaText)}</span>
        </div>
        <div class="grid grid-cols-4 gap-1.5">
          ${steps.map((st, idx) => {
            const active = idx + 1 <= meta.step;
            const current = idx + 1 === meta.step;
            return `
              <div class="text-center">
                <div class="h-1.5 rounded-full ${active ? 'bg-civic-primary' : 'bg-slate-200 dark:bg-slate-800'} ${current && meta.step < 4 ? 'animate-pulse' : ''}"></div>
                <span class="block text-[10px] mt-1 font-semibold ${active ? 'text-civic-primary dark:text-emerald-400' : 'text-slate-400'}">${st}</span>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  },

  async trackComplaintById() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const raw = (document.getElementById('compTrackInput')?.value || '').trim().toUpperCase();
    const out = document.getElementById('compTrackResult');
    if (!out) return;
    if (!raw) {
      out.classList.add('hidden');
      return App.toast(isBn ? 'অনুগ্রহ করে ট্র্যাকিং আইডি লিখুন।' : 'Please enter a Tracking ID.', 'warn');
    }

    let rec = (Store.state.complaints || []).find(c => String(c.id).toUpperCase() === raw);
    if (!rec && window.IS_FIREBASE_CONFIGURED && window.fbDb) {
      try {
        const doc = await window.fbDb.collection('complaints').doc(raw).get();
        if (doc.exists) rec = { id: doc.id, ...doc.data() };
      } catch (_) {}
    }

    if (!rec) {
      out.className = 'p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs font-bold text-civic-crimson dark:text-red-300 flex items-center justify-between';
      out.innerHTML = `<span>🔍 ${isBn ? `আইডি "${esc(raw)}" খুঁজে পাওয়া যায়নি।` : `Tracking ID "${esc(raw)}" not found.`}</span><button type="button" onclick="document.getElementById('compTrackResult').classList.add('hidden')" class="px-1.5">✕</button>`;
      return;
    }

    out.className = 'p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 space-y-2';
    out.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-mono text-xs font-extrabold text-civic-primary dark:text-emerald-300">📦 ${esc(rec.id)} · ${esc(rec.area)}, ${esc(rec.district)}</span>
        <button type="button" onclick="document.getElementById('compTrackResult').classList.add('hidden')" class="text-xs font-bold text-slate-500">✕</button>
      </div>
      ${this.buildComplaintTrackerHtml(rec)}
      ${rec.adminRemark ? `<p class="text-xs text-slate-700 dark:text-slate-300"><strong>${isBn ? 'প্রশাসনের মন্তব্য:' : 'Official Remark:'}</strong> ${esc(rec.adminRemark)}</p>` : ''}
    `;
  },

  renderMyComplaintsList() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const me = Store.getCurrentUser();
    const box = document.getElementById('myComplaintsTrackList');
    if (!box) return;

    const list = me ? Store.state.complaints.filter(c => c.userId === me.id) : [];
    if (!me) {
      box.innerHTML = `
        <div class="p-6 text-center rounded-xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
          <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">${isBn ? 'আপনার দাখিলকৃত অভিযোগ ও প্রশাসনের মন্তব্য দেখতে লগইন করুন।' : 'Sign in to view your submitted complaints and official remarks.'}</p>
          <button onclick="App.openAuthModal('login')" class="px-4 py-2 rounded-xl bg-civic-primary text-white text-xs font-bold">${isBn ? 'লগইন করুন' : 'Sign In'}</button>
        </div>`;
      return;
    }

    if (!list.length) {
      box.innerHTML = `<p class="text-sm text-slate-500 text-center py-6">${isBn ? 'আপনি এখনো কোনো অভিযোগ দাখিল করেননি।' : 'You have not filed any complaints yet.'}</p>`;
      return;
    }

    const badgeStyle = (st) => {
      if (st === 'Resolved') return 'bg-emerald-100 text-civic-primary dark:bg-emerald-950/60 dark:text-emerald-300';
      if (st === 'In Progress') return 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300';
      if (st === 'Rejected') return 'bg-red-100 text-civic-crimson dark:bg-red-950/60 dark:text-red-300';
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    };

    const emBadge = (lvl, score) => {
      if (!lvl) return '';
      const cls = lvl === 'Critical' ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
        : lvl === 'High' ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300'
        : lvl === 'Medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
      return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}">🤖 ${esc(lvl)}${score ? ` (${score}%)` : ''}</span>`;
    };

    box.innerHTML = list.map(c => `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-xs font-bold text-civic-primary dark:text-emerald-400">${esc(c.id)} · ${esc(c.date || '')}</span>
          <div class="flex items-center gap-1.5">
            ${emBadge(c.emergencyLevel, c.emergencyScore)}
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeStyle(c.status)}">${esc(c.status)}</span>
          </div>
        </div>
        <p class="font-bold text-sm">${esc(c.area)}, ${esc(c.district)} — <span class="font-normal text-slate-500">${esc(c.department)}</span></p>
        ${this.buildComplaintTrackerHtml(c)}
        <p class="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-3">${esc(c.draft)}</p>
        ${(c.photoData || c.afterPhotoData) ? `
          <div class="grid ${c.photoData && c.afterPhotoData ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1">
            ${c.photoData ? `
              <div class="space-y-1">
                <span class="inline-block px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-bold">${isBn ? 'আগে (Before)' : 'Before'}</span>
                <img src="${c.photoData}" alt="Before photo" class="h-28 w-full rounded-lg border border-slate-200 dark:border-slate-700 object-cover cursor-pointer" onclick="window.open(this.src, '_blank')" />
              </div>` : ''}
            ${c.afterPhotoData ? `
              <div class="space-y-1">
                <span class="inline-block px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">${isBn ? '✅ সমাধানের পর (After)' : '✅ After Resolution'}</span>
                <img src="${c.afterPhotoData}" alt="After photo" class="h-28 w-full rounded-lg border-2 border-emerald-400 object-cover cursor-pointer" onclick="window.open(this.src, '_blank')" />
              </div>` : ''}
          </div>` : ''}
        ${c.adminRemark ? `<div class="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs"><strong>${isBn ? 'প্রশাসনের আপডেট:' : 'Official Update:'}</strong> ${esc(c.adminRemark)}</div>` : `<p class="text-[11px] text-slate-400">${isBn ? 'প্রশাসন যাচাই করার পর এখানে অফিসিয়াল মন্তব্য দেখা যাবে।' : 'Official remarks will appear here once reviewed by administration.'}</p>`}
      </div>`).join('');
  },

  answerHelpdesk(topic) {
    const isBn = Store.state.lang === 'bn';
    const answers = {
      birth: isBn
        ? 'জন্ম নিবন্ধন সংশোধনের জন্য অনলাইনে bdris.gov.bd পোর্টালে আবেদন করুন। সাথে SSC সনদ/টিকা কার্ড ও অভিভাবকের NID কপি সংযুক্ত করে ইউনিয়ন পরিষদ বা সিটি কর্পোরেশনে জমা দিন।'
        : 'Apply online at bdris.gov.bd for birth registration correction. Attach SSC certificate/vaccination card and parents\' NID copies, then submit to your local Union Parishad or City Corporation.',
      road: isBn
        ? 'ভাঙা রাস্তা বা ড্রেনেজ সমস্যার জন্য সিটি কর্পোরেশন, পৌরসভা বা LGED বরাবর আবেদন করুন অথবা কেন্দ্রীয় অভিযোগ পোর্টাল grs.gov.bd ব্যবহার করুন।'
        : 'Report broken roads or drainage issues to your City Corporation, Municipality, LGED, or via the central portal grs.gov.bd.',
      passport: isBn
        ? 'ই-পাসপোর্টের জন্য epassport.gov.bd-এ অনলাইনে ফর্ম পূরণ করে নির্ধারিত সরকারি ফি (৪৮ পৃষ্ঠা ৫ বছর: ৳৪,০২৫) ব্যাংকে জমা দিন এবং বায়োমেট্রিক অ্যাপয়েন্টমেন্ট নিন।'
        : 'Apply online at epassport.gov.bd, pay the official fee (48-page 5-year regular: BDT 4,025) via bank/online, and attend your biometric appointment.',
      docs: isBn
        ? 'বেশিরভাগ সরকারি সেবার জন্য প্রয়োজন: (১) NID বা জন্ম নিবন্ধন, (২) সদ্য তোলা পাসপোর্ট ছবি, (৩) নাগরিকত্ব/ঠিকানার প্রমাণপত্র এবং (৪) সক্রিয় মোবাইল নম্বর।'
        : 'Most public services require: (1) NID or Birth Certificate, (2) Recent passport-size photo, (3) Proof of address/citizenship, and (4) Active mobile number.'
    };
    const out = document.getElementById('helpdeskOutput');
    if (out) out.textContent = answers[topic] || '';
  },

  // --- SMART ISSUE MAP ---
  initMap() {
    if (typeof L === 'undefined') return;
    if (!this.mapInstance) {
      this.mapInstance = L.map('issueMap').setView([23.8103, 90.4125], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(this.mapInstance);
      this.mapInstance.on('click', (e) => {
        const latEl = document.getElementById('hazLat');
        const lngEl = document.getElementById('hazLng');
        if (latEl) latEl.value = e.latlng.lat.toFixed(5);
        if (lngEl) lngEl.value = e.latlng.lng.toFixed(5);
      });
    }
    this.renderMapHazards();
    setTimeout(() => this.mapInstance.invalidateSize(), 180);
  },

  haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  renderMapHazards() {
    const esc = Validator.escapeHtml;
    const isBn = Store.state.lang === 'bn';
    const cat = document.getElementById('mapFilterCat')?.value || 'ALL';
    const st = document.getElementById('mapFilterStatus')?.value || 'ALL';
    const list = Store.state.hazards.filter(h => (cat === 'ALL' || h.category === cat) && (st === 'ALL' || h.status === st));

    if (this.mapInstance) {
      this.mapMarkers.forEach(m => this.mapInstance.removeLayer(m));
      this.mapMarkers = list.map(h =>
        L.marker([Number(h.lat), Number(h.lng)]).addTo(this.mapInstance)
          .bindPopup(`<strong>${esc(window.tDyn ? tDyn(h.title) : h.title)}</strong><br>${esc(h.category)} (${esc(h.status)}) · ▲ ${Number(h.upvotes || 0)}`)
      );
    }

    const box = document.getElementById('hazardListBox');
    if (!box) return;
    box.innerHTML = list.length ? list.map(h => {
      const voted = Store.state.upvotedHazardIds.includes(String(h.id));
      return `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="font-bold text-sm truncate">${esc(window.tDyn ? tDyn(h.title) : h.title)}</p>
            <p class="text-xs text-slate-500">${esc(h.category)} · <span class="font-semibold">${esc(h.status)}</span></p>
          </div>
          <button ${voted ? 'disabled' : ''} onclick="Services.upvoteHazard('${esc(h.id)}')" class="px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition shrink-0 ${voted ? 'border-slate-200 dark:border-slate-800 text-slate-400' : 'border-civic-primary/40 text-civic-primary hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}">▲ ${h.upvotes || 0}</button>
        </div>`;
    }).join('') : `<p class="text-sm text-slate-500 text-center py-4">${isBn ? 'কোনো সমস্যা পাওয়া যায়নি।' : 'No matching hazards found.'}</p>`;
  },

  async pinHazard() {
    const me = Store.getCurrentUser();
    const isBn = Store.state.lang === 'bn';
    if (!me) {
      App.toast(isBn ? 'ম্যাপে সমস্যা পিন করতে আগে লগইন করুন।' : 'Please sign in to pin a hazard.', 'warn');
      return App.openAuthModal('login');
    }
    const title = Validator.cleanText(document.getElementById('hazTitle').value, 140);
    const category = document.getElementById('hazCat').value;
    const lat = parseFloat(document.getElementById('hazLat').value);
    const lng = parseFloat(document.getElementById('hazLng').value);
    if (title.length < 3 || isNaN(lat) || isNaN(lng)) {
      return App.toast(isBn ? 'শিরোনাম দিন এবং ম্যাপে ক্লিক করে লোকেশন নিন।' : 'Enter a title and tap the map for coordinates.', 'warn');
    }

    const dup = Store.state.hazards.find(h => this.haversine(lat, lng, Number(h.lat), Number(h.lng)) <= 100);
    if (dup) {
      this.upvoteHazard(dup.id);
      return App.toast(isBn ? '১০০ মিটারের মধ্যে একই সমস্যা পাওয়া গেছে — সেটি আপভোট করা হলো!' : 'Duplicate within 100m detected — upvoted existing pin!');
    }

    const id = 'hz_' + Date.now();
    await Store.createHazard({ id, title, category, lat, lng, status: 'Open', upvotes: 1 });
    Store.state.upvotedHazardIds.push(id);
    document.getElementById('hazTitle').value = '';
    Store.addActivity(`${me.name} মানচিত্রে নতুন সমস্যা পিন করেছেন (+২০)।`, `${me.name} pinned a hazard on the map (+20 pts).`);
    Store.awardPoints(20, 'pins', 'm_pin');
    this.renderMapHazards();
    App.toast(isBn ? 'মানচিত্রে সমস্যা পিন করা হয়েছে (+২০ পয়েন্ট)!' : 'Hazard pinned on the map (+20 pts)!');
  },

  upvoteHazard(id) {
    if (!Store.getCurrentUser()) {
      App.toast(Store.state.lang === 'bn' ? 'আপভোট দিতে আগে লগইন করুন।' : 'Please sign in to upvote.', 'warn');
      return App.openAuthModal('login');
    }
    if (Store.state.upvotedHazardIds.includes(String(id))) return;
    const h = Store.state.hazards.find(x => String(x.id) === String(id));
    if (!h) return;
    h.upvotes = (h.upvotes || 0) + 1;
    Store.state.upvotedHazardIds.push(String(id));
    Store.save();
    Store.upvoteHazardRemote(h.id, h.upvotes);
    this.renderMapHazards();
    App.toast(Store.state.lang === 'bn' ? 'আপভোট যুক্ত হয়েছে!' : 'Upvoted!');
  },

  // --- BLOOD DONORS & HOSPITAL FEES (Realistic 90-day Eligibility + Self-Delete) ---
  getDonorEligibility(lastDonated) {
    if (!lastDonated) return { ready: true, daysAgo: null, daysLeft: 0 };
    const dt = new Date(lastDonated);
    if (isNaN(dt.getTime())) return { ready: true, daysAgo: null, daysLeft: 0 };
    const diffDays = Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { ready: false, daysAgo: 0, daysLeft: 90 };
    return { ready: diffDays >= 90, daysAgo: diffDays, daysLeft: Math.max(0, 90 - diffDays) };
  },

  renderBloodDonors() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const g = document.getElementById('bloodFilterGroup')?.value || 'ALL';
    const d = document.getElementById('bloodFilterDistrict')?.value || 'ALL';
    const q = (document.getElementById('bloodSearchInput')?.value || '').toLowerCase().trim();
    const onlyReady = Boolean(document.getElementById('bloodOnlyReady')?.checked);
    const me = Store.getCurrentUser();
    const myUid = window.fbAuth?.currentUser?.uid || me?.id || '';

    const allDonors = Store.state.donors || [];
    const readyCount = allDonors.filter(x => this.getDonorEligibility(x.lastDonated).ready).length;
    const statsEl = document.getElementById('bloodStatsLine');
    if (statsEl) {
      statsEl.textContent = isBn
        ? `মোট রক্তদাতা: ${allDonors.length} জন · এখন রক্তদানে প্রস্তুত: ${readyCount} জন (৯০ দিন নিয়ম অনুযায়ী)`
        : `Total Donors: ${allDonors.length} · Ready to Donate: ${readyCount} (90-day rule)`;
    }

    const list = allDonors.filter(x => {
      const elig = this.getDonorEligibility(x.lastDonated);
      const matchG = g === 'ALL' || x.group === g;
      const matchD = d === 'ALL' || x.district === d;
      const matchReady = !onlyReady || elig.ready;
      const matchQ = !q || `${x.name || ''} ${x.area || ''} ${x.district || ''} ${x.group || ''}`.toLowerCase().includes(q);
      return matchG && matchD && matchReady && matchQ;
    });

    const box = document.getElementById('bloodDonorList');
    if (!box) return;
    box.innerHTML = list.length ? list.map(x => {
      const elig = this.getDonorEligibility(x.lastDonated);
      const isMine = Boolean(myUid && x.ownerId && String(x.ownerId) === String(myUid));
      const waPhone = '88' + Validator.normalizeBdPhone(x.phone);
      const waMsg = encodeURIComponent(isBn
        ? `আসসালামু আলাইকুম ${x.name}, নাগরিকবন্ধু পোর্টাল থেকে আপনার নম্বর পেয়েছি। জরুরি ${x.group} রক্তের প্রয়োজন, সাহায্য করতে পারবেন কি?`
        : `Hello ${x.name}, found your contact on NagorikBondhu. We urgently need ${x.group} blood. Can you help?`);

      const statusBadge = elig.ready
        ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">🟢 ${isBn ? 'রক্তদানে প্রস্তুত' : 'Ready to Donate'}</span>`
        : `<span class="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">⏳ ${isBn ? `বিশ্রামে (${elig.daysLeft} দিন বাকি)` : `Resting (${elig.daysLeft}d left)`}</span>`;

      const lastDateText = x.lastDonated
        ? (isBn ? `সর্বশেষ রক্তদান: ${x.lastDonated}` : `Last donated: ${x.lastDonated}`)
        : (isBn ? 'সর্বশেষ রক্তদান: নতুন রক্তদাতা' : 'Last donated: First-time / Ready');

      const locText = x.area
        ? `${window.tDyn ? tDyn(x.area) : x.area}, ${window.tDyn ? tDyn(x.district) : x.district}`
        : `${window.tDyn ? tDyn(x.district) : x.district}`;

      return `
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border ${isMine ? 'border-emerald-300 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-800'} space-y-2.5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-xl bg-red-100 dark:bg-red-950/60 text-civic-crimson dark:text-red-300 font-mono font-extrabold flex items-center justify-center shrink-0">${esc(x.group)}</div>
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <p class="font-bold text-sm">${esc(window.tDyn ? tDyn(x.name) : x.name)}</p>
                ${x.verified ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 text-[10px] font-bold">✓ ${isBn ? 'ভেরিফায়েড' : 'Verified'}</span>` : ''}
                ${isMine ? `<span class="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold">${isBn ? 'আপনি' : 'You'}</span>` : ''}
                ${statusBadge}
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-400">📍 ${esc(locText)} · 📞 ${esc(x.phone)}</p>
              <p class="text-[11px] text-slate-500">🩸 ${esc(lastDateText)}</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <a href="${Validator.safeUrl('tel:' + x.phone)}" class="px-3 py-1.5 rounded-xl bg-civic-primary text-white text-xs font-bold hover:bg-civic-dark">📞 ${isBn ? 'কল' : 'Call'}</a>
            <a href="https://wa.me/${esc(waPhone)}?text=${waMsg}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold" title="WhatsApp">💬 WA</a>
            <button type="button" onclick="Services.copyDonorPhone('${esc(x.phone)}')" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800" title="${isBn ? 'নম্বর কপি করুন' : 'Copy Number'}">📋</button>
          </div>
        </div>
        ${isMine ? `
          <div class="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
            <button type="button" onclick="Services.markDonatedToday('${esc(x.id)}')" class="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-200 transition">📅 ${isBn ? 'আজ রক্ত দিয়েছি' : 'Mark Donated Today'}</button>
            <button type="button" onclick="Services.deleteMyDonor('${esc(x.id)}')" class="px-2.5 py-1 rounded-lg bg-red-100 dark:bg-red-950/60 text-civic-crimson dark:text-red-300 text-[11px] font-bold hover:bg-red-200 transition">🗑️ ${isBn ? 'নিজের নাম মুছুন' : 'Delete My Listing'}</button>
          </div>` : ''}
      </div>`;
    }).join('') : `<p class="text-sm text-slate-500 py-6 text-center">${isBn ? 'এই ফিল্টারে কোনো রক্তদাতা পাওয়া যায়নি।' : 'No blood donors matched.'}</p>`;

    // Render hospital fees table
    const hBody = document.getElementById('hospitalFeesBody');
    if (hBody) {
      hBody.innerHTML = NBData.HOSPITAL_FEES.map(row => `
        <tr>
          <td class="p-3 font-semibold">${esc(row.test)}</td>
          <td class="p-3 font-mono font-bold text-civic-primary dark:text-emerald-400">${esc(window.tDyn ? tDyn(row.fee) : row.fee)}</td>
          <td class="p-3 text-slate-600 dark:text-slate-400">${esc(row.hospitals)}</td>
        </tr>`).join('');
    }
  },

  copyDonorPhone(phone) {
    const isBn = Store.state.lang === 'bn';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phone).then(() => {
        App.toast(isBn ? `📋 নম্বর কপি হয়েছে: ${phone}` : `📋 Copied: ${phone}`);
      }).catch(() => {});
    }
  },

  async markDonatedToday(donorId) {
    const isBn = Store.state.lang === 'bn';
    const today = new Date().toISOString().split('T')[0];
    await Store.updateDonorLastDate(donorId, today);
    this.renderBloodDonors();
    App.toast(isBn ? '🩸 রক্তদানের তারিখ আজকে আপডেট হয়েছে! ৯০ দিন পর আবার প্রস্তুত দেখাবে।' : '🩸 Updated last donation date to today!');
  },

  async deleteMyDonor(donorId) {
    const isBn = Store.state.lang === 'bn';
    const ok = confirm(isBn ? 'আপনি কি রক্তদাতার তালিকা থেকে আপনার নাম মুছে ফেলতে চান?' : 'Remove your name from the blood donor directory?');
    if (!ok) return;
    await Store.deleteDonor(donorId);
    this.renderBloodDonors();
    App.toast(isBn ? '🗑️ রক্তদাতার তালিকা থেকে আপনার নাম মুছে ফেলা হয়েছে।' : '🗑️ Your donor listing has been deleted.');
  },

  async registerDonor() {
    Validator.clear(['errDonorName', 'errDonorPhone']);
    const isBn = Store.state.lang === 'bn';
    const me = Store.getCurrentUser();
    if (!me) {
      App.toast(isBn ? 'রক্তদাতা হিসেবে নিবন্ধনের জন্য আগে লগইন করুন।' : 'Please sign in to register as a donor.', 'warn');
      return App.openAuthModal('login');
    }
    const name = Validator.cleanText(document.getElementById('donorName').value, 80);
    const group = document.getElementById('donorGroup').value;
    const district = document.getElementById('donorDistrict').value;
    const area = Validator.cleanText(document.getElementById('donorArea')?.value || '', 80);
    const phone = Validator.normalizeBdPhone(document.getElementById('donorPhone').value);
    const lastDonated = document.getElementById('donorLastDate')?.value || '';

    if (name.length < 2) return Validator.showError('errDonorName', isBn ? 'সঠিক নাম লিখুন।' : 'Enter a valid name.');
    if (!Validator.isValidBdPhone(phone)) return Validator.showError('errDonorPhone', isBn ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (01XXXXXXXXX)।' : 'Enter a valid BD mobile number.');

    await Store.createDonor({ id: 'dn_' + Date.now(), name, group, district, area, phone, lastDonated, verified: false });
    document.getElementById('donorName').value = '';
    if (document.getElementById('donorArea')) document.getElementById('donorArea').value = '';
    document.getElementById('donorPhone').value = '';
    if (document.getElementById('donorLastDate')) document.getElementById('donorLastDate').value = '';
    Store.addActivity(`${name} ${group} রক্তদাতা হিসেবে নিবন্ধিত হয়েছেন (+১০০)।`, `${name} registered as a ${group} blood donor (+100 pts).`);
    Store.awardPoints(100, 'blood');
    this.renderBloodDonors();
    App.toast(isBn ? 'রক্তদাতা নিবন্ধন সম্পন্ন হয়েছে (+১০০ পয়েন্ট)!' : 'Donor registered (+100 pts)!');
  },

  // --- GOVT FEES (Realistic Breakdown + Saved Checklist + Report Overcharging) ---
  toggleFeeDocCheck(key, checked) {
    if (!Store.state.feeChecks || typeof Store.state.feeChecks !== 'object') Store.state.feeChecks = {};
    Store.state.feeChecks[key] = Boolean(checked);
    Store.save();
    this.renderGovtFees();
  },

  reportFeeOvercharge(serviceTitle) {
    const isBn = Store.state.lang === 'bn';
    App.switchTab('complaints');
    const catEl = document.getElementById('compCategory');
    const descEl = document.getElementById('compDesc');
    if (catEl) catEl.value = 'corruption';
    if (descEl) {
      descEl.value = isBn
        ? `${serviceTitle} সেবার জন্য নির্ধারিত সরকারি ফির বাইরে অতিরিক্ত টাকা/ঘুষ দাবি করা হয়েছে।`
        : `Overcharging / bribe was demanded beyond the official government fee for ${serviceTitle}.`;
    }
    this.analyzeComplaintEmergency();
    App.toast(isBn ? '⚖️ অভিযোগ ফর্ম প্রস্তুত হয়েছে!' : '⚖️ Complaint form pre-filled!');
  },

  renderGovtFees() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const box = document.getElementById('govtFeesGrid');
    if (!box) return;

    const q = (document.getElementById('feeSearchInput')?.value || '').toLowerCase().trim();
    const cat = document.getElementById('feeCatFilter')?.value || 'ALL';
    const checks = Store.state.feeChecks || {};

    const list = NBData.GOVT_FEES.filter(it => {
      const matchCat = cat === 'ALL' || it.cat === cat;
      const hay = `${it.titleBn} ${it.titleEn} ${it.tiersBn} ${it.tiersEn} ${it.helpline}`.toLowerCase();
      return matchCat && (!q || hay.includes(q));
    });

    if (!list.length) {
      box.innerHTML = `<p class="col-span-full text-sm text-slate-500 text-center py-8">${isBn ? 'কোনো সরকারি সেবা পাওয়া যায়নি।' : 'No matching government services found.'}</p>`;
      return;
    }

    box.innerHTML = list.map(it => {
      const docs = isBn ? it.docsBn : it.docsEn;
      const doneCount = docs.filter((_, idx) => Boolean(checks[`${it.id}_${idx}`])).length;
      const allReady = doneCount === docs.length && docs.length > 0;
      const title = isBn ? it.titleBn : it.titleEn;
      const safeTitleArg = title.replace(/'/g, "\\'");

      return `
      <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border ${allReady ? 'border-emerald-400 dark:border-emerald-700' : 'border-slate-200 dark:border-slate-800'} shadow-card flex flex-col justify-between gap-3 text-sm">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-bold text-base flex items-center gap-2"><span>${it.icon || '🪪'}</span><span>${esc(title)}</span></h3>
            <span class="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 font-mono font-bold text-xs shrink-0">${esc(isBn ? it.feeBn : it.feeEn)}</span>
          </div>

          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1 text-xs">
            <p class="font-semibold text-slate-700 dark:text-slate-200">💰 ${esc(isBn ? it.tiersBn : it.tiersEn)}</p>
            <p class="text-slate-500 dark:text-slate-400">⏱️ ${isBn ? 'সময়সীমা:' : 'Processing:'} <strong>${esc(isBn ? it.timeBn : it.timeEn)}</strong></p>
            <p class="text-slate-500 dark:text-slate-400">💳 ${isBn ? 'পেমেন্ট:' : 'Payment:'} ${esc(isBn ? it.paymentBn : it.paymentEn)}</p>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-slate-600 dark:text-slate-400">${isBn ? 'প্রয়োজনীয় কাগজপত্র' : 'Required Documents'}</span>
              <span class="${allReady ? 'text-civic-primary dark:text-emerald-400' : 'text-slate-500'}">${allReady ? (isBn ? '✅ সব কাগজ প্রস্তুত!' : '✅ All Ready!') : `${doneCount}/${docs.length}`}</span>
            </div>
            <div class="space-y-1.5">
              ${docs.map((d, idx) => {
                const k = `${it.id}_${idx}`;
                const checked = Boolean(checks[k]);
                return `<label class="flex items-start gap-2 cursor-pointer text-xs sm:text-sm ${checked ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}"><input type="checkbox" ${checked ? 'checked' : ''} onchange="Services.toggleFeeDocCheck('${k}', this.checked)" class="accent-[#047857] w-4 h-4 mt-0.5 rounded shrink-0" /><span>${esc(d)}</span></label>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <a href="${Validator.safeUrl(it.portal)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold transition">${isBn ? 'পোর্টাল ↗' : 'Portal ↗'}</a>
            <a href="${Validator.safeUrl('tel:' + it.helpline)}" class="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-slate-700 dark:text-slate-200 text-xs font-mono font-bold transition">📞 ${esc(it.helpline)}</a>
          </div>
          <button type="button" onclick="Services.reportFeeOvercharge('${safeTitleArg}')" class="text-[11px] font-bold text-civic-crimson hover:underline">🚨 ${isBn ? 'অতিরিক্ত টাকা চাইলে রিপোর্ট' : 'Report Overcharge'}</button>
        </div>
      </div>`;
    }).join('');
  },

  // --- POLICE GD, LAND, RENT, BRTA & GPS SOS ---
  generateGd() {
    const type = document.getElementById('gdType').value;
    const thana = Validator.cleanText(document.getElementById('gdThana').value, 80) || 'মডেল থানা';
    const name = Validator.cleanText(document.getElementById('gdName').value, 80) || Store.getCurrentUser()?.name || 'নাগরিক';
    const details = Validator.cleanText(document.getElementById('gdDetails').value, 1000) || 'বিস্তারিত বিবরণ';
    const isBn = Store.state.lang === 'bn';

    const subjectMap = {
      phone: isBn ? 'মোবাইল ফোন হারানো সংক্রান্ত সাধারণ ডায়েরি (জিডি)' : 'General Diary (GD) Regarding Lost Mobile Phone',
      nid: isBn ? 'গুরুত্বপূর্ণ কাগজপত্র (NID/সনদ) হারানো সংক্রান্ত জিডি' : 'General Diary (GD) Regarding Lost NID/Documents',
      threat: isBn ? 'নিরাপত্তা ও হুমকি সংক্রান্ত সাধারণ ডায়েরি (জিডি)' : 'General Diary (GD) Regarding Personal Safety Threat'
    };

    document.getElementById('gdDraftArea').value = isBn
      ? `বরাবর,\nঅফিসার ইনচার্জ (ওসি),\n${thana}\n\nবিষয়: ${subjectMap[type]}।\n\nমহোদয়,\nবিনীত নিবেদন এই যে, আমি ${name}। নিম্নবর্ণিত ঘটনাটি আপনার থানায় সাধারণ ডায়েরি (জিডি) হিসেবে লিপিবদ্ধ করার অনুরোধ করছি:\n"${details}"\n\nঅতএব, বিষয়টি ভবিষ্যৎ নিরাপত্তার স্বার্থে জিডিভুক্ত করে প্রয়োজনীয় ব্যবস্থা গ্রহণের অনুরোধ জানাচ্ছি।\n\nবিনীত,\n${name}`
      : `To,\nOfficer-in-Charge (OC),\n${thana}\n\nSubject: ${subjectMap[type]}.\n\nSir,\nI, ${name}, respectfully request you to record the following incident as a General Diary (GD) at your police station:\n"${details}"\n\nKindly register this GD for future legal reference and necessary action.\n\nSincerely,\n${name}`;
    document.getElementById('gdOutputBox').classList.remove('hidden');
  },

  convertLand() {
    const val = parseFloat(document.getElementById('landVal')?.value) || 0;
    const unit = document.getElementById('landUnit')?.value || 'shotok';
    let sqft = val;
    if (unit === 'shotok') sqft = val * 435.6;
    if (unit === 'katha') sqft = val * 720;
    if (unit === 'bigha') sqft = val * 14400;

    document.getElementById('resShotok').textContent = (sqft / 435.6).toFixed(2);
    document.getElementById('resKatha').textContent = (sqft / 720).toFixed(2);
    document.getElementById('resBigha').textContent = (sqft / 14400).toFixed(3);
    document.getElementById('resSqft').textContent = sqft.toFixed(2);
  },

  generateRentAgreement() {
    const l = Validator.cleanText(document.getElementById('rentLandlord').value, 80) || 'বাড়িওয়ালা';
    const t = Validator.cleanText(document.getElementById('rentTenant').value, 80) || 'ভাড়াটিয়া';
    const r = document.getElementById('rentAmount').value || '15000';
    const a = document.getElementById('rentAdvance').value || '30000';
    const isBn = Store.state.lang === 'bn';

    document.getElementById('rentDraftArea').value = isBn
      ? `বাড়িভাড়া চুক্তিপত্র\n\nপ্রথম পক্ষ (বাড়িওয়ালা): ${l}\nদ্বিতীয় পক্ষ (ভাড়াটিয়া): ${t}\n\nশর্তাবলী:\n১. মাসিক বাড়িভাড়া ৳${r} নির্ধারিত হলো, যা প্রতি মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য।\n২. অগ্রিম জামানত বাবদ ৳${a} জমা রাখা হলো, যা বাসা ছাড়ার সময় সমন্বয়যোগ্য।\n৩. বাসা ছাড়ার অন্তত ২ মাস পূর্বে উভয় পক্ষকে লিখিত নোটিশ দিতে হবে।\n\nস্বাক্ষর (বাড়িওয়ালা): __________   স্বাক্ষর (ভাড়াটিয়া): __________`
      : `HOUSE RENT AGREEMENT\n\nLandlord (1st Party): ${l}\nTenant (2nd Party): ${t}\n\nTerms:\n1. Monthly rent is fixed at BDT ${r}, payable by the 10th of each month.\n2. Security advance of BDT ${a} is refundable/adjustable upon vacating.\n3. Both parties agree to provide 2 months' prior written notice before termination.\n\nLandlord Signature: __________   Tenant Signature: __________`;
    document.getElementById('rentOutputBox').classList.remove('hidden');
  },

  BD_PLACES: {
    // Dhaka Metro & Suburbs
    'ঢাকা': { en: 'Dhaka', aliases: 'dhaka dhk', lat: 23.8103, lng: 90.4125, metro: true },
    'মিরপুর-১০': { en: 'Mirpur-10', aliases: 'mirpur 10 mirpur10', lat: 23.8069, lng: 90.3687, metro: true },
    'মিরপুর-১': { en: 'Mirpur-1', aliases: 'mirpur 1 mirpur1', lat: 23.7956, lng: 90.3537, metro: true },
    'মিরপুর-১২': { en: 'Mirpur-12', aliases: 'mirpur 12 mirpur12 pallabi', lat: 23.8283, lng: 90.3642, metro: true },
    'ফার্মগেট': { en: 'Farmgate', aliases: 'farmgate farm gate', lat: 23.7561, lng: 90.3872, metro: true },
    'শাহবাগ': { en: 'Shahbagh', aliases: 'shahbag shahbagh du', lat: 23.7389, lng: 90.3958, metro: true },
    'গুলিস্তান': { en: 'Gulistan', aliases: 'gulistan', lat: 23.7250, lng: 90.4119, metro: true },
    'মতিঝিল': { en: 'Motijheel', aliases: 'motijheel motijhil', lat: 23.7330, lng: 90.4172, metro: true },
    'উত্তরা': { en: 'Uttara', aliases: 'uttara abdullahpur azampur', lat: 23.8759, lng: 90.3795, metro: true },
    'এয়ারপোর্ট': { en: 'Airport', aliases: 'airport bimanbondor', lat: 23.8513, lng: 90.4080, metro: true },
    'মহাখালী': { en: 'Mohakhali', aliases: 'mohakhali', lat: 23.7776, lng: 90.4054, metro: true },
    'গুলশান': { en: 'Gulshan', aliases: 'gulshan', lat: 23.7925, lng: 90.4078, metro: true },
    'বনানী': { en: 'Banani', aliases: 'banani', lat: 23.7937, lng: 90.4066, metro: true },
    'বাড্ডা': { en: 'Badda', aliases: 'badda rampura', lat: 23.7805, lng: 90.4267, metro: true },
    'রামপুরা': { en: 'Rampura', aliases: 'rampura banasree', lat: 23.7612, lng: 90.4208, metro: true },
    'ধানমন্ডি': { en: 'Dhanmondi', aliases: 'dhanmondi dmd science lab', lat: 23.7461, lng: 90.3742, metro: true },
    'মোহাম্মদপুর': { en: 'Mohammadpur', aliases: 'mohammadpur mdpur', lat: 23.7662, lng: 90.3589, metro: true },
    'গাবতলী': { en: 'Gabtoli', aliases: 'gabtoli gabtali', lat: 23.7837, lng: 90.3442, metro: true },
    'সায়দাবাদ': { en: 'Sayedabad', aliases: 'sayedabad saidabad', lat: 23.7161, lng: 90.4292, metro: true },
    'যাত্রাবাড়ী': { en: 'Jatrabari', aliases: 'jatrabari', lat: 23.7104, lng: 90.4349, metro: true },
    'সাভার': { en: 'Savar', aliases: 'savar hemayetpur', lat: 23.8583, lng: 90.2667, metro: true },
    'আশুলিয়া': { en: 'Ashulia', aliases: 'ashulia baipail zirani', lat: 23.8975, lng: 90.3210, metro: true },
    'গাজীপুর': { en: 'Gazipur', aliases: 'gazipur tongi joydebpur', lat: 23.9999, lng: 90.4203, metro: false },
    'নারায়ণগঞ্জ': { en: 'Narayanganj', aliases: 'narayanganj chashara', lat: 23.6238, lng: 90.5000, metro: false },
    // Major Bangladesh Districts (All Divisions)
    'চট্টগ্রাম': { en: 'Chattogram', aliases: 'chattogram chittagong ctg', lat: 22.3569, lng: 91.7832, metro: false },
    'কক্সবাজার': { en: "Cox's Bazar", aliases: 'cox coxs bazar coxsbazar', lat: 21.4272, lng: 92.0058, metro: false },
    'সিলেট': { en: 'Sylhet', aliases: 'sylhet', lat: 24.8949, lng: 91.8687, metro: false },
    'রাজশাহী': { en: 'Rajshahi', aliases: 'rajshahi raj', lat: 24.3745, lng: 88.6042, metro: false },
    'খুলনা': { en: 'Khulna', aliases: 'khulna', lat: 22.8456, lng: 89.5403, metro: false },
    'বরিশাল': { en: 'Barishal', aliases: 'barishal barisal', lat: 22.7010, lng: 90.3535, metro: false },
    'রংপুর': { en: 'Rangpur', aliases: 'rangpur', lat: 25.7439, lng: 89.2752, metro: false },
    'ময়মনসিংহ': { en: 'Mymensingh', aliases: 'mymensingh', lat: 24.7471, lng: 90.4203, metro: false },
    'কুমিল্লা': { en: 'Cumilla', aliases: 'cumilla comilla', lat: 23.4607, lng: 91.1809, metro: false },
    'নোয়াখালী': { en: 'Noakhali', aliases: 'noakhali maijdee sonaimuri', lat: 22.8696, lng: 91.0994, metro: false },
    'ফেনী': { en: 'Feni', aliases: 'feni', lat: 23.0159, lng: 91.3976, metro: false },
    'বগুড়া': { en: 'Bogura', aliases: 'bogura bogra', lat: 24.8465, lng: 89.3773, metro: false },
    'যশোর': { en: 'Jashore', aliases: 'jashore jessore', lat: 23.1634, lng: 89.2182, metro: false },
    'দিনাজপুর': { en: 'Dinajpur', aliases: 'dinajpur', lat: 25.6279, lng: 88.6332, metro: false },
    'টাঙ্গাইল': { en: 'Tangail', aliases: 'tangail', lat: 24.2513, lng: 89.9167, metro: false },
    'ফরিদপুর': { en: 'Faridpur', aliases: 'faridpur', lat: 23.6070, lng: 89.8429, metro: false },
    'পাবনা': { en: 'Pabna', aliases: 'pabna', lat: 24.0064, lng: 89.2372, metro: false },
    'নরসিংদী': { en: 'Narsingdi', aliases: 'narsingdi', lat: 23.9322, lng: 90.7151, metro: false },
    'কিশোরগঞ্জ': { en: 'Kishoreganj', aliases: 'kishoreganj', lat: 24.4449, lng: 90.7766, metro: false },
    'ব্রাহ্মণবাড়িয়া': { en: 'Brahmanbaria', aliases: 'brahmanbaria bbaria', lat: 23.9571, lng: 91.1119, metro: false },
    'চাঁদপুর': { en: 'Chandpur', aliases: 'chandpur', lat: 23.2333, lng: 90.6713, metro: false },
    'কুষ্টিয়া': { en: 'Kushtia', aliases: 'kushtia', lat: 23.9013, lng: 89.1205, metro: false },
    'সাতক্ষীরা': { en: 'Satkhira', aliases: 'satkhira', lat: 22.7185, lng: 89.0705, metro: false },
    'সিরাজগঞ্জ': { en: 'Sirajganj', aliases: 'sirajganj', lat: 24.4534, lng: 89.7007, metro: false },
    'হবিগঞ্জ': { en: 'Habiganj', aliases: 'habiganj', lat: 24.3740, lng: 91.4155, metro: false },
    'মৌলভীবাজার': { en: 'Moulvibazar', aliases: 'moulvibazar srimangal', lat: 24.4829, lng: 91.7774, metro: false },
    'পটুয়াখালী': { en: 'Patuakhali', aliases: 'patuakhali kuakata', lat: 22.3596, lng: 90.3299, metro: false },
    'জামালপুর': { en: 'Jamalpur', aliases: 'jamalpur', lat: 24.9375, lng: 89.9378, metro: false }
  },

  initBrtaPlacesDatalist() {
    // Replaced native datalist with instant bilingual custom autocomplete
  },

  findBdPlace(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return null;
    if (this.BD_PLACES[raw.trim()]) return { key: raw.trim(), ...this.BD_PLACES[raw.trim()] };
    for (const [bn, info] of Object.entries(this.BD_PLACES)) {
      if (bn.toLowerCase() === q || info.en.toLowerCase() === q) return { key: bn, ...info };
      if (info.aliases.split(' ').includes(q)) return { key: bn, ...info };
    }
    return null;
  },

  openPlaceSuggest(which) {
    const inp = document.getElementById(which === 'from' ? 'brtaFrom' : 'brtaTo');
    const box = document.getElementById(which === 'from' ? 'brtaFromSuggest' : 'brtaToSuggest');
    if (!inp || !box) return;

    const q = (inp.value || '').trim().toLowerCase();
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;

    const entries = Object.entries(this.BD_PLACES).filter(([bn, info]) => {
      if (!q) return true;
      return bn.toLowerCase().includes(q) ||
        info.en.toLowerCase().includes(q) ||
        info.aliases.toLowerCase().includes(q);
    }).slice(0, 10);

    if (!entries.length) {
      box.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-slate-500">${isBn ? 'নিজের মতো জায়গার নাম ও দূরত্ব (কি.মি.) লিখে যাচাই করুন।' : 'Custom place — enter distance (km) below to calculate.'}</div>`;
    } else {
      box.innerHTML = entries.map(([bn, info]) => {
        const display = isBn ? `${bn} (${info.en})` : `${info.en} (${bn})`;
        const valToSet = isBn ? bn : info.en;
        const safeVal = valToSet.replace(/'/g, "\'");
        const tag = info.metro
          ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 font-bold">${isBn ? 'মহানগর' : 'Metro'}</span>`
          : `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">${isBn ? 'জেলা' : 'District'}</span>`;
        return `<button type="button" onmousedown="Services.pickPlaceSuggest('${which}', '${safeVal}')" class="w-full text-left px-3.5 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold transition"><span>${esc(display)}</span>${tag}</button>`;
      }).join('');
    }
    box.classList.remove('hidden');
  },

  closePlaceSuggest(which) {
    const box = document.getElementById(which === 'from' ? 'brtaFromSuggest' : 'brtaToSuggest');
    if (box) box.classList.add('hidden');
  },

  pickPlaceSuggest(which, value) {
    const inp = document.getElementById(which === 'from' ? 'brtaFrom' : 'brtaTo');
    if (inp) inp.value = value;
    this.closePlaceSuggest(which);
    this.onRoutePlaceInput();
  },

  setQuickRoute(from, to) {
    const fEl = document.getElementById('brtaFrom');
    const tEl = document.getElementById('brtaTo');
    if (fEl) fEl.value = from;
    if (tEl) tEl.value = to;
    this.closePlaceSuggest('from');
    this.closePlaceSuggest('to');
    this.onRoutePlaceInput();
  },

  swapBrtaRoute() {
    const fEl = document.getElementById('brtaFrom');
    const tEl = document.getElementById('brtaTo');
    if (!fEl || !tEl) return;
    const tmp = fEl.value;
    fEl.value = tEl.value;
    tEl.value = tmp;
    this.onRoutePlaceInput();
  },

  onRoutePlaceInput(which = null) {
    if (which) this.openPlaceSuggest(which);
    const from = (document.getElementById('brtaFrom')?.value || '').trim();
    const to = (document.getElementById('brtaTo')?.value || '').trim();
    const p1 = this.findBdPlace(from);
    const p2 = this.findBdPlace(to);

    if (p1 && p2 && p1.key !== p2.key) {
      const straightKm = this.haversine(p1.lat, p1.lng, p2.lat, p2.lng) / 1000;
      const roadFactor = (p1.metro && p2.metro) ? 1.28 : 1.24;
      const estKm = Math.max(2, Math.round(straightKm * roadFactor));
      const kmEl = document.getElementById('brtaKm');
      const cityEl = document.getElementById('brtaCity');
      if (kmEl) kmEl.value = estKm;
      if (cityEl) cityEl.value = (p1.metro && p2.metro) ? '2.42' : '2.12';
    }
    this.calcBrtaFare();
  },

  reportBusOvercharge(official, charged, diff, km) {
    const isBn = Store.state.lang === 'bn';
    const from = (document.getElementById('brtaFrom')?.value || '').trim();
    const to = (document.getElementById('brtaTo')?.value || '').trim();
    const routeName = (from && to) ? `${from} → ${to}` : `${km} কি.মি. রুট`;
    App.switchTab('complaints');
    const catEl = document.getElementById('compCategory');
    const descEl = document.getElementById('compDesc');
    if (catEl) catEl.value = 'consumer';
    if (descEl) {
      descEl.value = isBn
        ? `${routeName} (${km} কি.মি.) এ BRTA নির্ধারিত ভাড়া ৳${official} হলেও আমার কাছ থেকে ৳${charged} (৳${diff} অতিরিক্ত) আদায় করা হয়েছে।`
        : `Overcharged on ${routeName} (${km} km): Official BRTA fare is BDT ${official}, but BDT ${charged} (BDT ${diff} extra) was collected.`;
    }
    this.analyzeComplaintEmergency();
    App.toast(isBn ? '📝 অতিরিক্ত বাস ভাড়ার অভিযোগ ফর্ম প্রস্তুত হয়েছে!' : '📝 Overcharge complaint form pre-filled!');
  },

  calcBrtaFare() {
    this.initBrtaPlacesDatalist();
    const rate = parseFloat(document.getElementById('brtaCity')?.value) || 2.42;
    const km = Math.max(0, parseFloat(document.getElementById('brtaKm')?.value) || 0);
    const charged = Math.max(0, parseFloat(document.getElementById('brtaCharged')?.value) || 0);
    const halfPass = Boolean(document.getElementById('brtaHalfPass')?.checked);
    const from = (document.getElementById('brtaFrom')?.value || '').trim();
    const to = (document.getElementById('brtaTo')?.value || '').trim();
    const minFare = rate === 2.32 ? 8 : 10;

    let official = Math.max(minFare, Math.round(km * rate));
    if (halfPass) official = Math.max(10, Math.round(official * 0.5));
    const diff = charged - official;
    const isBn = Store.state.lang === 'bn';

    const pill = document.getElementById('brtaRouteTypePill');
    if (pill) {
      pill.textContent = rate === 2.12
        ? (isBn ? '🛣️ দূরপাল্লার রুট' : '🛣️ Inter-District')
        : (isBn ? '🏙️ মহানগর রুট' : '🏙️ Metro Route');
    }

    const sosInp = document.getElementById('sosContact');
    if (sosInp && !sosInp.value && Store.state.trustedSosContact) {
      sosInp.value = Store.state.trustedSosContact;
    }

    const routeLabel = (from && to) ? `${Validator.escapeHtml(from)} → ${Validator.escapeHtml(to)}` : (isBn ? 'নির্বাচিত রুট' : 'Selected Route');
    const box = document.getElementById('brtaResultBox');
    if (!box) return;
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <p class="text-xs text-slate-500 font-semibold">${routeLabel} · <span class="font-mono">${km} ${isBn ? 'কি.মি.' : 'km'}</span></p>
          <p class="font-bold text-sm mt-0.5">${isBn ? 'BRTA নির্ধারিত আনুষ্ঠানিক ভাড়া' : 'BRTA Official Fare'}${halfPass ? (isBn ? ' (হাফ পাস)' : ' (Half Pass)') : ''}</p>
        </div>
        <span class="font-mono text-2xl font-extrabold text-civic-primary dark:text-emerald-400">৳${official}</span>
      </div>
      <p class="text-xs sm:text-sm ${diff > 0 ? 'text-civic-crimson font-bold' : 'text-civic-primary font-semibold'}">
        ${diff > 0
          ? (isBn ? `⚠️ আপনার থেকে ৳${diff} বেশি নেওয়া হয়েছে! ভোক্তা অধিকার (১৬১২১) বা BRTA (১৬১০৭)-তে অভিযোগ করতে পারেন।` : `⚠️ Overcharged by BDT ${diff}! Report to DNCRP (16121) or BRTA (16107).`)
          : (isBn ? '✅ ভাড়া সরকারি নির্ধারিত সীমার মধ্যেই আছে।' : '✅ Fare is within the official BRTA limit.')}
      </p>
      ${diff > 0 ? `
        <div class="pt-1 flex flex-wrap items-center gap-2">
          <button type="button" onclick="Services.reportBusOvercharge(${official}, ${charged}, ${diff}, ${km})" class="px-3 py-1.5 rounded-lg bg-civic-crimson hover:bg-red-800 text-white text-xs font-bold transition">📝 ${isBn ? 'অভিযোগ ফর্মে রিপোর্ট করুন' : 'Report in Complaint Form'}</button>
          <a href="tel:16107" class="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-mono font-bold">📞 BRTA 16107</a>
          <a href="tel:16121" class="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-mono font-bold">📞 16121</a>
        </div>` : ''}`;
  },

  saveTrustedSosContact() {
    const isBn = Store.state.lang === 'bn';
    const raw = (document.getElementById('sosContact')?.value || '').trim();
    const num = Validator.normalizeBdPhone(raw);
    if (!Validator.isValidBdPhone(num)) {
      return App.toast(isBn ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (01XXXXXXXXX)।' : 'Enter a valid BD mobile number (01XXXXXXXXX).', 'warn');
    }
    Store.state.trustedSosContact = num;
    Store.save();
    document.getElementById('sosContact').value = num;
    App.toast(isBn ? `💾 জরুরি কন্টাক্ট সেভ হয়েছে: ${num}` : `💾 Trusted SOS contact saved: ${num}`);
  },

  sendSosLocation(channel = 'sms') {
    const isBn = Store.state.lang === 'bn';
    const rawContact = (document.getElementById('sosContact')?.value || Store.state.trustedSosContact || '').trim();
    const num = Validator.normalizeBdPhone(rawContact) || '999';
    const vehicle = Validator.cleanText(document.getElementById('sosVehicleNote')?.value || '', 120);

    const dispatch = (locStr) => {
      const msg = isBn
        ? `🚨 জরুরি সাহায্য প্রয়োজন (SOS)!${vehicle ? `
🚌 গাড়ি/তথ্য: ${vehicle}` : ''}
📍 আমার লাইভ লোকেশন: ${locStr}`
        : `🚨 SOS EMERGENCY! I need immediate help.${vehicle ? `
🚌 Vehicle: ${vehicle}` : ''}
📍 Live Location: ${locStr}`;

      if (channel === 'whatsapp') {
        const waNum = Validator.isValidBdPhone(num) ? '88' + num : '';
        const url = waNum
          ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`
          : `https://wa.me/?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      } else if (channel === 'copy') {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(msg).then(() => {
            App.toast(isBn ? '📋 লাইভ GPS লোকেশন মেসেজ কপি হয়েছে!' : '📋 Live GPS SOS message copied!');
          }).catch(() => {});
        }
      } else {
        window.location.href = `sms:${num}?body=${encodeURIComponent(msg)}`;
      }
    };

    if (navigator.geolocation) {
      App.toast(isBn ? '📍 লাইভ GPS লোকেশন নেওয়া হচ্ছে...' : '📍 Fetching live GPS...');
      navigator.geolocation.getCurrentPosition(
        (pos) => dispatch(`https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`),
        () => dispatch('Bangladesh (GPS unavailable)'),
        { enableHighAccuracy: true, timeout: 7000 }
      );
    } else {
      dispatch('Bangladesh');
    }
  },

  saveProfileSettings() {
    const u = Store.getCurrentUser();
    if (!u) return;
    u.name = Validator.cleanText(document.getElementById('editProfName').value, 80) || u.name;
    u.district = document.getElementById('editProfDistrict').value;
    u.bloodGroup = document.getElementById('editProfBlood').value;
    u.activeDonor = document.getElementById('editProfDonor').checked;
    if (window.IS_FIREBASE_CONFIGURED && window.fbAuth?.currentUser) {
      window.fbAuth.currentUser.updateProfile({ displayName: u.name }).catch(() => {});
    }
    Store.save();
    Store.syncUserLeaderboard(u);
    App.updateHeaderUserUI();
    App.renderProfile();
    this.renderLeaderboard();
    App.toast(Store.state.lang === 'bn' ? 'প্রোফাইল হালনাগাদ হয়েছে।' : 'Profile updated.');
  },


  // --- MARKET PRICE VERIFIER & SYNDICATE REPORT (TCB / DNCRP 16121) ---
  renderMarketPrices() {
    const isBn = Store.state.lang === 'bn';
    const esc = Validator.escapeHtml;
    const grid = document.getElementById('marketPriceGrid');
    const sel = document.getElementById('marketItemSelect');
    const list = NBData.MARKET_PRICES || [];

    if (sel && sel.options.length !== list.length) {
      sel.innerHTML = list.map(it =>
        `<option value="${esc(it.id)}">${esc(isBn ? it.nameBn : it.nameEn)} (৳${it.minPrice}–৳${it.maxPrice})</option>`
      ).join('');
    } else if (sel) {
      const cur = sel.value;
      sel.innerHTML = list.map(it =>
        `<option value="${esc(it.id)}" ${it.id === cur ? 'selected' : ''}>${esc(isBn ? it.nameBn : it.nameEn)} (৳${it.minPrice}–৳${it.maxPrice})</option>`
      ).join('');
    }

    if (grid) {
      grid.innerHTML = list.map(it => `
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <p class="font-bold text-sm text-slate-900 dark:text-slate-100">${esc(isBn ? it.nameBn : it.nameEn)}</p>
            <p class="text-xs text-slate-500">${isBn ? 'সরকারি / TCB নির্ধারিত দর' : 'Official / TCB Reference Price'}</p>
          </div>
          <div class="text-right shrink-0">
            <span class="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-civic-primary dark:text-emerald-300 font-mono font-bold text-xs">৳${it.minPrice} – ৳${it.maxPrice}</span>
            <button type="button" onclick="Services.quickSelectMarketItem('${esc(it.id)}')" class="block mt-1 ml-auto text-[11px] font-bold text-civic-crimson hover:underline">${isBn ? 'বেশি দাম? রিপোর্ট →' : 'Overcharged? Report →'}</button>
          </div>
        </div>`).join('');
    }
    this.checkMarketOvercharge();
  },

  quickSelectMarketItem(itemId) {
    const sel = document.getElementById('marketItemSelect');
    const inp = document.getElementById('marketAskedPrice');
    if (sel) sel.value = itemId;
    this.checkMarketOvercharge();
    if (inp) {
      inp.focus();
      inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  },

  checkMarketOvercharge() {
    const isBn = Store.state.lang === 'bn';
    const itemId = document.getElementById('marketItemSelect')?.value;
    const asked = parseFloat(document.getElementById('marketAskedPrice')?.value) || 0;
    const out = document.getElementById('marketCheckOutput');
    if (!out) return;
    const item = (NBData.MARKET_PRICES || []).find(x => x.id === itemId) || NBData.MARKET_PRICES[0];
    if (!item) return;

    if (!asked) {
      out.innerHTML = `<p class="text-xs text-slate-500">${isBn ? `নির্ধারিত সরকারি দর: <strong>৳${item.minPrice} – ৳${item.maxPrice}</strong>। দোকানে চাওয়া দাম লিখুন।` : `Official range: <strong>BDT ${item.minPrice} – ${item.maxPrice}</strong>. Enter the shop's asked price.`}</p>`;
      return;
    }

    const diff = asked - item.maxPrice;
    if (diff > 0) {
      out.innerHTML = `
        <div class="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1.5">
          <p class="text-sm font-extrabold text-civic-crimson dark:text-red-300">🚨 ${isBn ? `অতিরিক্ত দাম: ৳${diff} বেশি চাওয়া হচ্ছে!` : `Overcharged by BDT ${diff}!`}</p>
          <p class="text-xs text-slate-600 dark:text-slate-300">${isBn ? `TCB সর্বোচ্চ দর ৳${item.maxPrice}, কিন্তু দোকানি চেয়েছে ৳${asked}। ভোক্তা অধিকার আইন, ২০০৯ অনুযায়ী অভিযোগ প্রমাণিত হলে জরিমানার ২৫% আপনি পুরস্কার পাবেন।` : `TCB max price is BDT ${item.maxPrice}, shop asked BDT ${asked}. Under Consumer Rights Act 2009, you can report to DNCRP (16121).`}</p>
        </div>`;
    } else {
      out.innerHTML = `
        <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
          <p class="text-sm font-bold text-civic-primary dark:text-emerald-300">✅ ${isBn ? `দামটি নির্ধারিত সীমার (৳${item.minPrice}–৳${item.maxPrice}) মধ্যেই আছে।` : `Price is within the official TCB range (BDT ${item.minPrice}–${item.maxPrice}).`}</p>
        </div>`;
    }
  },

  reportMarketSyndicate() {
    const isBn = Store.state.lang === 'bn';
    const itemId = document.getElementById('marketItemSelect')?.value;
    const asked = document.getElementById('marketAskedPrice')?.value || '';
    const shop = Validator.cleanText(document.getElementById('marketShopName')?.value, 140) || (isBn ? 'স্থানীয় বাজার' : 'Local Market');
    const item = (NBData.MARKET_PRICES || []).find(x => x.id === itemId) || NBData.MARKET_PRICES[0];

    App.switchTab('complaints');
    const catEl = document.getElementById('compCategory');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');
    if (catEl) catEl.value = 'consumer';
    if (areaEl) areaEl.value = shop;
    if (descEl && item) {
      descEl.value = isBn
        ? `বাজার/দোকান: ${shop}। পণ্য: ${item.nameBn}। সরকারি/TCB নির্ধারিত সর্বোচ্চ দাম ৳${item.maxPrice}, কিন্তু দোকানি অতিরিক্ত দাম (৳${asked || item.maxPrice + 15}) দাবি করছে। ভোক্তা অধিকার (১৬১২১) অনুযায়ী দ্রুত ব্যবস্থা নেওয়ার অনুরোধ জানাচ্ছি।`
        : `Market/Shop: ${shop}. Item: ${item.nameEn}. Official TCB max price is BDT ${item.maxPrice}, but shop is overcharging (BDT ${asked || item.maxPrice + 15}). Requesting immediate DNCRP (16121) enforcement.`;
    }
    this.analyzeComplaintEmergency();
    App.toast(isBn ? '✨ ভোক্তা অধিকার (১৬১২১) অভিযোগ ফর্ম অটো-ফিল হয়েছে!' : '✨ DNCRP (16121) complaint form auto-filled!');
  },

  downloadText(filename, content) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    a.download = filename;
    a.click();
  },

  printText(content) {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<pre style="font-family:sans-serif;white-space:pre-wrap;padding:24px;line-height:1.7;font-size:16px">${Validator.escapeHtml(content)}</pre>`);
    w.document.close();
    w.print();
  }
};
