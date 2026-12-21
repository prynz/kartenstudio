// Grenzen rund um den Ort (für „Gebiet hervorheben“): Welche Gebiete enthalten die Kartenmitte,
// welche Kreise liegen daneben, welche Stadtteile/Gemeinden liegen darin?
// Daten liegen als kleine Dateien in static/grenzen/ (gebaut mit tools/grenzen/bauen.py):
//   de.json · de/<land>.json (Regierungsbezirke + Kreise) · de/<land>/<kreis>.json (Gemeinden + Stadtteile)
// Quellen: VG250 © BKG (dl-de/by-2-0), Stadtteile © OpenStreetMap-Mitwirkende (ODbL).
import { asset } from '$app/paths';

/** @typedef {{i: string, n: string, a: string, b: number[], p: number[][][], s?: number, g?: string}} Roh */
/** @typedef {{id: string, name: string, art: string, huelle: number[], roh: number[][][]}} Grenze */

/** Länder, für die es feinere Dateien gibt (Probe: Bayern) */
const LAENDER_FEIN = new Set(['09']);

/** @type {Map<string, Promise<any>>} */
const CACHE = new Map();
/** @param {string} pfad */
function laden(pfad) {
	if (!CACHE.has(pfad))
		CACHE.set(
			pfad,
			fetch(asset(/** @type {any} */ (`grenzen/${pfad}`)))
				.then((r) => (r.ok ? r.json() : null))
				.catch(() => null)
		);
	return /** @type {Promise<any>} */ (CACHE.get(pfad));
}

/** Kodierte Fläche → MultiPolygon [Länge, Breite] @param {number[][][]} p @returns {number[][][][]} */
export function dekodieren(p) {
	return (p || []).map((poly) =>
		poly.map((flach) => {
			const ring = [];
			let x = 0,
				y = 0;
			for (let i = 0; i < flach.length; i += 2) {
				x += flach[i];
				y += flach[i + 1];
				ring.push([x / 1e5, y / 1e5]);
			}
			const a = ring[0],
				z = ring[ring.length - 1];
			if (a && (a[0] !== z[0] || a[1] !== z[1])) ring.push([a[0], a[1]]);
			return ring;
		})
	);
}

/** Punkt im Ring (Strahlverfahren, direkt auf den kodierten Ganzzahlen) @param {number[]} flach @param {number} px @param {number} py */
function imRing(flach, px, py) {
	let drin = false,
		x = 0,
		y = 0;
	/** @type {number[]} */
	const xs = [],
		ys = [];
	for (let i = 0; i < flach.length; i += 2) {
		x += flach[i];
		y += flach[i + 1];
		xs.push(x);
		ys.push(y);
	}
	for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
		if (ys[i] > py !== ys[j] > py && px < ((xs[j] - xs[i]) * (py - ys[i])) / (ys[j] - ys[i]) + xs[i]) drin = !drin;
	}
	return drin;
}
/** @param {Roh} e @param {number} lon @param {number} lat */
function enthaelt(e, lon, lat) {
	const [w, s, o, n] = e.b;
	if (lon < w || lon > o || lat < s || lat > n) return false;
	const px = lon * 1e5,
		py = lat * 1e5;
	for (const poly of e.p || []) {
		if (!poly.length || !imRing(poly[0], px, py)) continue;
		if (!poly.slice(1).some((loch) => imRing(loch, px, py))) return true;
	}
	return false;
}

/** @param {Roh} e @param {string} [art] @returns {Grenze} */
const grenze = (e, art) => ({ id: e.i, name: e.n, art: art || e.a, huelle: e.b, roh: e.p });

/** Lesbarere Art (Bezeichnungen aus dem amtlichen Verzeichnis) @param {string} a */
function artName(a) {
	if (/^Freistaat|^Land$/.test(a)) return a === 'Land' ? 'Land' : 'Bundesland';
	return a;
}

/**
 * Gebiete rund um einen Punkt.
 * @param {number} lon @param {number} lat
 * @returns {Promise<{kette: Grenze[], nachbarn: Grenze[], gemeinden: Grenze[], teile: Grenze[], viertel: Grenze[], ort: string, fein: boolean, quelle: string[]} | null>}
 */
export async function gebieteUm(lon, lat) {
	const de = await laden('de.json');
	if (!de) return null;
	/** @type {Grenze[]} */
	const kette = [];
	const quelle = ['Grenzen: © BKG ' + new Date().getFullYear() + ' dl-de/by-2-0'];
	if (!enthaelt(de.d, lon, lat)) return { kette, nachbarn: [], gemeinden: [], teile: [], viertel: [], ort: '', fein: false, quelle };
	kette.push({ ...grenze(de.d, 'Land'), id: 'de' });
	const land = /** @type {Roh|undefined} */ (de.l.find((/** @type {Roh} */ l) => enthaelt(l, lon, lat)));
	if (!land) return { kette, nachbarn: [], gemeinden: [], teile: [], viertel: [], ort: '', fein: false, quelle };
	kette.push(grenze(land, 'Bundesland'));
	const leer = { nachbarn: [], gemeinden: [], teile: [], viertel: [] };
	if (!LAENDER_FEIN.has(land.i)) return { kette, ...leer, ort: land.n, fein: false, quelle };
	const L = await laden(`de/${land.i}.json`);
	if (!L) return { kette, ...leer, ort: land.n, fein: false, quelle };
	const rb = /** @type {Roh|undefined} */ (L.r.find((/** @type {Roh} */ r) => enthaelt(r, lon, lat)));
	if (rb) kette.push(grenze(rb));
	const kr = /** @type {Roh|undefined} */ (L.k.find((/** @type {Roh} */ k) => enthaelt(k, lon, lat)));
	if (!kr) return { kette, ...leer, ort: rb ? rb.n : land.n, fein: true, quelle };
	kette.push(grenze(kr));
	// Nachbarn: Kreise im selben Regierungsbezirk (Schlüssel beginnt gleich), sonst die nächsten
	const vorne = kr.i.slice(0, 3);
	const nachbarn = L.k.filter((/** @type {Roh} */ k) => k.i !== kr.i && k.i.startsWith(vorne)).map((/** @type {Roh} */ k) => grenze(k));
	// kreisfreie Städte zuerst, dann Landkreise – jeweils nach Name
	nachbarn.sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => +/^Landkreis|^Kreis/.test(a.art) - +/^Landkreis|^Kreis/.test(b.art) || a.name.localeCompare(b.name, 'de'));
	const K = await laden(`de/${land.i}/${kr.i}.json`);
	/** @type {Grenze[]} */
	let gemeinden = [],
		teile = [],
		viertel = [];
	let ort = kr.n;
	if (K) {
		const gem = /** @type {Roh|undefined} */ ((K.g || []).find((/** @type {Roh} */ g) => enthaelt(g, lon, lat)));
		const kreisfrei = (K.g || []).length === 1;
		if (gem) {
			ort = gem.n;
			// Gemeinde nur dann eigens aufführen, wenn sie nicht gleich dem Kreis ist (kreisfreie Stadt)
			if (!kreisfrei) kette.push(grenze(gem));
			if (!kreisfrei) gemeinden = K.g.filter((/** @type {Roh} */ g) => g.i !== gem.i).map((/** @type {Roh} */ g) => grenze(g)).sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de'));
			const T = (K.t || []).filter((/** @type {Roh} */ t) => t.g === gem.i);
			// zwei Ebenen: grobe Stadtteile und feine Viertel (je nach Stadt unterschiedlich viele)
			const stufen = [...new Set(T.map((/** @type {Roh} */ t) => t.s))].sort();
			teile = T.filter((/** @type {Roh} */ t) => t.s === stufen[0]).map((/** @type {Roh} */ t) => grenze(t));
			viertel = stufen.length > 1 ? T.filter((/** @type {Roh} */ t) => t.s === stufen[1]).map((/** @type {Roh} */ t) => grenze(t)) : [];
			if (T.length && K.qt) quelle.push('Stadtteile: ' + K.qt);
		}
	}
	for (const g of kette) g.art = artName(g.art);
	return { kette, nachbarn, gemeinden, teile, viertel, ort, fein: true, quelle };
}

/** Umriss einer Grenze als MultiPolygon (für S.gebiet) @param {Grenze} g */
export const grenzeFlaeche = (g) => dekodieren(g.roh);
