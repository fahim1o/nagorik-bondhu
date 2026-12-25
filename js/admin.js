/* =========================================================
   SEPARATE ADMINISTRATION PORTAL CONTROLLER (v5.0)
   - Zero public signup; verifies admins/{uid}.active === true
   - Automatically signs out unauthorized/citizen users
   - Full CRUD & Moderation + Immutable Audit Trail
   ========================================================= */
const AdminApp = {
  profile: null,
  activeSection: 'overview',
  pendingAfterPhotos: {},
  unsubs: [],
  data: {
    complaints: [],
    tickets: [],
    hazards: [],
    projects: [],
    digging: [],
    sanitation: [],
    donors: [],
    auditLogs: []
  },

  init() {
    this.applyTheme();
    this.startLiveClock();
    if (!window.IS_FIREBASE_CONFIGURED || !window.fbAuth || !window.fbDb) {
      this.showGateError('Firebase configuration missing or SDK failed to load.');
      return;
    }

    window.fbAuth.onAuthStateChanged(async (user) => {
      if (!user) {
        this.clearListeners();
        this.profile = null;
        this.showGate();
        return;
      }

      try {
        const doc = await window.fbDb.collection('admins').doc(user.uid).get();
        if (!doc.exists || doc.data().active !== true) {
          await window.fbAuth.signOut();
          this.showGate();
          this.showGateError('Access Denied: This account is not an authorized administrator. Citizen accounts cannot access /admin.');
          return;
        }
        this.profile = { uid: user.uid, email: user.email, ...doc.data() };
        this.showDashboard();
        this.startListeners();
      } catch (err) {
        await window.fbAuth.signOut().catch(() => {});
        this.showGate();
        this.showGateError('Authorization verification failed: ' + (err.message || 'Permission denied'));
      }
    });
  },

  async handleLogin(e) {
    e.preventDefault();
    this.clearGateError();
    const email = document.getElementById('adminEmail').value.trim();
    const pass = document.getElementById('adminPassword').value;
    if (!Validator.isValidEmail(email) || pass.length < 6) {
      return this.showGateError('Enter valid official administrator email and password.');
    }
    const btn = document.getElementById('adminLoginBtn');
    btn.disabled = true;
    btn.textContent = 'Verifying Admin Credentials...';
    try {
      await window.fbAuth.signInWithEmailAndPassword(email, pass);
    } catch (err) {
      this.showGateError(err.message || 'Invalid credentials.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In to Admin Console';
    }
  },

  async logout() {
    this.clearListeners();
    await window.fbAuth.signOut().catch(() => {});
    this.showGate();
  },

  showGate() {
    document.getElementById('adminAuthGate')?.classList.remove('hidden');
    document.getElementById('adminDashboardShell')?.classList.add('hidden');
  },

  showDashboard() {
    document.getElementById('adminAuthGate')?.classList.add('hidden');
    document.getElementById('adminDashboardShell')?.classList.remove('hidden');
    const nameEl = document.getElementById('adminProfileName');
    const roleEl = document.getElementById('adminProfileRole');
    if (nameEl) nameEl.textContent = this.profile.name || this.profile.email;
    if (roleEl) roleEl.textContent = `${this.profile.role || 'admin'} · ${this.profile.department || 'ALL'}`;
    this.switchSection('overview');
  },

  showGateError(msg) {
    const el = document.getElementById('adminGateError');
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  },

  clearGateError() {
    const el = document.getElementById('adminGateError');
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  },

  switchSection(sec) {
    this.activeSection = sec;
    document.querySelectorAll('.admin-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(`adminSec-${sec}`)?.classList.remove('hidden');
    document.querySelectorAll('.admin-nav-btn').forEach(b => {
      b.classList.toggle('is-active', b.dataset.sec === sec);
    });
    this.closeMobileDrawer();
  },

  toggleMobileDrawer() {
    document.getElementById('adminSidebar')?.classList.toggle('-translate-x-full');
    document.getElementById('adminDrawerBackdrop')?.classList.toggle('hidden');
  },

  closeMobileDrawer() {
    const sb = document.getElementById('adminSidebar');
    if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
    document.getElementById('adminDrawerBackdrop')?.classList.add('hidden');
  },

  clearListeners() {
    this.unsubs.forEach(u => { try { u(); } catch (_) {} });
    this.unsubs = [];
  },

  startListeners() {
    this.clearListeners();
    const db = window.fbDb;

    const bind = (col, key, orderByField = null) => {
      let ref = db.collection(col);
      if (orderByField) ref = ref.orderBy(orderByField, 'desc');
      const unsub = ref.limit(120).onSnapshot(snap => {
        this.data[key] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        this.renderAll();
      }, err => console.warn(`Admin listener (${col}):`, err.message));
      this.unsubs.push(unsub);
    };

    bind('complaints', 'complaints');
    bind('city_tickets', 'tickets');
    bind('hazards', 'hazards');
    bind('projects', 'projects');
    bind('digging_permits', 'digging');
    bind('sanitation', 'sanitation');
    bind('donors', 'donors');
    bind('audit_logs', 'auditLogs');
  },

  async logAudit(action, targetType, targetId, details = '') {
    if (!window.fbDb || !this.profile) return;
    try {
      await window.fbDb.collection('audit_logs').add({
        actorUid: this.profile.uid,
        actorEmail: this.profile.email || '',
        actorName: this.profile.name || 'Admin',
        role: this.profile.role || 'admin',
        action,
        targetType,
        targetId: String(targetId),
        details: Validator.cleanText(details, 300),
        createdAt: new Date().toISOString()
      });
    } catch (e) {
      console.warn('Audit log skipped:', e.message);
    }
  },

  async syncPublicStats() {
    if (!window.fbDb) return;
    const c = this.data.complaints;
    const stats = {
      total: c.length,
      pending: c.filter(x => x.status === 'Submitted').length,
      inProgress: c.filter(x => x.status === 'In Progress').length,
      resolved: c.filter(x => x.status === 'Resolved').length,
      updatedAt: new Date().toISOString()
    };
    await window.fbDb.collection('public_stats').doc('overview').set(stats, { merge: true }).catch(() => {});
  },

  renderAll() {
    this.renderOverview();
    this.renderComplaints();
    this.renderTickets();
    this.renderHazards();
    this.renderCityHubAdmin();
    this.renderDonors();
    this.renderAuditLogs();
  },

  startLiveClock() {
    const tick = () => {
      const el = document.getElementById('admLiveClock');
      if (el) el.textContent = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
    };
    tick();
    setInterval(tick, 15000);
  },

  focusComplaint(id) {
    this.switchSection('complaints');
    const s = document.getElementById('admCompSearch');
    const st = document.getElementById('admCompStatusFilter');
    if (st) st.value = 'ALL';
    if (s) s.value = id;
    this.renderComplaints();
  },

  async generateAiBrief() {
    const btn = document.getElementById('btnAiBrief');
    const box = document.getElementById('admAiBriefBox');
    const pending = this.data.complaints.filter(c => c.status === 'Submitted' || c.status === 'In Progress');
    if (!pending.length) {
      return this.toast('No active complaints to brief right now.', 'warn');
    }
    const prev = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating Brief...'; }

    const renderBrief = (b, src) => {
      const esc = Validator.escapeHtml;
      if (!box) return;
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-extrabold text-civic-primary dark:text-emerald-300">✨ ${esc(src)} — Executive Operations Brief</p>
          <button onclick="document.getElementById('admAiBriefBox').classList.add('hidden')" class="text-xs font-bold text-slate-400 hover:text-slate-700">✕</button>
        </div>
        <p class="font-semibold text-slate-800 dark:text-slate-100">${esc(b.headline || '')}</p>
        <div class="flex flex-wrap gap-2 text-[11px] font-bold">
          <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">📍 Highest Risk: ${esc(b.highestRiskZone || 'N/A')}</span>
          <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">🏛️ Priority Dept: ${esc(b.priorityDepartment || 'N/A')}</span>
          <span class="px-2.5 py-1 rounded-lg bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300">🚨 Critical/High: ${Number(b.criticalCount || 0)}</span>
        </div>
        ${Array.isArray(b.actionPlan) && b.actionPlan.length ? `<ul class="list-disc pl-5 space-y-1 text-xs text-slate-700 dark:text-slate-300">${b.actionPlan.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}`;
      box.classList.remove('hidden');
    };

    try {
      const payload = pending.slice(0, 15).map(c => ({
        id: c.id, district: c.district, area: c.area, dept: c.department, level: c.emergencyLevel || 'Medium', score: c.emergencyScore || 40
      }));
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'admin_brief', complaints: payload })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && !data.fallback && data.headline) {
          renderBrief(data, 'Gemini AI');
          return;
        }
      }
    } catch (_) {}

    // Instant smart local fallback brief
    const topArea = pending[0] ? `${pending[0].area}, ${pending[0].district}` : 'Dhaka';
    const topDept = pending[0]?.department || 'City Corporation / LGED';
    const critCount = pending.filter(c => c.emergencyLevel === 'Critical' || c.emergencyLevel === 'High').length;
    renderBrief({
      headline: `${pending.length} active civic complaints require attention across ${new Set(pending.map(c => c.district)).size} district(s).`,
      highestRiskZone: topArea,
      priorityDepartment: topDept,
      criticalCount: critCount,
      actionPlan: [
        `Prioritize ${topArea} (${pending[0]?.id || ''}) and dispatch field team immediately.`,
        `Coordinate with ${topDept} to clear pending queue within 24h SLA.`,
        `Verify unverified blood donors (${this.data.donors.filter(d => !d.verified).length}) and update citizen remarks.`
      ]
    }, 'Auto Command AI');

    if (btn) { btn.disabled = false; btn.textContent = prev; }
  },

  renderOverview() {
    const c = this.data.complaints;
    const t = this.data.tickets;
    const h = this.data.hazards;
    const d = this.data.donors;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    const pendingComp = c.filter(x => x.status === 'Submitted').length;
    const resolvedComp = c.filter(x => x.status === 'Resolved').length;
    const openTickets = t.filter(x => (x.step || 1) < 4).length;
    const openHazards = h.filter(x => x.status !== 'Resolved').length;
    const pendingDonors = d.filter(x => !x.verified).length;
    const resRate = c.length ? Math.round((resolvedComp / c.length) * 100) : 0;

    set('admKpiTotalComp', c.length);
    set('admKpiPendingComp', pendingComp);
    set('admKpiResolvedComp', resolvedComp);
    set('admResolutionRate', resRate + '%');
    const bar = document.getElementById('admResolutionBar');
    if (bar) bar.style.width = resRate + '%';
    set('admKpiOpenTickets', openTickets);
    set('admKpiOpenHazards', openHazards);
    set('admKpiPendingDonors', pendingDonors);

    // Update Sidebar Live Badges
    const setBadge = (id, count) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = count;
      el.classList.toggle('hidden', count <= 0);
    };
    setBadge('navBadgeComp', pendingComp);
    setBadge('navBadgeTkt', openTickets);
    setBadge('navBadgeHaz', openHazards);
    setBadge('navBadgeDonor', pendingDonors);

    // Severity Breakdown Bars
    const sevBox = document.getElementById('admSeverityBreakdown');
    if (sevBox) {
      const total = c.length || 1;
      const levels = [
        { key: 'Critical', label: '🚨 Critical', cls: 'bg-red-600' },
        { key: 'High', label: '⚠️ High', cls: 'bg-orange-500' },
        { key: 'Medium', label: '🟡 Medium', cls: 'bg-amber-400' },
        { key: 'Low', label: '🟢 Low', cls: 'bg-emerald-500' }
      ];
      sevBox.innerHTML = levels.map(l => {
        const cnt = c.filter(x => (x.emergencyLevel || 'Low') === l.key).length;
        const pct = Math.round((cnt / total) * 100);
        return `
          <div class="space-y-1">
            <div class="flex justify-between font-semibold"><span>${l.label}</span><span class="font-mono">${cnt} (${pct}%)</span></div>
            <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full ${l.cls}" style="width:${pct}%"></div></div>
          </div>`;
      }).join('');
    }

    // Top Affected Districts Breakdown
    const distBox = document.getElementById('admDistrictBreakdown');
    if (distBox) {
      const esc = Validator.escapeHtml;
      const counts = {};
      c.forEach(x => { const dist = x.district || 'Unknown'; counts[dist] = (counts[dist] || 0) + 1; });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const maxVal = sorted[0]?.[1] || 1;
      distBox.innerHTML = sorted.length ? sorted.map(([dist, cnt]) => {
        const pct = Math.round((cnt / maxVal) * 100);
        return `
          <div class="space-y-1">
            <div class="flex justify-between font-semibold"><span>${esc(dist)}</span><span class="font-mono">${cnt}</span></div>
            <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full bg-civic-primary" style="width:${pct}%"></div></div>
          </div>`;
      }).join('') : '<p class="text-slate-400">No district data yet.</p>';
    }

    // Pending Queue with Direct Focus
    const recentBox = document.getElementById('admOverviewRecent');
    if (recentBox) {
      const esc = Validator.escapeHtml;
      const rankMap = { Critical: 4, High: 3, Medium: 2, Low: 1 };
      const pending = [...c.filter(x => x.status === 'Submitted')]
        .sort((a, b) => (rankMap[b.emergencyLevel] || 0) - (rankMap[a.emergencyLevel] || 0) || (b.emergencyScore || 0) - (a.emergencyScore || 0))
        .slice(0, 6);
      recentBox.innerHTML = pending.length ? pending.map(x => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border ${x.emergencyLevel === 'Critical' ? 'border-red-400 dark:border-red-800' : 'border-slate-200 dark:border-slate-800'} flex flex-wrap items-center justify-between gap-2 text-sm">
          <div>
            <p class="font-bold">${esc(x.id)} · ${esc(x.area)}, ${esc(x.district)} ${x.emergencyLevel ? `<span class="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${x.emergencyLevel === 'Critical' ? 'bg-red-100 text-red-700' : x.emergencyLevel === 'High' ? 'bg-orange-100 text-orange-700' : 'bg-slate-200 text-slate-700'}">🤖 ${esc(x.emergencyLevel)} ${x.emergencyScore ? x.emergencyScore + '%' : ''}</span>` : ''}</p>
            <p class="text-xs text-slate-500">${esc(x.department)} · ${esc(x.authorName || 'Citizen')}</p>
          </div>
          <div class="flex items-center gap-1.5">
            <button onclick="AdminApp.quickActionComplaint('${esc(x.id)}', 'In Progress', 'ফিল্ড টিম পাঠানো হয়েছে, কাজ চলমান।')" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">⚡ Dispatch</button>
            <button onclick="AdminApp.focusComplaint('${esc(x.id)}')" class="px-3 py-1.5 rounded-lg bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold">Review</button>
          </div>
        </div>`).join('') : '<p class="text-sm text-slate-500 py-4 text-center">🎉 All caught up! No pending complaints in queue.</p>';
    }
  },

  // --- COMPLAINTS MANAGEMENT ---
  renderComplaints() {
    const esc = Validator.escapeHtml;
    const distSel = document.getElementById('admCompDistrictFilter');
    const prevDist = distSel?.value || 'ALL';
    if (distSel) {
      const uniqDists = [...new Set(this.data.complaints.map(x => x.district).filter(Boolean))].sort();
      distSel.innerHTML = '<option value="ALL">All Districts</option>' + uniqDists.map(d => `<option value="${esc(d)}" ${d === prevDist ? 'selected' : ''}>${esc(d)}</option>`).join('');
    }
    const distFilter = distSel?.value || 'ALL';
    const stFilter = document.getElementById('admCompStatusFilter')?.value || 'ALL';
    const sortMode = document.getElementById('admCompSort')?.value || 'AI_PRIORITY';
    const q = (document.getElementById('admCompSearch')?.value || '').toLowerCase().trim();
    const rankMap = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    const list = this.data.complaints.filter(c =>
      (stFilter === 'ALL' || c.status === stFilter) &&
      (distFilter === 'ALL' || c.district === distFilter) &&
      (!q || `${c.id} ${c.area} ${c.district} ${c.department} ${c.authorName || ''} ${c.emergencyLevel || ''}`.toLowerCase().includes(q))
    ).sort((a, b) => {
      if (sortMode === 'AI_PRIORITY') {
        const diffRank = (rankMap[b.emergencyLevel] || 0) - (rankMap[a.emergencyLevel] || 0);
        if (diffRank !== 0) return diffRank;
        const diffScore = (Number(b.emergencyScore) || 0) - (Number(a.emergencyScore) || 0);
        if (diffScore !== 0) return diffScore;
      }
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

    const emBadge = (lvl, score) => {
      if (!lvl) return '';
      const cls = lvl === 'Critical' ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
        : lvl === 'High' ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300'
        : lvl === 'Medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
      return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}">🤖 ${esc(lvl)}${score ? ` (${score}%)` : ''}</span>`;
    };

    const box = document.getElementById('admComplaintsList');
    if (!box) return;
    box.innerHTML = list.length ? list.map(c => `
      <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border ${c.emergencyLevel === 'Critical' ? 'border-red-400 dark:border-red-800' : 'border-slate-200 dark:border-slate-800'} space-y-3">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-xs font-bold text-civic-primary dark:text-emerald-400">${esc(c.id)} · ${esc(c.date || '')}</span>
              ${emBadge(c.emergencyLevel, c.emergencyScore)}
            </div>
            <h4 class="font-bold text-sm sm:text-base mt-0.5">${esc(c.area)}, ${esc(c.district)} — ${esc(c.department)}</h4>
            <p class="text-xs text-slate-500">Filed by: ${esc(c.authorName || 'Citizen')} · Category: ${esc(c.category || '-')}</p>
          </div>
          <select id="st-${esc(c.id)}" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold">
            ${['Submitted', 'In Progress', 'Resolved', 'Rejected'].map(s => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        ${c.emergencyReason ? `<p class="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-900">🤖 ${esc(c.emergencySource || 'AI')}: ${esc(c.emergencyReason)}</p>` : ''}
        <p class="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg whitespace-pre-line">${esc(c.draft)}</p>
        <div class="flex flex-wrap items-start gap-3">
          ${c.photoData ? `
            <div class="space-y-1">
              <span class="inline-block px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-bold">📷 Before (অভিযোগের ছবি)</span>
              <img src="${c.photoData}" alt="Before photo" class="h-32 w-auto rounded-xl border border-slate-200 dark:border-slate-700 object-cover cursor-pointer block" onclick="window.open(this.src, '_blank')" />
            </div>` : ''}
          ${(this.pendingAfterPhotos[c.id] || c.afterPhotoData) ? `
            <div class="space-y-1">
              <span class="inline-block px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">✅ After (সমাধানের প্রমাণ)</span>
              <img src="${this.pendingAfterPhotos[c.id] || c.afterPhotoData}" alt="After photo" class="h-32 w-auto rounded-xl border-2 border-emerald-400 object-cover cursor-pointer block" onclick="window.open(this.src, '_blank')" />
            </div>` : ''}
        </div>
        <div class="flex flex-wrap items-center gap-2 text-[11px]">
          <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold cursor-pointer hover:bg-emerald-100 transition">
            <span>📸 Upload After Photo (সমাধানের ছবি)</span>
            <input type="file" accept="image/*" onchange="AdminApp.handleAfterPhoto('${esc(c.id)}', event)" class="hidden" />
          </label>
          ${this.pendingAfterPhotos[c.id] ? `<span class="text-emerald-600 font-bold">✓ Ready to save</span>` : ''}
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 font-semibold">Quick Action:</span>
          <button type="button" onclick="AdminApp.quickActionComplaint('${esc(c.id)}', 'In Progress', 'ফিল্ড টিম পাঠানো হয়েছে, সংস্কার কাজ চলমান।')" class="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold hover:bg-blue-100 transition">⚡ Dispatch Team</button>
          <button type="button" onclick="AdminApp.quickActionComplaint('${esc(c.id)}', 'Resolved', 'সমস্যাটি সমাধান করা হয়েছে এবং ফিল্ড অফিসার দ্বারা যাচাইকৃত।')" class="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold hover:bg-emerald-100 transition">✅ Mark Resolved</button>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <input id="rm-${esc(c.id)}" type="text" value="${esc(c.adminRemark || '')}" placeholder="Official remark visible to citizen..." class="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
          <input id="eta-${esc(c.id)}" type="number" min="1" max="30" value="${c.estimatedDays || ''}" placeholder="Est. Days" title="Estimated days to resolve" class="w-24 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono" />
          <button onclick="AdminApp.saveComplaintUpdate('${esc(c.id)}')" class="px-4 py-2 rounded-lg bg-civic-primary hover:bg-civic-dark text-white text-xs font-bold shrink-0">Save Update</button>
          <button onclick="AdminApp.deleteDoc('complaints', '${esc(c.id)}')" class="px-3 py-2 rounded-lg border border-red-300 dark:border-red-900 text-civic-crimson text-xs font-bold shrink-0">Delete</button>
        </div>
      </div>`).join('') : '<p class="text-sm text-slate-500 py-8 text-center">No complaints matched.</p>';
  },

  async quickActionComplaint(id, status, remark) {
    try {
      const payload = {
        status,
        adminRemark: remark,
        updatedAt: new Date().toISOString(),
        reviewedBy: this.profile.email
      };
      if (this.pendingAfterPhotos[id]) {
        payload.afterPhotoData = this.pendingAfterPhotos[id];
      }
      await window.fbDb.collection('complaints').doc(id).update(payload);
      delete this.pendingAfterPhotos[id];
      await this.logAudit('QUICK_UPDATE_COMPLAINT', 'complaints', id, `Status=${status}; Remark=${remark}`);
      await this.syncPublicStats();
      this.toast(`Complaint ${id} → ${status}`);
    } catch (err) {
      this.toast('Failed: ' + err.message, 'err');
    }
  },

  handleAfterPhoto(id, event) {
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
        this.pendingAfterPhotos[id] = canvas.toDataURL('image/jpeg', 0.72);
        this.renderComplaints();
        this.toast('After photo attached! Click "Save Update" or "Mark Resolved" to publish.');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  async saveComplaintUpdate(id) {
    const status = document.getElementById(`st-${id}`)?.value;
    const adminRemark = Validator.cleanText(document.getElementById(`rm-${id}`)?.value, 400);
    try {
      const payload = {
        status,
        adminRemark,
        updatedAt: new Date().toISOString(),
        reviewedBy: this.profile.email
      };
      const etaVal = parseInt(document.getElementById(`eta-${id}`)?.value || '', 10);
      if (!isNaN(etaVal) && etaVal >= 1 && etaVal <= 30) {
        payload.estimatedDays = etaVal;
      }
      if (this.pendingAfterPhotos[id]) {
        payload.afterPhotoData = this.pendingAfterPhotos[id];
      }
      await window.fbDb.collection('complaints').doc(id).update(payload);
      delete this.pendingAfterPhotos[id];
      await this.logAudit('UPDATE_COMPLAINT', 'complaints', id, `Status=${status}; Remark=${adminRemark}`);
      await this.syncPublicStats();
      this.toast(`Complaint ${id} updated to ${status}.`);
    } catch (err) {
      this.toast('Failed to update: ' + err.message, 'err');
    }
  },

  exportComplaintsCsv() {
    const rows = [
      ['ID', 'Date', 'Emergency Level', 'AI Score', 'District', 'Area', 'Department', 'Category', 'Status', 'Author', 'Official Remark'],
      ...this.data.complaints.map(c => [
        c.id, c.date || '', c.emergencyLevel || 'Low', c.emergencyScore || '', c.district || '', c.area || '', c.department || '', c.category || '', c.status || '', c.authorName || '', c.adminRemark || ''
      ])
    ];
    const csv = rows.map(r => r.map(v => Validator.csvCell(v)).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `nagorikbondhu-complaints-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    this.logAudit('EXPORT_CSV', 'complaints', 'ALL', `Exported ${this.data.complaints.length} complaints`);
  },

  // --- 24H CITY TICKETS ---
  renderTickets() {
    const esc = Validator.escapeHtml;
    const steps = ['1. Filed', '2. Verified', '3. Dispatched', '4. Resolved'];
    const box = document.getElementById('admTicketsList');
    if (!box) return;
    box.innerHTML = this.data.tickets.length ? this.data.tickets.map(t => `
      <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="font-mono text-xs font-bold text-civic-primary dark:text-emerald-400">${esc(t.id)} · ${esc(t.area)} · SLA ${esc(t.sla)}</span>
            <h4 class="font-bold text-sm sm:text-base">${esc(t.type)}</h4>
            <p class="text-xs text-slate-500">📍 ${esc(t.location)} · By: ${esc(t.authorName || 'Citizen')}</p>
          </div>
          <select id="tkStep-${esc(t.id)}" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold">
            ${[1,2,3,4].map(n => `<option value="${n}" ${(t.step || 1) === n ? 'selected' : ''}>${steps[n - 1]}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <input id="tkRm-${esc(t.id)}" type="text" value="${esc(t.adminRemark || '')}" placeholder="Dispatch remark..." class="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
          <button onclick="AdminApp.saveTicketUpdate('${esc(t.id)}')" class="px-4 py-2 rounded-lg bg-civic-primary text-white text-xs font-bold">Update Step</button>
          <button onclick="AdminApp.deleteDoc('city_tickets', '${esc(t.id)}')" class="px-3 py-2 rounded-lg border border-red-300 dark:border-red-900 text-civic-crimson text-xs font-bold">Delete</button>
        </div>
      </div>`).join('') : '<p class="text-sm text-slate-500 py-8 text-center">No 24h SLA tickets found.</p>';
  },

  async saveTicketUpdate(id) {
    const step = parseInt(document.getElementById(`tkStep-${id}`)?.value || '1', 10);
    const adminRemark = Validator.cleanText(document.getElementById(`tkRm-${id}`)?.value, 300);
    try {
      await window.fbDb.collection('city_tickets').doc(id).update({ step, adminRemark, updatedAt: new Date().toISOString() });
      await this.logAudit('UPDATE_TICKET', 'city_tickets', id, `Step=${step}; Remark=${adminRemark}`);
      this.toast(`Ticket ${id} updated to step ${step}.`);
    } catch (err) {
      this.toast(err.message, 'err');
    }
  },

  // --- MAP HAZARDS MODERATION ---
  renderHazards() {
    const esc = Validator.escapeHtml;
    const box = document.getElementById('admHazardsList');
    if (!box) return;
    box.innerHTML = this.data.hazards.length ? this.data.hazards.map(h => `
      <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="font-bold text-sm">${esc(h.title)}</p>
          <p class="text-xs text-slate-500">${esc(h.category)} · (${h.lat}, ${h.lng}) · ▲ ${h.upvotes || 0}</p>
        </div>
        <div class="flex items-center gap-2">
          <select onchange="AdminApp.updateHazardStatus('${esc(h.id)}', this.value)" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold">
            ${['Open', 'In Progress', 'Resolved'].map(s => `<option value="${s}" ${h.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <button onclick="AdminApp.deleteDoc('hazards', '${esc(h.id)}')" class="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900 text-civic-crimson text-xs font-bold">Remove</button>
        </div>
      </div>`).join('') : '<p class="text-sm text-slate-500 py-8 text-center">No map hazards pinned.</p>';
  },

  async updateHazardStatus(id, status) {
    try {
      await window.fbDb.collection('hazards').doc(id).update({ status });
      await this.logAudit('UPDATE_HAZARD', 'hazards', id, `Status=${status}`);
      this.toast(`Hazard updated to ${status}.`);
    } catch (err) {
      this.toast(err.message, 'err');
    }
  },

  // --- CITY HUB MANAGEMENT (PROJECTS, DIGGING, SANITATION) ---
  renderCityHubAdmin() {
    const esc = Validator.escapeHtml;
    const pBox = document.getElementById('admProjectsList');
    if (pBox) {
      pBox.innerHTML = this.data.projects.length ? this.data.projects.map(p => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p class="font-bold">${esc(p.titleBn)} <span class="font-mono text-xs text-civic-primary">(${esc(p.area)})</span></p>
            <p class="text-xs text-slate-500">${esc(p.contractor)} · Budget: ${esc(p.budget)} · Progress: ${p.progress || 0}%</p>
          </div>
          <div class="flex items-center gap-2">
            <input id="prProg-${esc(p.id)}" type="number" min="0" max="100" value="${p.progress || 0}" class="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            <button onclick="AdminApp.updateProjectProgress('${esc(p.id)}')" class="px-3 py-1.5 rounded-lg bg-civic-primary text-white text-xs font-bold">Save %</button>
            <button onclick="AdminApp.deleteDoc('projects', '${esc(p.id)}')" class="px-2.5 py-1.5 rounded-lg text-civic-crimson text-xs font-bold">✕</button>
          </div>
        </div>`).join('') : '<p class="text-xs text-slate-500">No projects in Firestore yet. Click "Seed Initial Data" in System tab or add one above.</p>';
    }

    const dBox = document.getElementById('admDiggingList');
    if (dBox) {
      dBox.innerHTML = this.data.digging.length ? this.data.digging.map(d => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div>
            <p class="font-bold">${esc(d.roadBn)} (${esc(d.area)})</p>
            <p class="text-xs text-slate-500">${esc(d.agency)} · Expiry: ${esc(d.expiry)} · ${d.expired ? 'EXPIRED' : 'ACTIVE'}</p>
          </div>
          <div class="flex gap-2">
            <button onclick="AdminApp.toggleDiggingExpired('${esc(d.id)}', ${!d.expired})" class="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold">${d.expired ? 'Mark Active' : 'Mark Expired'}</button>
            <button onclick="AdminApp.deleteDoc('digging_permits', '${esc(d.id)}')" class="px-2.5 py-1.5 rounded-lg text-civic-crimson text-xs font-bold">✕</button>
          </div>
        </div>`).join('') : '<p class="text-xs text-slate-500">No digging permits stored in Firestore yet.</p>';
    }
  },

  async addProject(e) {
    e.preventDefault();
    const titleBn = Validator.cleanText(document.getElementById('newProjTitle').value, 140);
    const area = document.getElementById('newProjArea').value;
    const budget = Validator.cleanText(document.getElementById('newProjBudget').value, 40) || '৳১০ কোটি';
    const contractor = Validator.cleanText(document.getElementById('newProjContractor').value, 80) || 'মেসার্স কনস্ট্রাকশন লিঃ';
    if (titleBn.length < 3) return this.toast('Enter project title.', 'warn');

    const id = 'pr_' + Date.now();
    await window.fbDb.collection('projects').doc(id).set({
      area, titleBn, titleEn: titleBn, budget, contractor, progress: 10, ratingSum: 0, ratingCount: 0
    });
    await this.logAudit('CREATE_PROJECT', 'projects', id, `${area}: ${titleBn}`);
    e.target.reset();
    this.toast('Project added.');
  },

  async updateProjectProgress(id) {
    const progress = Math.max(0, Math.min(100, parseInt(document.getElementById(`prProg-${id}`)?.value || '0', 10)));
    await window.fbDb.collection('projects').doc(id).update({ progress });
    await this.logAudit('UPDATE_PROJECT', 'projects', id, `Progress=${progress}%`);
    this.toast('Project progress updated.');
  },

  async toggleDiggingExpired(id, expired) {
    await window.fbDb.collection('digging_permits').doc(id).update({ expired });
    await this.logAudit('UPDATE_DIGGING', 'digging_permits', id, `Expired=${expired}`);
    this.toast('Digging permit updated.');
  },

  // --- BLOOD DONOR VERIFICATION ---
  renderDonors() {
    const esc = Validator.escapeHtml;
    const box = document.getElementById('admDonorsList');
    if (!box) return;
    box.innerHTML = this.data.donors.length ? this.data.donors.map(d => `
      <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 text-civic-crimson font-mono font-bold flex items-center justify-center">${esc(d.group)}</span>
          <div>
            <p class="font-bold text-sm">${esc(d.name)} ${d.verified ? '<span class="text-xs text-civic-primary">✓ Verified</span>' : '<span class="text-xs text-amber-600">Pending</span>'}</p>
            <p class="text-xs text-slate-500">${esc(d.district)} · ${esc(d.phone)}</p>
          </div>
        </div>
        <div class="flex gap-2">
          <button onclick="AdminApp.toggleDonorVerify('${esc(d.id)}', ${!d.verified})" class="px-3.5 py-1.5 rounded-lg text-xs font-bold ${d.verified ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300' : 'bg-civic-primary text-white'}">${d.verified ? 'Revoke' : 'Verify Donor'}</button>
          <button onclick="AdminApp.deleteDoc('donors', '${esc(d.id)}')" class="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900 text-civic-crimson text-xs font-bold">Delete</button>
        </div>
      </div>`).join('') : '<p class="text-sm text-slate-500 py-8 text-center">No donors registered in Firestore.</p>';
  },

  async toggleDonorVerify(id, verified) {
    await window.fbDb.collection('donors').doc(id).update({ verified });
    await this.logAudit('VERIFY_DONOR', 'donors', id, `Verified=${verified}`);
    this.toast(verified ? 'Donor verified.' : 'Verification revoked.');
  },

  // --- IMMUTABLE AUDIT LOGS ---
  renderAuditLogs() {
    const esc = Validator.escapeHtml;
    const box = document.getElementById('admAuditList');
    if (!box) return;
    const sorted = [...this.data.auditLogs].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    box.innerHTML = sorted.length ? sorted.map(l => `
      <tr class="border-b border-slate-100 dark:border-slate-800 text-xs">
        <td class="p-3 font-mono text-slate-500 whitespace-nowrap">${esc((l.createdAt || '').replace('T', ' ').slice(0, 19))}</td>
        <td class="p-3 font-semibold">${esc(l.actorEmail || l.actorName)}</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold">${esc(l.action)}</span></td>
        <td class="p-3 font-mono">${esc(l.targetType)}/${esc(l.targetId)}</td>
        <td class="p-3 text-slate-600 dark:text-slate-400">${esc(l.details)}</td>
      </tr>`).join('') : '<tr><td colspan="5" class="p-6 text-center text-slate-500 text-sm">No audit logs recorded yet.</td></tr>';
  },

  async deleteDoc(col, id) {
    if (!confirm(`Delete ${col}/${id}? This action will be recorded in Audit Logs.`)) return;
    try {
      await window.fbDb.collection(col).doc(id).delete();
      await this.logAudit('DELETE_RECORD', col, id, 'Removed by admin');
      if (col === 'complaints') await this.syncPublicStats();
      this.toast(`Deleted ${id}.`);
    } catch (err) {
      this.toast(err.message, 'err');
    }
  },

  // One-click Firestore initial seed for fresh deployments
  async seedInitialData() {
    if (!confirm('Seed initial Bangladesh projects, digging permits, sanitation schedules, and ward budget poll into Firestore?')) return;
    const db = window.fbDb;
    try {
      const batch = db.batch();
      NBData.INITIAL_PROJECTS.forEach(p => batch.set(db.collection('projects').doc(p.id), p, { merge: true }));
      NBData.INITIAL_DIGGING.forEach(d => batch.set(db.collection('digging_permits').doc(d.id), d, { merge: true }));
      NBData.INITIAL_SANITATION.forEach(s => batch.set(db.collection('sanitation').doc(s.id), s, { merge: true }));
      NBData.INITIAL_BUDGET_POLL.forEach(b => batch.set(db.collection('budget_poll').doc(b.id), b, { merge: true }));
      NBData.INITIAL_DONORS.forEach(dn => batch.set(db.collection('donors').doc(dn.id), { ...dn, ownerId: this.profile.uid }, { merge: true }));
      await batch.commit();
      await this.syncPublicStats();
      await this.logAudit('SEED_INITIAL_DATA', 'system', 'batch', 'Seeded initial civic datasets');
      this.toast('Initial civic datasets seeded successfully!');
    } catch (err) {
      this.toast('Seeding failed: ' + err.message, 'err');
    }
  },

  toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('nb_admin_theme', isDark ? 'dark' : 'light');
  },

  applyTheme() {
    if (localStorage.getItem('nb_admin_theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  },

  toast(msg, type = 'ok') {
    const wrap = document.getElementById('admToastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    const bg = type === 'err' ? 'bg-civic-crimson' : type === 'warn' ? 'bg-amber-600' : 'bg-slate-900 dark:bg-civic-primary';
    el.className = `${bg} text-white px-4 py-3 rounded-xl shadow-lg text-xs font-bold`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }
};

document.addEventListener('DOMContentLoaded', () => AdminApp.init());
