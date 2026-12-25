# Shop-Start: vom Testmodus zum echten Verkauf

Alles Technische ist vorbereitet und im Testmodus geprüft (`node tests/shop.mjs`). Für den echten
Verkauf fehlen nur noch Konten, Schlüssel und ein paar Entscheidungen. Reihenfolge:
**erst alles im Testmodus mit echten Konten durchspielen, dann einschalten.**

Zeichen: 👤 = machst du (Konto, Vertrag, Entscheidung) · 🤖 = übernehme ich (Code/Einrichtung)

## A. Rechtliches und Geschäftliches (vorher!)
1. 👤 Gewerbe angemeldet, Kleinunternehmer beim Finanzamt bestätigt (Steuernummer).
2. 👤 **Verpackungsregister LUCID** (verpackungsregister.org) eintragen und eine kleine
   Systembeteiligung für Versandverpackungen abschließen, ab ≈ 30 €/Jahr.
   Vorher bei Gelato fragen, ob sie das für Händler übernehmen.
3. 👤 Rechtstexte: Impressum, Datenschutz, AGB/Widerruf. Die Vorlagen in der App sind ein Entwurf.
   Besser über einen Rechtstexte-Dienst (z. B. IT-Recht Kanzlei, Händlerbund, eRecht24 – ca. 10–20 €/Monat).
   Er pflegt die Texte bei Gesetzesänderungen nach und haftet für sie.
   Wichtig dabei:
   - kein Widerrufsrecht bei personalisierten Postern
   - Kleinunternehmer-Hinweis
   - Stripe, Gelato und Cloudflare im Datenschutz
4. 👤 Domain wählen und kaufen (≈ 10 €/Jahr). 🤖 Namensvorschläge prüfe ich gern auf Verfügbarkeit.

## B. Gelato
1. 👤 Konto anlegen (gelato.com).
2. 👤 Probedrucke bestellen: je ein Poster und ein gerahmtes Poster mit einem typischen Motiv (z. B. Siegritz, Stil Navy).
   Prüfen: feine Linien, Farben, Rahmen, Verpackung, Lieferzeit.
3. 👤 Einkaufspreise je Produkt und Größe ansehen (inkl. Versand und **inkl. MwSt.** – als
   Kleinunternehmer bekommst du sie nicht zurück).
   🤖 Ich trage sie als `ek` ein und rechne die Verkaufspreise mit dir durch: `src/lib/shop/katalog.js`.
4. 👤 API-Schlüssel erzeugen (Gelato → Entwickler).
   🤖 Ich hole damit die Produktschlüssel (`GELATO_UID`) für alle Größen und Rahmen.
5. 👤 Gelato-Webhook auf `https://<shop-server>/api/gelato?t=<GELATO_WEBHOOK_TOKEN>` stellen (Versandstatus).

## C. Stripe
1. 👤 Konto anlegen (stripe.com), Geschäftsdaten und Bankkonto eintragen. Zahlarten aktivieren:
   Karte, PayPal, Apple Pay, Google Pay, Klarna.
2. 👤 Unter „Einstellungen → E-Mails“ die Zahlungsbestätigung an Kunden einschalten (kostenlos).
3. 👤 Erst im **Testmodus**: Schlüssel `sk_test_…` und Webhook-Geheimnis `whsec_…` (Ereignis
   `checkout.session.completed`, Adresse `https://<shop-server>/api/stripe`).

### Gutscheine
Kein eigenes Konto nötig: Der Shop-Server legt für jede Einlösung automatisch einen einmaligen
Stripe-Rabatt an. Codes liegen im selben KV-Speicher wie die Bestellungen.
👤 Rechtstext prüfen lassen: Für Gutscheine gilt das 14-tägige Widerrufsrecht (AGB Nr. 10), dafür
braucht es eine Widerrufsbelehrung + Muster-Widerrufsformular.

### Bestätigungs-E-Mail (kostenlos)
1. 👤 Konto bei **Brevo** anlegen (brevo.com, Firmensitz Frankreich/EU, kostenlos bis 300 E-Mails/Tag),
   Absenderadresse der eigenen Domain bestätigen (z. B. bestellung@deine-domain.de), API-Schlüssel erzeugen.
2. 🤖 Ich trage `MAIL_KEY` (Geheimnis) und `MAIL_FROM` im Shop-Server ein. Ohne Schlüssel wird nichts
   verschickt – Stripe schickt die Zahlungsquittung trotzdem.
   Inhalt: Bestellnummer, Posten, Summe, Gutschein-Codes und ein Link zur Statusseite (`server/shop-worker/src/mail.js`).

## D. Cloudflare (kostenlos)
1. 👤 Konto anlegen, Domain hinzufügen.
2. 🤖 **Website** auf Cloudflare Pages umziehen. GitHub Pages erlaubt keinen Shop.
3. 🤖 **Shop-Server** einrichten (`server/shop-worker`, Anleitung in `wrangler.toml`):
   - KV-Speicher anlegen
   - Geheimnisse eintragen: Stripe, Gelato, `INTERN_TOKEN`, `GELATO_WEBHOOK_TOKEN`
   - `ALLOWED_ORIGINS`, `SHOP_URL` und `SELBST_URL` auf die echte Domain stellen
4. 🤖 **Eigene Kartendatei**: mit `tools/karten/bauen.sh` bauen und in R2 hochladen (`docs/eigene-infrastruktur.md`).
5. 👤 Web Analytics einschalten (ohne Cookies), Token an mich. 🤖 Ich baue es mit `VITE_CF_ANALYTICS` ein.

### Kunden-Hinweise (Feedback, kostenlos)
Die Lasche „Feedback“ schickt Hinweise an denselben Worker (`POST /api/hinweis`, gespeichert in KV als `h:<id>`).
1. `npx wrangler secret put HINWEIS_TOKEN` ← langes Zufallswort (ohne: es gilt `INTERN_TOKEN`).
2. Website-Adresse in `ALLOWED_ORIGINS` eintragen (sonst blockt der Browser das Senden).
3. Lesen: `<deine Seite>/intern/hinweise` → Server-Adresse + Schlüssel eingeben (bleibt nur in deinem Browser).
Eigener Server nur für Hinweise: `VITE_HINWEIS_API` beim Bauen setzen. Solange kein Server läuft, bleiben Hinweise im Browser der Kunden und werden nachgeschickt.

## E. Kleiner Server (≈ 7 €/Monat)
1. 👤 Server mieten (z. B. Hetzner CX32, Standort Deutschland).
2. 🤖 Darauf einrichten:
   - Druckdienst (`server/druck-dienst`)
   - eigene Ortssuche (Photon)
   - HTTPS über Caddy
   - automatisches Löschen alter Druckdateien
3. 🤖 **Eigene Fotos/Logos zum Druck mitschicken (offen):** Fotos und Logos liegen bis zur Bestellung nur im
   Browser des Kunden (IndexedDB, `editor/bilder.js`), der Entwurf enthält nur ihre Kennung. Vor der Kasse
   müssen die Originale hochgeladen werden (z. B. R2, Ablage `bilder/<kennung>`, nach dem Druck löschen),
   und der Druckdienst legt sie vor `__druckdatei` wieder in die IndexedDB des Druck-Browsers.

## F. Generalprobe (Testmodus mit echten Konten)
- Website mit `VITE_SHOP_API`, `VITE_PMTILES` und `VITE_GEOCODER` bauen; im Shop-Server `TESTMODUS` entfernen,
  aber Stripe-**Test**schlüssel und `GELATO_ENTWURF=1` setzen (Gelato legt dann nur Entwürfe an).
- Einen Gutschein kaufen und bei einer zweiten Bestellung komplett einlösen (Stripe schließt dann ohne
  Zahlung ab, die Lieferadresse wird trotzdem abgefragt).
- Mit Stripe-Testkarte `4242 4242 4242 4242` bestellen und prüfen:
  - Danke-Seite erscheint
  - Druckdatei wird erstellt
  - der Gelato-Entwurf hat die richtige Größe
  - die Bestätigungs-E-Mail kommt an

## G. Scharf schalten
- Stripe auf Live-Schlüssel umstellen, `GELATO_ENTWURF` entfernen.
- Eine echte Bestellung an dich selbst, danach sind die Bestellungen offen.

## Laufende Kosten (Start)
| Posten | Kosten |
|---|---|
| Cloudflare (Website, Shop-Server, Kartendatei, Statistik) | 0 € |
| Server für Druckdienst und Ortssuche | ≈ 7 €/Monat |
| Domain | ≈ 1 €/Monat |
| Rechtstexte-Dienst (empfohlen) | ≈ 10–20 €/Monat |
| Stripe | nur pro Zahlung (≈ 1,5 % + 0,25 € bei EU-Karten) |
| Gelato | nur pro Bestellung (Einkaufspreis) |
| Brevo (Bestätigungs-E-Mails) | 0 € bis 300 E-Mails/Tag |
| LUCID-Lizenz | ab ≈ 30 €/Jahr |
