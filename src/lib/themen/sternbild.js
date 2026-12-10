// @ts-nocheck
// Sternzeichen & Sternbilder: EIN Sternbild groß als Poster-Motiv.
// Daten (Sternpositionen, Linien, deutsche Namen) aus himmel-daten.js (d3-celestial, BSD-3).
// Gezeichnet wird im Browser: Sternbild in seiner echten Form (stereografisch um seine Mitte,
// Norden oben, Osten links – so, wie man es am Himmel sieht), die Sterne nach Helligkeit,
// zarte Hintergrundsterne und auf Wunsch ein feiner Kreis.
import { loadSky } from './himmel.js';

/** @typedef {{stars:number[], lines:Record<string,number[][][]>, names:Record<string,string>}} SkyData */

/** Die zwölf Sternzeichen (Reihenfolge im Jahr) */
export const STERNZEICHEN = [
	{ id: 'Ari', name: 'Widder', latein: 'Aries', von: '21. März', bis: '20. April' },
	{ id: 'Tau', name: 'Stier', latein: 'Taurus', von: '21. April', bis: '20. Mai' },
	{ id: 'Gem', name: 'Zwillinge', latein: 'Gemini', von: '21. Mai', bis: '21. Juni' },
	{ id: 'Cnc', name: 'Krebs', latein: 'Cancer', von: '22. Juni', bis: '22. Juli' },
	{ id: 'Leo', name: 'Löwe', latein: 'Leo', von: '23. Juli', bis: '23. August' },
	{ id: 'Vir', name: 'Jungfrau', latein: 'Virgo', von: '24. August', bis: '23. September' },
	{ id: 'Lib', name: 'Waage', latein: 'Libra', von: '24. September', bis: '23. Oktober' },
	{ id: 'Sco', name: 'Skorpion', latein: 'Scorpius', von: '24. Oktober', bis: '22. November' },
	{ id: 'Sgr', name: 'Schütze', latein: 'Sagittarius', von: '23. November', bis: '21. Dezember' },
	{ id: 'Cap', name: 'Steinbock', latein: 'Capricornus', von: '22. Dezember', bis: '20. Januar' },
	{ id: 'Aqr', name: 'Wassermann', latein: 'Aquarius', von: '21. Januar', bis: '19. Februar' },
	{ id: 'Psc', name: 'Fische', latein: 'Pisces', von: '20. Februar', bis: '20. März' }
];

/** Bekannte Sternbilder außerhalb des Tierkreises */
export const STERNBILDER = [
	{ id: 'UMa', name: 'Großer Wagen', latein: 'Ursa Major' },
	{ id: 'UMi', name: 'Kleiner Wagen', latein: 'Ursa Minor' },
	{ id: 'Ori', name: 'Orion', latein: 'Orion' },
	{ id: 'Cas', name: 'Kassiopeia', latein: 'Cassiopeia' },
	{ id: 'Cyg', name: 'Schwan', latein: 'Cygnus' },
	{ id: 'Lyr', name: 'Leier', latein: 'Lyra' },
	{ id: 'Cru', name: 'Kreuz des Südens', latein: 'Crux' },
	{ id: 'And', name: 'Andromeda', latein: 'Andromeda' },
	{ id: 'Per', name: 'Perseus', latein: 'Perseus' },
	{ id: 'Peg', name: 'Pegasus', latein: 'Pegasus' },
	{ id: 'Dra', name: 'Drache', latein: 'Draco' },
	{ id: 'Aql', name: 'Adler', latein: 'Aquila' }
];

/**
 * Monogramme der Tierkreiszeichen – selbst gezeichnete Linien im Feld 100 × 100 (nicht aus einer Schrift,
 * damit sie überall gleich aussehen und im Druck scharf sind).
 */
export const SYMBOLE = {
	Ari: 'M50 88V46M50 46C50 22 36 12 24 16C12 20 12 40 26 42M50 46C50 22 64 12 76 16C88 20 88 40 74 42',
	Tau: 'M28 64a22 22 0 1 0 44 0a22 22 0 1 0 -44 0M14 16C18 34 34 42 50 42C66 42 82 34 86 16',
	Gem: 'M20 14C38 22 62 22 80 14M20 86C38 78 62 78 80 86M38 19V81M62 19V81',
	Cnc: 'M18 38a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M28 28C46 16 70 18 86 32M62 62a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M72 72C54 84 30 82 14 68',
	Leo: 'M18 64a12 12 0 1 0 24 0a12 12 0 1 0 -24 0M42 62C44 44 34 28 46 18C58 8 78 16 76 34C74 50 62 60 64 74C66 86 80 88 88 78',
	Vir: 'M12 28C18 24 24 28 24 36V80M24 38C24 24 42 24 42 38V80M42 38C42 24 60 24 60 38V66C60 82 70 86 80 80M60 54C66 42 84 42 84 56C84 72 70 82 56 90',
	Lib: 'M12 80H88M12 64H34C26 58 22 50 22 42C22 26 34 18 50 18C66 18 78 26 78 42C78 50 74 58 66 64H88',
	Sco: 'M10 28C16 24 22 28 22 36V78M22 38C22 24 40 24 40 38V78M40 38C40 24 58 24 58 38V72C58 82 64 84 72 84H86M78 76L86 84L78 92',
	Sgr: 'M16 84L84 16M54 16H84V46M30 48L52 70',
	Cap: 'M12 28C20 24 26 30 26 38V72M26 40C26 24 46 22 50 38L58 72C60 84 74 86 82 76C88 68 84 54 72 56C62 58 60 74 54 84C50 90 42 90 38 86',
	Aqr: 'M14 44L28 32L42 44L56 32L70 44L84 32M14 70L28 58L42 70L56 58L70 70L84 58',
	Psc: 'M24 14C44 34 44 66 24 86M76 14C56 34 56 66 76 86M28 50H72'
};

/** Drei typische Eigenschaften je Sternzeichen (eigene Auswahl, positiv formuliert) */
export const EIGENSCHAFTEN = {
	Ari: ['Mutig', 'Tatkräftig', 'Leidenschaftlich'],
	Tau: ['Geduldig', 'Verlässlich', 'Genussvoll'],
	Gem: ['Neugierig', 'Gesellig', 'Vielseitig'],
	Cnc: ['Fürsorglich', 'Gefühlvoll', 'Treu'],
	Leo: ['Großherzig', 'Stolz', 'Strahlend'],
	Vir: ['Gewissenhaft', 'Hilfsbereit', 'Klug'],
	Lib: ['Harmonisch', 'Charmant', 'Gerecht'],
	Sco: ['Entschlossen', 'Tiefgründig', 'Loyal'],
	Sgr: ['Abenteuerlustig', 'Optimistisch', 'Frei'],
	Cap: ['Ehrgeizig', 'Beständig', 'Zielstrebig'],
	Aqr: ['Originell', 'Unabhängig', 'Menschlich'],
	Psc: ['Einfühlsam', 'Fantasievoll', 'Sanft']
};
/** @param {string} id */
export const istTierkreis = (id) => !!(/** @type {any} */ (SYMBOLE)[id]);

const ALLE = [...STERNZEICHEN, ...STERNBILDER];
/** @param {string} id */
export const sternbildInfo = (id) => /** @type {{id:string,name:string,latein:string,von?:string,bis?:string}} */ (ALLE.find((x) => x.id === id) || STERNZEICHEN[4]);
/** @param {string} id */
export const istSternbild = (id) => ALLE.some((x) => x.id === id);

/** Farbwelten für Himmel-Motive (Sternenhimmel UND Sternbild): Papier, Schrift, Sterne, Linien */
export const HIMMEL_FARBEN = [
	{ id: 'nacht', name: 'Nachtblau', papier: '#141b2d', tinte: '#f3efe6', stern: '#ffffff', linie: '#d9dfef' },
	{ id: 'gold', name: 'Gold', papier: '#10151f', tinte: '#e9cf8f', stern: '#f3dc9f', linie: '#e9cf8f' },
	{ id: 'wald', name: 'Waldgrün', papier: '#1f3d32', tinte: '#f6f2ec', stern: '#ffffff', linie: '#f0d9c4' },
	{ id: 'schwarz', name: 'Schwarz', papier: '#0b0b0d', tinte: '#ffffff', stern: '#ffffff', linie: '#ffffff' },
	{ id: 'creme', name: 'Creme', papier: '#f6f2ec', tinte: '#1f3d32', stern: '#1f3d32', linie: '#1f3d32' },
	{ id: 'weiss', name: 'Weiß', papier: '#ffffff', tinte: '#1c2233', stern: '#1c2233', linie: '#1c2233' }
];
/** @param {string} [id] */
export const himmelFarbe = (id) => HIMMEL_FARBEN.find((f) => f.id === id) || HIMMEL_FARBEN[0];

/** Sternzeichen zu einem Datum (Monat 1–12, Tag) */
/** @param {number} monat @param {number} tag */
export function sternzeichenAm(monat, tag) {
	// Beginn je Sternzeichen als [Monat, Tag], ab Widder
	const START = [
		[3, 21],
		[4, 21],
		[5, 21],
		[6, 22],
		[7, 23],
		[8, 24],
		[9, 24],
		[10, 24],
		[11, 23],
		[12, 22],
		[1, 21],
		[2, 20]
	];
	const n = monat * 100 + tag;
	// letzter Beginn vor dem Datum; davor (1.–20. Januar) ist es noch Steinbock
	let id = STERNZEICHEN[9].id,
		beste = -1;
	START.forEach(([m, t], i) => {
		const b = m * 100 + t;
		if (b <= n && b > beste) {
			beste = b;
			id = STERNZEICHEN[i].id;
		}
	});
	return id;
}

const RAD = Math.PI / 180;

/** @type {Map<string, any>} */
const FORM = new Map();

/**
 * Form eines Sternbilds in normierten Koordinaten (größte Ausdehnung = 1, Mitte = 0,0):
 * Linien, Sterne der Linien (mit Helligkeit) und Hintergrundsterne in der Umgebung.
 * @param {SkyData} D @param {string} id
 */
function form(D, id) {
	const c = FORM.get(id);
	if (c) return c;
	const segs = D.lines[id] || [];
	// Mitte über die Einheitsvektoren aller Linienpunkte (funktioniert auch über 0°/360°)
	let vx = 0,
		vy = 0,
		vz = 0;
	segs.forEach((s) =>
		s.forEach(([ra, dec]) => {
			vx += Math.cos(dec * RAD) * Math.cos(ra * RAD);
			vy += Math.cos(dec * RAD) * Math.sin(ra * RAD);
			vz += Math.sin(dec * RAD);
		})
	);
	const a0 = Math.atan2(vy, vx),
		d0 = Math.atan2(vz, Math.hypot(vx, vy));
	/** stereografisch um die Mitte; Osten links, Norden oben @param {number} ra @param {number} dec */
	const P = (ra, dec) => {
		const a = ra * RAD,
			d = dec * RAD;
		const cosc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
		if (cosc < -0.2) return null;
		const k = 2 / (1 + cosc);
		return [-k * Math.cos(d) * Math.sin(a - a0), -k * (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0))];
	};
	/** @type {number[][][]} */
	const linien = [];
	let x0 = Infinity,
		y0 = Infinity,
		x1 = -Infinity,
		y1 = -Infinity;
	/** @type {Map<string, number[]>} */
	const punkte = new Map();
	segs.forEach((s) => {
		/** @type {number[][]} */
		const L = [];
		s.forEach(([ra, dec]) => {
			const p = P(ra, dec);
			if (!p) return;
			L.push(p);
			punkte.set(`${ra.toFixed(2)},${dec.toFixed(2)}`, [p[0], p[1], ra, dec]);
			x0 = Math.min(x0, p[0]);
			y0 = Math.min(y0, p[1]);
			x1 = Math.max(x1, p[0]);
			y1 = Math.max(y1, p[1]);
		});
		if (L.length > 1) linien.push(L);
	});
	const mx = (x0 + x1) / 2,
		my = (y0 + y1) / 2,
		g = Math.max(x1 - x0, y1 - y0) || 1;
	const N = (/** @type {number[]} */ p) => [(p[0] - mx) / g, (p[1] - my) / g];
	// Helligkeit der Sterne an den Linienpunkten aus dem Katalog (nächster Stern im Umkreis von 0,3°)
	const S = D.stars;
	/** @type {{x:number,y:number,mag:number}[]} */
	const sterne = [];
	punkte.forEach(([px, py, ra, dec]) => {
		let mag = 4.5,
			best = 0.3;
		for (let i = 0; i < S.length; i += 4) {
			if (Math.abs(S[i + 1] - dec) > best) continue;
			let dr = Math.abs(S[i] - ra);
			if (dr > 180) dr = 360 - dr;
			const dist = Math.hypot(dr * Math.cos(dec * RAD), S[i + 1] - dec);
			if (dist < best) {
				best = dist;
				mag = S[i + 2];
			}
		}
		const [x, y] = N([px, py]);
		sterne.push({ x, y, mag });
	});
	// Hintergrundsterne im Umfeld (bis Helligkeit 5,6), festes Muster je Sternbild
	/** @type {{x:number,y:number,mag:number}[]} */
	const fern = [];
	for (let i = 0; i < S.length; i += 4) {
		if (S[i + 2] > 5.6) continue;
		const p = P(S[i], S[i + 1]);
		if (!p) continue;
		const [x, y] = N(p);
		if (Math.abs(x) > 0.95 || Math.abs(y) > 0.95) continue;
		// Sterne des Sternbilds selbst nicht doppelt
		if (sterne.some((s) => Math.hypot(s.x - x, s.y - y) < 0.012)) continue;
		fern.push({ x, y, mag: S[i + 2] });
	}
	const rmax = Math.max(0.05, ...sterne.map((p) => Math.hypot(p.x, p.y)));
	const f = { linien: linien.map((L) => L.map(N)), sterne, fern, b: (x1 - x0) / g, h: (y1 - y0) / g, rmax };
	FORM.set(id, f);
	return f;
}

/** Ein Kreis als Pfad-Stück @param {number} x @param {number} y @param {number} r */
const punkt = (x, y, r) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`;

/** @type {SkyData|null} */
let DATEN = null;
/** Daten laden (dieselben wie beim Sternenhimmel) */
export function ladeSternbilder() {
	return loadSky().then((d) => (DATEN = /** @type {any} */ (d)));
}
export const sternbilderBereit = () => !!DATEN;

/**
 * Sternbild als SVG in die Fläche (x, y, w, h) – Hintergrund in Papierfarbe.
 * @param {{id:string, farbe?:string, fern?:boolean, kreis?:boolean, linien?:boolean, symbol?:boolean}} sb
 * @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{papier?:string, tinte?:string, ohneGrund?:boolean}} [opt]
 */
export function sternbildSVG(sb, x, y, w, h, opt = {}) {
	const F = himmelFarbe(sb.farbe);
	const papier = opt.papier || F.papier;
	let o = opt.ohneGrund ? '' : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${papier}"/>`;
	if (!DATEN) return o;
	const f = form(DATEN, sb.id);
	const m = Math.min(w, h);
	const kreis = sb.kreis !== false;
	// Monogramm unter dem Sternbild: Platz dafür unten freihalten, Sternbild rückt nach oben
	const sym = sb.symbol !== false && istTierkreis(sb.id) ? /** @type {any} */ (SYMBOLE)[sb.id] : '';
	const symH = sym ? m * 0.085 : 0,
		symAbst = sym ? m * 0.055 : 0;
	// Kreis (optional) und Größe des Sternbilds darin
	const R = Math.min(m * 0.44, Math.max(m * 0.25, (h * 0.96 - symH - symAbst) / 2));
	const block = 2 * R + symAbst + symH;
	const cx = x + w / 2,
		// Freier Platz kommt nach oben: das Monogramm rückt nah an den Titel darunter (sonst wirkt
		// die Lücke zwischen Symbol und Text zu groß), die Unterkante des Blocks liegt auf der Unterkante der Fläche
		frei = Math.max(0, h - block),
		cy = sym ? y + frei + R : y + h / 2;
	// Größe: im Kreis passt der äußerste Stern mit Abstand hinein, sonst füllt es 78 % der Fläche
	const s = kreis ? (R * 0.8) / f.rmax : Math.min((w * 0.78) / Math.max(f.b, 0.2), ((sym ? 2 * R : h) * 0.82) / Math.max(f.h, 0.2));
	const X = (/** @type {number} */ u) => cx + u * s,
		Y = (/** @type {number} */ v) => cy + v * s;
	const r0 = m / 260; // Grundgröße eines Sterns
	if (kreis) {
		o += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" fill="none" class="fo-s" stroke="${F.linie}" stroke-opacity=".38" stroke-width="${(m / 900).toFixed(2)}"/>`;
		o += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(R * 1.035).toFixed(1)}" fill="none" class="fo-s" stroke="${F.linie}" stroke-opacity=".18" stroke-width="${(m / 1600).toFixed(2)}"/>`;
	}
	// Hintergrundsterne (zart), im Kreis nur innerhalb
	if (sb.fern !== false) {
		let d = '';
		const grenze = Math.max(w, h);
		f.fern.forEach((p) => {
			const px = X(p.x),
				py = Y(p.y);
			if (kreis ? Math.hypot(px - cx, py - cy) > R * 0.97 : px < x + grenze * 0.03 || px > x + w - grenze * 0.03 || py < y + grenze * 0.03 || py > y + h - grenze * 0.03) return;
			d += punkt(px, py, r0 * 0.55 * Math.pow(1.22, 5.6 - p.mag));
		});
		if (d) o += `<path d="${d}" fill="${F.stern}" fill-opacity=".42"/>`;
	}
	// Linien, mit kleinem Abstand vor jedem Stern
	if (sb.linien !== false) {
		let d = '';
		const luecke = r0 * 4.2;
		f.linien.forEach((L) => {
			for (let i = 1; i < L.length; i++) {
				const ax = X(L[i - 1][0]),
					ay = Y(L[i - 1][1]),
					bx = X(L[i][0]),
					by = Y(L[i][1]);
				const len = Math.hypot(bx - ax, by - ay);
				if (len < luecke * 2.4) continue;
				const ux = (bx - ax) / len,
					uy = (by - ay) / len;
				d += `M${(ax + ux * luecke).toFixed(1)} ${(ay + uy * luecke).toFixed(1)}L${(bx - ux * luecke).toFixed(1)} ${(by - uy * luecke).toFixed(1)}`;
			}
		});
		o += `<path d="${d}" fill="none" class="fo-s" stroke="${F.linie}" stroke-opacity=".72" stroke-width="${(m / 700).toFixed(2)}" stroke-linecap="round"/>`;
	}
	// Sterne des Sternbilds: Lichthof + Kern
	let hof = '',
		kern = '';
	f.sterne.forEach((p) => {
		const r = r0 * Math.max(0.9, Math.pow(1.38, 4.4 - p.mag));
		hof += punkt(X(p.x), Y(p.y), r * 2.6);
		kern += punkt(X(p.x), Y(p.y), r);
	});
	o += `<path d="${hof}" fill="${F.stern}" fill-opacity=".14"/><path d="${kern}" fill="${F.stern}"/>`;
	if (sym) {
		// Monogramm in der Schriftfarbe, fein gezeichnet; Strichstärke bleibt beim Skalieren gleich dünn
		const k = symH / 100,
			sx = cx - symH / 2,
			sy = cy + R + symAbst;
		const ink = opt.tinte || F.tinte;
		o += `<path d="${sym}" transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${k.toFixed(4)})" fill="none" class="fo-b" stroke="${ink}" stroke-width="${(4.6).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
	}
	return o;
}

/**
 * Texte für das Poster eines Sternbilds (Widmung = drei Eigenschaften oder lateinischer Name).
 * @param {string} id @param {boolean} [eigen]
 */
export function sternbildTexte(id, eigen = true) {
	const I = sternbildInfo(id);
	const E = /** @type {any} */ (EIGENSCHAFTEN)[id];
	const widmung = I.von ? (eigen && E ? E.join(' · ') : I.latein) : 'Sternbild';
	return { titel: I.name.toUpperCase(), sub: I.von ? `${I.von} – ${I.bis}` : I.latein, widmung };
}
