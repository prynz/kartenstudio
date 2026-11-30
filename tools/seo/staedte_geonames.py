#!/usr/bin/env python3
"""Städte in Deutschland und Österreich ab 20.000 Einwohnern aus GeoNames (CC BY 4.0, geonames.org).

Erzeugt src/lib/seo/staedte.js (nur für die Orts-Seiten, nicht im App-Paket).

Vorher in einen eigenen Ordner herunterladen und entpacken:
  https://download.geonames.org/export/dump/cities15000.zip          → cities15000.txt
  https://download.geonames.org/export/dump/alternatenames/DE.zip    → de/DE.txt
  https://download.geonames.org/export/dump/alternatenames/AT.zip    → at/AT.txt
Aufruf:  python3 tools/seo/staedte_geonames.py <ordner>

Deutsche Namen aus den Namenslisten (Sprache „de“, bevorzugt), Bundesland aus admin1, in Bayern
Regierungsbezirk aus admin2. Nur echte Orte (keine Stadtteile: Merkmal PPLX wird übersprungen).
(Alternativ: tools/seo/staedte_holen.py über Wikidata – war beim Erstellen gestört.)
"""
import csv, json, os, re, sys, unicodedata

MIN = 20000
DE = {'01': 'Baden-Württemberg', '02': 'Bayern', '03': 'Bremen', '04': 'Hamburg', '05': 'Hessen', '06': 'Niedersachsen',
      '07': 'Nordrhein-Westfalen', '08': 'Rheinland-Pfalz', '09': 'Saarland', '10': 'Schleswig-Holstein', '11': 'Brandenburg',
      '12': 'Mecklenburg-Vorpommern', '13': 'Sachsen', '14': 'Sachsen-Anhalt', '15': 'Thüringen', '16': 'Berlin'}
BY = {'091': 'Oberbayern', '092': 'Niederbayern', '093': 'Oberpfalz', '094': 'Oberfranken', '095': 'Mittelfranken',
      '096': 'Unterfranken', '097': 'Schwaben'}
AT = {'01': 'Burgenland', '02': 'Kärnten', '03': 'Niederösterreich', '04': 'Oberösterreich', '05': 'Salzburg',
      '06': 'Steiermark', '07': 'Tirol', '08': 'Vorarlberg', '09': 'Wien'}
ORTE = {'PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC'}


# (Name, Bundesland, Großstadt?) – Städte in Österreich ab ≈ 20.000 Einwohnern, die in GeoNames fehlen
AT_ERGAENZUNG = [
    ('Innsbruck', 'Tirol', True), ('Wels', 'Oberösterreich', False), ('Leonding', 'Oberösterreich', False),
    ('Traun', 'Oberösterreich', False), ('Klosterneuburg', 'Niederösterreich', False), ('Krems an der Donau', 'Niederösterreich', False),
    ('Amstetten', 'Niederösterreich', False), ('Mödling', 'Niederösterreich', False), ('Schwechat', 'Niederösterreich', False),
    ('Leoben', 'Steiermark', False), ('Kapfenberg', 'Steiermark', False), ('Wolfsberg', 'Kärnten', False),
    ('Hallein', 'Salzburg', False), ('Kufstein', 'Tirol', False),
]
# Einwohnerzahl in GeoNames deutlich veraltet → nicht anzeigen
VERALTET = ['st-poelten', 'sankt-poelten']


def photon(name):
    """Lage einer österreichischen Stadt über Photon (OpenStreetMap) – (lat, lon) oder None"""
    import urllib.parse, urllib.request
    url = 'https://photon.komoot.io/api/?' + urllib.parse.urlencode({'q': name + ' Österreich', 'limit': 5, 'osm_tag': 'place'})
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'kartenstudio-seo/1.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            for f in json.load(r)['features']:
                p = f['properties']
                if p.get('countrycode') == 'AT' and p.get('osm_value') in ('city', 'town') and p.get('name') == name:
                    lon, lat = f['geometry']['coordinates']
                    return round(lat, 5), round(lon, 5)
    except Exception as e:
        print(f'Photon {name}: {e}', file=sys.stderr)
    return None


def slug(name):
    s = name.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def deutsche_namen(datei, ids):
    """geonameid → deutscher Name (bevorzugter zuerst; keine Kurz-, Umgangs- oder historischen Namen)"""
    besten = {}
    with open(datei, encoding='utf-8') as f:
        for z in csv.reader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            if len(z) < 4 or z[2] != 'de' or z[1] not in ids:
                continue
            kurz = len(z) > 5 and z[5] == '1'
            umgang = len(z) > 6 and z[6] == '1'
            hist = len(z) > 7 and z[7] == '1'
            if kurz or umgang or hist:
                continue
            bevorzugt = len(z) > 4 and z[4] == '1'
            if z[1] not in besten or (bevorzugt and not besten[z[1]][1]):
                besten[z[1]] = (z[3], bevorzugt)
    return {k: v[0] for k, v in besten.items()}


def main():
    ordner = sys.argv[1] if len(sys.argv) > 1 else '.'
    roh = []
    with open(os.path.join(ordner, 'cities15000.txt'), encoding='utf-8') as f:
        for z in csv.reader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            if z[8] not in ('DE', 'AT') or z[7] not in ORTE:
                continue
            try:
                p = int(z[14] or 0)
            except ValueError:
                continue
            if p >= MIN:
                roh.append(z)
    ids = {z[0] for z in roh}
    namen = {**deutsche_namen(os.path.join(ordner, 'de', 'DE.txt'), ids), **deutsche_namen(os.path.join(ordner, 'at', 'AT.txt'), ids)}
    alle = {}
    for z in roh:
        name = namen.get(z[0], z[1])
        p = int(z[14])
        if z[8] == 'DE':
            land, bl = 'Deutschland', DE.get(z[10], '')
            bezirk = BY.get(z[11], bl) if bl == 'Bayern' else bl
        else:
            land, bl = 'Österreich', AT.get(z[10], '')
            bezirk = bl
        if not bl:
            print(f'ohne Bundesland: {name} ({z[10]})', file=sys.stderr)
            continue
        s = slug(name)
        if s in alle and alle[s]['bundesland'] != bl:
            s = f'{s}-{slug(bl)}'
        if s in alle and alle[s]['einwohner'] >= p:
            continue
        alle[s] = {
            'slug': s, 'name': name, 'lat': round(float(z[4]), 5), 'lon': round(float(z[5]), 5),
            'typ': 'stadt', 'landkreis': '', 'bezirk': bezirk, 'bundesland': bl, 'land': land,
            'einwohner': p, 'gross': p >= 100000, 'fs': False, 'insel': False,
        }
    # Österreich: GeoNames teilt manche Städte in Stadtteile (Innsbruck) oder hat veraltete Zahlen →
    # fehlende Städte ab ≈ 20.000 Einwohnern über die Ortssuche Photon ergänzen (ohne Einwohnerzahl auf der Seite)
    for name, bl, gross in AT_ERGAENZUNG:
        s = slug(name)
        if s in alle:
            continue
        lage = photon(name)
        if not lage:
            print(f'nicht gefunden: {name}', file=sys.stderr)
            continue
        alle[s] = {
            'slug': s, 'name': name, 'lat': lage[0], 'lon': lage[1], 'typ': 'stadt', 'landkreis': '', 'bezirk': bl,
            'bundesland': bl, 'land': 'Österreich', 'einwohner': 0, 'gross': gross, 'fs': False, 'insel': False,
        }
    for s in VERALTET:
        if s in alle:
            alle[s]['einwohner'] = 0
    liste = sorted(alle.values(), key=lambda o: -(o['einwohner'] or (150000 if o['gross'] else 20000)))
    for o in liste:
        if not o['einwohner']:
            del o['einwohner']
    with open('src/lib/seo/staedte.js', 'w') as f:
        f.write('// Städte in Deutschland und Österreich ab 20.000 Einwohnern – Daten: GeoNames (geonames.org, CC BY 4.0).\n')
        f.write('// Erzeugt mit tools/seo/staedte_geonames.py – nur für die Orts-Seiten, nicht im App-Paket.\n')
        f.write('/** @type {any[]} */\nexport const STAEDTE = ')
        json.dump(liste, f, ensure_ascii=False, indent='\t')
        f.write(';\n')
    de = sum(1 for o in liste if o['land'] == 'Deutschland')
    print(f'{len(liste)} Städte geschrieben ({de} Deutschland, {len(liste) - de} Österreich)', file=sys.stderr)


if __name__ == '__main__':
    main()
