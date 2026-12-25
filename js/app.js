/* =========================================================
   CITIZEN PORTAL UI CONTROLLER (NagorikBondhu v5.0)
   - Clean 4-item navigation + Mobile Bottom Nav
   - Universal live search across all services
   - Citizen-only Firebase Auth (Phone or Email + Password)
   ========================================================= */
const App = {
  activeTab: 'home',
  authMode: 'login',
  deferredPwaPrompt: null,

  init() {
    Store.load();
    this.applyTheme();
    this.applyFontScale();
    this.applyLanguage();
    this.initAuthListener();
    this.bindSearchEvents();
    this.initPwa();

    // Render all modules cleanly
    Services.renderGovtFees();
    Services.renderBloodDonors();
    Services.convertLand();
    Services.calcBrtaFare();
    if (typeof Services.renderMarketPrices === 'function') Services.renderMarketPrices();
    Services.renderCityHub();
    Services.renderLeaderboard();
    Services.renderMyComplaintsList();
    if (typeof Services.renderMarketPrices === 'function') Services.renderMarketPrices();
    this.renderDashboardKPIs();
    this.updateHeaderUserUI();
    this.switchTab('home');

    // Start public Firestore listeners
    Store.initPublicListeners(() => {
      Services.renderLeaderboard();
      Services.renderCityHub();
      Services.renderBloodDonors();
      Services.renderMapHazards();
      this.renderDashboardKPIs();
    });
  },

  initAuthListener() {
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbAuth) return;
    window.fbAuth.onAuthStateChanged(async (fbUser) => {
      if (fbUser) {
        let existing = Store.state.users.find(u => u.id === fbUser.uid);
        let remoteProfile = null;
        if (window.fbDb) {
          try {
            const snap = await window.fbDb.collection('leaderboard').doc(fbUser.uid).get();
            if (snap.exists) remoteProfile = snap.data();
          } catch (_) {}
        }

        const pickSafeName = (...candidates) => {
          for (const raw of candidates) {
            const s = String(raw || '').trim();
            if (!s) continue;
            if (Validator.isValidBdPhone(s) || /@nagorikbondhu\.app$/i.test(s)) continue;
            if (s.includes('@')) continue;
            return s;
          }
          return Store.state.lang === 'bn' ? 'নাগরিক' : 'Citizen';
        };

        const resolvedName = pickSafeName(
          remoteProfile?.name,
          fbUser.displayName,
          existing?.name
        );

        if (!existing) {
          existing = {
            id: fbUser.uid,
            name: resolvedName,
            email: fbUser.email || '',
            district: remoteProfile?.district || 'ঢাকা',
            bloodGroup: remoteProfile?.bloodGroup || 'O+',
            activeDonor: Boolean(remoteProfile?.activeDonor),
            points: Number(remoteProfile?.points ?? 10),
            monthlyPoints: Number(remoteProfile?.monthlyPoints ?? 10),
            complaints: Number(remoteProfile?.complaints ?? 0),
            pins: Number(remoteProfile?.pins ?? 0),
            blood: Number(remoteProfile?.blood ?? 0),
            kudos: Number(remoteProfile?.kudos ?? 0),
            streak: Number(remoteProfile?.streak ?? 1)
          };
          Store.state.users.push(existing);
          if (!remoteProfile) Store.syncUserLeaderboard(existing);
        } else {
          if (resolvedName && resolvedName !== 'নাগরিক' && resolvedName !== 'Citizen') {
            existing.name = resolvedName;
          }
          if (fbUser.email && !existing.email) existing.email = fbUser.email;
        }
        Store.state.currentUserId = fbUser.uid;
        Store.save();
        Store.initUserPrivateListeners(fbUser.uid, () => {
          Services.renderMyComplaintsList();
          Services.renderCityTickets();
          this.renderDashboardKPIs();
          this.renderProfile();
        });
      } else {
        Store.state.currentUserId = null;
        Store.save();
      }
      this.updateHeaderUserUI();
      Services.renderMyComplaintsList();
      Services.renderLeaderboard();
      this.renderDashboardKPIs();
      this.renderProfile();
    });
  },

  // --- NAVIGATION (4 primary tabs + sub-service routing) ---
  switchTab(tabId, subTab = null) {
    this.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    const target = document.getElementById(`tab-${tabId}`);
    if (target) target.classList.remove('hidden');

    // Map sub-pages to "services" highlight in nav
    const servicePages = ['services', 'cityhub', 'health', 'fees', 'legal', 'land', 'commute', 'market', 'leaderboard'];
    const navKey = servicePages.includes(tabId) ? 'services' : tabId;

    document.querySelectorAll('.desktop-nav-link').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.nav === navKey);
    });
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.nav === navKey);
    });

    if (tabId === 'map') Services.initMap();
    if (tabId === 'cityhub') {
      if (subTab) Services.setCitySubTab(subTab);
      Services.renderCityHub();
    }
    if (tabId === 'complaints') Services.renderMyComplaintsList();
    if (tabId === 'leaderboard') Services.renderLeaderboard();
    if (tabId === 'health') Services.renderBloodDonors();
    if (tabId === 'market') Services.renderMarketPrices();
    if (tabId === 'profile') this.renderProfile();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  // --- UNIVERSAL SEARCH ---
  bindSearchEvents() {
    const input = document.getElementById('heroSearchInput');
    const dropdown = document.getElementById('heroSearchResults');
    if (!input || !dropdown) return;

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        dropdown.classList.add('hidden');
        return;
      }
      const isBn = Store.state.lang === 'bn';
      const matches = NBData.SEARCH_ITEMS.filter(item =>
        item.titleBn.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.keys.toLowerCase().includes(q)
      ).slice(0, 6);

      if (!matches.length) {
        dropdown.innerHTML = `<div class="p-4 text-sm text-slate-500 text-center">${isBn ? 'কোনো সেবা পাওয়া যায়নি। অন্য শব্দে খুঁজুন।' : 'No matching service found.'}</div>`;
      } else {
        dropdown.innerHTML = matches.map(m => `
          <button type="button" onclick="App.selectSearchResult('${m.id}')" class="w-full text-left px-4 py-3 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 last:border-0 transition">
            <span class="font-semibold text-sm text-slate-800 dark:text-slate-100">${Validator.escapeHtml(isBn ? m.titleBn : m.titleEn)}</span>
            <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-bold shrink-0">${Validator.escapeHtml(isBn ? m.catBn : m.catEn)}</span>
          </button>`).join('');
      }
      dropdown.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!input.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.add('hidden');
      }
    });
  },

  selectSearchResult(id) {
    const item = NBData.SEARCH_ITEMS.find(x => x.id === id);
    document.getElementById('heroSearchResults')?.classList.add('hidden');
    const inp = document.getElementById('heroSearchInput');
    if (inp) inp.value = '';
    if (!item) return;
    if (item.action === 'sos') return this.openSosModal();
    this.switchTab(item.tab, item.sub || null);
  },

  // --- MODALS (SOS & CITIZEN AUTH) ---
  openSosModal(preset = null) {
    document.getElementById('sosModal')?.classList.remove('hidden');
    if (preset) Services.dispatchEmergency(preset);
  },

  closeSosModal() {
    document.getElementById('sosModal')?.classList.add('hidden');
  },

  openAuthModal(mode = 'login') {
    this.setAuthMode(mode);
    document.getElementById('authModal')?.classList.remove('hidden');
  },

  closeAuthModal() {
    document.getElementById('authModal')?.classList.add('hidden');
  },

  setAuthMode(mode) {
    this.authMode = mode;
    const isSignup = mode === 'signup';
    const isForgot = mode === 'forgot';
    const isBn = Store.state.lang === 'bn';
    document.getElementById('authSignupFields')?.classList.toggle('hidden', !isSignup);
    document.getElementById('authForgotNote')?.classList.toggle('hidden', !isForgot);
    document.getElementById('authForgotWrap')?.classList.toggle('hidden', isSignup || isForgot);
    const pwdInput = document.getElementById('authPassword');
    if (pwdInput) {
      pwdInput.classList.toggle('hidden', isForgot);
      pwdInput.required = !isForgot;
      if (isForgot) pwdInput.value = '';
    }
    const idInput = document.getElementById('authIdentifier');
    if (idInput) {
      idInput.placeholder = isForgot
        ? (isBn ? 'আপনার নিবন্ধিত ইমেইল ঠিকানা' : 'Your registered email address')
        : (isBn ? 'মোবাইল নম্বর (01XXXXXXXXX) অথবা ইমেইল' : 'Mobile number (01XXXXXXXXX) or email');
    }
    const forgotNote = document.getElementById('authForgotNote');
    if (forgotNote) {
      forgotNote.textContent = isBn
        ? 'আপনার নিবন্ধিত ইমেইল দিন। আমরা পাসওয়ার্ড রিসেট লিংক পাঠিয়ে দেব।'
        : 'Enter your registered email address and we will send a password reset link.';
    }
    const forgotBtn = document.getElementById('authForgotBtn');
    if (forgotBtn) {
      forgotBtn.textContent = isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?';
    }
    const title = document.getElementById('authModalTitle');
    const submitBtn = document.getElementById('authSubmitBtn');
    const toggleBtn = document.getElementById('authModeToggleBtn');
    if (title) {
      title.textContent = isForgot
        ? (isBn ? 'পাসওয়ার্ড রিসেট করুন' : 'Reset Password')
        : isSignup
          ? (isBn ? 'নতুন নাগরিক অ্যাকাউন্ট' : 'Create Citizen Account')
          : (isBn ? 'নাগরিক লগইন' : 'Citizen Sign In');
    }
    if (submitBtn) {
      submitBtn.textContent = isForgot
        ? (isBn ? 'রিসেট লিংক পাঠান' : 'Send Reset Link')
        : isSignup
          ? (isBn ? 'নিবন্ধন করুন' : 'Create Account')
          : (isBn ? 'লগইন করুন' : 'Sign In');
    }
    if (toggleBtn) {
      toggleBtn.textContent = isForgot
        ? (isBn ? 'লগইনে ফিরে যান' : 'Back to Sign In')
        : isSignup
          ? (isBn ? 'ইতিমধ্যে অ্যাকাউন্ট আছে? লগইন করুন' : 'Already have an account? Sign In')
          : (isBn ? 'নতুন ব্যবহারকারী? অ্যাকাউন্ট তৈরি করুন' : 'New here? Create a citizen account');
    }
    Validator.clear(['errAuthGlobal', 'authSuccessMsg']);
  },

  toggleAuthMode() {
    if (this.authMode === 'forgot') {
      this.setAuthMode('login');
      return;
    }
    this.setAuthMode(this.authMode === 'login' ? 'signup' : 'login');
  },

  async submitAuthForm(e) {
    e.preventDefault();
    Validator.clear(['errAuthGlobal', 'authSuccessMsg']);
    const isBn = Store.state.lang === 'bn';
    const identifier = document.getElementById('authIdentifier').value.trim();

    if (this.authMode === 'forgot') {
      if (Validator.isValidBdPhone(identifier)) {
        return Validator.showError(
          'errAuthGlobal',
          isBn
            ? 'মোবাইল নম্বর দিয়ে তৈরি অ্যাকাউন্টের পাসওয়ার্ড ইমেইলে রিসেট করা যায় না। আপনার নিবন্ধিত ইমেইল দিন অথবা অ্যাডমিনের সহায়তা নিন।'
            : 'Accounts created with a mobile number cannot receive email reset links. Please enter a registered email or contact support.'
        );
      }
      if (!Validator.isValidEmail(identifier)) {
        return Validator.showError('errAuthGlobal', isBn ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Please enter a valid email address.');
      }

      const btn = document.getElementById('authSubmitBtn');
      const prevTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = isBn ? 'পাঠানো হচ্ছে...' : 'Sending...';

      try {
        if (window.IS_FIREBASE_CONFIGURED && window.fbAuth) {
          await window.fbAuth.sendPasswordResetEmail(identifier);
          const okMsg = isBn
            ? `পাসওয়ার্ড রিসেট লিংক (${identifier}) ইমেইলে পাঠানো হয়েছে। অনুগ্রহ করে ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।`
            : `Password reset link sent to ${identifier}. Please check your inbox or spam folder.`;
          Validator.showError('authSuccessMsg', okMsg);
          this.toast(isBn ? 'পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে!' : 'Password reset link sent!');
        } else {
          const demoMsg = isBn
            ? `ডেমো মোড: ${identifier} ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।`
            : `Demo mode: Password reset link sent to ${identifier}.`;
          Validator.showError('authSuccessMsg', demoMsg);
          this.toast(demoMsg);
        }
      } catch (err) {
        let msg = err.message || (isBn ? 'রিসেট লিংক পাঠানো যায়নি।' : 'Failed to send reset link.');
        if (err.code === 'auth/user-not-found') {
          msg = isBn ? 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।' : 'No account found with this email address.';
        } else if (err.code === 'auth/invalid-email') {
          msg = isBn ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Please enter a valid email address.';
        } else if (err.code === 'auth/too-many-requests') {
          msg = isBn ? 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' : 'Too many attempts. Please try again later.';
        }
        Validator.showError('errAuthGlobal', msg);
      } finally {
        btn.disabled = false;
        btn.textContent = prevTxt;
      }
      return;
    }

    const password = document.getElementById('authPassword').value;

    let email = identifier;
    let phone = '';
    if (Validator.isValidBdPhone(identifier)) {
      phone = Validator.normalizeBdPhone(identifier);
      email = Validator.phoneToAuthEmail(phone);
    } else if (!Validator.isValidEmail(identifier)) {
      return Validator.showError('errAuthGlobal', isBn ? 'সঠিক মোবাইল নম্বর (01XXXXXXXXX) অথবা ইমেইল দিন।' : 'Enter a valid BD mobile number or email.');
    }
    if (password.length < 6) {
      return Validator.showError('errAuthGlobal', isBn ? 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.');
    }

    const btn = document.getElementById('authSubmitBtn');
    const prevTxt = btn.textContent;
    btn.disabled = true;
    btn.textContent = isBn ? 'অপেক্ষা করুন...' : 'Please wait...';

    try {
      if (window.IS_FIREBASE_CONFIGURED && window.fbAuth) {
        if (this.authMode === 'signup') {
          const name = Validator.cleanText(document.getElementById('authName').value, 80);
          const district = document.getElementById('authDistrict').value || 'ঢাকা';
          if (name.length < 2) {
            throw new Error(isBn ? 'আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
          }
          const cred = await window.fbAuth.createUserWithEmailAndPassword(email, password);
          await cred.user.updateProfile({ displayName: name });
          const newUser = {
            id: cred.user.uid,
            name,
            email,
            district,
            bloodGroup: 'O+',
            activeDonor: false,
            points: 20,
            monthlyPoints: 20,
            complaints: 0,
            pins: 0,
            blood: 0,
            kudos: 0,
            streak: 1
          };
          Store.state.users.push(newUser);
          Store.state.currentUserId = cred.user.uid;
          Store.save();
          await Store.syncUserLeaderboard(newUser);
          await Store.saveUserPrivate(cred.user.uid, phone, email);
          this.toast(isBn ? `স্বাগতম, ${name}! (+২০ পয়েন্ট)` : `Welcome, ${name}! (+20 pts)`);
        } else {
          await window.fbAuth.signInWithEmailAndPassword(email, password);
          this.toast(isBn ? 'সফলভাবে লগইন হয়েছে!' : 'Signed in successfully!');
        }
      } else {
        // Offline demo fallback
        const demoUser = Store.state.users[0];
        Store.state.currentUserId = demoUser.id;
        Store.save();
        this.updateHeaderUserUI();
        this.toast(isBn ? `ডেমো মোডে লগইন: ${demoUser.name}` : `Demo login: ${demoUser.name}`);
      }
      this.closeAuthModal();
    } catch (err) {
      Validator.showError('errAuthGlobal', err.message || (isBn ? 'লগইন ব্যর্থ হয়েছে।' : 'Authentication failed.'));
    } finally {
      btn.disabled = false;
      btn.textContent = prevTxt;
    }
  },

  async logout() {
    Store.clearListeners();
    if (window.IS_FIREBASE_CONFIGURED && window.fbAuth) {
      await window.fbAuth.signOut().catch(() => {});
    }
    Store.state.currentUserId = null;
    Store.save();
    this.updateHeaderUserUI();
    Services.renderMyComplaintsList();
    this.renderProfile();
    this.switchTab('home');
    this.toast(Store.state.lang === 'bn' ? 'সফলভাবে লগআউট হয়েছে।' : 'Signed out.');
  },

  handleHeaderAuthClick() {
    if (Store.getCurrentUser()) this.switchTab('profile');
    else this.openAuthModal('login');
  },

  updateHeaderUserUI() {
    const u = Store.getCurrentUser();
    const isBn = Store.state.lang === 'bn';
    const label = document.getElementById('headerAuthLabel');
    const avatar = document.getElementById('headerAuthAvatar');
    if (label && avatar) {
      if (u) {
        const candidates = [u.name, window.fbAuth?.currentUser?.displayName];
        let displayName = isBn ? 'নাগরিক' : 'Citizen';
        for (const c of candidates) {
          const s = String(c || '').trim();
          if (s && !Validator.isValidBdPhone(s) && !s.includes('@')) {
            displayName = s;
            break;
          }
        }
        label.textContent = displayName;
        label.title = displayName;
        avatar.textContent = displayName.charAt(0).toUpperCase();
        avatar.classList.remove('hidden');
      } else {
        label.textContent = isBn ? 'লগইন' : 'Sign In';
        label.title = '';
        avatar.classList.add('hidden');
      }
    }
  },

  // --- DASHBOARD KPIS & PROFILE ---
  renderDashboardKPIs() {
    const me = Store.getCurrentUser();
    const list = me ? Store.state.complaints.filter(c => c.userId === me.id) : null;
    const stats = list
      ? {
          total: list.length,
          pending: list.filter(c => c.status === 'Submitted').length,
          inProgress: list.filter(c => c.status === 'In Progress').length,
          resolved: list.filter(c => c.status === 'Resolved').length
        }
      : Store.state.publicStats;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('kpiTotal', stats.total || 0);
    set('kpiPending', stats.pending || 0);
    set('kpiInProgress', stats.inProgress || 0);
    set('kpiResolved', stats.resolved || 0);
  },

  renderProfile() {
    const u = Store.getCurrentUser();
    const isBn = Store.state.lang === 'bn';
    const guestBox = document.getElementById('profileGuestBox');
    const mainBox = document.getElementById('profileMainBox');
    if (!guestBox || !mainBox) return;

    if (!u) {
      guestBox.classList.remove('hidden');
      mainBox.classList.add('hidden');
      return;
    }
    guestBox.classList.add('hidden');
    mainBox.classList.remove('hidden');

    const tier = Services.getTierInfo(u.points || 0);
    document.getElementById('profDisplayName').textContent = u.name;
    document.getElementById('profDisplayMeta').textContent = `${u.district || 'ঢাকা'} · ${tier.name} · ${u.points || 0} pts`;
    document.getElementById('editProfName').value = u.name || '';
    document.getElementById('editProfDistrict').value = u.district || 'ঢাকা';
    document.getElementById('editProfBlood').value = u.bloodGroup || 'O+';
    document.getElementById('editProfDonor').checked = Boolean(u.activeDonor);

    const myComps = Store.state.complaints.filter(c => c.userId === u.id);
    const box = document.getElementById('profileComplaintsBox');
    if (box) {
      box.innerHTML = myComps.length ? myComps.map(c => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-sm">
          <div class="flex items-center justify-between">
            <span class="font-mono text-xs font-bold text-civic-primary dark:text-emerald-400">${Validator.escapeHtml(c.id)}</span>
            <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800">${Validator.escapeHtml(c.status)}</span>
          </div>
          <p class="font-semibold">${Validator.escapeHtml(c.area)}, ${Validator.escapeHtml(c.district)}</p>
          ${typeof Services.buildComplaintTrackerHtml === 'function' ? Services.buildComplaintTrackerHtml(c) : ''}
          ${(c.photoData && c.afterPhotoData) ? `
            <div class="grid grid-cols-2 gap-2 pt-1">
              <div><span class="text-[10px] font-bold text-red-600">${isBn ? 'আগে (Before)' : 'Before'}</span><img src="${c.photoData}" class="h-20 w-full rounded-lg object-cover border cursor-pointer" onclick="window.open(this.src,'_blank')" /></div>
              <div><span class="text-[10px] font-bold text-emerald-600">${isBn ? '✅ সমাধানের পর (After)' : '✅ After'}</span><img src="${c.afterPhotoData}" class="h-20 w-full rounded-lg object-cover border-2 border-emerald-400 cursor-pointer" onclick="window.open(this.src,'_blank')" /></div>
            </div>` : ''}
          ${c.adminRemark ? `<p class="text-xs text-civic-primary dark:text-emerald-400">💬 ${Validator.escapeHtml(c.adminRemark)}</p>` : ''}
        </div>`).join('') : `<p class="text-sm text-slate-500">${isBn ? 'কোনো অভিযোগ এখনো দাখিল করা হয়নি।' : 'No complaints submitted yet.'}</p>`;
    }
  },

  // --- ACCESSIBILITY & LANGUAGE ---
  toggleLanguage() {
    Store.state.lang = Store.state.lang === 'bn' ? 'en' : 'bn';
    Store.save();
    this.applyLanguage();
    Services.renderCityHub();
    Services.renderLeaderboard();
    Services.renderGovtFees();
    Services.renderBloodDonors();
    Services.renderMapHazards();
    Services.renderMyComplaintsList();
    Services.calcBrtaFare();
    this.updateHeaderUserUI();
    this.renderProfile();
    if (typeof Chatbot !== 'undefined') Chatbot.syncLanguageUI();
  },

  applyLanguage() {
    const lang = Store.state.lang || 'bn';
    const dict = I18N[lang] || I18N.bn;
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? 'NagorikBondhu — Smart Bangladesh Citizen Portal' : 'নাগরিকবন্ধু (NagorikBondhu) — স্মার্ট বাংলাদেশ নাগরিক সেবা';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.dataset.i18nPlaceholder;
      if (dict[key]) el.placeholder = dict[key];
    });
    const langBtn = document.getElementById('langToggleBtn');
    if (langBtn) langBtn.textContent = lang === 'bn' ? 'EN' : 'বাংলা';
    if (typeof window.applyDeepLanguageSwitch === 'function') window.applyDeepLanguageSwitch(lang);
  },

  toggleTheme() {
    Store.state.theme = Store.state.theme === 'dark' ? 'light' : 'dark';
    Store.save();
    this.applyTheme();
  },

  applyTheme() {
    const isDark = Store.state.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = isDark ? '☀️' : '🌙';
  },

  setFontScale(scale) {
    Store.state.fontScale = String(scale);
    Store.save();
    this.applyFontScale();
  },

  applyFontScale() {
    const html = document.documentElement;
    html.classList.remove('font-scale-100', 'font-scale-112', 'font-scale-125');
    html.classList.add(`font-scale-${Store.state.fontScale || '112'}`);
  },

  // --- PWA INSTALL & OFFLINE SERVICE WORKER ---
  initPwa() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPwaPrompt = e;
      document.getElementById('pwaInstallBtn')?.classList.remove('hidden');
    });
    window.addEventListener('appinstalled', () => {
      this.deferredPwaPrompt = null;
      document.getElementById('pwaInstallBtn')?.classList.add('hidden');
      this.toast(Store.state.lang === 'bn' ? '🎉 নাগরিকবন্ধু অ্যাপ ইনস্টল হয়েছে!' : '🎉 NagorikBondhu App installed!');
    });
  },

  async installPwa() {
    if (!this.deferredPwaPrompt) return;
    this.deferredPwaPrompt.prompt();
    await this.deferredPwaPrompt.userChoice.catch(() => {});
    this.deferredPwaPrompt = null;
    document.getElementById('pwaInstallBtn')?.classList.add('hidden');
  },

  toast(msg, type = 'ok') {
    const wrap = document.getElementById('toastContainer');
    if (!wrap) return;
    const el = document.createElement('div');
    const bg = type === 'warn' ? 'bg-amber-600' : type === 'err' ? 'bg-civic-crimson' : 'bg-slate-900 dark:bg-civic-primary';
    el.className = `${bg} text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold max-w-sm transition transform`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 250);
    }, 3200);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
