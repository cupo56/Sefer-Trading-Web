# Design: Lead-Generierung für die Adis-Sefer-Webseite

**Datum:** 2026-06-12
**Branch:** improvements
**Status:** Vom Auftraggeber freigegeben (alle vier Teile)

## Ziel

Die Webseite soll mehr qualifizierte Anfragen (Leads) erzeugen. Primäre Zielgruppe
ist B2B (Großhandel und Einzelhändler für Parfum/Kosmetik). Besucher kommen
überwiegend über E-Mail-Verkehr, Messen und Visitenkarten — also von Leuten, die
Adis bereits kennen — plus etwas Google-Suche. Die Seite muss daher vor allem
Vertrauen bestätigen und die Kontaktaufnahme so leicht wie möglich machen.

Gewählt wurde „Option B — Vertrauens-Paket" (Quick Wins + Vertrauens-Inhalte +
SEO-Grundlagen). Ein Lead-Magnet (Sortimentsliste gegen E-Mail) wurde bewusst
zurückgestellt, bis mehr organischer Traffic vorhanden ist.

## Teil 1: Google Maps (Zwei-Klick, DSGVO-konform)

Kunden kommen teils zur Adresse (Mellergasse 4, 1230 Wien), teils fährt Adis zu
ihnen — eine Karte ist also echt nützlich, nicht nur Deko.

- Im Kontaktbereich (`index.html`, Aside `contact-info`) unter dem Adress-Block
  ein neuer Karten-Block.
- Vor der Zustimmung: neutrale, per CSS gestaltete Platzhalterfläche mit
  Pin-Symbol und Adresse. **Kein Google-Bildmaterial als Vorschau** (vermeidet
  Lizenz-/Markenfragen, analog zur Unsplash-Markenfalle bei den Produktbildern).
- Button „Karte laden" + ein Satz Hinweis, dass beim Laden Daten an Google
  übertragen werden. Erst nach Klick wird das iframe
  `https://www.google.com/maps?q=Mellergasse+4,+1230+Wien&output=embed`
  ins DOM eingefügt. Die Zustimmung gilt nur für den Seitenaufruf und wird
  nicht gespeichert (kein Cookie, keine Einwilligungsverwaltung nötig).
- Darunter ein Link „Route planen" auf
  `https://www.google.com/maps/dir/?api=1&destination=Mellergasse+4,+1230+Wien`
  (neuer Tab). Ein reiner Link überträgt beim Seitenbesuch keine Daten und ist
  DSGVO-unkritisch.
- `datenschutz.html` bekommt einen neuen Abschnitt „Google Maps" (DE und EN):
  Anbieter Google Ireland Ltd., Datenübertragung erst nach aktivem Klick,
  Rechtsgrundlage Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).
- Umsetzung: kleiner JS-Block in `public/js/main.js`, Texte als i18n-Keys in
  `public/js/translations.js`, Styles in `public/css/styles.css`.

## Teil 2: WhatsApp-Kontakt + Antwortzeit-Versprechen

- Neuer Info-Block im Kontakt-Aside: WhatsApp mit Click-to-Chat-Link
  `https://wa.me/4369911970865?text=<vorausgefüllter Anfragetext>` (Text je
  Sprache aus dem Wörterbuch). Ein reiner Link ist DSGVO-unkritisch; ein eigener
  Datenschutz-Abschnitt ist nicht nötig.
- Beim Kontaktformular eine Zeile „Wir antworten in der Regel innerhalb von
  24 Stunden" (DE/EN) — senkt die Hemmschwelle für die erste Anfrage.

## Teil 3: „Über Adis" + Referenzen

- Die bestehende `#about`-Sektion wird um eine persönliche Vorstellung
  erweitert: Foto von Adis + 2–3 Sätze (Name, Rolle, seit wann im Geschäft).
  Bei einer Handelsagentur kauft man der Person — Besucher von Messen und aus
  E-Mails sollen das Gesicht wiedererkennen.
- Bis das echte Foto vorliegt: Platzhalterbild; das Nachliefern kommt als Punkt
  in die Livegang-Checkliste im README.
- Neue Sektion „Partner & Referenzen" zwischen Produkten und Kontakt:
  textbasierte Nennung von Kunden/Partnern, optional mit kurzem Zitat
  („Zusammenarbeit seit …"). **Keine Logos** (Markenrechte). Inhalte als klar
  markierte Platzhalter, die Adis mit echten Namen füllt (README-Checkliste).
- Alle neuen Texte über das bestehende `data-i18n`-System (DE/EN).

## Teil 4: SEO & Teilen-Vorschau

Im `<head>` von `index.html`:

- JSON-LD `LocalBusiness`: Name, Adresse, Telefon, E-Mail, URL,
  Geo-Koordinaten der Mellergasse 4.
- Open-Graph- und Twitter-Card-Tags (`og:title`, `og:description`, `og:image`,
  `og:url`, `og:locale`), damit der Link in WhatsApp und E-Mail-Programmen mit
  Bild und Beschreibung erscheint — wichtig, weil die URL hauptsächlich per
  E-Mail und Visitenkarte weitergegeben wird. `og:image` nutzt vorerst
  `hero.jpg` mit absoluter URL.
- Canonical-Tag.
- Neue Dateien `public/sitemap.xml` und `public/robots.txt`.
- **Kein hreflang:** Der Sprachumschalter ist rein clientseitig (localStorage),
  es gibt keine getrennten URLs pro Sprache — hreflang wäre falsch.
- Angenommene Domain: `https://sefer-trading.at` (aus der E-Mail-Adresse
  abgeleitet). Prüfung vor Livegang kommt in die README-Checkliste.

## Außerhalb der Webseite (nicht Teil dieser Umsetzung)

Ein Google Business Profile (kostenloser Eintrag bei Google Maps/Suche) ist der
größte einzelne Hebel für lokale B2B-Sichtbarkeit. Das muss Adis selbst anlegen;
die Seite ist durch JSON-LD und konsistente Adressdaten (NAP) darauf vorbereitet.
Hinweis dazu kommt in die README-Checkliste.

## Fehlerbehandlung

- Karten-iframe: Wenn Google nicht erreichbar ist, zeigt das iframe selbst den
  Fehler; der „Route planen"-Link funktioniert unabhängig davon.
- Alle neuen Features sind statisch bzw. rein clientseitig — das bestehende
  Formular-Backend (`app.js`, `lib/`) bleibt unverändert.

## Tests

- Bestehende Backend-Tests (`test/contact.test.js`, `test/mailer.test.js`)
  bleiben unberührt.
- Neu: `test/i18n.test.js` — liest die HTML-Dateien in `public/`, extrahiert
  alle `data-i18n`-Keys und prüft, dass jeder Key in `translations.js` sowohl
  in DE als auch in EN vorhanden ist. Das sichert alle neuen Texte ab.
- Hinweis Umgebung: Node läuft nur über den WebStorm-PATH-Export
  (siehe Memory/README).

## Akzeptanzkriterien

1. Karte lädt erst nach Klick; vorher keine Requests an Google (im
   Netzwerk-Tab prüfbar). Route-Link öffnet Google Maps.
2. WhatsApp-Link öffnet Chat mit vorausgefülltem Text in der aktiven Sprache.
3. Antwortzeit-Zeile erscheint beim Formular in DE und EN.
4. About-Sektion zeigt Foto-Platzhalter + Vorstellungstext; Referenzen-Sektion
   vorhanden mit Platzhalter-Inhalten.
5. Datenschutzerklärung enthält Google-Maps-Abschnitt in DE und EN.
6. JSON-LD validiert (Google Rich Results Test), OG-Tags vorhanden,
   sitemap.xml und robots.txt erreichbar.
7. Alle Tests grün (`npm test`).
8. README-Livegang-Checkliste ergänzt um: Foto von Adis, echte Referenzen,
   Domain für OG/Canonical/Sitemap prüfen, Google Business Profile anlegen.
