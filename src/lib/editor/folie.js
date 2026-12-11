// @ts-nocheck
// Glanzfolie (Heißfolien-Veredelung): Schrift und – bei Sternenhimmel/Sternzeichen – Linien,
// Ring und Monogramm glänzen in Gold, Silber oder Roségold. Am Bildschirm wandert ab und zu
// ein Lichtreflex darüber; Export und Druckdatei zeigen den Metallverlauf ruhig.
import { app } from './app.js';
import { istNeu } from './modus.js';
import { FOLIE, FOLIE_AUFPREIS, FOLIE_PRODUKTE, folieVon, euro } from '../shop/katalog.js';
import { product } from './mockup.js';
import { change } from './zustand.js';
import { reducedMotion } from './animation.js';
import { msg } from './ansicht.js';

/** Metall-Verläufe (Produktfarben = Daten, keine Seitenfarben) */
const STOPS = {
	gold: ['#9c7128', '#d9b45e', '#f7e7a8', '#c99a3c', '#8f6a24', '#e6c77c'],
	silber: ['#6f757b', '#b9bec3', '#f5f7f9', '#9ea4a9', '#6a6f74', '#d9dde0'],
	rose: ['#8f5a4a', '#c99482', '#f5d8ca', '#b67e6c', '#86513f', '#e3b3a1']
};

/** Aktuelle Folie ('' = keine) */
export function folieAn() {
	return istNeu() && app.S ? folieVon(product(app.S)) : '';
}

/**
 * Verlauf + Stilregeln für das Poster-SVG.
 * @param {{W:number,H:number}} g
 * @param {boolean} forExport
 */
export function folieDefs(g, forExport) {
	const f = folieAn();
	if (!f) return '';
	const s = STOPS[f];
	const x2 = g.W * 0.32,
		y2 = g.H * 0.2;
	const n = s.length - 1;
	const stops = s.map((c, i) => `<stop offset="${(i / n).toFixed(3)}" stop-color="${c}"/>`).join('');
	// Lichtreflex: verschiebt den Verlauf um genau eine Spiegel-Periode → nahtlose Wiederholung, dazwischen Ruhe
	const anim =
		forExport || reducedMotion()
			? ''
			: `<animateTransform attributeName="gradientTransform" type="translate" values="0 0;${(2 * x2).toFixed(1)} ${(2 * y2).toFixed(1)};${(2 * x2).toFixed(1)} ${(2 * y2).toFixed(1)}" keyTimes="0;0.38;1" dur="7s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .25 1;0 0 1 1"/>`;
	return (
		`<defs><linearGradient id="folie" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" spreadMethod="reflect">${stops}${anim}</linearGradient><linearGradient id="folieB" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>` +
		`<style>#titel,#untertitel,#widmung,#koordinaten,#legende text,.fo-f{fill:url(#folie);fill-opacity:1}#legende tspan{fill:url(#folie)}.fo-s,#zierlinie,#innenlinie{stroke:url(#folie);stroke-opacity:.95}.fo-b{stroke:url(#folieB)}</style></defs>`
	);
}

/** Schlüssel-Teil für Zwischenspeicher (Kartenbild, Mockup) */
export function folieKey() {
	return folieAn();
}

function knopf(id, name, css, an) {
	return `<button type="button" class="fo-k${an ? ' on' : ''}" data-folie="${id}" role="radio" aria-checked="${an}" title="${name}"><i style="background:${css}"></i><span>${name}</span></button>`;
}

/** Auswahl in alle Felder [data-folie-box] zeichnen */
export function folieSync() {
	const boxen = document.querySelectorAll('[data-folie-box]');
	if (!boxen.length || !app.S) return;
	const P = product(app.S);
	// Leinwand: keine Glanzfolie (beim Druckdienst nicht erhältlich) → Auswahl ganz ausblenden
	document.querySelectorAll('[data-folie-teil]').forEach((t) => (/** @type {HTMLElement} */ (t).hidden = P.type === 'leinwand'));
	const geht = FOLIE_PRODUKTE.includes(P.type);
	const akt = folieVon(P);
	const html =
		knopf('', 'Ohne', 'var(--c-surface-2)', !akt) + Object.entries(FOLIE).map(([id, f]) => knopf(id, f.name, f.css, akt === id)).join('');
	boxen.forEach((b) => {
		const k = JSON.stringify([akt, geht]);
		if (b.dataset.k === k) return;
		b.dataset.k = k;
		b.innerHTML = `<div class="fo-wahl" role="radiogroup" aria-label="Glanzfolie">${html}</div><p class="fo-info">${geht ? `Schrift${app.S.motif === 'sterne' || app.S.motif === 'sternbild' ? ', Linien und Ring' : ''} glänzen metallisch · +${euro(FOLIE_AUFPREIS)}` : 'Glanzfolie gibt es für Poster und gerahmte Poster.'}</p>`;
	});
}

export function initFolie() {
	document.addEventListener('click', (e) => {
		const k = e.target.closest && e.target.closest('[data-folie]');
		if (!k || !app.S) return;
		const id = k.dataset.folie;
		change(() => {
			const S = app.S;
			S.product = { ...product(S), folie: id };
			// Folie geht nur auf Papier: bei Alu/Acryl/Download auf „gerahmt“ wechseln
			if (id && !FOLIE_PRODUKTE.includes(S.product.type)) {
				S.product.type = 'gerahmt';
				msg('Glanzfolie gibt es auf Papier – Produkt auf „Mit Holzrahmen“ gestellt.', 'ok');
			}
		});
	});
}
