"""Kleine Test-Kartendatei (PMTiles) für einen Ort bauen – aus OpenFreeMap-Kacheln.

Nur zum Ausprobieren/Testen der eigenen Kartendatei im Editor (die echte Datei für
Deutschland + Österreich baut tools/karten/bauen.sh mit Planetiler).

Aufruf:  python3 tools/karten/testdatei.py <ziel.pmtiles> [lon lat km]
Braucht:  pip install pmtiles
"""
import gzip
import json
import math
import sys
import urllib.request

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer

ziel = sys.argv[1]
lon, lat, km = (float(x) for x in sys.argv[2:5]) if len(sys.argv) >= 5 else (10.8869, 49.8917, 6.0)
d = km / 2 / 111.32
w, e = lon - d / math.cos(math.radians(lat)), lon + d / math.cos(math.radians(lat))
s, n = lat - d, lat + d

UA = {'User-Agent': 'Mozilla/5.0 (Kartenstudio-Testdatei)'}
tj = json.load(urllib.request.urlopen(urllib.request.Request('https://tiles.openfreemap.org/planet', headers=UA)))
vorlage = tj['tiles'][0]


def kachel(lo, la, z):
    x = int((lo + 180) / 360 * 2**z)
    y = int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2**z)
    return x, y


kacheln = {}
for z in range(0, 15):
    x0, y0 = kachel(w, n, z)
    x1, y1 = kachel(e, s, z)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            url = vorlage.replace('{z}', str(z)).replace('{x}', str(x)).replace('{y}', str(y))
            daten = urllib.request.urlopen(urllib.request.Request(url, headers={**UA, 'Accept-Encoding': 'gzip'})).read()
            if daten[:2] == b'\x1f\x8b':
                daten = gzip.decompress(daten)
            kacheln[zxy_to_tileid(z, x, y)] = daten
print(len(kacheln), 'Kacheln')

with open(ziel, 'wb') as f:
    wr = Writer(f)
    for tid in sorted(kacheln):
        wr.write_tile(tid, kacheln[tid])
    wr.finalize(
        {
            'tile_type': TileType.MVT,
            'tile_compression': Compression.NONE,
            'min_zoom': 0,
            'max_zoom': 14,
            'min_lon_e7': int(w * 1e7),
            'min_lat_e7': int(s * 1e7),
            'max_lon_e7': int(e * 1e7),
            'max_lat_e7': int(n * 1e7),
            'center_zoom': 12,
            'center_lon_e7': int(lon * 1e7),
            'center_lat_e7': int(lat * 1e7),
        },
        {'name': 'Kartenstudio Testdatei', 'attribution': '© OpenMapTiles © OpenStreetMap', 'vector_layers': tj.get('vector_layers', [])},
    )
print('fertig:', ziel)
