// Bereich „Text“ im neuen Editor: Text-Layouts (wo der Text im Poster steht).
// Jedes Layout ist ein Design aus themen/designs.js mit `nurNeu` – die Karte bleibt gleich, nur Text und Rand ändern sich.
import { app as appUntyped } from './app.js';
import { $ } from './basis.js';
import { change } from './zustand.js';
import { layoutFuer, textLayoutSetzen } from './neu.js';
import './textlayout.css';
import { initAuslauf, auslaufSync } from './auslauf.js';
import { initLaufFelder, laufFelderSync } from './lauf-felder.js';

/** @type {any} */
const app = appUntyped;

/**
 * Layouts mit kleiner Skizze: Karte = graue Fläche, Text = dunkle Balken.
 * k = Design-Schlüssel, karte = [x, y, b, h] der Kartenfläche, text = Balken [x, y, b, h]
 * @type {{k: string, name: string, karte: number[], text: number[][], schein?: string, route?: boolean}[]}
 */
export const TEXT_LAYOUTS = [
	{ k: 'stadtplan', name: 'Darunter', karte: [3, 3, 24, 26], text: [[8, 32, 14, 2.6], [11, 35.6, 8, 1.4]] },
	{ k: 'tl-darueber', name: 'Darüber', karte: [3, 11, 24, 26], text: [[8, 3.6, 14, 2.6], [11, 7.2, 8, 1.4]] },
	{ k: 'tl-karte', name: 'Auf der Karte', karte: [0, 0, 30, 40], text: [[7, 31, 16, 2.6], [10, 34.6, 10, 1.4]], schein: 'unten' },
	{ k: 'tl-linien', name: 'Mit Linien', karte: [0, 0, 30, 40], text: [[6.5, 30.5, 17, 3], [11.5, 35, 7, 1.3], [5, 35.4, 5, 0.5], [20, 35.4, 5, 0.5]], schein: 'voll' },
	{ k: 'tl-strich', name: 'Mit Strich', karte: [0, 0, 30, 40], text: [[7, 30, 16, 3], [12, 34, 6, 0.35], [11, 35.2, 8, 1.2], [10, 37.2, 10, 0.8]], schein: 'unten' },
	{ k: 'tl-balken', name: 'Mit Balken', karte: [1.5, 1.5, 27, 28], text: [[1.5, 29.5, 27, 0.9], [1.5, 32.6, 12, 2.2], [1.5, 35.8, 8, 1], [1.5, 37.6, 10, 0.8]] },
	{ k: 'tl-oben', name: 'Oben auf der Karte', karte: [0, 0, 30, 40], text: [[7, 4, 16, 2.6], [10, 7.6, 10, 1.4]], schein: 'oben' },
	{ k: 'tl-ecke-or', name: 'Ecke oben rechts', karte: [0, 0, 30, 40], text: [[12, 3.5, 15, 4.2], [18, 9, 9, 1.4]], schein: 'or' },
	{ k: 'tl-ecke-ol', name: 'Ecke oben links', karte: [0, 0, 30, 40], text: [[3, 3.5, 15, 4.2], [3, 9, 9, 1.4]], schein: 'ol' },
	{ k: 'tl-ecke-ul', name: 'Ecke unten links', karte: [0, 0, 30, 40], text: [[3, 30.5, 14, 3.8], [3, 35.4, 9, 1.4]], schein: 'ul' },
	{ k: 'tl-lauf', name: 'Lauf: Zahlen unten', karte: [3, 8, 24, 24], text: [[3, 2.6, 15, 2.4], [3, 5.6, 7, 1], [3, 33, 24, 0.7], [3, 34.8, 10, 1.6], [3, 37.4, 5, 1], [12.5, 37.4, 5, 1], [22, 37.4, 5, 1]], route: true },
	{ k: 'tl-lauf-zeit', name: 'Lauf: große Zeit', karte: [3, 3, 24, 26], text: [[3, 32, 9, 1.8], [3, 34.8, 7, 1.2], [3, 36.8, 5, 0.8], [15, 31.6, 12, 4.4], [18, 37, 9, 0.8]], route: true },
	{ k: 'tl-bauplan', name: 'Bauplan', karte: [4, 10, 22, 27], text: [[7, 3, 16, 3], [10, 6.8, 10, 1.2], [4, 8.6, 22, 0.3], [2.6, 10, 0.3, 27], [5, 32, 7, 3.4]] }
];

/** Skizze eines Layouts @param {typeof TEXT_LAYOUTS[number]} L */
function skizze(L) {
	const [x, y, w, h] = L.karte;
	// angedeutete Straßen in der Kartenfläche
	const str = `<path d="M${x} ${y + h * 0.3}L${x + w} ${y + h * 0.55}M${x + w * 0.35} ${y}L${x + w * 0.6} ${y + h}M${x} ${y + h * 0.8}L${x + w * 0.7} ${y + h * 0.15}" class="tl-str"/>`;
	const schein = {
		unten: '<rect x="0" y="24" width="30" height="16" fill="url(#tlU)"/>',
		voll: '<rect x="0" y="20" width="30" height="20" fill="url(#tlU)"/><rect x="0" y="29" width="30" height="11" class="tl-papier"/>',
		oben: '<rect x="0" y="0" width="30" height="16" fill="url(#tlO)"/>',
		or: '<circle cx="30" cy="0" r="20" fill="url(#tlR)"/>',
		ol: '<circle cx="0" cy="0" r="20" fill="url(#tlR)"/>',
		ul: '<circle cx="0" cy="40" r="20" fill="url(#tlR)"/>'
	}[L.schein || ''] || '';
	// Lauf-Layouts: rote Route in der Skizze
	const route = L.route ? `<path d="M${x + w * 0.2} ${y + h * 0.75}L${x + w * 0.35} ${y + h * 0.35}L${x + w * 0.6} ${y + h * 0.45}L${x + w * 0.78} ${y + h * 0.2}" class="tl-route"/>` : '';
	return `<svg viewBox="0 0 30 40" aria-hidden="true"><rect class="tl-papier" width="30" height="40" rx="1"/><rect class="tl-karte" x="${x}" y="${y}" width="${w}" height="${h}"/>${str}${route}${schein}${L.text.map(([a, b, c, d]) => `<rect class="tl-text" x="${a}" y="${b}" width="${c}" height="${d}" rx=".5"/>`).join('')}</svg>`;
}

/** Bedienung verbinden @param {(fn: () => void) => void} smooth */
export function initTextLayout(smooth) {
	const box = $('wzLayout');
	if (!box) return;
	box.innerHTML =
		'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
		'<linearGradient id="tlU" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="tl-s0"/><stop offset="1" class="tl-s1"/></linearGradient>' +
		'<linearGradient id="tlO" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="tl-s0"/><stop offset="1" class="tl-s1"/></linearGradient>' +
		'<radialGradient id="tlR"><stop offset="0" class="tl-s1"/><stop offset="1" class="tl-s0"/></radialGradient></defs></svg>' +
		TEXT_LAYOUTS.map((L) => `<button type="button" class="tl-karte-knopf" role="radio" aria-checked="false" data-tl="${L.k}" title="${L.name}">${skizze(L)}<span>${L.name}</span></button>`).join('');
	box.querySelectorAll('[data-tl]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = () => {
			const k = /** @type {string} */ (el.dataset.tl);
			if (!app.S || layoutFuer(app.S) === k) return;
			box.querySelectorAll('[data-tl]').forEach((x) => x.classList.toggle('on', x === el));
			smooth(() => change(() => textLayoutSetzen(app.S, k)));
		};
	});
	initAuslauf();
	initLaufFelder();
}

/** Auswahl mit dem Zustand abgleichen */
export function syncTextLayout() {
	auslaufSync();
	laufFelderSync();
	const S = app.S;
	const box = $('wzLayout');
	if (!S || !box) return;
	const akt = layoutFuer(S);
	box.querySelectorAll('[data-tl]').forEach((b) => {
		const on = /** @type {HTMLElement} */ (b).dataset.tl === akt;
		b.classList.toggle('on', on);
		b.setAttribute('aria-checked', String(on));
	});
}
