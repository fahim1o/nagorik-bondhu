/* =========================================================
   SECURITY & VALIDATION MODULE (NagorikBondhu v5.0)
   - Input validation (BD phone, email, lengths)
   - HTML escaping against Stored / Reflected XSS
   - Safe URL protocol validation
   ========================================================= */
const Validator = {
  clear(ids) {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = '';
        el.classList.add('hidden');
      }
    });
  },

  showError(id, msg) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  },

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  safeUrl(url) {
    const raw = String(url ?? '').trim();
    if (!raw) return '#';
    if (/^(https?:|tel:|sms:)/i.test(raw)) return raw;
    return '#';
  },

  normalizeBdPhone(raw) {
    const bnDigits = '০১২৩৪৫৬৭৮৯';
    let s = String(raw || '').trim().replace(/[০-৯]/g, d => bnDigits.indexOf(d));
    s = s.replace(/[\s\-()]/g, '');
    if (s.startsWith('+88')) s = s.slice(3);
    else if (s.startsWith('88') && s.length === 13) s = s.slice(2);
    return s;
  },

  isValidBdPhone(phone) {
    return /^01[3-9]\d{8}$/.test(this.normalizeBdPhone(phone));
  },

  isValidEmail(str) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(str || '').trim());
  },

  phoneToAuthEmail(phone) {
    return `${this.normalizeBdPhone(phone)}@nagorikbondhu.app`;
  },

  cleanText(str, maxLen = 500) {
    return String(str ?? '').trim().slice(0, maxLen);
  },

  csvCell(val) {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
};
