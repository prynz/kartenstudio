// Neuer Karteneditor: Die Karte im Poster ist eine Live-Karte (MapLibre, Grafikchip) – wie bei
// Cartida/Momenterie flüssig beim Ziehen und Zoomen. Rahmen und Text zeichnet weiter das Poster-SVG
// darüber (die Kartenfläche bleibt dort durchsichtig, außen deckt das „Passepartout“ ab).
//
// Damit Vorschau und Druck exakt gleich aussehen, rechnet die Karte immer mit derselben Bezugsbreite
// (REF Bildpunkte für die Kartenbreite) – am Bildschirm nur per CSS skaliert, im Druck mit höherer
// Pixeldichte in Stücken gerechnet (bis 300 dpi).
import { bilderFuerExport } from './bilder.js';
import { gebietVon, gebietEbenen } from './gebiet.js';
import { karte2Aktiv, karte2Rahmen, karte2Von, mitteB } from './karte2.js';
import { app as appUntyped } from './app.js';
import { MW } from './basis.js';
import { loadMaplibre } from '../karte/ortswahl.js';
import { mercInv } from '../karte/raster.js';
import { buildSVG, geo, alsBild } from './zeichnen.js';
import { liveDaten } from '../karte/daten.js';
import { stilJSON, liveStil, inBayern, kartenFarben } from '../karte/live-stile.js';
import { kartenQuelle, verdichten, DICHTE, LINIEN } from '../karte/stadtplan-stil.js';
import { applyDesign, DESIGNS } from '../themen/designs.js';
import { PRESETS } from '../themen/vorlagen.js';
import { SIZES, fitPrint } from './druck.js';
import { hatGroesse } from '../shop/katalog.js';
import { change } from './zustand.js';
import { msg } from './ansicht.js';
import { merc } from '../karte/overpass.js';
import { farbeAnwenden, himmelMotiv, motivGueltig } from './motiv.js';

/** @type {any} */
const app = appUntyped;

/** Bezugsbreite der Karte in CSS-Pixeln (bestimmt Zoomstufe und damit Detail und Linienstärke) */
export const REF = 800 * DICHTE;

/** Läuft gerade der neue Editor mit Live-Karte? */
export function liveAn() {
	const S = app.S;
	return !!S && !!app.DATA && S.mode === 'std' && S.base === 'stadtplan' && (!S.motif || S.motif === 'karte') && !(S.multi && S.multi.on);
}

/**
 * Zustand auf den neuen Editor ausrichten: Stadtplan-Karte, Stadtplan-Design, alte Extras aus.
 * @param {any} S
 */
export function neuAnwenden(S) {
	if (!S) return S;
	S.mode = 'std';
	S.base = 'stadtplan';
	// Motiv: Live-Karte, Sternenhimmel über dem Ort oder ein Sternzeichen/Sternbild
	if (!himmelMotiv(S) || !motivGueltig(S)) S.motif = 'karte';
	S.multi = null;
	// Route bleibt (liegt als eigene Ebene über der Live-Karte); nur gültige Strecken
	S.route = S.route && Array.isArray(S.route.pts) && S.route.pts.length ? S.route : null;
	S.hoehen = null;
	S.pins = Array.isArray(S.pins) ? S.pins : [];
	S.haeuser = Array.isArray(S.haeuser) ? S.haeuser.slice(0, HAUS_MAX) : [];
	S.strassen = Array.isArray(S.strassen) ? S.strassen.slice(0, 12) : [];
	// Immer eine echte Druckgröße (Druckprodukte gibt es nur in festen Größen) – Standard 30 × 40 cm
	if (!S.print || !(/** @type {any} */ (SIZES)[S.print.k])) {
		S.print = { k: '30x40', q: false };
		fitPrint(S);
	}
	S.fx = {};
	S.labels = false;
	// Metallic-Folie gibt es nur mit einem Folien-Stil (dort steht, was glänzt)
	if (S.product && S.product.type === 'folie' && !liveStil(S.karte && S.karte.stil).folie) S.product = { ...S.product, type: 'poster' };
	// Kartenstil (Stadtplan, Navy, Vintage …) und Höhenlinien
	let st = liveStil(S.karte && S.karte.stil);
	// Luftbild gibt es nur in Bayern – woanders zurück zum Stadtplan
	const c = app.DATA && app.DATA.center;
	if (st.luftbild && c && !inBayern(c[0], c[1])) st = liveStil('stadtplan');
	const eigen = farbenGueltig(S.karte && S.karte.farben);
	S.karte = { stil: st.id, hoehen: !!(S.karte && S.karte.hoehen), ...(S.karte && LINIEN[S.karte.linien] ? { linien: S.karte.linien } : {}), ...(eigen ? { farben: eigen } : {}) };
	if (S.preset !== st.vorlage || S.design !== layoutFuer(S) || (st.papier && S.bg !== st.papier) || (eigen && eigen.papier && S.bg !== eigen.papier)) stilFarben(S, st.vorlage, st);
	// Himmel-Motive: Papier und Schrift aus ihrer Farbwelt (2er-Set-Himmel bringt eigene Farben mit)
	if (himmelMotiv(S) && !(S.sky && S.sky.theme === 'eigen' && !S.sky.fid && S.motif === 'sterne')) farbeAnwenden(S);
	return S;
}

/**
 * Papier- und Schriftfarbe des Posters passend zum Kartenstil (aus der alten Vorlage des Stils).
 * @param {any} S @param {string} vorlage @param {import('../karte/live-stile.js').LiveStil} [st] Stil (eigenes Papier/eigene Schrift)
 */
function stilFarben(S, vorlage, st) {
	const P = /** @type {any} */ (PRESETS)[vorlage] || PRESETS.stadtplan;
	S.preset = vorlage;
	S.bg = !P.bg || P.bg === 'none' ? '#ffffff' : P.bg;
	const koord = S.lay ? S.lay.coords : undefined;
	const vorher = S.design;
	applyDesign(S, layoutFuer(S), P, true);
	// „Koordinaten anzeigen“ bleibt beim Wechsel von Stil oder Text-Layout erhalten
	if (koord !== undefined && /** @type {any} */ (DESIGNS)[vorher]) S.lay.coords = koord;
	// Stile mit eigenem Papier/eigener Schrift (z. B. Topografie) – ohne eigene Vorlage im alten Editor
	if (st && st.papier) S.bg = st.papier;
	if (st && st.schrift) S.title.color = S.sub.color = st.schrift;
	// Eigene Farben fürs Poster (Bereich „Farben“): Papier und Schrift
	const eigen = S.karte && S.karte.farben;
	if (eigen && eigen.papier) S.bg = eigen.papier;
	if (eigen && eigen.schrift) S.title.color = S.sub.color = eigen.schrift;
	S.inkEigen = (eigen && eigen.schrift) || null;
	textStilAnwenden(S);
}

/** Erlaubte Felder der eigenen Farben */
export const FARB_FELDER = ['land', 'haupt', 'strassen', 'gebaeude', 'wasser', 'gruen', 'papier', 'schrift'];
/**
 * Eigene Farben prüfen (nur #rrggbb, nur bekannte Felder) – alles andere fällt weg.
 * @param {any} f @returns {import('../karte/live-stile.js').EigeneFarben|null}
 */
function farbenGueltig(f) {
	if (!f || typeof f !== 'object') return null;
	/** @type {any} */
	const o = {};
	for (const k of FARB_FELDER) if (typeof f[k] === 'string' && /^#[0-9a-f]{6}$/i.test(f[k])) o[k] = f[k].toLowerCase();
	if (typeof f.vorlage === 'string' && /^[\w-]{1,30}$/.test(f.vorlage)) o.vorlage = f.vorlage;
	return Object.keys(o).length ? o : null;
}

/**
 * Eigene Farben setzen (Bereich „Farben“). Einzelne Felder: `{haupt: '#…'}`; `null` als Wert = zurück zur Stilfarbe.
 * Gleich danach Papier/Schrift neu anwenden; die Karte folgt über liveSync (Stil-Schlüssel).
 * @param {any} S @param {Record<string, string|null>|null} neu null = alle eigenen Farben weg
 * @param {{ ersetzen?: boolean }} [o] ersetzen = Vorlage: alle bisherigen eigenen Farben ersetzen
 */
export function farbenSetzen(S, neu, o = {}) {
	/** @type {any} */
	let f = neu === null ? {} : o.ersetzen ? {} : { ...((S.karte && S.karte.farben) || {}) };
	if (neu) for (const [k, v] of Object.entries(neu)) {
		if (v === null || v === undefined) delete f[k];
		else f[k] = v;
	}
	f = farbenGueltig(f);
	// eigene Schriftfarbe ersetzt die Einzelfarben von Titel/Untertitel
	if (neu && neu.schrift && S.textStil) for (const k of ['title', 'sub']) if (S.textStil[k]) delete S.textStil[k].color;
	const st = liveStil(S.karte && S.karte.stil);
	S.karte = { ...(S.karte || {}), farben: f || undefined };
	if (!f) delete S.karte.farben;
	// Papier/Schrift zurück auf den Stil, wenn die eigene Farbe wegfällt
	stilFarben(S, st.vorlage, st);
}

/**
 * Eigene Textgestaltung aus der Ebenen-Liste (Schrift, Größe als Faktor, Laufweite, Farbe) –
 * liegt über dem, was Stil und Text-Layout vorgeben. Größe relativ zum Layout, damit „Ecke“ groß bleibt.
 * @param {any} S
 */
export function textStilAnwenden(S) {
	const T = S.textStil;
	if (!T) return;
	const D = /** @type {any} */ (DESIGNS)[S.design] || {};
	for (const k of /** @type {const} */ (['title', 'sub'])) {
		const o = T[k];
		if (!o) continue;
		const basis = (D[k] && D[k].size) || (k === 'title' ? 66 : 24);
		if (o.font) S[k].font = o.font;
		if (o.f) S[k].size = Math.round(basis * o.f);
		if (o.ls !== undefined && o.ls !== null) S[k].ls = o.ls;
		if (o.color) S[k].color = o.color;
	}
}

/**
 * Text-Layout des Posters (Bereich „Text“): nur bei der Stadtkarte, sonst der ruhige Grundaufbau.
 * @param {any} S
 */
export function layoutFuer(S) {
	const k = S.textLayout;
	return (!S.motif || S.motif === 'karte') && k && /** @type {any} */ (DESIGNS)[k] && /** @type {any} */ (DESIGNS)[k].nurNeu ? k : 'stadtplan';
}

/** Text-Layout wählen @param {any} S @param {string} key ('stadtplan' = Darunter) */
export function textLayoutSetzen(S, key) {
	S.textLayout = key === 'stadtplan' ? '' : key;
	// Ein neues Layout bringt Schrift und Größe mit – eigene Farben bleiben
	if (S.textStil) for (const k of ['title', 'sub']) if (S.textStil[k]) S.textStil[k] = S.textStil[k].color ? { color: S.textStil[k].color } : undefined;
	const st = liveStil(S.karte && S.karte.stil);
	stilFarben(S, st.vorlage, st);
	// Lauf-Layouts: Strecke steht in der Zahlenleiste → Untertitel „8,2 km“ wird zum Laufdatum, Koordinaten aus
	if (/^tl-lauf/.test(key)) {
		if (S.lay) S.lay.coords = false;
		if (S.route && S.route.datum && /^\s*[\d.,]+\s*km\s*$/.test(S.sub.text || '')) S.sub.text = S.route.datum;
	}
}

/** Kartenstil wählen (Bereich „Stil“) @param {any} S @param {string} id */
export function stilSetzen(S, id) {
	const st = liveStil(id);
	// Ein anderer Stil bringt seine eigenen Farben mit – eigene Farben gelten nur für den bisherigen Stil
	S.karte = { ...(S.karte || {}), stil: st.id };
	delete S.karte.farben;
	// Neuer Stil bringt seine Schriftfarbe mit – eigene Schrift/Größe bleiben
	if (S.textStil) for (const k of ['title', 'sub']) if (S.textStil[k]) delete S.textStil[k].color;
	stilFarben(S, st.vorlage, st);
	folieKoppeln(S, st);
}

/**
 * Folien-Stil ↔ Produkt „Metallic-Folie“: Folien-Stile zeigen das Poster als Metallic-Folie,
 * ein normaler Stil stellt das Produkt zurück aufs Poster.
 * @param {any} S @param {import('../karte/live-stile.js').LiveStil} st
 */
function folieKoppeln(S, st) {
	const P = S.product || {};
	if (st.folie && P.type !== 'folie') S.product = { ...P, type: 'folie', folie: P.folie === 'silber' ? 'silber' : 'gold' };
	else if (!st.folie && P.type === 'folie') S.product = { ...P, type: 'poster' };
	else return;
	if (S.print && !hatGroesse(S.product.type, S.print.k)) {
		S.print = { k: '50x70', q: !!S.print.q };
		fitPrint(S);
	}
}

/** Folienton der Live-Karte (Gold/Silber) bzw. Maske – nur bei Folien-Stilen */
let MASKE = false;
function folieOpt() {
	const S = app.S;
	if (!S || !liveStil(S.karte && S.karte.stil).folie) return null;
	return { ton: S.product && S.product.folie === 'silber' ? 'silber' : 'gold', maske: MASKE };
}

/** Aktueller Kartenstil + Höhenlinien */
function karteOpt() {
	const k = (app.S && app.S.karte) || {};
	return { stil: liveStil(k.stil).id, hoehen: !!k.hoehen, linien: LINIEN[k.linien] ? k.linien : 'normal', farben: liveStil(k.stil).farben ? k.farben || null : null, folie: folieOpt() };
}

/** Sichtbare Ebenen nach „Kartendetails“ (S.cls.haus.h = Gebäude aus, Straßen aus = nur Gebäude) */
function details() {
	const c = (app.S && app.S.cls) || {};
	return { haeuser: !(c.haus && c.haus.h), strassen: !(c.haupt && c.haupt.h && c.neben && c.neben.h) };
}

/* ---------- Hervorgehobene Häuser ---------- */
/** Höchstens so viele Häuser (hält Entwurf und Teilen-Link klein) */
const HAUS_MAX = 12;

/** Höchstens so viele gefärbte Straßen */
const STRASSE_MAX = 12;

/** Hervorgehobene Häuser/Straßen + Grundfarbe (Teil des Stil-Schlüssels) */
function marken() {
	const S = app.S || {};
	const g = gebietVon(S);
	return {
		h: Array.isArray(S.haeuser) ? S.haeuser : [],
		s: Array.isArray(S.strassen) ? S.strassen : [],
		c: S.pinColor || '#d64545',
		g: g.an ? gebietMarke(g, S) : null
	};
}

/** Gebiet für den Stil – der Umriss selbst ist nicht aufzählbar (Schlüssel bleiben klein, nur eine Kurz-Signatur) @param {any} g @param {any} S */
function gebietMarke(g, S) {
	const { poly, ...rest } = g;
	const p0 = (poly[0] && poly[0][0] && poly[0][0][0]) || [0, 0];
	const o = { ...rest, sig: poly.reduce((/** @type {number} */ a, /** @type {any[]} */ p) => a + p.reduce((b, r) => b + r.length, 0), 0) + ':' + p0.join(','), papier: S.bg || '#ffffff', tinte: (S.title && S.title.color) || '#222222' };
	Object.defineProperty(o, 'poly', { value: poly, enumerable: false });
	return o;
}

/** Vektorquelle eines Kartenstils (Straßen/Häuser) @param {any} st */
const vektorQuelle = (st) => Object.keys((st && st.sources) || {}).find((k) => st.sources[k].type === 'vector' && k !== 'marken');

/**
 * Kartenstil um die hervorgehobenen Häuser und Straßen ergänzen (eigene Ebenen ganz oben).
 * Häuser = eigene GeoJSON-Quelle, Straßen = Straßennamen aus den Kartendaten (ganze Straße).
 * Der Stil wird kopiert – fertige Landkarten-Stile liegen im Zwischenspeicher.
 * @param {any} st @param {{ h: any[], s: any[], c: string, g?: any }} [m]
 */
function mitMarken(st, m = marken()) {
	const { h, s: str, c, g } = m;
	if (!h.length && !str.length && !g) return st;
	const sources = { ...st.sources };
	const layers = [...st.layers];
	// Gebiet hervorheben: unter den Markierungen, über der Karte
	const ge = g ? gebietEbenen(g, g.papier, g.tinte) : null;
	if (ge) {
		Object.assign(sources, ge.sources);
		layers.push(...ge.layers);
	}
	const q = vektorQuelle(st);
	if (str.length && q) {
		/** @type {any[]} */
		const farbe = ['match', ['get', 'name']];
		for (const x of str) farbe.push(x.strasse, x.f || c);
		farbe.push(c);
		layers.push({
			id: 'marken-strasse',
			type: 'line',
			source: q,
			'source-layer': 'transportation_name',
			filter: ['in', ['get', 'name'], ['literal', str.map((x) => x.strasse)]],
			layout: { 'line-join': 'round', 'line-cap': 'round' },
			paint: { 'line-color': farbe, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, 2, 13, 3.6, 15, 6, 17, 12] }
		});
	}
	if (h.length) {
		const data = { type: 'FeatureCollection', features: h.map((/** @type {any} */ x) => ({ type: 'Feature', properties: { f: x.f || c }, geometry: { type: 'MultiPolygon', coordinates: x.p } })) };
		sources.marken = { type: 'geojson', data };
		layers.push(
			{ id: 'marken-haus', type: 'fill', source: 'marken', paint: { 'fill-color': ['get', 'f'], 'fill-antialias': true } },
			{ id: 'marken-rand', type: 'line', source: 'marken', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'f'], 'line-width': 0.8 } }
		);
	}
	return { ...st, sources, layers };
}

/** Kartenstil inkl. Markierungen @param {any} lib */
function stilKomplett(lib) {
	// alle Eingaben SOFORT festhalten (der Zustand kann sich bis zum Ende des Ladens ändern)
	const o = karteOpt(),
		d = details(),
		mitte = app.DATA.center,
		m = marken();
	return stilJSON(o.stil, d, o.hoehen, lib, mitte, o.farben || undefined, o.folie).then((st) => verdichten(mitMarken(st, m), LINIEN[o.linien].f));
}

/** Antipp-Modus „Haus hervorheben“ ein/aus @param {boolean} an */
export function hausWahlSetzen(an) {
	app.hausWahl = !!an && liveAn();
	document.body.classList.toggle('haus-wahl', app.hausWahl);
	// gleiche Sache wie das Färben-Werkzeug in der Leiste am Poster
	/** @type {any} */ (app).werkzeug = app.hausWahl ? 'farbe' : 'hand';
	document.body.dataset.werkzeug = /** @type {any} */ (app).werkzeug;
	dispatchEvent(new Event('ks-werkzeug'));
	if (app.hausWahl) msg('Tippe im Poster auf ein Haus oder eine Straße – nochmal tippen entfernt die Farbe', 'ok');
}

/** Punkt in Ring (Längen/Breite) @param {number[]} pt @param {number[][]} ring */
function inRing(pt, ring) {
	let inn = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i],
			[xj, yj] = ring[j];
		if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inn = !inn;
	}
	return inn;
}
/** @param {number[]} pt @param {number[][][][]} mp */
const inHaus = (pt, mp) => mp.some((poly) => poly.length && inRing(pt, poly[0]));

/** Umgebendes Rechteck [w, s, o, n] @param {number[][][][]} mp */
function huelle_(mp) {
	const b = [Infinity, Infinity, -Infinity, -Infinity];
	for (const poly of mp)
		for (const [x, y] of poly[0] || []) {
			if (x < b[0]) b[0] = x;
			if (y < b[1]) b[1] = y;
			if (x > b[2]) b[2] = x;
			if (y > b[3]) b[3] = y;
		}
	return b;
}

/** Geometrie (Polygon/MultiPolygon) → Liste von Polygonen, gerundet auf 6 Stellen (≈ 10 cm) */
function polygone(/** @type {any} */ geom) {
	const r = (/** @type {number[]} */ c) => [+c[0].toFixed(6), +c[1].toFixed(6)];
	const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
	return polys.map((/** @type {number[][][]} */ poly) => poly.map((ring) => ring.map(r)));
}

/* ---------- Werkzeuge am Poster: was liegt unter dem Zeiger? ---------- */
/** Bildschirmpunkt → Kartenpixel (Bezugsbreite REF) + Länge/Breite, oder null außerhalb der Karte
 * @param {number} cx @param {number} cy */
function kartenPunkt(cx, cy) {
	if (!karte || !liveAn()) return null;
	const cv = karte.getCanvas();
	const r = cv.getBoundingClientRect();
	if (!r.width || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
	const px = ((cx - r.left) / r.width) * cv.clientWidth,
		py = ((cy - r.top) / r.height) * cv.clientHeight;
	const ll = karte.unproject([px, py]);
	return { px, py, pt: [ll.lng, ll.lat], k: r.width / cv.clientWidth };
}

/** Abstand Punkt–Strecke in Pixeln @param {number} x @param {number} y @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
function streckenAbstand(x, y, a, b) {
	const dx = b.x - a.x,
		dy = b.y - a.y;
	const t = dx || dy ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))) : 0;
	return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
}

/**
 * Name der Straße unter dem Punkt (aus der Kachel-Ebene „transportation_name“; die Straßen-Ebene
 * selbst fasst viele Straßen gleicher Art zu einem Objekt zusammen – der Name trennt sie sauber).
 * @param {number} px @param {number} py @param {number} tol Toleranz in Kartenpixeln
 * @returns {{ name: string|null, d: number }}
 */
function strasseBei(px, py, tol) {
	const q = vektorQuelle(karte.getStyle());
	let name = null,
		bd = tol;
	if (!q) return { name, d: bd };
	for (const f of karte.querySourceFeatures(q, { sourceLayer: 'transportation_name' })) {
		const n = f.properties && f.properties.name;
		if (!n) continue;
		const g = f.geometry;
		const linien = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
		for (const l of linien) {
			let a = karte.project(l[0]);
			for (let i = 1; i < l.length; i++) {
				const b = karte.project(l[i]);
				const d = streckenAbstand(px, py, a, b);
				if (d < bd) {
					bd = d;
					name = n;
				}
				a = b;
			}
		}
	}
	return { name, d: bd };
}

/** Gebäude unter dem Punkt (nur der eine Umriss, in dem der Zeiger liegt – sonst der nächste) */
function hausBei(/** @type {number} */ px, /** @type {number} */ py, /** @type {number[]} */ pt) {
	const d = 5;
	const treffer = karte.queryRenderedFeatures([[px - d, py - d], [px + d, py + d]]).filter((/** @type {any} */ f) => f.sourceLayer === 'building' && /Polygon/.test(f.geometry.type));
	/** @type {number[][][]|null} */
	let haus = null,
		drin = false,
		best = Infinity;
	for (const t of treffer)
		for (const poly of polygone(t.geometry)) {
			if (inRing(pt, poly[0])) return { poly, drin: true };
			const bb = huelle_([poly]);
			const dd = Math.hypot(Math.max(bb[0] - pt[0], 0, pt[0] - bb[2]), Math.max(bb[1] - pt[1], 0, pt[1] - bb[3]));
			if (dd < best) {
				best = dd;
				haus = poly;
			}
		}
	return haus ? { poly: haus, drin } : null;
}

/**
 * Was liegt unter dem Bildschirmpunkt? Zuerst schon gefärbte Häuser/Straßen, dann Gebäude
 * (wenn der Zeiger IN einem liegt), dann die nächste Straße, zuletzt ein Gebäude in der Nähe.
 * @param {number} cx @param {number} cy
 * @returns {{ art: 'haus', idx: number, poly?: any } | { art: 'strasse', idx: number, name: string } | { art: 'nichts', grund: string } | null}
 */
export function trefferBei(cx, cy) {
	const K = kartenPunkt(cx, cy);
	if (!K) return null;
	const S = app.S;
	const { px, py, pt, k } = K;
	const hl = Array.isArray(S.haeuser) ? S.haeuser : [];
	const sl = Array.isArray(S.strassen) ? S.strassen : [];
	const hi = hl.findIndex((/** @type {any} */ x) => inHaus(pt, x.p));
	if (hi >= 0) return { art: 'haus', idx: hi };
	const tol = 9 / (k || 1); // ≈ 9 Bildschirm-Pixel
	const st = strasseBei(px, py, tol);
	const si = st.name ? sl.findIndex((/** @type {any} */ x) => x.strasse === st.name) : -1;
	if (si >= 0 && st.d < tol * 0.7) return { art: 'strasse', idx: si, name: /** @type {string} */ (st.name) };
	const z = karte.getZoom();
	const h = z >= 13 ? hausBei(px, py, pt) : null;
	if (h && h.drin) return { art: 'haus', idx: -1, poly: h.poly };
	if (st.name) return { art: 'strasse', idx: si, name: st.name };
	if (h) return { art: 'haus', idx: -1, poly: h.poly };
	if (liveStil(S.karte && S.karte.stil).luftbild) return { art: 'nichts', grund: 'Im Luftbild gibt es keine Hausumrisse oder Straßen zum Färben – wähle einen anderen Stil' };
	if (z < 13) return { art: 'nichts', grund: 'Näher heranzoomen – einzelne Häuser erscheinen erst im Ortsmaßstab' };
	return { art: 'nichts', grund: 'Hier ist kein Haus und keine Straße mit Namen – genauer tippen' };
}

/**
 * Färben-Werkzeug: Haus oder Straße unter dem Zeiger in der Farbe f hervorheben.
 * Schon gefärbt in derselben Farbe → entfernen, in anderer Farbe → umfärben.
 * @param {number} cx @param {number} cy @param {string} f
 */
export function faerbenBei(cx, cy, f) {
	const t = trefferBei(cx, cy);
	if (!t) return false;
	if (t.art === 'nichts') {
		msg(t.grund, 'err');
		return true;
	}
	const S = app.S;
	const liste = t.art === 'haus' ? (Array.isArray(S.haeuser) ? S.haeuser : []) : Array.isArray(S.strassen) ? S.strassen : [];
	const wer = t.art === 'haus' ? 'Haus' : `„${/** @type {any} */ (t).name}“`;
	if (t.idx >= 0) {
		const alt = liste[t.idx];
		if ((alt.f || S.pinColor || '#d64545') === f) {
			markeEntfernen(t.art, t.idx);
			return true;
		}
		markeFaerben(t.art, t.idx, f);
		msg(`${wer} umgefärbt`, 'ok');
		return true;
	}
	if (liste.length >= (t.art === 'haus' ? HAUS_MAX : STRASSE_MAX)) {
		msg(`Höchstens ${t.art === 'haus' ? HAUS_MAX + ' Häuser' : STRASSE_MAX + ' Straßen'} – entferne eine Färbung, um eine neue zu setzen`, 'err');
		return true;
	}
	if (t.art === 'haus') change(() => (S.haeuser = [...liste, { p: [/** @type {any} */ (t).poly], f }]));
	else change(() => (S.strassen = [...liste, { strasse: /** @type {any} */ (t).name, f }]));
	msg(t.art === 'haus' ? 'Haus gefärbt' : `${wer} gefärbt`, 'ok');
	return true;
}

/** Radierer: gefärbtes Haus/Straße unter dem Zeiger entfernen @param {number} cx @param {number} cy */
export function entfernenBei(cx, cy) {
	const t = trefferBei(cx, cy);
	if (!t) return false;
	if (t.art !== 'nichts' && t.idx >= 0) markeEntfernen(t.art, t.idx);
	else msg('Hier ist nichts gefärbt', 'err');
	return true;
}

/** @param {'haus'|'strasse'} art @param {number} idx @param {string} f */
export function markeFaerben(art, idx, f) {
	const S = app.S;
	const key = art === 'haus' ? 'haeuser' : 'strassen';
	change(() => (S[key] = S[key].map((/** @type {any} */ x, /** @type {number} */ i) => (i === idx ? { ...x, f } : x))));
}
/** @param {'haus'|'strasse'} art @param {number} idx */
export function markeEntfernen(art, idx) {
	const S = app.S;
	const key = art === 'haus' ? 'haeuser' : 'strassen';
	change(() => (S[key] = S[key].filter((/** @type {any} */ _, /** @type {number} */ i) => i !== idx)));
	msg(art === 'haus' ? 'Färbung entfernt' : 'Straße wieder normal', 'ok');
}

/** Ältere Aufrufe (Bereich „Markieren“ → „Haus im Poster antippen“) laufen über das Färben-Werkzeug */
export function hausTippen(/** @type {number} */ cx, /** @type {number} */ cy) {
	if (!app.hausWahl || !karte || !liveAn()) return false;
	return faerbenBei(cx, cy, /** @type {any} */ (app).markFarbe || app.S.pinColor || '#d64545');
}
if (typeof window !== 'undefined') /** @type {any} */ (app).hausTippen = hausTippen;

/* ---------- „Du bist hier“ (nur am Bildschirm, nie im Druck) ---------- */
/** @type {any} */
let standortMarke = null;
/** @type {ReturnType<typeof setTimeout>|undefined} */
let standortUhr;

/** Kartenkoordinaten (S.view) eines Längen/Breiten-Punkts @param {number} lon @param {number} lat */
export function kartenXY(lon, lat) {
	const P = app.DATA.proj;
	const [x, y] = merc(lon, lat);
	return { x: (x - P.x0) * P.sc, y: (y - P.y0) * P.sc };
}

/** Liegt der Standort im sichtbaren Kartenausschnitt? */
export function standortSichtbar() {
	const o = /** @type {any} */ (app).standort;
	return !!(karte && o && karte.getBounds().contains([o.lon, o.lat]));
}

/**
 * Standort-Punkt zeigen/ausblenden. dauer > 0 → blendet danach weich aus.
 * @param {boolean} an @param {number} [dauer]
 */
export function standortZeigen(an, dauer = 0) {
	const o = /** @type {any} */ (app).standort;
	clearTimeout(standortUhr);
	if (!an || !o || !karte || !karteLib) {
		if (standortMarke) {
			const el = standortMarke.getElement();
			el.classList.add('weg');
			const m = standortMarke;
			standortMarke = null;
			setTimeout(() => m.remove(), 900);
		}
		/** @type {any} */ (app).standortAn = false;
		dispatchEvent(new Event('ks-standort-anzeige'));
		return;
	}
	if (!standortMarke) {
		const el = document.createElement('div');
		el.className = 'standort-marke';
		el.setAttribute('aria-hidden', 'true');
		el.innerHTML = '<div class="sm-innen"><i class="sm-ring"></i><b class="sm-punkt"></b><span class="sm-text">Du bist hier</span></div>';
		standortMarke = new karteLib.Marker({ element: el, anchor: 'center' }).setLngLat([o.lon, o.lat]).addTo(karte);
	} else standortMarke.setLngLat([o.lon, o.lat]);
	/** @type {any} */ (app).standortAn = true;
	dispatchEvent(new Event('ks-standort-anzeige'));
	if (dauer > 0) standortUhr = setTimeout(() => standortZeigen(false), dauer);
}
if (typeof window !== 'undefined')
	addEventListener('ks-standort', (e) => {
		/** @type {any} */ (app).standort = /** @type {CustomEvent} */ (e).detail;
		/** @type {any} */ (app).standortNeu = true;
		standortZeigen(false);
	});

/* ---------- Wegenetz für „Wege folgen“ beim Routen-Zeichnen ---------- */
// Die Live-Karte hat keine eigenen Kartendaten (DATA.feats) – das Wegenetz (wege.js) bekommt deshalb
// die Straßen und Wege, die MapLibre gerade geladen hat, umgerechnet in Poster-Kartenkoordinaten.
const KL_HAUPT = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const KL_NEBEN = new Set(['minor', 'service', 'residential', 'living_street', 'unclassified']);
const KL_WEG = new Set(['track', 'path', 'footway', 'cycleway', 'pedestrian', 'bridleway', 'steps']);
/** @type {{ key: string, D: any }} */
let WEGE = { key: '', D: null };

/** Straßen/Wege der Live-Karte im Format, das wege.js erwartet ({feats:[{k, a, d}]}) */
export function liveWege() {
	if (!karte || !liveAn() || !app.DATA) return null;
	const z = karte.getZoom();
	const key = karte.getBounds().toArray().flat().map((/** @type {number} */ x) => x.toFixed(4)).join() + '@' + z.toFixed(1) + stilKey;
	if (WEGE.key === key && WEGE.D) return WEGE.D;
	const st = karte.getStyle();
	const quelle = Object.keys(st.sources || {}).find((k) => st.sources[k].type === 'vector');
	if (!quelle) return null;
	const P = app.DATA.proj;
	/** @type {{k: string, a: boolean, d: string}[]} */
	const feats = [];
	for (const f of karte.querySourceFeatures(quelle, { sourceLayer: 'transportation' })) {
		const c = String((f.properties && f.properties.class) || '').replace(/_construction$/, '');
		const k = KL_HAUPT.has(c) ? 'haupt' : KL_NEBEN.has(c) ? 'neben' : KL_WEG.has(c) ? 'weg' : '';
		if (!k) continue;
		const g = f.geometry;
		const linien = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
		let d = '';
		for (const l of linien)
			l.forEach((/** @type {number[]} */ pt, /** @type {number} */ i) => {
				const [X, Y] = merc(pt[0], pt[1]);
				d += (i ? 'L' : 'M') + ((X - P.x0) * P.sc).toFixed(2) + ' ' + ((Y - P.y0) * P.sc).toFixed(2);
			});
		if (d) feats.push({ k, a: false, d });
	}
	WEGE = { key, D: { feats } };
	return WEGE.D;
}

/** Ansicht (S.view in Poster-Kartenkoordinaten) → MapLibre-Mitte und Zoomstufe bei Breite REF */
function kamera(v = app.S.view) {
	const P = app.DATA.proj;
	const mercW = MW / v.z / P.sc;
	return { center: mercInv(v.cx / P.sc + P.x0, v.cy / P.sc + P.y0), zoom: Math.log2(REF / (512 * mercW)), mercW };
}

/* ---------- Live-Karte am Bildschirm ---------- */
/** @type {any} */
let karte = null;
/** @type {HTMLDivElement|null} */
let huelle = null;
let laedt = false;
let pr = 0;
let stilKey = '';
/** Stil, der zuletzt wirklich an die Live-Karte übergeben wurde (setStyle läuft verzögert) */
let stilGesetzt = '';
/** @type {any} */
let karteLib = null;

async function starten() {
	if (karte || laedt) return;
	laedt = true;
	try {
		const lib = await loadMaplibre();
		huelle = document.createElement('div');
		huelle.id = 'liveKarte';
		huelle.className = 'live-karte';
		huelle.setAttribute('aria-hidden', 'true');
		// Karte und Poster in eine gemeinsame Hülle: so bewegen sie sich immer zusammen
		// (auch während Animationen der Seitenleiste oder des Handy-Panels)
		let rahmen = /** @type {HTMLElement|null} */ (app.poster.parentElement);
		if (!rahmen || !rahmen.classList.contains('poster-huelle')) {
			rahmen = document.createElement('div');
			rahmen.className = 'poster-huelle';
			app.poster.before(rahmen);
			rahmen.appendChild(app.poster);
		}
		rahmen.insertBefore(huelle, app.poster);
		const k = kamera();
		pr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
		const o = karteOpt();
		stilKey = JSON.stringify([o, details(), kartenQuelle(app.DATA.center).url, marken()]);
		stilGesetzt = stilKey;
		karte = new lib.Map({
			container: huelle,
			style: await stilKomplett(lib),
			center: k.center,
			zoom: k.zoom,
			interactive: false,
			attributionControl: false,
			// neue Kacheln blenden weich ein (wie bei den Vorbildern)
			fadeDuration: 300,
			pixelRatio: pr,
			renderWorldCopies: false
		});
		karteLib = lib;
		karte.on('dataloading', () => huelle && huelle.classList.add('laedt'));
		karte.on('idle', () => huelle && huelle.classList.remove('laedt'));
		// Poster ändert seine Größe (Fenster, Handy-Panel) → Karte mitführen
		new ResizeObserver(() => liveSync()).observe(app.poster);
	} catch (e) {
		console.warn('Live-Karte nicht verfügbar', e);
	} finally {
		laedt = false;
	}
	liveSync();
}

/** Live-Karte an Poster und Ansicht ausrichten (nach jedem Zeichnen und beim Ziehen) */
export function liveSync() {
	const an = liveAn();
	document.body.classList.toggle('live', an);
	if (!an) {
		if (huelle) huelle.style.display = 'none';
		if (huelle2) huelle2.style.display = 'none';
		return;
	}
	if (!karte) {
		starten();
		return;
	}
	const g = geo();
	// Breite aus dem Layout (nicht aus getBoundingClientRect – das enthält laufende Animationen)
	const pw = parseFloat(app.poster.style.width) || app.poster.getBoundingClientRect().width;
	if (!pw) return;
	const s = pw / g.W; // Bildschirm-Pixel je Poster-Punkt
	const k = (MW * s) / REF; // Skalierung REF → Bildschirm
	const h = (REF * g.MH) / MW;
	const st = /** @type {HTMLDivElement} */ (huelle).style;
	st.display = '';
	// Untergrund in der Papierfarbe des Stils – sonst blitzt am Rand der Kartenfläche ein heller Strich durch
	const fb = kartenFarben(app.S.karte);
	st.background = fb ? fb.bg : '#ffffff';
	// Rand in Papierfarbe, der ≈ 3 Bildschirm-Pixel unter das Poster reicht: Poster-Fenster und
	// Kartenebene liegen auf Bruchteil-Pixeln und werden unterschiedlich gerundet – ohne diesen Rand
	// bleibt nach einem Formatwechsel eine Pixelreihe frei und der helle Hintergrund scheint als Linie durch
	st.boxShadow = `0 0 0 ${(3 / k).toFixed(2)}px ${fb ? fb.bg : '#ffffff'}`;
	// Stil mit Farbverlauf (z. B. „Verlauf“): am Bildschirm färbt eine Ebene IN der Live-Karte die Linien ein
	// (das Poster-SVG darüber kann nicht mit der Karte verrechnen); im Export übernimmt das buildSVG
	const vl = liveStil(app.S.karte.stil).verlauf;
	const vlAn = vl && !(app.S.karte.farben && Object.keys(app.S.karte.farben).length);
	let vd = /** @type {HTMLDivElement|null} */ (/** @type {HTMLDivElement} */ (huelle).querySelector(':scope > .live-verlauf'));
	if (vlAn && !vd) {
		vd = document.createElement('div');
		vd.className = 'live-verlauf';
		vd.style.cssText = 'position:absolute;inset:0;pointer-events:none;mix-blend-mode:lighten;z-index:1';
		/** @type {HTMLDivElement} */ (huelle).appendChild(vd);
	}
	if (vd) {
		vd.style.display = vlAn ? '' : 'none';
		if (vlAn) vd.style.background = `linear-gradient(to bottom right, ${vl.join(', ')})`;
	}
	st.width = REF + 'px';
	st.height = h.toFixed(1) + 'px';
	st.left = (g.mx * s).toFixed(2) + 'px';
	st.top = (g.my * s).toFixed(2) + 'px';
	st.transform = `scale(${k.toFixed(5)})`;
	// Bildschirm-Elemente auf der Karte (Standort-Punkt) behalten ihre Größe
	st.setProperty('--ik', (1 / k).toFixed(4));
	// gestochen scharf: Pixeldichte an die Bildschirmgröße anpassen (nur bei deutlicher Änderung)
	// (bei doppelter Bezugsbreite darf sie unter 1 fallen – sonst rechnet der Grafikchip 4× so viele Bildpunkte)
	const sollPr = Math.min(3, Math.max(1 / DICHTE, (window.devicePixelRatio || 1) * k));
	if (Math.abs(sollPr - pr) / pr > 0.12 && karte.setPixelRatio) {
		pr = sollPr;
		karte.setPixelRatio(pr);
	}
	const canvas = karte.getCanvas();
	if (Math.abs(canvas.clientWidth - REF) > 0.5 || Math.abs(canvas.clientHeight - h) > 0.5) karte.resize();
	// Stil, Höhenlinien oder Kartendetails geändert → neuen Stil setzen (MapLibre tauscht nur, was sich ändert)
	const o = karteOpt(),
		d = details();
	const sk = JSON.stringify([o, d, kartenQuelle(app.DATA.center).url, marken()]);
	if (sk !== stilKey) {
		stilKey = sk;
		stilKomplett(karteLib)
			.then((st) => {
				if (karte && stilKey === sk) {
					karte.setStyle(st);
					stilGesetzt = sk;
				}
			})
			.catch((e) => console.warn('Kartenstil', e));
	}
	const c = kamera();
	karte.jumpTo({ center: c.center, zoom: c.zoom });
	sync2(g, s, k, fb ? fb.bg : '#ffffff');
	// für Tests/Fehlersuche: aktuelle Mitte und Zoomstufe
	/** @type {HTMLDivElement} */ (huelle).dataset.mitte = c.center.map((x) => x.toFixed(5)).join(',') + '@' + c.zoom.toFixed(2);
	// gerade über „Mein Standort“ geöffnet → Standort 8 s zeigen, dann weich ausblenden
	if (/** @type {any} */ (app).standortNeu && app.DATA && app.DATA.src === 'live') {
		/** @type {any} */ (app).standortNeu = false;
		setTimeout(() => standortZeigen(true, 8000), 500);
	}
}

/* ---------- Zweite Karte (geteilte Kartenfläche, Teil B) ---------- */
/** @type {any} */
let karte2 = null;
/** @type {HTMLDivElement|null} */
let huelle2 = null;
let laedt2 = false;
let stilKey2 = '';

async function starten2() {
	if (karte2 || laedt2 || !karteLib || !huelle) return;
	laedt2 = true;
	try {
		huelle2 = document.createElement('div');
		huelle2.id = 'liveKarte2';
		huelle2.className = 'live-karte live-karte2';
		huelle2.setAttribute('aria-hidden', 'true');
		// über der ersten Karte, unter dem Poster
		huelle.after(huelle2);
		const c = kamera(mitteB(geo()));
		stilKey2 = stilKey;
		karte2 = new karteLib.Map({
			container: huelle2,
			style: await stilKomplett(karteLib),
			center: c.center,
			zoom: c.zoom,
			interactive: false,
			attributionControl: false,
			fadeDuration: 300,
			pixelRatio: pr,
			renderWorldCopies: false
		});
		karte2.on('dataloading', () => huelle2 && huelle2.classList.add('laedt'));
		karte2.on('idle', () => huelle2 && huelle2.classList.remove('laedt'));
	} catch (e) {
		console.warn('Zweite Karte nicht verfügbar', e);
	} finally {
		laedt2 = false;
	}
	liveSync();
}

/**
 * Zweite Karte über Teil B legen (gleiche Skalierung und Pixeldichte wie die erste Karte).
 * @param {any} g geo() @param {number} s Bildschirm-Pixel je Poster-Punkt @param {number} k Skalierung REF → Bildschirm @param {string} bg Papierfarbe
 */
function sync2(g, s, k, bg) {
	const r = karte2Rahmen(g);
	if (!r) {
		if (huelle2) huelle2.style.display = 'none';
		return;
	}
	if (!karte2) {
		starten2();
		return;
	}
	const b = r.b;
	const w = (REF * b.w) / MW,
		h = (REF * b.h) / MW;
	const st = /** @type {HTMLDivElement} */ (huelle2).style;
	st.display = '';
	st.background = bg;
	st.boxShadow = `0 0 0 ${(2 / k).toFixed(2)}px ${bg}`;
	st.width = w.toFixed(1) + 'px';
	st.height = h.toFixed(1) + 'px';
	st.left = (b.x * s).toFixed(2) + 'px';
	st.top = (b.y * s).toFixed(2) + 'px';
	st.transform = `scale(${k.toFixed(5)})`;
	st.setProperty('--ik', (1 / k).toFixed(4));
	if (karte2.getPixelRatio && Math.abs(karte2.getPixelRatio() - pr) / pr > 0.01) karte2.setPixelRatio(pr);
	const canvas = karte2.getCanvas();
	if (Math.abs(canvas.clientWidth - w) > 0.5 || Math.abs(canvas.clientHeight - h) > 0.5) karte2.resize();
	if (stilKey2 !== stilKey) {
		const sk = stilKey;
		stilKey2 = sk;
		stilKomplett(karteLib)
			.then((st) => {
				if (karte2 && stilKey2 === sk) karte2.setStyle(st);
			})
			.catch((e) => console.warn('Kartenstil (zweite Karte)', e));
	}
	const c = kamera(mitteB(g));
	karte2.jumpTo({ center: c.center, zoom: c.zoom });
	/** @type {HTMLDivElement} */ (huelle2).dataset.mitte = c.center.map((x) => x.toFixed(5)).join(',') + '@' + c.zoom.toFixed(2);
}

/* ---------- Karte für Druck, Download und Mockup ---------- */
/** @type {{ key: string, px: number, url: string, url2?: string } | null} */
let BILD = null;

function bildKey() {
	const S = app.S,
		v = S.view;
	return JSON.stringify([v.cx.toFixed(3), v.cy.toFixed(3), v.z.toFixed(5), v.a.toFixed(5), details(), karteOpt(), app.DATA.place, marken(), karte2Schluessel()]);
}

/** Teil des Bild-Schlüssels für die zweite Karte (Lage + Ausschnitt; Beschriftungen sind Vektor) */
function karte2Schluessel() {
	if (!karte2Aktiv()) return '';
	const K = karte2Von(app.S),
		v = /** @type {any} */ (K.view);
	return [K.lay, v.cx.toFixed(3), v.cy.toFixed(3), v.z.toFixed(5)].join(',');
}

/**
 * Kartenbild direkt aus der Live-Karte am Bildschirm – sie ist schon fertig gezeichnet, also fast ohne
 * Rechenzeit (für kleine Vorschaubilder wie die Ansichten-Leiste). Wartet, bis der aktuelle Stil und alle
 * Kacheln da sind. null, wenn das nicht geht (dann normal rechnen).
 * @returns {Promise<{ key: string, px: number, url: string } | null>}
 */
export function karteBildLive() {
	if (!karte || !huelle || !liveAn() || karte2Aktiv()) return Promise.resolve(null);
	const key = bildKey();
	if (BILD && BILD.key === key) return Promise.resolve(BILD);
	return new Promise((ok) => {
		let fertig = false;
		const ende = (/** @type {any} */ b) => {
			if (fertig) return;
			fertig = true;
			ok(b);
		};
		setTimeout(() => ende(null), 6000);
		const pruefen = () => {
			if (fertig) return;
			if (bildKey() !== key) return ende(null);
			// Stil noch nicht gesetzt oder Kacheln laden noch → auf den nächsten Ruhezustand warten
			if (stilGesetzt !== stilKey || !karte.isStyleLoaded() || !karte.loaded()) {
				karte.once('idle', () => setTimeout(pruefen, 30));
				return;
			}
			karte.once('render', () => {
				try {
					if (bildKey() !== key) return ende(null);
					const c = karte.getCanvas();
					if (!c.width || !c.height) return ende(null);
					const b = { key, px: c.width, url: c.toDataURL('image/jpeg', 0.92) };
					if (!BILD || BILD.key !== key || BILD.px < b.px) BILD = b;
					ende(BILD);
				} catch {
					ende(null);
				}
			});
			karte.triggerRepaint();
		};
		pruefen();
	});
}

/** Zuletzt gerechnetes Kartenbild, falls es zur aktuellen Ansicht passt (für buildSVG(true)) */
export function karteBildAktuell() {
	return BILD && BILD.key === bildKey() ? BILD : null;
}

/**
 * Kartenfläche als Bild rechnen – in Stücken, damit auch Druckgrößen (bis 300 dpi) gehen.
 * @param {number} pxW gewünschte Breite der Kartenfläche in Bildpunkten
 * @returns {Promise<{ key: string, px: number, url: string, url2?: string }>}
 */
export function karteBild(pxW) {
	const key = bildKey();
	if (BILD && BILD.key === key && BILD.px >= pxW * 0.98) return Promise.resolve(BILD);
	// Läuft gerade eine passende Berechnung? Dann auf diese warten statt eine zweite zu starten
	if (JOB && JOB.key === key && JOB.px >= pxW * 0.98) return JOB.p;
	const p = rechnen(key, pxW);
	JOB = { key, px: pxW, p };
	p.finally(() => {
		if (JOB && JOB.p === p) JOB = null;
	}).catch(() => {});
	return p;
}
/** @type {{ key: string, px: number, p: Promise<{ key: string, px: number, url: string, url2?: string }> } | null} */
let JOB = null;

/**
 * Alles, was die Kartenberechnung vom Zustand braucht – SYNCHRON festgehalten, damit spätere
 * Änderungen (oder ein kurz getauschter Zustand für fremde Entwürfe) nichts verfälschen.
 * @param {any} lib @param {{w: number, h: number, v: {cx: number, cy: number, z: number}}} [teil]
 */
function eingabe(lib, teil) {
	const g = geo();
	// ganze Kartenfläche – oder nur ein Teil (zweite Karte) mit eigener Ansicht
	const w = teil ? (REF * teil.w) / MW : REF;
	const h = ((teil ? teil.h : g.MH) * REF) / MW;
	const v = teil ? teil.v : app.S.view;
	const c = kamera(v);
	const welt = 512 * Math.pow(2, c.zoom);
	const P = app.DATA.proj;
	// Mitte in Welt-Pixeln (bei REF)
	return { w, h, c, welt, mx: (v.cx / P.sc + P.x0) * welt, my: (v.cy / P.sc + P.y0) * welt, stil: stilKomplett(lib) };
}

/** Eingabe für Teil B der geteilten Kartenfläche (oder null) @param {any} lib */
function eingabe2(lib) {
	const g = geo();
	const r = karte2Rahmen(g);
	return r ? eingabe(lib, { w: r.b.w, h: r.b.h, v: mitteB(g) }) : null;
}

/**
 * Kartenfläche offscreen rechnen – in Stücken, damit auch Druckgrößen (bis 300 dpi) gehen.
 * @param {ReturnType<typeof eingabe>} E @param {any} lib @param {number} pxW
 * @returns {Promise<{ url: string, px: number }>}
 */
async function malen(E, lib, pxW) {
	const { w: bw, h, c, welt, mx, my } = E;
	// Kleine Bilder (ein Stück, z. B. Ansichten-Leiste) über eine wiederverwendete unsichtbare Karte:
	// spart Aufbau, Stil-Laden und Kachel-Entpacken – Stilwechsel sind so in Bruchteilen fertig.
	if (pxW <= 2400 && (pxW / REF) * Math.max(bw, h) <= 3600) return malenSchnell(E, lib, pxW);
	const dichte = pxW / REF; // Pixeldichte gegenüber der Bezugsbreite
	const W = Math.round(bw * dichte),
		H = Math.round(h * dichte);
	// Stücke von höchstens ~3600 Bildpunkten (Grenze der Grafikkarten) – aber nie größer als die
	// Kartenfläche selbst: sonst lädt die unsichtbare Karte bei kleinen Bildern riesige Gebiete (Minuten!)
	const stueck = Math.max(64, Math.floor(3600 / dichte));
	const sx = Math.min(stueck, Math.ceil(bw)),
		sy = Math.min(stueck, Math.ceil(h));
	const nx = Math.ceil(bw / sx),
		ny = Math.ceil(h / sy);
	const ziel = document.createElement('canvas');
	ziel.width = W;
	ziel.height = H;
	const zctx = /** @type {CanvasRenderingContext2D} */ (ziel.getContext('2d'));
	const div = document.createElement('div');
	div.style.cssText = `position:fixed;left:-30000px;top:0;width:${sx}px;height:${sy}px;pointer-events:none`;
	document.body.appendChild(div);
	/** @type {any} */
	let m = null;
	try {
		m = new lib.Map({
			container: div,
			style: await E.stil,
			center: c.center,
			zoom: c.zoom,
			interactive: false,
			attributionControl: false,
			fadeDuration: 0,
			pixelRatio: dichte,
			renderWorldCopies: false,
			maxCanvasSize: [4096, 4096],
			canvasContextAttributes: { preserveDrawingBuffer: true }
		});
		const fertig = () =>
			new Promise((ok, nein) => {
				const t = setTimeout(() => nein(new Error('Zeitüberschreitung beim Kartenrechnen')), 60000);
				m.once('idle', () => {
					clearTimeout(t);
					ok(undefined);
				});
			});
		await fertig();
		for (let j = 0; j < ny; j++)
			for (let i = 0; i < nx; i++) {
				// Mitte dieses Stücks in Welt-Pixeln → Längen-/Breitengrad
				const wx = mx - bw / 2 + (i + 0.5) * sx,
					wy = my - h / 2 + (j + 0.5) * sy;
				m.jumpTo({ center: mercInv(wx / welt, wy / welt), zoom: c.zoom });
				await fertig();
				const src = m.getCanvas();
				zctx.drawImage(src, 0, 0, src.width, src.height, Math.round(i * sx * dichte), Math.round(j * sy * dichte), src.width, src.height);
			}
		return { url: ziel.toDataURL('image/jpeg', 0.92), px: W };
	} finally {
		try {
			m && m.remove();
		} catch {}
		div.remove();
		ziel.width = ziel.height = 1;
	}
}

/** Wiederverwendete unsichtbare Karte für kleine Bilder @type {{ m: any, div: HTMLElement, w: number, h: number, d: number } | null} */
let VK = null;
let VK_SPERRE = Promise.resolve();

/** Wie malen(), aber in EINEM Stück über die gemerkte Karte (nacheinander, nie gleichzeitig) @param {ReturnType<typeof eingabe>} E @param {any} lib @param {number} pxW */
async function malenSchnell(E, lib, pxW) {
	const vorher = VK_SPERRE;
	/** @type {() => void} */
	let frei = () => {};
	VK_SPERRE = new Promise((r) => (frei = () => r(undefined)));
	await vorher;
	try {
		const { w: bw, h, c } = E;
		const d = pxW / REF;
		const w = Math.ceil(bw),
			hh = Math.ceil(h);
		const stil = await E.stil;
		const fertig = (/** @type {any} */ m) =>
			new Promise((ok, nein) => {
				const t = setTimeout(() => nein(new Error('Zeitüberschreitung beim Kartenrechnen')), 60000);
				m.once('idle', () => {
					clearTimeout(t);
					ok(undefined);
				});
				m.triggerRepaint();
			});
		if (VK && (VK.w !== w || VK.h !== hh || Math.abs(VK.d - d) > 1e-6)) {
			try {
				VK.m.remove();
			} catch {}
			VK.div.remove();
			VK = null;
		}
		if (!VK) {
			const div = document.createElement('div');
			div.style.cssText = `position:fixed;left:-30000px;top:0;width:${w}px;height:${hh}px;pointer-events:none`;
			document.body.appendChild(div);
			const m = new lib.Map({
				container: div,
				style: stil,
				center: c.center,
				zoom: c.zoom,
				interactive: false,
				attributionControl: false,
				fadeDuration: 0,
				pixelRatio: d,
				renderWorldCopies: false,
				maxCanvasSize: [4096, 4096],
				canvasContextAttributes: { preserveDrawingBuffer: true }
			});
			VK = { m, div, w, h: hh, d };
		} else {
			VK.m.setStyle(stil, { diff: true });
			VK.m.jumpTo({ center: c.center, zoom: c.zoom });
		}
		const m = VK.m;
		try {
			await fertig(m);
		} catch (e) {
			try {
				m.remove();
			} catch {}
			VK && VK.div.remove();
			VK = null;
			throw e;
		}
		const src = m.getCanvas();
		const ziel = document.createElement('canvas');
		ziel.width = Math.round(bw * d);
		ziel.height = Math.round(h * d);
		/** @type {CanvasRenderingContext2D} */ (ziel.getContext('2d')).drawImage(src, 0, 0);
		const url = ziel.toDataURL('image/jpeg', 0.92);
		ziel.width = ziel.height = 1;
		return { url, px: Math.round(bw * d) };
	} finally {
		frei();
	}
}

/** @param {string} key @param {number} pxW */
async function rechnen(key, pxW) {
	const lib = await loadMaplibre();
	const E = eingabe(lib),
		E2 = eingabe2(lib);
	const r = await malen(E, lib, pxW);
	// zweite Karte: gleiche Pixeldichte, nur ihr Teil der Fläche
	const r2 = E2 ? await malen(E2, lib, pxW) : null;
	BILD = { key, px: r.px, url: r.url, ...(r2 ? { url2: r2.url } : {}) };
	return BILD;
}

/** @type {{ key: string, px: number, url: string } | null} */
let MBILD = null;
/**
 * Folien-Maske der Kartenfläche: Folie weiß, alles andere schwarz (gleiche Lage wie karteBild).
 * @param {number} pxW
 */
export async function karteMaske(pxW) {
	const key = bildKey() + '|maske';
	if (MBILD && MBILD.key === key && MBILD.px >= pxW * 0.98) return MBILD;
	const lib = await loadMaplibre();
	MASKE = true;
	/** @type {any} */
	let E;
	try {
		E = eingabe(lib);
	} finally {
		MASKE = false;
	}
	const r = await malen(E, lib, pxW);
	MBILD = { key, px: r.px, url: r.url };
	return MBILD;
}

/**
 * Vorschaubild eines GESPEICHERTEN Entwurfs (nicht das offene Poster) – für „Meine Poster“ und Sets.
 * Der Zustand wird dafür nur kurz und synchron getauscht; das offene Poster bleibt unberührt.
 * @param {any} d Entwurf (draftPayload) @param {number} [breite] Bildbreite in Bildpunkten
 * @returns {Promise<string>} Blob-Adresse des Posterbilds
 */
export async function entwurfVorschau(d, breite = 360) {
	const lib = await loadMaplibre();
	const pl = d.place || {};
	const mitte = Number.isFinite(pl.lon) ? [pl.lon, pl.lat] : [(d.b.w + d.b.e) / 2, (d.b.n + d.b.s) / 2];
	const D = liveDaten(d.b, { name: pl.name || '', region: pl.region || '', center: mitte });
	const S = JSON.parse(JSON.stringify(d.S));
	const keepS = app.S,
		keepD = app.DATA;
	/** Zustand kurz tauschen (ohne await dazwischen!) @template T @param {() => T} fn @returns {T} */
	const mit = (fn) => {
		app.S = S;
		app.DATA = D;
		try {
			return fn();
		} finally {
			app.S = keepS;
			app.DATA = keepD;
		}
	};
	const E = mit(() => {
		neuAnwenden(S);
		fitPrint(S);
		return liveAn() ? { a: eingabe(lib), b: eingabe2(lib) } : null;
	});
	const px = Math.max(400, breite * 1.4);
	const karte = E ? await malen(E.a, lib, px) : null;
	if (karte && E && E.b) /** @type {any} */ (karte).url2 = (await malen(E.b, lib, px)).url;
	const svg = mit(() => {
		app.karteBildFuer = karte;
		try {
			return buildSVG(true);
		} finally {
			app.karteBildFuer = null;
		}
	});
	return alsBild(svg, breite);
}

/**
 * Vor jedem Export aufrufen: rechnet die Live-Karte in der nötigen Auflösung, damit buildSVG(true)
 * sie einsetzen kann. Im alten Editor ohne Wirkung.
 * @param {number} pxW Breite der Kartenfläche in Bildpunkten
 */
export async function karteFuerExport(pxW) {
	if (liveAn()) await karteBild(Math.max(400, Math.round(pxW)));
	await bilderFuerExport(pxW);
}

// Werbebilder (tests/_la.mjs u. a.): Ausschnitt genau festlegen – Mitte + Breite in km
if (typeof window !== 'undefined')
	/** @type {any} */ (window).__ansichtGeo = (/** @type {number} */ lon, /** @type {number} */ lat, /** @type {number} */ km) => {
		const d = km / (111.32 * Math.cos((lat * Math.PI) / 180));
		const a = kartenXY(lon - d / 2, lat),
			b = kartenXY(lon + d / 2, lat),
			m = kartenXY(lon, lat);
		change(() => (app.S.view = { ...app.S.view, cx: m.x, cy: m.y, z: MW / (b.x - a.x) }));
		return app.S.view;
	};
// Werbebilder ohne Quellenangabe im Bild (die steht dann auf der Seite darunter) – nur für Testskripte
if (typeof window !== 'undefined') /** @type {any} */ (window).__ohneQuelle = (/** @type {boolean} */ an) => (/** @type {any} */ (app).ohneQuelle = an);
// Fehlersuche (Tests): passt das gerechnete Kartenbild zur Ansicht?
if (typeof window !== 'undefined') /** @type {any} */ (window).__entwurfVorschau = entwurfVorschau;
if (typeof window !== 'undefined') /** @type {any} */ (window).__karteBild = (/** @type {number} */ px) => karteBild(px).then((b) => ({ px: b.px, zwei: !!b.url2 }));
if (typeof window !== 'undefined') /** @type {any} */ (window).__liveDebug = () => ({ key: app.S && app.DATA ? bildKey() : '', bild: BILD && BILD.key, px: BILD && BILD.px, job: JOB && JOB.key, svgMitKarte: app.S && app.DATA ? buildSVG(true).includes('data:image/jpeg') : null, wege: (() => { const W = liveWege(); return W ? W.feats.length : -1; })(), gebiet: (() => { try { return karte ? karte.getStyle().layers.filter((/** @type {any} */ l) => l.id.startsWith('gebiet-')).map((/** @type {any} */ l) => l.id) : []; } catch { return []; } })() });
