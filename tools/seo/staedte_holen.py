#!/usr/bin/env python3
"""Städte in Deutschland und Österreich ab 20.000 Einwohnern aus Wikidata holen (CC0).

Erzeugt src/lib/seo/staedte.js (nur für die Orts-Seiten, nicht im App-Paket).
Aufruf:  python3 tools/seo/staedte_holen.py

Gemeinden erkennt man am amtlichen Gemeindeschlüssel (Deutschland: P439, Österreich: P964), aufgelöste
Gemeinden (P576) fallen weg. Name auf Deutsch, größte angegebene Einwohnerzahl, Bundesland über die
Verwaltungszugehörigkeit (P131). Danach stichprobenartig prüfen.
(Overpass/OpenStreetMap wäre auch möglich, war aber aus der Testumgebung nicht erreichbar.)
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request

MIN = 20000
URL = 'https://query.wikidata.org/sparql'
ABFRAGE = f'''
SELECT ?ort ?name ?land (MAX(?p) AS ?pop) (SAMPLE(?c) AS ?coord) (SAMPLE(?blName) AS ?bl) WHERE {{
  {{ ?ort wdt:P439 [] . BIND("DE" AS ?land) }} UNION {{ ?ort wdt:P964 [] . BIND("AT" AS ?land) }}
  FILTER NOT EXISTS {{ ?ort wdt:P576 [] }}
  ?ort wdt:P1082 ?p . FILTER(?p >= {MIN})
  ?ort wdt:P625 ?c .
  ?ort rdfs:label ?name . FILTER(LANG(?name) = "de")
  OPTIONAL {{
    ?ort wdt:P131+ ?b . ?b wdt:P31 ?bt . VALUES ?bt {{ wd:Q1221156 wd:Q261543 }}
    ?b rdfs:label ?blName . FILTER(LANG(?blName) = "de")
  }}
}} GROUP BY ?ort ?name ?land
'''
# Stadtstaaten/Bundeslandhauptstädte, die selbst Bundesland sind
SELBST = {'Berlin': 'Berlin', 'Hamburg': 'Hamburg', 'Wien': 'Wien', 'Bremen': 'Bremen', 'Bremerhaven': 'Bremen'}


def slug(name):
    s = name.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def holen():
    url = URL + '?' + urllib.parse.urlencode({'query': ABFRAGE, 'format': 'json'})
    for versuch in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'kartenstudio-seo/1.0 (Ortsseiten)', 'Accept': 'application/sparql-results+json'})
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.load(r)['results']['bindings']
        except Exception as e:
            print(f'Wikidata: {e}', file=sys.stderr)
            time.sleep(10 + 20 * versuch)
    raise SystemExit('Wikidata: keine Antwort')


def main():
    alle = {}
    for z in holen():
        name = z['name']['value']
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', z['coord']['value'])
        if not m:
            continue
        lon, lat = float(m.group(1)), float(m.group(2))
        p = int(float(z['pop']['value']))
        land = 'Deutschland' if z['land']['value'] == 'DE' else 'Österreich'
        bl = z.get('bl', {}).get('value') or SELBST.get(name, '')
        if not bl:
            print(f'ohne Bundesland: {name}', file=sys.stderr)
            continue
        s = slug(name)
        if s in alle and alle[s]['bundesland'] != bl:
            s = f'{s}-{slug(bl)}'
        if s in alle and alle[s]['einwohner'] >= p:
            continue
        alle[s] = {
            'slug': s, 'name': name, 'lat': round(lat, 5), 'lon': round(lon, 5),
            'typ': 'stadt', 'landkreis': '', 'bezirk': bl, 'bundesland': bl, 'land': land,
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
