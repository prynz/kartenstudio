#!/usr/bin/env bash
# Eigene Kartendatei bauen: Deutschland + Österreich (+ Schweiz) als EINE PMTiles-Datei im
# OpenMapTiles-Schema – passt zu allen Kartenstilen des Editors.
#
# Wo laufen lassen? Einmal pro Woche/Monat auf einem Rechner mit ≥ 16 GB Arbeitsspeicher und
# ≈ 60 GB freiem Platz (eigener PC oder ein stundenweise gemieteter Server, Kosten < 1 €).
# Dauer: grob 1–2 Stunden. Ergebnis: karten/dach.pmtiles (≈ 6–9 GB).
#
# Danach die Datei in einen Cloudflare-R2-Speicher hochladen (siehe docs/eigene-infrastruktur.md)
# und die Website mit VITE_PMTILES=https://<adresse>/dach.pmtiles bauen.
#
# Braucht: Java 21+ (z. B. „apt install openjdk-21-jre-headless“), curl.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p karten daten

PLANETILER_VERSION="0.9.1"
if [ ! -f planetiler.jar ]; then
  curl -L -o planetiler.jar "https://github.com/onthegomap/planetiler/releases/download/v${PLANETILER_VERSION}/planetiler.jar"
fi

# OSM-Daten von Geofabrik: „DACH“ = Deutschland, Österreich, Schweiz in einer Datei.
# Gut für Poster an den Grenzen (Bodensee, Salzburg, Passau) – Nachbarländer sind mit drin.
if [ ! -f daten/dach.osm.pbf ] || [ "$(find daten/dach.osm.pbf -mtime +6 2>/dev/null)" ]; then
  curl -L -o daten/dach.osm.pbf "https://download.geofabrik.de/europe/dach-latest.osm.pbf"
fi

# --download holt Küsten, Seen und Ländergrenzen für niedrige Zoomstufen dazu.
java -Xmx12g -jar planetiler.jar \
  --osm-path=daten/dach.osm.pbf \
  --output=karten/dach.pmtiles \
  --download --force \
  --nodemap-type=array --storage=mmap \
  --maxzoom=14

echo "Fertig: $(pwd)/karten/dach.pmtiles"
