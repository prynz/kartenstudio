// Grenzen rund um den Ort (für „Gebiet hervorheben“): Welche Gebiete enthalten die Kartenmitte,
// welche Kreise liegen daneben, welche Stadtteile/Gemeinden liegen darin?
// Daten liegen als kleine Dateien in static/grenzen/ (gebaut mit tools/grenzen/bauen.py):
//   welt.json (alle Staaten, nur Hüllen) · <staat>.json (Staat + Länder/Regionen)
//   <staat>/<land>.json (Regierungsbezirke + Kreise/Provinzen/Städte) · <staat>/<land>/<kreis>.json (Gemeinden + Stadtteile)
// DE/AT/CH fein bis zum Viertel (bauen.py), übrige Staaten mit Regionen, einzelnen Provinzen und
// beliebten Städten mit Stadtbezirken (welt.py). Einträge mit f: 1 haben eine feinere Datei.
// Zusatzdateien je Kreis (tools/grenzen/zusatz.py, nur DE/AT/CH): <kreis>.z.json Postleitzahlen, <kreis>.n.json Natur
// (Parks, Gärten, Wälder, Seen, Inseln, Schutzgebiete).
// Quellen: VG250 © BKG (dl-de/by-2-0), Natural Earth (gemeinfrei), © OpenStreetMap-Mitwirkende (ODbL).
import { asset } from '$app/paths';

/** @typedef {{i: string, n: string, a: string, b: number[], p: number[][][], s?: number, g?: any, f?: number, o?: string}} Roh */
/** @typedef {{id: string, name: string, art: string, huelle: number[], roh: number[][][]}} Grenze */

/** Länder, die bis zum Viertel vollständig sind (jede Datei vorhanden) */
const FEIN = ['de', 'at', 'ch'];
/** Art der Kreis-Ebene je Staat (für Sätze) */
const KREIS_WORT = /** @type {Record<string, [string, string]>} */ ({ de: ['im Kreis', 'Kreise und Städte rundherum'], at: ['im Bezirk', 'Bezirke rundherum'], ch: ['im Bezirk', 'Bezirke rundherum'] });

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

/** Abstand Punkt → Rand der Fläche in Grad (für Küstenorte, die durch das Vereinfachen knapp „im Meer“ liegen) @param {Roh} e @param {number} lon @param {number} lat */
function randAbstand(e, lon, lat) {
	const px = lon * 1e5,
		py = lat * 1e5;
	let best = Infinity;
	for (const poly of e.p || [])
		for (const flach of poly.slice(0, 1)) {
			let x = 0,
				y = 0,
				vx = 0,
				vy = 0;
			for (let i = 0; i < flach.length; i += 2) {
				x += flach[i];
				y += flach[i + 1];
				if (i) {
					const dx = x - vx,
						dy = y - vy,
						l = dx * dx + dy * dy;
					const t = l ? Math.max(0, Math.min(1, ((px - vx) * dx + (py - vy) * dy) / l)) : 0;
					best = Math.min(best, Math.hypot(px - vx - t * dx, py - vy - t * dy));
				}
				vx = x;
				vy = y;
			}
		}
	return best / 1e5;
}
/** Eintrag, der den Punkt enthält – sonst der nächste innerhalb von `max` Grad (grobe Küsten) @param {Roh[]} L @param {number} lon @param {number} lat @param {number} [max] */
function finde(L, lon, lat, max = 0.08) {
	const genau = L.find((e) => enthaelt(e, lon, lat));
	if (genau || !max) return genau;
	let best, bd = max;
	for (const e of L) {
		const [w, s, o, n] = e.b;
		if (lon < w - max || lon > o + max || lat < s - max || lat > n + max) continue;
		const d = randAbstand(e, lon, lat);
		if (d < bd) (bd = d), (best = e);
	}
	return best;
}

/** @param {Roh} e @param {string} [art] @returns {Grenze} */
const grenze = (e, art) => ({ id: e.i, name: e.o ? `${e.n} ${e.o}` : e.n, art: art || e.a, huelle: e.b, roh: e.p });

/** Natur-Gruppen (Reihenfolge der Kacheln) */
const NATUR = [
	{ id: 'park', titel: 'Parks & Gärten', arten: ['Park', 'Garten'] },
	{ id: 'wald', titel: 'Wälder', arten: ['Wald'] },
	{ id: 'see', titel: 'Seen & Teiche', arten: ['See'] },
	{ id: 'insel', titel: 'Inseln', arten: ['Insel'] },
	{ id: 'schutz', titel: 'Schutzgebiete', arten: ['Naturschutzgebiet', 'Nationalpark'] }
];
/** Natur im Umkreis (km) */
const NATUR_KM = 7;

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
	/** @type {[string, any][]} */
	const geladen = [];
	for (const c of await staatKandidaten(lon, lat)) {
		const t = await laden(`${c}.json`);
		if (!t || !t.d) continue;
		geladen.push([c, t]);
		if (enthaelt(t.d, lon, lat)) {
			top = t;
			staat = c;
			break;
		}
	}
	// knapp vor der Küste (vereinfachter Umriss): nächster Staat
	if (!top) {
		const n = finde(geladen.map(([, t]) => t.d), lon, lat, 0.12);
		const g = n && geladen.find(([, t]) => t.d === n);
		if (g) [staat, top] = g;
	}
	/** @type {Umgebung} */
	const leer = { kette: [], gruppen: [], ort: '', quelle: [] };
	if (!top) return leer;
	const Q = new Set([top.q]);
	const kette = [{ ...grenze(top.d, 'Land'), id: staat }];
	const land = /** @type {Roh|undefined} */ (finde(top.l, lon, lat));
	const fertig = (/** @type {Gruppe[]} */ gruppen, /** @type {string} */ ort) => ({ kette, gruppen, ort, quelle: [...Q] });
	if (!land) return fertig([], kette[0].name);
	const fein = FEIN.includes(staat);
	const landG = grenze(land, staat === 'de' ? 'Bundesland' : land.a);
	kette.push(landG);
	// Regionen rundherum (Staaten ohne feinere Daten an dieser Stelle)
	const regionenNah = () => {
		const rand = Math.max(land.b[2] - land.b[0], land.b[3] - land.b[1]) * 0.15;
		const nah = top.l
			.filter((/** @type {Roh} */ l) => l.i !== land.i && hAbstand(l.b, land.b) <= rand)
			.map((/** @type {Roh} */ l) => grenze(l))
			.sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de'));
		return nah.length ? [{ id: 'nah', titel: 'In der Nähe', satz: `Regionen rundherum in ${kette[0].name}`, liste: [landG, ...nah], hier: land.i }] : [];
	};
	const L = fein || land.f ? await laden(`${staat}/${land.i}.json`) : null;
	if (!L) return fertig(regionenNah(), land.n);
	const rb = /** @type {Roh|undefined} */ ((L.r || []).find((/** @type {Roh} */ r) => enthaelt(r, lon, lat)));
	if (rb) kette.push(grenze(rb));
	const kr = /** @type {Roh|undefined} */ (finde(L.k, lon, lat, 0.03));
	if (!kr) return fertig(fein ? [] : regionenNah(), (rb || land).n);
	const kreisG = grenze(kr);
	// eine Wien/Berlin/Hamburg-Lage: Bundesland = Kreis → nicht doppelt zeigen
	if (!(L.k.length === 1 && kr.n === land.n)) kette.push(kreisG);
	/** @type {Gruppe[]} */
	const gruppen = [];
	const [imKreis, rundherum] = KREIS_WORT[staat] || [`in`, 'Gebiete rundherum'];
	let ort = kr.n;
	const kPfad = `${staat}/${land.i}/${kr.i}`;
	// Zusatzdateien gleich mitladen (laufen parallel)
	const zusatz = fein ? Promise.all([laden(kPfad + '.z.json'), laden(kPfad + '.n.json')]) : Promise.resolve([null, null]);
	const K = fein || kr.f ? await laden(kPfad + '.json') : null;
	const [Z] = await zusatz;
	/** @type {Grenze|undefined} */
	let gemeindeG;
	if (K) {
		Q.add(K.q);
		const G = K.g || [];
		const gem = /** @type {Roh|undefined} */ (G.find((/** @type {Roh} */ g) => enthaelt(g, lon, lat)));
		const kreisfrei = G.length === 1;
		if (gem) {
			ort = gem.n;
			const gemG = grenze(gem);
			gemeindeG = gemG;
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
				gruppen.push({ id: 'gem', titel: 'Gemeinden', satz: `Alle Gemeinden ${imKreis} ${kr.n}`, liste, bezug: kreisG, hier: gem.i });
			}
			// Postleitzahlen, die diese Gemeinde berühren
			const PL = Z && Z.z ? Z.z.filter((/** @type {Roh} */ z) => (z.g || []).includes(gem.i)) : [];
			if (PL.length) {
				Q.add(Z.q);
				const hierZ = /** @type {Roh|undefined} */ (PL.find((/** @type {Roh} */ z) => enthaelt(z, lon, lat)));
				if (hierZ) kette.push(grenze(hierZ));
				gruppen.push({ id: 'plz', titel: 'Postleitzahlen', satz: `Postleitzahlen in ${gem.n}`, liste: PL.map((/** @type {Roh} */ z) => grenze(z)), bezug: gemG, hier: hierZ && hierZ.i });
			}
		}
	}
	// Nachbarn: Kreise/Bezirke, die an den eigenen grenzen (Hülle mit etwas Spielraum), nach Abstand
	const rand = Math.max(kr.b[2] - kr.b[0], kr.b[3] - kr.b[1]) * 0.15;
	/** @type {Roh[]} */
	let kandidaten = L.k;
	/** Kreis-Kennung → Land-Kennung (für die Pfade der Zusatzdateien) */
	const landVon = new Map(L.k.map((/** @type {Roh} */ k) => [k.i, land.i]));
	// auch über die Landesgrenze (Berlin → Brandenburg, Grenzorte)
	for (const l of top.l)
		if (l.i !== land.i && (fein || l.f) && hAbstand(l.b, kr.b) <= rand) {
			const N = await laden(`${staat}/${l.i}.json`);
			if (N) {
				kandidaten = kandidaten.concat(N.k);
				for (const k of N.k) landVon.set(k.i, l.i);
			}
		}
	const nah = kandidaten
		.filter((/** @type {Roh} */ k) => k.i !== kr.i && hAbstand(k.b, kr.b) <= rand)
		.map((/** @type {Roh} */ k) => grenze(k))
		.sort((/** @type {Grenze} */ a, /** @type {Grenze} */ b) => a.name.localeCompare(b.name, 'de'));
	if (fein) {
		const natur = await naturUm(lon, lat, staat, [kr, ...kandidaten.filter((k) => k.i !== kr.i)], landVon);
		for (const n of natur) {
			Q.add(OSM);
			gruppen.push({ ...n, satz: `${n.titel} rund um ${(gemeindeG || kreisG).name}` });
		}
	}
	if (nah.length) gruppen.push({ id: 'nah', titel: 'In der Nähe', satz: rundherum, liste: [kreisG, ...nah], hier: kr.i });
	else if (!fein) gruppen.push(...regionenNah());
	return fertig(gruppen, ort);
}

const OSM = '© OpenStreetMap-Mitwirkende (ODbL)';

/**
 * Parks, Wälder, Seen … im Umkreis: Natur-Dateien des eigenen und naher Kreise laden.
 * @param {number} lon @param {number} lat @param {string} staat @param {Roh[]} kreise @param {Map<string,string>} landVon
 * @returns {Promise<{id: string, titel: string, liste: Grenze[], hier?: string}[]>}
 */
async function naturUm(lon, lat, staat, kreise, landVon) {
	const r = NATUR_KM / 111;
	const punkt = [lon, lat, lon, lat];
	const nah = kreise.filter((k) => hAbstand(k.b, punkt) <= r).slice(0, 12);
	const dateien = await Promise.all(nah.map((k) => laden(`${staat}/${landVon.get(k.i) || ''}/${k.i}.n.json`)));
	/** @type {Map<string, Roh & {d: number}>} */
	const alle = new Map();
	for (const D of dateien)
		for (const e of (D && D.n) || []) {
			const d = hAbstand(e.b, punkt);
			if (d <= r && !alle.has(e.i)) alle.set(e.i, { ...e, d });
		}
	/** @type {{id: string, titel: string, liste: Grenze[], hier?: string}[]} */
	const out = [];
	for (const N of NATUR) {
		const L = [...alle.values()].filter((e) => N.arten.includes(e.a)).sort((a, b) => a.d - b.d).slice(0, 60);
		if (!L.length) continue;
		const hier = L.find((e) => e.d === 0 && enthaelt(e, lon, lat));
		out.push({ id: N.id, titel: N.titel, liste: L.map((e) => grenze(e)).sort((a, b) => a.name.localeCompare(b.name, 'de')), hier: hier && hier.i });
	}
	return out;
}

/** Staaten, deren Hülle den Punkt enthält: feine zuerst, dann die kleinsten @param {number} lon @param {number} lat @returns {Promise<string[]>} */
async function staatKandidaten(lon, lat) {
	const W = await laden('welt.json');
	if (!W) return FEIN;
	/** @type {[string, number][]} */
	const treffer = [];
	for (const s of W.l) {
		let flaeche = Infinity;
		for (const [w, sd, o, n] of s.h || []) if (lon >= w && lon <= o && lat >= sd && lat <= n) flaeche = Math.min(flaeche, (o - w) * (n - sd));
		if (flaeche < Infinity) treffer.push([s.i, FEIN.includes(s.i) ? -1 : flaeche]);
	}
	return treffer.sort((a, b) => a[1] - b[1]).map((t) => t[0]);
}

/** Umriss einer Grenze als MultiPolygon (für S.gebiet) @param {Grenze} g */
export const grenzeFlaeche = (g) => dekodieren(g.roh);
