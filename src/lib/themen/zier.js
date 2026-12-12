// @ts-nocheck
// Zierde & Symbol: Trennlinie mit Symbol, Symbol zwischen den Wörtern, Symbol über dem Titel, rundes Emblem.
// Alle Symbole sind selbst gezeichnet (100er-Feld, Linien + Flächen in currentColor) → scharf in jeder Druckgröße,
// keine Schrift-Glyphen, keine fremden Lizenzen.

const f = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const l = (d, w) => `<path d="${d}"${w ? ` stroke-width="${w}"` : ''}/>`;

function sternPfad(n, ra, ri, cx = 50, cy = 50, dreh = -90) {
	let d = '';
	for (let i = 0; i < n * 2; i++) {
		const r = i % 2 ? ri : ra;
		const a = ((dreh + (i * 180) / n) * Math.PI) / 180;
		d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1);
	}
	return d + 'Z';
}
function strahlen(n, r1, r2, w) {
	let o = '';
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2;
		o += l(`M${(50 + r1 * Math.cos(a)).toFixed(1)} ${(50 + r1 * Math.sin(a)).toFixed(1)}L${(50 + r2 * Math.cos(a)).toFixed(1)} ${(50 + r2 * Math.sin(a)).toFixed(1)}`, w);
	}
	return o;
}
function kompass() {
	let o = '';
	// vier lange Spitzen (links gefüllt, rechts Umriss) + vier kurze diagonale
	for (const [r, k] of [
		[0, 46],
		[90, 46],
		[180, 46],
		[270, 46],
		[45, 26],
		[135, 26],
		[225, 26],
		[315, 26]
	]) {
		const b = k > 30 ? 8 : 6;
		o += `<g transform="rotate(${r} 50 50)">${f(`M50 ${50 - k}L50 50L${50 - b} ${50 - b}Z`)}${l(`M50 ${50 - k}L${50 + b} ${50 - b}L50 50`, 2.4)}</g>`;
	}
	return o + `<circle cx="50" cy="50" r="17" stroke-width="2.4"/>`;
}

/** Symbole: id → { name, svg (im 100er-Feld) } */
export const ZIER_SYMBOLE = {
	anker: {
		name: 'Anker',
		svg: `<circle cx="50" cy="14" r="7"/>${l('M50 21V88')}${l('M33 33H67')}${l('M15 60C17 78 32 88 50 88C68 88 83 78 85 60')}${f('M6 67L14 50L25 62Z')}${f('M94 67L86 50L75 62Z')}`
	},
	kompass: { name: 'Kompass', svg: kompass() },
	herz: { name: 'Herz', svg: f('M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z') },
	funkeln: { name: 'Funkeln', svg: f('M50 4C53 36 64 47 96 50C64 53 53 64 50 96C47 64 36 53 4 50C36 47 47 36 50 4Z') },
	stern: { name: 'Stern', svg: f(sternPfad(5, 46, 19, 50, 53)) },
	blume: {
		name: 'Blume',
		svg: [0, 60, 120, 180, 240, 300].map((r) => `<ellipse cx="50" cy="26" rx="11" ry="17" stroke-width="5" transform="rotate(${r} 50 50)"/>`).join('') + `<circle cx="50" cy="50" r="8" fill="currentColor" stroke="none"/>`
	},
	ringe: { name: 'Ringe', svg: `<circle cx="38" cy="58" r="24"/><circle cx="62" cy="58" r="24"/>${f('M62 14L70 24L62 32L54 24Z')}` },
	unendlich: { name: 'Unendlich', svg: l('M50 50C40 33 12 33 12 50C12 67 40 67 50 50C60 33 88 33 88 50C88 67 60 67 50 50Z') },
	haus: { name: 'Zuhause', svg: `${l('M10 48L50 13L90 48')}${l('M22 39V88H78V39')}${l('M42 88V64H58V88')}` },
	baum: { name: 'Tanne', svg: `${f('M50 6L72 38H60L82 66H18L40 38H28Z')}${l('M50 66V92')}` },
	berg: { name: 'Berge', svg: `${l('M4 84L36 28L52 54L64 40L96 84Z')}${l('M27 44L36 28L45 44', 4)}<circle cx="80" cy="20" r="7" fill="currentColor" stroke="none"/>` },
	welle: { name: 'Wellen', svg: [34, 52, 70].map((y) => l(`M6 ${y}q11 -11 22 0t22 0t22 0t22 0`, 6)).join('') },
	schiff: { name: 'Segelboot', svg: `${f('M8 70H92L78 88H22Z')}${l('M50 8V70', 5)}${f('M55 12L86 62H55Z')}${l('M45 22L20 62H45Z', 5)}` },
	leuchtturm: {
		name: 'Leuchtturm',
		svg: `${l('M38 88L42 36H58L62 88Z', 5)}${l('M40 70H60', 5)}${l('M41 53H59', 5)}${l('M41 36V25H59V36', 5)}${f('M37 25L50 11L63 25Z')}${l('M66 24L92 16', 3)}${l('M66 31L92 39', 3)}${l('M34 24L8 16', 3)}${l('M34 31L8 39', 3)}${l('M26 88H74', 5)}`
	},
	moewe: { name: 'Möwen', svg: `${l('M6 54C20 41 35 43 50 59C65 43 80 41 94 54')}${l('M56 26C62 20 69 21 75 28C81 21 88 20 94 26', 4)}` },
	sonne: { name: 'Sonne', svg: `<circle cx="50" cy="50" r="17"/>${strahlen(12, 28, 44, 5)}` },
	mond: { name: 'Mond', svg: `${f('M60 8A42 42 0 1 0 92 68A34 34 0 1 1 60 8Z')}${f('M80 18l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3Z')}` },
	krone: {
		name: 'Krone',
		svg: `${l('M10 76L16 30L34 52L50 22L66 52L84 30L90 76Z')}${l('M12 88H88')}<circle cx="16" cy="26" r="5" fill="currentColor" stroke="none"/><circle cx="50" cy="17" r="5" fill="currentColor" stroke="none"/><circle cx="84" cy="26" r="5" fill="currentColor" stroke="none"/>`
	},
	blatt: { name: 'Blatt', svg: `${l('M12 88C12 40 40 12 88 12C88 60 60 88 12 88Z')}${l('M12 88L66 34', 4)}${l('M36 64H54', 4)}${l('M48 52V34', 4)}` }
};
export const ZIER_SYMBOL_IDS = Object.keys(ZIER_SYMBOLE);

/** Aufbau-Arten */
export const ZIER_ARTEN = [
	{ id: 'aus', name: 'Ohne' },
	{ id: 'trenner', name: 'Trennlinie', desc: 'Linie – Symbol – Linie zwischen Titel und Untertitel' },
	{ id: 'zwischen', name: 'Zwischen den Wörtern', desc: 'Symbol in der Mitte des Titels (z. B. „Anna ⚓ Tom“)' },
	{ id: 'ueber', name: 'Über dem Titel', desc: 'Kleines Symbol über dem Titel' },
	{ id: 'emblem', name: 'Emblem', desc: 'Runder Stempel mit Text im Bogen auf der Karte' }
];
/** Linienarten (Trennlinie, Linien neben dem Symbol, Rand des Emblems) */
export const ZIER_LINIEN = [
	{ id: 'gerade', name: 'Gerade' },
	{ id: 'doppelt', name: 'Doppelt' },
	{ id: 'welle', name: 'Gewellt' },
	{ id: 'zacken', name: 'Zackig' },
	{ id: 'punkte', name: 'Gepunktet' },
	{ id: 'striche', name: 'Gestrichelt' },
	{ id: 'seil', name: 'Seil' },
	{ id: 'keine', name: 'Keine' }
];
/** Lage des Emblems auf der Karte */
export const ZIER_LAGEN = [
	{ id: 'mitte', name: 'Mitte' },
	{ id: 'oben', name: 'Oben' },
	{ id: 'unten', name: 'Unten' },
	{ id: 'ol', name: 'Oben links' },
	{ id: 'or', name: 'Oben rechts' },
	{ id: 'ul', name: 'Unten links' },
	{ id: 'ur', name: 'Unten rechts' }
];

const STANDARD = { art: 'aus', sym: 'anker', linie: 'gerade', lage: 'ur', gr: 150, fl: 'hell', farbe: '', oben: '', unten: '', logo: '', logoFarbe: false };
/** Zustand mit Standardwerten */
export function zierVon(S) {
	const z = { ...STANDARD, ...((S && S.zier) || {}) };
	if (!ZIER_SYMBOLE[z.sym] && !(z.sym === 'logo' && z.logo)) z.sym = 'anker';
	if (!ZIER_LINIEN.some((x) => x.id === z.linie)) z.linie = 'gerade';
	z.gr = Math.max(70, Math.min(320, +z.gr || 150));
	return z;
}
/** Wirksame Art: „zwischen“ braucht zwei Wörter, sonst steht das Symbol über dem Titel */
export function zierArt(S) {
	const z = zierVon(S);
	if (!['trenner', 'zwischen', 'ueber', 'emblem'].includes(z.art)) return 'aus';
	if (z.art === 'zwischen' && !(S.title && S.title.on && /\S\s+\S/.test(S.title.text || ''))) return 'ueber';
	if (z.art === 'trenner' && !(S.title && S.title.on && S.title.text && S.sub && S.sub.on && S.sub.text)) return 'ueber';
	return z.art;
}
/** Titel an der Leerstelle teilen, die der Mitte am nächsten liegt */
export function titelTeilen(t) {
	const s = String(t).trim();
	let best = -1,
		bd = 1e9;
	for (let i = 0; i < s.length; i++)
		if (s[i] === ' ' && Math.abs(i - s.length / 2) < bd) {
			bd = Math.abs(i - s.length / 2);
			best = i;
		}
	return best < 0 ? [s, ''] : [s.slice(0, best).trim(), s.slice(best + 1).trim()];
}

/** Symbol zeichnen, Mitte (cx, cy), Kantenlänge g */
export function symbolSVG(id, cx, cy, g, farbe, extra = '') {
	if (id === 'logo' && logoMaler) return logoMaler(cx, cy, g, farbe, extra);
	const s = ZIER_SYMBOLE[id] || ZIER_SYMBOLE.anker;
	const k = g / 100;
	return `<g class="zier-symbol"${extra} color="${farbe}" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="translate(${(cx - g / 2).toFixed(2)},${(cy - g / 2).toFixed(2)}) scale(${k.toFixed(4)})">${s.svg}</g>`;
}

const n2 = (v) => v.toFixed(1);
/** @type {null|((cx: number, cy: number, g: number, farbe: string, extra: string) => string)} */
let logoMaler = null;
/** Zeichnet das eigene Logo (aus zeichnen.js gesetzt, damit diese Bibliothek ohne Editor auskommt) @param {typeof logoMaler} fn */
export function logoMalerSetzen(fn) {
	logoMaler = fn;
}

/** Waagrechte Linie in der gewählten Art von x1 bis x2 */
export function linieH(x1, x2, y, stil, w, farbe) {
	if (stil === 'keine' || Math.abs(x2 - x1) < 2) return '';
	if (x2 < x1) [x1, x2] = [x2, x1];
	const L = x2 - x1;
	const st = `stroke="${farbe}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
	if (stil === 'doppelt') return `<path d="M${n2(x1)} ${n2(y - w * 1.4)}H${n2(x2)}M${n2(x1)} ${n2(y + w * 1.4)}H${n2(x2)}" ${st} stroke-width="${(w * 0.7).toFixed(2)}"/>`;
	if (stil === 'punkte') {
		const n = Math.max(2, Math.round(L / (w * 3.4)));
		return `<path d="M${n2(x1)} ${n2(y)}H${n2(x2)}" ${st} stroke-width="${(w * 1.5).toFixed(2)}" stroke-dasharray="0 ${(L / n).toFixed(3)}"/>`;
	}
	if (stil === 'striche') return `<path d="M${n2(x1)} ${n2(y)}H${n2(x2)}" ${st} stroke-linecap="butt" stroke-width="${w}" stroke-dasharray="${w * 5} ${w * 3}"/>`;
	if (stil === 'welle' || stil === 'zacken') {
		const a = w * 2.1,
			lam = w * (stil === 'welle' ? 10 : 6);
		const n = Math.max(2, Math.round(L / lam)),
			s = L / n;
		let d = `M${n2(x1)} ${n2(y)}`;
		for (let i = 0; i < n; i++) {
			const xa = x1 + i * s;
			if (stil === 'welle') d += `Q${n2(xa + s / 4)} ${n2(y - a * 1.4)} ${n2(xa + s / 2)} ${n2(y)}T${n2(xa + s)} ${n2(y)}`;
			else d += `L${n2(xa + s / 2)} ${n2(y - a)}L${n2(xa + s)} ${n2(y)}`;
		}
		return `<path d="${d}" ${st} stroke-width="${(w * 0.85).toFixed(2)}"/>`;
	}
	if (stil === 'seil') {
		const s = w * 2.3,
			h = w * 1.5,
			n = Math.max(2, Math.floor(L / s));
		let d = '';
		for (let i = 0; i < n; i++) {
			const xa = x1 + i * s + (L - n * s) / 2;
			d += `M${n2(xa)} ${n2(y + h)}L${n2(xa + s * 1.1)} ${n2(y - h)}`;
		}
		return `<path d="${d}" ${st} stroke-width="${(w * 0.95).toFixed(2)}"/>`;
	}
	return `<path d="M${n2(x1)} ${n2(y)}H${n2(x2)}" ${st} stroke-width="${w}"/>`;
}

/** Kreislinie in der gewählten Art */
export function linieKreis(cx, cy, r, stil, w, farbe) {
	if (stil === 'keine') return '';
	const st = `stroke="${farbe}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
	const U = 2 * Math.PI * r;
	const kreis = (rr, sw, extra = '') => `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(rr)}" ${st} stroke-width="${sw.toFixed(2)}"${extra}/>`;
	if (stil === 'doppelt') return kreis(r, w * 0.7) + kreis(r - w * 2.8, w * 0.7);
	if (stil === 'punkte') {
		const n = Math.max(8, Math.round(U / (w * 3.4)));
		return kreis(r, w * 1.5, ` stroke-dasharray="0 ${(U / n).toFixed(3)}"`);
	}
	if (stil === 'striche') {
		const n = Math.max(8, Math.round(U / (w * 8)));
		return kreis(r, w, ` stroke-linecap="butt" stroke-dasharray="${((U / n) * 0.62).toFixed(3)} ${((U / n) * 0.38).toFixed(3)}"`);
	}
	if (stil === 'welle' || stil === 'zacken') {
		const n = Math.max(8, Math.round(U / (w * (stil === 'welle' ? 10 : 6))));
		const a = w * (stil === 'welle' ? 1.7 : 2.1);
		const schritte = stil === 'welle' ? n * 12 : n * 2;
		let d = '';
		for (let i = 0; i <= schritte; i++) {
			const t = (i / schritte) * Math.PI * 2;
			const rr = stil === 'welle' ? r + a * Math.sin(t * n) : r + (i % 2 ? a : -a);
			d += (i ? 'L' : 'M') + n2(cx + rr * Math.cos(t)) + ' ' + n2(cy + rr * Math.sin(t));
		}
		return `<path d="${d}Z" ${st} stroke-width="${(w * 0.85).toFixed(2)}"/>`;
	}
	if (stil === 'seil') {
		const n = Math.max(12, Math.round(U / (w * 2.3)));
		const h = w * 1.5,
			da = ((Math.PI * 2) / n) * 1.1;
		let d = '';
		for (let i = 0; i < n; i++) {
			const t = (i / n) * Math.PI * 2;
			d += `M${n2(cx + (r + h) * Math.cos(t))} ${n2(cy + (r + h) * Math.sin(t))}L${n2(cx + (r - h) * Math.cos(t + da))} ${n2(cy + (r - h) * Math.sin(t + da))}`;
		}
		return `<path d="${d}" ${st} stroke-width="${(w * 0.95).toFixed(2)}"/>`;
	}
	return kreis(r, w);
}

/** Vorschau-Bildchen für die Auswahl (kleines SVG) */
export function symbolBild(id, px = 26) {
	return `<svg viewBox="0 0 100 100" width="${px}" height="${px}" aria-hidden="true">${symbolSVG(id, 50, 50, 100, 'currentColor')}</svg>`;
}
export function linieBild(stil) {
	return `<svg viewBox="0 0 60 16" width="60" height="16" aria-hidden="true">${stil === 'keine' ? `<path d="M6 8H54" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3" opacity=".45"/>` : linieH(4, 56, 8, stil, 2, 'currentColor')}</svg>`;
}
