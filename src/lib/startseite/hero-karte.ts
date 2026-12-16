// Hero der Startseite: echte Karte des eingetippten Orts für das Poster im Raumfoto.
// Holt die Vektorkacheln (gleiche Quelle wie der Editor) und baut daraus ein leichtes SVG,
// das sich per CSS „selbst zeichnet“ (Hauptstraßen als Linie, Rest wird von der Mitte aus aufgedeckt).
// Der Ausschnitt kommt aus karte/ausschnitt.js – GENAU wie im Editor (Italien = ganzer Stiefel, Adresse = 500 m).
// Farben stehen nicht im SVG, sondern als CSS-Variablen (--hk-…) → Kartenstile lassen sich weich überblenden.
// @ts-ignore – JS-Modul ohne Typen
import { fetchTiles, classifyTile } from '../karte/kacheln.js';
// @ts-ignore – JS-Modul ohne Typen
import { liveBounds } from '../karte/ausschnitt.js';

/** Seitenverhältnis (Breite/Höhe) der Kartenfläche auf dem Papier im Foto (gemessen am 2048-px-Original) */
export const SEITE = 790 / 902;
const VB_W = 1000;
const VB_H = VB_W / SEITE;
export type Grenzen = { w: number; n: number; e: number; s: number };

const merc = (lon: number, lat: number) => {
	const s = Math.sin((lat * Math.PI) / 180);
	return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};
const mercInv = (x: number, y: number) => [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];

/** Ausschnitt fürs Poster im Foto – dieselbe Rechnung wie der Editor beim Öffnen */
export const ausschnittFuer = (p: any, lon: number, lat: number): Grenzen => liveBounds(p, lon, lat, 1 / SEITE);

/** Ausschnitt mit fester Breite in Metern um einen Punkt (Schaufenster-Städte) */
export function ausschnittUm(lon: number, lat: number, meter: number): Grenzen {
	const [cx, cy] = merc(lon, lat);
	const dx = meter / (40075016.7 * Math.cos((lat * Math.PI) / 180));
	const dy = dx / SEITE;
	const [w, n] = mercInv(cx - dx / 2, cy - dy / 2);
	const [e, s] = mercInv(cx + dx / 2, cy + dy / 2);
	return { w, n, e, s };
}

export type Auftritt = 'feder' | 'pinsel' | 'tinte' | 'blende' | 'druck' | 'galerie';
type Strich = { d: string; len: number; k?: string; p?: number[] };

/**
 * Feder („Zeichnung“): soll wie von Hand gezeichnet wirken, nicht wie ein Ladebalken.
 * - Bleistift-Vorzeichnung: zarte, leicht versetzte Skizze aller Linien zuerst, bleibt schwach stehen
 * - zittrige Hand: Linien leicht gewellt (glattes Rauschen entlang der Linie, keine Filter → schnell)
 * - Arbeiten in Bereichen: Startzeit folgt einem weichen Feld über die Karte (Viertel für Viertel), nicht Zufall pro Linie
 * - Tinte mal kräftiger, mal heller (Deckkraft je Bündel)
 * Bündel = Längenstufe (Faktor 1,6) × Takt; jedes Bündel ist EIN Pfad, das Strichmuster beginnt je Teilstück neu
 * → jede Straße wächst von ihrem Anfang, gleiches Federtempo im Bündel.
 */
const STUFE = Math.log(1.6);
const TAKTE = 6;
const TEMPO = 1.6; // alle Zeiten × TEMPO – ruhiger Strich

/** weiches Zufallsfeld 0…1 über der Karte (Wellenlänge ≈ halbe Kartenbreite) → „Bereich, an dem gerade gezeichnet wird“ */
function feldNeu() {
	const r = () => Math.random() * Math.PI * 2;
	const [a, b, c, d] = [r(), r(), r(), r()];
	const w = (Math.random() < 0.5 ? 1 : -1) * 0.004;
	// von der Mitte nach außen (wie die Tusche), aber mit natürlicher Unregelmäßigkeit
	return (x: number, y: number) => {
		const v = Math.sin(x * 0.0075 + a) * Math.cos(y * 0.0068 + b) * 0.55 + Math.sin((x + y) * 0.0042 + c) * 0.3 + Math.sin(x * w * 2 - y * 0.0031 + d) * 0.15;
		const r = Math.hypot(x / VB_W - 0.5, (y / VB_H - 0.5) * (VB_H / VB_W)) / 0.72;
		return Math.min(1, Math.max(0, 0.72 * r + 0.28 * (0.5 + v * 0.75)));
	};
}
let feld = feldNeu();

/** Kartenpunkte vereinfachen (Douglas-Peucker): Punkte weglassen, die weniger als `tol` Einheiten
 * von der Linie abweichen. 1 Einheit ≈ ⅓ Bildschirmpixel → 0,6 ist unsichtbar, spart aber viel. */
function vereinfachen(p: number[], tol: number): number[] {
	const n = p.length / 2;
	if (n <= 2) return p;
	const behalten = new Uint8Array(n);
	behalten[0] = behalten[n - 1] = 1;
	const stapel: number[] = [0, n - 1];
	const t2 = tol * tol;
	while (stapel.length) {
		const b = stapel.pop()!, a = stapel.pop()!;
		const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay;
		const l2 = dx * dx + dy * dy || 1e-9;
		let max = 0, mi = -1;
		for (let i = a + 1; i < b; i++) {
			const px = p[2 * i] - ax, py = p[2 * i + 1] - ay;
			const t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
			const qx = px - t * dx, qy = py - t * dy;
			const d = qx * qx + qy * qy;
			if (d > max) { max = d; mi = i; }
		}
		if (mi > 0 && max > t2) {
			behalten[mi] = 1;
			stapel.push(a, mi, mi, b);
		}
	}
	const r: number[] = [];
	for (let i = 0; i < n; i++) if (behalten[i]) r.push(p[2 * i], p[2 * i + 1]);
	return r;
}
/** Pfad kurz schreiben: ganze Einheiten, relativ zum vorigen Punkt (z. B. „M412 230l3 0l0 -4z“) */
function pfad(p: number[], zu = false): string {
	let x = Math.round(p[0]), y = Math.round(p[1]);
	let d = 'M' + x + ' ' + y;
	for (let i = 2; i < p.length; i += 2) {
		const nx = Math.round(p[i]), ny = Math.round(p[i + 1]);
		if (nx === x && ny === y) continue;
		d += 'l' + (nx - x) + ' ' + (ny - y);
		x = nx;
		y = ny;
	}
	return zu ? d + 'z' : d;
}
const TOL = 0.6;

/** Linie als „Handstrich“: lange Stücke unterteilen und quer zur Richtung leicht wellen */
function hand(p: number[], amp: number, vx = 0, vy = 0): string {
	if (!amp && !vx && !vy) return pfad(vereinfachen(p, TOL));
	const ph1 = Math.random() * 6.28, ph2 = Math.random() * 6.28;
	let d = '', s = 0;
	const punkt = (x: number, y: number, nx: number, ny: number, erst: boolean) => {
		const o = amp * (Math.sin(s * 0.055 + ph1) * 0.65 + Math.sin(s * 0.13 + ph2) * 0.35);
		d += (erst ? 'M' : 'L') + (x + nx * o + vx).toFixed(1) + ' ' + (y + ny * o + vy).toFixed(1);
	};
	for (let i = 0; i < p.length; i += 2) {
		if (!i) {
			const l = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1;
			punkt(p[0], p[1], -(p[3] - p[1]) / l, (p[2] - p[0]) / l, true);
			continue;
		}
		const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1];
		const l = Math.hypot(bx - ax, by - ay) || 1;
		const nx = -(by - ay) / l, ny = (bx - ax) / l;
		const n = Math.max(1, Math.floor(l / 9));
		for (let j = 1; j <= n; j++) {
			s += l / n;
			punkt(ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n, nx, ny, false);
		}
	}
	return d;
}

function zuege(liste: Strich[], k: string, start: number, spanne: number): string {
	const B = new Map<string, { d: string; max: number; s: number }>();
	for (const l of liste) {
		const st = Math.max(0, Math.floor(Math.log(Math.max(l.len, 6) / 6) / STUFE));
		const p = l.p!;
		const f = feld((p[0] + p[p.length - 2]) / 2, (p[1] + p[p.length - 1]) / 2);
		const s = Math.min(TAKTE - 1, Math.max(0, Math.floor((f + (Math.random() - 0.5) * 0.22) * TAKTE)));
		const key = st + '|' + s;
		const g = B.get(key);
		if (g) {
			g.d += l.d;
			if (l.len > g.max) g.max = l.len;
		} else B.set(key, { d: l.d, max: l.len, s });
	}
	let out = '';
	for (const g of B.values()) {
		const d = Math.ceil(g.max * 1.04 + 4); // Wellen machen die Linie etwas länger
		// lange Linien brauchen etwas länger, aber nie ewig (0,9–2,3 s)
		const t = TEMPO * Math.min(2.3, 0.8 + 0.3 * Math.log2(1 + g.max / 40));
		const v = TEMPO * (start + ((g.s + Math.random() * 0.7) / TAKTE) * spanne);
		const o = 0.74 + Math.random() * 0.26; // Tinte mal kräftiger, mal heller
		out += `<path class="hk-${k}" stroke-opacity="${o.toFixed(2)}" style="--v:${v.toFixed(2)}s;--t:${t.toFixed(2)}s;--d:${d}" d="${g.d}"/>`;
	}
	return out;
}

type Zug = { k: string; p: number[]; a: boolean; e: boolean }; // a/e = Anfang/Ende liegt auf einer Kachelkante

/** Linie auf das Kachel-Quadrat beschneiden (Kacheln haben einen Überstand) → Teilstücke, Schnittpunkte markiert */
function beschneiden(p: number[], x0: number, y0: number, x1: number, y1: number, k: string, aus: Zug[]) {
	let akt: number[] | null = null;
	let anfSchnitt = false;
	for (let i = 0; i + 3 < p.length; i += 2) {
		const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
		const dx = bx - ax, dy = by - ay;
		let t0 = 0, t1 = 1, ok = true;
		for (const [q, r] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
			if (q === 0) { if (r < 0) { ok = false; break; } continue; }
			const t = r / q;
			if (q < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
			else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
		}
		if (!ok) {
			if (akt) { aus.push({ k, p: akt, a: anfSchnitt, e: true }); akt = null; }
			continue;
		}
		const sx = ax + dx * t0, sy = ay + dy * t0, ex = ax + dx * t1, ey = ay + dy * t1;
		if (!akt) { akt = [sx, sy]; anfSchnitt = t0 > 0; }
		akt.push(ex, ey);
		if (t1 < 1) { aus.push({ k, p: akt, a: anfSchnitt, e: true }); akt = null; }
	}
	if (akt && akt.length >= 4) aus.push({ k, p: akt, a: anfSchnitt, e: false });
}

/** Teilstücke, die an derselben Kachelkante enden, wieder zu EINER Linie zusammensetzen → keine Schachbrett-Anfänge */
function verbinden(zuege: Zug[]): Strich[] {
	const EPS = 1.2;
	const zelle = (x: number, y: number) => Math.round(x / 3) + ',' + Math.round(y / 3);
	const enden = new Map<string, { z: Zug; ende: boolean }[]>();
	const merke = (z: Zug, ende: boolean) => {
		const i = ende ? z.p.length - 2 : 0;
		const key = zelle(z.p[i], z.p[i + 1]);
		(enden.get(key) || enden.set(key, []).get(key)!).push({ z, ende });
	};
	for (const z of zuege) { if (z.a) merke(z, false); if (z.e) merke(z, true); }
	const benutzt = new Set<Zug>();
	const finde = (x: number, y: number, k: string) => {
		const cx = Math.round(x / 3), cy = Math.round(y / 3);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
			for (const c of enden.get(cx + a + ',' + (cy + b)) || []) {
				if (benutzt.has(c.z) || c.z.k !== k) continue;
				const i = c.ende ? c.z.p.length - 2 : 0;
				if (Math.abs(c.z.p[i] - x) < EPS && Math.abs(c.z.p[i + 1] - y) < EPS) return c;
			}
		}
		return null;
	};
	const rueckwaerts = (p: number[]) => { const r: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return r; };
	const aus: Strich[] = [];
	for (const z of zuege) {
		if (benutzt.has(z)) continue;
		benutzt.add(z);
		let p = z.p.slice();
		let e = z.e, a = z.a;
		// nach hinten verlängern
		while (e) {
			const c = finde(p[p.length - 2], p[p.length - 1], z.k);
			if (!c) break;
			benutzt.add(c.z);
			const q = c.ende ? rueckwaerts(c.z.p) : c.z.p;
			p = p.concat(q.slice(2));
			e = c.ende ? c.z.a : c.z.e;
		}
		// nach vorne verlängern
		while (a) {
			const c = finde(p[0], p[1], z.k);
			if (!c) break;
			benutzt.add(c.z);
			const q = c.ende ? c.z.p : rueckwaerts(c.z.p);
			p = q.slice(0, -2).concat(p);
			a = c.ende ? c.z.a : c.z.e;
		}
		let len = 0;
		for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
		aus.push({ d: '', len, k: z.k, p });
	}
	return aus;
}

/**
 * „Ink Reveal“ (Feder): ein Tintentropfen in der Mitte breitet sich langsam aus wie Tusche auf nassem Papier –
 * unregelmäßiger Rand (Rauschen), davor ein feiner, ausfransender Saum, dazu ein paar Nebentropfen.
 * Gleichzeitig zeichnen sich darunter die Straßen von innen nach außen (feld()).
 * Als kleines SVG-Bild mit SMIL-Animation → CSS-Maske über dem ganzen Karten-Element (kein Neumalen der Karte).
 */
function tinteMaske(): string {
	const W = VB_W, H = VB_H, cx = W / 2, cy = H / 2;
	const R = Math.random;
	const RMAX = Math.hypot(W, H) * 0.62;
	const wachse = (r: number, beg: number, dur: number) =>
		`<animate attributeName="r" values="0;${r.toFixed(0)}" keyTimes="0;1" calcMode="spline" keySplines="0.42 0.12 0.38 1" begin="${beg.toFixed(2)}s" dur="${dur.toFixed(2)}s" fill="freeze"/>`;
	let koerper = `<circle cx="${cx}" cy="${cy}" r="0">${wachse(RMAX, 0.1, 6.4)}</circle>`;
	// Nebentropfen: laufen etwas versetzt mit und machen den Rand lebendig
	for (let i = 0; i < 9; i++) {
		const w = (i / 9) * Math.PI * 2 + R() * 0.6;
		const d = 140 + R() * 260;
		koerper += `<circle cx="${(cx + Math.cos(w) * d).toFixed(0)}" cy="${(cy + Math.sin(w) * d * 1.1).toFixed(0)}" r="0">${wachse(120 + R() * 220, 0.8 + R() * 2, 3.8 + R() * 1.6)}</circle>`;
	}
	// feiner Saum vor dem Rand (ausfransende Tusche)
	const saum =
		`<circle cx="${cx}" cy="${cy}" r="0" stroke-width="9" stroke-dasharray="70 45">${wachse(RMAX + 45, 0.1, 6.4)}</circle>` +
		`<circle cx="${cx}" cy="${cy}" r="0" stroke-width="3" stroke-dasharray="30 60">${wachse(RMAX + 90, 0.1, 6.4)}</circle>`;
	const seed = (R() * 99) | 0;
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H.toFixed(0)}" preserveAspectRatio="none">` +
		`<filter id="k" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.0055" numOctaves="4" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="150" xChannelSelector="R" yChannelSelector="G"/></filter>` +
		`<filter id="h" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="3" seed="${seed + 5}"/><feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/></filter>` +
		`<g fill="#000" filter="url(#k)">${koerper}</g>` +
		`<g fill="none" stroke="#000" filter="url(#h)">${saum}</g>` +
		`<rect width="100%" height="100%" opacity="0"><animate attributeName="opacity" values="0;1" begin="5.4s" dur="1.2s" fill="freeze"/></rect></svg>`
	);
}

// ——— Auftritt „Tinte“ (nach Referenzvideo des Inhabers): mehrere weiche Tintenflecken wachsen auf und fließen
// ineinander, bis die Karte ganz steht; beim Wechsel löst sich die Karte wieder in Flecken auf (tinteAus).
const MASKE_SVG = (inhalt: string) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${VB_H.toFixed(0)}" preserveAspectRatio="none">${inhalt}</svg>`;
function fleckFilter(id: string, seed: number): string {
	// grobes Rauschen = ausgefranste Tintenkante, danach leichte Unschärfe = rauchig-weicher Rand
	return (
		`<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%">` +
		`<feTurbulence type="fractalNoise" baseFrequency="0.009" numOctaves="4" seed="${seed}"/>` +
		`<feDisplacementMap in="SourceGraphic" scale="170" xChannelSelector="R" yChannelSelector="G"/>` +
		`<feGaussianBlur stdDeviation="18"/></filter>`
	);
}
function flecken(anzahl: number, beg0: number, spanne: number, dauer: [number, number], fuell: string): string {
	const R = Math.random;
	let g = '';
	for (let i = 0; i < anzahl; i++) {
		// über die Fläche verteilt (Raster + Zufall), damit am Ende nichts frei bleibt
		const sp = Math.ceil(Math.sqrt(anzahl));
		const cx = ((i % sp) + 0.2 + R() * 0.6) / sp * VB_W;
		const cy = (((i / sp) | 0) + 0.2 + R() * 0.6) / Math.ceil(anzahl / sp) * VB_H;
		const r = (0.42 + R() * 0.25) * Math.max(VB_W, VB_H);
		const beg = beg0 + R() * spanne, dur = dauer[0] + R() * (dauer[1] - dauer[0]);
		g +=
			`<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="0" fill="${fuell}">` +
			`<animate attributeName="r" values="0;${(r * 0.35).toFixed(0)};${r.toFixed(0)}" keyTimes="0;0.35;1" calcMode="spline" keySplines="0.2 0.6 0.3 1;0.3 0.2 0.3 1" begin="${beg.toFixed(2)}s" dur="${dur.toFixed(2)}s" fill="freeze"/></circle>`;
	}
	return g;
}
/** Maske zum Einblenden; `nach` = Sekunden Wartezeit (während die alte Karte sich auflöst) */
export function tinteEin(nach = 0): string {
	const R = Math.random;
	const n = 5 + ((R() * 3) | 0);
	const ende = nach + 3.4;
	return MASKE_SVG(
		fleckFilter('f', (R() * 99) | 0) +
			`<g filter="url(#f)">${flecken(n, nach + 0.05, 1.0, [2.3, 3.1], '#000')}</g>` +
			`<rect width="100%" height="100%" opacity="0"><animate attributeName="opacity" values="0;1" begin="${(ende - 0.6).toFixed(2)}s" dur="0.8s" fill="freeze"/></rect>`
	);
}
/** Maske zum Auflösen: Löcher fressen sich von mehreren Stellen in die Karte, übrig bleiben Flecken */
export function tinteAus(): string {
	const R = Math.random;
	return MASKE_SVG(
		fleckFilter('f', (R() * 99) | 0) +
			`<mask id="m" maskUnits="userSpaceOnUse" x="-200" y="-200" width="${VB_W + 400}" height="${(VB_H + 400).toFixed(0)}">` +
			`<rect x="-200" y="-200" width="${VB_W + 400}" height="${(VB_H + 400).toFixed(0)}" fill="#fff"/>` +
			`<g filter="url(#f)">${flecken(6, 0, 0.35, [1.1, 1.4], '#000')}</g></mask>` +
			`<rect width="100%" height="100%" fill="#000" mask="url(#m)"/>`
	);
}
export const tinteUrl = (svg: string) => `--hk-maske:url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

export async function heroKarte(b: Grenzen, auftritt: Auftritt = 'feder', nach = 0, voll = false): Promise<{ svg: string; vb: string; weit: boolean; maske: string; skizze: string }> {
	const [x0, y0] = merc(b.w, b.n);
	let [x1] = merc(b.e, b.s);
	if (x1 < x0) x1 += 1;
	const dx = x1 - x0;
	// ≈ 2–3 Kacheln quer – genug Details, wenig Daten
	const z = Math.max(3, Math.min(14, Math.round(Math.log2(2.6 / dx))));
	const feder = auftritt === 'feder';
	const tiles = await fetchTiles(b, { z });
	feld = feldNeu();
	const sc = VB_W / dx;
	const ohneHaeuser = z < 13;
	const ohneGruen = z < 10;
	const weit = z < 9; // Land/Region: Grenzen + Städte als Punkte
	const linien: Record<string, Strich[]> = { neben: [], weg: [], bahn: [], fluss: [], land: [], region: [], mittel: [], rot: [] };
	let wasserF = '';
	let gruen = '';
	let orte = '';
	const haeuser: string[] = [];
	const clips: string[] = [];
	const zuegeAlle: Zug[] = [];
	tiles.forEach((t: any, ti: number) => {
		const Z = 2 ** t.z;
		const tx = (t.x / Z - x0) * sc;
		const ty = (t.y / Z - y0) * sc;
		const ts = sc / Z;
		if (tx > VB_W || ty > VB_H || tx + ts < 0 || ty + ts < 0) return;
		const hausT: string[] = Array(TAKTE).fill('');
		for (const [lname, L] of Object.entries<any>(t.layers || {})) {
			const f = 1 / (L.ext * Z);
			for (const ft of L.features) {
				let k: string | null;
				if (lname === 'place') {
					// bei Länderkarten die großen Städte als Punkte
					const r = ft.rings[0];
					if (!weit || ft.type !== 1 || !r || !/^(city)$/.test(ft.props.class) || +ft.props.rank > (z < 6 ? 4 : 7)) continue;
					const X = (t.x / Z + r[0] * f - x0) * sc;
					const Y = (t.y / Z + r[1] * f - y0) * sc;
					if (X > 8 && Y > 8 && X < VB_W - 8 && Y < VB_H - 8) orte += `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${ft.props.capital == 2 ? 6 : 4}"/>`;
					continue;
				}
				if (lname === 'boundary') {
					if (ft.type !== 2 || +ft.props.maritime === 1 || +ft.props.disputed === 1) continue;
					const lvl = +ft.props.admin_level;
					k = lvl <= 2 ? 'land' : lvl <= 4 && weit ? 'region' : null;
				} else k = classifyTile(lname, ft.props, ft.type);
				if (!k || (k === 'haus' && ohneHaeuser) || (k === 'gruen' && ohneGruen)) continue;
				// Linien: auf die Kachel beschneiden und sammeln – zusammengesetzt wird nach allen Kacheln
				if (ft.type === 2 && k !== 'haus' && k !== 'gruen') {
					const kk = k === 'haupt' ? (/^(motorway|trunk|primary)$/.test(ft.props.class) ? 'rot' : 'mittel') : k === 'wasser' ? 'fluss' : k;
					if (!linien[kk]) continue;
					for (const r of ft.rings) {
						const q: number[] = [];
						for (let i = 0; i < r.length; i += 2) q.push((t.x / Z + r[i] * f - x0) * sc, (t.y / Z + r[i + 1] * f - y0) * sc);
						beschneiden(q, tx, ty, tx + ts, ty + ts, kk, zuegeAlle);
					}
					continue;
				}
				let d = '';
				let len = 0;
				let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
				for (const r of ft.rings) {
					const q: number[] = [];
					let teil = 0;
					for (let i = 0; i < r.length; i += 2) {
						const X = (t.x / Z + r[i] * f - x0) * sc;
						const Y = (t.y / Z + r[i + 1] * f - y0) * sc;
						if (i) teil += Math.hypot(X - q[q.length - 2], Y - q[q.length - 1]);
						q.push(X, Y);
						if (X < bx0) bx0 = X;
						if (Y < by0) by0 = Y;
						if (X > bx1) bx1 = X;
						if (Y > by1) by1 = Y;
					}
					if (teil > len) len = teil;
					if (q.length < 4) continue;
					// Flächen: Ringe, die kleiner als ≈ 1 Einheit wären (unter einem halben Bildschirmpixel), weglassen
					if (ft.type === 3) {
						let rx0 = 1e9, ry0 = 1e9, rx1 = -1e9, ry1 = -1e9;
						for (let i = 0; i < q.length; i += 2) {
							if (q[i] < rx0) rx0 = q[i];
							if (q[i] > rx1) rx1 = q[i];
							if (q[i + 1] < ry0) ry0 = q[i + 1];
							if (q[i + 1] > ry1) ry1 = q[i + 1];
						}
						if (rx1 - rx0 < 1.2 && ry1 - ry0 < 1.2) continue;
					}
					d += pfad(vereinfachen(q, TOL), ft.type === 3);
				}
				// nur, was die Kartenfläche berührt
				if (!d || bx1 < -10 || by1 < -10 || bx0 > VB_W + 10 || by0 > VB_H + 10) continue;
				// nur die großen Straßen in der Akzentfarbe (wie im Foto), Kreis-/Gemeindestraßen kräftig dunkel
				if (k === 'haupt') linien[/^(motorway|trunk|primary)$/.test(ft.props.class) ? 'rot' : 'mittel'].push({ d, len });
				else if (k === 'haus') hausT[Math.min(TAKTE - 1, Math.floor(feld((bx0 + bx1) / 2, (by0 + by1) / 2) * TAKTE))] += d;
				else if (k === 'wasser' && ft.type === 3) wasserF += d;
				else if (k === 'gruen') gruen += d;
				else linien[k === 'wasser' ? 'fluss' : k]?.push({ d, len });
			}
		}
		// Häuser je Kachel beschnitten (sonst gerade Striche am Kachelrand); Häuser tuschen Bereich für Bereich ein (weiches Feld, nicht je Kachel → kein Schachbrett)
		if (hausT.some(Boolean)) {
			const id = 'hk' + Math.random().toString(36).slice(2, 7) + ti;
			clips.push(`<clipPath id="${id}"><rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${(ts + 0.4).toFixed(1)}" height="${(ts + 0.4).toFixed(1)}"/></clipPath>`);
			haeuser.push(`<g clip-path="url(#${id})">${hausT.map((d, i) => (d ? `<path style="--v:${(TEMPO * (1.3 + (i / TAKTE) * 1.6)).toFixed(2)}s" d="${d}"/>` : '')).join('')}</g>`);
		}
	});
	// sichtbare Teile (Kartenfläche + etwas Rand) zusammensetzen
	let skizze = '';
	for (const l of verbinden(zuegeAlle)) {
		const m = l.p!;
		let rein = false;
		for (let i = 0; i < m.length && !rein; i += 2) rein = m[i] > -10 && m[i] < VB_W + 10 && m[i + 1] > -10 && m[i + 1] < VB_H + 10;
		if (!rein || !linien[l.k!]) continue;
		const grenze = l.k === 'land' || l.k === 'region';
		// Feder: Handstrich + Bleistift-Vorzeichnung (leicht versetzt, anders gewellt); Pinsel bleibt glatt
		// große Straßen ruhiger (sonst flechten sich zweispurige Straßen ineinander)
		const zitter = l.k === 'rot' || l.k === 'mittel' ? 0.35 : 0.7;
		l.d = feder && !grenze ? hand(m, zitter) : hand(m, 0);
		linien[l.k!].push(l);
	}
	const id = Math.random().toString(36).slice(2, 8);
	const inhalt =
		`<rect class="hk-bg" x="-5" y="-5" width="${VB_W + 10}" height="${(VB_H + 10).toFixed(1)}"/>` +
		`<g class="hk-gruen"><path d="${gruen}"/></g>` +
		`<g class="hk-wasser"><path d="${wasserF}"/></g>` +
		`<g class="hk-haus">${haeuser.join('')}</g>` +
		// Startfenster je Klasse: große Straßen zuerst, aber alles überlappt stark → die Karte entsteht als Ganzes
		`<g class="hk-linien${weit ? ' weit' : ''}">` +
		zuege(linien.fluss, 'fluss', 0.15, 1.2) +
		zuege(linien.land, 'land', 0.1, 0.6) +
		zuege(linien.region, 'region', 0.3, 0.9) +
		zuege(linien.weg, 'weg', 0.9, 1.7) +
		zuege(linien.bahn, 'bahn', 0.6, 1.4) +
		zuege(linien.neben, 'neben', 0.5, 1.7) +
		zuege(linien.mittel, 'mittel', 0.25, 1.2) +
		zuege(linien.rot, 'rot', 0.1, 0.8) +
		`</g>` +
		(orte ? `<g class="hk-orte">${orte}</g>` : '');
	// Pinsel: breite Zickzack-Züge mit ausgefransten Rändern als CSS-Maske über dem GANZEN Karten-Element.
	// Früher eine SVG-Maske im Kartenbild → der Browser malte bei jedem Bild tausende Linien neu, Kachel für Kachel
	// (sichtbares Schachbrett). Jetzt ist die Karte einmal fertig gemalt; nur das kleine Maskenbild bewegt sich (SMIL).
	let maske = feder ? `--hk-maske:url("data:image/svg+xml,${encodeURIComponent(tinteMaske())}")` : '';
	if (auftritt === 'pinsel') {
		// Leichte Abwechslung: Richtung (quer von oben/unten, hoch von links/rechts) und Anzahl der Züge zufällig
		const R = Math.random;
		const hoch = R() < 0.4, umgekehrt = R() < 0.5;
		// ganzes Poster: 2–3 breite Wische (schneller fertig); runde Formen (Kreis/Bogen): 5–7 Züge
		const pinselZuege = voll ? 2 + ((R() * 2) | 0) : 5 + ((R() * 3) | 0);
		const lang = hoch ? VB_W : VB_H, quer = hoch ? VB_H : VB_W;
		const hz = lang / pinselZuege;
		const pt = (a: number, b: number) => {
			const l = umgekehrt ? lang - a : a;
			return hoch ? `${l.toFixed(0)} ${b.toFixed(0)}` : `${b.toFixed(0)} ${l.toFixed(0)}`;
		};
		let zz = `M${pt(-hz * 0.2, -80)}`;
		for (let i = 0; i < pinselZuege; i++) zz += `L${pt((i + 0.8) * hz, i % 2 ? -80 : quer + 80)}`;
		const dauer = voll ? 2.4 + R() * 0.4 : 3.5 + R() * 0.6;
		const m =
			`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${VB_H.toFixed(0)}" preserveAspectRatio="none">` +
			`<filter id="p" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${hoch ? '0.06 0.022' : '0.022 0.06'}" numOctaves="3" seed="${(R() * 99) | 0}"/>` +
			`<feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/></filter>` +
			`<path pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" filter="url(#p)" stroke="#000" fill="none" stroke-width="${(hz * 1.75).toFixed(0)}" stroke-linecap="round" stroke-linejoin="round" d="${zz}">` +
			`<animate attributeName="stroke-dashoffset" values="1;0" keyTimes="0;1" calcMode="spline" keySplines="0.4 0.1 0.45 1" begin="0.1s" dur="${dauer.toFixed(2)}s" fill="freeze"/></path>` +
			// Zum Schluss deckt eine Fläche die Lücken zwischen den Zügen → am Ende fehlt nie ein Stück Karte
			`<rect width="100%" height="100%" opacity="0"><animate attributeName="opacity" values="0;1" begin="${(dauer - 0.5).toFixed(2)}s" dur="0.7s" fill="freeze"/></rect></svg>`;
		maske = `--hk-maske:url("data:image/svg+xml,${encodeURIComponent(m)}")`;
	}
	if (auftritt === 'tinte') maske = tinteUrl(tinteEin(nach));
	const svg = `<defs>${clips.join('')}</defs>` + inhalt;
	return { svg, vb: `0 0 ${VB_W} ${VB_H.toFixed(1)}`, weit, maske, skizze: skizze ? `<path class="hk-skizze" d="${skizze}"/>` : '' };
}

// ---- Im Hintergrund rechnen (Web Worker) ----
let W: Worker | null = null;
let wId = 0;
let wKaputt = false;
const offen = new Map<number, { ok: (r: any) => void; nein: (e: any) => void }>();
/** Wie heroKarte(), aber im Web Worker → die Seite (Laufband, Scrollen, Klicks) läuft währenddessen flüssig.
 * Fällt auf den Hauptthread zurück, wenn kein Worker möglich ist. */
export function heroKarteHg(...args: Parameters<typeof heroKarte>): ReturnType<typeof heroKarte> {
	if (!wKaputt && typeof Worker !== 'undefined') {
		try {
			if (!W) {
				W = new Worker(new URL('./hero-karte-worker.ts', import.meta.url), { type: 'module' });
				W.onmessage = (e) => {
					const o = offen.get(e.data.id);
					if (!o) return;
					offen.delete(e.data.id);
					e.data.fehler ? o.nein(new Error(e.data.fehler)) : o.ok(e.data.r);
				};
				W.onerror = () => {
					// Worker lässt sich nicht starten → alles Offene direkt rechnen
					wKaputt = true;
					W?.terminate();
					W = null;
					for (const [, o] of offen) o.nein(new Error('worker'));
					offen.clear();
				};
			}
			const id = ++wId;
			return new Promise((ok, nein) => {
				offen.set(id, { ok, nein: (e) => (wKaputt ? heroKarte(...args).then(ok, nein) : nein(e)) });
				W!.postMessage({ id, args });
			});
		} catch {
			wKaputt = true;
		}
	}
	return heroKarte(...args);
}
