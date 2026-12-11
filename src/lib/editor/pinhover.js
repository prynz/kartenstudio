// @ts-nocheck
// Maus über einer Markierung: gestrichelter Lichthof + Handzeiger, damit man sieht, dass sich das
// Zeichen anfassen lässt (kein Schild am Zeiger – das verdeckte die Karte). Nur Maus.
// pinBei() = gemeinsamer Fangbereich fürs Überfahren UND Anfassen (bedienung.js): nur das Symbol
// selbst plus ein schmaler Rand, nicht mehr ein großer Kreis drumherum.
import { app } from './app.js';
import { istNeu } from './modus.js';
import { markierModus } from './sperre.js';

let aktiv = -1;

/** Rand um das Symbol (Bildschirm-px), in dem es noch greifbar ist */
export const RAND = { mouse: 6, pen: 6, touch: 14 };

/** Markierung an einem Bildschirmpunkt (Symbol-Umriss + Rand), bei mehreren die nächste
 * @param {number} cx @param {number} cy @param {number} rand @returns {Element|null} */
export function pinBei(cx, cy, rand) {
	let best = null,
		bd = Infinity;
	document.querySelectorAll('#poster [data-pin]').forEach((g) => {
		const b = (g.querySelector('path:not(.pin-kreuz)') || g).getBoundingClientRect();
		if (cx < b.left - rand || cx > b.right + rand || cy < b.top - rand || cy > b.bottom + rand) return;
		const d = Math.hypot(cx - (b.left + b.right) / 2, cy - (b.top + b.bottom) / 2);
		if (d < bd) {
			bd = d;
			best = g;
		}
	});
	return best;
}

/** Optische Mitte + Radius je Symbol (Einheiten der PIN_SHAPES): Mitte = halb zwischen Umriss-Mitte
 * und Flächen-Schwerpunkt (gemessen), Radius = halbe größte Ausdehnung + 9. Sonst wirkt z. B. der
 * Kreis ums Herz zu tief (Herz-Schwerpunkt liegt höher als seine Rahmenmitte). */
const MITTE = {
	herz: [0, -2.9, 26],
	pin: [0, -17.7, 28.5],
	stern: [0, -0.8, 27],
	punkt: [0, 0, 20],
	haus: [0, -1, 27],
	ringe: [0, 0, 26],
	flagge: [0, -3.9, 26],
	baum: [0, 0.3, 26.5]
};
/** @param {string} form @returns {[number, number, number]} */
export const haloMass = (form) => MITTE[form] || MITTE.herz;

/** Halo-Kreis (Lichthof) für eine Markierung – auch von pinsSVG benutzt, damit er Neuzeichnen übersteht */
export function haloSVG(form, col) {
	const [cx, cy, r] = haloMass(form);
	return `<circle class="pin-halo" cx="${cx}" cy="${cy}" r="${r}" fill="${col}" fill-opacity=".08" stroke="${col}" stroke-opacity=".85" stroke-width="1.5" stroke-dasharray="4 3"/>`;
}

function setzen(i) {
	if (i === aktiv) return;
	document.querySelectorAll('#poster [data-pin].pin-hover').forEach((g) => {
		g.classList.remove('pin-hover');
		g.querySelector('.pin-halo')?.remove();
	});
	aktiv = i;
	app.pinHover = i;
	document.body.classList.toggle('pin-ueber', i >= 0);
	if (i < 0) return;
	const g = document.querySelector(`#poster [data-pin="${i}"]`);
	const p = app.S && app.S.pins && app.S.pins[i];
	if (!g || !p) return;
	g.classList.add('pin-hover');
	if (!g.querySelector('.pin-halo')) g.insertAdjacentHTML('afterbegin', haloSVG(p.i, app.S.pinColor || '#d64545'));
}

/** Markierung unter dem Zeiger (Beschriftung zählt mit) oder knapp daneben */
function finden(ev) {
	const direkt = ev.target.closest && ev.target.closest('#poster [data-pin]');
	const g = direkt || pinBei(ev.clientX, ev.clientY, RAND.mouse);
	return g ? +g.dataset.pin : -1;
}

/** aus bedienung.js bei jeder Mausbewegung ohne laufendes Ziehen */
export function pinHover(ev) {
	if (ev.pointerType && ev.pointerType !== 'mouse') return;
	if (!istNeu() || app.tool !== 'move' || !app.S || !(app.S.pins || []).length) return weg();
	// Außerhalb des Markierungsmodus: nur Zeigefinger-Hand (antippen öffnet den Modus), kein Lichthof
	if (!markierModus()) {
		setzen(-1);
		const t = ev.target.closest && ev.target.closest('#poster [data-pin]');
		document.body.classList.toggle('pin-tippbar', !!t);
		return;
	}
	document.body.classList.remove('pin-tippbar');
	const i = finden(ev);
	setzen(i);
}

/** Überfahren beenden (Zeiger raus, Ziehen beginnt …) */
export function weg() {
	setzen(-1);
	document.body.classList.remove('pin-tippbar');
}
