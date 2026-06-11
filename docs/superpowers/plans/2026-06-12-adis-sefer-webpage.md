# Adis Sefer Webseite — Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zweisprachiger One-Pager (DE/EN) für die Handelsagentur Adis Sefer mit Kontaktformular, das Anfragen per Nodemailer an office@sefer-trading.at schickt.

**Architecture:** Express-Server liefert statische Dateien aus `public/` und stellt `POST /api/contact` bereit (Validierung, Honeypot, Rate-Limit, Mailversand via injiziertem Mailer für Testbarkeit). Frontend ist Vanilla HTML/CSS/JS ohne Build-Schritt; alle Texte liegen in einem DE/EN-Wörterbuch.

**Tech Stack:** Node.js 24 (ESM), Express, Nodemailer, dotenv, express-rate-limit; Tests mit `node --test` + Supertest.

**Spec:** `docs/superpowers/specs/2026-06-12-adis-sefer-webpage-design.md`

---

## ⚠️ Umgebung: Node-PATH (gilt für ALLE Tasks)

Auf diesem Rechner ist Node nur über WebStorm gebündelt installiert. **Vor jedem `node`/`npm`-Befehl in einer Shell ausführen:**

```bash
export PATH="/Users/cupo/Library/Application Support/JetBrains/WebStorm2026.1/node/versions/24.16.0/bin:$PATH"
```

Alle Befehle laufen im Projektroot `/Users/cupo/WebstormProjects/Sefer-Trading-Webpage`.

---

### Task 1: Projekt-Setup

**Files:**
- Modify: `package.json`
- Create: `.env.example`
- Delete: `index.js` (WebStorm-Boilerplate)

- [ ] **Step 1: package.json ersetzen**

```json
{
  "name": "sefer-trading-webpage",
  "version": "1.0.0",
  "description": "Webseite der Handelsagentur Adis Sefer – Parfum & Kosmetik",
  "type": "module",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "test": "node --test \"test/**/*.test.js\""
  },
  "private": true
}
```

- [ ] **Step 2: Boilerplate entfernen**

```bash
git rm -f index.js
```

- [ ] **Step 3: Abhängigkeiten installieren**

```bash
npm install express nodemailer dotenv express-rate-limit
npm install --save-dev supertest
```

Erwartet: `node_modules/` entsteht, `package.json` erhält `dependencies` und `devDependencies`, `package-lock.json` entsteht. (`node_modules/` ist bereits in `.gitignore`.)

- [ ] **Step 4: `.env.example` anlegen**

```bash
# SMTP-Zugangsdaten für den Mailversand (echte Werte in .env eintragen, NIE committen)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=office@sefer-trading.at
SMTP_PASS=hier-das-echte-passwort
MAIL_FROM=office@sefer-trading.at
MAIL_TO=office@sefer-trading.at
PORT=3000
```

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "chore: Projekt-Setup mit Express, Nodemailer und Test-Tooling"
```

---

### Task 2: Contact-API (TDD)

**Files:**
- Test: `test/contact.test.js`
- Create: `app.js`

Die App wird als Factory `createApp({ sendMail, rateLimitMax })` gebaut: `sendMail` wird injiziert, damit Tests keinen echten SMTP brauchen.

- [ ] **Step 1: Failing Tests schreiben** — `test/contact.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';

function validBody() {
  return {
    name: 'Maria Muster',
    email: 'maria@example.com',
    company: 'Muster GmbH',
    phone: '+43 1 2345678',
    subject: 'B2B',
    message: 'Bitte um ein Angebot für Parfums.',
    consent: true,
    website: '',
  };
}

function appWithSpy(rateLimitMax = 100) {
  const calls = [];
  const app = createApp({ sendMail: async (mail) => calls.push(mail), rateLimitMax });
  return { app, calls };
}

test('lehnt Anfrage ohne Pflichtfeld (Name) mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), name: '' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt Anfrage ohne Nachricht mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), message: '' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt ungültige E-Mail-Adresse mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), email: 'keine-mail' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt fehlende DSGVO-Zustimmung mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), consent: false });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('verwirft Honeypot-Anfragen ohne Mailversand, antwortet aber wie Erfolg', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), website: 'http://spam.example' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 0);
});

test('versendet gültige Anfrage mit Reply-To des Absenders und allen Feldern', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].replyTo, /maria@example\.com/);
  assert.match(calls[0].subject, /B2B/);
  assert.match(calls[0].text, /Maria Muster/);
  assert.match(calls[0].text, /Muster GmbH/);
  assert.match(calls[0].text, /\+43 1 2345678/);
  assert.match(calls[0].text, /Bitte um ein Angebot/);
});

test('antwortet 500, wenn der Mailversand fehlschlägt', async () => {
  const app = createApp({ sendMail: async () => { throw new Error('SMTP down'); } });
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 500);
  assert.equal(res.body.ok, false);
});

test('begrenzt Anfragen pro Minute (429 nach Überschreitung)', async () => {
  const { app } = appWithSpy(2);
  await request(app).post('/api/contact').send(validBody());
  await request(app).post('/api/contact').send(validBody());
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 429);
});
```

- [ ] **Step 2: Tests laufen lassen — sie müssen fehlschlagen**

```bash
npm test
```

Erwartet: FAIL mit `ERR_MODULE_NOT_FOUND` (Cannot find module '…/app.js').

- [ ] **Step 3: Implementierung** — `app.js`:

```js
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import rateLimit from 'express-rate-limit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createApp({ sendMail, rateLimitMax = 5 }) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  const limiter = rateLimit({
    windowMs: 60_000,
    limit: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'rate_limit' },
  });

  app.post('/api/contact', limiter, async (req, res) => {
    const { name, email, company, phone, subject, message, consent, website } = req.body ?? {};

    // Honeypot: Bots füllen das unsichtbare Feld — nach außen wie Erfolg antworten
    if (website) {
      return res.json({ ok: true });
    }

    const valid =
      typeof name === 'string' && name.trim() !== '' &&
      typeof message === 'string' && message.trim() !== '' &&
      typeof subject === 'string' && subject.trim() !== '' &&
      typeof email === 'string' && EMAIL_RE.test(email) &&
      consent === true;

    if (!valid) {
      return res.status(400).json({ ok: false, error: 'validation' });
    }

    try {
      await sendMail({
        replyTo: `"${name.trim()}" <${email}>`,
        subject: `Anfrage über Webseite: ${subject}`,
        text: [
          `Name: ${name.trim()}`,
          `E-Mail: ${email}`,
          `Firma: ${company || '-'}`,
          `Telefon: ${phone || '-'}`,
          `Betreff: ${subject}`,
          '',
          message.trim(),
        ].join('\n'),
      });
      res.json({ ok: true });
    } catch (err) {
      console.error('Mailversand fehlgeschlagen:', err);
      res.status(500).json({ ok: false, error: 'send_failed' });
    }
  });

  return app;
}
```

- [ ] **Step 4: Tests laufen lassen — alle grün**

```bash
npm test
```

Erwartet: `pass 8`, `fail 0`.

- [ ] **Step 5: Commit**

```bash
git add app.js test/contact.test.js
git commit -m "feat: Kontakt-API mit Validierung, Honeypot und Rate-Limit (TDD)"
```

---

### Task 3: Mailer und Server-Start

**Files:**
- Create: `lib/mailer.js`
- Create: `server.js`

- [ ] **Step 1: Mailer** — `lib/mailer.js`:

```js
import nodemailer from 'nodemailer';

export function createMailer(env = process.env) {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  return async function sendMail({ replyTo, subject, text }) {
    await transporter.sendMail({
      from: env.MAIL_FROM || env.SMTP_USER,
      to: env.MAIL_TO,
      replyTo,
      subject,
      text,
    });
  };
}
```

- [ ] **Step 2: Server-Einstieg** — `server.js`:

```js
import 'dotenv/config';
import { createApp } from './app.js';
import { createMailer } from './lib/mailer.js';

const app = createApp({ sendMail: createMailer() });
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Adis Sefer Webseite läuft auf http://localhost:${port}`);
});
```

- [ ] **Step 3: Smoke-Test ohne SMTP**

Der Honeypot-Pfad versendet nichts — damit lässt sich der Server ohne echte SMTP-Daten prüfen:

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x PORT=3100 node server.js &
sleep 1
curl -s -X POST http://localhost:3100/api/contact \
  -H 'Content-Type: application/json' \
  -d '{"website":"x"}'
kill %1
```

Erwartet: `{"ok":true}` (und Server-Logzeile beim Start). `GET /` liefert noch 404 — `public/` entsteht erst in Task 4–6, das ist hier in Ordnung.

- [ ] **Step 4: Tests weiterhin grün**

```bash
npm test
```

Erwartet: `pass 8`, `fail 0`.

- [ ] **Step 5: Commit**

```bash
git add lib/mailer.js server.js
git commit -m "feat: Nodemailer-Anbindung und Server-Einstiegspunkt"
```

---

### Task 4: Stockfotos herunterladen

**Files:**
- Create: `public/img/hero.jpg`, `public/img/parfum.jpg`, `public/img/makeup.jpg`, `public/img/pflege.jpg`, `public/img/naegel.jpg`

Die URLs wurden am 2026-06-12 verifiziert (HTTP 200, Motive geprüft, keine erkennbaren Fremdmarken). Unsplash-Lizenz erlaubt kommerzielle Nutzung ohne Namensnennung.

- [ ] **Step 1: Bilder laden**

```bash
mkdir -p public/img
curl -sL "https://images.unsplash.com/photo-1474112704314-8162b7749a90?w=1600&q=80&fm=jpg" -o public/img/hero.jpg
curl -sL "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?w=900&q=80&fm=jpg" -o public/img/parfum.jpg
curl -sL "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&q=80&fm=jpg" -o public/img/makeup.jpg
curl -sL "https://images.unsplash.com/photo-1505944270255-72b8c68c6a70?w=900&q=80&fm=jpg" -o public/img/pflege.jpg
curl -sL "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=900&q=80&fm=jpg" -o public/img/naegel.jpg
```

(Korrigiert nach Review: Die ursprünglichen Hero-/Pflege-Motive zeigten bei voller
Auflösung lesbare Fremdmarken (Lancôme/Dior/JPG bzw. „MENDER CBD") und wurden durch
in voller Auflösung verifizierte markenfreie Motive ersetzt: goldener Flakon ohne
Label (Parfum-Karte), Magnolie auf Schwarz (Hero), Spa-Motiv (Pflege). Die Magnolie
liegt bewusst auf dem prominenten Hero-Platz: ein Flakon ohne Label kann über die
Silhouette trotzdem an eine Luxusmarke erinnern, eine Blüte nicht.)

- [ ] **Step 2: Verifizieren**

```bash
file public/img/*.jpg
```

Erwartet: fünfmal `JPEG image data`, jede Datei > 20 KB. **Fallback bei Download-Fehler:** Befehl wiederholen. Schlägt eine URL dauerhaft fehl, stattdessen einen neutralen grauen SVG-Platzhalter als `public/img/NAME.svg` erzeugen und den betreffenden `src` in `public/index.html` (Task 6) auf `.svg` ändern:

```bash
printf '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="100%%" height="100%%" fill="#f2f2f2"/><text x="50%%" y="50%%" font-family="Helvetica" font-size="24" fill="#8a8a8a" text-anchor="middle">Foto folgt</text></svg>' > public/img/NAME.svg
```

- [ ] **Step 3: Commit**

```bash
git add public/img
git commit -m "feat: markenfreie Stockfotos für Hero und Sortiment"
```

---

### Task 5: Übersetzungen (DE/EN)

**Files:**
- Create: `public/js/translations.js`

- [ ] **Step 1: Wörterbuch anlegen** — `public/js/translations.js`:

```js
// Alle sichtbaren Texte der Seite. Schlüssel werden über data-i18n-Attribute referenziert.
window.TRANSLATIONS = {
  de: {
    nav_about: 'Über uns',
    nav_products: 'Sortiment',
    nav_contact: 'Kontakt',

    hero_title_1: 'Parfum & Kosmetik.',
    hero_title_2: 'Direkt gehandelt.',
    hero_sub: 'Die Handelsagentur Adis Sefer in Wien verbindet Hersteller, Händler und Kunden – mit einem breiten Sortiment von Schminktüchern bis Nagellack.',
    hero_cta: 'Jetzt anfragen',

    about_label: 'ÜBER UNS',
    about_title: 'Ihr Partner im Beauty-Handel',
    about_text: 'Adis Sefer ist eine Handelsagentur mit Sitz in Wien, spezialisiert auf Parfums und Kosmetikartikel. Wir beliefern Großhandel, Einzelhandel und Drogerien – und sind ebenso erster Ansprechpartner für Privatkunden mit besonderen Wünschen.',
    feat1_title: 'Breites Sortiment',
    feat1_text: 'Von Düften über Make-up und Pflege bis zu Nagelprodukten – alles aus einer Hand.',
    feat2_title: 'B2B & Privat',
    feat2_text: 'Konditionen für Geschäftskunden, persönliche Beratung für Endkunden.',
    feat3_title: 'Sitz in Wien',
    feat3_text: 'Kurze Wege, schnelle Antworten und verlässliche Abwicklung in ganz Europa.',

    prod_label: 'SORTIMENT',
    prod_title: 'Was wir handeln',
    prod_parfum_title: 'Parfum',
    prod_parfum_text: 'Düfte für Damen und Herren – vom Klassiker bis zur Nische.',
    prod_makeup_title: 'Make-up',
    prod_makeup_text: 'Foundation, Lippenstift, Mascara und Zubehör wie Schminktücher.',
    prod_pflege_title: 'Pflege',
    prod_pflege_text: 'Hautpflege, Reinigung und Körperpflege für jeden Bedarf.',
    prod_nagel_title: 'Nagelprodukte',
    prod_nagel_text: 'Nagellack, Pflegeöle und Zubehör in großer Farbauswahl.',
    prod_hint: 'Ihr Produkt ist nicht dabei? Fragen Sie uns – wir finden es für Sie.',

    contact_label: 'KONTAKT',
    contact_title: 'Senden Sie uns Ihre Anfrage',
    contact_text: 'Ob Großbestellung oder Einzelwunsch – wir melden uns kurzfristig zurück.',
    addr_label: 'Adresse',
    mail_label: 'E-Mail',
    phone_label: 'Telefon',

    form_name: 'Name *',
    form_email: 'E-Mail *',
    form_company: 'Firma (optional)',
    form_phone: 'Telefon (optional)',
    form_subject: 'Betreff *',
    opt_b2b: 'Geschäftsanfrage (B2B)',
    opt_b2c: 'Privatanfrage',
    opt_other: 'Sonstiges',
    form_message: 'Nachricht *',
    form_consent: 'Ich stimme der Verarbeitung meiner Angaben zur Bearbeitung der Anfrage zu –',
    form_consent_link: 'Datenschutzerklärung',
    form_submit: 'Anfrage senden',
    form_sending: 'Wird gesendet…',
    form_success: 'Vielen Dank! Ihre Anfrage wurde versendet – wir melden uns kurzfristig.',
    form_error: 'Leider hat das nicht geklappt. Bitte schreiben Sie uns direkt an office@sefer-trading.at.',

    footer_imprint: 'Impressum',
    footer_privacy: 'Datenschutz',
    footer_rights: 'Alle Rechte vorbehalten.',
    back_home: '← Zurück zur Startseite',
  },
  en: {
    nav_about: 'About us',
    nav_products: 'Products',
    nav_contact: 'Contact',

    hero_title_1: 'Perfume & cosmetics.',
    hero_title_2: 'Traded directly.',
    hero_sub: 'Trading agency Adis Sefer in Vienna connects manufacturers, retailers and customers – with a wide range from makeup wipes to nail polish.',
    hero_cta: 'Send inquiry',

    about_label: 'ABOUT US',
    about_title: 'Your partner in beauty trading',
    about_text: 'Adis Sefer is a trading agency based in Vienna, specialising in perfumes and cosmetics. We supply wholesalers, retailers and drugstores – and are equally the first port of call for private customers with special requests.',
    feat1_title: 'Wide range',
    feat1_text: 'From fragrances to make-up, skincare and nail products – all from one source.',
    feat2_title: 'B2B & private',
    feat2_text: 'Trade terms for business clients, personal advice for end customers.',
    feat3_title: 'Based in Vienna',
    feat3_text: 'Short distances, quick answers and reliable handling across Europe.',

    prod_label: 'PRODUCTS',
    prod_title: 'What we trade',
    prod_parfum_title: 'Perfume',
    prod_parfum_text: 'Fragrances for women and men – from classics to niche.',
    prod_makeup_title: 'Make-up',
    prod_makeup_text: 'Foundation, lipstick, mascara and accessories such as makeup wipes.',
    prod_pflege_title: 'Skincare',
    prod_pflege_text: 'Skin care, cleansing and body care for every need.',
    prod_nagel_title: 'Nail products',
    prod_nagel_text: 'Nail polish, care oils and accessories in a wide range of colours.',
    prod_hint: 'Can’t find your product? Ask us – we will source it for you.',

    contact_label: 'CONTACT',
    contact_title: 'Send us your inquiry',
    contact_text: 'Whether bulk order or individual request – we will get back to you shortly.',
    addr_label: 'Address',
    mail_label: 'Email',
    phone_label: 'Phone',

    form_name: 'Name *',
    form_email: 'Email *',
    form_company: 'Company (optional)',
    form_phone: 'Phone (optional)',
    form_subject: 'Subject *',
    opt_b2b: 'Business inquiry (B2B)',
    opt_b2c: 'Private inquiry',
    opt_other: 'Other',
    form_message: 'Message *',
    form_consent: 'I consent to the processing of my details to handle this request –',
    form_consent_link: 'privacy policy',
    form_submit: 'Send inquiry',
    form_sending: 'Sending…',
    form_success: 'Thank you! Your inquiry has been sent – we will get back to you shortly.',
    form_error: 'Unfortunately that did not work. Please email us directly at office@sefer-trading.at.',

    footer_imprint: 'Imprint',
    footer_privacy: 'Privacy',
    footer_rights: 'All rights reserved.',
    back_home: '← Back to homepage',
  },
};
```

- [ ] **Step 2: Syntax prüfen**

```bash
node --check public/js/translations.js
```

Erwartet: keine Ausgabe (Exit 0).

- [ ] **Step 3: Commit**

```bash
git add public/js/translations.js
git commit -m "feat: DE/EN-Wörterbuch für alle Seitentexte"
```

---

### Task 6: One-Pager-Markup

**Files:**
- Create: `public/index.html`

- [ ] **Step 1: Markup anlegen** — `public/index.html`:

```html
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Adis Sefer – Handelsagentur für Parfum & Kosmetik, Wien</title>
  <meta name="description" content="Handelsagentur Adis Sefer in Wien: Parfums und Kosmetikartikel für Großhandel, Einzelhandel und Privatkunden. Jetzt anfragen.">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>

<header class="site-header">
  <a class="wordmark" href="/">ADIS&nbsp;SEFER</a>
  <nav class="main-nav">
    <a href="#about" data-i18n="nav_about"></a>
    <a href="#products" data-i18n="nav_products"></a>
    <a href="#contact" data-i18n="nav_contact"></a>
  </nav>
  <div class="lang-switch" role="group" aria-label="Sprache / Language">
    <button class="lang-btn" data-set-lang="de" type="button">DE</button>
    <span aria-hidden="true">|</span>
    <button class="lang-btn" data-set-lang="en" type="button">EN</button>
  </div>
</header>

<main>
  <section class="hero">
    <div class="hero-text">
      <h1>
        <span data-i18n="hero_title_1"></span><br>
        <span class="muted" data-i18n="hero_title_2"></span>
      </h1>
      <p class="hero-sub" data-i18n="hero_sub"></p>
      <a class="btn btn-primary" href="#contact" data-i18n="hero_cta"></a>
    </div>
    <div class="hero-image">
      <img src="/img/hero.jpg" alt="Weiße Magnolienblüte auf schwarzem Hintergrund" loading="eager">
    </div>
  </section>

  <section id="about" class="section">
    <p class="label" data-i18n="about_label"></p>
    <h2 data-i18n="about_title"></h2>
    <p class="section-text" data-i18n="about_text"></p>
    <div class="feature-grid">
      <div class="feature-card">
        <h3 data-i18n="feat1_title"></h3>
        <p data-i18n="feat1_text"></p>
      </div>
      <div class="feature-card">
        <h3 data-i18n="feat2_title"></h3>
        <p data-i18n="feat2_text"></p>
      </div>
      <div class="feature-card">
        <h3 data-i18n="feat3_title"></h3>
        <p data-i18n="feat3_text"></p>
      </div>
    </div>
  </section>

  <section id="products" class="section section-gray">
    <p class="label" data-i18n="prod_label"></p>
    <h2 data-i18n="prod_title"></h2>
    <div class="product-grid">
      <div class="product-card">
        <img src="/img/parfum.jpg" alt="Parfumflakon" loading="lazy">
        <h3 data-i18n="prod_parfum_title"></h3>
        <p data-i18n="prod_parfum_text"></p>
      </div>
      <div class="product-card">
        <img src="/img/makeup.jpg" alt="Make-up" loading="lazy">
        <h3 data-i18n="prod_makeup_title"></h3>
        <p data-i18n="prod_makeup_text"></p>
      </div>
      <div class="product-card">
        <img src="/img/pflege.jpg" alt="Pflegeprodukte" loading="lazy">
        <h3 data-i18n="prod_pflege_title"></h3>
        <p data-i18n="prod_pflege_text"></p>
      </div>
      <div class="product-card">
        <img src="/img/naegel.jpg" alt="Nagellack" loading="lazy">
        <h3 data-i18n="prod_nagel_title"></h3>
        <p data-i18n="prod_nagel_text"></p>
      </div>
    </div>
    <p class="product-hint" data-i18n="prod_hint"></p>
  </section>

  <section id="contact" class="section">
    <p class="label" data-i18n="contact_label"></p>
    <h2 data-i18n="contact_title"></h2>
    <p class="section-text" data-i18n="contact_text"></p>

    <div class="contact-grid">
      <form id="contact-form" novalidate>
        <div class="field-row">
          <div class="field">
            <label for="f-name" data-i18n="form_name"></label>
            <input id="f-name" name="name" type="text" required>
          </div>
          <div class="field">
            <label for="f-email" data-i18n="form_email"></label>
            <input id="f-email" name="email" type="email" required>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="f-company" data-i18n="form_company"></label>
            <input id="f-company" name="company" type="text">
          </div>
          <div class="field">
            <label for="f-phone" data-i18n="form_phone"></label>
            <input id="f-phone" name="phone" type="tel">
          </div>
        </div>
        <div class="field">
          <label for="f-subject" data-i18n="form_subject"></label>
          <select id="f-subject" name="subject" required>
            <option value="B2B" data-i18n="opt_b2b"></option>
            <option value="Privat" data-i18n="opt_b2c"></option>
            <option value="Sonstiges" data-i18n="opt_other"></option>
          </select>
        </div>
        <div class="field">
          <label for="f-message" data-i18n="form_message"></label>
          <textarea id="f-message" name="message" rows="6" required></textarea>
        </div>

        <!-- Honeypot: für Menschen unsichtbar, Bots füllen es aus -->
        <div class="hp-field" aria-hidden="true">
          <label for="f-website">Website</label>
          <input id="f-website" name="website" type="text" tabindex="-1" autocomplete="off">
        </div>

        <label class="consent">
          <input type="checkbox" name="consent" required>
          <span>
            <span data-i18n="form_consent"></span>
            <a href="/datenschutz.html" data-i18n="form_consent_link"></a>
          </span>
        </label>

        <button class="btn btn-primary" type="submit" data-i18n="form_submit"></button>
        <p id="form-status" class="form-status" role="status" aria-live="polite"></p>
      </form>

      <aside class="contact-info">
        <div class="info-block">
          <p class="label" data-i18n="addr_label"></p>
          <p>Adis Sefer<br>Mellergasse 4<br>1230 Wien<br>Österreich / Austria</p>
        </div>
        <div class="info-block">
          <p class="label" data-i18n="mail_label"></p>
          <p><a href="mailto:office@sefer-trading.at">office@sefer-trading.at</a></p>
        </div>
        <div class="info-block">
          <p class="label" data-i18n="phone_label"></p>
          <p>[+43&nbsp;…&nbsp;Telefonnummer eintragen]</p>
        </div>
      </aside>
    </div>
  </section>
</main>

<footer class="site-footer">
  <span class="wordmark">ADIS&nbsp;SEFER</span>
  <nav>
    <a href="/impressum.html" data-i18n="footer_imprint"></a>
    <a href="/datenschutz.html" data-i18n="footer_privacy"></a>
  </nav>
  <p>© 2026 Adis Sefer. <span data-i18n="footer_rights"></span></p>
</footer>

<script src="/js/translations.js"></script>
<script src="/js/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: Auslieferung prüfen**

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x PORT=3100 node server.js &
sleep 1
curl -s http://localhost:3100/ | grep -c 'data-i18n'
kill %1
```

Erwartet: eine Zahl > 40 (alle übersetzbaren Elemente vorhanden). Hinweis: Texte sind im Quelltext leer, bis `main.js` (Task 8) sie füllt — das ist hier erwartet.

- [ ] **Step 3: Commit**

```bash
git add public/index.html
git commit -m "feat: One-Pager-Markup mit Formular, Honeypot und i18n-Attributen"
```

---

### Task 7: Stylesheet

**Files:**
- Create: `public/css/styles.css`

- [ ] **Step 1: Stylesheet anlegen** — `public/css/styles.css`:

```css
/* Adis Sefer — Stil B: weiß, schwarze fette Typografie, hellgraue Akzente */

:root {
  --black: #0d0d0d;
  --white: #ffffff;
  --gray-bg: #f2f2f2;
  --gray-text: #8a8a8a;
  --gray-line: #e2e2e2;
  --max-width: 1100px;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html {
  scroll-behavior: smooth;
  scroll-padding-top: 80px; /* fixierter Header */
}

body {
  font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
  color: var(--black);
  background: var(--white);
  line-height: 1.6;
}

img { display: block; max-width: 100%; }

/* Fotos in Graustufen halten den monochromen Look — Filterzeile entfernen,
   sobald eigene, farblich passende Fotos eingesetzt werden. */
.hero-image img, .product-card img { filter: grayscale(1); }

h1, h2, h3 { font-weight: 800; line-height: 1.15; }
h1 { font-size: clamp(2.2rem, 5.5vw, 3.8rem); }
h2 { font-size: clamp(1.6rem, 3.5vw, 2.4rem); margin-bottom: 0.5em; }
h3 { font-size: 1.1rem; margin-bottom: 0.3em; }

.muted { color: var(--gray-text); }

.label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--gray-text);
  margin-bottom: 0.6em;
}

/* ---------- Header ---------- */

.site-header {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 5vw;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(6px);
  border-bottom: 1px solid var(--gray-line);
}

.wordmark {
  font-weight: 800;
  letter-spacing: 3px;
  text-decoration: none;
  color: var(--black);
}

.main-nav { display: flex; gap: 1.5rem; }

.main-nav a {
  text-decoration: none;
  color: var(--black);
  font-weight: 600;
  font-size: 0.95rem;
}

.main-nav a:hover { color: var(--gray-text); }

.lang-switch { display: flex; align-items: center; gap: 0.4rem; color: var(--gray-line); }

.lang-btn {
  border: none;
  background: none;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--gray-text);
  cursor: pointer;
  padding: 0.2rem 0.3rem;
}

.lang-btn.active { color: var(--black); text-decoration: underline; text-underline-offset: 4px; }

/* ---------- Hero ---------- */

.hero {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 3rem;
  align-items: center;
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 9.5rem 5vw 5rem;
}

.hero-sub { color: var(--gray-text); margin: 1.2rem 0 2rem; max-width: 34rem; }

.hero-image img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
}

/* ---------- Buttons ---------- */

.btn {
  display: inline-block;
  border: none;
  border-radius: 4px;
  padding: 0.85rem 1.8rem;
  font: inherit;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.btn-primary { background: var(--black); color: var(--white); }
.btn-primary:hover { background: #333; }
.btn-primary:disabled { background: var(--gray-text); cursor: wait; }

/* ---------- Sektionen ---------- */

.section {
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 4.5rem 5vw;
}

.section-gray {
  max-width: none;
  background: var(--gray-bg);
}

.section-gray > * { max-width: var(--max-width); margin-left: auto; margin-right: auto; }
.section-gray > h2, .section-gray > .label, .section-gray > .product-hint { padding: 0; }

.section-text { color: var(--gray-text); max-width: 44rem; margin-bottom: 2.5rem; }

/* ---------- Über uns ---------- */

.feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.2rem;
}

.feature-card {
  background: var(--gray-bg);
  border-radius: 8px;
  padding: 1.6rem;
}

.feature-card p { color: var(--gray-text); font-size: 0.95rem; }

/* ---------- Sortiment ---------- */

.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.2rem;
  margin-top: 2rem;
}

.product-card {
  background: var(--white);
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--gray-line);
}

.product-card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
.product-card h3 { padding: 1rem 1.2rem 0; }
.product-card p { padding: 0 1.2rem 1.2rem; color: var(--gray-text); font-size: 0.95rem; }

.product-hint { margin-top: 2rem; font-weight: 600; }

/* ---------- Kontakt ---------- */

.contact-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 3rem;
  align-items: start;
}

.field { display: flex; flex-direction: column; margin-bottom: 1.1rem; }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }

.field label {
  font-size: 0.85rem;
  font-weight: 700;
  margin-bottom: 0.35rem;
}

.field input, .field select, .field textarea {
  font: inherit;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--gray-line);
  border-radius: 4px;
  background: var(--white);
}

.field input:focus, .field select:focus, .field textarea:focus {
  outline: 2px solid var(--black);
  outline-offset: -1px;
}

/* Honeypot: aus dem Sichtbereich geschoben, nicht display:none (manche Bots prüfen das) */
.hp-field {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.consent {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  font-size: 0.85rem;
  color: var(--gray-text);
  margin: 0.4rem 0 1.4rem;
}

.consent input { margin-top: 0.25rem; }
.consent a { color: var(--black); }

.form-status { margin-top: 1rem; font-weight: 600; min-height: 1.5em; }
.form-status.success { color: #1a7f37; }
.form-status.error { color: #b42318; }

.contact-info { background: var(--gray-bg); border-radius: 8px; padding: 1.8rem; }
.info-block { margin-bottom: 1.5rem; }
.info-block:last-child { margin-bottom: 0; }
.info-block a { color: var(--black); }

/* ---------- Footer ---------- */

.site-footer {
  border-top: 1px solid var(--gray-line);
  padding: 2.5rem 5vw;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: var(--gray-text);
  font-size: 0.9rem;
}

.site-footer nav { display: flex; gap: 1.5rem; }
.site-footer a { color: var(--black); text-decoration: none; font-weight: 600; }
.site-footer a:hover { color: var(--gray-text); }

/* ---------- Unterseiten (Impressum / Datenschutz) ---------- */

.legal-page { max-width: 760px; margin: 0 auto; padding: 8rem 5vw 4rem; }
.legal-page h1 { font-size: 2rem; margin-bottom: 1.5rem; }
.legal-page h2 { font-size: 1.2rem; margin-top: 2rem; }
.legal-page p, .legal-page li { color: #444; }
.legal-page ul { padding-left: 1.2rem; }
.back-link { display: inline-block; margin-bottom: 2rem; color: var(--black); font-weight: 600; text-decoration: none; }

/* ---------- Responsiv ---------- */

@media (max-width: 800px) {
  .main-nav { display: none; } /* One-Pager: Scrollen ersetzt Navigation auf Mobil */
  .hero { grid-template-columns: 1fr; padding-top: 7.5rem; }
  .contact-grid { grid-template-columns: 1fr; }
  .field-row { grid-template-columns: 1fr; gap: 0; }
}
```

- [ ] **Step 2: Sichtprüfung**

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x PORT=3100 node server.js &
sleep 1
curl -s -o /dev/null -w "%{http_code}" http://localhost:3100/css/styles.css
kill %1
```

Erwartet: `200`. (Optische Kontrolle folgt gesammelt in Task 10.)

- [ ] **Step 3: Commit**

```bash
git add public/css/styles.css
git commit -m "feat: responsives Stylesheet (weiß/schwarz/hellgrau)"
```

---

### Task 8: Frontend-Logik (Sprachumschalter + Formular)

**Files:**
- Create: `public/js/main.js`

- [ ] **Step 1: Skript anlegen** — `public/js/main.js`:

```js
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
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.dataset.setLang));
  });

  applyLanguage(currentLang());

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
      const res = await fetch('/api/contact', {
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
```

- [ ] **Step 2: Syntax prüfen**

```bash
node --check public/js/main.js
```

Erwartet: keine Ausgabe (Exit 0).

- [ ] **Step 3: Commit**

```bash
git add public/js/main.js
git commit -m "feat: Sprachumschalter und Formular-Versand ohne Neuladen"
```

---

### Task 9: Impressum und Datenschutzerklärung

**Files:**
- Create: `public/impressum.html`
- Create: `public/datenschutz.html`

Lange Rechtstexte liegen als komplette Sprachblöcke (`data-lang="de"` / `data-lang="en"`) vor; `main.js` blendet den passenden ein. Platzhalter in eckigen Klammern füllt der Auftraggeber vor Livegang aus.

- [ ] **Step 1: Impressum anlegen** — `public/impressum.html`:

```html
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Impressum – Adis Sefer</title>
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>

<header class="site-header">
  <a class="wordmark" href="/">ADIS&nbsp;SEFER</a>
  <div class="lang-switch" role="group" aria-label="Sprache / Language">
    <button class="lang-btn" data-set-lang="de" type="button">DE</button>
    <span aria-hidden="true">|</span>
    <button class="lang-btn" data-set-lang="en" type="button">EN</button>
  </div>
</header>

<main class="legal-page">
  <a class="back-link" href="/" data-i18n="back_home"></a>

  <div data-lang="de">
    <h1>Impressum</h1>
    <p>Angaben gemäß § 5 ECG, § 14 UGB und § 63 GewO.</p>

    <h2>Medieninhaber und Diensteanbieter</h2>
    <p>
      Adis Sefer – Handelsagentur<br>
      Mellergasse 4<br>
      1230 Wien, Österreich<br>
      E-Mail: <a href="mailto:office@sefer-trading.at">office@sefer-trading.at</a><br>
      Telefon: [+43 … Telefonnummer eintragen]
    </p>

    <h2>Unternehmensgegenstand</h2>
    <p>Handelsagentur – Handel mit Parfums und Kosmetikartikeln.</p>

    <h2>Gewerbe- und Registerangaben</h2>
    <ul>
      <li>GISA-Zahl: [GISA-Zahl eintragen]</li>
      <li>UID-Nummer: [UID eintragen, falls vorhanden]</li>
      <li>Mitglied der Wirtschaftskammer Österreich (WKÖ), Fachgruppe Handelsagenten</li>
      <li>Gewerbebehörde: Magistratisches Bezirksamt für den 23. Bezirk, Wien</li>
      <li>Anwendbare Rechtsvorschriften: Gewerbeordnung 1994, <a href="https://www.ris.bka.gv.at" rel="noopener">www.ris.bka.gv.at</a></li>
    </ul>

    <h2>Online-Streitbeilegung</h2>
    <p>Verbraucher haben die Möglichkeit, Beschwerden an die Online-Streitbeilegungsplattform der EU zu richten: <a href="https://ec.europa.eu/odr" rel="noopener">ec.europa.eu/odr</a>. Sie können Beschwerden auch an die oben angegebene E-Mail-Adresse richten.</p>

    <h2>Haftungshinweis</h2>
    <p>Trotz sorgfältiger inhaltlicher Kontrolle übernehmen wir keine Haftung für die Inhalte externer Links. Für den Inhalt der verlinkten Seiten sind ausschließlich deren Betreiber verantwortlich.</p>
  </div>

  <div data-lang="en" hidden>
    <h1>Imprint</h1>
    <p>Information pursuant to § 5 ECG, § 14 UGB and § 63 GewO (Austria).</p>

    <h2>Media owner and service provider</h2>
    <p>
      Adis Sefer – Trading Agency<br>
      Mellergasse 4<br>
      1230 Vienna, Austria<br>
      Email: <a href="mailto:office@sefer-trading.at">office@sefer-trading.at</a><br>
      Phone: [+43 … add phone number]
    </p>

    <h2>Business purpose</h2>
    <p>Trading agency – trade in perfumes and cosmetic products.</p>

    <h2>Trade and register details</h2>
    <ul>
      <li>GISA number: [add GISA number]</li>
      <li>VAT ID: [add VAT ID if available]</li>
      <li>Member of the Austrian Economic Chamber (WKÖ), commercial agents section</li>
      <li>Trade authority: Municipal District Office for the 23rd District, Vienna</li>
      <li>Applicable regulations: Austrian Trade Act (GewO 1994), <a href="https://www.ris.bka.gv.at" rel="noopener">www.ris.bka.gv.at</a></li>
    </ul>

    <h2>Online dispute resolution</h2>
    <p>Consumers may submit complaints to the EU online dispute resolution platform: <a href="https://ec.europa.eu/odr" rel="noopener">ec.europa.eu/odr</a>. You may also send complaints to the email address above.</p>

    <h2>Liability note</h2>
    <p>Despite careful control of content, we assume no liability for the content of external links. The operators of linked pages are solely responsible for their content.</p>
  </div>
</main>

<script src="/js/translations.js"></script>
<script src="/js/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: Datenschutzerklärung anlegen** — `public/datenschutz.html`:

```html
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Datenschutzerklärung – Adis Sefer</title>
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>

<header class="site-header">
  <a class="wordmark" href="/">ADIS&nbsp;SEFER</a>
  <div class="lang-switch" role="group" aria-label="Sprache / Language">
    <button class="lang-btn" data-set-lang="de" type="button">DE</button>
    <span aria-hidden="true">|</span>
    <button class="lang-btn" data-set-lang="en" type="button">EN</button>
  </div>
</header>

<main class="legal-page">
  <a class="back-link" href="/" data-i18n="back_home"></a>

  <div data-lang="de">
    <h1>Datenschutzerklärung</h1>
    <p>Der Schutz Ihrer personenbezogenen Daten ist uns wichtig. Wir verarbeiten Ihre Daten ausschließlich auf Grundlage der gesetzlichen Bestimmungen (DSGVO, TKG 2021).</p>

    <h2>Verantwortlicher</h2>
    <p>
      Adis Sefer – Handelsagentur<br>
      Mellergasse 4, 1230 Wien, Österreich<br>
      E-Mail: <a href="mailto:office@sefer-trading.at">office@sefer-trading.at</a>
    </p>

    <h2>Kontaktformular</h2>
    <p>Wenn Sie uns über das Kontaktformular eine Anfrage senden, verarbeiten wir die von Ihnen angegebenen Daten (Name, E-Mail-Adresse, optional Firma und Telefonnummer, Betreff, Nachricht) ausschließlich zur Bearbeitung Ihrer Anfrage und für Anschlussfragen.</p>
    <ul>
      <li><strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. a DSGVO (Einwilligung) sowie Art. 6 Abs. 1 lit. b DSGVO (vorvertragliche Maßnahmen).</li>
      <li><strong>Übermittlung:</strong> Ihre Angaben werden per E-Mail an unser Postfach office@sefer-trading.at zugestellt. Eine Weitergabe an Dritte erfolgt nicht.</li>
      <li><strong>Speicherdauer:</strong> Anfragen werden gelöscht, sobald sie abschließend bearbeitet sind und keine gesetzlichen Aufbewahrungspflichten entgegenstehen.</li>
    </ul>

    <h2>Server-Logdaten</h2>
    <p>Beim Aufruf der Webseite verarbeitet der Hosting-Anbieter technisch notwendige Daten (z.B. IP-Adresse, Zeitpunkt des Zugriffs) zur Sicherstellung des Betriebs (Art. 6 Abs. 1 lit. f DSGVO). [Hosting-Anbieter eintragen, sobald festgelegt.]</p>

    <h2>Cookies und Tracking</h2>
    <p>Diese Webseite verwendet keine Tracking-Cookies und keine Analysedienste. Lediglich Ihre Sprachauswahl (DE/EN) wird lokal in Ihrem Browser gespeichert (localStorage); diese Information verlässt Ihr Gerät nicht.</p>

    <h2>Ihre Rechte</h2>
    <p>Ihnen stehen die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerruf erteilter Einwilligungen zu. Wenden Sie sich dazu an office@sefer-trading.at. Außerdem können Sie sich bei der österreichischen Datenschutzbehörde (<a href="https://www.dsb.gv.at" rel="noopener">www.dsb.gv.at</a>) beschweren.</p>
  </div>

  <div data-lang="en" hidden>
    <h1>Privacy Policy</h1>
    <p>The protection of your personal data is important to us. We process your data exclusively on the basis of statutory provisions (GDPR, Austrian TKG 2021).</p>

    <h2>Controller</h2>
    <p>
      Adis Sefer – Trading Agency<br>
      Mellergasse 4, 1230 Vienna, Austria<br>
      Email: <a href="mailto:office@sefer-trading.at">office@sefer-trading.at</a>
    </p>

    <h2>Contact form</h2>
    <p>If you send us an inquiry via the contact form, we process the data you provide (name, email address, optionally company and phone number, subject, message) solely to handle your inquiry and for follow-up questions.</p>
    <ul>
      <li><strong>Legal basis:</strong> Art. 6 (1) (a) GDPR (consent) and Art. 6 (1) (b) GDPR (pre-contractual measures).</li>
      <li><strong>Transmission:</strong> Your details are delivered by email to our mailbox office@sefer-trading.at. They are not shared with third parties.</li>
      <li><strong>Retention:</strong> Inquiries are deleted once fully processed, unless statutory retention obligations require otherwise.</li>
    </ul>

    <h2>Server log data</h2>
    <p>When you visit this website, the hosting provider processes technically necessary data (e.g. IP address, time of access) to ensure operation (Art. 6 (1) (f) GDPR). [Add hosting provider once determined.]</p>

    <h2>Cookies and tracking</h2>
    <p>This website uses no tracking cookies and no analytics services. Only your language selection (DE/EN) is stored locally in your browser (localStorage); this information never leaves your device.</p>

    <h2>Your rights</h2>
    <p>You have the right to access, rectification, erasure, restriction, data portability and withdrawal of consent. Please contact office@sefer-trading.at. You may also lodge a complaint with the Austrian Data Protection Authority (<a href="https://www.dsb.gv.at" rel="noopener">www.dsb.gv.at</a>).</p>
  </div>
</main>

<script src="/js/translations.js"></script>
<script src="/js/main.js"></script>
</body>
</html>
```

- [ ] **Step 3: Auslieferung prüfen**

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x PORT=3100 node server.js &
sleep 1
curl -s -o /dev/null -w "impressum: %{http_code}\n" http://localhost:3100/impressum.html
curl -s -o /dev/null -w "datenschutz: %{http_code}\n" http://localhost:3100/datenschutz.html
kill %1
```

Erwartet: zweimal `200`.

- [ ] **Step 4: Commit**

```bash
git add public/impressum.html public/datenschutz.html
git commit -m "feat: Impressum (ECG) und Datenschutzerklärung (DSGVO), DE/EN"
```

---

### Task 10: README und Endabnahme

**Files:**
- Create: `README.md`

- [ ] **Step 1: README anlegen** — `README.md`:

```markdown
# Adis Sefer – Webseite

Zweisprachiger One-Pager (DE/EN) der Handelsagentur Adis Sefer (Parfum & Kosmetik, Wien)
mit Kontaktformular. Anfragen gehen per E-Mail an office@sefer-trading.at.

## Lokal starten

```bash
npm install
cp .env.example .env   # SMTP-Zugangsdaten eintragen
npm start              # http://localhost:3000
```

Ohne gültige SMTP-Daten läuft die Seite trotzdem; nur der Formularversand schlägt fehl.

## Tests

```bash
npm test
```

## Konfiguration (.env)

| Variable | Bedeutung |
|---|---|
| SMTP_HOST / SMTP_PORT | Postausgangsserver des Mail-Hostings |
| SMTP_SECURE | `true` bei Port 465, sonst `false` |
| SMTP_USER / SMTP_PASS | Zugangsdaten des Postfachs |
| MAIL_FROM | Absenderadresse (meist = SMTP_USER) |
| MAIL_TO | Empfänger der Anfragen (office@sefer-trading.at) |
| PORT | HTTP-Port des Servers |

## Vor dem Livegang ausfüllen

- Telefonnummer: `public/index.html` (Kontakt) und `public/impressum.html`
- GISA-Zahl und ggf. UID: `public/impressum.html`
- Hosting-Anbieter: `public/datenschutz.html` (Server-Logdaten)
- Fotos in `public/img/` bei Bedarf durch eigene ersetzen (gleiche Dateinamen);
  Graustufen-Filter bei Bedarf in `public/css/styles.css` entfernen (Suche: `grayscale`)
- Impressum/Datenschutz rechtlich prüfen lassen (Texte sind Vorlagen, keine Rechtsberatung)

## Deployment

Beliebiges Node.js-Hosting: Repo deployen, `.env` setzen, `npm install && npm start`.
Danach einmal eine echte Testanfrage über das Formular senden und den Eingang
im Postfach prüfen (Reply-To muss die Absenderadresse des Kunden sein).
```

- [ ] **Step 2: Gesamte Testsuite**

```bash
npm test
```

Erwartet: `pass 8`, `fail 0`.

- [ ] **Step 3: Manuelle Abnahme im Browser**

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x PORT=3100 node server.js
```

Im Browser http://localhost:3100 öffnen und prüfen:

1. Seite lädt mit deutschen Texten; Umschalter EN wechselt alle Texte sofort; Reload behält EN (localStorage)
2. Navigation scrollt sanft zu Über uns / Sortiment / Kontakt; „Jetzt anfragen" springt zum Formular
3. Alle 5 Fotos laden (Hero + 4 Sortiment-Karten, Graustufen)
4. Formular: Absenden mit leeren Pflichtfeldern → Browser-Validierung greift; ohne Checkbox → blockiert
5. Formular vollständig ausfüllen und absenden → ohne SMTP erscheint die rote Fehlermeldung mit Ausweich-Mailadresse (erwartet); Button war währenddessen auf „Wird gesendet…"
6. Impressum- und Datenschutz-Links im Footer funktionieren, Sprachumschalter wirkt auch dort, „Zurück zur Startseite" führt nach `/`
7. Fenster auf < 800px verkleinern (oder DevTools-Gerätemodus): einspaltige Darstellung, kein horizontales Scrollen

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: README mit Setup-, Konfigurations- und Livegang-Checkliste"
```

---

## Bewusst nicht enthalten (YAGNI, laut Spec)

Keine Datenbank, kein Captcha, kein Newsletter, kein Shop, kein CMS, keine weiteren Sprachen.
