# Lead-Generierung Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Webseite generiert mehr B2B-Anfragen durch Zwei-Klick-Google-Maps, WhatsApp-Kontakt, Antwortzeit-Versprechen, „Über Adis"-Vorstellung, Referenzen-Sektion und SEO-Grundlagen (Spec: `docs/superpowers/specs/2026-06-12-lead-generation-design.md`).

**Architecture:** Reine Frontend-Erweiterungen am bestehenden One-Pager: neue Blöcke in `public/index.html`, Texte über das vorhandene `data-i18n`-System in `public/js/translations.js`, Verhalten (Karte laden, WhatsApp-Link je Sprache) in `public/js/main.js`, Styles in `public/css/styles.css`. Das Formular-Backend bleibt unverändert. Ein neuer Node-Test sichert die Vollständigkeit aller Übersetzungen ab.

**Tech Stack:** Statisches HTML/CSS/Vanilla-JS, Express (nur statische Auslieferung, unverändert), `node:test` + ESM für Tests.

---

## Wichtige Umgebungs-Hinweise (vor JEDEM Node-Befehl)

Node existiert auf diesem Mac nur über WebStorm. **Jeder** Shell-Aufruf mit `node`/`npm` braucht zuerst:

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
```

Tests immer mit Glob ausführen (`node --test <dir>` schlägt auf Node 24.16 fehl): `npm test` nutzt bereits das richtige Glob.

**Arbeitsverzeichnis:** `/Users/cupo/WebstormProjects/Sefer-Trading-Webpage`, Branch `improvements`.

**Konvention Commits:** Deutsch, Conventional-Commit-Präfix (`feat:`, `test:`, `docs:`), wie in der Git-Historie.

---

### Task 1: i18n-Vollständigkeitstest

Sichert ab, dass jeder `data-i18n`-Key aus den HTML-Dateien in DE **und** EN existiert und beide Sprachen identische Key-Mengen haben. Muss gegen den aktuellen Stand **bestehen** (keine fehlenden Keys) und dient ab dann als Red/Green-Mechanik für alle folgenden Tasks.

**Files:**
- Create: `test/i18n.test.js`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');

function loadTranslations() {
  const code = readFileSync(path.join(publicDir, 'js/translations.js'), 'utf8');
  const window = {};
  new Function('window', code)(window);
  return window.TRANSLATIONS;
}

function htmlKeys() {
  const keys = new Set();
  for (const file of readdirSync(publicDir).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(path.join(publicDir, file), 'utf8');
    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
      keys.add(match[1]);
    }
  }
  return keys;
}

test('jeder data-i18n-Key aus den HTML-Dateien existiert in DE und EN', () => {
  const { de, en } = loadTranslations();
  for (const key of htmlKeys()) {
    assert.ok(key in de, `Key "${key}" fehlt in DE`);
    assert.ok(key in en, `Key "${key}" fehlt in EN`);
  }
});

test('DE und EN haben identische Key-Mengen', () => {
  const { de, en } = loadTranslations();
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
});
```

- [ ] **Step 2: Test ausführen — muss bestehen (aktueller Stand ist vollständig)**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: alle Tests PASS, Exit-Code 0. Falls ein Key fehlt, ist das ein echter Befund — Key in `translations.js` ergänzen, nicht den Test aufweichen.

- [ ] **Step 3: Commit**

```bash
git add test/i18n.test.js
git commit -m "test: i18n-Vollständigkeit (jeder data-i18n-Key in DE und EN)"
```

---

### Task 2: WhatsApp-Kontakt + Antwortzeit-Versprechen

**Files:**
- Modify: `public/index.html` (Kontakt-Aside ~Zeile 156–159, Formular ~Zeile 144)
- Modify: `public/js/translations.js`
- Modify: `public/js/main.js` (Funktion `applyLanguage`)
- Modify: `public/css/styles.css` (Kontakt-Abschnitt)

- [ ] **Step 1 (Red): HTML mit neuen i18n-Keys einfügen**

In `public/index.html` im Kontakt-Aside **nach** dem Telefon-`info-block` (`</div>` nach dem `tel:`-Link) einfügen:

```html
        <div class="info-block">
          <p class="label">WhatsApp</p>
          <p><a id="whatsapp-link" href="https://wa.me/4369911970865" target="_blank" rel="noopener" data-i18n="wa_text"></a></p>
        </div>
```

Im Formular **nach** der Zeile `<p id="form-status" class="form-status" role="status" aria-live="polite"></p>` einfügen:

```html
        <p class="response-time" data-i18n="form_response_time"></p>
```

- [ ] **Step 2: Test ausführen — muss fehlschlagen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: FAIL mit `Key "wa_text" fehlt in DE` (und/oder `form_response_time`).

- [ ] **Step 3 (Green): Übersetzungen ergänzen**

In `public/js/translations.js` im `de:`-Objekt nach `phone_label: 'Telefon',` einfügen:

```js
    wa_text: 'Nachricht schreiben',
    wa_prefill: 'Guten Tag, ich interessiere mich für Ihr Sortiment und bitte um Kontaktaufnahme.',
    form_response_time: 'Wir antworten in der Regel innerhalb von 24 Stunden.',
```

Im `en:`-Objekt nach `phone_label: 'Phone',` einfügen:

```js
    wa_text: 'Send a message',
    wa_prefill: 'Hello, I am interested in your product range. Please get in touch.',
    form_response_time: 'We usually reply within 24 hours.',
```

- [ ] **Step 4: WhatsApp-Link sprachabhängig befüllen**

In `public/js/main.js` in der Funktion `applyLanguage` **nach** dem `.lang-btn`-forEach-Block (vor der schließenden `}` der Funktion) einfügen:

```js
    const wa = document.getElementById('whatsapp-link');
    if (wa) {
      wa.href = 'https://wa.me/4369911970865?text=' + encodeURIComponent(t('wa_prefill'));
    }
```

(`wa_prefill` steht bewusst nur im Wörterbuch, nicht im HTML — der i18n-Test für identische Key-Mengen deckt ihn ab.)

- [ ] **Step 5: Style für die Antwortzeit-Zeile**

In `public/css/styles.css` im Abschnitt `/* ---------- Kontakt ---------- */` nach den `.form-status`-Regeln einfügen:

```css
.response-time { font-size: 0.85rem; color: var(--gray-text); }
```

- [ ] **Step 6: Tests ausführen — müssen bestehen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: alle Tests PASS.

- [ ] **Step 7: Commit**

```bash
git add public/index.html public/js/translations.js public/js/main.js public/css/styles.css
git commit -m "feat: WhatsApp-Kontakt mit vorausgefülltem Text und 24h-Antwortzeit-Hinweis"
```

---

### Task 3: Zwei-Klick-Google-Maps mit Route-planen-Link

DSGVO-Kern: **Vor dem Klick darf kein Request an Google gehen.** Das iframe wird erst per JS erzeugt; die Platzhalterfläche ist rein lokal (CSS + Inline-SVG, kein Google-Bildmaterial).

**Files:**
- Modify: `public/index.html` (Kontakt-Aside, nach dem WhatsApp-Block aus Task 2)
- Modify: `public/js/translations.js`
- Modify: `public/js/main.js`
- Modify: `public/css/styles.css`

- [ ] **Step 1 (Red): HTML einfügen**

In `public/index.html` im Kontakt-Aside **nach** dem WhatsApp-`info-block` einfügen:

```html
        <div class="info-block">
          <p class="label" data-i18n="map_label"></p>
          <div id="map-container" class="map-placeholder">
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>
            <p>Mellergasse 4, 1230 Wien</p>
            <button id="map-load" class="btn btn-primary" type="button" data-i18n="map_load"></button>
            <p class="map-hint" data-i18n="map_hint"></p>
          </div>
          <p><a href="https://www.google.com/maps/dir/?api=1&amp;destination=Mellergasse+4,+1230+Wien" target="_blank" rel="noopener" data-i18n="map_route"></a></p>
        </div>
```

- [ ] **Step 2: Test ausführen — muss fehlschlagen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: FAIL mit `Key "map_label" fehlt in DE`.

- [ ] **Step 3 (Green): Übersetzungen ergänzen**

In `public/js/translations.js` im `de:`-Objekt direkt nach den in Task 2 ergänzten Keys einfügen:

```js
    map_label: 'Anfahrt',
    map_load: 'Karte laden',
    map_hint: 'Beim Laden der Karte werden Daten an Google übertragen.',
    map_route: 'Route in Google Maps planen →',
```

Im `en:`-Objekt an gleicher Stelle:

```js
    map_label: 'Directions',
    map_load: 'Load map',
    map_hint: 'Loading the map transmits data to Google.',
    map_route: 'Plan route in Google Maps →',
```

- [ ] **Step 4: Karten-Loader in main.js**

In `public/js/main.js` **nach** `applyLanguage(currentLang());` und **vor** dem Kommentar `// ---------- Kontaktformular ----------` einfügen (wichtig: vor dem `if (!form) return;`, sonst wird der Code auf Unterseiten nie erreicht — schadet dort nicht, der Button existiert nur auf der Startseite):

```js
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
```

- [ ] **Step 5: Styles ergänzen**

In `public/css/styles.css` im Abschnitt `/* ---------- Kontakt ---------- */` nach der `.response-time`-Regel einfügen:

```css
.map-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  text-align: center;
  background: var(--white);
  border: 1px solid var(--gray-line);
  border-radius: 8px;
  padding: 1.5rem 1rem;
  margin-bottom: 0.6rem;
}

.map-placeholder .map-hint { font-size: 0.8rem; color: var(--gray-text); }

.map-loaded iframe {
  width: 100%;
  height: 260px;
  border: 0;
  border-radius: 8px;
  margin-bottom: 0.6rem;
}
```

- [ ] **Step 6: Tests + manuelle Prüfung**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: PASS. Danach Server starten und im Browser prüfen:

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x npm start
```

Auf `http://localhost:3000` mit offenem Netzwerk-Tab: vor dem Klick **kein** Request an `google.com`; nach Klick auf „Karte laden" erscheint die Karte; „Route planen" öffnet Google Maps im neuen Tab; Sprachumschalter DE/EN ändert Button- und Hinweistexte. Server danach beenden.

- [ ] **Step 7: Commit**

```bash
git add public/index.html public/js/translations.js public/js/main.js public/css/styles.css
git commit -m "feat: Anfahrtskarte als DSGVO-konforme Zwei-Klick-Lösung mit Routenlink"
```

---

### Task 4: Datenschutzerklärung um Google Maps ergänzen

Die Unterseite nutzt komplette Sprachblöcke (`data-lang="de"` / `data-lang="en"`), keine i18n-Keys.

**Files:**
- Modify: `public/datenschutz.html`

- [ ] **Step 1: DE-Abschnitt einfügen**

In `public/datenschutz.html` im Block `<div data-lang="de">` **vor** `<h2>Ihre Rechte</h2>` einfügen:

```html
    <h2>Google Maps</h2>
    <p>Auf der Startseite binden wir eine Karte von Google Maps ein (Anbieter: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland). Die Karte wird erst geladen, wenn Sie aktiv auf „Karte laden“ klicken — vorher werden keine Daten an Google übertragen. Mit dem Klick willigen Sie ein, dass Google Ihre IP-Adresse und gerätebezogene Daten verarbeitet; dabei kann eine Übermittlung in Drittländer (insb. USA) stattfinden.</p>
    <ul>
      <li><strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. a DSGVO (Einwilligung durch aktiven Klick). Die Einwilligung gilt nur für den jeweiligen Seitenaufruf und wird nicht gespeichert.</li>
      <li><strong>Weitere Informationen:</strong> <a href="https://policies.google.com/privacy" rel="noopener">Datenschutzerklärung von Google</a>.</li>
    </ul>
```

- [ ] **Step 2: EN-Abschnitt einfügen**

Im Block `<div data-lang="en" hidden>` **vor** `<h2>Your rights</h2>` einfügen:

```html
    <h2>Google Maps</h2>
    <p>Our homepage embeds a map by Google Maps (provider: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland). The map only loads after you actively click “Load map” — no data is transmitted to Google before that. By clicking, you consent to Google processing your IP address and device-related data; data may be transferred to third countries (esp. the USA).</p>
    <ul>
      <li><strong>Legal basis:</strong> Art. 6 (1) (a) GDPR (consent via active click). Consent applies to the current page visit only and is not stored.</li>
      <li><strong>Further information:</strong> <a href="https://policies.google.com/privacy" rel="noopener">Google’s privacy policy</a>.</li>
    </ul>
```

- [ ] **Step 3: Tests ausführen (Schutz gegen versehentlich eingefügte data-i18n-Keys)**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: PASS.

- [ ] **Step 4: Commit**

```bash
git add public/datenschutz.html
git commit -m "docs: Datenschutzerklärung um Google-Maps-Abschnitt ergänzt (DE/EN)"
```

---

### Task 5: „Über Adis" — Foto-Platzhalter + persönliche Vorstellung

**Files:**
- Create: `public/img/adis-placeholder.svg`
- Modify: `public/index.html` (About-Sektion, ~Zeile 41–59)
- Modify: `public/js/translations.js`
- Modify: `public/css/styles.css` (Abschnitt „Über uns")

- [ ] **Step 1: Platzhalter-SVG anlegen** (`public/img/adis-placeholder.svg`)

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="Platzhalter Porträt">
  <rect width="220" height="220" fill="#f2f2f2"/>
  <circle cx="110" cy="85" r="38" fill="#c9c9c9"/>
  <path d="M40 195c8-40 38-60 70-60s62 20 70 60" fill="#c9c9c9"/>
</svg>
```

- [ ] **Step 2 (Red): HTML einfügen**

In `public/index.html` in der About-Sektion **nach** `<p class="section-text" data-i18n="about_text"></p>` und **vor** `<div class="feature-grid">` einfügen:

```html
    <div class="person">
      <img src="/img/adis-placeholder.svg" alt="Porträt von Adis Sefer" loading="lazy" width="110" height="110">
      <div>
        <h3>Adis Sefer</h3>
        <p class="person-role" data-i18n="person_role"></p>
        <p class="person-text" data-i18n="person_text"></p>
      </div>
    </div>
```

- [ ] **Step 3: Test ausführen — muss fehlschlagen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: FAIL mit `Key "person_role" fehlt in DE`.

- [ ] **Step 4 (Green): Übersetzungen ergänzen**

In `public/js/translations.js` im `de:`-Objekt nach `feat3_text: …,` einfügen:

```js
    person_role: 'Inhaber & Handelsagent',
    person_text: 'Ich bin Ihr direkter Ansprechpartner – vom ersten Angebot bis zur Lieferung. [Persönliche Vorstellung ergänzen: seit wann im Handel, Schwerpunkte.]',
```

Im `en:`-Objekt nach `feat3_text: …,`:

```js
    person_role: 'Owner & trading agent',
    person_text: 'I am your direct contact – from the first quote through to delivery. [Add personal introduction: years in the trade, focus areas.]',
```

(Eckige Klammern = sichtbare Platzhalter, gleiche Konvention wie in `datenschutz.html` beim Hosting-Anbieter. Befüllung steht in der README-Checkliste, Task 8.)

- [ ] **Step 5: Styles ergänzen**

In `public/css/styles.css` im Abschnitt `/* ---------- Über uns ---------- */` **vor** `.feature-grid` einfügen:

```css
.person {
  display: flex;
  gap: 1.5rem;
  align-items: center;
  margin-bottom: 2.5rem;
}

.person img { width: 110px; height: 110px; border-radius: 50%; object-fit: cover; }
.person-role { color: var(--gray-text); font-size: 0.9rem; margin-bottom: 0.4em; }
.person-text { max-width: 34rem; }
```

- [ ] **Step 6: Tests ausführen — müssen bestehen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: PASS.

- [ ] **Step 7: Commit**

```bash
git add public/img/adis-placeholder.svg public/index.html public/js/translations.js public/css/styles.css
git commit -m "feat: persönliche Vorstellung mit Foto-Platzhalter in der Über-uns-Sektion"
```

---

### Task 6: Referenzen-Sektion

Textbasiert, keine Logos (Markenrechte). Firmennamen und Zitate sind sichtbare Platzhalter in beiden Sprachblöcken des Wörterbuchs.

**Files:**
- Modify: `public/index.html` (zwischen `</section>` der Produkt-Sektion und `<section id="contact" …>`)
- Modify: `public/js/translations.js`
- Modify: `public/css/styles.css`

- [ ] **Step 1 (Red): HTML einfügen**

In `public/index.html` **nach** dem schließenden `</section>` der Produkt-Sektion (`id="products"`) und **vor** `<section id="contact" class="section">` einfügen:

```html
  <section id="references" class="section">
    <p class="label" data-i18n="ref_label"></p>
    <h2 data-i18n="ref_title"></h2>
    <p class="section-text" data-i18n="ref_text"></p>
    <ul class="ref-list">
      <li>
        <p class="ref-name" data-i18n="ref1_name"></p>
        <p class="ref-quote" data-i18n="ref1_quote"></p>
      </li>
      <li>
        <p class="ref-name" data-i18n="ref2_name"></p>
        <p class="ref-quote" data-i18n="ref2_quote"></p>
      </li>
      <li>
        <p class="ref-name" data-i18n="ref3_name"></p>
        <p class="ref-quote" data-i18n="ref3_quote"></p>
      </li>
    </ul>
  </section>
```

- [ ] **Step 2: Test ausführen — muss fehlschlagen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: FAIL mit `Key "ref_label" fehlt in DE`.

- [ ] **Step 3 (Green): Übersetzungen ergänzen**

In `public/js/translations.js` im `de:`-Objekt nach `prod_hint: …,` einfügen:

```js
    ref_label: 'REFERENZEN',
    ref_title: 'Händler und Partner, die uns vertrauen',
    ref_text: 'Eine Auswahl unserer Geschäftspartner. Gerne stellen wir auf Anfrage den direkten Kontakt her.',
    ref1_name: '[Firmenname Referenz 1]',
    ref1_quote: 'Zusammenarbeit seit [Jahr]. [Kurzes Zitat ergänzen.]',
    ref2_name: '[Firmenname Referenz 2]',
    ref2_quote: 'Zusammenarbeit seit [Jahr]. [Kurzes Zitat ergänzen.]',
    ref3_name: '[Firmenname Referenz 3]',
    ref3_quote: 'Zusammenarbeit seit [Jahr]. [Kurzes Zitat ergänzen.]',
```

Im `en:`-Objekt nach `prod_hint: …,`:

```js
    ref_label: 'REFERENCES',
    ref_title: 'Retailers and partners who trust us',
    ref_text: 'A selection of our business partners. We are happy to arrange direct contact on request.',
    ref1_name: '[Company name reference 1]',
    ref1_quote: 'Working together since [year]. [Add short quote.]',
    ref2_name: '[Company name reference 2]',
    ref2_quote: 'Working together since [year]. [Add short quote.]',
    ref3_name: '[Company name reference 3]',
    ref3_quote: 'Working together since [year]. [Add short quote.]',
```

- [ ] **Step 4: Styles ergänzen**

In `public/css/styles.css` **nach** dem Abschnitt `/* ---------- Sortiment ---------- */` (nach der `.product-hint`-Regel) einfügen:

```css
/* ---------- Referenzen ---------- */

.ref-list {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.2rem;
}

.ref-list li {
  background: var(--gray-bg);
  border-radius: 8px;
  padding: 1.6rem;
}

.ref-name { font-weight: 700; margin-bottom: 0.4em; }
.ref-quote { color: var(--gray-text); font-size: 0.95rem; }
```

- [ ] **Step 5: Tests ausführen — müssen bestehen**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/index.html public/js/translations.js public/css/styles.css
git commit -m "feat: Referenzen-Sektion mit Platzhaltern für Partner und Zitate"
```

---

### Task 7: SEO-Grundlagen — JSON-LD, Open Graph, Canonical, Sitemap, robots.txt

Angenommene Domain: `https://sefer-trading.at` (aus der E-Mail-Adresse abgeleitet; Prüfung vor Livegang steht in Task 8). **Kein hreflang** — der Sprachumschalter ist clientseitig, es gibt keine getrennten URLs pro Sprache. Impressum/Datenschutz tragen `noindex` und gehören daher **nicht** in die Sitemap.

**Files:**
- Modify: `public/index.html` (`<head>`)
- Create: `public/sitemap.xml`
- Create: `public/robots.txt`

- [ ] **Step 1: Head-Erweiterungen**

In `public/index.html` **nach** der Zeile `<meta name="description" …>` und **vor** `<link rel="stylesheet" …>` einfügen:

```html
  <link rel="canonical" href="https://sefer-trading.at/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Adis Sefer">
  <meta property="og:title" content="Adis Sefer – Handelsagentur für Parfum & Kosmetik, Wien">
  <meta property="og:description" content="Handelsagentur Adis Sefer in Wien: Parfums und Kosmetikartikel für Großhandel, Einzelhandel und Privatkunden. Jetzt anfragen.">
  <meta property="og:url" content="https://sefer-trading.at/">
  <meta property="og:image" content="https://sefer-trading.at/img/hero.jpg">
  <meta property="og:locale" content="de_AT">
  <meta property="og:locale:alternate" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "name": "Adis Sefer – Handelsagentur",
    "description": "Handelsagentur für Parfums und Kosmetikartikel in Wien – Großhandel, Einzelhandel und Privatkunden.",
    "url": "https://sefer-trading.at/",
    "email": "office@sefer-trading.at",
    "telephone": "+4369911970865",
    "image": "https://sefer-trading.at/img/hero.jpg",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Mellergasse 4",
      "postalCode": "1230",
      "addressLocality": "Wien",
      "addressCountry": "AT"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 48.1494,
      "longitude": 16.2925
    }
  }
  </script>
```

(Geo-Koordinaten sind Näherungswerte für die Mellergasse 4 — exakte Prüfung steht in der README-Checkliste, Task 8.)

- [ ] **Step 2: Sitemap anlegen** (`public/sitemap.xml`)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://sefer-trading.at/</loc>
  </url>
</urlset>
```

- [ ] **Step 3: robots.txt anlegen** (`public/robots.txt`)

```
User-agent: *
Allow: /

Sitemap: https://sefer-trading.at/sitemap.xml
```

- [ ] **Step 4: Verifikation**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: PASS. Dann Server starten und Auslieferung prüfen:

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x npm start &
SERVER_PID=$!
sleep 1
curl -sf http://localhost:3000/robots.txt
curl -sf http://localhost:3000/sitemap.xml
curl -s http://localhost:3000/ | grep -c 'og:'
kill "$SERVER_PID"
```

Erwartet: robots.txt- und sitemap-Inhalt werden ausgegeben; der grep-Zähler ist `8` (8 og:-Vorkommen). Optional: JSON-LD aus dem `<head>` kopieren und mit dem Google Rich Results Test (https://search.google.com/test/rich-results) validieren — erst nach Livegang per URL möglich, vorher per Code-Snippet.

- [ ] **Step 5: Commit**

```bash
git add public/index.html public/sitemap.xml public/robots.txt
git commit -m "feat: SEO-Grundlagen – LocalBusiness-JSON-LD, Open Graph, Canonical, Sitemap, robots.txt"
```

---

### Task 8: README-Livegang-Checkliste erweitern + Gesamtverifikation

**Files:**
- Modify: `README.md` (Abschnitt „Vor dem Livegang ausfüllen")

- [ ] **Step 1: Checkliste ergänzen**

In `README.md` im Abschnitt `## Vor dem Livegang ausfüllen` an die bestehende Liste anhängen:

```markdown
- Foto von Adis: `public/img/adis-placeholder.svg` durch echtes Porträt ersetzen
  (`src` in `public/index.html` anpassen, Suche: `adis-placeholder`)
- Vorstellungstext vervollständigen: Platzhalter in `public/js/translations.js`
  (Suche: `person_text`, DE und EN)
- Referenzen eintragen: Platzhalter `ref1_name` bis `ref3_quote` in
  `public/js/translations.js` mit echten Kunden füllen (DE und EN) —
  vorher Einverständnis der genannten Firmen einholen
- Domain prüfen: Canonical, Open Graph, JSON-LD, `sitemap.xml` und `robots.txt`
  nehmen `https://sefer-trading.at` an — bei anderer Domain überall ersetzen
- Geo-Koordinaten im JSON-LD (`public/index.html`) mit Google Maps abgleichen
  (Rechtsklick auf die Adresse → Koordinaten kopieren)
- Google Business Profile anlegen (https://business.google.com) — Name, Adresse
  und Telefonnummer exakt wie auf der Webseite (wichtig für lokale Suche)
```

- [ ] **Step 2: Gesamtverifikation**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
npm test
```

Erwartet: alle Tests PASS (contact, mailer, i18n), Exit-Code 0.

Abschließende manuelle Prüfung im Browser (`SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x npm start`, http://localhost:3000) gegen die Akzeptanzkriterien der Spec:

1. Netzwerk-Tab: kein Google-Request vor Klick auf „Karte laden"; Karte erscheint nach Klick; Route-Link öffnet Google Maps.
2. WhatsApp-Link öffnet `wa.me` mit vorausgefülltem Text; Text wechselt mit der Sprache (Link-Adresse nach Sprachwechsel prüfen).
3. Antwortzeit-Zeile unter dem Formular in DE und EN sichtbar.
4. About-Sektion zeigt Avatar-Platzhalter + Vorstellung; Referenzen-Sektion mit drei Platzhalter-Karten zwischen Sortiment und Kontakt.
5. `/datenschutz.html`: Google-Maps-Abschnitt in DE und EN (Sprachumschalter testen).
6. Mobile Breite (DevTools, < 800px): Karte, Person und Referenzen brechen sauber um.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: Livegang-Checkliste um Foto, Referenzen, Domain, Geo-Daten und Google Business Profile erweitert"
```
