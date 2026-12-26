#!/usr/bin/env python3
"""Zusatz-Gebiete für „Gebiet hervorheben“: Postleitzahlen und Natur (Parks, Wälder, Seen, Inseln, Schutzgebiete).

Läuft NACH bauen.py und liest dessen Kreis-/Gemeinde-Dateien aus static/grenzen/ (DE, AT, CH).
Je Kreis/Bezirk entstehen zwei kleine Zusatzdateien neben <kreis>.json:
  <kreis>.z.json   {q, z: [{i, n: PLZ, o: Ort, a: 'Postleitzahl', b, p, g: [Gemeinde-Kennungen]}]}
  <kreis>.n.json   {q, n: [{i, n, a: Park|Garten|Wald|See|Insel|Naturschutzgebiet|Nationalpark, b, p}]}
Quelle: © OpenStreetMap-Mitwirkende (ODbL).

Vorbereitung (osmium-tool), je Land:
  osmium tags-filter <land>-latest.osm.pbf r/boundary=postal_code wr/leisure=park,garden,nature_reserve \\
     wr/landuse=forest wr/natural=wood,water wr/place=island,islet wr/boundary=national_park,protected_area -o <land>-zusatz.pbf
Aufruf:  python3 tools/grenzen/zusatz.py static/grenzen de=de-zusatz.pbf at=at-zusatz.pbf ch=ch-zusatz.pbf ch-plz=AMTOVZ_ZIP.shp

Schweiz: In OSM sind kaum Postleitzahl-Flächen eingetragen → amtliches Ortschaftenverzeichnis von swisstopo
(frei nutzbar mit Quellenangabe „© swisstopo“, https://www.swisstopo.admin.ch/ogd-conditions):
  data.geo.admin.ch/ch.swisstopo-vd.ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz_2056.shp.zip
  (AMTOVZ_ZIP.shp; die Ortsnamen liest das Skript aus AMTOVZ_LOCALITY.shp im selben Ordner)
"""
import json, math, os, re, sys
from collections import defaultdict
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import transform, unary_union
from shapely import wkb, STRtree
from pyproj import Transformer

zu_wgs = Transformer.from_crs('EPSG:3035', 'EPSG:4326', always_xy=True).transform
von_wgs = Transformer.from_crs('EPSG:4326', 'EPSG:3035', always_xy=True).transform
OSM_Q = '© OpenStreetMap-Mitwirkende (ODbL)'
AUS = sys.argv[1]
QUELLEN = dict(a.split('=', 1) for a in sys.argv[2:])
CH_PLZ = QUELLEN.pop('ch-plz', None)
SWISSTOPO_Q = '© swisstopo'


def plz_swisstopo(datei):
    import pyogrio
    z = pyogrio.read_dataframe(datei).to_crs('EPSG:3035')
    orte = pyogrio.read_dataframe(os.path.join(os.path.dirname(datei), 'AMTOVZ_LOCALITY.shp'), read_geometry=False)
    name = dict(zip(orte['LOCALITYID'], orte['NAME']))
    je = defaultdict(list)
    for _, r in z.iterrows():
        g = r.geometry if r.geometry.is_valid else r.geometry.buffer(0)
        if not g.is_empty: je[str(r['ZIP4'])].append((g, name.get(r['FK_LOCALIT'], '')))
    out = []
    for code, L in je.items():
        g = unary_union([x[0] for x in L])
        ort = max(L, key=lambda x: x[0].area)[1]
        out.append({'code': code, 'ort': ort, 'g': g if g.is_valid else g.buffer(0)})
    return out

# Mindestgröße in m² je Art (kleiner = zu klein fürs Poster bzw. zu viele)
MIN = {'Park': 8_000, 'Garten': 8_000, 'Wald': 150_000, 'See': 20_000, 'Insel': 10_000, 'Naturschutzgebiet': 100_000, 'Nationalpark': 1}
# höchstens so viele je Kreis und Art (die größten)
MAX_JE = {'Park': 120, 'Garten': 40, 'Wald': 80, 'See': 80, 'Insel': 40, 'Naturschutzgebiet': 60, 'Nationalpark': 10}
STEHGEWAESSER = {None, '', 'lake', 'reservoir', 'pond', 'lagoon', 'oxbow', 'basin', 'lock', 'quarry_lake', 'natural'}


def dekodieren(p):
    """kodierte Ringe (bauen.py) → shapely, metrisch"""
    polys = []
    for poly in p or []:
        ringe = []
        for flach in poly:
            x = y = 0; ring = []
            for i in range(0, len(flach), 2):
                x += flach[i]; y += flach[i + 1]
                ring.append(von_wgs(x / 1e5, y / 1e5))
            if len(ring) >= 3: ringe.append(ring)
        if ringe:
            try: polys.append(Polygon(ringe[0], ringe[1:]))
            except Exception: pass
    g = MultiPolygon(polys) if polys else Polygon()
    return g if g.is_valid else g.buffer(0)


def kodieren(g, tol):
    g = g.simplify(tol, preserve_topology=True)
    if g.is_empty: return None
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    groesste = max((p.area for p in polys), default=0)
    out = []
    for p in polys:
        if p.area < groesste * 0.002 or p.area < tol * tol * 4: continue
        ringe = []
        for r in [p.exterior, *p.interiors]:
            if r is not p.exterior and r.length < tol * 10: continue
            flach, px, py = [], 0, 0
            for i, (x, y) in enumerate(r.coords):
                lon, lat = zu_wgs(x, y)
                ix, iy = round(lon * 1e5), round(lat * 1e5)
                if i and ix == px and iy == py: continue
                flach += [ix - px, iy - py] if i else [ix, iy]
                px, py = ix, iy
            if len(flach) >= 8: ringe.append(flach)
        if ringe: out.append(ringe)
    return out or None


def huelle(g):
    w, s, o, n = transform(zu_wgs, g).bounds
    return [round(w, 4), round(s, 4), round(o, 4), round(n, 4)]


def tol_fuer(g):
    """Vereinfachung nach Größe: kleine Parks fein, große Wälder gröber (2–30 m)"""
    return max(2.0, min(30.0, math.sqrt(max(g.area, 1)) / 160))


def art_von(t):
    if t.get('boundary') == 'postal_code': return 'PLZ'
    if t.get('boundary') == 'national_park' or t.get('protect_class') == '2': return 'Nationalpark'
    if t.get('leisure') == 'nature_reserve' or (t.get('boundary') == 'protected_area' and t.get('protect_class') in ('1', '1a', '1b', '3', '4', '5')): return 'Naturschutzgebiet'
    if t.get('leisure') == 'park': return 'Park'
    if t.get('leisure') == 'garden' and t.get('garden:type') not in ('residential', 'community', 'private') and t.get('access') not in ('private', 'no'): return 'Garten'
    if t.get('landuse') == 'forest' or t.get('natural') == 'wood': return 'Wald'
    if t.get('natural') == 'water' and t.get('water') in STEHGEWAESSER: return 'See'
    if t.get('place') in ('island', 'islet'): return 'Insel'
    return None


def lesen(datei):
    import osmium
    plz, natur = [], []
    class H(osmium.SimpleHandler):
        def __init__(self):
            super().__init__(); self.fab = osmium.geom.WKBFactory()
        def area(self, a):
            t = {k: v for k, v in a.tags}
            art = art_von(t)
            if not art: return
            if art == 'PLZ':
                code = (t.get('postal_code') or t.get('ref') or '').strip()
                if not re.fullmatch(r'\d{4,5}', code) or a.from_way(): return
            elif not (t.get('name:de') or t.get('name')): return
            try: g = transform(von_wgs, wkb.loads(self.fab.create_multipolygon(a), hex=True))
            except Exception: return
            if not g.is_valid: g = g.buffer(0)
            if g.is_empty: return
            if art == 'PLZ':
                ort = re.sub(r'^\s*\d{4,5}\s*', '', t.get('note') or t.get('name') or '')
                ort = '' if re.fullmatch(r'\d*', ort) else ort.split(',')[0].strip()
                plz.append({'code': code, 'ort': ort, 'g': g})
            elif g.area >= MIN[art]:
                natur.append({'osm': ('w' if a.from_way() else 'r') + str(a.orig_id()), 'n': (t.get('name:de') or t.get('name')).strip(), 'a': art, 'g': g})
    H().apply_file(datei, locations=True, idx='flex_mem')
    return plz, natur


def zusammenfassen(natur):
    """gleicher Name + gleiche Art, nah beieinander (< 300 m) → ein Gebiet (Wälder sind oft gestückelt)"""
    gruppen = defaultdict(list)
    for e in natur: gruppen[(e['a'], e['n'].lower())].append(e)
    out = []
    for (_, _), L in gruppen.items():
        if len(L) == 1: out.append(L[0]); continue
        rest = L[:]
        while rest:
            haufen = [rest.pop()]
            wuchs = True
            while wuchs:
                wuchs = False
                for e in rest[:]:
                    if any(e['g'].distance(h['g']) < 300 for h in haufen):
                        haufen.append(e); rest.remove(e); wuchs = True
            if len(haufen) == 1: out.append(haufen[0]); continue
            g = unary_union([h['g'] for h in haufen])
            out.append({**max(haufen, key=lambda h: h['g'].area), 'g': g if g.is_valid else g.buffer(0)})
    return out


GROESSE = [0, 0]
def schreiben(pfad, daten):
    with open(pfad, 'w', encoding='utf-8') as f: json.dump(daten, f, ensure_ascii=False, separators=(',', ':'))
    GROESSE[0] += 1; GROESSE[1] += os.path.getsize(pfad)
    if os.path.getsize(pfad) > 500_000: print(f'  groß: {pfad}: {os.path.getsize(pfad) / 1024:.0f} KB', file=sys.stderr)


for staat, datei in QUELLEN.items():
    top = json.load(open(os.path.join(AUS, f'{staat}.json'), encoding='utf-8'))
    kreise = []  # {pfad, g, gem: [(id, g)]}
    for l in top['l']:
        Lp = os.path.join(AUS, staat, f"{l['i']}.json")
        if not os.path.exists(Lp): continue
        for k in json.load(open(Lp, encoding='utf-8'))['k']:
            Kp = os.path.join(AUS, staat, l['i'], f"{k['i']}.json")
            if not os.path.exists(Kp): continue
            K = json.load(open(Kp, encoding='utf-8'))
            kreise.append({'pfad': Kp[:-5], 'g': dekodieren(k['p']), 'gem': [(g['i'], dekodieren(g['p'])) for g in K.get('g', [])]})
    print(f'{staat}: {len(kreise)} Kreise, lese {datei} …', file=sys.stderr)
    plz, natur = lesen(datei)
    plz_q = OSM_Q
    if staat == 'ch' and CH_PLZ:
        plz, plz_q = plz_swisstopo(CH_PLZ), SWISSTOPO_Q
    natur = zusammenfassen(natur)
    print(f'{staat}: {len(plz)} Postleitzahl-Gebiete, {len(natur)} Naturflächen', file=sys.stderr)
    baum = STRtree([k['g'] for k in kreise])

    # Postleitzahlen: in jeden Kreis, den sie nennenswert berühren; dazu die berührten Gemeinden
    je_kreis_z = defaultdict(list)
    for z in plz:
        g = z['g']; tol = 12
        kod = None
        for j in baum.query(g):
            k = kreise[j]
            try: anteil = k['g'].intersection(g).area
            except Exception: continue
            if anteil < g.area * 0.03 and anteil < k['g'].area * 0.03: continue
            gem = []
            for gi, gg in k['gem']:
                try: a = gg.intersection(g).area
                except Exception: continue
                if a > g.area * 0.02 or a > gg.area * 0.02: gem.append(gi)
            if kod is None: kod = kodieren(g, tol)
            if not kod: break
            je_kreis_z[j].append({'i': 'plz' + z['code'], 'n': z['code'], 'o': z['ort'], 'a': 'Postleitzahl', 'b': huelle(g), 'p': kod, 'g': gem})

    # Natur: in jeden Kreis, den sie deutlich berührt (große Seen/Wälder/Schutzgebiete über mehrere Kreise),
    # mindestens aber in den mit der größten Überschneidung
    je_kreis_n = defaultdict(list)
    for e in natur:
        g = e['g']; best, ziel, treffer = 0, None, []
        for j in baum.query(g):
            try: a = kreise[j]['g'].intersection(g).area
            except Exception: continue
            if a > best: best, ziel = a, j
            if a >= g.area * 0.15 or (g.area > 2e6 and a >= g.area * 0.02): treffer.append(j)
        for j in treffer or ([ziel] if ziel is not None else []): je_kreis_n[j].append(e)
    for j, k in enumerate(kreise):
        Z = sorted({z['i']: z for z in je_kreis_z.get(j, [])}.values(), key=lambda z: z['n'])
        if Z: schreiben(k['pfad'] + '.z.json', {'q': plz_q, 'z': Z})
        N = []
        nach_art = defaultdict(list)
        for e in je_kreis_n.get(j, []): nach_art[e['a']].append(e)
        for art, L in nach_art.items():
            for e in sorted(L, key=lambda e: -e['g'].area)[:MAX_JE[art]]:
                p = kodieren(e['g'], tol_fuer(e['g']))
                if p: N.append({'i': 'osm' + e['osm'], 'n': e['n'], 'a': art, 'b': huelle(e['g']), 'p': p})
        if N: schreiben(k['pfad'] + '.n.json', {'q': OSM_Q, 'n': sorted(N, key=lambda e: (e['a'], e['n']))})

print(f'{GROESSE[0]} Dateien, zusammen {GROESSE[1] / 1e6:.1f} MB', file=sys.stderr)
