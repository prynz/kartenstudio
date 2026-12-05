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

export type Auftritt = 'feder' | 'pinsel';
type Strich = { d: string; r: number; len: number };
const WELLEN = 9; // so viele „Wellen“ zeichnen sich von der Mitte nach außen
const welle = (r: number) => Math.min(WELLEN - 1, Math.floor((r / 0.72) * WELLEN));

/**
 * Karte als SVG-Text (ohne äußeres <svg>-Tag).
 * feder  = Stadt baut sich auf wie gezeichnet (Tinte, Straßen Welle für Welle, Häuser wachsen)
 * pinsel = Karte wird mit breiten Pinselzügen aufgemalt
 */
export async function heroKarte(b: Grenzen, auftritt: Auftritt = 'feder'): Promise<{ svg: string; vb: string; weit: boolean }> {
	const [x0, y0] = merc(b.w, b.n);
	let [x1] = merc(b.e, b.s);
	if (x1 < x0) x1 += 1;
	const dx = x1 - x0;
	// ≈ 2–3 Kacheln quer – genug Details, wenig Daten
	const z = Math.max(3, Math.min(14, Math.round(Math.log2(2.6 / dx))));
	const tiles = await fetchTiles(b, { z });
	const sc = VB_W / dx;
	const ohneHaeuser = z < 13;
	const ohneGruen = z < 10;
	const weit = z < 9; // Land/Region: Grenzen + Städte als Punkte
	const haupt: { d: string; r: number; rot: boolean }[] = [];
	const linien: Record<string, Strich[]> = { neben: [], weg: [], bahn: [], fluss: [], land: [], region: [] };
	let wasserF = '';
	let gruen = '';
	let orte = '';
	const haeuser: string[] = [];
	const clips: string[] = [];
	tiles.forEach((t: any, ti: number) => {
		const Z = 2 ** t.z;
		const tx = (t.x / Z - x0) * sc;
		const ty = (t.y / Z - y0) * sc;
		const ts = sc / Z;
		if (tx > VB_W || ty > VB_H || tx + ts < 0 || ty + ts < 0) return;
		const hausW: string[] = Array(WELLEN).fill('');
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
				let d = '';
				let len = 0;
				let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
				for (const r of ft.rings) {
					let lx = 0, ly = 0, teil = 0;
					for (let i = 0; i < r.length; i += 2) {
						const X = (t.x / Z + r[i] * f - x0) * sc;
						const Y = (t.y / Z + r[i + 1] * f - y0) * sc;
						if (i) teil += Math.hypot(X - lx, Y - ly);
						lx = X;
						ly = Y;
						d += (i ? 'L' : 'M') + X.toFixed(1) + ' ' + Y.toFixed(1);
						if (X < bx0) bx0 = X;
						if (Y < by0) by0 = Y;
						if (X > bx1) bx1 = X;
						if (Y > by1) by1 = Y;
					}
					if (ft.type === 3) d += 'Z';
					if (teil > len) len = teil;
				}
				// nur, was die Kartenfläche berührt
				if (!d || bx1 < -10 || by1 < -10 || bx0 > VB_W + 10 || by0 > VB_H + 10) continue;
				const r = Math.hypot((bx0 + bx1) / 2 / VB_W - 0.5, (by0 + by1) / 2 / VB_H - 0.5);
				// nur die großen Straßen in der Akzentfarbe (wie im Foto), Kreis-/Gemeindestraßen kräftig dunkel
				if (k === 'haupt') haupt.push({ d, r, rot: /^(motorway|trunk|primary)$/.test(ft.props.class) });
				else if (k === 'haus') hausW[welle(r)] += d;
				else if (k === 'wasser' && ft.type === 3) wasserF += d;
				else if (k === 'gruen') gruen += d;
				else linien[k === 'wasser' ? 'fluss' : k]?.push({ d, r, len });
			}
		}
		// Häuser je Kachel beschnitten (sonst gerade Striche am Kachelrand), je Welle ein Pfad → wachsen von innen nach außen
		if (hausW.some(Boolean)) {
			const id = 'hk' + Math.random().toString(36).slice(2, 7) + ti;
			clips.push(`<clipPath id="${id}"><rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${(ts + 0.4).toFixed(1)}" height="${(ts + 0.4).toFixed(1)}"/></clipPath>`);
			haeuser.push(`<g clip-path="url(#${id})">${hausW.map((d, w) => (d ? `<path style="--v:${(1.2 + w * 0.45).toFixed(2)}s" d="${d}"/>` : '')).join('')}</g>`);
		}
	});
	// Linien je Klasse und Welle zu einem Pfad: jede Straße wächst von ihrem Anfang aus (Strichmuster beginnt je Teilstück neu),
	// mit gleichem „Federtempo“ – kurze Gassen sind schnell fertig, lange Straßen ziehen sich
	const wellen = (k: string, v0: number) => {
		const W: Strich[][] = Array.from({ length: WELLEN }, () => []);
		for (const l of linien[k]) W[welle(l.r)].push(l);
		return W.map((g, w) => {
			if (!g.length) return '';
			const lang = Math.ceil(Math.max(...g.map((l) => l.len)) + 2);
			return `<path class="hk-${k}" style="--v:${(v0 + w * 0.42).toFixed(2)}s;--d:${lang};--t:${Math.min(4, Math.max(0.8, lang / 380)).toFixed(2)}s" d="${g.map((l) => l.d).join('')}"/>`;
		}).join('');
	};
	// Hauptstraßen einzeln von der Mitte nach außen (höchstens 220, Rest in einem Pfad)
	haupt.sort((a, c) => a.r - c.r);
	const einzeln = haupt.slice(0, 220);
	const rest = (rot: boolean) => haupt.slice(220).filter((h) => h.rot === rot).map((h) => h.d).join('');
	const rMax = Math.max(0.3, ...einzeln.map((h) => h.r));
	const hauptSvg = einzeln.map((h) => `<path pathLength="1"${h.rot ? ' class="rot"' : ''} style="--v:${(0.2 + (h.r / rMax) * 2.8).toFixed(2)}s" d="${h.d}"/>`).join('');
	const id = Math.random().toString(36).slice(2, 8);
	const inhalt =
		`<rect class="hk-bg" x="-5" y="-5" width="${VB_W + 10}" height="${(VB_H + 10).toFixed(1)}"/>` +
		`<g class="hk-gruen"><path d="${gruen}"/></g>` +
		`<g class="hk-wasser"><path d="${wasserF}"/></g>` +
		`<g class="hk-zeichnung"${auftritt === 'feder' ? ` filter="url(#z${id})"` : ''}>` +
		`<g class="hk-haus">${haeuser.join('')}</g>` +
		`<g class="hk-linien">${wellen('fluss', 0.2)}${wellen('weg', 1.6)}${wellen('bahn', 1.1)}${wellen('neben', 0.9)}${wellen('region', 0.3)}${wellen('land', 0.1)}</g>` +
		`<path class="hk-mittel-rest" d="${rest(false)}"/>` +
		`<path class="hk-haupt-rest" d="${rest(true)}"/>` +
		`<g class="hk-haupt${weit ? ' weit' : ''}">${hauptSvg}</g>` +
		`</g>` +
		(orte ? `<g class="hk-orte">${orte}</g>` : '');
	// Feder: leichtes Zittern wie von Hand, das sich beim Zeichnen beruhigt
	const zittern =
		`<filter id="z${id}" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="1" seed="${(Math.random() * 99) | 0}"/>` +
		`<feDisplacementMap in="SourceGraphic" scale="0"><animate attributeName="scale" values="7;3.5;0" keyTimes="0;0.6;1" dur="5.5s" fill="freeze"/></feDisplacementMap></filter>`;
	// Pinsel: breite Zickzack-Züge mit ausgefransten Rändern als Maske
	const zuege = 6;
	const hz = VB_H / zuege;
	let zz = `M-80 ${(-hz * 0.2).toFixed(0)}`;
	for (let i = 0; i < zuege; i++) zz += `L${i % 2 ? -80 : VB_W + 80} ${((i + 0.8) * hz).toFixed(0)}`;
	const pinsel =
		`<filter id="p${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.022 0.06" numOctaves="3" seed="${(Math.random() * 99) | 0}"/>` +
		`<feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/></filter>` +
		`<mask id="m${id}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="${VB_W + 200}" height="${(VB_H + 200).toFixed(0)}"><path class="hk-pinselzug" pathLength="1" filter="url(#p${id})" stroke="white" fill="none" stroke-width="${(hz * 1.55).toFixed(0)}" stroke-linecap="round" stroke-linejoin="round" d="${zz}"/></mask>`;
	const svg =
		`<defs>${clips.join('')}${auftritt === 'feder' ? zittern : pinsel}</defs>` +
		(auftritt === 'pinsel' ? `<g mask="url(#m${id})">${inhalt}</g>` : inhalt);
	return { svg, vb: `0 0 ${VB_W} ${VB_H.toFixed(1)}`, weit };
}
