/* =========================================================
   ROLE-AWARE REACTIVE STORE (NagorikBondhu v5.0)
   - Separates private user complaints/tickets from public data
   - Syncs cleanly with hardened Firestore collections
   - Graceful offline/LocalStorage fallback for demo previews
   ========================================================= */
const Store = {
  STORAGE_KEY: 'nb_v5_citizen_state',
  state: null,
  _unsubs: [],

  getDefaultState() {
    return {
      lang: 'bn',
      theme: 'light',
      fontScale: '112',
      currentUserId: null,
      hubMode: 'city',
      activeCitySubTab: 'projects',
      selectedCityCode: 'DNCC',
      selectedDivision: 'ঢাকা / Dhaka',
      selectedDistrict: 'ঢাকা (সাভার/আশুলিয়া)',
      kudosGivenIds: [],
      quizDone: false,
      budgetVotedAreas: [],
      ratedProjectIds: [],
      upvotedHazardIds: [],
      publicStats: { total: 3, pending: 1, inProgress: 1, resolved: 1 },
      diggingPermits: [
        { id: 'dg1', area: 'DNCC', roadBn: 'মিরপুর ১১ – কালশী সংযোগ সড়ক', roadEn: 'Mirpur 11 – Kalshi Link Road', agency: 'Dhaka WASA', expiry: '2026-12-18', expired: true },
        { id: 'dg2', area: 'DNCC', roadBn: 'উত্তরা সেক্টর ৭ – রবীন্দ্র সরণি', roadEn: 'Uttara Sector 7 – Rabindra Sarani', agency: 'DESCO', expiry: '2027-01-25', expired: false },
        { id: 'dg3', area: 'DSCC', roadBn: 'ধানমন্ডি ৯/এ – সাতমসজিদ রোড', roadEn: 'Dhanmondi 9/A – Satmasjid Road', agency: 'Titas Gas', expiry: '2026-12-15', expired: true },
        { id: 'dg4', area: 'CCC', roadBn: 'আগ্রাবাদ সিডিএ অ্যাভিনিউ', roadEn: 'Agrabad CDA Avenue', agency: 'Chattogram WASA', expiry: '2027-02-12', expired: false },
        { id: 'dg5', area: 'DISTRICT', roadBn: 'সাভার বাজার বাসস্ট্যান্ড – আশুলিয়া সড়ক', roadEn: 'Savar Bazar – Ashulia Road', agency: 'LGED / Palli Bidyut', expiry: '2026-12-20', expired: true }
      ],
      cityTickets: [
        { id: 'NB-CC-2026-8412', userId: 'u_rafi', authorName: 'রাফি আহমেদ', area: 'DNCC', type: 'নষ্ট সড়কবাতি (LED Streetlight)', location: 'ওয়ার্ড ১৪, রোড ৫, মিরপুর', sla: '24h', step: 2, date: '2026-12-22', adminRemark: 'জোন-৪ ইলেকট্রিক্যাল টিমকে দায়িত্ব দেওয়া হয়েছে।' },
        { id: 'NB-CC-2026-8390', userId: 'u_nusrat', authorName: 'নুসরাত জাহান', area: 'DSCC', type: 'বন্ধ ড্রেন ও জলাবদ্ধতা (Blocked Drain)', location: 'ওয়ার্ড ১৯, ধানমন্ডি', sla: '24h', step: 3, date: '2026-12-21', adminRemark: 'পরিচ্ছন্নতা টিম কাজ শুরু করেছে।' }
      ],
      budgetPoll: [
        { id: 'bp1', labelBn: 'ড্রেনেজ ও জলাবদ্ধতা নিরসন', labelEn: 'Drainage & Waterlogging Relief', votes: 142 },
        { id: 'bp2', labelBn: 'এলইডি সড়কবাতি ও নিরাপত্তা', labelEn: 'LED Streetlights & Safety', votes: 98 },
        { id: 'bp3', labelBn: 'পার্ক, ওয়াকওয়ে ও খেলার মাঠ', labelEn: 'Parks, Walkways & Playgrounds', votes: 76 },
        { id: 'bp4', labelBn: 'মশক নিধন ও আধুনিক বর্জ্য ব্যবস্থাপনা', labelEn: 'Dengue Fogging & Modern Waste (STS)', votes: 118 }
      ],
      projects: [
        { id: 'p1', area: 'DNCC', titleBn: 'মিরপুর ১০ – কালশী ড্রেনেজ ও ফুটপাত উন্নয়ন', titleEn: 'Mirpur 10 – Kalshi Drainage & Footpath Upgrade', contractor: 'Max Infrastructure Ltd.', budget: '৳১২.৫ কোটি', progress: 78, ratingSum: 42, ratingCount: 10 },
        { id: 'p2', area: 'DSCC', titleBn: 'ধানমন্ডি লেক ওয়াকওয়ে ও খাল উদ্ধার প্রকল্প', titleEn: 'Dhanmondi Lake Walkway & Canal Recovery', contractor: 'Spectra Engineers', budget: '৳৯.৮ কোটি', progress: 65, ratingSum: 38, ratingCount: 9 },
        { id: 'p3', area: 'CCC', titleBn: 'চট্টগ্রাম জলাবদ্ধতা নিরসন ও বক্স কালভার্ট', titleEn: 'Chattogram Waterlogging & Box Culvert Project', contractor: 'NDE Engineering', budget: '৳১৮.২ কোটি', progress: 54, ratingSum: 29, ratingCount: 8 },
        { id: 'p4', area: 'KCC', titleBn: 'খুলনা শিববাড়ি – সোনাডাঙ্গা সড়ক প্রশস্তকরণ', titleEn: 'Khulna Shibbari – Sonadanga Road Widening', contractor: 'Toma Construction', budget: '৳৭.৪ কোটি', progress: 82, ratingSum: 36, ratingCount: 8 },
        { id: 'p5', area: 'RCC', titleBn: 'রাজশাহী পদ্মা গার্ডেন ও স্মার্ট সড়কবাতি', titleEn: 'Rajshahi Padma Garden & Smart LED Lighting', contractor: 'Padma Builders', budget: '৳৬.১ কোটি', progress: 91, ratingSum: 47, ratingCount: 10 },
        { id: 'p6', area: 'DISTRICT', titleBn: 'সাভার – আশুলিয়া উপজেলা সড়ক সংস্কার (LGED)', titleEn: 'Savar – Ashulia Upazila Road Rehab (LGED)', contractor: 'RFL Infra Works', budget: '৳৫.৩ কোটি', progress: 60, ratingSum: 24, ratingCount: 7 }
      ],
      sanitation: [
        { id: 's1', area: 'DNCC', wardBn: 'ওয়ার্ড ১৪ (মিরপুর)', wardEn: 'Ward 14 (Mirpur)', fogging: 'সকাল ৭:০০ ও বিকাল ৪:৩০', stsStatus: 'নিয়মিত (সকাল ৮টা)' },
        { id: 's2', area: 'DSCC', wardBn: 'ওয়ার্ড ১৯ (ধানমন্ডি)', wardEn: 'Ward 19 (Dhanmondi)', fogging: 'বিকাল ৪:০০ – ৬:০০', stsStatus: 'নিয়মিত (সকাল ৭:৩০)' },
        { id: 's3', area: 'CCC', wardBn: 'ওয়ার্ড ২৪ (আগ্রাবাদ)', wardEn: 'Ward 24 (Agrabad)', fogging: 'বিকাল ৪:৩০ – ৬:৩০', stsStatus: 'সন্ধ্যা ৬:০০ (ভ্যান সার্ভিস)' }
      ],
      missions: [
        { id: 'm_comp', titleBn: '১টি আনুষ্ঠানিক অভিযোগপত্র দাখিল করুন', titleEn: 'File 1 formal civic complaint', progress: 0, target: 1, reward: 25, claimed: false },
        { id: 'm_pin', titleBn: 'মানচিত্রে ১টি এলাকার সমস্যা পিন করুন', titleEn: 'Pin 1 local hazard on the map', progress: 0, target: 1, reward: 25, claimed: false },
        { id: 'm_kudos', titleBn: '১ জন নাগরিককে ধন্যবাদ (Kudos) জানান', titleEn: 'Send Kudos to 1 active citizen', progress: 0, target: 1, reward: 25, claimed: false }
      ],
      activities: [
        { id: 'act1', bn: 'রাফি আহমেদ মিরপুর ১০-এ সড়কবাতির সমস্যা পিন করেছেন (+২০)।', en: 'Rafi Ahmed pinned a streetlight issue in Mirpur 10 (+20 pts).', time: '৫ মি. আগে' },
        { id: 'act2', bn: 'নুসরাত জাহান O- রক্তদাতা হিসেবে নিবন্ধিত হয়েছেন (+১০০)।', en: 'Nusrat Jahan registered as an O- blood donor (+100 pts).', time: '১৮ মি. আগে' }
      ],
      users: [
        { id: 'u_rafi', name: 'রাফি আহমেদ', district: 'ঢাকা', bloodGroup: 'O+', activeDonor: true, points: 420, monthlyPoints: 195, complaints: 6, pins: 5, blood: 1, kudos: 14, streak: 9 },
        { id: 'u_nusrat', name: 'নুসরাত জাহান', district: 'চট্টগ্রাম', bloodGroup: 'O-', activeDonor: true, points: 365, monthlyPoints: 170, complaints: 5, pins: 3, blood: 2, kudos: 11, streak: 7 },
        { id: 'u_karim', name: 'কামরুল ইসলাম', district: 'সিলেট', bloodGroup: 'A+', activeDonor: false, points: 310, monthlyPoints: 140, complaints: 4, pins: 4, blood: 0, kudos: 8, streak: 6 },
        { id: 'u_mim', name: 'সাদিয়া আফরিন মিম', district: 'রাজশাহী', bloodGroup: 'AB+', activeDonor: false, points: 190, monthlyPoints: 95, complaints: 2, pins: 3, blood: 0, kudos: 4, streak: 3 }
      ],
      complaints: [
        { id: 'NB-2026-4102', userId: 'u_rafi', authorName: 'রাফি আহমেদ', date: '2026-12-20', category: 'road', department: 'DNCC (Zone 4)', district: 'ঢাকা', area: 'মিরপুর ১০', status: 'In Progress', draft: 'মিরপুর ১০ নম্বর গোলচত্বরের পার্শ্ববর্তী সড়কে বড় গর্ত সৃষ্টি হয়েছে।', adminRemark: 'ইঞ্জিনিয়ারিং শাখা পরিদর্শন করেছে; সংস্কার কাজ চলমান।' },
        { id: 'NB-2026-4088', userId: 'u_nusrat', authorName: 'নুসরাত জাহান', date: '2026-12-18', category: 'water', department: 'DSCC / WASA', district: 'ঢাকা', area: 'ধানমন্ডি ৯/এ', status: 'Submitted', draft: 'সামান্য বৃষ্টিতেই সড়কে জলাবদ্ধতা তৈরি হচ্ছে।', adminRemark: '' },
        { id: 'NB-2026-4015', userId: 'u_karim', authorName: 'কামরুল ইসলাম', date: '2026-12-12', category: 'waste', department: 'CCC Waste Mgmt', district: 'চট্টগ্রাম', area: 'আগ্রাবাদ', status: 'Resolved', draft: 'নিয়মিত বর্জ্য অপসারণের আবেদন।', adminRemark: 'প্রতিদিন সকাল ৭টায় বর্জ্য সংগ্রহ নিশ্চিত করা হয়েছে।' }
      ],
      hazards: [
        { id: 'hz_101', title: 'মিরপুর ১০ ভাঙা সড়ক ও ম্যানহোল খোলা', category: 'Road', lat: 23.8069, lng: 90.3687, status: 'Open', upvotes: 18 },
        { id: 'hz_102', title: 'ধানমন্ডি ২৭ জলাবদ্ধতা', category: 'Waterlogging', lat: 23.7561, lng: 90.3752, status: 'In Progress', upvotes: 12 },
        { id: 'hz_103', title: 'উত্তরা সেক্টর ৭ নষ্ট সড়কবাতি', category: 'Streetlight', lat: 23.8679, lng: 90.4001, status: 'Resolved', upvotes: 9 }
      ],
      donors: [
        { id: 'dn_1', name: 'রাফি আহমেদ', group: 'O+', district: 'ঢাকা', area: 'মিরপুর-১০', phone: '01711223344', lastDonated: '2026-08-15', verified: true },
        { id: 'dn_2', name: 'নুসরাত জাহান', group: 'O-', district: 'চট্টগ্রাম', area: 'আগ্রাবাদ', phone: '01819445566', lastDonated: '2026-11-10', verified: true },
        { id: 'dn_4', name: 'কামরুল ইসলাম', group: 'A+', district: 'সিলেট', area: 'জিন্দাবাজার', phone: '01612889900', lastDonated: '', verified: false }
      ]
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      const defaults = this.getDefaultState();
      this.state = raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch (e) {
      this.state = this.getDefaultState();
    }
  },

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {}
  },

  clearListeners() {
    this._unsubs.forEach(fn => { try { fn(); } catch (e) {} });
    this._unsubs = [];
  },

  // Attach real-time Firestore listeners respecting citizen privacy rules
  initPublicListeners(onChange) {
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbDb) return;
    const db = window.fbDb;

    const watchCollection = (colName, stateKey, orderField = null) => {
      try {
        let ref = db.collection(colName);
        if (orderField) ref = ref.orderBy(orderField, 'desc').limit(50);
        const unsub = ref.onSnapshot(snap => {
          if (!snap.empty) {
            this.state[stateKey] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            this.save();
            if (onChange) onChange(stateKey);
          }
        }, err => console.warn(`Listener (${colName}):`, err.code || err.message));
        this._unsubs.push(unsub);
      } catch (e) {}
    };

    watchCollection('leaderboard', 'users');
    watchCollection('hazards', 'hazards');
    watchCollection('donors', 'donors');
    watchCollection('projects', 'projects');
    watchCollection('sanitation', 'sanitation');
    watchCollection('digging_permits', 'diggingPermits');
    watchCollection('budget_poll', 'budgetPoll');
    watchCollection('activities', 'activities', 'createdAt');

    try {
      const unsubStats = db.collection('public_stats').doc('overview').onSnapshot(doc => {
        if (doc.exists) {
          this.state.publicStats = { ...this.state.publicStats, ...doc.data() };
          this.save();
          if (onChange) onChange('publicStats');
        }
      }, () => {});
      this._unsubs.push(unsubStats);
    } catch (e) {}
  },

  // Attach private listeners ONLY for the signed-in citizen's own complaints & tickets
  initUserPrivateListeners(uid, onChange) {
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbDb || !uid) return;
    const db = window.fbDb;

    try {
      const u1 = db.collection('complaints').where('userId', '==', uid).onSnapshot(snap => {
        const mine = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        this.state.complaints = mine;
        this.save();
        if (onChange) onChange('complaints');
      }, err => console.warn('My complaints listener:', err.code || err.message));
      this._unsubs.push(u1);
    } catch (e) {}

    try {
      const u2 = db.collection('city_tickets').where('userId', '==', uid).onSnapshot(snap => {
        const mine = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        this.state.cityTickets = mine;
        this.save();
        if (onChange) onChange('cityTickets');
      }, err => console.warn('My tickets listener:', err.code || err.message));
      this._unsubs.push(u2);
    } catch (e) {}
  },

  getCurrentUser() {
    return this.state.users.find(u => u.id === this.state.currentUserId) || null;
  },

  async syncUserLeaderboard(userObj) {
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbDb || !window.fbAuth?.currentUser) return;
    const uid = window.fbAuth.currentUser.uid;
    if (userObj.id !== uid) return;
    try {
      const publicDoc = {
        name: userObj.name,
        district: userObj.district || 'ঢাকা',
        bloodGroup: userObj.bloodGroup || 'O+',
        activeDonor: Boolean(userObj.activeDonor),
        points: Number(userObj.points || 0),
        monthlyPoints: Number(userObj.monthlyPoints || 0),
        complaints: Number(userObj.complaints || 0),
        pins: Number(userObj.pins || 0),
        blood: Number(userObj.blood || 0),
        kudos: Number(userObj.kudos || 0),
        streak: Number(userObj.streak || 1),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      await window.fbDb.collection('leaderboard').doc(uid).set(publicDoc, { merge: true });
    } catch (err) {
      console.warn('Leaderboard sync skipped:', err.code || err.message);
    }
  },

  async saveUserPrivate(uid, phone, email) {
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbDb || !uid) return;
    try {
      await window.fbDb.collection('users_private').doc(uid).set({
        phone: phone || '',
        email: email || '',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.warn('Private profile sync skipped:', err.code || err.message);
    }
  },

  async createComplaint(record) {
    this.state.complaints.unshift(record);
    this.save();
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('complaints').doc(record.id).set({
          ...record,
          userId: window.fbAuth.currentUser.uid,
          status: 'Submitted',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('Complaint save error:', err);
      }
    }
  },

  async createCityTicket(record) {
    this.state.cityTickets.unshift(record);
    this.save();
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('city_tickets').doc(record.id).set({
          ...record,
          userId: window.fbAuth.currentUser.uid,
          step: 1,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('City ticket save error:', err);
      }
    }
  },

  async createHazard(record) {
    this.state.hazards.unshift(record);
    this.save();
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('hazards').doc(record.id).set({
          ...record,
          createdBy: window.fbAuth.currentUser.uid,
          status: 'Open',
          upvotedBy: [window.fbAuth.currentUser.uid],
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('Hazard save error:', err);
      }
    }
  },

  async upvoteHazardRemote(id, newCount) {
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('hazards').doc(String(id)).update({
          upvotes: newCount,
          upvotedBy: firebase.firestore.FieldValue.arrayUnion(window.fbAuth.currentUser.uid)
        });
      } catch (err) {
        console.warn('Upvote sync:', err.code || err.message);
      }
    }
  },

  async createDonor(record) {
    const uid = window.fbAuth?.currentUser?.uid || this.state.currentUserId || '';
    const fullRecord = { ...record, ownerId: uid };
    this.state.donors.unshift(fullRecord);
    this.save();
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('donors').doc(record.id).set({
          ...fullRecord,
          verified: false,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('Donor save error:', err);
      }
    }
  },

  async deleteDonor(donorId) {
    this.state.donors = (this.state.donors || []).filter(d => String(d.id) !== String(donorId));
    this.save();
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('donors').doc(String(donorId)).delete();
      } catch (err) {
        console.warn('Remote donor delete:', err.code || err.message);
      }
    }
  },

  async updateDonorLastDate(donorId, dateStr) {
    const d = (this.state.donors || []).find(x => String(x.id) === String(donorId));
    if (d) {
      d.lastDonated = dateStr;
      this.save();
    }
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('donors').doc(String(donorId)).update({
          lastDonated: dateStr,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.warn('Remote donor date update:', err.code || err.message);
      }
    }
  },

  async rateProjectRemote(project) {
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('projects').doc(String(project.id)).update({
          ratingSum: project.ratingSum,
          ratingCount: project.ratingCount,
          ratedBy: firebase.firestore.FieldValue.arrayUnion(window.fbAuth.currentUser.uid)
        });
      } catch (err) {
        console.warn('Project rating sync:', err.code || err.message);
      }
    }
  },

  async voteBudgetRemote(pollItem) {
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('budget_poll').doc(String(pollItem.id)).update({
          votes: pollItem.votes
        });
      } catch (err) {
        console.warn('Budget vote sync:', err.code || err.message);
      }
    }
  },

  async sendKudosRemote(targetUser) {
    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      try {
        await window.fbDb.collection('leaderboard').doc(String(targetUser.id)).update({
          kudos: targetUser.kudos,
          points: targetUser.points,
          monthlyPoints: targetUser.monthlyPoints,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.warn('Kudos sync:', err.code || err.message);
      }
    }
  },

  awardPoints(pts, statKey = null, missionId = null) {
    const u = this.getCurrentUser();
    if (u) {
      u.points = (u.points || 0) + pts;
      u.monthlyPoints = (u.monthlyPoints || 0) + pts;
      if (statKey && typeof u[statKey] === 'number') u[statKey] += 1;
      this.syncUserLeaderboard(u);
    }
    if (missionId) {
      const m = this.state.missions.find(x => x.id === missionId);
      if (m && m.progress < m.target) m.progress += 1;
    }
    this.save();
    if (typeof App !== 'undefined') App.updateHeaderUserUI();
    if (typeof Services !== 'undefined') Services.renderLeaderboard();
  },

  addActivity(bn, en) {
    const item = {
      id: 'act_' + Date.now(),
      bn: Validator.cleanText(bn, 280),
      en: Validator.cleanText(en, 280),
      time: this.state.lang === 'bn' ? 'এইমাত্র' : 'Just now'
    };
    this.state.activities.unshift(item);
    if (this.state.activities.length > 15) this.state.activities.pop();
    this.save();

    if (window.IS_FIREBASE_CONFIGURED && window.fbDb && window.fbAuth?.currentUser) {
      window.fbDb.collection('activities').add({
        bn: item.bn,
        en: item.en,
        time: item.time,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(() => {});
    }
  },

  resetLocalCache() {
    localStorage.removeItem(this.STORAGE_KEY);
    this.state = this.getDefaultState();
    this.save();
  }
};
