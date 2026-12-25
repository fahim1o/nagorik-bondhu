/* =========================================================
   NAGORIKBONDHU — WEIGHTED MOTION, TAGLINE REVEAL & MENU
   Implements SKILL.md B7 (IntersectionObserver reveals,
   full-height mobile menu stagger) & B11 (word-by-word tagline).
   ========================================================= */
(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initScrollReveals() {
    const sections = document.querySelectorAll('.reveal-section');
    if (!sections.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      sections.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    sections.forEach((el) => observer.observe(el));
  }

  function initTaglineReveal() {
    const containers = document.querySelectorAll('[data-tagline-reveal]');
    if (!containers.length) return;

    const allWordSets = [];

    containers.forEach((container) => {
      const rawText = (container.textContent || '').trim();
      if (!rawText) return;

      const words = rawText.split(/\s+/);
      container.innerHTML = '';
      const spans = words.map((word, idx) => {
        const span = document.createElement('span');
        span.className = 'tagline-word';
        span.textContent = word + (idx < words.length - 1 ? '\u00A0' : '');
        if (prefersReducedMotion) span.classList.add('is-lit');
        container.appendChild(span);
        return span;
      });
      allWordSets.push({ container, spans });
    });

    if (prefersReducedMotion) return;

    let ticking = false;
    function updateWords() {
      ticking = false;
      const vh = window.innerHeight || 800;

      allWordSets.forEach(({ container, spans }) => {
        const rect = container.getBoundingClientRect();
        // Progress from 0 when top enters 85% of viewport to 1 when bottom reaches 42%
        const start = vh * 0.86;
        const end = vh * 0.36;
        const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end + rect.height * 0.35)));
        const activeCount = Math.floor(progress * (spans.length + 1));

        spans.forEach((span, idx) => {
          span.classList.toggle('is-lit', idx < activeCount);
        });
      });
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateWords);
      }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    updateWords();
  }

  function initMobileMenu() {
    const toggleBtn = document.getElementById('mobileMenuToggle');
    const panel = document.getElementById('mobileMenuPanel');
    const closeBtn = document.getElementById('mobileMenuClose');
    if (!toggleBtn || !panel) return;

    const items = panel.querySelectorAll('.mobile-menu-item');
    items.forEach((item, index) => {
      const delay = Math.min(index * 60, 400);
      item.style.transitionDelay = prefersReducedMotion ? '0ms' : delay + 'ms';
    });

    function setOpen(open) {
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.classList.toggle('is-open', open);
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.style.overflow = open ? 'hidden' : '';
    }

    toggleBtn.addEventListener('click', () => {
      const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', () => setOpen(false));
    }

    panel.querySelectorAll('button[data-nav], button[data-close-menu]').forEach((btn) => {
      btn.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
      }
    });
  }

  function initFaqAccordion() {
    document.querySelectorAll('[data-faq-trigger]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const expanded = trigger.getAttribute('aria-expanded') === 'true';
        const targetId = trigger.getAttribute('aria-controls');
        const panel = targetId ? document.getElementById(targetId) : null;
        const icon = trigger.querySelector('[data-faq-icon]');

        trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        if (panel) panel.classList.toggle('hidden', expanded);
        if (icon) icon.style.transform = expanded ? 'rotate(0deg)' : 'rotate(45deg)';
      });
    });
  }

  function initLegalModal() {
    const modal = document.getElementById('legalInfoModal');
    const titleEl = document.getElementById('legalInfoTitle');
    const bodyEl = document.getElementById('legalInfoBody');
    const closeEl = document.getElementById('legalInfoClose');
    if (!modal || !titleEl || !bodyEl) return;

    const copy = {
      privacy: {
        title: 'Privacy policy',
        body: 'NagorikBondhu stores submitted civic complaints, attached photos, and optional location coordinates in Firebase Cloud Firestore so municipal teams can verify and resolve street issues. Citizens can browse government fees, legal aid helplines, and market prices without creating an account. Registered email addresses are used solely for complaint status updates and never sold to third parties.'
      },
      terms: {
        title: 'Terms of service',
        body: 'This platform assists citizens across Bangladesh in documenting municipal issues, checking official government fee schedules, and contacting public helplines including 999, 16430, and 16121. Users agree to submit truthful location photos and refrain from filing fabricated emergency alerts. Official resolution timelines remain subject to each City Corporation or District office.'
      }
    };

    document.querySelectorAll('[data-legal-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-legal-modal');
        const item = copy[key];
        if (!item) return;
        titleEl.textContent = item.title;
        bodyEl.textContent = item.body;
        modal.classList.remove('hidden');
      });
    });

    if (closeEl) {
      closeEl.addEventListener('click', () => modal.classList.add('hidden'));
    }
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initScrollReveals();
    initTaglineReveal();
    initMobileMenu();
    initFaqAccordion();
    initLegalModal();
  });
})();
