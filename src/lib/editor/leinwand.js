// @ts-nocheck
// Leinwand im Bereich Fertig: Auswahl der Kante (gespiegelt / Papierfarbe / Weiß) und
// das Fenster „In 3D ansehen“ (drehbare Leinwand + aufgeklappter Druckbogen).
import { app } from './app.js';
import { KANTEN, LEINWAND, kanteVon } from '../shop/katalog.js';
import { product } from './mockup.js';
import { change } from './zustand.js';
import { leinwandHTML, leinwand3dBinden, LW } from './leinwand3d.js';
import { leinwandDaten, posterBild } from './ansichten.js';
import { reducedMotion } from './animation.js';

/** Kleine Skizze je Kante: Leinwand schräg von der Seite */
function skizze(k, papier) {
	const seite = k === 'weiss' ? '#ffffff' : k === 'farbe' ? papier : null;
	const linien = '<path d="M6 14h22M6 22h22M6 30h22M14 6v34M22 6v34" stroke="#1f3d32" stroke-opacity=".55" stroke-width="1.4" fill="none"/>';
	const seitenLinien = '<path d="M30 15.5l8-3M30 23.5l8-3M30 31.5l8-3" stroke="#1f3d32" stroke-opacity=".45" stroke-width="1.4" fill="none"/>';
	return `<svg viewBox="0 0 44 46" width="44" height="46" aria-hidden="true">
<rect x="2" y="4" width="28" height="38" rx="1" fill="${papier}" stroke="rgba(0,0,0,.25)"/>${linien}
<path d="M30 4l8-3v38l-8 3z" fill="${seite || papier}" stroke="rgba(0,0,0,.25)"/>${seite ? '' : seitenLinien}
<path d="M30 4l8-3v38l-8 3z" fill="#000" opacity=".12"/></svg>`;
}

let boxKey = '';
/** Auswahl der Kante + Knopf in #lwKante zeichnen (aus zoom()) */
export function leinwandSync() {
	const box = document.getElementById('lwKante');
	if (!box || !app.S) return;
	const P = product(app.S);
	if (P.type !== 'leinwand') return;
	const { papier } = leinwandDaten();
	const akt = kanteVon(P);
	const key = akt + papier;
	if (key !== boxKey) {
		boxKey = key;
		box.innerHTML = `<div class="lw-wahl" role="radiogroup" aria-label="Kante der Leinwand">${Object.entries(KANTEN)
			.map(
				([id, k]) =>
					`<button type="button" class="lw-k${id === akt ? ' on' : ''}" role="radio" aria-checked="${id === akt}" data-kante="${id}">${skizze(id, papier)}<span>${k.name}</span></button>`
			)
			.join('')}</div><p class="lw-info">${KANTEN[akt].desc}</p>`;
	}
	if (fenster && !fenster.hidden) fensterZeichnen();
}

let fenster = null;
let zuvor = null;
function fensterBauen() {
	fenster = document.createElement('div');
	fenster.className = 'lw-fenster';
	fenster.id = 'lwFenster';
	fenster.hidden = true;
	fenster.setAttribute('role', 'dialog');
	fenster.setAttribute('aria-modal', 'true');
	fenster.setAttribute('aria-labelledby', 'lwFTitel');
	fenster.innerHTML = `<div class="lw-f-karte"><div class="lw-f-kopf"><div><h2 id="lwFTitel">Deine Leinwand</h2><p class="lw-f-mass"></p></div>
<button type="button" class="lw-f-zu" aria-label="Schließen"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
<div class="lw-f-buehne"></div><div class="lw-f-kanten" role="radiogroup" aria-label="Kante"></div>
<p class="lw-f-info">Die Leinwand ist auf einen Holz-Keilrahmen gespannt. Vorne siehst du dein Motiv vollständig, die Kante ist rundum ${String(LEINWAND.tiefe / 10).replace('.', ',')} cm tief. Für das Umschlagen enthält die Druckdatei je Seite ${String(LEINWAND.umschlag / 10).replace('.', ',')} cm mehr.</p></div>`;
	document.body.appendChild(fenster);
	fenster.addEventListener('click', (e) => {
		if (e.target === fenster || e.target.closest('.lw-f-zu')) schliessen();
	});
	fenster.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') schliessen();
		if (e.key === 'Tab') {
			const f = [...fenster.querySelectorAll('button,input')].filter((x) => x.getClientRects().length);
			if (!f.length) return;
			const i = f.indexOf(document.activeElement);
			if (e.shiftKey && i <= 0) (e.preventDefault(), f[f.length - 1].focus());
			else if (!e.shiftKey && i === f.length - 1) (e.preventDefault(), f[0].focus());
		}
	});
}

function fensterZeichnen() {
	const d = leinwandDaten();
	fenster.querySelector('.lw-f-mass').textContent = `${String(d.wcm).replace('.', ',')} × ${String(d.hcm).replace('.', ',')} cm · Kante ${KANTEN[d.kante].name.toLowerCase()}`;
	const b = fenster.querySelector('.lw-f-buehne');
	const fokus = document.activeElement && b.contains(document.activeElement) ? document.activeElement.getAttribute('data-lw3-blick') || document.activeElement.getAttribute('data-lw3-modus') || (document.activeElement.matches('[data-lw3-marken]') ? 'marken' : '') : '';
	b.innerHTML = leinwandHTML(d);
	if (fokus) {
		const el = b.querySelector(fokus === 'marken' ? '[data-lw3-marken]' : `[data-lw3-blick="${fokus}"],[data-lw3-modus="${fokus}"]`);
		if (el) el.focus();
	}
	fenster.querySelector('.lw-f-kanten').innerHTML = Object.entries(KANTEN)
		.map(([id, k]) => `<button type="button" class="lw-chip${id === d.kante ? ' on' : ''}" role="radio" aria-checked="${id === d.kante}" data-kante="${id}">${k.name}</button>`)
		.join('');
	if (d.url) b.querySelectorAll('.av-img').forEach((el) => el.setAttribute('src', d.url));
	else b.firstElementChild && b.firstElementChild.classList.add('av-lade');
}

/** 3D-Fenster öffnen */
export async function leinwandOeffnen() {
	if (!fenster) fensterBauen();
	zuvor = document.activeElement;
	LW.modus = '3d';
	fenster.hidden = false;
	document.body.classList.add('lw-fenster-an');
	fensterZeichnen();
	if (!reducedMotion()) fenster.querySelector('.lw-f-karte').animate([{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
	fenster.querySelector('.lw-f-zu').focus();
	const u = await posterBild().catch(() => '');
	if (u && !fenster.hidden) fensterZeichnen();
}

function schliessen() {
	if (!fenster || fenster.hidden) return;
	fenster.hidden = true;
	document.body.classList.remove('lw-fenster-an');
	if (zuvor && zuvor.focus) zuvor.focus();
}

export function initLeinwand() {
	leinwand3dBinden(() => fenster && !fenster.hidden && fensterZeichnen());
	document.addEventListener('click', (e) => {
		const k = e.target.closest && e.target.closest('[data-kante]');
		if (k && app.S) {
			const id = k.dataset.kante;
			if (kanteVon(product(app.S)) !== id) change(() => (app.S.product = { ...product(app.S), kante: id }));
			return;
		}
		if (e.target.closest && e.target.closest('#lw3dAuf')) leinwandOeffnen();
	});
	window.__leinwand3d = leinwandOeffnen;
}
