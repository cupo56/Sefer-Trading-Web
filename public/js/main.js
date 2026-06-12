(function () {
  const LANG_KEY = 'sefer-lang';

  function currentLang() {
    const stored = localStorage.getItem(LANG_KEY);
    return stored === 'en' ? 'en' : 'de';
  }

  function t(key) {
    const dict = window.TRANSLATIONS[currentLang()] || {};
    return dict[key] || key;
  }

  function applyLanguage(lang) {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });

    // Lange Inhalte (Impressum/Datenschutz) liegen als komplette Blöcke pro Sprache vor
    document.querySelectorAll('[data-lang]').forEach((el) => {
      el.hidden = el.dataset.lang !== lang;
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.setLang === lang);
    });

    const wa = document.getElementById('whatsapp-link');
    if (wa) {
      wa.href = 'https://wa.me/4369911970865?text=' + encodeURIComponent(t('wa_prefill'));
    }
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.dataset.setLang));
  });

  applyLanguage(currentLang());

  // ---------- Karte: Google Maps erst nach aktiver Zustimmung laden (DSGVO) ----------

  const mapButton = document.getElementById('map-load');
  if (mapButton) {
    mapButton.addEventListener('click', () => {
      const container = document.getElementById('map-container');
      const iframe = document.createElement('iframe');
      iframe.src = 'https://www.google.com/maps?q=Mellergasse+4,+1230+Wien&output=embed';
      iframe.title = 'Google Maps: Mellergasse 4, 1230 Wien';
      iframe.allowFullscreen = true;
      container.classList.remove('map-placeholder');
      container.classList.add('map-loaded');
      container.replaceChildren(iframe);
    });
  }

  // ---------- Kontaktformular ----------

  const form = document.getElementById('contact-form');
  if (!form) return; // Unterseiten haben kein Formular

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    const status = document.getElementById('form-status');
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());
    data.consent = form.elements.consent.checked;

    button.disabled = true;
    button.textContent = t('form_sending');
    status.textContent = '';
    status.className = 'form-status';

    try {
      const res = await fetch('/api/contact.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('send_failed');

      form.reset();
      status.textContent = t('form_success');
      status.className = 'form-status success';
    } catch {
      status.textContent = t('form_error');
      status.className = 'form-status error';
    } finally {
      button.disabled = false;
      button.textContent = t('form_submit');
    }
  });
})();
