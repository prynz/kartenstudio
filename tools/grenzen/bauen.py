#!/usr/bin/env python3
"""Grenzen-Dateien für „Gebiet hervorheben“ bauen (läuft einmal, Ergebnis liegt in static/grenzen/).

Quellen:
  Deutschland  Amtliche Verwaltungsgrenzen VG250 (© BKG, dl-de/by-2-0): Land, Länder, Regierungsbezirke, Kreise, Gemeinden
               – DE_VG250.gpkg aus daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/ (…utm32s.gpkg.ebenen.zip)
               Stadtteile aus OpenStreetMap (ODbL), admin_level 9–11
  Österreich   alles aus OpenStreetMap (ODbL): admin_level 2 (Staat), 4 (Bundesland), 6 (Bezirk), 8 (Gemeinde), 9–11 (Stadtteile)

Vorbereitung (osmium-tool): nur die Grenz-Relationen herausziehen, das macht alles Weitere schnell
  osmium tags-filter germany-latest.osm.pbf r/boundary=administrative -o de-grenzen.pbf
  osmium tags-filter austria-latest.osm.pbf r/boundary=administrative -o at-grenzen.pbf

Aufruf:  python3 tools/grenzen/bauen.py --vg DE_VG250.gpkg --de-osm de-grenzen.pbf --at-osm at-grenzen.pbf static/grenzen
Pakete:  pip install geopandas pyogrio pyproj shapely osmium

Aufbau der Ausgabe (alles klein, wird erst bei Bedarf geladen):
  <land>.json                Staat + Bundesländer (grob, zum Finden)            land = de | at
  <land>/<bl>.json           Regierungsbezirke (nur DE) + Kreise/Bezirke eines Bundeslands
  <land>/<bl>/<kreis>.json   Gemeinden + Stadtteile eines Kreises/Bezirks
Je Gebiet {i: Kennung, n: Name, a: Art, b: [w,s,o,n], p: Ringe}; Stadtteile zusätzlich s (OSM-Ebene), g (Gemeinde).
Umrisse: je Ring Ganzzahlen (Grad × 1e5), erster Punkt absolut, danach Differenzen.
"""
import argparse, json, os, re, sys
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import transform
from shapely import wkb, STRtree
from pyproj import Transformer

ap = argparse.ArgumentParser()
ap.add_argument('aus')
ap.add_argument('--vg')
ap.add_argument('--de-osm')
ap.add_argument('--at-osm')
ap.add_argument('--ch-osm')
A = ap.parse_args()

# gemeinsame metrische Projektion für beide Länder (ETRS89-LAEA Europa)
zu_wgs = Transformer.from_crs('EPSG:3035', 'EPSG:4326', always_xy=True).transform
von_wgs = Transformer.from_crs('EPSG:4326', 'EPSG:3035', always_xy=True).transform
OSM_Q = '© OpenStreetMap-Mitwirkende (ODbL)'
VG_Q = '© BKG 2026 dl-de/by-2-0'

# Vereinfachung in Metern je Ebene
TOL = {'staat': 900, 'bl': 450, 'rbz': 90, 'kreis': 70, 'gem': 12, 'teil': 8}


def kodieren(g, tol):
    """metrische Fläche vereinfachen, nach WGS84, als Differenzen-Ganzzahlen"""
    g = g.simplify(tol, preserve_topology=True)
    if g.is_empty: return None
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    groesste = max((p.area for p in polys), default=0)
    out = []
    for p in polys:
        if p.area < groesste * 0.0005 or p.area < tol * tol * 4: continue
        ringe = []
        for r in [p.exterior, *p.interiors]:
            if r is not p.exterior and r.length < tol * 6: continue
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


def eintrag(e, tol):
    p = kodieren(e['g'], tol)
    if not p: return None
    d = {'i': e['i'], 'n': e['n'], 'a': e['a'], 'b': huelle(e['g']), 'p': p}
    if 's' in e: d['s'] = e['s']
    if 'gem' in e: d['g'] = e['gem']
    return d


def liste(L, tol):
    return [x for x in (eintrag(e, tol) for e in L) if x]


GROESSE = [0, 0]
def schreiben(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    with open(pfad, 'w', encoding='utf-8') as f: json.dump(daten, f, ensure_ascii=False, separators=(',', ':'))
    GROESSE[0] += 1; GROESSE[1] += os.path.getsize(pfad)
    if os.path.getsize(pfad) > 400_000: print(f'  groß: {pfad}: {os.path.getsize(pfad) / 1024:.0f} KB', file=sys.stderr)


def innen(gross, klein):
    """klein (Liste) → je Element von gross (Liste) die Elemente, deren Mittelpunkt darin liegt"""
    baum = STRtree([g['g'] for g in gross])
    zu = [[] for _ in gross]
    for k in klein:
        pt = k['g'].representative_point()
        for j in baum.query(pt):
            if gross[j]['g'].contains(pt):
                zu[j].append(k); break
    return zu


def osm_lesen(datei, stufen):
    """Flächen der Grenz-Relationen mit admin_level in stufen"""
    import osmium
    out = []
    class H(osmium.SimpleHandler):
        def __init__(self):
            super().__init__(); self.fab = osmium.geom.WKBFactory()
        def area(self, a):
            t = a.tags
            lv = t.get('admin_level')
            if a.from_way() or t.get('boundary') != 'administrative' or lv not in stufen or not t.get('name'): return
            try:
                g = transform(von_wgs, wkb.loads(self.fab.create_multipolygon(a), hex=True))
            except Exception:
                return
            if not g.is_valid: g = g.buffer(0)
            if g.is_empty: return
            out.append({'osm': a.orig_id(), 'lv': int(lv), 'n': t.get('name:de') or t.get('name'), 'gkz': t.get('ref:at:gkz') or '', 'ref': t.get('ref') or '', 'g': g})
    H().apply_file(datei, locations=True, idx='flex_mem')
    return out


TEIL_ART = {9: 'Stadtbezirk', 10: 'Stadtteil', 11: 'Viertel'}
def teile_zu(gemeinden, teile):
    """Stadtteile ihrer Gemeinde zuordnen; Teile, die (fast) die ganze Gemeinde sind, fallen weg"""
    zu = innen(gemeinden, teile)
    for gm, T in zip(gemeinden, zu):
        gm['teile'] = [{'i': f"osm{t['osm']}", 'n': t['n'], 'a': TEIL_ART[t['lv']], 's': t['lv'], 'gem': gm['i'], 'g': t['g']}
                       for t in T if t['g'].area < gm['g'].area * 0.92]


def kreis_dateien(land, bl, kreise_gem, q):
    for k, G in kreise_gem:
        T = [t for gm in G for t in gm.get('teile', [])]
        T.sort(key=lambda x: (x['s'], x['n']))
        d = {'q': q, 'g': liste(G, TOL['gem'])}
        t = liste(T, TOL['teil'])
        if t: d['t'] = t; d['qt'] = OSM_Q
        schreiben(os.path.join(A.aus, land, bl, f"{k['i']}.json"), d)


# ---------- Deutschland ----------
if A.vg:
    import pyogrio
    def vg(lay):
        df = pyogrio.read_dataframe(A.vg, layer=lay)
        df = df[df['GF'] == 4].to_crs('EPSG:3035')  # 4 = Landfläche (ohne Bodensee usw.)
        return [{'i': r['ARS'], 'n': r['GEN'], 'a': r['BEZ'], 'g': r.geometry if r.geometry.is_valid else r.geometry.buffer(0)} for _, r in df.iterrows()]
    sta, lan, rbz, krs, gem = vg('vg250_sta'), vg('vg250_lan'), vg('vg250_rbz'), vg('vg250_krs'), vg('vg250_gem')
    gem = [g for g in gem if 'gemeindefrei' not in g['a'].lower()]
    print(f'DE: {len(lan)} Länder, {len(rbz)} Bezirke, {len(krs)} Kreise, {len(gem)} Gemeinden', file=sys.stderr)
    sta[0]['a'] = 'Land'; sta[0]['n'] = 'Deutschland'
    for l in lan: l['a'] = 'Bundesland'
    schreiben(os.path.join(A.aus, 'de.json'), {'q': VG_Q, 'd': eintrag(sta[0], TOL['staat']), 'l': liste(lan, TOL['bl'])})
    if A.de_osm:
        teile = osm_lesen(A.de_osm, {'9', '10', '11'})
        print(f'DE: {len(teile)} Stadtteile aus OSM', file=sys.stderr)
        teile_zu(gem, teile)
    for l in lan:
        R = [r for r in rbz if r['i'].startswith(l['i'])]
        K = [k for k in krs if k['i'].startswith(l['i'])]
        schreiben(os.path.join(A.aus, 'de', f"{l['i']}.json"), {'q': VG_Q, 'r': liste(R, TOL['rbz']), 'k': liste(K, TOL['kreis'])})
        kreis_dateien('de', l['i'], [(k, [g for g in gem if g['i'].startswith(k['i'])]) for k in K], VG_Q)

# ---------- Österreich und Schweiz (alles aus OSM) ----------
def osm_staat(datei, iso, namen, cfg):
    """Staat (2) › Bundesland/Kanton (4) › Bezirk (6) › Gemeinde (8) › Stadtteile (9–11)"""
    alle = osm_lesen(datei, {'2', '4', '6', '8', '9', '10', '11'})
    staat = [x for x in alle if x['lv'] == 2 and x['n'] in namen]
    if not staat: sys.exit(f'{iso}: Staatsgrenze fehlt')
    staat = max(staat, key=lambda x: x['g'].area)
    drin = lambda x: staat['g'].contains(x['g'].representative_point())
    def stufe(lv): return [x for x in alle if x['lv'] == lv and drin(x)]
    bl, bez, gemA, teileA = stufe(4), stufe(6), stufe(8), [x for x in alle if x['lv'] >= 9 and drin(x)]
    print(f'{iso}: {len(bl)} Länder, {len(bez)} Bezirke, {len(gemA)} Gemeinden, {len(teileA)} Stadtteile', file=sys.stderr)
    for b in bl: b.update(i=cfg['bl_id'](b), a=cfg['bl_art'])
    for t in teileA: t['n'] = re.sub(r'^Katastralgemeinde ', '', t['n'])
    for b in bez:
        b.update(i=cfg['bez_id'](b), a='Bezirk')
        b['n'] = re.sub(r'^(Bezirk|Verwaltungskreis|Wahlkreis|District d[eu]s? |District de la |Distretto d[ie] |Regiun )\s*', '', b['n'])
    for g in gemA: g.update(i=cfg['gem_id'](g), a='Gemeinde')
    schreiben(os.path.join(A.aus, f'{iso}.json'), {'q': OSM_Q, 'd': {**eintrag({**staat, 'i': iso, 'a': 'Land'}, TOL['staat']), 'n': namen[0]}, 'l': liste(bl, TOL['bl'])})
    # Bezirk ohne eigene Gemeinden (Statutarstadt) → die Stadt selbst ist die Gemeinde;
    # Land/Kanton ohne Bezirke (Wien, Basel-Stadt, Genf) → das Land ist Bezirk (und notfalls Gemeinde)
    bez_je_bl = innen(bl, bez)
    for b, B in zip(bl, bez_je_bl):
        if not B: B.append({**b, 'a': cfg['bl_art']})
    gem_je_bez = {id(x): G for B in bez_je_bl for x, G in zip(B, innen(B, gemA))}
    for B in bez_je_bl:
        for x in B:
            G = gem_je_bez[id(x)]
            if not G: G.append({**x, 'a': 'Stadt'})
            if len(G) == 1 and G[0]['n'] == x['n']: x['a'] = G[0]['a'] = 'Stadt'
    teile_zu([g for B in bez_je_bl for x in B for g in gem_je_bez[id(x)]], teileA)
    for b, B in zip(bl, bez_je_bl):
        schreiben(os.path.join(A.aus, iso, f"{b['i']}.json"), {'q': OSM_Q, 'r': [], 'k': liste(B, TOL['kreis'])})
        kreis_dateien(iso, b['i'], [(x, gem_je_bez[id(x)]) for x in B], OSM_Q)

def ziffern(x, laenge):
    g = re.sub(r'\D', '', x['gkz'])
    return g if len(g) == laenge else f"osm{x['osm']}"

if A.at_osm:
    BL = {'Burgenland': '1', 'Kärnten': '2', 'Niederösterreich': '3', 'Oberösterreich': '4', 'Salzburg': '5', 'Steiermark': '6', 'Tirol': '7', 'Vorarlberg': '8', 'Wien': '9'}
    osm_staat(A.at_osm, 'at', ['Österreich', 'Austria'], {'bl_art': 'Bundesland', 'bl_id': lambda b: BL.get(b['n']) or ziffern(b, 1), 'bez_id': lambda b: ziffern(b, 3), 'gem_id': lambda g: ziffern(g, 5)})

if A.ch_osm:
    osm_staat(A.ch_osm, 'ch', ['Schweiz', 'Switzerland', 'Suisse'], {
        'bl_art': 'Kanton',
        'bl_id': lambda b: b['ref'].lower() if re.fullmatch(r'[A-Za-z]{2}', b['ref']) else f"osm{b['osm']}",
        'bez_id': lambda b: f"osm{b['osm']}", 'gem_id': lambda g: f"osm{g['osm']}"})

print(f'{GROESSE[0]} Dateien, zusammen {GROESSE[1] / 1e6:.1f} MB', file=sys.stderr)
