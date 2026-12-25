/* =========================================================
   BONDHU AI v4.0 — CHATGPT-STYLE CONVERSATIONAL CIVIC AI
   - Multi-Turn Conversation Memory (remembers context like ChatGPT)
   - Natural Bangla / Banglish / English Chat + Smart Conversational Fallback
   - Hybrid Bulletproof Voice (Web Speech + Gemini Native Audio)
   - 🔊 Voice Reply (TTS) + 📋 Copy Reply + 🗑️ New Chat
   - 📍 Live GPS + 📷 Photo Emergency Triage + 🚀 Direct Submit
   ========================================================= */
const Chatbot = {
  isOpen: false,
  isListening: false,
  recognition: null,
  mediaRecorder: null,
  mediaStream: null,
  audioChunks: [],
  gotSpeechResult: false,
  pendingPhoto: null,
  lastDraft: null,
  lastEmergency: null,
  lastCoords: null,
  history: [],

  init() {
    this.injectWidget();
    this.addWelcomeMessage();
    if ('speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
    }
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

      <div id="bondhuChatPanel" class="hidden fixed bottom-24 lg:bottom-20 right-3 sm:right-5 z-50 w-[calc(100vw-1.5rem)] max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden" style="height:min(580px, 80vh);">
        <!-- Header -->
        <div class="px-4 py-3 bg-civic-primary text-white flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2.5">
            <img src="/assets/logo.png" alt="Bondhu AI" class="w-8 h-8 rounded-xl object-contain bg-white/10 p-0.5 shrink-0" />
            <div>
              <p id="bondhuHeaderTitle" class="font-extrabold text-sm leading-tight">বন্ধু AI (Bondhu AI)</p>
              <p id="bondhuHeaderSub" class="text-[11px] text-emerald-100 leading-tight">ভয়েস · ছবি · GPS · স্মার্ট চ্যাট</p>
            </div>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" onclick="Chatbot.clearChat()" title="নতুন চ্যাট (New Chat)" class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-center">🗑️</button>
            <button type="button" onclick="Chatbot.toggle()" title="বন্ধ করুন" class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-center">✕</button>
          </div>
        </div>

        <!-- Quick Prompts -->
        <div id="bondhuQuickBar" class="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0"></div>

        <!-- Messages -->
        <div id="bondhuMessages" class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs sm:text-sm bg-slate-50/50 dark:bg-slate-950/40"></div>

        <!-- Voice Listening Status Bar -->
        <div id="bondhuVoiceBar" class="hidden px-3 py-2 bg-red-50 dark:bg-red-950/50 border-t border-red-200 dark:border-red-900 flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2 text-xs font-bold text-civic-crimson dark:text-red-300">
            <span class="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping"></span>
            <span id="bondhuVoiceStatus">🎤 শুনছি... কথা বলা শেষে ⏹️ ক্লিক করুন</span>
          </div>
          <button type="button" onclick="Chatbot.stopVoice()" class="px-2.5 py-1 rounded-lg bg-civic-crimson text-white text-[11px] font-bold">⏹️ থামান</button>
        </div>

        <!-- Pending Photo Preview -->
        <div id="bondhuPhotoPreview" class="hidden px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-t border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2">
            <img id="bondhuPhotoThumb" src="" alt="Preview" class="w-10 h-10 rounded-lg object-cover border border-emerald-300" />
            <span class="text-xs font-semibold text-civic-primary dark:text-emerald-300">📷 ছবি সংযুক্ত হয়েছে</span>
          </div>
          <button onclick="Chatbot.clearPhoto()" class="text-xs font-bold text-civic-crimson px-2 py-1">✕</button>
        </div>

        <!-- Input Bar -->
        <form onsubmit="Chatbot.handleSend(event)" class="p-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0">
          <label for="bondhuPhotoInput" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer text-sm shrink-0" title="ছবি পাঠান">
            📷
            <input id="bondhuPhotoInput" type="file" accept="image/*" onchange="Chatbot.handlePhoto(event)" class="hidden" />
          </label>
          <button id="bondhuGpsBtn" type="button" onclick="Chatbot.attachLiveGPS()" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0" title="লাইভ GPS লোকেশন">📍</button>
          <button id="bondhuMicBtn" type="button" onclick="Chatbot.toggleVoice()" class="w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0" title="বাংলা ভয়েস ইনপুট">🎤</button>
          <input id="bondhuInput" type="text" autocomplete="off" placeholder="যেকোনো প্রশ্ন করুন..." class="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm" />
          <button id="bondhuSendBtn" type="submit" class="px-3 py-2 rounded-xl bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shrink-0">পাঠান</button>
        </form>
      </div>
    `;
    document.body.appendChild(root);
    this.syncLanguageUI();
  },

  clearChat() {
    this.history = [];
    this.lastDraft = null;
    this.lastEmergency = null;
    const box = document.getElementById('bondhuMessages');
    if (box) box.innerHTML = '';
    this.addWelcomeMessage();
    App.toast((Store.state?.lang || 'bn') === 'bn' ? 'নতুন চ্যাট শুরু হয়েছে!' : 'Started a new chat!');
  },

  renderQuickPrompts() {
    const bar = document.getElementById('bondhuQuickBar');
    if (!bar) return;
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const items = isBn ? [
      { label: '🗑️ আবর্জনা / বর্জ্য', text: 'মিরপুর ১০-এ রাস্তার পাশে ৩ দিন ধরে ময়লা জমে দুর্গন্ধ ছড়াচ্ছে, দ্রুত পরিষ্কার করা দরকার' },
      { label: '💧 জলাবদ্ধতা / ড্রেন', text: 'উত্তরা সেক্টর ৭-এ ড্রেন বন্ধ হয়ে রাস্তায় জলাবদ্ধতা তৈরি হয়েছে' },
      { label: '🛣️ ভাঙা রাস্তা', text: 'ধানমন্ডি ২৭ নম্বর রাস্তায় বড় গর্ত সৃষ্টি হয়েছে, গাড়ি চলতে সমস্যা হচ্ছে' },
      { label: '💡 নষ্ট সড়কবাতি', text: 'মোহাম্মদপুর রোড ৩-এ সড়কবাতি নষ্ট হয়ে অন্ধকার হয়ে আছে' },
      { label: '🦟 ডেঙ্গু ফগিং', text: 'আমাদের ওয়ার্ডে মশার উপদ্রব বেড়েছে, দ্রুত ডেঙ্গু ফগিং প্রয়োজন' },
      { label: '🚨 জরুরি SOS', text: 'জরুরি আগুন লেগেছে!', danger: true },
      { label: '🪪 পাসপোর্ট ফি', text: 'ই-পাসপোর্ট ফি কত এবং কী কাগজ লাগে?' },
      { label: '📦 ট্র্যাকিং', text: 'NB-2026-4102 স্ট্যাটাস কী?' }
    ] : [
      { label: '🗑️ Garbage Pileup', text: 'Garbage has piled up on the main road in Mirpur 10 for 3 days, needs urgent DNCC cleanup' },
      { label: '💧 Waterlogging', text: 'Blocked drain causing severe waterlogging in Uttara Sector 7' },
      { label: '🛣️ Broken Road', text: 'Large dangerous pothole on Dhanmondi 27 main road' },
      { label: '💡 Streetlight Out', text: 'Broken streetlight on Mohammadpur Road 3 making it unsafe at night' },
      { label: '🦟 Dengue Fogging', text: 'Heavy mosquito breeding in our ward, urgent dengue fogging needed' },
      { label: '🚨 Emergency SOS', text: 'Fire emergency!', danger: true },
      { label: '🪪 Passport Fee', text: 'What is the official e-Passport fee and required documents?' },
      { label: '📦 Track ID', text: 'Check status of NB-2026-4102' }
    ];

    bar.innerHTML = items.map(it => {
      const cls = it.danger
        ? 'shrink-0 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-civic-crimson dark:text-red-300 text-[11px] font-semibold'
        : 'shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-civic-primary';
      const safeTxt = it.text.replace(/'/g, "\\'");
      return `<button type="button" onclick="Chatbot.sendQuick('${safeTxt}')" class="${cls}">${it.label}</button>`;
    }).join('');
  },

  syncLanguageUI() {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('bondhuFabLabel', isBn ? 'বন্ধু AI' : 'Bondhu AI');
    set('bondhuHeaderTitle', isBn ? 'বন্ধু AI (Bondhu AI)' : 'Bondhu AI Assistant');
    set('bondhuHeaderSub', isBn ? 'ভয়েস · ছবি · GPS · স্মার্ট চ্যাট' : 'Voice · Photo · GPS · Smart Chat');
    set('bondhuSendBtn', isBn ? 'পাঠান' : 'Send');
    set('bondhuVoiceStatus', isBn ? '🎤 শুনছি... কথা বলা শেষে ⏹️ ক্লিক করুন' : '🎤 Listening... Click ⏹️ when done');
    const inp = document.getElementById('bondhuInput');
    if (inp) inp.placeholder = isBn ? 'যেকোনো প্রশ্ন করুন (বাংলা/Banglish)...' : 'Ask anything...';
    this.renderQuickPrompts();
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
        ? 'হ্যালো! আমি **বন্ধু AI** 👋 আপনার সাথে স্বাভাবিকভাবে কথা বলতে, সরকারি সেবার তথ্য দিতে এবং 🎤 ভয়েস বা 📷 ছবির মাধ্যমে দ্রুত নাগরিক অভিযোগ দাখিল করতে আমি সবসময় প্রস্তুত। বলুন, কীভাবে সাহায্য করতে পারি?'
        : 'Hello! I am **Bondhu AI** 👋 Ask me anything naturally, use 🎤 voice, or send a 📷 photo to report civic issues in seconds. How can I help you today?'
    );
  },

  sendQuick(text) {
    const inp = document.getElementById('bondhuInput');
    if (inp) inp.value = text;
    this.handleSend(new Event('submit'));
  },

  _cachedVoices: [],
  _isSpeaking: false,
  _activeAudio: null,
  _ttsQueueCancelled: false,

  loadVoices() {
    if (!('speechSynthesis' in window)) return [];
    const v = window.speechSynthesis.getVoices() || [];
    if (v.length) this._cachedVoices = v;
    return this._cachedVoices;
  },

  stopSpeaking() {
    this._ttsQueueCancelled = true;
    this._isSpeaking = false;
    if (this._activeAudio) {
      try {
        this._activeAudio.pause();
        this._activeAudio.currentTime = 0;
      } catch (_) {}
      this._activeAudio = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  },

  chunkTextForTts(text, maxLen = 175) {
    const parts = text.split(/(?<=[।.!?\n])\s+/);
    const chunks = [];
    let current = '';
    for (const p of parts) {
      const s = p.trim();
      if (!s) continue;
      if ((current + ' ' + s).trim().length <= maxLen) {
        current = (current + ' ' + s).trim();
      } else {
        if (current) chunks.push(current);
        if (s.length <= maxLen) {
          current = s;
        } else {
          for (let i = 0; i < s.length; i += maxLen) {
            chunks.push(s.slice(i, i + maxLen));
          }
          current = '';
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  },

  async speakText(rawText) {
    // Toggle stop if already playing
    if (this._isSpeaking) {
      this.stopSpeaking();
      return;
    }

    const clean = String(rawText || '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/[*`#_•·]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return;

    const isBangla = /[\u0980-\u09FF]/.test(clean);
    const tl = isBangla ? 'bn' : 'en';
    const chunks = this.chunkTextForTts(clean, 175);

    this._ttsQueueCancelled = false;
    this._isSpeaking = true;

    try {
      for (const chunk of chunks) {
        if (this._ttsQueueCancelled) break;
        const url = `/api/tts?tl=${tl}&q=${encodeURIComponent(chunk)}`;
        await new Promise((resolve, reject) => {
          const audio = new Audio(url);
          this._activeAudio = audio;
          audio.playbackRate = 1.02;
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error('Audio playback failed'));
          audio.play().catch(reject);
        });
      }
      this._isSpeaking = false;
      this._activeAudio = null;
      return;
    } catch (_) {
      this._activeAudio = null;
    }

    // Fallback to browser speechSynthesis only if /api/tts fails
    if (!this._ttsQueueCancelled && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = isBangla ? 'bn-BD' : 'en-US';
      utter.rate = 0.95;
      utter.onend = () => { this._isSpeaking = false; };
      utter.onerror = () => { this._isSpeaking = false; };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } else {
      this._isSpeaking = false;
    }
  },

  copyText(rawText) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(rawText).then(() => {
        App.toast((Store.state?.lang || 'bn') === 'bn' ? '📋 উত্তর কপি হয়েছে!' : '📋 Copied!');
      }).catch(() => {});
    }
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

  // --- 🎤 HYBRID VOICE (Live Web Speech + Gemini Native Audio Fallback) ---
  async toggleVoice() {
    if (this.isListening) {
      this.stopVoice();
      return;
    }

    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const micBtn = document.getElementById('bondhuMicBtn');
    const voiceBar = document.getElementById('bondhuVoiceBar');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone API unavailable');
      }
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const msg = err.name === 'NotAllowedError'
        ? (isBn ? 'ব্রাউজারের অ্যাড্রেস বার থেকে Microphone Allow করুন।' : 'Please allow Microphone in your browser address bar.')
        : (isBn ? 'মাইক্রোফোন পাওয়া যায়নি। হেডফোন/মাইক চেক করুন।' : 'No microphone found. Check your mic.');
      return App.toast(msg, 'warn');
    }

    this.isListening = true;
    this.gotSpeechResult = false;
    this.audioChunks = [];
    if (micBtn) {
      micBtn.className = 'w-8 h-9 rounded-xl bg-civic-crimson text-white animate-pulse flex items-center justify-center text-sm shrink-0';
      micBtn.textContent = '⏹️';
    }
    if (voiceBar) voiceBar.classList.remove('hidden');

    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      this.mediaRecorder = mimeType ? new MediaRecorder(this.mediaStream, { mimeType }) : new MediaRecorder(this.mediaStream);
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.audioChunks.push(e.data);
      };
      this.mediaRecorder.onstop = () => {
        if (this.mediaStream) {
          this.mediaStream.getTracks().forEach(t => t.stop());
          this.mediaStream = null;
        }
        if (!this.gotSpeechResult && this.audioChunks.length > 0) {
          const blob = new Blob(this.audioChunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
          if (blob.size > 1000) this.sendAudioToGemini(blob);
        }
      };
      this.mediaRecorder.start();
    } catch (_) {}

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = isBn ? 'bn-BD' : 'en-US';
        rec.interimResults = true;
        rec.continuous = true;
        rec.maxAlternatives = 3;
        const inp = document.getElementById('bondhuInput');
        const statusEl = document.getElementById('bondhuVoiceStatus');
        const baseVal = inp ? inp.value.trim() : '';
        let finalText = '';
        let silenceTimer = null;

        rec.onresult = (event) => {
          let interimText = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const txt = (res[0] && res[0].transcript) ? res[0].transcript.trim() : '';
            if (!txt) continue;
            if (res.isFinal) finalText += (finalText ? ' ' : '') + txt;
            else interimText += (interimText ? ' ' : '') + txt;
          }
          const combined = (finalText + ' ' + interimText).trim();
          if (combined) {
            this.gotSpeechResult = true;
            if (inp) inp.value = baseVal ? `${baseVal} ${combined}` : combined;
            if (statusEl) statusEl.textContent = `🎤 "${combined}"`;
            if (silenceTimer) clearTimeout(silenceTimer);
            silenceTimer = setTimeout(() => {
              if (this.isListening && this.gotSpeechResult) this.stopVoice();
            }, 1400);
          }
        };
        rec.onerror = () => {
          if (silenceTimer) clearTimeout(silenceTimer);
        };
        rec.onend = () => {
          if (silenceTimer) clearTimeout(silenceTimer);
          if (this.isListening && this.gotSpeechResult) this.stopVoice();
        };
        this.recognition = rec;
        rec.start();
      } catch (_) {}
    }
  },

  stopVoice() {
    this.isListening = false;
    const micBtn = document.getElementById('bondhuMicBtn');
    const voiceBar = document.getElementById('bondhuVoiceBar');
    if (micBtn) {
      micBtn.className = 'w-8 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center justify-center text-sm shrink-0';
      micBtn.textContent = '🎤';
    }
    if (voiceBar) voiceBar.classList.add('hidden');

    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try { this.mediaRecorder.stop(); } catch (_) {}
    } else if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }

    if (this.gotSpeechResult) {
      const inp = document.getElementById('bondhuInput');
      if (inp && inp.value.trim()) this.handleSend(new Event('submit'));
    }
  },

  async sendAudioToGemini(blob) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const reader = new FileReader();
    reader.onloadend = async () => {
      const audioBase64 = reader.result;
      this.appendUserMessage(isBn ? '🎤 ভয়েস মেসেজ...' : '🎤 Voice message...', null);
      const typingId = this.appendTyping();
      const lang = Store.state?.lang || 'bn';

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 11000);
      try {
        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'citizen', message: '', lang, audioBase64, history: this.history }),
          signal: controller.signal
        });
        clearTimeout(timer);
        document.getElementById(typingId)?.remove();

        if (resp.ok) {
          const data = await resp.json();
          if (data && !data.fallback && data.reply) {
            if (data.transcript) {
              this.history.push({ role: 'user', text: data.transcript });
              this.appendBotMessage(`${isBn ? '🗣️ আপনি বলেছেন:' : '🗣️ You said:'} "${data.transcript}"`);
            }
            this.history.push({ role: 'bot', text: data.reply });
            this.renderBotRichResponse(data, null);
            return;
          }
        }
        App.toast(isBn ? 'ভয়েস প্রসেস করা যায়নি, আবার চেষ্টা করুন।' : 'Could not process voice, try again.', 'warn');
      } catch (_) {
        clearTimeout(timer);
        document.getElementById(typingId)?.remove();
        App.toast(isBn ? 'ভয়েস প্রসেস করতে সময় বেশি লাগছে।' : 'Voice processing timed out.', 'warn');
      }
    };
    reader.readAsDataURL(blob);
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

    // 1. Fire / Agun -> Step-by-step Action Plan + Call 16163 / 999
    if (/আগুন|agun|fire|বিস্ফোরণ|blast|dhoya|ধোঁয়া/.test(q)) {
      return {
        reply: isBn
          ? '🚨 **অগ্নিকাণ্ডে এখনই যা করবেন:**\n১. শান্ত থাকুন ও লিফট বাদ দিয়ে সিঁড়ি দিয়ে দ্রুত বের হয়ে যান।\n২. নিরাপদ হলে মেইন বিদ্যুৎ ও গ্যাস লাইন বন্ধ করুন।\n৩. ধোঁয়া থাকলে ভেজা কাপড় দিয়ে নাক-মুখ ঢেকে নিচু হয়ে বের হোন।\n৪. নিচের বাটনে ক্লিক করে এখনই **ফায়ার সার্ভিস (১৬১৬৩)** বা **৯৯৯**-এ কল করুন!'
          : '🚨 **Fire Emergency — What to do right now:**\n1. Stay calm and evacuate immediately using stairs (never elevators).\n2. Shut off main power and gas valves only if safe.\n3. Cover your nose/mouth with a wet cloth and stay low under smoke.\n4. Call **Fire Service (16163)** or **999** immediately below!',
        sosCall: { num: '16163', label: isBn ? '🚒 ফায়ার সার্ভিস (১৬১৬৩)' : '🚒 Call Fire Service (16163)', altNum: '999' }
      };
    }

    // 2. Gas Leak
    if (/গ্যাস লিক|gas leak|gas|গ্যাস/.test(q) && /লিক|leak|গন্ধ|smell|আগুন|agun/.test(q)) {
      return {
        reply: isBn
          ? '🚨 **গ্যাস লিকেজে এখনই যা করবেন:**\n১. কোনো লাইট/ফ্যানের সুইচ অন-অফ বা আগুন জ্বালাবেন না।\n২. সব দরজা-জানালা খুলে দিয়ে বাসা থেকে বের হয়ে যান।\n৩. বাইরে থেকে **তিতাস গ্যাস (১৬৪৯৬)** বা **৯৯৯**-এ কল করুন।'
          : '🚨 **Gas Leak — What to do right now:**\n1. Do NOT touch electrical switches, lighters, or flames.\n2. Open all doors/windows and evacuate the building.\n3. Call **Titas Gas (16496)** or **999** from outside.',
        sosCall: { num: '16496', label: isBn ? '🔥 তিতাস গ্যাস (১৬৪৯৬)' : '🔥 Call Titas Gas (16496)', altNum: '999' }
      };
    }

    // 3. Crime / Accident / Chintai
    if (/ছিনতাই|chintai|ডাকাতি|dakati|হামলা|hamla|দুর্ঘটনা|accident|attack|robbery|maramari/.test(q)) {
      return {
        reply: isBn
          ? '🚨 **জরুরি নিরাপত্তায় এখনই যা করবেন:**\n১. নিরাপদ ও জনসমাগমপূর্ণ স্থানে সরে যান।\n২. নিচের বাটনে ক্লিক করে **৯৯৯**-এ কল করুন এবং আপনার এলাকার নাম বলুন।\n৩. চাইলে চ্যাটের **📍 GPS বাটন** দিয়ে লোকেশন শেয়ার করুন।'
          : '🚨 **Emergency Safety — What to do right now:**\n1. Move to a safe, populated area immediately.\n2. Tap below to call **999** and state your exact location.\n3. Use the **📍 GPS button** in chat to grab your coordinates.',
        sosCall: { num: '999', label: isBn ? '🚓 জরুরি ৯৯৯ কল করুন' : '🚓 Call Emergency 999' }
      };
    }

    // 4. Corruption / Durniti / Ghush -> Action Plan + ACC 106 + Auto-fill Complaint
    if (/দুর্নীতি|durniti|ঘুষ|ghush|bribe|corruption|chanda|চাঁদা/.test(q)) {
      return {
        reply: isBn
          ? '⚖️ **ঘুষ বা দুর্নীতির বিরুদ্ধে এখনই যা করবেন:**\n১. ঘটনার তারিখ, অফিসের নাম, কর্মকর্তার পদবি ও রসিদ/প্রমাণ সংরক্ষণ করুন।\n২. সরাসরি **দুদক হেল্পলাইন ১০৬**-এ টোল-ফ্রি কল করে গোপনে অভিযোগ জানান।\n৩. নিচের বাটন দিয়ে আমাদের পোর্টালেও আনুষ্ঠানিক অভিযোগ দাখিল করতে পারেন।'
          : '⚖️ **Bribery / Corruption — What to do right now:**\n1. Record the date, office name, officer designation, and any receipt/evidence.\n2. Call **ACC Helpline 106** (toll-free & confidential).\n3. You can also file a formal complaint below.',
        sosCall: { num: '106', label: isBn ? '⚖️ দুদক হেল্পলাইন (১০৬)' : '⚖️ Call ACC Helpline (106)' },
        complaintDraft: {
          detected: true,
          district: 'ঢাকা',
          category: 'corruption',
          area: '',
          description: text
        },
        emergency: {
          detected: true,
          level: 'High',
          score: 74,
          recommendedDept: 'ACC / দুদক (106)',
          immediateAction: isBn ? 'প্রমাণ সংরক্ষণ করুন ও ১০৬-এ কল করুন।' : 'Preserve evidence and call 106.'
        }
      };
    }

    return null;
  },

  // Natural conversational fallback if Gemini API is offline/rate-limited
  localSmartFallback(text, hasPhoto) {
    const isBn = (Store.state?.lang || 'bn') === 'bn';
    const q = text.toLowerCase().trim();

    if (!hasPhoto && /^(hi|hello|hey|salam|assalamu|হ্যালো|হাই|সালাম)/.test(q)) {
      return { reply: isBn ? 'হ্যালো! কেমন আছেন? বলুন আজ আপনাকে কীভাবে সাহায্য করতে পারি?' : 'Hey there! How can I help you today?' };
    }
    if (!hasPhoto && /(ki koro|kemon acho|kmn acho|কেমন আছ|কি কর|কী কর)/.test(q)) {
      return { reply: isBn ? 'আমি ভালো আছি, আর আপনার সাহায্য করার জন্যই এখানে আছি! 😊 আপনার এলাকার কোনো সমস্যা বা সরকারি সেবা নিয়ে কিছু জানতে চান?' : 'Doing great and ready to help! 😊 What can I assist you with today?' };
    }
    if (!hasPhoto && /(problem ache|somossa|সমস্যা আছে|অভিযোগ আছে|অভিযোগ জানাবো|অভিযোগ করবো|ovijog|help me)/.test(q) && q.length < 45) {
      return { reply: isBn ? 'অবশ্যই! কোন এলাকায় (যেমন: মিরপুর ১০, উত্তরা) এবং কী সমস্যা—রাস্তা, ড্রেন, ময়লা নাকি ঘুষ? সংক্ষেপে বলুন বা 📷 ছবি দিন, আমি ফর্ম রেডি করে দিচ্ছি।' : 'Sure! Which area (e.g. Mirpur 10, Uttara) and what issue—road, drain, waste, or bribery? Tell me briefly or attach a 📷 photo.' };
    }
    if (!hasPhoto && /(thanks|thank you|ধন্যবাদ|tnx|thnx)/.test(q)) {
      return { reply: isBn ? 'আপনাকেও ধন্যবাদ! যেকোনো প্রয়োজনে আবার নক করবেন। 😊' : 'You are welcome! Feel free to reach out anytime. 😊' };
    }

    const isIssue = hasPhoto || /ম্যানহোল|manhole|রাস্তা|rasta|road|ড্রেন|drain|জলাবদ্ধ|jolaboddho|pani|water|ময়লা|moyla|বর্জ্য|borjo|garbage|ডেঙ্গু|dengue|mosha|মশা|ফগিং|fogging|সড়কবাতি|bati|light|streetlight|ঘুষ|ghush|durniti|bribe|বিদ্যুৎ|current|bidyut|গর্ত|gorto|pothole/.test(q);
    if (isIssue) {
      let category = 'road';
      if (/ড্রেন|drain|জলাবদ্ধ|water/.test(q)) category = 'water';
      else if (/ময়লা|বর্জ্য|garbage|ডেঙ্গু|dengue|ফগিং|fogging/.test(q)) category = 'waste';
      else if (/ঘুষ|bribe|দুর্নীতি/.test(q)) category = 'corruption';
      else if (/দাম|price|overcharge/.test(q)) category = 'consumer';
      const critical = /ম্যানহোল|manhole|বিদ্যুতের তার|ধসে|collapse/.test(q);
      const areaMatch = text.match(/(মিরপুর[\s\-\d]*|ধানমন্ডি[\s\-\d]*|উত্তরা[\s\-\d]*|গুলশান[\s\-\d]*|বনানী|মোহাম্মদপুর[\s\-\d]*|আগ্রাবাদ|Mirpur[\s\-\d]*|Dhanmondi[\s\-\d]*|Uttara[\s\-\d]*|Mohammadpur[\s\-\d]*)/i);
      return {
        reply: isBn
          ? 'বুঝতে পেরেছি! বিষয়টি গুরুত্বের সাথে দেখা দরকার। আপনি চাইলে নিচের বাটন থেকে **সরাসরি দাখিল** করতে পারেন অথবা **অভিযোগ ফর্মে অটো-ফিল** করে নিতে পারেন।'
          : 'Got it! This needs attention. You can **Direct Submit** right here or **Auto-Fill the Form** below.',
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
        ? 'আরেকটু বিস্তারিত বললে আমি আরও ভালোভাবে সাহায্য করতে পারব! কোনো নাগরিক সমস্যা, সরকারি ফি, নাকি জরুরি হেল্পলাইন সম্পর্কে জানতে চান?'
        : 'Could you share a bit more detail? I can help with civic complaints, govt fees, or emergency info!'
    };
  },

  async handleSend(e) {
    if (e && e.preventDefault) e.preventDefault();
    const inp = document.getElementById('bondhuInput');
    const text = (inp?.value || '').trim();
    const photo = this.pendingPhoto;
    if (!text && !photo) return;

    this.appendUserMessage(text, photo);
    if (text) this.history.push({ role: 'user', text });
    if (inp) inp.value = '';
    this.clearPhoto();

    if (text) {
      const trackReply = await this.checkTrackingId(text);
      if (trackReply) {
        this.history.push({ role: 'bot', text: trackReply });
        return this.appendBotMessage(trackReply);
      }
    }

    const instant = this.checkInstantResponse(text, Boolean(photo));
    if (instant) {
      this.history.push({ role: 'bot', text: instant.reply });
      return this.renderBotRichResponse(instant, photo);
    }

    const typingId = this.appendTyping();
    const lang = Store.state?.lang || 'bn';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'citizen',
          message: text,
          lang,
          imageBase64: photo || '',
          history: this.history.slice(-8)
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      document.getElementById(typingId)?.remove();

      if (resp.ok) {
        const data = await resp.json();
        if (data && !data.fallback && data.reply) {
          this.history.push({ role: 'bot', text: data.reply });
          this.renderBotRichResponse(data, photo);
          return;
        }
      }
      const fb = this.localSmartFallback(text, Boolean(photo));
      this.history.push({ role: 'bot', text: fb.reply });
      this.renderBotRichResponse(fb, photo);
    } catch (_) {
      clearTimeout(timer);
      document.getElementById(typingId)?.remove();
      const fb = this.localSmartFallback(text, Boolean(photo));
      this.history.push({ role: 'bot', text: fb.reply });
      this.renderBotRichResponse(fb, photo);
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
    const safeArg = String(text || '').replace(/'/g, "\\'").replace(/\n/g, ' ');
    div.innerHTML = `
      <div class="max-w-[92%] rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 shadow-sm text-slate-800 dark:text-slate-100">
        <p class="whitespace-pre-line leading-relaxed">${formatted}</p>
        ${extraHtml}
        <div class="flex items-center justify-end gap-1 mt-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/70">
          <button type="button" onclick="Chatbot.speakText('${safeArg}')" title="শুনুন (Voice)" class="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] opacity-75 hover:opacity-100">🔊</button>
          <button type="button" onclick="Chatbot.copyText('${safeArg}')" title="কপি করুন" class="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] opacity-75 hover:opacity-100">📋</button>
        </div>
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
      div.innerHTML = `<div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs text-slate-500 animate-pulse">⚡ বন্ধু AI লিখছে...</div>`;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }
    return id;
  }
};

document.addEventListener('DOMContentLoaded', () => Chatbot.init());
