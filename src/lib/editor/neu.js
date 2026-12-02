// Neuer Karteneditor: Die Karte im Poster ist eine Live-Karte (MapLibre, Grafikchip) – wie bei
// Cartida/Momenterie flüssig beim Ziehen und Zoomen. Rahmen und Text zeichnet weiter das Poster-SVG
// darüber (die Kartenfläche bleibt dort durchsichtig, außen deckt das „Passepartout“ ab).
//
// Damit Vorschau und Druck exakt gleich aussehen, rechnet die Karte immer mit derselben Bezugsbreite
// (REF Bildpunkte für die Kartenbreite) – am Bildschirm nur per CSS skaliert, im Druck mit höherer
// Pixeldichte in Stücken gerechnet (bis 300 dpi).
import { app as appUntyped } from './app.js';
import { MW } from './basis.js';
import { istNeu } from './modus.js';
import { loadMaplibre } from '../karte/ortswahl.js';
import { mercInv } from '../karte/raster.js';
import { buildSVG, geo, alsBild } from './zeichnen.js';
import { liveDaten } from '../karte/daten.js';
import { stilJSON, liveStil, inBayern } from '../karte/live-stile.js';
import { kartenQuelle } from '../karte/stadtplan-stil.js';
import { applyDesign } from '../themen/designs.js';
import { PRESETS } from '../themen/vorlagen.js';
import { SIZES, fitPrint } from './druck.js';
import { change } from './zustand.js';
import { msg } from './ansicht.js';
import { merc } from '../karte/overpass.js';

/** @type {any} */
const app = appUntyped;

/** Bezugsbreite der Karte in CSS-Pixeln (bestimmt Zoomstufe und damit Detail und Linienstärke) */
export const REF = 800;

/** Läuft gerade der neue Editor mit Live-Karte? */
export function liveAn() {
	const S = app.S;
	return istNeu() && !!S && !!app.DATA && S.mode === 'std' && S.base === 'stadtplan' && (!S.motif || S.motif === 'karte') && !(S.multi && S.multi.on);
}

/**
 * Zustand auf den neuen Editor ausrichten: Stadtplan-Karte, Stadtplan-Design, alte Extras aus.
 * @param {any} S
 */
export function neuAnwenden(S) {
	if (!istNeu() || !S) return S;
	S.mode = 'std';
	S.base = 'stadtplan';
	// Sternenhimmel nur als Partner im 2er-Set (Druckauftrag), sonst immer die Live-Karte
	S.motif = S.motif === 'sterne' && S.sky ? 'sterne' : 'karte';
	S.multi = null;
	// Route bleibt (liegt als eigene Ebene über der Live-Karte); nur gültige Strecken
	S.route = S.route && Array.isArray(S.route.pts) && S.route.pts.length ? S.route : null;
	S.hoehen = null;
	S.pins = Array.isArray(S.pins) ? S.pins : [];
	S.haeuser = Array.isArray(S.haeuser) ? S.haeuser.slice(0, HAUS_MAX) : [];
	// Immer eine echte Druckgröße (Druckprodukte gibt es nur in festen Größen) – Standard 30 × 40 cm
	if (!S.print || !(/** @type {any} */ (SIZES)[S.print.k])) {
		S.print = { k: '30x40', q: false };
		fitPrint(S);
	}
	S.fx = {};
	S.labels = false;
	// Kartenstil (Stadtplan, Navy, Vintage …) und Höhenlinien
	let st = liveStil(S.karte && S.karte.stil);
	// Luftbild gibt es nur in Bayern – woanders zurück zum Stadtplan
	const c = app.DATA && app.DATA.center;
	if (st.luftbild && c && !inBayern(c[0], c[1])) st = liveStil('stadtplan');
	S.karte = { stil: st.id, hoehen: !!(S.karte && S.karte.hoehen) };
	if (S.preset !== st.vorlage || S.design !== 'stadtplan') stilFarben(S, st.vorlage);
	return S;
}

/**
 * Papier- und Schriftfarbe des Posters passend zum Kartenstil (aus der alten Vorlage des Stils).
 * @param {any} S @param {string} vorlage
 */
function stilFarben(S, vorlage) {
	const P = /** @type {any} */ (PRESETS)[vorlage] || PRESETS.stadtplan;
	S.preset = vorlage;
	S.bg = !P.bg || P.bg === 'none' ? '#ffffff' : P.bg;
	applyDesign(S, 'stadtplan', P, true);
}

/** Kartenstil wählen (Bereich „Stil“) @param {any} S @param {string} id */
export function stilSetzen(S, id) {
	const st = liveStil(id);
	S.karte = { ...(S.karte || {}), stil: st.id };
	stilFarben(S, st.vorlage);
}

/** Aktueller Kartenstil + Höhenlinien */
function karteOpt() {
	const k = (app.S && app.S.karte) || {};
	return { stil: liveStil(k.stil).id, hoehen: !!k.hoehen };
}

/** Sichtbare Ebenen nach „Kartendetails“ (S.cls.haus.h = Gebäude aus, Straßen aus = nur Gebäude) */
function details() {
	const c = (app.S && app.S.cls) || {};
	return { haeuser: !(c.haus && c.haus.h), strassen: !(c.haupt && c.haupt.h && c.neben && c.neben.h) };
}

/* ---------- Hervorgehobene Häuser ---------- */
/** Höchstens so viele Häuser (hält Entwurf und Teilen-Link klein) */
const HAUS_MAX = 12;

/** Hervorgehobene Häuser + Farbe (Teil des Stil-Schlüssels) */
function marken() {
	const S = app.S || {};
	return { h: Array.isArray(S.haeuser) ? S.haeuser : [], c: S.pinColor || '#d64545' };
}

/**
 * Kartenstil um die hervorgehobenen Häuser ergänzen (eigene GeoJSON-Quelle ganz oben).
 * Der Stil wird kopiert – fertige Landkarten-Stile liegen im Zwischenspeicher.
 * @param {any} st @param {{ h: any[], c: string }} [m]
 */
function mitMarken(st, m = marken()) {
	const { h, c } = m;
	if (!h.length) return st;
	const data = { type: 'FeatureCollection', features: h.map((/** @type {any} */ x) => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: x.p } })) };
	return {
		...st,
		sources: { ...st.sources, marken: { type: 'geojson', data } },
		layers: [
			...st.layers,
			{ id: 'marken-haus', type: 'fill', source: 'marken', paint: { 'fill-color': c, 'fill-antialias': true } },
			{ id: 'marken-rand', type: 'line', source: 'marken', layout: { 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': 0.8 } }
		]
	};
}

/** Kartenstil inkl. Markierungen @param {any} lib */
function stilKomplett(lib) {
	// alle Eingaben SOFORT festhalten (der Zustand kann sich bis zum Ende des Ladens ändern)
	const o = karteOpt(),
		d = details(),
		mitte = app.DATA.center,
		m = marken();
	return stilJSON(o.stil, d, o.hoehen, lib, mitte).then((st) => mitMarken(st, m));
}

/** Antipp-Modus „Haus hervorheben“ ein/aus @param {boolean} an */
export function hausWahlSetzen(an) {
	app.hausWahl = !!an && liveAn();
	document.body.classList.toggle('haus-wahl', app.hausWahl);
	if (app.hausWahl) msg('Tippe im Poster auf ein Gebäude – nochmal tippen entfernt es', 'ok');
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

/**
 * Antippen im Poster, während „Haus hervorheben“ aktiv ist (aus bedienung.js).
 * @param {number} cx @param {number} cy Bildschirmkoordinaten
 * @returns {boolean} true = Tipp wurde verarbeitet
 */
export function hausTippen(cx, cy) {
	if (!app.hausWahl || !karte || !liveAn()) return false;
	const cv = karte.getCanvas();
	const r = cv.getBoundingClientRect();
	if (!r.width || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return true;
	const px = ((cx - r.left) / r.width) * cv.clientWidth,
		py = ((cy - r.top) / r.height) * cv.clientHeight;
	const ll = karte.unproject([px, py]);
	const pt = [ll.lng, ll.lat];
	const S = app.S;
	const liste = Array.isArray(S.haeuser) ? S.haeuser : [];
	// schon hervorgehoben? → wieder entfernen
	const alt = liste.findIndex((/** @type {any} */ x) => inHaus(pt, x.p));
	if (alt >= 0) {
		change(() => (S.haeuser = liste.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== alt)));
		msg('Hervorhebung entfernt', 'ok');
		return true;
	}
	if (karte.getZoom() < 13) {
		msg('Zum Hervorheben näher heranzoomen – einzelne Häuser erscheinen erst im Ortsmaßstab', 'err');
		return true;
	}
	const d = 5; // etwas Spielraum für Finger
	const treffer = karte.queryRenderedFeatures([[px - d, py - d], [px + d, py + d]]).filter((/** @type {any} */ f) => f.sourceLayer === 'building' && /Polygon/.test(f.geometry.type));
	if (!treffer.length) {
		msg(liveStil(S.karte && S.karte.stil).luftbild ? 'Im Luftbild gibt es keine Hausumrisse – wähle einen anderen Stil' : 'Hier ist kein Gebäude – genauer tippen oder näher heranzoomen', 'err');
		return true;
	}
	// Die Kartendaten fassen oft viele Häuser zu EINEM Objekt zusammen → nur den Umriss nehmen,
	// in dem der Finger liegt (sonst der nächstgelegene)
	/** @type {number[][][]|null} */
	let haus = null;
	let best = Infinity;
	for (const t of treffer)
		for (const poly of polygone(t.geometry)) {
			if (inRing(pt, poly[0])) {
				haus = poly;
				best = -1;
				break;
			}
			const bb = huelle_([poly]);
			const dd = Math.hypot(Math.max(bb[0] - pt[0], 0, pt[0] - bb[2]), Math.max(bb[1] - pt[1], 0, pt[1] - bb[3]));
			if (dd < best) {
				best = dd;
				haus = poly;
			}
		}
	if (!haus) return true;
	const p = [haus];
	if (liste.length >= HAUS_MAX) {
		msg(`Höchstens ${HAUS_MAX} Häuser – entferne eines, um ein neues zu markieren`, 'err');
		return true;
	}
	change(() => (S.haeuser = [...liste, { p }]));
	msg('Haus hervorgehoben', 'ok');
	return true;
}
if (typeof window !== 'undefined') /** @type {any} */ (app).hausTippen = hausTippen;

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
	const fb = liveStil(app.S.karte && app.S.karte.stil).farben;
	st.background = fb ? fb.bg : '#ffffff';
	// Rand in Papierfarbe, der ≈ 3 Bildschirm-Pixel unter das Poster reicht: Poster-Fenster und
	// Kartenebene liegen auf Bruchteil-Pixeln und werden unterschiedlich gerundet – ohne diesen Rand
	// bleibt nach einem Formatwechsel eine Pixelreihe frei und der helle Hintergrund scheint als Linie durch
	st.boxShadow = `0 0 0 ${(3 / k).toFixed(2)}px ${fb ? fb.bg : '#ffffff'}`;
	st.width = REF + 'px';
	st.height = h.toFixed(1) + 'px';
	st.left = (g.mx * s).toFixed(2) + 'px';
	st.top = (g.my * s).toFixed(2) + 'px';
	st.transform = `scale(${k.toFixed(5)})`;
	// gestochen scharf: Pixeldichte an die Bildschirmgröße anpassen (nur bei deutlicher Änderung)
	const sollPr = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * k));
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
				if (karte && stilKey === sk) karte.setStyle(st);
			})
			.catch((e) => console.warn('Kartenstil', e));
	}
	const c = kamera();
	karte.jumpTo({ center: c.center, zoom: c.zoom });
	// für Tests/Fehlersuche: aktuelle Mitte und Zoomstufe
	/** @type {HTMLDivElement} */ (huelle).dataset.mitte = c.center.map((x) => x.toFixed(5)).join(',') + '@' + c.zoom.toFixed(2);
}

/* ---------- Karte für Druck, Download und Mockup ---------- */
/** @type {{ key: string, px: number, url: string } | null} */
let BILD = null;

function bildKey() {
	const S = app.S,
		v = S.view;
	return JSON.stringify([v.cx.toFixed(3), v.cy.toFixed(3), v.z.toFixed(5), v.a.toFixed(5), details(), karteOpt(), app.DATA.place, marken()]);
}

/** Zuletzt gerechnetes Kartenbild, falls es zur aktuellen Ansicht passt (für buildSVG(true)) */
export function karteBildAktuell() {
	return BILD && BILD.key === bildKey() ? BILD : null;
}

/**
 * Kartenfläche als Bild rechnen – in Stücken, damit auch Druckgrößen (bis 300 dpi) gehen.
 * @param {number} pxW gewünschte Breite der Kartenfläche in Bildpunkten
 * @returns {Promise<{ key: string, px: number, url: string }>}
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
/** @type {{ key: string, px: number, p: Promise<{ key: string, px: number, url: string }> } | null} */
let JOB = null;

/**
 * Alles, was die Kartenberechnung vom Zustand braucht – SYNCHRON festgehalten, damit spätere
 * Änderungen (oder ein kurz getauschter Zustand für fremde Entwürfe) nichts verfälschen.
 * @param {any} lib
 */
function eingabe(lib) {
	const g = geo();
	const h = (REF * g.MH) / MW;
	const c = kamera();
	const welt = 512 * Math.pow(2, c.zoom);
	const P = app.DATA.proj,
		v = app.S.view;
	// Mitte in Welt-Pixeln (bei REF)
	return { h, c, welt, mx: (v.cx / P.sc + P.x0) * welt, my: (v.cy / P.sc + P.y0) * welt, stil: stilKomplett(lib) };
}

/**
 * Kartenfläche offscreen rechnen – in Stücken, damit auch Druckgrößen (bis 300 dpi) gehen.
 * @param {ReturnType<typeof eingabe>} E @param {any} lib @param {number} pxW
 * @returns {Promise<{ url: string, px: number }>}
 */
async function malen(E, lib, pxW) {
	const { h, c, welt, mx, my } = E;
	const dichte = pxW / REF; // Pixeldichte gegenüber der Bezugsbreite
	const W = Math.round(REF * dichte),
		H = Math.round(h * dichte);
	// Stücke von höchstens ~3600 Bildpunkten (Grenze der Grafikkarten) – aber nie größer als die
	// Kartenfläche selbst: sonst lädt die unsichtbare Karte bei kleinen Bildern riesige Gebiete (Minuten!)
	const stueck = Math.max(64, Math.floor(3600 / dichte));
	const sx = Math.min(stueck, REF),
		sy = Math.min(stueck, Math.ceil(h));
	const nx = Math.ceil(REF / sx),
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
				const wx = mx - REF / 2 + (i + 0.5) * sx,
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

/** @param {string} key @param {number} pxW */
async function rechnen(key, pxW) {
	const lib = await loadMaplibre();
	const E = eingabe(lib);
	const r = await malen(E, lib, pxW);
	BILD = { key, px: r.px, url: r.url };
	return BILD;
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
		return liveAn() ? eingabe(lib) : null;
	});
	const karte = E ? await malen(E, lib, Math.max(400, breite * 1.4)) : null;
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
}

// Fehlersuche (Tests): passt das gerechnete Kartenbild zur Ansicht?
if (typeof window !== 'undefined') /** @type {any} */ (window).__entwurfVorschau = entwurfVorschau;
if (typeof window !== 'undefined') /** @type {any} */ (window).__liveDebug = () => ({ key: app.S && app.DATA ? bildKey() : '', bild: BILD && BILD.key, px: BILD && BILD.px, job: JOB && JOB.key, svgMitKarte: app.S && app.DATA ? buildSVG(true).includes('data:image/jpeg') : null, wege: (() => { const W = liveWege(); return W ? W.feats.length : -1; })() });
