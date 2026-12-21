// Grenzen rund um den Ort (für „Gebiet hervorheben“): Welche Gebiete enthalten die Kartenmitte,
// welche Kreise liegen daneben, welche Stadtteile/Gemeinden liegen darin?
// Daten liegen als kleine Dateien in static/grenzen/ (gebaut mit tools/grenzen/bauen.py):
//   de.json · de/<land>.json (Regierungsbezirke + Kreise) · de/<land>/<kreis>.json (Gemeinden + Stadtteile)
// Quellen: VG250 © BKG (dl-de/by-2-0), Stadtteile © OpenStreetMap-Mitwirkende (ODbL).
import { asset } from '$app/paths';

/** @typedef {{i: string, n: string, a: string, b: number[], p: number[][][], s?: number, g?: string}} Roh */
/** @typedef {{id: string, name: string, art: string, huelle: number[], roh: number[][][]}} Grenze */

/** Länder mit eigenen Grenzdateien */
const STAATEN = ['de', 'at'];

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

/** Kurzform der Art für Schildchen @param {string} a */
export function kurzArt(a) {
	if (/^Kreisfreie Stadt|^Stadtkreis|^Statutarstadt/.test(a)) return 'Stadt';
	if (/^Landkreis|^Kreis$/.test(a)) return 'Landkreis';
	return a;
}

/** Abstand zweier Hüllen (0 = berühren/überlappen), in Grad @param {number[]} a @param {number[]} b */
function hAbstand(a, b) {
	const dx = Math.max(0, a[0] - b[2], b[0] - a[2]),
		dy = Math.max(0, a[1] - b[3], b[1] - a[3]);
	return Math.hypot(dx * Math.cos((((a[1] + a[3]) / 2) * Math.PI) / 180), dy);
}

/**
 * @typedef {{id: string, titel: string, satz: string, liste: Grenze[], bezug?: Grenze, hier?: string}} Gruppe
 * @typedef {{kette: Grenze[], gruppen: Gruppe[], ort: string, quelle: string[]}} Umgebung
 */

/**
 * Gebiete rund um einen Punkt (Deutschland und Österreich).
 * @param {number} lon @param {number} lat
 * @returns {Promise<Umgebung | null>}
 */
export async function gebieteUm(lon, lat) {
	/** @type {any} */
	let top = null,
		staat = '';
	for (const c of STAATEN) {
		const t = await laden(`${c}.json`);
		if (t && enthaelt(t.d, lon, lat)) {
			top = t;
			staat = c;
			break;
		}
	}
	/** @type {Umgebung} */
	const leer = { kette: [], gruppen: [], ort: '', quelle: [] };
	if (!top) return leer;
	const Q = new Set([top.q]);
	const kette = [{ ...grenze(top.d, 'Land'), id: staat }];
	const land = /** @type {Roh|undefined} */ (top.l.find((/** @type {Roh} */ l) => enthaelt(l, lon, lat)));
	const fertig = (/** @type {Gruppe[]} */ gruppen, /** @type {string} */ ort) => ({ kette, gruppen, ort, quelle: [...Q] });
	if (!land) return fertig([], kette[0].name);
	kette.push(grenze(land, 'Bundesland'));
	const L = await laden(`${staat}/${land.i}.json`);
	if (!L) return fertig([], land.n);
	const rb = /** @type {Roh|undefined} */ ((L.r || []).find((/** @type {Roh} */ r) => enthaelt(r, lon, lat)));
	if (rb) kette.push(grenze(rb));
	const kr = /** @type {Roh|undefined} */ (L.k.find((/** @type {Roh} */ k) => enthaelt(k, lon, lat)));
	if (!kr) return fertig([], (rb || land).n);
	const kreisG = grenze(kr);
	// eine Wien/Berlin/Hamburg-Lage: Bundesland = Kreis → nicht doppelt zeigen
	if (!(L.k.length === 1 && kr.n === land.n)) kette.push(kreisG);
	/** @type {Gruppe[]} */
	const gruppen = [];
	const at = staat === 'at';
	let ort = kr.n;
	const K = await laden(`${staat}/${land.i}/${kr.i}.json`);
	if (K) {
		Q.add(K.q);
		const G = K.g || [];
		const gem = /** @type {Roh|undefined} */ (G.find((/** @type {Roh} */ g) => enthaelt(g, lon, lat)));
		const kreisfrei = G.length === 1;
		if (gem) {
			ort = gem.n;
			const gemG = grenze(gem);
			if (!kreisfrei) kette.push(gemG);
			const T = (K.t || []).filter((/** @type {Roh} */ t) => t.g === gem.i);
			if (T.length && K.qt) Q.add(K.qt);
			const stadt = kreisfrei || /stadt/i.test(gem.a);
			for (const s of [...new Set(T.map((/** @type {Roh} */ t) => /** @type {number} */ (t.s)))].sort((a, b) => a - b)) {
				const liste = T.filter((/** @type {Roh} */ t) => t.s === s).map((/** @type {Roh} */ t) => grenze(t));
				if (liste.length < 2) continue;
				const titel = s === 9 ? 'Stadtbezirke' : s === 10 ? (stadt ? 'Stadtteile' : 'Ortsteile') : 'Viertel';
				gruppen.push({ id: 't' + s, titel, satz: `${titel} von ${gem.n}`, liste: liste.sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de')), bezug: gemG });
			}
			if (!kreisfrei) {
				const liste = G.map((/** @type {Roh} */ g) => grenze(g)).sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de'));
				gruppen.push({ id: 'gem', titel: 'Gemeinden', satz: `Alle Gemeinden ${at ? 'im Bezirk' : 'im Kreis'} ${kr.n}`, liste, bezug: kreisG, hier: gem.i });
			}
		}
	}
	// Nachbarn: Kreise/Bezirke, die an den eigenen grenzen (Hülle mit etwas Spielraum), nach Abstand
	const rand = Math.max(kr.b[2] - kr.b[0], kr.b[3] - kr.b[1]) * 0.15;
	/** @type {Roh[]} */
	let kandidaten = L.k;
	// auch über die Landesgrenze (Berlin → Brandenburg, Grenzorte)
	for (const l of top.l)
		if (l.i !== land.i && hAbstand(l.b, kr.b) <= rand) {
			const N = await laden(`${staat}/${l.i}.json`);
			if (N) kandidaten = kandidaten.concat(N.k);
		}
	const nah = kandidaten
		.filter((/** @type {Roh} */ k) => k.i !== kr.i && hAbstand(k.b, kr.b) <= rand)
		.map((/** @type {Roh} */ k) => grenze(k))
		.sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de'));
	if (nah.length) gruppen.push({ id: 'nah', titel: 'In der Nähe', satz: at ? 'Bezirke rundherum' : 'Kreise und Städte rundherum', liste: [kreisG, ...nah], hier: kr.i });
	return fertig(gruppen, ort);
}

/** Umriss einer Grenze als MultiPolygon (für S.gebiet) @param {Grenze} g */
export const grenzeFlaeche = (g) => dekodieren(g.roh);
