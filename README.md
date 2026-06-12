# Adis Sefer – Webseite

Zweisprachiger One-Pager (DE/EN) der Handelsagentur Adis Sefer (Parfum & Kosmetik, Wien)
mit Kontaktformular. Anfragen gehen per E-Mail an office@sefer-trading.at.

## Lokal starten

```bash
npm install
cp .env.example .env   # SMTP-Zugangsdaten eintragen
npm start              # http://localhost:3000
```

Der Server prüft die Mail-Konfiguration beim Start und bricht mit einer klaren
Fehlermeldung ab, wenn Variablen fehlen (fail fast). Zum Ausprobieren ohne echte
SMTP-Daten genügen Dummy-Werte:

```bash
SMTP_HOST=x SMTP_USER=x SMTP_PASS=x MAIL_TO=x npm start
```

Die Seite läuft dann vollständig; nur der echte Formularversand schlägt fehl.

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

## Deployment

Beliebiges Node.js-Hosting: Repo deployen, `.env` setzen, `npm install && npm start`.

**Hinter einem Reverse-Proxy** (bei Hosting-Anbietern der Normalfall) in `server.js`
vor `app.listen` die Proxy-Stufe setzen, damit das Rate-Limit pro Besucher-IP greift
statt pro Proxy:

```js
app.set('trust proxy', 1); // Anzahl der Proxy-Stufen des Hostings
```

Danach einmal eine echte Testanfrage über das Formular senden und den Eingang
im Postfach prüfen (Reply-To muss die Absenderadresse des Kunden sein).
