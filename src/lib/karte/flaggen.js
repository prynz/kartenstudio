// Länderfarben: aus den Flaggenfarben eines Landes automatisch einen gut lesbaren Kartenstil bauen.
// Regel: Die Flaggenfarben bleiben unverändert für das, was man zuerst sieht (Papier, Hauptstraßen, Wasser, Schrift).
// Reichen die Farben nicht (z. B. Japan: nur Rot + Weiß), kommen hellere/dunklere Stufen derselben Farben
// und ruhige Grautöne dazu – so bleibt das Land an den Farben erkennbar.
import { FLAGGEN } from './flaggen-daten.js';

/** @param {string} h */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** @param {number[]} c */
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** a → b um t (0 = a, 1 = b) @param {string} a @param {string} b @param {number} t */
const mix = (a, b, t) => {
	const x = rgb(a), y = rgb(b);
	return hex(x.map((v, i) => v + (y[i] - v) * t));
};
/** relative Helligkeit (WCAG) @param {string} h */
const lum = (h) => {
	const [r, g, b] = rgb(h).map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Kontrast (WCAG) @param {string} a @param {string} b */
const kontrast = (a, b) => {
	const x = lum(a), y = lum(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Sättigung grob @param {string} h */
const satt = (h) => {
	const c = rgb(h);
	return (Math.max(...c) - Math.min(...c)) / 255;
};
/** Abstand zweier Farben @param {string} a @param {string} b */
const abstand = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
/** @param {string} h @param {number} a */
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;

const WEISS = '#ffffff';
const SCHWARZ = '#000000';
const GRAU = '#8f8a8b';

/**
 * Stil aus Flaggenfarben.
 * @param {string} iso @param {string} name @param {string} kontinent @param {string[]} farben
 * @returns {import('./live-stile.js').LiveStil}
 */
export function flaggenStil(iso, name, kontinent, farben) {
	const istWeiss = (/** @type {string} */ f) => lum(f) > 0.8 && satt(f) < 0.12;
	const istSchwarz = (/** @type {string} */ f) => lum(f) < 0.012 && satt(f) < 0.2;
	const weiss = farben.some(istWeiss);
	// Schwarz als Papier nur, wenn es eine Hauptfarbe ist (nicht nur im Wappen, z. B. Portugal)
	const schwarz = farben.slice(0, 3).some(istSchwarz);
	/** @type {string[]} */
	const bunt = [];
	for (const f of farben) if (!istWeiss(f) && !istSchwarz(f) && !bunt.some((b) => abstand(b, f) < 60)) bunt.push(f);
	// Papier: Weiß, sonst Schwarz, sonst die dunkelste bzw. erste Flaggenfarbe
	let P;
	if (weiss) P = WEISS;
	else if (schwarz) P = SCHWARZ;
	else {
		const dunkel = [...bunt].sort((a, b) => lum(a) - lum(b))[0];
		P = lum(dunkel) < 0.3 ? dunkel : bunt[0];
	}
	const dunkelP = lum(P) < 0.3;
	// Linienfarben: alle Flaggenfarben außer dem Papier, nach Lesbarkeit auf dem Papier
	const kand = [...bunt, ...(weiss ? [WEISS] : []), ...(schwarz ? [SCHWARZ] : [])].filter((f) => f !== P);
	const gut = kand.filter((f) => kontrast(f, P) >= 2).sort((a, b) => (bunt.includes(b) ? 1 : 0) - (bunt.includes(a) ? 1 : 0) || kontrast(b, P) - kontrast(a, P));
	const A = gut[0] || kand.sort((a, b) => kontrast(b, P) - kontrast(a, P))[0] || (dunkelP ? WEISS : SCHWARZ);
	const rest = kand.filter((f) => f !== A);
	const B = rest.find((f) => bunt.includes(f) && kontrast(f, P) >= 1.3) || null;
	const C = rest.find((f) => f !== B && bunt.includes(f)) || null;
	const schrift = kontrast(A, P) >= 3 ? A : [...kand, dunkelP ? WEISS : SCHWARZ].sort((a, b) => kontrast(b, P) - kontrast(a, P))[0];
	/** @type {any} */
	let F;
	if (!dunkelP) {
		// Nur eine Farbe + Weiß (Kanada, Polen …): alles in Stufen dieser Farbe, Nebenstraßen grau
		const neben = B && kontrast(B, P) >= 1.8 ? B : GRAU;
		F = {
			bg: P,
			gruen: C ? mix(P, C, 0.32) : B ? mix(P, B, 0.14) : mix(P, A, 0.1),
			wasser: B ? B : mix(P, A, 0.5),
			wasserRand: B ? B : A,
			fluss: B ? B : A,
			haus: B ? mix(P, GRAU, 0.05) : mix(P, A, 0.05),
			hausRand: B ? mix(P, GRAU, 0.24) : mix(P, A, 0.22),
			haupt: A,
			mittel: A,
			neben,
			weg: mix(P, neben, 0.45),
			bahn: B || '#6e6869',
			grenze: A,
			hoehe: rgba(A, 0.28),
			b: { haupt: 1.5, mittel: 1.25, neben: 0.85 }
		};
	} else {
		// Ohne zweite passende Farbe (z. B. Schweden, Ukraine): hellere/dunklere Stufen des Papiers statt Mischtönen
		// (Blau + Gelb gemischt ergäbe Oliv – gehört zu keiner Flagge)
		const ton = !B && P !== SCHWARZ;
		const neben = B && kontrast(B, P) >= 1.8 ? B : ton ? mix(P, WEISS, 0.5) : mix(P, A, 0.65);
		F = {
			bg: P,
			gruen: C ? mix(P, C, 0.25) : ton ? mix(P, SCHWARZ, 0.12) : mix(P, B || A, 0.1),
			wasser: B ? B : ton ? mix(P, SCHWARZ, 0.32) : mix(P, A, 0.25),
			wasserRand: B ? B : ton ? mix(P, SCHWARZ, 0.32) : mix(P, A, 0.5),
			fluss: B ? B : ton ? mix(P, SCHWARZ, 0.32) : mix(P, A, 0.5),
			haus: null,
			hausRand: mix(P, A, 0.22),
			haupt: A,
			mittel: A,
			neben,
			weg: ton ? mix(P, WEISS, 0.25) : mix(P, neben, 0.5),
			bahn: B || A,
			grenze: A,
			hoehe: rgba(A, 0.28),
			b: { haupt: 1.5, mittel: 1.25, neben: 0.85, haus: 0.6 }
		};
	}
	return {
		id: 'flagge' + iso,
		gruppe: 'flagge',
		kontinent,
		name,
		desc: `In den Farben der Flagge von ${name}.`,
		art: 'gezeichnet',
		vorlage: dunkelP ? 'schwarzweiss' : 'stadtplan',
		archiv: '',
		papier: P,
		schrift,
		farben: F
	};
}

/**
 * Alle Länder außer den von Hand abgestimmten.
 * @param {Set<string>} ohne IDs, die es schon gibt
 */
export function flaggenStile(ohne) {
	return FLAGGEN.filter(([iso]) => !ohne.has('flagge' + iso)).map(([iso, name, kont, f]) => flaggenStil(iso, name, kont, f.split(' ')));
}

/** Kontinente in Anzeige-Reihenfolge */
export const KONTINENTE = [
	{ id: 'beliebt', name: 'Beliebt' },
	{ id: 'europa', name: 'Europa' },
	{ id: 'asien', name: 'Asien' },
	{ id: 'afrika', name: 'Afrika' },
	{ id: 'amerika', name: 'Amerika' },
	{ id: 'ozeanien', name: 'Ozeanien' }
];

/** Kontinent eines Landes (für die von Hand abgestimmten Stile) @param {string} iso */
export const kontinentVon = (iso) => (FLAGGEN.find((f) => f[0] === iso) || [])[2] || 'europa';
