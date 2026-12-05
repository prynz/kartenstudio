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

type Teile = { haupt: { d: string; r: number; rot: boolean }[]; neben: string; weg: string; bahn: string; wasserF: string; wasserL: string; gruen: string; haus: string[]; land: string; region: string; orte: string };

/** Karte als SVG-Text (ohne äußeres <svg>-Tag) */
export async function heroKarte(b: Grenzen): Promise<{ svg: string; vb: string; weit: boolean }> {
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
	const T: Teile = { haupt: [], neben: '', weg: '', bahn: '', wasserF: '', wasserL: '', gruen: '', haus: [], land: '', region: '', orte: '' };
	const clips: string[] = [];
	tiles.forEach((t: any, ti: number) => {
		const Z = 2 ** t.z;
		const tx = (t.x / Z - x0) * sc;
		const ty = (t.y / Z - y0) * sc;
		const ts = sc / Z;
		if (tx > VB_W || ty > VB_H || tx + ts < 0 || ty + ts < 0) return;
		let hausT = '';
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
					if (X > 8 && Y > 8 && X < VB_W - 8 && Y < VB_H - 8) T.orte += `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${ft.props.capital == 2 ? 6 : 4}"/>`;
					continue;
				}
				if (lname === 'boundary') {
					if (ft.type !== 2 || +ft.props.maritime === 1 || +ft.props.disputed === 1) continue;
					const lvl = +ft.props.admin_level;
					k = lvl <= 2 ? 'land' : lvl <= 4 && weit ? 'region' : null;
				} else k = classifyTile(lname, ft.props, ft.type);
				if (!k || (k === 'haus' && ohneHaeuser) || (k === 'gruen' && ohneGruen)) continue;
				let d = '';
				let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
				for (const r of ft.rings) {
					for (let i = 0; i < r.length; i += 2) {
						const X = (t.x / Z + r[i] * f - x0) * sc;
						const Y = (t.y / Z + r[i + 1] * f - y0) * sc;
						d += (i ? 'L' : 'M') + X.toFixed(1) + ' ' + Y.toFixed(1);
						if (X < bx0) bx0 = X;
						if (Y < by0) by0 = Y;
						if (X > bx1) bx1 = X;
						if (Y > by1) by1 = Y;
					}
					if (ft.type === 3) d += 'Z';
				}
				// nur, was die Kartenfläche berührt
				if (!d || bx1 < -10 || by1 < -10 || bx0 > VB_W + 10 || by0 > VB_H + 10) continue;
				if (k === 'haupt') {
					const r = Math.hypot((bx0 + bx1) / 2 / VB_W - 0.5, (by0 + by1) / 2 / VB_H - 0.5);
					// nur die großen Straßen in der Akzentfarbe (wie im Foto), Kreis-/Gemeindestraßen kräftig dunkel
					T.haupt.push({ d, r, rot: /^(motorway|trunk|primary)$/.test(ft.props.class) });
				} else if (k === 'haus') hausT += d;
				else if (k === 'wasser') ft.type === 3 ? (T.wasserF += d) : (T.wasserL += d);
				else if (k === 'neben') T.neben += d;
				else if (k === 'weg') T.weg += d;
				else if (k === 'bahn') T.bahn += d;
				else if (k === 'gruen') T.gruen += d;
				else if (k === 'land') T.land += d;
				else if (k === 'region') T.region += d;
			}
		}
		if (hausT) {
			// Häuser werden am Kachelrand abgeschnitten – ohne Beschnitt sähe man dort gerade Striche
			const id = 'hk' + Math.random().toString(36).slice(2, 7) + ti;
			clips.push(`<clipPath id="${id}"><rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${(ts + 0.4).toFixed(1)}" height="${(ts + 0.4).toFixed(1)}"/></clipPath>`);
			T.haus.push(`<path clip-path="url(#${id})" d="${hausT}"/>`);
		}
	});
	// Hauptstraßen von der Mitte nach außen zeichnen (höchstens 220 einzelne Linien, Rest in einem Pfad)
	T.haupt.sort((a, c) => a.r - c.r);
	const einzeln = T.haupt.slice(0, 220);
	const rest = (rot: boolean) => T.haupt.slice(220).filter((h) => h.rot === rot).map((h) => h.d).join('');
	const rMax = Math.max(0.3, ...einzeln.map((h) => h.r));
	const haupt = einzeln.map((h) => `<path pathLength="1"${h.rot ? ' class="rot"' : ''} style="--v:${(0.35 + (h.r / rMax) * 0.9).toFixed(2)}s" d="${h.d}"/>`).join('');
	const svg =
		`<defs>${clips.join('')}</defs>` +
		`<rect class="hk-bg" x="-5" y="-5" width="${VB_W + 10}" height="${(VB_H + 10).toFixed(1)}"/>` +
		`<g class="hk-gruen"><path d="${T.gruen}"/></g>` +
		`<g class="hk-wasser"><path d="${T.wasserF}"/><path class="l" d="${T.wasserL}"/></g>` +
		`<g class="hk-auf">` +
		`<g class="hk-haus">${T.haus.join('')}</g>` +
		`<path class="hk-weg" d="${T.weg}"/>` +
		`<path class="hk-bahn" d="${T.bahn}"/>` +
		`<path class="hk-neben" d="${T.neben}"/>` +
		`<path class="hk-mittel-rest" d="${rest(false)}"/>` +
		`<path class="hk-haupt-rest" d="${rest(true)}"/>` +
		(T.region ? `<path class="hk-region" d="${T.region}"/>` : '') +
		(T.land ? `<path class="hk-land" d="${T.land}"/>` : '') +
		`</g>` +
		`<g class="hk-haupt${weit ? ' weit' : ''}">${haupt}</g>` +
		(T.orte ? `<g class="hk-orte">${T.orte}</g>` : '');
	return { svg, vb: `0 0 ${VB_W} ${VB_H.toFixed(1)}`, weit };
}
