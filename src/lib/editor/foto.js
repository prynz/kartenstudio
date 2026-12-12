// Foto-Layouts: eigenes Foto im Poster – geteilt (oben/unten/links/rechts) oder als Form auf der Karte
// (Rechteck, Kreis, Herz, halbes Herz). Zustand S.foto, gezeichnet in buildSVG (nach der Karte, vor Emblem/Markierungen).
// Dazu die Qualitätsprüfung: Wie viele dpi hat das Foto im gewählten Format?
import { app as appUntyped } from './app.js';
import { MW } from './basis.js';
import { bildInfo, bildHref } from './bilder.js';
import { paperOrFree } from './druck.js';

/** @type {any} */
const app = appUntyped;

export const FOTO_LAYOUTS = [
	{ id: 'aus', name: 'Kein Foto' },
	{ id: 'oben', name: 'Foto oben', teil: true },
	{ id: 'unten', name: 'Foto unten', teil: true },
	{ id: 'links', name: 'Foto links', teil: true },
	{ id: 'rechts', name: 'Foto rechts', teil: true },
	{ id: 'rechteck', name: 'Rechteck' },
	{ id: 'kreis', name: 'Kreis' },
	{ id: 'herz', name: 'Herz' },
	{ id: 'herzhalb', name: 'Halbes Herz' }
];
export const FOTO_LAGEN = [
	{ id: 'mitte', name: 'Mitte' },
	{ id: 'oben', name: 'Oben' },
	{ id: 'unten', name: 'Unten' },
	{ id: 'ol', name: 'Oben links' },
	{ id: 'or', name: 'Oben rechts' },
	{ id: 'ul', name: 'Unten links' },
	{ id: 'ur', name: 'Unten rechts' }
];
export const FOTO_RAENDER = [
	{ id: 'papier', name: 'Papierrand' },
	{ id: 'linie', name: 'Mit Linie' },
	{ id: 'ohne', name: 'Ohne Rand' }
];

/** Zustand mit Standardwerten @param {any} S */
export function fotoVon(S) {
	const f = (S && S.foto) || {};
	const z = (/** @type {any} */ v, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
	return {
		lay: FOTO_LAYOUTS.some((l) => l.id === f.lay) ? f.lay : 'aus',
		id: typeof f.id === 'string' ? f.id : '',
		name: typeof f.name === 'string' ? f.name : '',
		z: z(f.z, 1, 4, 1),
		px: z(f.px, 0, 1, 0.5),
		py: z(f.py, 0, 1, 0.5),
		anteil: z(f.anteil, 0.25, 0.7, 0.45),
		lage: FOTO_LAGEN.some((l) => l.id === f.lage) ? f.lage : 'mitte',
		gr: z(f.gr, 160, 820, 420),
		rand: FOTO_RAENDER.some((l) => l.id === f.rand) ? f.rand : 'papier'
	};
}
export const fotoAn = (S = app.S) => fotoVon(S).lay !== 'aus';

/** Herz im Feld x,y,w,h als Pfad @param {number} x @param {number} y @param {number} w @param {number} h */
function herzPfad(x, y, w, h) {
	const P = (/** @type {number} */ a, /** @type {number} */ b) => `${(x + (a / 100) * w).toFixed(1)} ${(y + (b / 92) * h).toFixed(1)}`;
	return `M${P(50, 90)}C${P(20, 70)} ${P(0, 52)} ${P(0, 28)}C${P(0, 11)} ${P(12, 0)} ${P(27, 0)}C${P(38, 0)} ${P(46, 6)} ${P(50, 16)}C${P(54, 6)} ${P(62, 0)} ${P(73, 0)}C${P(88, 0)} ${P(100, 11)} ${P(100, 28)}C${P(100, 52)} ${P(80, 70)} ${P(50, 90)}Z`;
}

/**
 * Wo liegt das Foto im Poster? x/y/w/h = Feld, das das Foto füllt, pfad = Umriss (Beschnitt),
 * band = Papierstreifen zwischen Foto und Karte (geteilte Layouts).
 * @param {any} g geo() @param {any} [S]
 */
export function fotoRahmen(g, S = app.S) {
	const F = fotoVon(S);
	if (F.lay === 'aus') return null;
	const X = g.mx,
		Y = g.my,
		W = MW,
		H = g.MH;
	const spalt = Math.max(8, MW * 0.012);
	/** @type {{lay: string, x: number, y: number, w: number, h: number, pfad: string, band?: string, umriss?: string, nurRechts?: boolean}} */
	let r;
	const rect = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`;
	if (F.lay === 'oben' || F.lay === 'unten') {
		const h = H * F.anteil;
		const y = F.lay === 'oben' ? Y : Y + H - h;
		r = { lay: F.lay, x: X, y, w: W, h, pfad: rect(X, y, W, h), band: rect(X, F.lay === 'oben' ? y + h - spalt / 2 : y - spalt / 2, W, spalt) };
	} else if (F.lay === 'links' || F.lay === 'rechts') {
		const w = W * F.anteil;
		const x = F.lay === 'links' ? X : X + W - w;
		r = { lay: F.lay, x, y: Y, w, h: H, pfad: rect(x, Y, w, H), band: rect(F.lay === 'links' ? x + w - spalt / 2 : x - spalt / 2, Y, spalt, H) };
	} else {
		const gr = Math.min(F.gr, W * 0.92, H * 0.92 * (F.lay === 'rechteck' ? 0.8 : F.lay === 'kreis' ? 1 : 1.087));
		const w = gr;
		const h = F.lay === 'rechteck' ? gr * 1.25 : F.lay === 'kreis' ? gr : gr * 0.92;
		const m = Math.max(28, MW * 0.05);
		const L = F.lage;
		const x = L === 'ol' || L === 'ul' ? X + m : L === 'or' || L === 'ur' ? X + W - m - w : X + (W - w) / 2;
		const y = L === 'oben' || L === 'ol' || L === 'or' ? Y + m : L === 'unten' || L === 'ul' || L === 'ur' ? Y + H - m - h : Y + (H - h) / 2;
		let pfad;
		if (F.lay === 'rechteck') pfad = rect(x, y, w, h);
		else if (F.lay === 'kreis') pfad = `M${(x + w / 2).toFixed(1)} ${y.toFixed(1)}a${(w / 2).toFixed(1)} ${(w / 2).toFixed(1)} 0 1 1 -.01 0Z`;
		else pfad = herzPfad(x, y, w, h);
		r = { lay: F.lay, x, y, w, h, pfad };
		if (F.lay === 'herzhalb') {
			// Foto nur in der rechten Hälfte, links bleibt die Karte sichtbar – Umriss verbindet beide
			r.umriss = pfad;
			r.nurRechts = true;
			r.x = x + w / 2;
			r.w = w / 2;
		}
	}
	return r;
}

/** Bildfeld innerhalb des Rahmens (Ausschnitt per Zoom + Lage) @param {{x:number,y:number,w:number,h:number}} r @param {{w:number,h:number}} I @param {any} F */
export function bildFeld(r, I, F) {
	const s = Math.max(r.w / I.w, r.h / I.h) * F.z;
	const dw = I.w * s,
		dh = I.h * s;
	return { x: r.x + (r.w - dw) * F.px, y: r.y + (r.h - dh) * F.py, w: dw, h: dh, s };
}

/** Papierfarbe für Ränder */
const papier = () => {
	const S = app.S;
	return (S.lay && S.lay.papier) || (S.bg && S.bg !== 'none' ? S.bg : '#ffffff');
};

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Foto als SVG (im Poster über der Karte).
 * @param {any} g geo() @param {boolean} forExport
 */
export function fotoSVG(g, forExport) {
	const S = app.S;
	if (S.motif && S.motif !== 'karte') return '';
	const r = fotoRahmen(g, S);
	if (!r) return '';
	const F = fotoVon(S);
	const I = bildInfo(F.id);
	const pap = papier();
	const ink = S.title.color || '#222';
	let o = `<g id="foto" clip-path="url(#cIn)">`;
	o += `<defs><clipPath id="cFoto"><path d="${r.pfad}"/>${''}</clipPath>`;
	if (r.nurRechts) o += `<clipPath id="cFotoH"><rect x="${r.x.toFixed(1)}" y="${(r.y - 2).toFixed(1)}" width="${(r.w + 2).toFixed(1)}" height="${(r.h + 4).toFixed(1)}"/></clipPath>`;
	o += '</defs>';
	const breit = Math.max(6, MW * 0.011); // Papierrand um Formen
	const formRand = r.lay !== 'oben' && r.lay !== 'unten' && r.lay !== 'links' && r.lay !== 'rechts';
	// Papier-Hof unter Formen (wirkt wie ausgeschnitten)
	if (formRand && F.rand !== 'ohne' && !r.nurRechts) o += `<path d="${r.pfad}" fill="${pap}" stroke="${pap}" stroke-width="${(breit * 2).toFixed(1)}" stroke-linejoin="round"/>`;
	let inhalt = '';
	if (I && I.status === 'da' && I.w > 0) {
		const B = bildFeld(r, I, F);
		const href = bildHref(I, forExport);
		inhalt = `<image href="${href}" x="${B.x.toFixed(2)}" y="${B.y.toFixed(2)}" width="${B.w.toFixed(2)}" height="${B.h.toFixed(2)}" preserveAspectRatio="none"/>`;
	} else if (!forExport) {
		// Platzhalter am Bildschirm: zeigt, wohin das Foto kommt
		const fehlt = I && I.status === 'fehlt';
		const cx = r.x + r.w / 2,
			cy = r.y + r.h / 2;
		const k = Math.min(r.w, r.h) / 220;
		inhalt = `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${ink}" fill-opacity=".08"/><g transform="translate(${cx.toFixed(1)},${(cy - 14 * k).toFixed(1)}) scale(${k.toFixed(3)})" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"><rect x="-34" y="-24" width="68" height="48" rx="8"/><circle r="13"/><path d="M-14 -24l5-10h18l5 10"/></g><text x="${cx.toFixed(1)}" y="${(cy + 36 * k).toFixed(1)}" text-anchor="middle" font-family="SgMD, Inter, sans-serif" font-size="${(15 * k).toFixed(1)}" fill="${ink}" fill-opacity=".7">${fehlt ? 'Foto fehlt – neu hochladen' : I && I.status === 'laedt' && F.id ? 'Foto lädt …' : 'Dein Foto'}</text>`;
	}
	o += r.nurRechts ? `<g clip-path="url(#cFotoH)"><g clip-path="url(#cFoto)">${inhalt}</g></g>` : `<g clip-path="url(#cFoto)">${inhalt}</g>`;
	if (r.band) o += `<path d="${r.band}" fill="${pap}"/>`;
	if (r.nurRechts) {
		const lw = Math.max(2.5, MW * 0.004);
		o += `<path d="${r.umriss}" fill="none" stroke="${pap}" stroke-width="${(lw * 3.4).toFixed(1)}" stroke-linejoin="round"/><path d="${r.umriss}" fill="none" stroke="${ink}" stroke-width="${lw.toFixed(1)}" stroke-linejoin="round"/>`;
		o += `<path d="M${r.x.toFixed(1)} ${(r.y + r.h * 0.17).toFixed(1)}V${(r.y + r.h * 0.97).toFixed(1)}" stroke="${ink}" stroke-width="${(lw * 0.8).toFixed(1)}" stroke-dasharray="${(lw * 2).toFixed(1)} ${(lw * 2).toFixed(1)}"/>`;
	} else if (formRand && F.rand === 'linie') o += `<path d="${r.pfad}" fill="none" stroke="${ink}" stroke-width="${Math.max(2, MW * 0.003).toFixed(1)}" stroke-linejoin="round"/>`;
	if (!forExport && F.name) o += `<desc>${esc(F.name)}</desc>`;
	return o + '</g>';
}

/** Stufe zu dpi @param {number} dpi */
export function stufeVon(dpi) {
	if (dpi >= 300) return { k: 'sehr', name: 'Sehr gut', text: 'gestochen scharf' };
	if (dpi >= 150) return { k: 'gut', name: 'Gut', text: 'scharf aus normalem Abstand' };
	if (dpi >= 100) return { k: 'knapp', name: 'Knapp', text: 'aus der Nähe leicht weich' };
	return { k: 'schlecht', name: 'Ungenügend', text: 'wirkt im Druck unscharf/pixelig' };
}

/** Millimeter je Poster-Einheit im gewählten Druckformat @param {any} g @param {any} S */
const mmJeEinheit = (g, S) => {
	const P = paperOrFree(S);
	return Math.min((P.w * 10) / g.W, (P.h * 10) / g.H);
};

/**
 * Qualität des Fotos im aktuellen Format.
 * @param {any} g geo() @param {any} [S]
 * @returns {null|{dpi: number, stufe: ReturnType<typeof stufeVon>, cm: {w: number, h: number}, px: {w: number, h: number}, brauch: {w: number, h: number}, mindest: {w: number, h: number}}}
 */
export function fotoQualitaet(g, S = app.S) {
	const F = fotoVon(S);
	const r = fotoRahmen(g, S);
	const I = bildInfo(F.id);
	if (!r || !I || I.status !== 'da' || I.vektor || !I.w) return null;
	const mm = mmJeEinheit(g, S);
	const B = bildFeld(r, I, F);
	const dpi = Math.round(25.4 / (B.s * mm));
	const fak300 = 300 / dpi,
		fak150 = 150 / dpi;
	// Bei halbem Herz: ganze Herzbreite als Maß zeigen
	const wE = r.nurRechts ? r.w * 2 : r.w;
	return {
		dpi,
		stufe: stufeVon(dpi),
		cm: { w: (wE * mm) / 10, h: (r.h * mm) / 10 },
		px: { w: I.w, h: I.h },
		brauch: { w: Math.ceil(I.w * fak300), h: Math.ceil(I.h * fak300) },
		mindest: { w: Math.ceil(I.w * fak150), h: Math.ceil(I.h * fak150) }
	};
}

/**
 * Qualität eines Logos (Pixelbild) bei Symbolgröße gr (Poster-Einheiten).
 * @param {any} g geo() @param {string} id @param {number} gr
 */
export function logoQualitaet(g, id, gr, S = app.S) {
	const I = bildInfo(id);
	if (!I || I.status !== 'da' || I.vektor || !I.w) return null;
	const mm = mmJeEinheit(g, S);
	const s = Math.min(gr / I.w, gr / I.h);
	const dpi = Math.round(25.4 / (s * mm));
	return { dpi, stufe: stufeVon(dpi), brauch: { w: Math.ceil((I.w * 300) / dpi), h: Math.ceil((I.h * 300) / dpi) } };
}
