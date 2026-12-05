// Hero der Startseite: echte Karte des eingetippten Orts für das Poster im Raumfoto.
// Holt die Vektorkacheln (gleiche Quelle wie der Editor) und baut daraus ein leichtes SVG,
// das sich per CSS „selbst zeichnet“ (Hauptstraßen als Linie, Rest wird von der Mitte aus aufgedeckt).
// @ts-ignore – JS-Modul ohne Typen
import { fetchTiles, classifyTile } from '../karte/kacheln.js';

/** Seitenverhältnis (Breite/Höhe) der Kartenfläche auf dem Papier im Foto (gemessen am 2048-px-Original) */
export const SEITE = 790 / 902;
const VB_W = 1000;
const VB_H = VB_W / SEITE;

const merc = (lon: number, lat: number) => {
	const s = Math.sin((lat * Math.PI) / 180);
	return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};

/**
 * Wie viele Meter breit soll der Ausschnitt sein? null = zu groß für eine Stadtkarte (Land, Bundesland …).
 * Photon liefert `extent` = [W, N, O, S] bei Flächen.
 */
export function breiteFuer(p: any, lat: number): number | null {
	const v = String(p.osm_value || '');
	const typ = String(p.type || '');
	if (/^(country|state|region|province|continent|county|district)$/.test(v) || /^(country|state|county|district)$/.test(typ)) return null;
	if (Array.isArray(p.extent) && p.extent.length === 4) {
		const m = Math.abs(p.extent[2] - p.extent[0]) * 111320 * Math.cos((lat * Math.PI) / 180);
		if (m > 60000) return null;
		if (m > 300) return Math.min(4500, Math.max(900, m * 0.85));
	}
	if (v === 'city') return 4200;
	if (v === 'town') return 2600;
	if (/^(village|suburb|quarter|borough)$/.test(v)) return 1500;
	if (/^(hamlet|neighbourhood|isolated_dwelling|farm|locality)$/.test(v)) return 1000;
	return 1100; // Straße, Adresse, Sehenswürdigkeit
}

type Teile = { haupt: { d: string; r: number; rot: boolean }[]; neben: string; weg: string; bahn: string; wasserF: string; wasserL: string; gruen: string; haus: string[] };

/** Karte als SVG-Text (ohne äußeres <svg>-Tag) */
export async function heroKarte(lon: number, lat: number, W: number): Promise<{ svg: string; vb: string }> {
	const H = W / SEITE;
	const dLon = W / (111320 * Math.cos((lat * Math.PI) / 180)) / 2;
	const dLat = H / 110574 / 2;
	const b = { w: lon - dLon, e: lon + dLon, n: lat + dLat, s: lat - dLat };
	const tiles = await fetchTiles(b, { z: W > 2200 ? 13 : 14 });
	const [x0, y0] = merc(b.w, b.n);
	const [x1] = merc(b.e, b.s);
	const sc = VB_W / (x1 - x0);
	const ohneHaeuser = W > 2800;
	const T: Teile = { haupt: [], neben: '', weg: '', bahn: '', wasserF: '', wasserL: '', gruen: '', haus: [] };
	const clips: string[] = [];
	tiles.forEach((t: any, ti: number) => {
		const Z = 2 ** t.z;
		const tx = (t.x / Z - x0) * sc;
		const ty = (t.y / Z - y0) * sc;
		const ts = sc / Z;
		if (tx > VB_W || ty > VB_H || tx + ts < 0 || ty + ts < 0) return;
		let hausT = '';
		for (const [lname, L] of Object.entries<any>(t.layers || {})) {
			if (lname === 'place') continue;
			const f = 1 / (L.ext * Z);
			for (const ft of L.features) {
				const k = classifyTile(lname, ft.props, ft.type);
				if (!k || (k === 'haus' && ohneHaeuser)) continue;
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
					// nur die großen Straßen rot (wie im Foto), Kreis-/Gemeindestraßen kräftig dunkel
					T.haupt.push({ d, r, rot: /^(motorway|trunk|primary)$/.test(ft.props.class) });
				} else if (k === 'haus') hausT += d;
				else if (k === 'wasser') ft.type === 3 ? (T.wasserF += d) : (T.wasserL += d);
				else if (k === 'neben') T.neben += d;
				else if (k === 'weg') T.weg += d;
				else if (k === 'bahn') T.bahn += d;
				else if (k === 'gruen') T.gruen += d;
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
		`<g class="hk-gruen"><path d="${T.gruen}"/></g>` +
		`<g class="hk-wasser"><path d="${T.wasserF}"/><path class="l" d="${T.wasserL}"/></g>` +
		`<g class="hk-auf">` +
		`<g class="hk-haus">${T.haus.join('')}</g>` +
		`<path class="hk-weg" d="${T.weg}"/>` +
		`<path class="hk-bahn" d="${T.bahn}"/>` +
		`<path class="hk-neben" d="${T.neben}"/>` +
		`<path class="hk-mittel-rest" d="${rest(false)}"/>` +
		`<path class="hk-haupt-rest" d="${rest(true)}"/>` +
		`</g>` +
		`<g class="hk-haupt">${haupt}</g>`;
	return { svg, vb: `0 0 ${VB_W} ${VB_H.toFixed(1)}` };
}
