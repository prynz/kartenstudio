// Set „Unsere Orte“: das aktuelle Poster + bis zu 2 weitere eigene Entwürfe (aus „Meine Poster“) im
// gleichen Produkt und Format, z. B. kennengelernt · geheiratet · zu Hause. Wandansicht zeigt alle
// nebeneinander, der Warenkorb bekommt sie als Set (Set-Rabatt).
import { app as appUntyped } from './app.js';
import { entwuerfe } from './meine.js';

/** @type {any} */
const app = appUntyped;
export const ORTE_MAX = 2;

/** Gewählte weitere Entwürfe (nur noch vorhandene, nicht das aktuelle Poster) @param {any} [S] */
export function orteAuswahl(S = app.S) {
	const o = S && S.ortSet;
	if (!o || !o.an || !Array.isArray(o.ids) || !app.DATA || (S.motif && S.motif !== 'karte')) return [];
	const alle = entwuerfe();
	return o.ids
		.filter((/** @type {string} */ id) => id !== app.entwurfId)
		.map((/** @type {string} */ id) => alle.find((e) => e.id === id))
		.filter(Boolean)
		.slice(0, ORTE_MAX);
}

/** Andere Entwürfe, die man dazunehmen kann */
export function orteKandidaten() {
	return entwuerfe().filter((e) => e.id !== app.entwurfId && e.d && e.d.S && (!e.d.S.motif || e.d.S.motif === 'karte'));
}

/** Platzhalter-Bild (Name auf Papierfarbe), wenn ein Entwurf noch kein Vorschaubild hat @param {{name: string, farbe?: string}} e */
export function platzhalterBild(e) {
	const c = document.createElement('canvas');
	c.width = 300;
	c.height = 400;
	const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	x.fillStyle = e.farbe || '#ffffff';
	x.fillRect(0, 0, 300, 400);
	x.strokeStyle = 'rgba(0,0,0,.12)';
	x.lineWidth = 1;
	for (let i = 0; i < 9; i++) {
		x.beginPath();
		x.moveTo(20 + i * 30, 20);
		x.quadraticCurveTo(160, 160, 280 - i * 25, 300);
		x.stroke();
	}
	x.fillStyle = '#1d2420';
	x.font = '600 20px Inter, system-ui, sans-serif';
	x.textAlign = 'center';
	x.fillText(String(e.name).slice(0, 22), 150, 352);
	return c.toDataURL('image/jpeg', 0.8);
}
