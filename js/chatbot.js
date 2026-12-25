/* =========================================================
   BONDHU AI — FLOATING MULTIMODAL CIVIC CHATBOT (v5.0)
   1. Chat-to-Auto-Fill Complaint (Bangla/Banglish -> 1-Click Form Fill)
   2. Bangla Voice Input (Web Speech API bn-BD / en-US)
   3. In-Chat Photo Emergency Check (Gemini Vision + Safety Tips)
   4. Live Complaint Tracking (NB-2026-...) & Govt Service Guide
   ========================================================= */
const Chatbot = {
  isOpen: false,
  isListening: false,
  recognition: null,
  pendingPhoto: null,
  lastDraft: null,
  lastEmergency: null,

  init() {
    this.injectWidget();
    this.addWelcomeMessage();
  },

  injectWidget() {
    if (document.getElementById('bondhuChatRoot')) return;
    const root = document.createElement('div');
    root.id = 'bondhuChatRoot';
    root.innerHTML = `
      <!-- Floating Launcher Button -->
      <button id="bondhuChatFab" onclick="Chatbot.toggle()" aria-label="Open Bondhu AI Assistant"
        class="fixed bottom-20 lg:bottom-6 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-civic-primary hover:bg-civic-dark text-white font-bold text-sm shadow-xl border-2 border-white/20 transition transform hover:scale-105">
        <span class="relative flex h-2.5 w-2.5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-200"></span>
        </span>
        <span>🤖</span>
        <span id="bondhuFabLabel">বন্ধু AI</span>
      </button>

      <!-- Chat Drawer / Panel -->
      <div id="bondhuChatPanel" class="hidden fixed bottom-24 lg:bottom-20 right-3 sm:right-5 z-50 w-[calc(100vw-1.5rem)] max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden" style="height:min(540px, 76vh);">
        <!-- Header -->
        <div class="px-4 py-3 bg-civic-primary text-white flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-lg">🤖</div>
            <div>
              <p id="bondhuHeaderTitle" class="font-extrabold text-sm leading-tight">বন্ধু AI (Bondhu AI)</p>
              <p id="bondhuHeaderSub" class="text-[11px] text-emerald-100 leading-tight">ভয়েস · ছবি · অটো-ফিল · ট্র্যাকিং</p>
            </div>
          </div>
          <button onclick="Chatbot.toggle()" class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-center">✕</button>
        </div>

        <!-- Quick Prompts -->
        <div id="bondhuQuickBar" class="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button onclick="Chatbot.sendQuick('মিরপুর ১০-এ মেইন রাস্তায় ম্যানহোলের ঢাকনা নেই, বড় বিপদ হতে পারে')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">🕳️ ম্যানহোল রিপোর্ট</button>
          <button onclick="Chatbot.sendQuick('ই-পাসপোর্ট ফি কত এবং কী কাগজ লাগে?')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">🪪 পাসপোর্ট ফি</button>
          <button onclick="Chatbot.sendQuick('NB-2026-4102 স্ট্যাটাস কী?')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">📦 ট্র্যাকিং চেক</button>
        </div>

        <!-- Messages -->
        <div id="bondhuMessages" class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs sm:text-sm bg-slate-50/50 dark:bg-slate-950/40"></div>

        <!-- Pending Photo Preview -->
        <div id="bondhuPhotoPreview" class="hidden px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-t border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2">
            <img id="bondhuPhotoThumb" src="" alt="Preview" class="w-10 h-10 rounded-lg object-cover border border-emerald-300" />
            <span class="text-xs font-semibold text-civic-primary dark:text-emerald-300">📷 ছবি সংযুক্ত হয়েছে</span>
          </div>
          <button onclick="Chatbot.clearPhoto()" class="text-xs font-bold text-civic-crimson px-2 py-1">✕</button>
        </div>

        <!-- Input Bar -->
        <form onsubmit="Chatbot.handleSend(event)" class="p-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 shrink-0">
          <label for="bondhuPhotoInput" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer text-base shrink-0" title="ছবি পাঠান (Emergency Check)">
            📷
            <input id="bondhuPhotoInput" type="file" accept="image/*" onchange="Chatbot.handlePhoto(event)" class="hidden" />
          </label>
          <button id="bondhuMicBtn" type="button" onclick="Chatbot.toggleVoice()" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-base shrink-0" title="বাংলা ভয়েস ইনপুট">🎤</button>
          <input id="bondhuInput" type="text" autocomplete="off" placeholder="বাংলা বা Banglish-এ লিখুন..." class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm" />
          <button id="bondhuSendBtn" type="submit" class="px-3.5 py-2 rounded-xl bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shrink-0">পাঠান</button>
        </form>
      </div>
    `;
    document.body.appendChild(root);
    this.syncLanguageUI();
  },

  syncLanguageUI() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('bondhuFabLabel', isBn ? 'বন্ধু AI' : 'Bondhu AI');
    set('bondhuHeaderSub', isBn ? 'ভয়েস · ছবি · অটো-ফিল · ট্র্যাকিং' : 'Voice · Photo · Auto-Fill · Tracking');
    set('bondhuSendBtn', isBn ? 'পাঠান' : 'Send');
    const inp = document.getElementById('bondhuInput');
    if (inp) inp.placeholder = isBn ? 'বাংলা বা Banglish-এ লিখুন...' : 'Type in English or Bangla...';
  },

  toggle() {
    this.isOpen = !this.isOpen;
    document.getElementById('bondhuChatPanel')?.classList.toggle('hidden', !this.isOpen);
    if (this.isOpen) {
      this.syncLanguageUI();
      setTimeout(() => document.getElementById('bondhuInput')?.focus(), 100);
    }
  },

  addWelcomeMessage() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    this.appendBotMessage(
      isBn
        ? 'আসসালামু আলাইকুম! আমি **বন্ধু AI**। আমাকে বাংলা/Banglish-এ বা 🎤 ভয়েসে যেকোনো নাগরিক সমস্যা বলুন, 📷 ছবি পাঠিয়ে জরুরি মাত্রা যাচাই করুন, অথবা `NB-2026-...` আইডি দিয়ে অভিযোগ ট্র্যাক করুন।'
        : 'Hello! I am **Bondhu AI**. Describe any civic issue (by text or 🎤 voice), send a 📷 photo for emergency triage, or enter a Tracking ID (`NB-2026-...`) to check status.'
    );
  },

  sendQuick(text) {
    const inp = document.getElementById('bondhuInput');
    if (inp) inp.value = text;
    this.handleSend(new Event('submit'));
  },

  // --- FEATURE 2: BANGLA / ENGLISH VOICE INPUT (Web Speech API) ---
  toggleVoice() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      return App.toast(isBn ? 'আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয় (Chrome ব্যবহার করুন)।' : 'Voice input not supported in this browser (use Chrome).', 'warn');
    }

    const micBtn = document.getElementById('bondhuMicBtn');
    if (this.isListening && this.recognition) {
      this.recognition.stop();
      return;
    }

    const rec = new SpeechRec();
    rec.lang = isBn ? 'bn-BD' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
      if (micBtn) {
        micBtn.className = 'w-9 h-9 rounded-xl bg-civic-crimson text-white animate-pulse flex items-center justify-center text-base shrink-0';
        micBtn.textContent = '⏹️';
      }
      App.toast(isBn ? '🎤 শুনছি... বাংলায় বলুন' : '🎤 Listening... Speak now');
    };

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      const inp = document.getElementById('bondhuInput');
      if (inp && transcript) {
        inp.value = (inp.value ? inp.value + ' ' : '') + transcript;
        inp.focus();
      }
    };

    rec.onerror = () => {
      App.toast(isBn ? 'ভয়েস শোনা যায়নি, আবার চেষ্টা করুন।' : 'Could not hear voice, please try again.', 'warn');
    };

    rec.onend = () => {
      this.isListening = false;
      if (micBtn) {
        micBtn.className = 'w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-base shrink-0';
        micBtn.textContent = '🎤';
      }
    };

    this.recognition = rec;
    rec.start();
  },

  // --- FEATURE 3: IN-CHAT PHOTO UPLOAD (Compressed 640px JPEG) ---
  handlePhoto(event) {
    const file = event.target?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 640;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        this.pendingPhoto = canvas.toDataURL('image/jpeg', 0.72);
        const thumb = document.getElementById('bondhuPhotoThumb');
        const wrap = document.getElementById('bondhuPhotoPreview');
        if (thumb) thumb.src = this.pendingPhoto;
        if (wrap) wrap.classList.remove('hidden');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  clearPhoto() {
    this.pendingPhoto = null;
    const inp = document.getElementById('bondhuPhotoInput');
    if (inp) inp.value = '';
    document.getElementById('bondhuPhotoPreview')?.classList.add('hidden');
  },

  // --- FEATURE 4: LIVE TRACKING ID LOOKUP ---
  async checkTrackingId(text) {
    const match = text.match(/NB-(?:CC-)?\d{4}-\d{4}/i);
    if (!match) return null;
    const tid = match[0].toUpperCase();
    const isBn = (Store.state?.lang || 'bn') === 'bn';

    let rec = (Store.state.complaints || []).find(c => String(c.id).toUpperCase() === tid)
      || (Store.state.cityTickets || []).find(t => String(t.id).toUpperCase() === tid);

    if (!rec && window.IS_FIREBASE_CONFIGURED && window.fbDb) {
      try {
        const col = tid.includes('-CC-') ? 'city_tickets' : 'complaints';
        const doc = await window.fbDb.collection(col).doc(tid).get();
        if (doc.exists) rec = { id: doc.id, ...doc.data() };
      } catch (_) {}
    }

    if (!rec) {
      return isBn
        ? `🔍 ট্র্যাকিং আইডি **${tid}** খুঁজে পাওয়া যায়নি। আপনি লগইন করে সঠিক আইডি দিন।`
        : `🔍 Tracking ID **${tid}** was not found. Please sign in and double-check your ID.`;
    }

    if (rec.step !== undefined) {
      const steps = isBn ? ['দাখিল', 'যাচাই', 'টিম প্রেরণ', 'সমাধান'] : ['Filed', 'Verified', 'Dispatched', 'Resolved'];
      const st = steps[(rec.step || 1) - 1] || 'Filed';
      return isBn
        ? `📦 সিটি টিকিট **${rec.id}** (${rec.area}) — বর্তমান স্ট্যাটাস: **${st}**।${rec.adminRemark ? `\n💬 মন্তব্য: ${rec.adminRemark}` : ''}`
        : `📦 City Ticket **${rec.id}** (${rec.area}) — Current Status: **${st}**.${rec.adminRemark ? `\n💬 Remark: ${rec.adminRemark}` : ''}`;
    }

    return isBn
      ? `📦 অভিযোগ **${rec.id}** (${rec.area}, ${rec.district}) — স্ট্যাটাস: **${rec.status}** · দপ্তর: ${rec.department}।${rec.adminRemark ? `\n💬 প্রশাসনের মন্তব্য: ${rec.adminRemark}` : ''}`
      : `📦 Complaint **${rec.id}** (${rec.area}, ${rec.district}) — Status: **${rec.status}** · Dept: ${rec.department}.${rec.adminRemark ? `\n💬 Official Remark: ${rec.adminRemark}` : ''}`;
  },

  // --- LOCAL FALLBACK (If API key missing or offline) ---
  localSmartFallback(text, hasPhoto) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const q = text.toLowerCase();

    if (q.includes('passport') || q.includes('পাসপোর্ট')) {
      return {
        reply: isBn
          ? '🪪 ই-পাসপোর্ট (৪৮ পৃষ্ঠা, ৫ বছর সাধারণ) সরকারি ফি ৳৪,০২৫। আবেদন করুন epassport.gov.bd-এ। NID/জন্ম নিবন্ধন ও এ-চালান স্লিপ সাথে রাখুন।'
          : '🪪 e-Passport (48-page, 5-year regular) official fee is BDT 4,025 at epassport.gov.bd. Keep your NID/Birth Certificate and payment slip ready.'
      };
    }
    if (q.includes('birth') || q.includes('জন্ম নিবন্ধন') || q.includes('nid')) {
      return {
        reply: isBn
          ? '📄 জন্ম নিবন্ধনের সরকারি ফি ৳৫০–৳১০০ (bdris.gov.bd)। NID ও অন্যান্য সরকারি তথ্যের জন্য ৩৩৩ নম্বরে কল করতে পারেন।'
          : '📄 Birth registration official fee is BDT 50–100 at bdris.gov.bd. Call 333 for NID and national public service info.'
      };
    }
    if (q.includes('999') || q.includes('helpline') || q.includes('হেল্পলাইন') || q.includes('106') || q.includes('333')) {
      return {
        reply: isBn
          ? '📞 জরুরি হেল্পলাইন: পুলিশ/অ্যাম্বুলেন্স ৯৯৯ · ফায়ার ১৬১৬৩ · জাতীয় তথ্য ৩৩৩ · দুদক ১০৬ · ভোক্তা অধিকার ১৬১২১ · ফ্রি আইন ১৬৪৩০।'
          : '📞 Helplines: Emergency 999 · Fire 16163 · National Info 333 · ACC 106 · Consumer Rights 16121 · Free Legal Aid 16430.'
      };
    }

    // Detect civic complaint locally
    const isIssue = hasPhoto || /ম্যানহোল|manhole|রাস্তা|road|ড্রেন|drain|জলাবদ্ধ|water|ময়লা|বর্জ্য|garbage|ঘুষ|bribe|আগুন|fire|বিদ্যুৎ|গর্ত|pothole/.test(q);
    if (isIssue) {
      let category = 'road';
      if (/ড্রেন|drain|জলাবদ্ধ|water/.test(q)) category = 'water';
      else if (/ময়লা|বর্জ্য|garbage|ডেঙ্গু|dengue/.test(q)) category = 'waste';
      else if (/ঘুষ|bribe|দুর্নীতি/.test(q)) category = 'corruption';
      else if (/দাম|price|overcharge/.test(q)) category = 'consumer';

      const critical = /আগুন|fire|ম্যানহোল|manhole|গ্যাস|gas|বিদ্যুতের তার|accident|দুর্ঘটনা/.test(q);
      const areaMatch = text.match(/(মিরপুর[\s\-\d]*|ধানমন্ডি[\s\-\d]*|উত্তরা[\s\-\d]*|গুলশান[\s\-\d]*|বনানী|মোহাম্মদপুর|আগ্রাবাদ|Mirpur[\s\-\d]*|Dhanmondi[\s\-\d]*|Uttara[\s\-\d]*)/i);
      return {
        reply: isBn
          ? 'আপনার সমস্যাটি আমি বুঝতে পেরেছি! নিচের বাটনে ক্লিক করলেই অভিযোগ ফর্ম অটো-ফিল হয়ে যাবে।'
          : 'I understood your civic issue! Click the button below to auto-fill the formal complaint form.',
        complaintDraft: {
          detected: true,
          district: 'ঢাকা',
          category,
          area: areaMatch ? areaMatch[0].trim() : 'ঢাকা',
          description: text || (isBn ? 'সংযুক্ত ছবিতে নাগরিক সমস্যা দেখা যাচ্ছে।' : 'Civic issue visible in the attached photo.')
        },
        emergency: {
          detected: true,
          level: critical ? 'Critical' : 'High',
          score: critical ? 86 : 62,
          recommendedDept: category === 'water' ? 'WASA / DNCC' : category === 'corruption' ? 'ACC (106)' : 'DNCC / DSCC',
          immediateAction: isBn ? 'নিরাপদ দূরত্ব বজায় রাখুন এবং জরুরি হলে ৯৯৯-এ কল করুন।' : 'Maintain safe distance and call 999 if immediate danger exists.'
        }
      };
    }

    return {
      reply: isBn
        ? 'আপনি এলাকার কোনো সমস্যা (যেমন: ভাঙা রাস্তা, খোলা ম্যানহোল, জলাবদ্ধতা) লিখতে বা ছবি পাঠাতে পারেন, অথবা পাসপোর্ট/হেল্পলাইন সম্পর্কে জানতে পারেন।'
        : 'You can describe any civic issue (broken road, open manhole, waterlogging), upload a photo, or ask about govt fees and helplines.'
    };
  },

  async handleSend(e) {
    if (e && e.preventDefault) e.preventDefault();
    const inp = document.getElementById('bondhuInput');
    const text = (inp?.value || '').trim();
    const photo = this.pendingPhoto;
    if (!text && !photo) return;

    this.appendUserMessage(text, photo);
    if (inp) inp.value = '';
    this.clearPhoto();

    // 1. Check Tracking ID first (instant live lookup)
    if (text) {
      const trackReply = await this.checkTrackingId(text);
      if (trackReply) {
        this.appendBotMessage(trackReply);
        return;
      }
    }

    const typingId = this.appendTyping();
    const lang = Store.state?.lang || 'bn';

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'citizen', message: text, lang, imageBase64: photo || '' })
      });
      document.getElementById(typingId)?.remove();

      if (resp.ok) {
        const data = await resp.json();
        if (data && !data.fallback && data.reply) {
          this.renderBotRichResponse(data, photo);
          return;
        }
      }
      const fb = this.localSmartFallback(text, Boolean(photo));
      this.renderBotRichResponse(fb, photo);
    } catch (_) {
      document.getElementById(typingId)?.remove();
      const fb = this.localSmartFallback(text, Boolean(photo));
      this.renderBotRichResponse(fb, photo);
    }
  },

  renderBotRichResponse(data, attachedPhoto) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const esc = Validator.escapeHtml;
    let extraHtml = '';

    // Feature 3: Emergency Card inside Chat
    if (data.emergency && data.emergency.detected) {
      const em = data.emergency;
      const lvl = em.level || 'Medium';
      const badgeCls = lvl === 'Critical' ? 'bg-red-600 text-white' : lvl === 'High' ? 'bg-orange-500 text-white' : 'bg-amber-500 text-white';
      extraHtml += `
        <div class="mt-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1 text-[11px]">
          <div class="flex items-center justify-between gap-2 font-bold">
            <span class="px-2 py-0.5 rounded-full ${badgeCls}">🚨 ${esc(lvl)} (${Number(em.score || 60)}%)</span>
            <span class="text-slate-600 dark:text-slate-300 truncate">${esc(em.recommendedDept || '')}</span>
          </div>
          ${em.immediateAction ? `<p class="text-slate-700 dark:text-slate-300">🛡️ ${esc(em.immediateAction)}</p>` : ''}
        </div>`;
    }

    // Feature 1: 1-Click Auto-Fill Complaint Button
    if (data.complaintDraft && data.complaintDraft.detected) {
      this.lastDraft = { ...data.complaintDraft, photo: attachedPhoto || null };
      this.lastEmergency = data.emergency || null;
      extraHtml += `
        <button type="button" onclick="Chatbot.applyAutoFill()" class="mt-2 w-full py-2 px-3 rounded-xl bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5">
          <span>📝</span><span>${isBn ? 'এক ক্লিকে অভিযোগ ফর্ম পূরণ করুন' : 'Auto-Fill Complaint Form (1-Click)'}</span>
        </button>`;
    }

    this.appendBotMessage(data.reply || '', extraHtml);
  },

  // --- FEATURE 1 ACTION: AUTO-FILL MAIN COMPLAINT FORM ---
  applyAutoFill() {
    if (!this.lastDraft) return;
    const d = this.lastDraft;
    const isBn = (Store.state?.lang || 'bn') === 'bn';

    App.switchTab('complaints');
    const distEl = document.getElementById('compDistrict');
    const catEl = document.getElementById('compCategory');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');

    if (distEl && d.district) {
      const opt = Array.from(distEl.options).find(o => o.value === d.district);
      if (opt) distEl.value = d.district;
    }
    if (catEl && d.category) {
      const opt = Array.from(catEl.options).find(o => o.value === d.category);
      if (opt) catEl.value = d.category;
    }
    if (areaEl && d.area) areaEl.value = d.area;
    if (descEl && d.description) descEl.value = d.description;

    // Also carry over the photo from chat into the main complaint form!
    if (d.photo) {
      Services.pendingComplaintPhoto = d.photo;
      Validator.clear(['errCompPhoto']);
      const prevImg = document.getElementById('compPhotoPreviewImg');
      const prevWrap = document.getElementById('compPhotoPreviewWrap');
      if (prevImg) prevImg.src = d.photo;
      if (prevWrap) prevWrap.classList.remove('hidden');
    }

    Services.analyzeComplaintEmergency();
    this.toggle();
    App.toast(isBn ? '✨ বন্ধু AI অভিযোগ ফর্ম অটো-ফিল করে দিয়েছে!' : '✨ Bondhu AI auto-filled your complaint form!');
  },

  appendUserMessage(text, photo) {
    const box = document.getElementById('bondhuMessages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'flex justify-end';
    div.innerHTML = `
      <div class="max-w-[85%] rounded-2xl rounded-br-sm bg-civic-primary text-white px-3.5 py-2.5 shadow-sm space-y-1.5">
        ${photo ? `<img src="${photo}" alt="Sent photo" class="w-40 h-auto rounded-lg border border-white/30" />` : ''}
        ${text ? `<p class="whitespace-pre-line">${Validator.escapeHtml(text)}</p>` : ''}
      </div>`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  },

  appendBotMessage(text, extraHtml = '') {
    const box = document.getElementById('bondhuMessages');
    if (!box) return;
    const formatted = Validator.escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.+?)`/g, '<code class="font-mono px-1 rounded bg-slate-200 dark:bg-slate-800">$1</code>');
    const div = document.createElement('div');
    div.className = 'flex justify-start';
    div.innerHTML = `
      <div class="max-w-[90%] rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 shadow-sm text-slate-800 dark:text-slate-100">
        <p class="whitespace-pre-line leading-relaxed">${formatted}</p>
        ${extraHtml}
      </div>`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  },

  appendTyping() {
    const box = document.getElementById('bondhuMessages');
    const id = 'typing_' + Date.now();
    if (box) {
      const div = document.createElement('div');
      div.id = id;
      div.className = 'flex justify-start';
      div.innerHTML = `<div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs text-slate-500 animate-pulse">🤖 বন্ধু AI ভাবছে...</div>`;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }
    return id;
  }
};

document.addEventListener('DOMContentLoaded', () => Chatbot.init());
