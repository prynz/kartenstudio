#!/usr/bin/env python3
"""Grenzen-Dateien für „Gebiet hervorheben“ bauen (läuft einmal, Ergebnis liegt in static/grenzen/).

Quellen:
  * Amtliche Verwaltungsgrenzen VG250 (© BKG, dl-de/by-2-0): Länder, Regierungsbezirke, Kreise, Gemeinden
    – Datei DE_VG250.gpkg aus daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/ (…utm32s.gpkg.ebenen.zip)
  * Stadtteile aus OpenStreetMap (ODbL): .osm.pbf-Ausschnitte (admin_level 9–11)

Aufruf:  python3 tools/grenzen/bauen.py <DE_VG250.gpkg> <ausgabe-ordner> --land 09 [--osm datei.osm.pbf …]
Pakete:  pip install geopandas pyogrio pyproj shapely osmium

Aufbau der Ausgabe (alles klein, wird erst bei Bedarf geladen):
  de.json               alle Länder (grob, nur zum Finden)
  de/<land>.json        Regierungsbezirke + Kreise eines Landes
  de/<land>/<kreis>.json Gemeinden + Stadtteile eines Kreises
Umrisse: je Ring Ganzzahlen (Grad × 1e5), erster Punkt absolut, danach Differenzen.
"""
import argparse, json, os, sys
import pyogrio
from shapely.geometry import shape, mapping, MultiPolygon, Polygon
from shapely.ops import transform  # noqa
from pyproj import Transformer

ap = argparse.ArgumentParser()
ap.add_argument('gpkg'); ap.add_argument('aus')
ap.add_argument('--land', action='append', default=[])
ap.add_argument('--osm', action='append', default=[])
A = ap.parse_args()

zu_wgs = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True).transform
zu_utm = Transformer.from_crs('EPSG:4326', 'EPSG:25832', always_xy=True).transform

def kodieren(geom_utm, tol):
    """UTM-Fläche vereinfachen, nach WGS84, als Differenzen-Ganzzahlen"""
    g = geom_utm.simplify(tol, preserve_topology=True)
    if g.is_empty: return None
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    groesste = max((p.area for p in polys), default=0)
    out = []
    for p in polys:
        if p.area < groesste * 0.0005 or p.area < tol * tol * 4: continue
        ringe = []
        for r in [p.exterior, *p.interiors]:
            if r.length < tol * 6 and r is not p.exterior: continue
            pts = [zu_wgs(x, y) for x, y in r.coords]
            flach, px, py = [], 0, 0
            for i, (x, y) in enumerate(pts):
                ix, iy = round(x * 1e5), round(y * 1e5)
                if i and ix == px and iy == py: continue
                flach += [ix - px, iy - py] if i else [ix, iy]
                px, py = ix, iy
            if len(flach) >= 8: ringe.append(flach)
        if ringe: out.append(ringe)
    return out or None

def huelle(geom_utm):
    w, s, o, n = transform(zu_wgs, geom_utm).bounds
    return [round(w, 4), round(s, 4), round(o, 4), round(n, 4)]

def schreiben(pfad, daten):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    with open(pfad, 'w', encoding='utf-8') as f: json.dump(daten, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{pfad}: {os.path.getsize(pfad) / 1024:.0f} KB', file=sys.stderr)

def lesen(lay):
    df = pyogrio.read_dataframe(A.gpkg, layer=lay)
    return df[df['GF'] == 4]   # 4 = Landfläche (ohne Gewässerflächen wie Bodensee)

QUELLE_VG = '© BKG ' + '2026' + ' dl-de/by-2-0'
lan, rbz, krs, gem = lesen('vg250_lan'), lesen('vg250_rbz'), lesen('vg250_krs'), lesen('vg250_gem')

def eintrag(row, tol, art=None):
    g = row.geometry
    return {'i': row['ARS'], 'n': row['GEN'], 'a': art or row['BEZ'], 'b': huelle(g), 'p': kodieren(g, tol)}

# Länder (grob) – nur zum Finden, in welchem Land ein Punkt liegt; Bundesland-Umriss für die Hervorhebung
sta = lesen('vg250_sta')
schreiben(os.path.join(A.aus, 'de.json'), {'q': QUELLE_VG, 'd': [eintrag(r, 900, 'Land') for _, r in sta.iterrows()][0], 'l': [eintrag(r, 500, 'Bundesland') for _, r in lan.iterrows()]})

# Stadtteile aus OpenStreetMap (admin_level 9–11) sammeln
teile = []
if A.osm:
    import osmium
    STUFE = {'9': 'Stadtbezirk', '10': 'Stadtteil', '11': 'Stadtviertel'}
    class H(osmium.SimpleHandler):
        def __init__(self):
            super().__init__(); self.fab = osmium.geom.WKBFactory()
        def area(self, a):
            t = a.tags
            if a.from_way() or t.get('boundary') != 'administrative' or t.get('admin_level') not in STUFE or not t.get('name'): return
            try:
                from shapely import wkb
                g = wkb.loads(self.fab.create_multipolygon(a), hex=True)
            except Exception:
                return
            teile.append({'n': t.get('name'), 'a': STUFE[t.get('admin_level')], 'stufe': int(t.get('admin_level')), 'osm': a.orig_id(), 'g': transform(zu_utm, g)})
    for f in A.osm:
        H().apply_file(f, locations=True, idx='flex_mem')
    print(f'Stadtteile aus OSM: {len(teile)}', file=sys.stderr)

for land in A.land:
    R = rbz[rbz['ARS'].str.startswith(land)]
    K = krs[krs['ARS'].str.startswith(land)]
    schreiben(os.path.join(A.aus, 'de', f'{land}.json'), {
        'q': QUELLE_VG,
        'r': [eintrag(r, 90) for _, r in R.iterrows()],
        'k': [eintrag(r, 70) for _, r in K.iterrows()],
    })
    G = gem[gem['ARS'].str.startswith(land)]
    G = G[~G['BEZ'].str.contains('gemeindefrei', case=False)]
    for _, k in K.iterrows():
        GK = G[G['ARS'].str.startswith(k['ARS'])]
        gl = [eintrag(r, 10) for _, r in GK.iterrows()]
        tl = []
        for t in teile:
            pt = t['g'].representative_point()
            for _, gr in GK.iterrows():
                if gr.geometry.contains(pt):
                    p = kodieren(t['g'], 8)
                    if p: tl.append({'i': f"osm{t['osm']}", 'n': t['n'], 'a': t['a'], 's': t['stufe'], 'g': gr['ARS'], 'b': huelle(t['g']), 'p': p})
                    break
        tl.sort(key=lambda x: (x['s'], x['n']))
        d = {'q': QUELLE_VG, 'g': gl}
        if tl: d['t'] = tl; d['qt'] = '© OpenStreetMap-Mitwirkende (ODbL)'
        schreiben(os.path.join(A.aus, 'de', land, f"{k['ARS']}.json"), d)
