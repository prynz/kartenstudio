// Lauf-Poster: Angaben zum Lauf (Läufer:in, Zeit, Startnummer, Strecke) als Zahlenleiste unter der Karte
// (Layout „Lauf: Zahlen unten“, lay.lauf = 'leiste') oder als große Zielzeit rechts (lay.lauf = 'zeit').
// Zustand S.lauf = { laeufer, zeit, nr, km } – alles freie Texte (in entwurf.js als frei erlaubt, hier maskiert).
import { app as appUntyped } from '../editor/app.js';
import { CAP, MW, esc } from '../editor/basis.js';

/** @type {any} */
const app = appUntyped;

/** Strecke als Text: eigene Angabe oder Länge der Route */
export function laufKm(S = app.S) {
	const L = S.lauf || {};
	if (L.km && String(L.km).trim()) {
		const t = String(L.km).trim();
		return /km|mi|m$/i.test(t) ? t : t + ' km';
	}
	const km = S.route && S.route.km;
	return km ? `${(+km).toFixed(km >= 100 ? 0 : km >= 1 ? 1 : 2).replace('.', ',')} km` : '';
}

/** Zeit „3:27:41“ / „47:12“ → Sekunden (oder 0) @param {string} z */
function sekunden(z) {
	const t = String(z || '').trim().split(':').map(Number);
	if (!t.length || t.some((n) => !Number.isFinite(n))) return 0;
	return t.reduce((s, n) => s * 60 + n, 0);
}

/** Durchschnitt pro Kilometer, z. B. „5:12 /km“ */
export function laufPace(S = app.S) {
	const s = sekunden((S.lauf || {}).zeit);
	const km = parseFloat(laufKm(S).replace(',', '.'));
	if (!s || !km || /mi/i.test(laufKm(S))) return '';
	const p = Math.round(s / km);
	return `${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')} /km`;
}

/** Felder der Zahlenleiste (nur gefüllte) */
function felder(S = app.S) {
	const L = S.lauf || {};
	const f = [];
	const km = laufKm(S);
	if (km) f.push(km);
	if (L.zeit) f.push(String(L.zeit));
	if (L.nr) f.push(String(L.nr).startsWith('#') ? String(L.nr) : '#' + L.nr);
	else {
		const p = laufPace(S);
		if (p) f.push(p);
	}
	return f;
}

const NAME = 34, // Läufer:in (Leiste)
	ZAHL = 22, // Zahlen der Leiste
	ZEIT = 128, // große Zielzeit
	KLEIN = 21; // Zeile unter der Zielzeit

/** Platzbedarf für geo(): Höhe der Leiste bzw. Mindesthöhe des Textblocks */
export function laufMasse(S = app.S, /** @type {any} */ L) {
	if (L.lauf === 'leiste') {
		const name = (S.lauf || {}).laeufer ? NAME * CAP.SgXB + 34 : 0;
		const zahlen = felder(S).length ? ZAHL * CAP.SgMD + 34 : 0;
		return { leiste: 6 + 30 + name + zahlen };
	}
	if (L.lauf === 'zeit') {
		const Lf = S.lauf || {};
		if (!Lf.zeit) return { block: 0 };
		return { block: (Lf.laeufer ? KLEIN * CAP.SgMD + 22 : 0) + ZEIT * CAP.SgMD + 30 + KLEIN * CAP.SgMD };
	}
	return {};
}

/** Lauf-Teile ins Poster zeichnen @param {any} g Ergebnis von geo() */
export function laufSVG(g) {
	const S = app.S,
		L = g.L;
	if (!L.lauf || S.motif !== 'karte' && S.motif) return '';
	const Lf = S.lauf || {};
	const ink = S.title.color,
		grau = S.sub.color;
	let o = '<g id="lauf">';
	if (L.lauf === 'leiste') {
		let y = g.footY;
		o += `<rect class="lauf-balken" x="${g.mx.toFixed(2)}" y="${y.toFixed(2)}" width="${MW}" height="6" fill="${ink}"/>`;
		y += 6 + 30;
		if (Lf.laeufer) {
			y += NAME * CAP.SgXB;
			o += `<text class="fo-f" x="${g.mx.toFixed(2)}" y="${y.toFixed(2)}" font-family="SgXB" font-size="${NAME}" letter-spacing="3" fill="${ink}">${esc(String(Lf.laeufer).toUpperCase())}</text>`;
			y += 34;
		}
		const f = felder(S);
		if (f.length) {
			y += ZAHL * CAP.SgMD;
			// gleichmäßig über die Breite: erstes links, letztes rechts, dazwischen verteilt
			const n = f.length;
			o += `<line x1="${g.mx.toFixed(2)}" x2="${(g.mx + MW).toFixed(2)}" y1="${(y - ZAHL * CAP.SgMD - 17).toFixed(2)}" y2="${(y - ZAHL * CAP.SgMD - 17).toFixed(2)}" stroke="${ink}" stroke-opacity=".25" stroke-width="1.2"/>`;
			f.forEach((t, i) => {
				const x = n === 1 ? g.mx : g.mx + (MW * i) / (n - 1);
				const anker = n === 1 || i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
				o += `<text class="fo-f" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${anker}" font-family="SgMD" font-size="${ZAHL}" letter-spacing="1.5" fill="${ink}">${esc(t)}</text>`;
			});
		}
	} else if (L.lauf === 'zeit' && Lf.zeit) {
		const x = g.mx + MW;
		let y = g.top;
		if (Lf.laeufer) {
			y += KLEIN * CAP.SgMD;
			o += `<text class="fo-f" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="end" font-family="SgMD" font-size="${KLEIN}" letter-spacing="2" fill="${grau}">${esc(String(Lf.laeufer))}</text>`;
			y += 22;
		}
		y += ZEIT * CAP.SgMD;
		o += `<text class="fo-f lauf-zeit" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="end" font-family="SgMD" font-size="${ZEIT}" letter-spacing="-2" fill="${ink}">${esc(String(Lf.zeit))}</text>`;
		y += 30 + KLEIN * CAP.SgMD;
		const teile = [laufKm(S), laufPace(S) ? 'Ø ' + laufPace(S) : '', Lf.nr ? (String(Lf.nr).startsWith('#') ? String(Lf.nr) : '#' + Lf.nr) : ''].filter(Boolean);
		if (teile.length) o += `<text class="fo-f" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="end" font-family="SgMD" font-size="${KLEIN}" letter-spacing="1" fill="${grau}">${esc(teile.join('  ·  '))}</text>`;
	}
	return o + '</g>';
}
