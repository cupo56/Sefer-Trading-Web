# Design: Webseite Handelsagentur Adis Sefer

**Datum:** 2026-06-12
**Status:** Vom Auftraggeber freigegeben (Brainstorming-Session)

## Ziel

Professionelle, responsive Webseite für die Handelsagentur Adis Sefer (Wien) als
digitale Visitenkarte mit Lead-Generierung. Interessenten (B2B und B2C) senden
über ein Kontaktformular Anfragen, die per E-Mail an die Agentur gehen.

## Rahmendaten

- **Branche:** Handel mit Parfums und Kosmetikartikeln (von Schminktüchern bis Nagellack)
- **Zielgruppe:** Geschäftskunden (Großhandel, Einzelhandel, Drogerien) und Endkunden
- **Sprachen:** Deutsch (Standard) und Englisch, Umschalter ohne Neuladen
- **Anschrift:** Mellergasse 4, 1230 Wien, Österreich
- **Anfragen-Postfach:** office@sefer-trading.at
- **Telefon:** Platzhalter, wird vom Auftraggeber ergänzt
- **Assets:** Keine vorhanden. Texte werden geschrieben (DE/EN), Logo als
  typografische Wortmarke „ADIS SEFER", Fotos als austauschbare Unsplash-Stockfotos.

## Gestaltung

Gewählte Richtung: **„Modern & Kraftvoll", helle Umsetzung** (Variante B aus dem
visuellen Brainstorming):

- Weißer Hintergrund, schwarze fette Typografie (Sans-Serif), hellgraue Flächen
  (`#f2f2f2`) als Akzente, Sekundärtexte in Grau (`#8a8a8a`)
- Schwarze Buttons mit weißer Schrift, leicht gerundete Ecken
- Responsiv: Mobile-first, geprüft für Handy/Tablet/Desktop

## Seitenstruktur (One-Pager)

1. **Header (fixiert):** Wortmarke, Navigation (Über uns · Sortiment · Kontakt),
   Sprachumschalter DE | EN
2. **Hero:** Großes Stockfoto, Headline „Parfum & Kosmetik. Direkt gehandelt."
   (EN-Pendant), ein Satz Untertitel, Button „Jetzt anfragen" → scrollt zum Formular
3. **Über uns:** Kurzprofil der Agentur, drei Vertrauens-Punkte als Icon-Karten
   (breites Sortiment, B2B & B2C, Sitz in Wien)
4. **Sortiment:** Vier Kategorie-Karten mit Foto und je einem Satz:
   Parfum · Make-up · Pflege · Nagelprodukte. Abschlusszeile:
   „Ihr Produkt nicht dabei? Fragen Sie uns an."
5. **Kontakt:** Formular plus Kontaktdaten-Spalte (Adresse, E-Mail, Telefon-Platzhalter)
6. **Footer:** Wortmarke, Links zu Impressum und Datenschutz, Copyright

Impressum und Datenschutzerklärung sind eigene Unterseiten, ebenfalls zweisprachig.

## Kontaktformular

**Felder:**

| Feld | Pflicht |
|---|---|
| Name | ja |
| E-Mail | ja |
| Firma | nein |
| Telefon | nein |
| Betreff-Auswahl: Geschäftsanfrage (B2B) / Privatanfrage / Sonstiges | ja (Vorauswahl möglich) |
| Nachricht | ja |
| DSGVO-Zustimmung (Checkbox, Link zur Datenschutzerklärung) | ja |

**Verhalten:**

- Absenden per `fetch` ohne Neuladen; Button-Zustand „Wird gesendet…"
- Erfolgsmeldung im Formularbereich; bei Fehler verständliche Meldung mit dem
  Hinweis, direkt an office@sefer-trading.at zu mailen
- Validierung im Browser **und** auf dem Server (Pflichtfelder, E-Mail-Format)

**Spam-Schutz:**

- Unsichtbares Honeypot-Feld: ist es gefüllt, wird die Anfrage verworfen
  (Antwort nach außen wie Erfolg)
- Rate-Limiting auf dem Endpunkt (wenige Anfragen pro Minute pro IP)
- Bewusst kein Captcha (Hürde kostet Leads)

## Technische Architektur

Gewählter Ansatz: **Vanilla One-Pager + Express** (kein Build-Schritt, ein
Deployment, läuft auf jedem Node.js-Hosting). Keine Datenbank in v1; Anfragen
gehen ausschließlich per E-Mail raus. Späterer Ausbau (DB-Speicherung,
Framework-Umstieg) bleibt möglich.

### Projektstruktur

```
server.js              → Express: statische Auslieferung + POST /api/contact
public/
  index.html           → One-Pager
  impressum.html       → Impressum
  datenschutz.html     → Datenschutzerklärung
  css/styles.css       → Stil, responsiv
  js/main.js           → Sprachumschalter, Smooth-Scroll, Formular-Versand
  js/translations.js   → alle Texte DE/EN als Wörterbuch
  img/                 → Stockfotos, klar benannt (hero.jpg, parfum.jpg, …)
.env.example           → Vorlage: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
                         MAIL_TO, PORT
package.json           → express, nodemailer, dotenv, express-rate-limit
```

### E-Mail-Versand

- `POST /api/contact` validiert, prüft Honeypot, versendet per Nodemailer (SMTP)
- Empfänger: `MAIL_TO` (office@sefer-trading.at)
- `Reply-To` = E-Mail des Anfragenden → direktes Antworten aus dem Postfach
- SMTP-Zugangsdaten ausschließlich über `.env` (nicht im Git); `.env.example`
  dokumentiert alle Variablen

### Zweisprachigkeit

- Wörterbuch in `translations.js`, Elemente mit `data-i18n`-Attributen
- Umschalter wechselt sofort, Wahl wird in `localStorage` gemerkt
- Standardsprache Deutsch; `<html lang>` wird mitgeführt

## Rechtliches

- **Impressum** nach österreichischem ECG: Firmenname, Anschrift, E-Mail;
  Platzhalter für GISA-Zahl/UID, die der Auftraggeber ergänzt
- **Datenschutzerklärung** (DSGVO): erklärt Verarbeitung der Formulardaten
  (Zweck, Rechtsgrundlage, keine Weitergabe, Speicherdauer)
- Hinweis: Texte sind Vorlagen, keine Rechtsberatung — finale Prüfung durch den
  Auftraggeber/Anwalt

## Fehlerbehandlung

- Server antwortet mit klaren Statuscodes (400 Validierung, 429 Rate-Limit,
  500 Versandfehler); das Frontend übersetzt sie in verständliche Meldungen
- SMTP-Ausfall: Nutzer sieht Fehlermeldung mit direkter E-Mail-Adresse als
  Ausweichweg; Server loggt den Fehler

## Tests

- Automatisierte Tests für `POST /api/contact` (Node-Testrunner + Supertest,
  Nodemailer gemockt): Pflichtfelder fehlen → 400, ungültige E-Mail → 400,
  Honeypot gefüllt → verworfen, gültige Anfrage → Versand mit korrekten Feldern
- Realer SMTP-Versand wird beim Deployment einmal manuell verifiziert
- Responsive Darstellung wird manuell im Browser geprüft (Handy/Tablet/Desktop)

## Bewusst nicht in v1 (YAGNI)

- Keine Datenbank-Anbindung (vorhandene DB bleibt ungenutzt, bis Bedarf entsteht)
- Kein Captcha, kein Newsletter, kein Shop/Katalog, kein CMS
- Keine weiteren Sprachen über DE/EN hinaus
