#!/usr/bin/env python3
"""Grenzen weltweit für „Gebiet hervorheben“ (ergänzt bauen.py, das DE/AT/CH fein baut).

Quellen:
  * Natural Earth 1:10 Mio. (gemeinfrei): Staaten (admin 0) und Regionen/Provinzen (admin 1), deutsche Namen
    – ne_10m_admin_0_countries.zip, ne_10m_admin_1_states_provinces.zip von naciscdn.org/naturalearth/10m/cultural/
  * OpenStreetMap (ODbL): Gemeinden einzelner Gebiete (Südtirol, Mallorca, Rom …) und Stadtbezirke beliebter Städte
    – Auszüge von download.openstreetmap.fr bzw. download.bbbike.org, vorher je Datei:
      osmium tags-filter auszug.osm.pbf r/boundary=administrative -o name-grenzen.pbf

Aufruf:  python3 tools/grenzen/welt.py --ne <ordner mit den .shp> --osm <ordner mit *-grenzen.pbf> static/grenzen

Ausgabe (gleiches Format wie bauen.py, die App liest beides gleich):
  welt.json                    alle Staaten, grob – nur zum Finden, in welchem Staat ein Punkt liegt
  <iso>.json                   Staat + Regionen (f: 1 = es gibt eine feinere Datei)
  <iso>/<region>.json          Provinzen (IT, FR, ES, GB, PT) bzw. Städte mit Stadtbezirken
  <iso>/<region>/<kreis>.json  Gemeinden + Stadtteile
DE, AT und CH baut bauen.py; hier stehen sie nur in welt.json.
"""
import argparse, glob, json, os, re, sys, unicodedata
import pyogrio
from shapely.geometry import MultiPolygon, Polygon, Point
from shapely.ops import unary_union
from shapely import wkb, STRtree

ap = argparse.ArgumentParser()
ap.add_argument('aus')
ap.add_argument('--ne', required=True)
ap.add_argument('--osm')
A = ap.parse_args()

NE_Q = 'Natural Earth (gemeinfrei)'
OSM_Q = '© OpenStreetMap-Mitwirkende (ODbL)'
FEIN = {'de', 'at', 'ch'}      # baut bauen.py
M = 1 / 111_000                # Meter → Grad (genügt für Vereinfachung)


def kodieren(g, tol):
    """Fläche in Länge/Breite vereinfachen (tol in Grad), als Differenzen-Ganzzahlen"""
    g = g.simplify(tol, preserve_topology=True)
    if g.is_empty: return None
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    groesste = max((p.area for p in polys), default=0)
    out = []
    for p in polys:
        if p.area < groesste * 0.0003 or p.area < tol * tol * 4: continue
        ringe = []
        for r in [p.exterior, *p.interiors]:
            if r is not p.exterior and r.length < tol * 6: continue
            flach, px, py = [], 0, 0
            for i, (x, y) in enumerate(r.coords):
                ix, iy = round(x * 1e5), round(y * 1e5)
                if i and ix == px and iy == py: continue
                flach += [ix - px, iy - py] if i else [ix, iy]
                px, py = ix, iy
            if len(flach) >= 8: ringe.append(flach)
        if ringe: out.append(ringe)
    return out or None


def eintrag(e, tol):
    p = kodieren(e['g'], tol)
    if not p: return None
    w, s, o, n = e['g'].bounds
    d = {'i': e['i'], 'n': e['n'], 'a': e['a'], 'b': [round(w, 4), round(s, 4), round(o, 4), round(n, 4)], 'p': p}
    for k in ('s', 'f'):
        if k in e: d[k] = e[k]
    if 'gem' in e: d['g'] = e['gem']
    return d


def liste(L, tol): return [x for x in (eintrag(e, tol) for e in L) if x]


GROESSE = [0, 0]
def schreiben(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    with open(pfad, 'w', encoding='utf-8') as f: json.dump(daten, f, ensure_ascii=False, separators=(',', ':'))
    GROESSE[0] += 1; GROESSE[1] += os.path.getsize(pfad)
    if os.path.getsize(pfad) > 600_000: print(f'  groß: {pfad}: {os.path.getsize(pfad) / 1024:.0f} KB', file=sys.stderr)


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', s)[:24] or 'x'


def txt(*v): return next((x for x in v if isinstance(x, str) and x.strip()), '')


def gueltig(g): return g if g.is_valid else g.buffer(0)


# ---------- Natural Earth ----------
a0 = pyogrio.read_dataframe(os.path.join(A.ne, 'ne_10m_admin_0_countries.shp'))
a1 = pyogrio.read_dataframe(os.path.join(A.ne, 'ne_10m_admin_1_states_provinces.shp'))
ISO = {}
staaten = []
for _, r in a0.iterrows():
    iso = str(r['ISO_A2_EH']).lower()
    if not re.fullmatch(r'[a-z]{2}', iso): continue
    ISO[r['ADM0_A3']] = iso
    g = gueltig(r.geometry)
    alt = next((s for s in staaten if s['i'] == iso), None)
    if alt: alt['g'] = alt['g'].union(g); continue
    staaten.append({'i': iso, 'n': txt(r['NAME_DE'], r['NAME']), 'a': 'Land', 'g': g})
print(f'Natural Earth: {len(staaten)} Staaten, {len(a1)} Regionen', file=sys.stderr)
def teile_huellen(g):
    polys = list(g.geoms) if hasattr(g, 'geoms') else [g]
    gross = max(p.area for p in polys)
    return [[round(v, 2) for v in p.bounds] for p in polys if p.area >= gross * 0.002 or p.area > 0.05]
schreiben(os.path.join(A.aus, 'welt.json'), {'q': NE_Q, 'l': [{'i': s['i'], 'n': s['n'], 'h': teile_huellen(s['g'])} for s in staaten]})

def tol_fuer(g, basis):
    """große Länder gröber: Toleranz wächst mit der Ausdehnung"""
    teile = list(g.geoms) if hasattr(g, 'geoms') else [g]
    w, s_, o, n = max(teile, key=lambda p: p.area).bounds   # größter Teil (Alaska/Übersee sonst zu grob)
    return max(basis, ((o - w) ** 2 + (n - s_) ** 2) ** 0.5 / 1400)

ART = {'State': 'Bundesstaat', 'Province': 'Provinz', 'Region': 'Region', 'Department': 'Departamento', 'Metropolitan department': 'Département',
       'Overseas department': 'Überseedépartement', 'County': 'County', 'Prefecture': 'Präfektur', 'Canton': 'Kanton', 'Autonomous Community': 'Autonome Gemeinschaft',
       'Autonomous City': 'Autonome Stadt', 'Voivodeship': 'Woiwodschaft', 'District': 'Distrikt', 'Federal District': 'Bundesdistrikt', 'Territory': 'Territorium',
       'Municipality': 'Gemeinde', 'Governorate': 'Gouvernement', 'Oblast': 'Oblast', 'Republic': 'Republik', 'Island': 'Insel', 'Emirate': 'Emirat'}

# Staaten, deren NE-Einheiten Provinzen sind → zu echten Regionen zusammenfassen (deutsche Namen)
REGION_DE = {
    'it': {'Lombardia': 'Lombardei', 'Toscana': 'Toskana', 'Veneto': 'Venetien', 'Lazio': 'Latium', 'Campania': 'Kampanien', 'Trentino-Alto Adige': 'Trentino-Südtirol',
           'Piemonte': 'Piemont', "Valle d'Aosta": 'Aostatal', 'Liguria': 'Ligurien', 'Friuli-Venezia Giulia': 'Friaul-Julisch Venetien', 'Marche': 'Marken',
           'Umbria': 'Umbrien', 'Abruzzo': 'Abruzzen', 'Puglia': 'Apulien', 'Basilicata': 'Basilikata', 'Calabria': 'Kalabrien', 'Sicily': 'Sizilien', 'Sicilia': 'Sizilien',
           'Sardegna': 'Sardinien', 'Emilia-Romagna': 'Emilia-Romagna', 'Molise': 'Molise', 'Apulia': 'Apulien', 'Tuscany': 'Toskana', 'Lombardy': 'Lombardei'},
    'es': {'Cataluña': 'Katalonien', 'Andalucía': 'Andalusien', 'Islas Baleares': 'Balearen', 'Canary Is.': 'Kanarische Inseln', 'Canarias': 'Kanarische Inseln',
           'Valenciana': 'Valencia', 'Comunidad Valenciana': 'Valencia', 'País Vasco': 'Baskenland', 'Galicia': 'Galicien', 'Castilla y León': 'Kastilien und León',
           'Castilla-La Mancha': 'Kastilien-La Mancha', 'Aragón': 'Aragonien', 'Asturias': 'Asturien', 'Cantabria': 'Kantabrien', 'Foral de Navarra': 'Navarra',
           'Madrid': 'Madrid', 'Murcia': 'Murcia', 'Extremadura': 'Extremadura', 'La Rioja': 'La Rioja'},
    'fr': {'Provence-Alpes-Côte-d\'Azur': 'Provence-Alpes-Côte d’Azur', 'Corse': 'Korsika', 'Occitanie': 'Okzitanien', 'Normandie': 'Normandie', 'Bretagne': 'Bretagne',
           'Grand Est': 'Grand Est', 'Hauts-de-France': 'Hauts-de-France', 'Île-de-France': 'Île-de-France', 'Auvergne-Rhône-Alpes': 'Auvergne-Rhône-Alpes',
           'Nouvelle-Aquitaine': 'Nouvelle-Aquitaine', 'Bourgogne-Franche-Comté': 'Burgund-Franche-Comté', 'Centre-Val de Loire': 'Centre-Val de Loire', 'Pays de la Loire': 'Pays de la Loire'},
    'gb': {'England': 'England', 'Scotland': 'Schottland', 'Wales': 'Wales', 'Northern Ireland': 'Nordirland'},
}

# ---------- OpenStreetMap: Gemeinden und Stadtbezirke ----------
def osm_lesen(datei):
    import osmium
    out = []
    class H(osmium.SimpleHandler):
        def __init__(self):
            super().__init__(); self.fab = osmium.geom.WKBFactory()
        def area(self, a):
            t = a.tags
            lv = t.get('admin_level')
            if a.from_way() or t.get('boundary') != 'administrative' or not lv or not lv.isdigit() or not t.get('name'): return
            try: g = gueltig(wkb.loads(self.fab.create_multipolygon(a), hex=True))
            except Exception: return
            if g.is_empty: return
            out.append({'osm': a.orig_id(), 'lv': int(lv), 'n': t.get('name:de') or t.get('name'), 'n0': t.get('name'), 'g': g})
    H().apply_file(datei, locations=True, idx='flex_mem')
    return out

OSM = {}
def osm(name):
    if name not in OSM:
        f = os.path.join(A.osm or '', f'{name}-grenzen.pbf')
        try: OSM[name] = osm_lesen(f) if A.osm and os.path.exists(f) else []
        except Exception as e: print(f'  kaputt: {f}: {e}', file=sys.stderr); OSM[name] = []
        if not OSM[name]: print(f'  fehlt: {f}', file=sys.stderr)
    return OSM[name]

UMBENENNEN = {'New York County': 'Manhattan', 'Kings County': 'Brooklyn', 'Bronx County': 'Bronx', 'Queens County': 'Queens', 'Richmond County': 'Staten Island'}
TEIL_ART = {7: 'Stadtbezirk', 8: 'Stadtbezirk', 9: 'Stadtbezirk', 10: 'Stadtteil', 11: 'Viertel'}
def unterteilung(stadt, alle):
    """Bezirke/Viertel innerhalb einer Stadt: die zwei obersten Ebenen mit ≥ 2 Flächen"""
    G = stadt['g']; pg = G.buffer(0.0005)
    je = {}
    for x in alle:
        if x['lv'] <= stadt['lv'] or x['g'].area >= G.area * 0.9: continue
        if not pg.contains(x['g'].representative_point()): continue
        je.setdefault(x['lv'], []).append(x)
    stufen = [lv for lv in sorted(je) if 2 <= len(je[lv]) <= 150][:2]
    STUFE_ART = {9: 'Stadtbezirk', 10: 'Stadtteil', 11: 'Viertel'}
    out = []
    for lv in stufen:
        st = max(9, min(11, lv)) if len(stufen) < 2 else (9 if lv == stufen[0] else 10)
        out += [{'i': f"osm{x['osm']}", 'n': UMBENENNEN.get(x['n'], x['n']), 'a': STUFE_ART[st], 's': st, 'gem': stadt['i'], 'g': x['g']} for x in je[lv]]
    return out

# (OSM-Datei, Ebene der Gemeinden) je Staat → Gemeinden der Provinzen, in denen sie liegen
GEMEINDEN = {'it': [('it-taa', 8), ('it-lazio', 8), ('it-lombardia', 8), ('it-veneto', 8), ('it-toscana', 8), ('it-campania', 8)], 'es': [('es-baleares', 8)]}

# beliebte Städte: (Datei, Staat, Länge, Breite, Namen der Stadtgrenze)
STAEDTE = [
    ('bb-Amsterdam', 'nl', 4.9, 52.373, ['Amsterdam']), ('bb-Rotterdam', 'nl', 4.48, 51.92, ['Rotterdam']),
    ('bb-Barcelona', 'es', 2.17, 41.387, ['Barcelona']), ('bb-Madrid', 'es', -3.70, 40.417, ['Madrid']),
    ('bb-Lisbon', 'pt', -9.139, 38.722, ['Lissabon', 'Lisboa']), ('bb-Porto', 'pt', -8.611, 41.149, ['Porto']),
    ('bb-Paris', 'fr', 2.349, 48.853, ['Paris']), ('bb-Lyon', 'fr', 4.835, 45.764, ['Lyon']), ('bb-Marseille', 'fr', 5.37, 43.296, ['Marseille']), ('bb-Bordeaux', 'fr', -0.579, 44.838, ['Bordeaux']),
    ('bb-London', 'gb', -0.128, 51.507, ['Greater London', 'London']), ('bb-Edinburgh', 'gb', -3.19, 55.953, ['Edinburgh', 'City of Edinburgh']),
    ('bb-Dublin', 'ie', -6.26, 53.35, ['Dublin', 'Dublin City']), ('bb-Copenhagen', 'dk', 12.568, 55.676, ['Kopenhagen', 'København', 'Københavns Kommune']),
    ('bb-Stockholm', 'se', 18.07, 59.33, ['Stockholm', 'Stockholms kommun']), ('bb-Oslo', 'no', 10.75, 59.91, ['Oslo']), ('bb-Helsinki', 'fi', 24.94, 60.17, ['Helsinki']),
    ('bb-Prag', 'cz', 14.42, 50.087, ['Prag', 'Praha', 'Hlavní město Praha']), ('bb-Budapest', 'hu', 19.04, 47.498, ['Budapest']), ('bb-Warsaw', 'pl', 21.012, 52.23, ['Warschau', 'Warszawa']),
    ('bb-Cracow', 'pl', 19.94, 50.06, ['Krakau', 'Kraków']), ('bb-Bruessel', 'be', 4.352, 50.846, ['Brüssel', 'Région de Bruxelles-Capitale - Brussels Hoofdstedelijk Gewest', 'Bruxelles']),
    ('bb-Antwerpen', 'be', 4.40, 51.22, ['Antwerpen']), ('bb-Luxemburg', 'lu', 6.13, 49.61, ['Luxemburg', 'Luxembourg']), ('bb-Istanbul', 'tr', 28.98, 41.01, ['Istanbul', 'İstanbul']),
    ('bb-NewYork', 'us', -73.99, 40.73, ['City of New York', 'New York']), ('bb-LosAngeles', 'us', -118.24, 34.05, ['Los Angeles']), ('bb-SanFrancisco', 'us', -122.42, 37.77, ['San Francisco']),
    ('bb-Chicago', 'us', -87.63, 41.88, ['Chicago']), ('bb-Miami', 'us', -80.19, 25.77, ['Miami']), ('bb-WashingtonDC', 'us', -77.036, 38.9, ['Washington', 'District of Columbia']),
    ('bb-Toronto', 'ca', -79.38, 43.65, ['Toronto']), ('bb-Montreal', 'ca', -73.57, 45.5, ['Montréal', 'Montreal']), ('bb-Vancouver', 'ca', -123.12, 49.28, ['Vancouver']),
    ('bb-Sydney', 'au', 151.21, -33.87, ['City of Sydney', 'Council of the City of Sydney']), ('bb-Melbourne', 'au', 144.96, -37.81, ['Melbourne', 'City of Melbourne']),
    ('bb-Tokyo', 'jp', 139.76, 35.68, ['Tokio', 'Tokyo', '東京都']), ('bb-Bangkok', 'th', 100.5, 13.75, ['Bangkok', 'กรุงเทพมหานคร']),
    ('bb-CapeTown', 'za', 18.42, -33.92, ['Kapstadt', 'City of Cape Town', 'Cape Town']), ('bb-RiodeJaneiro', 'br', -43.2, -22.91, ['Rio de Janeiro']),
    ('bb-BuenosAires', 'ar', -58.38, -34.6, ['Buenos Aires', 'Ciudad Autónoma de Buenos Aires']), ('bb-MexicoCity', 'mx', -99.13, 19.43, ['Mexiko-Stadt', 'Ciudad de México']),
    ('bb-Seoul', 'kr', 126.98, 37.57, ['Seoul', '서울특별시']), ('bb-Zagreb', 'hr', 15.98, 45.81, ['Zagreb', 'Grad Zagreb']), ('bb-Ljubljana', 'si', 14.51, 46.05, ['Ljubljana']),
    ('bb-Riga', 'lv', 24.11, 56.95, ['Riga', 'Rīga']), ('bb-Tallinn', 'ee', 24.75, 59.44, ['Tallinn']), ('bb-Turin', 'it', 7.686, 45.07, ['Turin', 'Torino']),
]

def relationen(datei, nm):
    """Grenz-Relationen mit passendem Namen (auch unvollständige, die über den Auszug hinausragen)"""
    import osmium
    out = []
    class H(osmium.SimpleHandler):
        def relation(self, r):
            t = r.tags
            lv = t.get('admin_level') or ''
            if t.get('boundary') == 'administrative' and lv.isdigit() and 4 <= int(lv) <= 9 and any((t.get(k) or '').lower() in nm for k in ('name', 'name:de', 'name:en')):
                out.append({'osm': r.id, 'lv': int(lv), 'n': t.get('name:de') or t.get('name'), 'n0': t.get('name')})
    H().apply_file(os.path.join(A.osm, f'{datei}-grenzen.pbf'))
    return out

def umriss_holen(rid):
    """vollständiger Umriss einer Relation von polygons.openstreetmap.fr (zwischengespeichert)"""
    import urllib.request
    from shapely.geometry import shape
    pfad = os.path.join(A.osm, f'rel-{rid}.geojson')
    if not os.path.exists(pfad):
        try:
            req = urllib.request.Request(f'https://polygons.openstreetmap.fr/get_geojson.py?id={rid}&params=0', headers={'User-Agent': 'grenzen-build/1.0'})
            daten = urllib.request.urlopen(req, timeout=120).read()
            json.loads(daten)
            open(pfad, 'wb').write(daten)
        except Exception as e:
            print(f'  Umriss {rid} nicht geladen: {e}', file=sys.stderr); return None
    try:
        g = json.load(open(pfad))
        g = g['geometries'][0] if g.get('type') == 'GeometryCollection' else g
        return gueltig(shape(g))
    except Exception: return None

def stadt_finden(datei, lon, lat, namen):
    alle = osm(datei)
    pt = Point(lon, lat)
    nm = [n.lower() for n in namen]
    kand = [x for x in alle if 4 <= x['lv'] <= 9 and x['g'].contains(pt) and (x['n'].lower() in nm or (x['n0'] or '').lower() in nm)]
    if not kand and alle:
        for r in relationen(datei, nm):
            g = umriss_holen(r['osm'])
            if g is not None and not g.is_empty and g.contains(pt): kand.append({**r, 'g': g})
    if not kand: return None, alle
    # die kleinste passende Grenze mit Unterteilung
    for x in sorted(kand, key=lambda x: x['g'].area):
        x = {**x, 'i': f"osm{x['osm']}", 'a': 'Stadt'}
        if len(unterteilung(x, alle)) >= 2: return x, alle
    x = min(kand, key=lambda x: x['g'].area)
    return {**x, 'i': f"osm{x['osm']}", 'a': 'Stadt'}, alle

# ---------- je Staat schreiben ----------
for st in staaten:
    iso = st['i']
    if iso in FEIN: continue
    R = a1[a1['adm0_a3'].map(ISO) == iso]
    einheiten = [{'i': slug(txt(r['adm1_code'])), 'n': txt(r['name_de'], r['name'], r['name_alt']) or '–', 'a': ART.get(r['type_en'], txt(r['type_en']) or 'Region'), 'region': r['geonunit'] if iso == 'gb' else r['region'], 'g': gueltig(r.geometry)}
                 for _, r in R.iterrows() if r.geometry is not None]
    for e in einheiten:
        e['n'] = {'ita5459': 'Südtirol'}.get(e['i'], e['n'])
        e['n'] = re.sub(r'^(Département|Departement|Provinz|Province of|Region|Präfektur) ', '', e['n'])
        if not (isinstance(e['region'], str) and e['region']): e['region'] = e['n']
    zusammen = iso in REGION_DE
    if zusammen:
        regionen = {}
        for e in einheiten: regionen.setdefault(e['region'], []).append(e)
        oben = [{'i': slug(k), 'n': REGION_DE[iso].get(k, k), 'a': 'Region', 'g': unary_union([e['g'] for e in v]), 'unter': v} for k, v in regionen.items()]
    else:
        oben = [{**e, 'unter': []} for e in einheiten]
    # Gemeinden (OSM) den untersten Einheiten zuordnen
    kreise = [u for o in oben for u in (o['unter'] or [o])] if zusammen else []
    gem_je = {}
    gesehen = set()
    for datei, lv in GEMEINDEN.get(iso, []):
        alle = osm(datei)
        G = [{**x, 'i': f"osm{x['osm']}", 'a': 'Gemeinde'} for x in alle if x['lv'] == lv]
        T = [x for x in alle if x['lv'] > lv]
        if not G or not kreise: continue
        baum = STRtree([k['g'] for k in kreise])
        G = [g for g in G if g['osm'] not in gesehen]
        gesehen.update(g['osm'] for g in G)
        for g in G:
            p = g['g'].representative_point()
            k = next((kreise[j] for j in baum.query(p) if kreise[j]['g'].contains(p)), None)
            if k: gem_je.setdefault(id(k), []).append(g)
        # Randgemeinden aus Nachbarprovinzen: nur Provinzen, die zu ≥ 60 % mit Gemeinden bedeckt sind
        for k in kreise:
            G2 = gem_je.get(id(k))
            if G2 and not any(x.get('a') == 'Stadt' for x in G2) and sum(x['g'].area for x in G2) < k['g'].area * 0.6: del gem_je[id(k)]
        # Stadtteile großer Städte (Rom: Municipi …)
        for g in G:
            tl = [t for t in unterteilung({**g, 'lv': lv}, T)]
            if tl: g['teile'] = tl
    # beliebte Städte → als eigene „Kreise“ ihrer Region (bzw. Provinz)
    staedte = []
    for datei, siso, lon, lat, namen in STAEDTE:
        if siso != iso: continue
        s, alle = stadt_finden(datei, lon, lat, namen)
        if not s: print(f'  Stadt nicht gefunden: {datei}', file=sys.stderr); continue
        s['teile'] = unterteilung(s, alle)
        s['pt'] = Point(lon, lat)
        staedte.append(s)
    for s in staedte:
        p = s['pt']
        if zusammen:
            k = next((k for k in kreise if k['g'].contains(p)), None)
            if k: gem_je.setdefault(id(k), []).insert(0, s)
        else:
            o = next((o for o in oben if o['g'].contains(p)), None)
            if o: o['unter'].append(s); gem_je[id(s)] = [s]
    # Dateien
    for o in oben:
        U = o['unter']
        if not U: continue
        if zusammen:
            o['f'] = 1
            schreiben(os.path.join(A.aus, iso, f"{o['i']}.json"), {'q': NE_Q, 'r': [], 'k': liste([{**u, 'f': 1} if id(u) in gem_je else u for u in U], tol_fuer(o['g'], 300 * M))})
        else:
            o['f'] = 1
            schreiben(os.path.join(A.aus, iso, f"{o['i']}.json"), {'q': OSM_Q, 'r': [], 'k': liste([{**u, 'f': 1} if id(u) in gem_je else u for u in U], 60 * M)})
        for u in U:
            G = gem_je.get(id(u))
            if not G: continue
            T = [{**t} for g in G for t in g.get('teile', [])]
            T.sort(key=lambda x: (x['s'], x['n']))
            d = {'q': OSM_Q, 'g': liste(G, 12 * M)}
            t = liste(T, 8 * M)
            if t: d['t'] = t; d['qt'] = OSM_Q
            schreiben(os.path.join(A.aus, iso, o['i'], f"{u['i']}.json"), d)
    tg = tol_fuer(st['g'], 400 * M)
    schreiben(os.path.join(A.aus, f'{iso}.json'), {'q': NE_Q, 'd': eintrag(st, tg * 2), 'l': liste(oben, tg)})

print(f'{GROESSE[0]} Dateien, zusammen {GROESSE[1] / 1e6:.1f} MB', file=sys.stderr)
