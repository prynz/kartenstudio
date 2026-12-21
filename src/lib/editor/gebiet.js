// Gebiet hervorheben: eine Stadt, ein Stadtteil oder eine Gemeinde wird betont, der Rest der Karte
// leicht gedämpft (Papierfarbe darüber). Umriss kommt aus der Ortssuche mit Grenzen (Nominatim).
// Zustand S.gebiet; gezeichnet als Ebenen im Kartenstil (mitMarken in neu.js) → gilt für Live-Karte und Druck.
import { KONFIG } from '../konfig.js';

/** @typedef {{an: boolean, id: string, name: string, art: string, poly: number[][][][], daempfen: number, fuell: string, deck: number, rand: string, breite: number, linie: string}} Gebiet */

export const GEBIET_LINIEN = [
	{ id: 'voll', name: 'Durchgehend' },
	{ id: 'strich', name: 'Gestrichelt' },
	{ id: 'punkt', name: 'Gepunktet' },
	{ id: 'keine', name: 'Ohne Linie' }
];
/** Stufen des Dämpfens (Anteil Papierfarbe über dem Rest der Karte) */
export const DAEMPFEN = [
	{ id: 0, name: 'Aus' },
	{ id: 0.35, name: 'Leicht' },
	{ id: 0.6, name: 'Mittel' },
	{ id: 0.82, name: 'Stark' }
];

const farbe = (/** @type {any} */ f) => (typeof f === 'string' && /^#[0-9a-f]{6}$/i.test(f) ? f : '');
const zahl = (/** @type {any} */ v, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);

/** Zustand mit Standardwerten @param {any} S @returns {Gebiet} */
export function gebietVon(S) {
	const g = (S && S.gebiet) || {};
	const poly = Array.isArray(g.poly) ? g.poly : [];
	return {
		an: !!g.an && poly.length > 0,
		id: typeof g.id === 'string' && /^[a-z0-9]{1,24}$/i.test(g.id) ? g.id : '',
		name: typeof g.name === 'string' ? g.name.slice(0, 80) : '',
		art: typeof g.art === 'string' ? g.art.slice(0, 40) : '',
		poly,
		daempfen: zahl(g.daempfen, 0, 0.9, 0.6),
		fuell: farbe(g.fuell),
		deck: zahl(g.deck, 0, 0.5, 0.14),
		rand: farbe(g.rand),
		breite: zahl(g.breite, 0.5, 6, 2),
		linie: GEBIET_LINIEN.some((l) => l.id === g.linie) ? g.linie : 'voll'
	};
}

/** Abstand Punkt–Strecke (Quadrat) @param {number[]} p @param {number[]} a @param {number[]} b */
function abst2(p, a, b) {
	let dx = b[0] - a[0],
		dy = b[1] - a[1];
	const l = dx * dx + dy * dy;
	let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0;
	t = Math.max(0, Math.min(1, t));
	dx = a[0] + t * dx - p[0];
	dy = a[1] + t * dy - p[1];
	return dx * dx + dy * dy;
}
/** Douglas-Peucker für einen Ring @param {number[][]} r @param {number} tol */
function vereinfachen(r, tol) {
	if (r.length < 5) return r;
	const keep = new Uint8Array(r.length);
	keep[0] = keep[r.length - 1] = 1;
	const st = [[0, r.length - 1]];
	const t2 = tol * tol;
	while (st.length) {
		const [a, b] = /** @type {number[]} */ (st.pop());
		let m = -1,
			md = t2;
		for (let i = a + 1; i < b; i++) {
			const d = abst2(r[i], r[a], r[b]);
			if (d > md) (md = d), (m = i);
		}
		if (m > 0) {
			keep[m] = 1;
			st.push([a, m], [m, b]);
		}
	}
	return r.filter((_, i) => keep[i]);
}

/**
 * GeoJSON-Fläche → MultiPolygon (Längen/Breite, 5 Nachkommastellen), höchstens ~1500 Punkte,
 * winzige Inselchen weg. @param {any} geo @returns {number[][][][]|null}
 */
export function flaecheAus(geo) {
	if (!geo) return null;
	/** @type {number[][][][]} */
	let mp = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
	if (!mp.length) return null;
	// Teile nach Größe (Umrissrechteck) sortieren, Kleinstteile weglassen
	const gr = (/** @type {number[][][]} */ p) => {
		let x0 = Infinity,
			y0 = Infinity,
			x1 = -Infinity,
			y1 = -Infinity;
		for (const [x, y] of p[0]) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
		return (x1 - x0) * (y1 - y0);
	};
	mp = mp.map((p) => /** @type {[number[][][], number]} */ ([p, gr(p)])).sort((a, b) => b[1] - a[1]).filter((x, i, A) => i < 40 && x[1] > A[0][1] * 0.0005).map((x) => x[0]);
	const n = (/** @type {number[][][][]} */ m) => m.reduce((s, p) => s + p.reduce((t, r) => t + r.length, 0), 0);
	let tol = 0.00002;
	/** @type {number[][][][]} */
	let aus = mp;
	for (let i = 0; i < 14; i++) {
		aus = mp.map((p) => p.map((r) => vereinfachen(r, tol)).filter((r) => r.length >= 4));
		if (n(aus) <= 1500) break;
		tol *= 1.8;
	}
	const r5 = (/** @type {number} */ v) => Math.round(v * 1e5) / 1e5;
	aus = aus.filter((p) => p.length).map((p) => p.map((r) => r.map(([x, y]) => [r5(x), r5(y)])));
	return aus.length ? aus : null;
}

/** Umgebendes Rechteck [w, s, o, n] @param {number[][][][]} mp */
export function gebietHuelle(mp) {
	const b = [Infinity, Infinity, -Infinity, -Infinity];
	for (const p of mp)
		for (const [x, y] of p[0] || []) {
			b[0] = Math.min(b[0], x);
			b[1] = Math.min(b[1], y);
			b[2] = Math.max(b[2], x);
			b[3] = Math.max(b[3], y);
		}
	return b;
}

/** Art des Treffers verständlich @param {any} t */
function artName(t) {
	const a = t.addresstype || t.type || '';
	/** @type {Record<string,string>} */
	const N = { city: 'Stadt', town: 'Stadt', village: 'Dorf', hamlet: 'Weiler', suburb: 'Stadtteil', quarter: 'Viertel', neighbourhood: 'Viertel', borough: 'Bezirk', city_district: 'Stadtbezirk', district: 'Bezirk', municipality: 'Gemeinde', county: 'Landkreis', state: 'Bundesland', country: 'Land', island: 'Insel', administrative: 'Gebiet', park: 'Park', nature_reserve: 'Schutzgebiet', lake: 'See', water: 'Gewässer', forest: 'Wald', university: 'Gelände' };
	return N[a] || 'Gebiet';
}

/**
 * Gebiete mit Umriss suchen (nur Flächen, keine Punkte).
 * @param {string} q @param {{lon: number, lat: number}|null} [nahe]
 * @returns {Promise<{name: string, art: string, voll: string, poly: number[][][][]}[] & {ohne?: string}>}
 */
export async function gebietSuchen(q, nahe) {
	const u = new URL('search', KONFIG.gebiete);
	u.searchParams.set('q', q);
	u.searchParams.set('format', 'jsonv2');
	u.searchParams.set('polygon_geojson', '1');
	u.searchParams.set('polygon_threshold', '0.0002');
	u.searchParams.set('limit', '8');
	u.searchParams.set('accept-language', 'de');
	if (nahe) {
		// bevorzugt in der Nähe der Karte (nicht ausschließlich)
		const d = 0.6;
		u.searchParams.set('viewbox', [nahe.lon - d, nahe.lat + d, nahe.lon + d, nahe.lat - d].map((v) => v.toFixed(4)).join(','));
	}
	const r = await fetch(u, { headers: { Accept: 'application/json' } });
	if (!r.ok) throw new Error('Die Gebietssuche antwortet gerade nicht. Bitte gleich noch einmal versuchen.');
	const L = await r.json();
	/** @type {{name: string, art: string, voll: string, poly: number[][][][]}[] & {ohne?: string}} */
	const aus = [];
	for (const t of Array.isArray(L) ? L : []) {
		const poly = flaecheAus(t.geojson);
		if (!poly) {
			// nur als Punkt eingetragen (häufig bei Stadtteilen) → Name für den Hinweis merken
			if (!aus.ohne && t.name) aus.ohne = String(t.name).slice(0, 60);
			continue;
		}
		const name = String(t.name || String(t.display_name || '').split(',')[0] || 'Gebiet').slice(0, 80);
		const voll = String(t.display_name || '').split(',').slice(1, 3).join(',').trim();
		if (aus.some((x) => x.name === name && x.voll === voll)) continue;
		aus.push({ name, art: artName(t), voll, poly });
	}
	return aus;
}

/**
 * Ebenen für den Kartenstil: Rest dämpfen (Papier über allem außerhalb), Fläche tönen, Umriss.
 * @param {Gebiet} G @param {string} papier @param {string} tinte
 */
export function gebietEbenen(G, papier, tinte) {
	if (!G.an) return null;
	const feat = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: G.poly } };
	// Welt mit Löchern = Außenringe des Gebiets
	const welt = [
		[-180, -85],
		[180, -85],
		[180, 85],
		[-180, 85],
		[-180, -85]
	];
	const aussen = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [welt, ...G.poly.map((p) => p[0])] } };
	/** @type {Record<string, any>} */
	const sources = { 'gebiet-innen': { type: 'geojson', data: feat }, 'gebiet-aussen': { type: 'geojson', data: aussen } };
	/** @type {any[]} */
	const layers = [];
	if (G.daempfen > 0) layers.push({ id: 'gebiet-daempfen', type: 'fill', source: 'gebiet-aussen', paint: { 'fill-color': papier, 'fill-opacity': G.daempfen, 'fill-antialias': false } });
	if (G.fuell && G.deck > 0) layers.push({ id: 'gebiet-flaeche', type: 'fill', source: 'gebiet-innen', paint: { 'fill-color': G.fuell, 'fill-opacity': G.deck, 'fill-antialias': false } });
	if (G.linie !== 'keine') {
		/** @type {Record<string, any>} */
		const paint = { 'line-color': G.rand || tinte, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, G.breite * 0.6, 13, G.breite, 16, G.breite * 1.5] };
		if (G.linie === 'strich') paint['line-dasharray'] = [3, 2];
		if (G.linie === 'punkt') paint['line-dasharray'] = [0.1, 2];
		layers.push({ id: 'gebiet-rand', type: 'line', source: 'gebiet-innen', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint });
	}
	return { sources, layers };
}
