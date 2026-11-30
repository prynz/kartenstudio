#!/usr/bin/env python3
"""Städte in Deutschland und Österreich ab 20.000 Einwohnern aus Wikidata holen (CC0).

Erzeugt src/lib/seo/staedte.js (nur für die Orts-Seiten, nicht im App-Paket).
Aufruf:  python3 tools/seo/staedte_holen.py

Gemeinden erkennt man am amtlichen Gemeindeschlüssel (Deutschland: P439, Österreich: P964), aufgelöste
Gemeinden (P576) fallen weg. Name auf Deutsch, größte angegebene Einwohnerzahl. Das Bundesland steckt im
Schlüssel selbst (Deutschland: 2 Ziffern, Bayern 3. Ziffer = Regierungsbezirk; Österreich: 1. Ziffer) – so
bleibt die Abfrage leicht. (Overpass/OpenStreetMap war aus der Testumgebung nicht erreichbar.)
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request

MIN = 20000
URL = 'https://query.wikidata.org/sparql'
ABFRAGE = f'''
SELECT ?ort ?name ?key ?land (MAX(?p) AS ?pop) (SAMPLE(?c) AS ?coord) WHERE {{
  {{ ?ort wdt:P439 ?key . BIND("DE" AS ?land) }} UNION {{ ?ort wdt:P964 ?key . BIND("AT" AS ?land) }}
  ?ort wdt:P1082 ?p . FILTER(?p >= {MIN})
  FILTER NOT EXISTS {{ ?ort wdt:P576 [] }}
  ?ort wdt:P625 ?c .
  ?ort rdfs:label ?name . FILTER(LANG(?name) = "de")
}} GROUP BY ?ort ?name ?key ?land
'''
DE = {'01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen',
      '06': 'Hessen', '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', '10': 'Saarland', '11': 'Berlin',
      '12': 'Brandenburg', '13': 'Mecklenburg-Vorpommern', '14': 'Sachsen', '15': 'Sachsen-Anhalt', '16': 'Thüringen'}
BY = {'1': 'Oberbayern', '2': 'Niederbayern', '3': 'Oberpfalz', '4': 'Oberfranken', '5': 'Mittelfranken', '6': 'Unterfranken', '7': 'Schwaben'}
AT = {'1': 'Burgenland', '2': 'Kärnten', '3': 'Niederösterreich', '4': 'Oberösterreich', '5': 'Salzburg', '6': 'Steiermark',
      '7': 'Tirol', '8': 'Vorarlberg', '9': 'Wien'}


def slug(name):
    s = name.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def holen():
    url = URL + '?' + urllib.parse.urlencode({'query': ABFRAGE, 'format': 'json'})
    for versuch in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'kartenstudio-seo/1.0 (Ortsseiten)', 'Accept': 'application/sparql-results+json'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)['results']['bindings']
        except Exception as e:
            print(f'Wikidata: {e}', file=sys.stderr)
            time.sleep(70)  # Wikidata erlaubt bei Überlast nur 1 Anfrage pro Minute
    raise SystemExit('Wikidata: keine Antwort')


def main():
    alle = {}
    for z in holen():
        name = z['name']['value']
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', z['coord']['value'])
        key = re.sub(r'\s', '', z['key']['value'])
        if not m or not key[:1].isdigit():
            continue
        lon, lat = float(m.group(1)), float(m.group(2))
        p = int(float(z['pop']['value']))
        if z['land']['value'] == 'DE':
            land, bl = 'Deutschland', DE.get(key[:2], '')
            bezirk = BY.get(key[2:3], bl) if bl == 'Bayern' else bl
        else:
            land, bl = 'Österreich', AT.get(key[:1], '')
            bezirk = bl
        if not bl:
            continue
        s = slug(name)
        if s in alle and alle[s]['bundesland'] != bl:
            s = f'{s}-{slug(bl)}'
        if s in alle and alle[s]['einwohner'] >= p:
            continue
        alle[s] = {
            'slug': s, 'name': name, 'lat': round(lat, 5), 'lon': round(lon, 5),
            'typ': 'stadt', 'landkreis': '', 'bezirk': bezirk, 'bundesland': bl, 'land': land,
            'einwohner': p, 'gross': p >= 100000, 'fs': False, 'insel': False,
        }
    liste = sorted(alle.values(), key=lambda o: -o['einwohner'])
    with open('src/lib/seo/staedte.js', 'w') as f:
        f.write('// Städte in Deutschland und Österreich ab 20.000 Einwohnern (Wikidata, CC0).\n')
        f.write('// Erzeugt mit tools/seo/staedte_holen.py – nur für die Orts-Seiten, nicht im App-Paket.\n')
        f.write('/** @type {any[]} */\nexport const STAEDTE = ')
        json.dump(liste, f, ensure_ascii=False, indent='\t')
        f.write(';\n')
    de = sum(1 for o in liste if o['land'] == 'Deutschland')
    print(f'{len(liste)} Städte geschrieben ({de} Deutschland, {len(liste) - de} Österreich)', file=sys.stderr)


if __name__ == '__main__':
    main()
