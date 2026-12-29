// Eingabefelder für Lauf-Poster (Bereich Text, unter der Layout-Auswahl): Läufer:in, Zielzeit, Startnummer, Strecke.
// Nur sichtbar bei den Layouts „Lauf: …“ (lay.lauf). Zustand S.lauf, gezeichnet in themen/lauf.js.
import { app as appUntyped } from './app.js';
import { $ } from './basis.js';
import { begin, commit } from './zustand.js';
import { render } from './zeichnen.js';
import { layoutFuer } from './neu.js';
import { DESIGNS } from '../themen/designs.js';
import { laufKm } from '../themen/lauf.js';

/** @type {any} */
const app = appUntyped;

const FELDER = [
	{ k: 'laeufer', name: 'Läufer:in', ph: 'z. B. Anna Weber', max: 40, breit: true },
	{ k: 'zeit', name: 'Zielzeit', ph: 'z. B. 3:27:41', max: 12 },
	{ k: 'nr', name: 'Startnummer', ph: 'z. B. 1338', max: 10 },
	{ k: 'km', name: 'Strecke', ph: '', max: 14, breit: true }
];

export function initLaufFelder() {
	const box = $('wzLayoutBox');
	if (!box || $('lfBox')) return;
	const el = document.createElement('div');
	el.className = 'lf-box';
	el.id = 'lfBox';
	el.hidden = true;
	el.innerHTML = `<div class="lf-titel">Angaben zum Lauf</div>
<div class="lf-raster">${FELDER.map((f) => `<label${f.breit ? ' class="lf-breit"' : ''}>${f.name}<input type="text" class="inp" data-lf="${f.k}" maxlength="${f.max}" placeholder="${f.ph}" autocomplete="off"></label>`).join('')}</div>
<p class="lf-tipp" data-lf-tipp></p>`;
	box.appendChild(el);
	el.querySelectorAll('[data-lf]').forEach((i) => {
		const inp = /** @type {HTMLInputElement} */ (i);
		inp.addEventListener('focus', () => begin());
		inp.addEventListener('input', () => {
			if (!app.S) return;
			app.S.lauf = { ...(app.S.lauf || {}), [/** @type {string} */ (inp.dataset.lf)]: inp.value.slice(0, 40) };
			render();
		});
		inp.addEventListener('change', () => commit());
	});
	el.addEventListener('click', (e) => {
		const b = /** @type {HTMLElement} */ (e.target).closest('[data-lf-route]');
		if (b && /** @type {any} */ (window).__bereich) /** @type {any} */ (window).__bereich('route');
	});
}

export function laufFelderSync() {
	const el = $('lfBox');
	const S = app.S;
	if (!el || !S) return;
	const D = DESIGNS[layoutFuer(S)];
	const an = !!(D && D.lay && D.lay.lauf);
	el.hidden = !an;
	if (!an) return;
	const L = S.lauf || {};
	el.querySelectorAll('[data-lf]').forEach((i) => {
		const inp = /** @type {HTMLInputElement} */ (i);
		const k = /** @type {string} */ (inp.dataset.lf);
		if (document.activeElement !== inp) inp.value = L[k] || '';
		if (k === 'km') inp.placeholder = S.route && S.route.km ? `${laufKm({ ...S, lauf: {} })} (aus der Route)` : 'z. B. 21,1 km';
	});
	const tipp = /** @type {HTMLElement} */ (el.querySelector('[data-lf-tipp]'));
	const route = S.route && S.route.pts && S.route.pts.length > 1;
	tipp.innerHTML = route
		? 'Strecke kommt aus deiner Route. Mit einer GPS-Datei mit Zeiten (z. B. Strava, Garmin) wird auch die Zielzeit eingetragen.'
		: 'Noch keine Route? <button type="button" data-lf-route>Route laden oder zeichnen</button> – Strecke und Zeit werden dann übernommen.';
}
