# Eigene Karten, eigene Ortssuche, eigener Druckdienst

Ziel: Im Livebetrieb möglichst unabhängig von fremden Gratis-Diensten, Budget **0–20 €/Monat**.
Die App ist vorbereitet. Alle Adressen stehen in `src/lib/konfig.js` und werden beim Bauen per
Umgebungsvariable gesetzt, **ohne Code-Änderung**.

## Überblick

| Baustein | heute (Testphase) | im Livebetrieb | Kosten/Monat | Variable |
|---|---|---|---|---|
| Kartenkacheln DE/AT/CH | OpenFreeMap | **eigene Datei `dach.pmtiles`** auf Cloudflare R2 | 0 € (R2 kostenlos bis 10 GB, kein Preis für Abrufe nach außen) | `VITE_PMTILES` |
| Kartenkacheln übrige Welt | OpenFreeMap | bleibt OpenFreeMap (Poster außerhalb sind selten) | 0 € | `VITE_TILEJSON` |
| Kartenstile (Straßenkarte, Hellgrau, Farbig) | **schon in der App** (`static/karten-stile/`) | – | 0 € | – |
| Höhenlinien | Terrain-Kacheln (AWS Open Data) | kann bleiben (frei, ohne Schlüssel) oder Ausschnitt DACH auf R2 kopieren | 0 € | `VITE_TERRAIN` |
| Ortssuche | Photon (komoot) – nur zum Testen! | **eigener Photon** auf kleinem Server | zusammen mit dem Druckdienst ≈ 7 € | `VITE_GEOCODER` |
| Gebietsgrenzen („Gebiet hervorheben“) | Nominatim (OSM) – nur zum Testen! | eigene Grenzdatei (siehe 2a) oder eigener Nominatim | 0 € (Datei auf R2) | `VITE_GEBIETE` |
| Druckdienst (PDF nach Bezahlung) | lokal | **gleicher kleiner Server** | (s. o.) | im Shop-Server: `DRUCK_DIENST_URL` |
| Shop-Server (Kasse, Gelato) | lokal | Cloudflare Worker + KV | 0 € (kostenloser Tarif) | `VITE_SHOP_API` |
| Website | GitHub Pages | Cloudflare Pages | 0 € | – |
| Luftbild Bayern | Amt (geoservices.bayern.de) | bleibt beim Amt (offiziell, frei) | 0 € | `VITE_LUFTBILD` |

**Summe: etwa 7 €/Monat** für einen Server (z. B. Hetzner CX32: 4 Kerne, 8 GB, 80 GB), dazu die Domain.

## 1. Eigene Kartendatei (PMTiles)

**Warum eine Datei statt eines Kartenservers?** Eine `.pmtiles`-Datei enthält alle Kartenkacheln.
Der Browser liest per „Range“-Abruf nur die Stücke, die er braucht. Es läuft also kein Programm,
das abstürzen oder überlastet sein kann. Eine Dateiablage wie Cloudflare R2 reicht.

1. **Bauen:** `tools/karten/bauen.sh`, auf einem Rechner mit ≥ 16 GB RAM, ≈ 1–2 Stunden.
   - Grundlage ist der Geofabrik-Auszug **DACH** (Deutschland, Österreich, Schweiz).
   - Gebaut wird mit **Planetiler** im OpenMapTiles-Schema, damit alle Stile des Editors passen.
   - Ergebnis: `tools/karten/karten/dach.pmtiles` (≈ 6–9 GB).
2. **Hochladen:** in Cloudflare R2, Bucket z. B. `karten`, mit öffentlicher Adresse oder eigener Subdomain `karten.<domain>`.
   - Unter „CORS-Richtlinie“ erlauben:
     - Herkunft: die Shop-Domain
     - Methoden: `GET` und `HEAD`
     - Header: `range`
     - sichtbare Header: `content-range`, `etag`
3. **Website bauen** mit diesen Variablen:
   - `VITE_PMTILES=https://karten.<domain>/dach.pmtiles`
   - `VITE_PMTILES_GEBIET=5.9,45.8,17.2,55.1` (West, Süd, Ost, Nord). Nur Orte in diesem Rechteck nutzen die eigene Datei, alles andere weiter OpenFreeMap.
4. **Aktualisieren:** etwa monatlich neu bauen und die Datei ersetzen. Straßen und Häuser ändern sich langsam.

**Testen ohne große Datei:**
- `python3 tools/karten/testdatei.py test-results/bamberg.pmtiles` baut eine 9-MB-Datei nur für Bamberg.
- `node tests/eigene-karten.mjs` prüft, dass die Karte dann wirklich aus der Datei kommt.

**Bekannte Grenze:** Ein Poster ganz am Rand des Gebiets (z. B. Aachen → Belgien) zeigt das Nachbarland leer.
Deshalb DACH statt nur DE+AT, und das Gebiet (`VITE_PMTILES_GEBIET`) etwas kleiner als die Datei wählen.

## 2. Eigene Ortssuche (Photon)

Photon ist dieselbe Suche, die wir heute öffentlich nutzen, nur auf dem eigenen Server.
Der öffentliche Server ist **nicht für gewerbliche Dauerlast gedacht**.

- Server: Ubuntu, Java 21 (`apt install openjdk-21-jre-headless`).
- Daten: fertiger Photon-Index für die gewünschten Länder. Die Downloads (ganze Welt oder einzelne Länder) stehen auf `download1.graphhopper.com/public/` (Adresse in der Photon-Anleitung prüfen). Für DACH ≈ 5–10 GB.
- Start: `java -Xmx3g -jar photon.jar -listen-ip 127.0.0.1`. Davor ein Webserver (Caddy) mit HTTPS unter `suche.<domain>`.
- Website bauen mit `VITE_GEOCODER=https://suche.<domain>/api/`.
- Fällt die Suche aus, sucht die App automatisch in der eingebauten Ortsliste (`seo/orte.js`).

## 2a. Gebietsgrenzen (für „Gebiet hervorheben“)

Die Zeile „Gebiet hervorheben“ holt Umrisse von Städten, Gemeinden und Stadtbezirken über die Suchschnittstelle von **Nominatim** (`KONFIG.gebiete`, `src/lib/editor/gebiet.js`). Der öffentliche Nominatim-Server erlaubt nur wenige Anfragen (höchstens 1 pro Sekunde, keine Suche beim Tippen) und ist **nicht für einen Shop gedacht**.

Zwei Wege für später:
- **Eigener Nominatim** (gleiche Schnittstelle, nur `VITE_GEBIETE=https://grenzen.<domain>/` setzen). Braucht für DACH einen größeren Server (viel Arbeitsspeicher und Platz) – eher teuer.
- **Günstiger:** Verwaltungsgrenzen (Gemeinden, Stadtbezirke) einmal aus dem OSM-Auszug herausziehen, vereinfachen und als kleine Dateien auf R2 legen; die Suche liefert dann nur Namen + Datei. Dafür muss `gebietSuchen()` angepasst werden (Rückgabe: Name, Art, Umriss als MultiPolygon).

Hinweis: Viele Stadtteile sind in OSM nur als Punkt eingetragen, ohne Grenze – die App sagt das dann verständlich.

## 3. Druckdienst

Liegt auf demselben Server, siehe `server/druck-dienst/dienst.mjs`.

1. Node 22 installieren.
2. `npm install playwright && npx playwright install --with-deps chromium`.
3. Starten mit:
   - `APP_URL=https://<domain>/`
   - `INTERN_TOKEN=<geheim>`
   - `OEFFENTLICH=https://druck.<domain>`
   - Befehl: `node server/druck-dienst/dienst.mjs`
4. Dauerhaft betreiben als `systemd`-Dienst.

Speicherbedarf: Ein 70 × 100-cm-Poster mit 300 dpi braucht beim Rechnen ≈ 1–1,5 GB. Deshalb 8 GB RAM.

## 4. Alles zusammen bauen

```bash
VITE_PMTILES=https://karten.example.de/dach.pmtiles \
VITE_GEOCODER=https://suche.example.de/api/ \
VITE_SHOP_API=https://kartenstudio-shop.<name>.workers.dev \
npm run build
```

Die Reihenfolge für den Umstieg steht in `docs/shop-start.md`.
