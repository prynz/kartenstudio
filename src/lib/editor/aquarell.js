// Aquarell-Effekt (neuer Editor, Stadtkarte): Farbflecken wie Wasserfarbe auf Papier, Wasser als Aquarell,
// Papierstruktur. Alles als SVG mit Filtern (Rauschen verschiebt die Ränder, Farbe sammelt sich am Rand,
// Pigment-Wolken und Körnung) → am Bildschirm, im Download und im Druck gleich, in jeder Größe scharf.
// Zustand S.aquarell, gezeichnet in buildSVG (nach der Karte, vor Foto/Markierungen; Papier ganz oben).
import { app as appUntyped } from './app.js';
import { MW } from './basis.js';

/** @type {any} */
const app = appUntyped;

export const AQUA_FARBEN = [
	{ c: '#d2414f', name: 'Karmin' },
	{ c: '#e27a8c', name: 'Rosé' },
	{ c: '#e3714f', name: 'Koralle' },
	{ c: '#d99a3a', name: 'Ocker' },
	{ c: '#7aa275', name: 'Salbei' },
	{ c: '#2f8088', name: 'Petrol' },
	{ c: '#2a5db0', name: 'Kobalt' },
	{ c: '#3a3f8f', name: 'Indigo' },
	{ c: '#8a5aa8', name: 'Violett' },
	{ c: '#8a6a4f', name: 'Sepia' }
];

export const AQUA_LAGEN = [
	{ id: 'zufall', name: 'Zufällig' },
	{ id: 'ecken', name: 'Ecken' },
	{ id: 'unten', name: 'Unten' },
	{ id: 'oben', name: 'Oben' },
	{ id: 'rand', name: 'Am Rand' }
];

const FARBE = /^#[0-9a-f]{6}$/i;

/** Zustand mit Standardwerten @param {any} S */
export function aquarellVon(S) {
	const a = (S && S.aquarell) || {};
	const z = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
	return {
		an: !!a.an,
		farbe: FARBE.test(a.farbe) ? a.farbe : '#d2414f',
		farbe2: FARBE.test(a.farbe2) ? a.farbe2 : '',
		staerke: z(a.staerke, 0.15, 1, 0.7),
		groesse: z(a.groesse, 0.4, 1.8, 1),
		anzahl: Math.round(z(a.anzahl, 1, 8, 4)),
		lage: AQUA_LAGEN.some((l) => l.id === a.lage) ? a.lage : 'zufall',
		seed: Math.round(z(a.seed, 1, 99999, 7)),
		wasser: !!a.wasser,
		wasserFarbe: FARBE.test(a.wasserFarbe) ? a.wasserFarbe : '',
		papier: a.papier !== false
	};
}

/** Ist der Effekt zu sehen? (nur Stadtkarte) @param {any} [S] */
export function aquarellAn(S = app.S) {
	return !!S && (!S.motif || S.motif === 'karte') && aquarellVon(S).an;
}

/** Farbe des Wassers (leer = wie die Flecken) @param {ReturnType<typeof aquarellVon>} A */
export const wasserFarbe = (A) => A.wasserFarbe || A.farbe;

/** Kleiner, wiederholbarer Zufall @param {number} seed */
function zufall(seed) {
	let s = seed >>> 0 || 1;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Weicher, unregelmäßiger Fleck als geschlossener Pfad (Kreis mit „Ausbuchtungen“, Catmull-Rom → Bézier).
 * @param {number} cx @param {number} cy @param {number} r @param {() => number} R @param {number} [streck] länglich (1 = rund)
 */
function fleckPfad(cx, cy, r, R, streck = 1) {
	const n = 30;
	const wellen = [0, 0, 0].map((_, i) => ({ k: 2 + i * 2 + Math.floor(R() * 2), a: (0.22 - i * 0.06) * (0.5 + R()), p: R() * Math.PI * 2 }));
	const dreh = R() * Math.PI;
	/** @type {number[][]} */
	const pt = [];
	for (let i = 0; i < n; i++) {
		const t = (i / n) * Math.PI * 2;
		let f = 1;
		for (const w of wellen) f += w.a * Math.sin(w.k * t + w.p);
		f *= 0.92 + R() * 0.16;
		const x = Math.cos(t) * r * f * streck,
			y = Math.sin(t) * r * f;
		pt.push([cx + x * Math.cos(dreh) - y * Math.sin(dreh), cy + x * Math.sin(dreh) + y * Math.cos(dreh)]);
	}
	let d = `M${pt[0][0].toFixed(1)} ${pt[0][1].toFixed(1)}`;
	for (let i = 0; i < n; i++) {
		const p0 = pt[(i - 1 + n) % n],
			p1 = pt[i],
			p2 = pt[(i + 1) % n],
			p3 = pt[(i + 2) % n];
		const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
			c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
		d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
	}
	return d + 'Z';
}

/**
 * Wo liegen die Flecken? Mitten + Größe in Anteilen der Kartenfläche (0–1), je nach Lage.
 * @param {ReturnType<typeof aquarellVon>} A @param {() => number} R @param {number} a Seitenverhältnis H/W
 */
function plaene(A, R, a) {
	/** @type {{x: number, y: number, r: number, streck: number}[]} */
	const L = [];
	const n = A.anzahl;
	const rnd = (/** @type {number} */ lo, /** @type {number} */ hi) => lo + R() * (hi - lo);
	if (A.lage === 'unten' || A.lage === 'oben') {
		// ein großer Fleck über die ganze Breite + kleinere daneben
		const y = A.lage === 'unten' ? a * rnd(0.82, 0.92) : a * rnd(0.08, 0.18);
		L.push({ x: rnd(0.4, 0.6), y, r: 0.42, streck: 1.5 });
		for (let i = 1; i < n; i++) L.push({ x: rnd(0.05, 0.95), y: A.lage === 'unten' ? a * rnd(0.6, 0.95) : a * rnd(0.05, 0.4), r: rnd(0.08, 0.2), streck: rnd(0.8, 1.5) });
	} else if (A.lage === 'ecken') {
		const ecken = [
			[0.05, 0.05],
			[0.95, a - 0.05],
			[0.95, 0.05],
			[0.05, a - 0.05]
		];
		for (let i = 0; i < n; i++) {
			const e = ecken[i % 4];
			const gross = i < 4;
			L.push({ x: e[0] + rnd(-0.06, 0.06) + (gross ? 0 : (0.5 - e[0]) * 0.5), y: e[1] + rnd(-0.06, 0.06) + (gross ? 0 : (a / 2 - e[1]) * 0.4), r: gross ? rnd(0.18, 0.26) : rnd(0.06, 0.12), streck: rnd(0.8, 1.4) });
		}
	} else if (A.lage === 'rand') {
		for (let i = 0; i < n; i++) {
			const t = (i + R() * 0.6) / n;
			const seite = Math.floor(R() * 4);
			const x = seite === 0 ? 0.02 : seite === 1 ? 0.98 : t;
			const y = seite === 2 ? 0.02 * a : seite === 3 ? a * 0.98 : t * a;
			L.push({ x, y, r: rnd(0.13, 0.24), streck: rnd(1, 1.6) });
		}
	} else {
		for (let i = 0; i < n; i++) L.push({ x: rnd(0.05, 0.95), y: a * rnd(0.05, 0.95), r: i === 0 ? rnd(0.19, 0.26) : rnd(0.07, 0.18), streck: rnd(0.8, 1.5) });
	}
	return L;
}

/**
 * Aquarell-Filter: Rand verschieben (grob + fein ausgefranst), Farbe sammelt sich am Rand,
 * Pigment-Wolken im Inneren, Körnung des Papiers. Werte in Poster-Einheiten → gleich in jeder Druckgröße.
 * @param {string} id @param {number} seed @param {number} k Größenfaktor (Wasser feiner als große Flecken)
 * @param {string} [bereich] feste Filterfläche in Poster-Einheiten (Wasser: nur die Kartenfläche, nicht die ganze geladene Gegend)
 */
function filterDef(id, seed, k = 1, bereich = '', ver = 1) {
	const fl = bereich || 'x="-25%" y="-25%" width="150%" height="150%"';
	return `<filter id="${id}" ${fl} color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${(0.008 / k).toFixed(4)}" numOctaves="3" seed="${seed}" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="${(70 * k * ver).toFixed(1)}" xChannelSelector="R" yChannelSelector="B" result="f1"/>
<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="${seed + 3}" result="n2"/>
<feDisplacementMap in="f1" in2="n2" scale="${(9 * Math.sqrt(k) * Math.sqrt(ver)).toFixed(1)}" xChannelSelector="G" yChannelSelector="R" result="f2"/>
<feGaussianBlur in="f2" stdDeviation="1.4" result="weich"/>
<feGaussianBlur in="f2" stdDeviation="${(13 * Math.sqrt(k)).toFixed(1)}" result="innen"/>
<feComposite in="weich" in2="innen" operator="arithmetic" k2="1" k3="-1" result="rand"/>
<feTurbulence type="fractalNoise" baseFrequency="${(0.016 / k).toFixed(4)}" numOctaves="3" seed="${seed + 7}" result="n3"/>
<feColorMatrix in="n3" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.2 0 0 0 -0.5" result="wolke"/>
<feComposite in="weich" in2="wolke" operator="arithmetic" k1="1" result="koerper"/>
<feComposite in="koerper" in2="rand" operator="arithmetic" k2="0.6" k3="0.95" result="farbe"/>
<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="${seed + 11}" result="n4"/>
<feColorMatrix in="n4" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.7 0 0 0 0.6" result="korn"/>
<feComposite in="farbe" in2="korn" operator="arithmetic" k1="1"/>
</filter>`;
}

/** Farbflecken in der Kartenfläche @param {any} g geo() */
function fleckenSVG(g) {
	const A = aquarellVon(app.S);
	const R = zufall(A.seed * 7919);
	const a = g.MH / MW;
	const P = plaene(A, R, a);
	let o = '';
	P.forEach((p, i) => {
		const r = p.r * MW * A.groesse;
		const cx = g.mx + p.x * MW,
			cy = g.my + p.y * MW;
		// Zweitfarbe: kleinere Flecken und ein Hauch im Inneren der großen (wie im Beispiel Orange in Rot)
		const farbe = A.farbe2 && i % 3 === 2 ? A.farbe2 : A.farbe;
		let d = fleckPfad(cx, cy, r, R, p.streck);
		// Spritzer um den Fleck
		const spritzer = 2 + Math.floor(R() * 4);
		for (let k = 0; k < spritzer; k++) {
			const w = R() * Math.PI * 2,
				ab = r * (1.05 + R() * 0.45);
			d += fleckPfad(cx + Math.cos(w) * ab * p.streck, cy + Math.sin(w) * ab, r * (0.04 + R() * 0.07), R);
		}
		o += `<path d="${d}" fill="${farbe}" filter="url(#aqF)"/>`;
		if (A.farbe2 && farbe === A.farbe && r > MW * 0.15) {
			const w = R() * Math.PI * 2;
			o += `<path d="${fleckPfad(cx + Math.cos(w) * r * 0.3, cy + Math.sin(w) * r * 0.3, r * 0.42, R)}" fill="${A.farbe2}" opacity=".75" filter="url(#aqF)"/>`;
		}
	});
	return o;
}

/* ---------- Wasser als Aquarell ---------- */
/** @typedef {{key: string, flaechen: string, fluesse: {d: string, w: number}[]}} Wasser */
/** Gewässer der Live-Karte in Kartenkoordinaten (von neu.js geliefert) @type {Wasser|null} */
let WASSER = null;
/** neu.js setzt hier die aktuellen Gewässer @param {Wasser|null} w */
export function wasserSetzen(w) {
	WASSER = w;
}
export const wasserDaten = () => WASSER;

/**
 * Gewässer als Aquarell – liegt in der Kartenansicht (bewegt sich mit), Filter in Poster-Einheiten.
 * @param {any} g geo() @param {string} vt Transform der Kartenansicht (ohne translate)
 */
function wasserSVG(g, vt) {
	const A = aquarellVon(app.S);
	if (!A.wasser || !WASSER || (!WASSER.flaechen && !WASSER.fluesse.length)) return '';
	const z = app.S.view.z;
	const c = wasserFarbe(A);
	// feiner Rand in derselben Farbe schließt Nähte zwischen Kartenkacheln (sonst dunkle Linie durch den Rand-Effekt)
	let inhalt = WASSER.flaechen ? `<path d="${WASSER.flaechen}" fill="${c}" stroke="${c}" stroke-width="${(1.4 / z).toFixed(3)}" stroke-linejoin="round"/>` : '';
	for (const f of WASSER.fluesse) inhalt += `<path d="${f.d}" fill="none" stroke="${c}" stroke-width="${(f.w / z).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
	return `<g id="aquaWasser" filter="url(#aqW)" opacity="${Math.min(1, A.staerke + 0.15).toFixed(2)}"><g transform="translate(${g.mx},${g.my})"><g id="aquaWasserAnsicht" transform="${vt}">${inhalt}</g></g></g>`;
}

/**
 * Aquarell in der Kartenfläche (Wasser + Flecken), beschnitten auf die Kartenform.
 * @param {any} g geo() @param {string} vt Transform der Kartenansicht (ohne translate)
 */
export function aquarellSVG(g, vt) {
	if (!aquarellAn()) return '';
	const A = aquarellVon(app.S);
	const defs = `<defs>${filterDef('aqF', A.seed % 997)}${filterDef('aqW', (A.seed % 997) + 31, 0.45, `filterUnits="userSpaceOnUse" x="-30" y="-30" width="${(g.W + 60).toFixed(1)}" height="${(g.H + 60).toFixed(1)}"`, 0.4)}</defs>`;
	// beschnitten auf die Kartenform (cMap liegt in Karten-Koordinaten → hin- und zurückschieben; Filter bleiben in Poster-Einheiten)
	const t = `${g.mx},${g.my}`;
	return `<g id="aquarell" clip-path="url(#cIn)" pointer-events="none">${defs}<g transform="translate(${t})"><g clip-path="url(#cMap)"><g transform="translate(${-g.mx},${-g.my})">${wasserSVG(g, vt)}<g id="aquaFlecken" opacity="${A.staerke.toFixed(2)}">${fleckenSVG(g)}</g></g></g></g></g>`;
}

/** Papierstruktur über dem ganzen Poster (feine Fasern + leichte Wolken) @param {any} g */
export function aquaPapierSVG(g) {
	if (!aquarellAn() || !aquarellVon(app.S).papier) return '';
	return `<defs><filter id="aqP" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" seed="5" result="f"/><feColorMatrix in="f" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.37  0 0 0 0 0.26  -0.7 0 0 0 0.42" result="faser"/><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="9" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.3  0.5 0 0 0 -0.18" result="wolke"/><feMerge><feMergeNode in="wolke"/><feMergeNode in="faser"/></feMerge></filter></defs><rect id="aquaPapier" width="${g.W.toFixed(1)}" height="${g.H.toFixed(1)}" filter="url(#aqP)" opacity=".32" pointer-events="none"/>`;
}
