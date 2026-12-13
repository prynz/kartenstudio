// Zweite Karte im Poster (neuer Editor, Stadtkarte): Kartenfläche geteilt – nebeneinander oder übereinander.
// Teil A = die gewohnte Karte (S.view, ganze Fläche, Ort rückt in die linke/obere Hälfte),
// Teil B = eigene Karte mit eigenem Ort, Ausschnitt und Zoom (S.karte2.view), gleicher Stil.
// S.karte2.view beschreibt Teil B so, als würde Karte B die GANZE Kartenfläche füllen
// (gleiche Rechnung wie S.view) – Ziehen, Mausrad und zwei Finger funktionieren dadurch genau gleich.
import { app as appUntyped } from './app.js';
import { MW } from './basis.js';
import { fotoVon, FOTO_LAYOUTS } from './foto.js';

/** @type {any} */
const app = appUntyped;

export const KARTE2_LAYOUTS = [
	{ id: 'neben', name: 'Nebeneinander' },
	{ id: 'ueber', name: 'Übereinander' }
];

/** @param {any} v */
const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

/** Zustand mit Standardwerten @param {any} S */
export function karte2Von(S) {
	const k = (S && S.karte2) || {};
	const v = k.view || {};
	return {
		an: !!k.an,
		lay: KARTE2_LAYOUTS.some((l) => l.id === k.lay) ? k.lay : 'neben',
		name: typeof k.name === 'string' ? k.name.slice(0, 80) : '',
		lon: zahl(k.lon) ? k.lon : null,
		lat: zahl(k.lat) ? k.lat : null,
		view: zahl(v.cx) && zahl(v.cy) && zahl(v.z) && v.z > 0 ? { cx: v.cx, cy: v.cy, z: v.z } : null,
		textA: typeof k.textA === 'string' ? k.textA.slice(0, 60) : '',
		textB: typeof k.textB === 'string' ? k.textB.slice(0, 60) : ''
	};
}

/** Foto-Layout, das die Kartenfläche schon teilt (dann keine zweite Karte) @param {any} S */
export function fotoTeilt(S) {
	const lay = fotoVon(S).lay;
	return !!(FOTO_LAYOUTS.find((l) => l.id === lay) || {}).teil;
}

/** Ist die zweite Karte wirklich zu sehen? (nur Stadtkarte, nicht mit geteiltem Foto) @param {any} [S] */
export function karte2Aktiv(S = app.S) {
	if (!S || (S.motif && S.motif !== 'karte')) return false;
	const K = karte2Von(S);
	return K.an && !!K.view && !fotoTeilt(S);
}

/** Abstand zwischen den beiden Karten (Papierstreifen) */
const spalt = () => Math.max(8, MW * 0.012);

/**
 * Lage der beiden Teile im Poster (Poster-Einheiten).
 * @param {any} g geo() @param {any} [S]
 * @returns {null|{lay: string, a: {x:number,y:number,w:number,h:number}, b: {x:number,y:number,w:number,h:number}, band: string}}
 */
export function karte2Rahmen(g, S = app.S) {
	if (!karte2Aktiv(S)) return null;
	const K = karte2Von(S);
	const X = g.mx,
		Y = g.my,
		W = MW,
		H = g.MH,
		s = spalt();
	const rect = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`;
	if (K.lay === 'ueber') {
		const h = H / 2;
		return { lay: K.lay, a: { x: X, y: Y, w: W, h }, b: { x: X, y: Y + h, w: W, h }, band: rect(X, Y + h - s / 2, W, s) };
	}
	const w = W / 2;
	return { lay: K.lay, a: { x: X, y: Y, w, h: H }, b: { x: X + w, y: Y, w, h: H }, band: rect(X + w - s / 2, Y, s, H) };
}

/**
 * Wie weit liegt die Mitte von Teil A/B neben der Mitte der ganzen Kartenfläche? (Poster-Einheiten)
 * @param {string} lay @param {'a'|'b'} teil @param {number} MH
 */
export function teilVersatz(lay, teil, MH) {
	const f = teil === 'a' ? -1 : 1;
	return lay === 'ueber' ? { x: 0, y: (f * MH) / 4 } : { x: (f * MW) / 4, y: 0 };
}

/** Kartenmitte (Kartenkoordinaten) von Teil B – dort steht die Kamera der zweiten Karte @param {any} g */
export function mitteB(g, S = app.S) {
	const K = karte2Von(S);
	const v = /** @type {{cx:number,cy:number,z:number}} */ (K.view);
	const d = teilVersatz(K.lay, 'b', g.MH);
	return { cx: v.cx + d.x / v.z, cy: v.cy + d.y / v.z, z: v.z };
}

/** Liegt ein Poster-Punkt in Teil B? @param {{x:number,y:number}} p @param {any} g */
export function inTeilB(p, g) {
	const r = karte2Rahmen(g);
	if (!r) return false;
	const b = r.b;
	return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Papierfarbe */
const papier = () => {
	const bg = app.S && app.S.bg;
	return bg && bg !== 'none' ? bg : '#ffffff';
};

/** Beschnitt auf Teil A (für Markierungen/Route – die gehören zur ersten Karte) @param {any} g */
export function karte2ClipA(g) {
	const r = karte2Rahmen(g);
	if (!r) return '';
	const a = r.a;
	return `<defs><clipPath id="cK2A"><rect x="${a.x.toFixed(1)}" y="${a.y.toFixed(1)}" width="${a.w.toFixed(1)}" height="${a.h.toFixed(1)}"/></clipPath></defs>`;
}

/**
 * Zweite Karte im Poster-SVG: im Export das gerechnete Kartenbild von Teil B, immer der Papierstreifen
 * dazwischen und die Beschriftungen der beiden Karten.
 * @param {any} g geo() @param {boolean} forExport @param {any} [bild] Kartenbild ({url2})
 */
export function karte2SVG(g, forExport, bild) {
	const r = karte2Rahmen(g);
	if (!r) return '';
	const K = karte2Von(app.S);
	const pap = papier();
	const ink = (app.S.title && app.S.title.color) || '#222';
	let o = '<g id="karte2" clip-path="url(#cIn)">';
	const b = r.b;
	if (forExport) {
		o += bild && bild.url2 ? `<image href="${bild.url2}" x="${b.x.toFixed(2)}" y="${b.y.toFixed(2)}" width="${b.w.toFixed(2)}" height="${b.h.toFixed(2)}" preserveAspectRatio="none"/>` : `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${pap}"/>`;
	}
	o += `<path d="${r.band}" fill="${pap}"/>`;
	// Beschriftung je Karte: kleines Schild in Papierfarbe unten mittig im Teil
	const schild = (/** @type {{x:number,y:number,w:number,h:number}} */ t, /** @type {string} */ text, /** @type {string} */ id) => {
		if (!text) return '';
		const fs = Math.max(15, Math.min(24, t.w * 0.04));
		const txt = text.toUpperCase();
		const bw = Math.min(t.w - 24, txt.length * fs * 0.72 + fs * 1.6);
		const cx = t.x + t.w / 2,
			y = t.y + t.h - fs * 1.4 - Math.max(14, t.h * 0.04);
		return `<g id="${id}"><rect x="${(cx - bw / 2).toFixed(1)}" y="${(y - fs * 0.95).toFixed(1)}" width="${bw.toFixed(1)}" height="${(fs * 1.9).toFixed(1)}" rx="${(fs * 0.95).toFixed(1)}" fill="${pap}" fill-opacity=".92"/><text x="${cx.toFixed(1)}" y="${(y + fs * 0.36).toFixed(1)}" text-anchor="middle" font-family="SgMD, Inter, sans-serif" font-size="${fs.toFixed(1)}" letter-spacing="${(fs * 0.12).toFixed(1)}" fill="${ink}" textLength="${txt.length * fs * 0.72 > bw - fs ? (bw - fs * 1.2).toFixed(1) : ''}" lengthAdjust="spacingAndGlyphs">${esc(txt)}</text></g>`.replace(' textLength="" lengthAdjust="spacingAndGlyphs"', '');
	};
	o += schild(r.a, K.textA, 'karte2TextA');
	o += schild(r.b, K.textB, 'karte2TextB');
	return o + '</g>';
}

/** Ansicht der zweiten Karte setzen (nur Zoom wird begrenzt) @param {{cx:number,cy:number,z:number}} v @param {{zmin:number,zmax:number}} [L] */
export function view2Setzen(v, L) {
	const z = L ? Math.min(L.zmax, Math.max(L.zmin, v.z)) : v.z;
	app.S.karte2 = { ...(app.S.karte2 || {}), view: { cx: v.cx, cy: v.cy, z } };
}

/** Poster-Punkt → Kartenkoordinaten der zweiten Karte (gleiche Rechnung wie svgToMap) @param {{x:number,y:number}} p @param {any} g */
export function zuKarteB(p, g) {
	const v = /** @type {{cx:number,cy:number,z:number}} */ (karte2Von(app.S).view);
	return { x: v.cx + (p.x - g.mx - MW / 2) / v.z, y: v.cy + (p.y - g.my - g.MH / 2) / v.z };
}
