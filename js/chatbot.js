/* =========================================================
   BONDHU AI v2.1 — ULTRA-FAST MULTIMODAL CIVIC CHATBOT
   - 0ms Instant FAQ & Emergency SOS Call Card
   - 7s Hard Timeout Protection (Never hangs on "ভাবছে...")
   - 🔊 Voice Reply (TTS) + 🎤 Voice Input + 📍 Live GPS + 🚀 Direct Submit
   ========================================================= */
const Chatbot = {
  isOpen: false,
  isListening: false,
  recognition: null,
  pendingPhoto: null,
  lastDraft: null,
  lastEmergency: null,
  lastCoords: null,

  init() {
    this.injectWidget();
    this.addWelcomeMessage();
  },

  injectWidget() {
    if (document.getElementById('bondhuChatRoot')) return;
    const root = document.createElement('div');
    root.id = 'bondhuChatRoot';
    root.innerHTML = `
      <button id="bondhuChatFab" onclick="Chatbot.toggle()" aria-label="Open Bondhu AI Assistant"
        class="fixed bottom-20 lg:bottom-6 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-civic-primary hover:bg-civic-dark text-white font-bold text-sm shadow-xl border-2 border-white/20 transition transform hover:scale-105">
        <span class="relative flex h-2.5 w-2.5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-200"></span>
        </span>
        <span>🤖</span>
        <span id="bondhuFabLabel">বন্ধু AI</span>
      </button>

      <div id="bondhuChatPanel" class="hidden fixed bottom-24 lg:bottom-20 right-3 sm:right-5 z-50 w-[calc(100vw-1.5rem)] max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden" style="height:min(560px, 78vh);">
        <div class="px-4 py-3 bg-civic-primary text-white flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-lg">🤖</div>
            <div>
              <p id="bondhuHeaderTitle" class="font-extrabold text-sm leading-tight">বন্ধু AI (Bondhu AI)</p>
              <p id="bondhuHeaderSub" class="text-[11px] text-emerald-100 leading-tight">ভয়েস · ছবি · GPS · ডিরেক্ট সাবমিট</p>
            </div>
          </div>
          <button onclick="Chatbot.toggle()" class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-center">✕</button>
        </div>

        <div id="bondhuQuickBar" class="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button onclick="Chatbot.sendQuick('মিরপুর ১০-এ মেইন রাস্তায় ম্যানহোলের ঢাকনা নেই, বড় বিপদ হতে পারে')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">🕳️ ম্যানহোল রিপোর্ট</button>
          <button onclick="Chatbot.sendQuick('ই-পাসপোর্ট ফি কত এবং কী কাগজ লাগে?')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">🪪 পাসপোর্ট ফি</button>
          <button onclick="Chatbot.sendQuick('জরুরি আগুন লেগেছে!')" class="shrink-0 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-civic-crimson dark:text-red-300 text-[11px] font-semibold">🚨 জরুরি SOS</button>
          <button onclick="Chatbot.sendQuick('NB-2026-4102 স্ট্যাটাস কী?')" class="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary">📦 ট্র্যাকিং</button>
        </div>

        <div id="bondhuMessages" class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs sm:text-sm bg-slate-50/50 dark:bg-slate-950/40"></div>

        <div id="bondhuPhotoPreview" class="hidden px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-t border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2">
            <img id="bondhuPhotoThumb" src="" alt="Preview" class="w-10 h-10 rounded-lg object-cover border border-emerald-300" />
            <span class="text-xs font-semibold text-civic-primary dark:text-emerald-300">📷 ছবি সংযুক্ত হয়েছে</span>
          </div>
          <button onclick="Chatbot.clearPhoto()" class="text-xs font-bold text-civic-crimson px-2 py-1">✕</button>
        </div>

        <form onsubmit="Chatbot.handleSend(event)" class="p-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0">
          <label for="bondhuPhotoInput" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer text-sm shrink-0" title="ছবি পাঠান">
            📷
            <input id="bondhuPhotoInput" type="file" accept="image/*" onchange="Chatbot.handlePhoto(event)" class="hidden" />
          </label>
          <button id="bondhuGpsBtn" type="button" onclick="Chatbot.attachLiveGPS()" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0" title="লাইভ GPS লোকেশন">📍</button>
          <button id="bondhuMicBtn" type="button" onclick="Chatbot.toggleVoice()" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0" title="বাংলা ভয়েস ইনপুট">🎤</button>
          <input id="bondhuInput" type="text" autocomplete="off" placeholder="বাংলা বা Banglish-এ লিখুন..." class="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm" />
          <button id="bondhuSendBtn" type="submit" class="px-3 py-2 rounded-xl bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shrink-0">পাঠান</button>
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
    set('bondhuHeaderSub', isBn ? 'ভয়েস · ছবি · GPS · ডিরেক্ট সাবমিট' : 'Voice · Photo · GPS · Direct Submit');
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
        ? 'আসসালামু আলাইকুম! আমি **বন্ধু AI**। 🎤 ভয়েস বা বাংলায় সমস্যা বলুন, 📷 ছবি ও 📍 GPS পাঠান—আমি চ্যাট থেকেই সরাসরি অভিযোগ দাখিল করে দেব! (🔊 বাটনে ক্লিক করে উত্তর শুনতে পারবেন)'
        : 'Hello! I am **Bondhu AI**. Describe any issue by text or 🎤 voice, attach a 📷 photo or 📍 GPS—I can submit complaints directly from chat!'
    );
  },

  sendQuick(text) {
    const inp = document.getElementById('bondhuInput');
    if (inp) inp.value = text;
    this.handleSend(new Event('submit'));
  },

  speakText(rawText) {
    if (!('speechSynthesis' in window)) return App.toast('Voice playback not supported.', 'warn');
    window.speechSynthesis.cancel();
    const clean = String(rawText || '').replace(/[*`#_]/g, '').trim();
    if (!clean) return;
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = /[\u0980-\u09FF]/.test(clean) ? 'bn-BD' : 'en-US';
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  },

  attachLiveGPS() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    if (!navigator.geolocation) return App.toast(isBn ? 'GPS সমর্থিত নয়।' : 'GPS not supported.', 'warn');
    App.toast(isBn ? '📍 লাইভ লোকেশন নেওয়া হচ্ছে...' : '📍 Fetching live GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        this.lastCoords = { lat, lng };
        const mapLat = document.getElementById('hazLat');
        const mapLng = document.getElementById('hazLng');
        if (mapLat) mapLat.value = lat;
        if (mapLng) mapLng.value = lng;
        const inp = document.getElementById('bondhuInput');
        const gpsTag = `GPS(${lat}, ${lng})`;
        if (inp && !inp.value.includes('GPS(')) {
          inp.value = inp.value ? `${inp.value} [${gpsTag}]` : `${isBn ? 'আমার বর্তমান লোকেশন' : 'My location'}: ${gpsTag}`;
          inp.focus();
        }
        App.toast(isBn ? `📍 লোকেশন যুক্ত হয়েছে (${lat}, ${lng})` : `📍 Location attached (${lat}, ${lng})`);
      },
      () => App.toast(isBn ? 'লোকেশন পারমিশন দেওয়া হয়নি।' : 'Location permission denied.', 'warn'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  },

  toggleVoice() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return App.toast(isBn ? 'Chrome ব্রাউজার ব্যবহার করুন।' : 'Use Chrome for voice input.', 'warn');
    const micBtn = document.getElementById('bondhuMicBtn');
    if (this.isListening && this.recognition) { this.recognition.stop(); return; }

    const rec = new SpeechRec();
    rec.lang = isBn ? 'bn-BD' : 'en-US';
    rec.interimResults = false;
    rec.onstart = () => {
      this.isListening = true;
      if (micBtn) { micBtn.className = 'w-8 h-9 rounded-xl bg-civic-crimson text-white animate-pulse flex items-center justify-center text-sm shrink-0'; micBtn.textContent = '⏹️'; }
      App.toast(isBn ? '🎤 শুনছি... বাংলায় বলুন' : '🎤 Listening...');
    };
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      const inp = document.getElementById('bondhuInput');
      if (inp && transcript) { inp.value = (inp.value ? inp.value + ' ' : '') + transcript; inp.focus(); }
    };
    rec.onerror = (ev) => {
      const msg = ev?.error === 'not-allowed'
        ? (isBn ? 'ব্রাউজারে Microphone পারমিশন Allow করুন।' : 'Allow Microphone permission.')
        : (isBn ? 'ভয়েস শোনা যায়নি, আবার চেষ্টা করুন।' : 'Could not hear voice.');
      App.toast(msg, 'warn');
    };
    rec.onend = () => {
      this.isListening = false;
      if (micBtn) { micBtn.className = 'w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0'; micBtn.textContent = '🎤'; }
    };
    this.recognition = rec;
    rec.start();
  },

  handlePhoto(event) {
    const file = event.target?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 560;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        this.pendingPhoto = canvas.toDataURL('image/jpeg', 0.68);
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
    if (!rec) return isBn ? `🔍 ট্র্যাকিং আইডি **${tid}** খুঁজে পাওয়া যায়নি।` : `🔍 Tracking ID **${tid}** not found.`;
    if (rec.step !== undefined) {
      const steps = isBn ? ['দাখিল', 'যাচাই', 'টিম প্রেরণ', 'সমাধান'] : ['Filed', 'Verified', 'Dispatched', 'Resolved'];
      return isBn
        ? `📦 সিটি টিকিট **${rec.id}** (${rec.area}) — স্ট্যাটাস: **${steps[(rec.step || 1) - 1]}**।`
        : `📦 City Ticket **${rec.id}** (${rec.area}) — Status: **${steps[(rec.step || 1) - 1]}**.`;
    }
    return isBn
      ? `📦 অভিযোগ **${rec.id}** (${rec.area}, ${rec.district}) — স্ট্যাটাস: **${rec.status}** · দপ্তর: ${rec.department}।${rec.adminRemark ? `\n💬 মন্তব্য: ${rec.adminRemark}` : ''}`
      : `📦 Complaint **${rec.id}** (${rec.area}, ${rec.district}) — Status: **${rec.status}** · Dept: ${rec.department}.${rec.adminRemark ? `\n💬 Remark: ${rec.adminRemark}` : ''}`;
  },

  checkInstantResponse(text, hasPhoto) {
    if (hasPhoto) return null;
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const q = text.toLowerCase();
    if (/আগুন|fire|বিস্ফোরণ|blast/.test(q)) {
      return {
        reply: isBn ? '🚨 **অগ্নিকাণ্ড জরুরি!** অবিলম্বে নিরাপদ স্থানে সরে যান এবং ফায়ার সার্ভিসে কল করুন।' : '🚨 **Fire Emergency!** Evacuate and call Fire Service.',
        sosCall: { num: '16163', label: isBn ? '🚒 ফায়ার সার্ভিস (১৬১৬৩)' : '🚒 Call Fire Service (16163)', altNum: '999' }
      };
    }
    if (/গ্যাস লিক|gas leak|গ্যাস/.test(q)) {
      return {
        reply: isBn ? '🚨 **গ্যাস লিকেজ সতর্কতা!** কোনো সুইচ বা আগুন জ্বালাবেন না। তিতাস গ্যাস হেল্পলাইনে কল করুন।' : '🚨 **Gas Leak Alert!** Do not use switches. Call Titas Gas.',
        sosCall: { num: '16496', label: isBn ? '🔥 তিতাস গ্যাস (১৬৪৯৬)' : '🔥 Call Titas Gas (16496)', altNum: '999' }
      };
    }
    if (/ছিনতাই|ডাকাতি|হামলা|দুর্ঘটনা|accident|attack|robbery/.test(q)) {
      return {
        reply: isBn ? '🚨 **জরুরি নিরাপত্তা সহায়তা!** অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯-এ কল করুন।' : '🚨 **Emergency Safety Alert!** Call 999 immediately.',
        sosCall: { num: '999', label: isBn ? '🚓 জরুরি ৯৯৯ কল করুন' : '🚓 Call Emergency 999' }
      };
    }
    if (/পাসপোর্ট|passport/.test(q) && !/ঘুষ|bribe/.test(q)) {
      return {
        reply: isBn
          ? '🪪 **ই-পাসপোর্ট সরকারি ফি:** ৪৮ পৃষ্ঠা ৫ বছর সাধারণ ৳৪,০২৫ (জরুরি ৳৬,৩২৫)। আবেদন: `epassport.gov.bd`। কাগজপত্র: NID/জন্ম নিবন্ধন, আবেদনের সামারি ও এ-চালান স্লিপ।'
          : '🪪 **e-Passport Fee:** 48-page 5-year regular BDT 4,025 (Express BDT 6,325) at `epassport.gov.bd`. Required: NID/Birth Cert & payment slip.'
      };
    }
    if (/জন্ম নিবন্ধন|birth cert|bdris/.test(q)) {
      return {
        reply: isBn
          ? '📄 **জন্ম নিবন্ধন (BDRIS):** সরকারি ফি ৳৫০–৳১০০। আবেদন: `bdris.gov.bd`। কাগজপত্র: টিকা কার্ড/SSC সনদ ও পিতা-মাতার NID কপি।'
          : '📄 **Birth Registration (BDRIS):** Official fee BDT 50–100 at `bdris.gov.bd`.'
      };
    }
    if (/হেল্পলাইন|helpline|999|333|106|16121/.test(q) && q.length < 40) {
      return {
        reply: isBn
          ? '📞 **জরুরি হেল্পলাইন:** পুলিশ/অ্যাম্বুলেন্স **৯৯৯** · ফায়ার **১৬১৬৩** · তথ্য **৩৩৩** · দুদক **১০৬** · ভোক্তা অধিকার **১৬১২১** · ফ্রি আইন **১৬৪৩০**।'
          : '📞 **Helplines:** Emergency **999** · Fire **16163** · Info **333** · ACC **106** · Consumer Rights **16121** · Legal Aid **16430**.'
      };
    }
    return null;
  },

  localSmartFallback(text, hasPhoto) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const q = text.toLowerCase();
    const isIssue = hasPhoto || /ম্যানহোল|manhole|রাস্তা|road|ড্রেন|drain|জলাবদ্ধ|water|ময়লা|বর্জ্য|garbage|ঘুষ|bribe|বিদ্যুৎ|গর্ত|pothole/.test(q);
    if (isIssue) {
      let category = 'road';
      if (/ড্রেন|drain|জলাবদ্ধ|water/.test(q)) category = 'water';
      else if (/ময়লা|বর্জ্য|garbage|ডেঙ্গু|dengue/.test(q)) category = 'waste';
      else if (/ঘুষ|bribe|দুর্নীতি/.test(q)) category = 'corruption';
      else if (/দাম|price|overcharge/.test(q)) category = 'consumer';
      const critical = /ম্যানহোল|manhole|বিদ্যুতের তার|ধসে|collapse/.test(q);
      const areaMatch = text.match(/(মিরপুর[\s\-\d]*|ধানমন্ডি[\s\-\d]*|উত্তরা[\s\-\d]*|গুলশান[\s\-\d]*|বনানী|মোহাম্মদপুর|আগ্রাবাদ|Mirpur[\s\-\d]*|Dhanmondi[\s\-\d]*|Uttara[\s\-\d]*)/i);
      return {
        reply: isBn
          ? 'আপনার সমস্যাটি চিহ্নিত করেছি! নিচের বাটন থেকে **সরাসরি দাখিল** অথবা **ফর্মে অটো-ফিল** করতে পারবেন।'
          : 'Issue detected! You can **Direct Submit** or **Auto-Fill Form** below.',
        complaintDraft: {
          detected: true,
          district: 'ঢাকা',
          category,
          area: areaMatch ? areaMatch[0].trim() : (this.lastCoords ? `GPS(${this.lastCoords.lat},${this.lastCoords.lng})` : 'ঢাকা'),
          description: text || (isBn ? 'সংযুক্ত ছবিতে নাগরিক সমস্যা দেখা যাচ্ছে।' : 'Civic issue visible in attached photo.')
        },
        emergency: {
          detected: true,
          level: critical ? 'Critical' : 'High',
          score: critical ? 88 : 64,
          recommendedDept: category === 'water' ? 'WASA / DNCC' : category === 'corruption' ? 'ACC (106)' : 'DNCC / DSCC',
          immediateAction: isBn ? 'নিরাপদ দূরত্ব বজায় রাখুন এবং জরুরি হলে ৯৯৯-এ কল করুন।' : 'Maintain safe distance and call 999 if needed.'
        }
      };
    }
    return {
      reply: isBn
        ? 'আপনি এলাকার কোনো সমস্যা (ভাঙা রাস্তা, খোলা ম্যানহোল, জলাবদ্ধতা) লিখতে বা ছবি পাঠাতে পারেন, অথবা সরকারি সেবা সম্পর্কে জানতে পারেন।'
        : 'Describe any civic issue (broken road, manhole, waterlogging), attach a photo, or ask about govt services.'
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

    if (text) {
      const trackReply = await this.checkTrackingId(text);
      if (trackReply) return this.appendBotMessage(trackReply);
    }

    const instant = this.checkInstantResponse(text, Boolean(photo));
    if (instant) return this.renderBotRichResponse(instant, photo);

    const typingId = this.appendTyping();
    const lang = Store.state?.lang || 'bn';

    // 7-second hard timeout so chatbot NEVER hangs
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'citizen', message: text, lang, imageBase64: photo || '' }),
        signal: controller.signal
      });
      clearTimeout(timer);
      document.getElementById(typingId)?.remove();

      if (resp.ok) {
        const data = await resp.json();
        if (data && !data.fallback && data.reply) {
          this.renderBotRichResponse(data, photo);
          return;
        }
      }
      this.renderBotRichResponse(this.localSmartFallback(text, Boolean(photo)), photo);
    } catch (_) {
      clearTimeout(timer);
      document.getElementById(typingId)?.remove();
      this.renderBotRichResponse(this.localSmartFallback(text, Boolean(photo)), photo);
    }
  },

  renderBotRichResponse(data, attachedPhoto) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const esc = Validator.escapeHtml;
    let extraHtml = '';

    if (data.sosCall) {
      extraHtml += `
        <div class="mt-2 flex flex-wrap gap-1.5">
          <a href="tel:${esc(data.sosCall.num)}" class="flex-1 text-center py-2 px-3 rounded-xl bg-civic-crimson hover:bg-red-800 text-white text-xs font-bold shadow-sm">📞 ${esc(data.sosCall.label)}</a>
          ${data.sosCall.altNum ? `<a href="tel:${esc(data.sosCall.altNum)}" class="py-2 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold">৯৯৯</a>` : ''}
        </div>`;
    }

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

    if (data.complaintDraft && data.complaintDraft.detected) {
      this.lastDraft = { ...data.complaintDraft, photo: attachedPhoto || null };
      this.lastEmergency = data.emergency || null;
      extraHtml += `
        <div class="mt-2 space-y-1.5">
          <button type="button" onclick="Chatbot.directSubmitFromChat()" class="w-full py-2 px-3 rounded-xl bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5">
            <span>🚀</span><span>${isBn ? 'চ্যাট থেকেই সরাসরি দাখিল করুন (+৩০)' : 'Direct Submit from Chat (+30 pts)'}</span>
          </button>
          <button type="button" onclick="Chatbot.applyAutoFill()" class="w-full py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold transition flex items-center justify-center gap-1.5">
            <span>📝</span><span>${isBn ? 'অথবা ফর্মে অটো-ফিল করে এডিট করুন' : 'Or Auto-Fill Form to Edit'}</span>
          </button>
        </div>`;
    }

    this.appendBotMessage(data.reply || '', extraHtml);
  },

  async directSubmitFromChat() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const me = Store.getCurrentUser();
    if (!me) {
      App.toast(isBn ? 'সরাসরি অভিযোগ দাখিল করতে আগে লগইন করুন।' : 'Please sign in first.', 'warn');
      return App.openAuthModal('login');
    }
    if (!this.lastDraft) return;
    const d = this.lastDraft;
    const em = this.lastEmergency || { level: 'Medium', score: 50, recommendedDept: 'DNCC / City Corporation' };

    if (!d.photo) {
      this.appendBotMessage(
        isBn
          ? '📷 সরাসরি দাখিল করতে হলে চ্যাটের **📷 বাটনে** ক্লিক করে সমস্যার একটি ছবি পাঠান, অথবা নিচের **ফর্মে অটো-ফিল** বাটন ব্যবহার করুন।'
          : '📷 Attach a photo using the **📷 button** for direct submission, or use **Auto-Fill Form**.'
      );
      return;
    }

    const tid = `NB-2026-${Math.floor(5000 + Math.random() * 4999)}`;
    const areaText = d.area || (this.lastCoords ? `GPS(${this.lastCoords.lat}, ${this.lastCoords.lng})` : 'ঢাকা');
    await Store.createComplaint({
      id: tid,
      userId: me.id,
      authorName: me.name,
      date: new Date().toISOString().split('T')[0],
      category: d.category || 'road',
      department: em.recommendedDept || 'DNCC / City Corporation',
      district: d.district || 'ঢাকা',
      area: areaText,
      status: 'Submitted',
      draft: d.description || 'Submitted via Bondhu AI Chat',
      photoData: d.photo,
      emergencyLevel: em.level || 'Medium',
      emergencyScore: em.score || 55,
      emergencyReason: em.immediateAction || 'Submitted via Bondhu AI',
      emergencySource: 'Bondhu AI',
      adminRemark: ''
    });

    Store.addActivity(`${me.name} বন্ধু AI চ্যাট থেকে সরাসরি অভিযোগ দাখিল করেছেন (+৩০)।`, `${me.name} submitted a complaint via Bondhu AI (+30 pts).`);
    Store.awardPoints(30, 'complaints', 'm_comp');
    App.renderDashboardKPIs();
    Services.renderMyComplaintsList();

    this.appendBotMessage(
      isBn
        ? `✅ **অভিযোগ সফলভাবে দাখিল হয়েছে!**\n📦 ট্র্যাকিং আইডি: \`${tid}\`\n🏛️ দপ্তর: ${em.recommendedDept || 'DNCC'}\n🎉 আপনি +৩০ পয়েন্ট অর্জন করেছেন!`
        : `✅ **Complaint Submitted!**\n📦 Tracking ID: \`${tid}\`\n🏛️ Authority: ${em.recommendedDept || 'DNCC'}\n🎉 You earned +30 points!`
    );
    App.toast(isBn ? `অভিযোগ দাখিল হয়েছে (${tid})!` : `Complaint submitted (${tid})!`);
  },

  applyAutoFill() {
    if (!this.lastDraft) return;
    const d = this.lastDraft;
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    App.switchTab('complaints');
    const distEl = document.getElementById('compDistrict');
    const catEl = document.getElementById('compCategory');
    const areaEl = document.getElementById('compArea');
    const descEl = document.getElementById('compDesc');
    if (distEl && d.district && Array.from(distEl.options).some(o => o.value === d.district)) distEl.value = d.district;
    if (catEl && d.category && Array.from(catEl.options).some(o => o.value === d.category)) catEl.value = d.category;
    if (areaEl && d.area) areaEl.value = d.area;
    if (descEl && d.description) descEl.value = d.description;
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
    const safeSpeak = String(text || '').replace(/'/g, "\\'").replace(/\n/g, ' ');
    div.innerHTML = `
      <div class="max-w-[92%] rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 shadow-sm text-slate-800 dark:text-slate-100">
        <div class="flex items-start justify-between gap-2">
          <p class="whitespace-pre-line leading-relaxed flex-1">${formatted}</p>
          <button type="button" onclick="Chatbot.speakText('${safeSpeak}')" title="শুনুন (Voice Reply)" class="shrink-0 w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center justify-center opacity-70 hover:opacity-100">🔊</button>
        </div>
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
      div.innerHTML = `<div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs text-slate-500 animate-pulse">⚡ বন্ধু AI উত্তর তৈরি করছে...</div>`;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }
    return id;
  }
};

document.addEventListener('DOMContentLoaded', () => Chatbot.init());
