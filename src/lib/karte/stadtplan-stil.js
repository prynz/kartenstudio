// Gezeichnete Kartenstile für MapLibre (zeichnet direkt auf dem Grafikchip).
// Eine Quelle für Live-Vorschau UND Druckdatei – so sieht der Druck genau aus wie die Vorschau.
// Linienbreiten hängen an der Zoomstufe (gröber/feiner wie bei gedruckten Stadtplänen).
// Alle gezeichneten Looks (Stadtplan, Navy, Vintage …) nutzen denselben Aufbau, nur mit anderen Farben
// und Linienstärken – siehe `live-stile.js`.
import { KONFIG } from '../konfig.js';

/**
 * Farben und Stärken eines gezeichneten Stils.
 * `null` = Ebene nicht zeichnen (z. B. Häuser ohne Füllung, nur Umriss).
 * @typedef {{
 *   bg: string, gruen: string|null, wasser: string|null, wasserRand?: string|null, fluss: string,
 *   haus: string|null, hausRand: string|null, haupt: string, mittel: string, neben: string, weg: string,
 *   bahn: string, grenze: string, hoehe: string,
 *   b?: { haupt?: number, mittel?: number, neben?: number, weg?: number, haus?: number }, gruenKlassen?: string[],
 *   topo?: { fein: string, mittel: string, haupt: string, b?: number, strich?: boolean },
 *   glut?: string, hausBunt?: string[], flaechen?: Record<string, string>,
 *   grenzeStrich?: number[], parkRand?: string, gemeinden?: string, gruenFarben?: Record<string, string>
 * }} Farben
 */

/** Farben des Stadtplans (Standard) @type {Farben} */
export const STADTPLAN = {
	bg: '#ffffff',
	gruen: '#f7f8f5',
	wasser: '#a9c4e2',
	fluss: '#a9c4e2',
	haus: '#dde0e4',
	hausRand: '#9fa4ab',
	haupt: '#111111',
	mittel: '#1d1d1f',
	neben: '#1d1d1f',
	weg: '#5a5d63',
	bahn: '#a4a7ad',
	grenze: '#9ea3aa',
	hoehe: 'rgba(150,120,80,.55)'
};

/**
 * Kartenquelle für einen Ort: eigene Kartendatei (PMTiles), wenn der Ort in ihrem Gebiet liegt,
 * sonst OpenFreeMap. Beide liefern dasselbe Schema (OpenMapTiles) – die Stile passen zu beiden.
 * @param {number[]} [mitte] [Länge, Breite]
 */
export function kartenQuelle(mitte) {
	const g = KONFIG.eigeneKartenGebiet;
	const drin = !!KONFIG.eigeneKarten && (!mitte || (mitte[0] >= g[0] && mitte[0] <= g[2] && mitte[1] >= g[1] && mitte[1] <= g[3]));
	return drin ? { type: 'vector', url: 'pmtiles://' + KONFIG.eigeneKarten, attribution: '© OpenMapTiles © OpenStreetMap' } : { type: 'vector', url: KONFIG.tileJson };
}

/**
 * Feinere Daten in der Übersicht: Die Live-Karte wird mit doppelter Bezugsbreite gerechnet (REF in neu.js),
 * also eine Zoomstufe höher → MapLibre lädt die genaueren Kacheln (kleine Straßen, Häuser schon in der
 * Gesamtansicht einer Großstadt, wie bei Poster-Shops mit eigenen Kacheln). Damit Linien gleich kräftig
 * bleiben, rechnet `verdichten()` jeden fertigen Stil um: Zoom-Stufen aller Werte +1, Linienbreiten ×2.
 * Mindest-Zoomstufen der Ebenen bleiben → Details erscheinen eine Stufe früher.
 */
export const DICHTE = /** @type {number} */ (2);
const DZ = Math.log2(DICHTE);
const BREITEN = new Set(['line-width', 'line-gap-width', 'line-offset', 'line-blur', 'circle-radius', 'circle-stroke-width', 'fill-extrusion-height', 'fill-extrusion-base']);
/** Zoom-Kurven (Ausdruck oder alte „stops“-Schreibweise) verschieben, ggf. Werte malnehmen @param {any} v @param {number} f */
function umrechnen(v, f) {
	const mal = (/** @type {any} */ x) => (f === 1 ? x : typeof x === 'number' ? +(x * f).toFixed(4) : ['*', f, x]);
	if (typeof v === 'number') return mal(v);
	if (Array.isArray(v)) {
		if ((v[0] === 'interpolate' || v[0] === 'interpolate-hcl' || v[0] === 'interpolate-lab') && Array.isArray(v[2]) && v[2][0] === 'zoom') {
			const r = v.slice(0, 3);
			for (let i = 3; i < v.length; i += 2) r.push(v[i] + DZ, mal(v[i + 1]));
			return r;
		}
		if (v[0] === 'step' && Array.isArray(v[1]) && v[1][0] === 'zoom') {
			const r = [v[0], v[1], mal(v[2])];
			for (let i = 3; i < v.length; i += 2) r.push(v[i] + DZ, mal(v[i + 1]));
			return r;
		}
		// sonstige Ausdrücke (z. B. nach Klasse): Zahlen darin nicht anfassen, nur als Ganzes malnehmen
		return f === 1 ? v : ['*', f, v];
	}
	if (v && typeof v === 'object' && Array.isArray(v.stops)) {
		const zoomStops = v.stops.length && !Array.isArray(v.stops[0][0]) && v.property === undefined;
		if (!zoomStops) return v;
		return { ...v, stops: v.stops.map((/** @type {any[]} */ [z, w]) => [z + DZ, typeof w === 'number' ? +(w * f).toFixed(4) : w]) };
	}
	return v;
}
/** Linienstärke in drei Stufen (druckfest: „Fein“ bleibt über der Druckgrenze, „Kräftig“ läuft nicht zu) */
export const LINIEN = /** @type {Record<string, {name: string, f: number}>} */ ({ fein: { name: 'Fein', f: 0.75 }, normal: { name: 'Normal', f: 1 }, kraeftig: { name: 'Kräftig', f: 1.4 } });
/** @param {any} S */
export const linienFaktor = (S) => (LINIEN[(S && S.karte && S.karte.linien) || 'normal'] || LINIEN.normal).f;
/**
 * Stil auf die doppelte Bezugsbreite umrechnen (liefert eine Kopie)
 * @param {any} st @param {number} [lf] Linienstärke-Faktor (LINIEN)
 */
export function verdichten(st, lf = 1) {
	if ((DICHTE === 1 && lf === 1) || !st) return st;
	const layers = st.layers.map((/** @type {any} */ l) => {
		const n = { ...l };
		if (typeof l.maxzoom === 'number') n.maxzoom = Math.min(24, l.maxzoom + DZ);
		for (const teil of ['paint', 'layout']) {
			if (!l[teil]) continue;
			n[teil] = {};
			for (const [k, v] of Object.entries(l[teil])) n[teil][k] = umrechnen(v, teil === 'paint' && BREITEN.has(k) && !/^fill-extrusion/.test(k) ? DICHTE * (k === 'line-offset' ? 1 : lf) : 1);
		}
		return n;
	});
	return { ...st, layers };
}
/** Kachelquelle (unverändert – MapLibre erlaubt für Vektorkacheln nur 512er-Kacheln) @param {any} q */
export const feinerQuelle = (q) => ({ ...q });

/** @param {number[][]} stufen [[zoom, breite], …] @param {number} [f] Faktor */
const breite = (stufen, f = 1) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stufen.flatMap(([z, w]) => [z, +(w * f).toFixed(3)])];

/** Ebenen-Gruppen für „Kartendetails“ (Straßen/Gebäude ein- und ausblenden) – nach Kachel-Ebene */
export const STRASSEN_QUELLEN = ['transportation', 'transportation_name'];
export const HAUS_QUELLEN = ['building'];

/**
 * MapLibre-Stil (JSON) erzeugen.
 * @param {{ haeuser?: boolean, strassen?: boolean }} [opt] sichtbare Ebenen
 * @param {Farben} [L] Farben
 */
export function stadtplanStil(opt = {}, L = STADTPLAN, quelle = kartenQuelle()) {
	const sicht = (/** @type {boolean|undefined} */ an) => ({ visibility: an === false ? 'none' : 'visible' });
	const b = L.b || {};
	/** @param {string} id @param {string[]} klassen @param {string} farbe @param {number[][]} st @param {number} [min] @param {number} [f] */
	const strasse = (id, klassen, farbe, st, min = 0, f = 1) => ({
		id,
		type: 'line',
		source: 'omt',
		'source-layer': 'transportation',
		minzoom: min,
		filter: ['in', ['get', 'class'], ['literal', klassen]],
		layout: { 'line-cap': 'round', 'line-join': 'round', ...sicht(opt.strassen) },
		paint: { 'line-color': farbe, 'line-width': breite(st, f) }
	});
	/** @type {any[]} */
	const layers = [{ id: 'hintergrund', type: 'background', paint: { 'background-color': L.bg } }];
	if (L.gruen) {
		layers.push({ id: 'gruen', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', L.gruenKlassen || ['grass', 'wood']]], paint: { 'fill-color': L.gruenFarben ? ['match', ['get', 'class'], ...Object.entries(L.gruenFarben).flat(), L.gruen] : L.gruen } });
		layers.push({ id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': L.gruen } });
	}
	// Schutzgebiete/Nationalparks nur als feiner Umriss (Stil „Küste“)
	if (L.parkRand) layers.push({ id: 'park-rand', type: 'line', source: 'omt', 'source-layer': 'park', layout: { 'line-join': 'round' }, paint: { 'line-color': L.parkRand, 'line-width': breite([[4, 0.35], [10, 0.7], [14, 1.1]]), 'line-opacity': 0.7 } });
	// „Mosaik“: Nutzungsflächen (Gewerbe, Schulen, Friedhöfe …) als bunte Blöcke
	if (L.flaechen) {
		const k = Object.keys(L.flaechen);
		layers.push({ id: 'flaechen', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', k]], paint: { 'fill-color': ['match', ['get', 'class'], ...k.flatMap((x) => [x, /** @type {any} */ (L.flaechen)[x]]), L.bg] } });
	}
	// Gemeinde-/Kreisgrenzen fein gestrichelt (Stil „Mint“) – unter dem Wasser (keine Striche über Seen), gibt Dörfern und Regionen eine ruhige Gliederung
	if (L.gemeinden) layers.push({ id: 'gemeinden', type: 'line', source: 'omt', 'source-layer': 'boundary', minzoom: 8, filter: ['all', ['in', ['get', 'admin_level'], ['literal', [5, 6, 7, 8]]], ['!=', ['get', 'maritime'], 1]], layout: { 'line-join': 'round' }, paint: { 'line-color': L.gemeinden, 'line-dasharray': [3, 2.2], 'line-width': breite([[8, 0.5], [12, 0.8], [16, 1.1]]) } });
	// Flüsse UNTER der Wasserfläche: Fluss-Mittellinien quer durch Seen (z. B. Chiemsee) verschwinden so
	layers.push({ id: 'fluss', type: 'line', source: 'omt', 'source-layer': 'waterway', layout: { 'line-cap': 'round' }, paint: { 'line-color': L.fluss, 'line-width': breite([[10, 0.6], [14, 1.6], [18, 5]]) } });
	if (L.wasser) layers.push({ id: 'wasser', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': L.wasser } });
	if (L.wasserRand) layers.push({ id: 'wasser-rand', type: 'line', source: 'omt', 'source-layer': 'water', paint: { 'line-color': L.wasserRand, 'line-width': breite([[10, 0.4], [14, 0.9], [18, 2]]) } });
	layers.push(
		// Bundesländer/Regionen: zart gestrichelt, nur in der Übersicht (ganzes Land/Bundesland)
		{ id: 'regionen', type: 'line', source: 'omt', 'source-layer': 'boundary', maxzoom: 10, filter: ['all', ['in', ['get', 'admin_level'], ['literal', [3, 4]]], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': L.grenze, 'line-dasharray': L.grenzeStrich || [3, 2], 'line-width': breite([[3, 0.5], [9, 0.9]], L.grenzeStrich ? 1.4 : 1) } },
		// Landesgrenzen (nur an Land) – damit ganze Länder erkennbar sind; im Stadtmaßstab kaum sichtbar
		{ id: 'grenzen', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['all', ['<=', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], layout: { 'line-join': 'round' }, paint: { 'line-color': L.grenze, 'line-width': breite([[3, 0.6], [8, 1.2], [14, 1.6]]), ...(L.grenzeStrich ? { 'line-dasharray': L.grenzeStrich } : {}) } }
	);
	if (L.haus) {
		// „Mosaik“: einzelne Häuser bunt – Farbe nach Kennung (wirkt zufällig, bleibt aber bei jedem Neuzeichnen gleich)
		const fuell = L.hausBunt ? ['match', ['%', ['to-number', ['id'], 0], L.hausBunt.length + 3], ...L.hausBunt.flatMap((c, i) => [i, c]), L.haus] : L.haus;
		layers.push({ id: 'haeuser', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, layout: sicht(opt.haeuser), paint: { 'fill-color': fuell, 'fill-antialias': true } });
		// Rand als eigene, geglättete Linie – „fill-outline-color“ zeichnet MapLibre nur als
		// ungeglättete 1-Pixel-Linie (wirkt treppig, auch im Druck)
		if (L.hausRand)
			layers.push({ id: 'haeuser-rand', type: 'line', source: 'omt', 'source-layer': 'building', minzoom: 13, layout: { 'line-join': 'round', ...sicht(opt.haeuser) }, paint: { 'line-color': L.hausRand, 'line-width': breite([[13, 0.25], [15, 0.55], [18, 1.2]], b.haus || 1) } });
	} else if (L.hausRand) {
		// Häuser nur als Umriss (wie beim Siegritz-Design)
		layers.push({ id: 'haeuser', type: 'line', source: 'omt', 'source-layer': 'building', minzoom: 13, layout: { 'line-join': 'round', ...sicht(opt.haeuser) }, paint: { 'line-color': L.hausRand, 'line-width': breite([[13, 0.3], [15, 0.7], [18, 1.6]], b.haus || 1) } });
	}
	// „Glut“: weicher Lichtschein unter den Straßen (wie leuchtende Linien bei Nacht)
	if (L.glut) {
		const schein = (/** @type {any} */ l, /** @type {number} */ f, /** @type {number} */ op) => ({ ...l, id: l.id + '-glut', paint: { 'line-color': L.glut, 'line-width': breite(/** @type {any} */ (l)._st, f), 'line-blur': breite(/** @type {any} */ (l)._st, f * 0.8), 'line-opacity': op } });
		const g = (/** @type {string} */ id, /** @type {string[]} */ k, /** @type {number[][]} */ st, /** @type {number} */ min) => ({ ...strasse(id, k, L.glut || '', st, min), _st: st });
		for (const [l, f, op] of /** @type {[any, number, number][]} */ ([
			[g('neben', ['minor', 'service'], [[11, 0.25], [14, 0.8], [16, 2], [18, 5]], 11), 3, 0.25],
			[g('mittel', ['tertiary', 'secondary'], [[9, 0.4], [12, 0.9], [14, 1.6], [16, 3.5], [18, 8]], 8), 3.5, 0.45],
			[g('haupt', ['primary', 'trunk', 'motorway'], [[7, 0.6], [10, 1.2], [12, 1.8], [14, 2.8], [16, 5], [18, 11]], 0), 4, 0.6]
		])) {
			const s = schein(l, f, op);
			delete s._st;
			layers.push(s);
		}
	}
	layers.push(
		strasse('bahn', ['rail', 'transit'], L.bahn, [[10, 0.4], [14, 0.8], [18, 2]], 10),
		strasse('wege', ['path', 'track', 'pier'], L.weg, [[13, 0.25], [15, 0.6], [18, 1.6]], 13, b.weg),
		strasse('neben', ['minor', 'service'], L.neben, [[11, 0.25], [14, 0.8], [16, 2], [18, 5]], 11, b.neben),
		strasse('mittel', ['tertiary', 'secondary'], L.mittel, [[9, 0.4], [12, 0.9], [14, 1.6], [16, 3.5], [18, 8]], 8, b.mittel ?? b.neben),
		strasse('haupt', ['primary', 'trunk', 'motorway'], L.haupt, [[7, 0.6], [10, 1.2], [12, 1.8], [14, 2.8], [16, 5], [18, 11]], 0, b.haupt)
	);
	return {
		version: 8,
		sources: { omt: feinerQuelle(quelle) },
		layers
	};
}
