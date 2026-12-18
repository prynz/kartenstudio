// Text-Layouts „Auf der Karte“, „Mit Linien“, „Oben“, „Ecke …“: Die Karte läuft zum Text hin weich in eine Farbe aus.
// Hier wählt man die Farbe (Papier, Land, Wasser, Grün, Straßen, Schrift, eigene oder ganz aus), die Länge und die Stärke.
// Zustand: S.auslauf = { farbe, eigen, laenge, staerke } – fehlt er, gilt die Papierfarbe (bzw. die Farbe des Designs).
import { app as appUntyped } from './app.js';
import { $ } from './basis.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { kartenFarben } from '../karte/live-stile.js';
import { lum } from '../themen/designs.js';
import { textStilAnwenden } from './neu.js';
import './auslauf.css';

/** @type {any} */
const app = appUntyped;

const FARBE = /^#[0-9a-f]{6}$/i;
/** Auswahl in dieser Reihenfolge; `von` liefert die Farbe aus Zustand + Kartenfarben */
const FARBEN = [
	{ k: 'papier', name: 'Papier', von: (/** @type {any} */ S) => papierVon(S) },
	{ k: 'land', name: 'Land', von: (/** @type {any} */ S, /** @type {any} */ F) => F && F.bg },
	{ k: 'wasser', name: 'Wasser', von: (/** @type {any} */ S, /** @type {any} */ F) => F && F.wasser },
	{ k: 'gruen', name: 'Grün', von: (/** @type {any} */ S, /** @type {any} */ F) => F && F.gruen },
	{ k: 'strassen', name: 'Straßen', von: (/** @type {any} */ S, /** @type {any} */ F) => F && F.haupt },
	{ k: 'schrift', name: 'Schrift', von: (/** @type {any} */ S) => S.title && S.title.color }
];
export const LAENGEN = { kurz: 0.6, mittel: 1, lang: 1.7 };

/** @param {any} S */
const papierVon = (S) => (S.bg && S.bg !== 'none' ? S.bg : '#ffffff');
/** @param {any} S */
const zustand = (S) => S.auslauf || {};

/**
 * Farbe des Auslaufs – null = ganz aus. `design` = Farbe, die das Design mitbringt (lay.fadeFarbe).
 * @param {any} S @param {string} [design]
 */
export function auslaufFarbe(S, design) {
	const A = zustand(S);
	if (A.farbe === 'aus') return null;
	if (A.farbe === 'eigen' && FARBE.test(A.eigen || '')) return A.eigen;
	const e = FARBEN.find((x) => x.k === A.farbe);
	const c = e && e.von(S, kartenFarben(S.karte));
	if (c && FARBE.test(c)) return c;
	return design || papierVon(S);
}
/** Faktor für die Länge @param {any} S */
export const auslaufLaenge = (S) => /** @type {any} */ (LAENGEN)[zustand(S).laenge] || 1;
/** Deckkraft-Faktor 0,3–1 @param {any} S */
export function auslaufStaerke(S) {
	const s = +zustand(S).staerke;
	return Number.isFinite(s) && s > 0 ? Math.min(1, Math.max(0.3, s)) : 1;
}

/** Kontrast zweier Farben (1–21) @param {string} a @param {string} b */
function kontrast(a, b) {
	const x = lum(a), y = lum(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Hat das gewählte Layout überhaupt einen Auslauf? */
const mitAuslauf = () => !!(app.S && app.S.lay && app.S.lay.kind === 'over' && app.S.lay.fade);

/** @param {Partial<{farbe:string, eigen:string, laenge:string, staerke:number}>} neu */
function setzen(neu) {
	app.S.auslauf = { ...zustand(app.S), ...neu };
}

/** Aufbau (einmal) – hängt unter die Layout-Auswahl */
export function initAuslauf() {
	const box = $('wzLayoutBox');
	if (!box || $('alBox')) return;
	const el = document.createElement('div');
	el.className = 'al-box';
	el.id = 'alBox';
	el.innerHTML = `
<div class="al-kopf"><div><div class="al-titel">Karte läuft aus in</div><p class="wz-hint">Die Karte verblasst zum Text hin in diese Farbe.</p></div><span class="al-probe" aria-hidden="true"></span></div>
<div class="al-farben" role="radiogroup" aria-label="Farbe, in die die Karte ausläuft">
${FARBEN.map((f) => `<button type="button" class="al-farbe" role="radio" data-al="${f.k}"><i></i><span>${f.name}</span></button>`).join('')}
<label class="al-farbe al-eigen" data-al="eigen" role="radio" title="Eigene Farbe wählen"><i><input type="color" id="alEigen" aria-label="Eigene Farbe"></i><span>Eigene</span></label>
<button type="button" class="al-farbe al-aus" role="radio" data-al="aus"><i></i><span>Kein Verlauf</span></button>
</div>
<div class="al-reihe al-mehr"><span class="al-k">Länge</span><div class="al-seg" role="radiogroup" aria-label="Länge des Verlaufs">${Object.keys(LAENGEN).map((k) => `<button type="button" role="radio" data-al-l="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div></div>
<div class="al-reihe al-mehr"><span class="al-k">Stärke</span><input type="range" id="alStaerke" min="0.3" max="1" step="0.05" aria-label="Stärke des Verlaufs"><output id="alStaerkeW"></output></div>
<div class="al-tipp" hidden><span>Der Text ist auf dieser Farbe schlecht lesbar.</span><button type="button" class="al-tipp-knopf"></button></div>`;
	box.appendChild(el);

	el.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (!app.S) return;
		const f = /** @type {HTMLElement|null} */ (t.closest('[data-al]'));
		if (f && f.dataset.al !== 'eigen') {
			change(() => setzen({ farbe: /** @type {string} */ (f.dataset.al) }));
			return auslaufSync();
		}
		if (f && f.dataset.al === 'eigen' && zustand(app.S).farbe !== 'eigen' && FARBE.test(zustand(app.S).eigen || '')) {
			// schon einmal gewählte eigene Farbe sofort übernehmen, der Farbwähler öffnet trotzdem
			change(() => setzen({ farbe: 'eigen' }));
			auslaufSync();
		}
		const l = /** @type {HTMLElement|null} */ (t.closest('[data-al-l]'));
		if (l) {
			change(() => setzen({ laenge: /** @type {string} */ (l.dataset.alL) }));
			return auslaufSync();
		}
		const tipp = /** @type {HTMLElement|null} */ (t.closest('.al-tipp-knopf'));
		if (tipp) {
			const c = /** @type {string} */ (tipp.dataset.farbe);
			change(() => {
				const S = app.S;
				S.textStil = S.textStil || {};
				for (const k of ['title', 'sub']) S.textStil[k] = { ...(S.textStil[k] || {}), color: c };
				textStilAnwenden(S);
			});
			auslaufSync();
		}
	});
	let raf = 0;
	el.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S || (t.id !== 'alEigen' && t.id !== 'alStaerke')) return;
		begin();
		if (t.id === 'alEigen') setzen({ farbe: 'eigen', eigen: t.value.toLowerCase() });
		else setzen({ staerke: +t.value });
		if (!raf)
			raf = requestAnimationFrame(() => {
				raf = 0;
				render();
				auslaufSync();
			});
	});
	el.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.id !== 'alEigen' && t.id !== 'alStaerke') return;
		commit();
		render();
		auslaufSync();
	});
	auslaufSync();
}

/** Auswahl mit dem Zustand abgleichen (aus syncTextLayout) */
export function auslaufSync() {
	const el = $('alBox');
	if (!el || !app.S) return;
	const an = mitAuslauf();
	el.hidden = !an;
	if (!an) return;
	const S = app.S;
	const A = zustand(S);
	const F = kartenFarben(S.karte);
	const pap = papierVon(S);
	const akt = A.farbe || 'papier';
	el.querySelectorAll('[data-al]').forEach((b) => {
		const h = /** @type {HTMLElement} */ (b);
		const k = h.dataset.al;
		const e = FARBEN.find((x) => x.k === k);
		let c = '';
		if (e) {
			c = e.von(S, F) || '';
			// gleiche Farbe wie das Papier oder gar nicht vorhanden → Knopf weglassen (außer Papier selbst)
			h.hidden = !FARBE.test(c) || (k !== 'papier' && c.toLowerCase() === pap.toLowerCase());
		}
		if (k === 'eigen') c = FARBE.test(A.eigen || '') ? A.eigen : '';
		const i = /** @type {HTMLElement|null} */ (h.querySelector('i'));
		if (i && k !== 'aus') {
			i.style.background = c || '';
			i.classList.toggle('leer', !c);
		}
		const on = k === akt && !h.hidden;
		h.classList.toggle('on', on);
		h.setAttribute('aria-checked', String(on));
	});
	// gewählte Farbe gibt es in diesem Stil nicht (mehr) → Papier markieren
	if (!el.querySelector('[data-al].on:not([hidden])')) el.querySelector('[data-al="papier"]')?.classList.add('on');
	const eig = /** @type {HTMLInputElement} */ ($('alEigen'));
	const farbe = auslaufFarbe(S, S.lay && S.lay.fadeFarbe);
	if (eig && document.activeElement !== eig) eig.value = FARBE.test(A.eigen || '') ? A.eigen : farbe || pap;
	const laenge = A.laenge || 'mittel';
	el.querySelectorAll('[data-al-l]').forEach((b) => {
		const on = /** @type {HTMLElement} */ (b).dataset.alL === laenge;
		b.classList.toggle('on', on);
		b.setAttribute('aria-checked', String(on));
	});
	const st = /** @type {HTMLInputElement} */ ($('alStaerke'));
	const sw = auslaufStaerke(S);
	if (st && document.activeElement !== st) st.value = String(sw);
	const out = $('alStaerkeW');
	if (out) out.textContent = Math.round(sw * 100) + ' %';
	el.classList.toggle('aus', !farbe);
	// kleine Vorschau: Karte (Land) → gewählte Farbe, darauf „Aa“ in Schriftfarbe
	const probe = /** @type {HTMLElement|null} */ (el.querySelector('.al-probe'));
	const land = (F && F.bg) || pap;
	if (probe) {
		probe.style.setProperty('--al-von', land);
		probe.style.setProperty('--al-zu', farbe || land);
		probe.style.setProperty('--al-text', S.title.color);
	}
	// Lesbarkeit: Schrift auf der Auslauf-Farbe
	const tipp = /** @type {HTMLElement|null} */ (el.querySelector('.al-tipp'));
	if (tipp) {
		const schlecht = !!farbe && sw > 0.6 && !S.lay.ecke && kontrast(S.title.color, farbe) < 2.4;
		tipp.hidden = !schlecht;
		if (schlecht) {
			const hell = lum(farbe) < 0.3;
			const k = /** @type {HTMLElement} */ (tipp.querySelector('.al-tipp-knopf'));
			k.dataset.farbe = hell ? '#ffffff' : '#141414';
			k.textContent = hell ? 'Schrift hell machen' : 'Schrift dunkel machen';
		}
	}
}
