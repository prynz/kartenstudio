#!/usr/bin/env python3
"""Städte in Deutschland und Österreich ab 20.000 Einwohnern aus OpenStreetMap holen (Overpass).

Erzeugt src/lib/seo/staedte.js (nur für die Orts-Seiten, nicht im App-Paket).
Aufruf:  python3 tools/seo/staedte_holen.py
Eine Abfrage je Bundesland → jede Stadt bekommt ihr Bundesland. Einwohnerzahl aus dem OSM-Tag
„population“ (gerundet angezeigt). Danach von Hand stichprobenartig prüfen.
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request

LAENDER = {
    'DE': {
        'DE-BW': 'Baden-Württemberg', 'DE-BY': 'Bayern', 'DE-BE': 'Berlin', 'DE-BB': 'Brandenburg',
        'DE-HB': 'Bremen', 'DE-HH': 'Hamburg', 'DE-HE': 'Hessen', 'DE-MV': 'Mecklenburg-Vorpommern',
        'DE-NI': 'Niedersachsen', 'DE-NW': 'Nordrhein-Westfalen', 'DE-RP': 'Rheinland-Pfalz',
        'DE-SL': 'Saarland', 'DE-SN': 'Sachsen', 'DE-ST': 'Sachsen-Anhalt', 'DE-SH': 'Schleswig-Holstein',
        'DE-TH': 'Thüringen',
    },
    'AT': {
        'AT-1': 'Burgenland', 'AT-2': 'Kärnten', 'AT-3': 'Niederösterreich', 'AT-4': 'Oberösterreich',
        'AT-5': 'Salzburg', 'AT-6': 'Steiermark', 'AT-7': 'Tirol', 'AT-8': 'Vorarlberg', 'AT-9': 'Wien',
    },
}
SERVER = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
MIN = 20000


def slug(name):
    s = name.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def einwohner(t):
    m = re.match(r'^\s*([\d.,\s]+)', t or '')
    if not m:
        return 0
    try:
        return int(re.sub(r'[^\d]', '', m.group(1)))
    except ValueError:
        return 0


def abfrage(iso):
    q = f'''[out:json][timeout:120];
area["ISO3166-2"="{iso}"]->.a;
(node(area.a)["place"~"^(city|town)$"]["population"]["name"];);
out body;'''
    for versuch in range(4):
        for url in SERVER:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(),
                                             headers={'User-Agent': 'kartenstudio-seo/1.0'})
                with urllib.request.urlopen(req, timeout=150) as r:
                    return json.load(r)['elements']
            except Exception as e:  # Server überlastet → nächster / später nochmal
                print(f'  {iso}: {url} – {e}', file=sys.stderr)
                time.sleep(5 + 10 * versuch)
    raise SystemExit(f'{iso}: keine Antwort')


def main():
    alle = {}
    for land, staaten in LAENDER.items():
        for iso, name in staaten.items():
            el = abfrage(iso)
            n = 0
            for e in el:
                t = e.get('tags', {})
                p = einwohner(t.get('population'))
                if p < MIN:
                    continue
                nm = t.get('name:de') or t['name']
                s = slug(nm)
                # gleicher Name zweimal (z. B. Frankfurt) → Bundesland anhängen
                if s in alle and alle[s]['bundesland'] != name:
                    s = f'{s}-{slug(name)}'
                if s in alle and alle[s]['einwohner'] >= p:
                    continue
                alle[s] = {
                    'slug': s, 'name': nm, 'lat': round(e['lat'], 5), 'lon': round(e['lon'], 5),
                    'typ': 'stadt', 'landkreis': '', 'bezirk': name, 'bundesland': name,
                    'land': 'Deutschland' if land == 'DE' else 'Österreich',
                    'einwohner': p, 'gross': p >= 100000, 'fs': False, 'insel': False,
                }
                n += 1
            print(f'{iso} {name}: {n} Städte', file=sys.stderr)
            time.sleep(2)
    liste = sorted(alle.values(), key=lambda o: -o['einwohner'])
    with open('src/lib/seo/staedte.js', 'w') as f:
        f.write('// Städte in Deutschland und Österreich ab 20.000 Einwohnern (OpenStreetMap, © OpenStreetMap-Mitwirkende, ODbL).\n')
        f.write('// Erzeugt mit tools/seo/staedte_holen.py – nur für die Orts-Seiten, nicht im App-Paket.\n')
        f.write('/** @type {any[]} */\nexport const STAEDTE = ')
        json.dump(liste, f, ensure_ascii=False, indent='\t')
        f.write(';\n')
    print(f'{len(liste)} Städte geschrieben', file=sys.stderr)


if __name__ == '__main__':
    main()
