// @ts-nocheck
// Maus über einer Markierung: Lichthof + Handzeiger + kleines Schild „Ziehen zum Verschieben“,
// damit man sieht, dass sich das Zeichen anfassen lässt. Nur Maus (Finger haben kein Überfahren).
import { app } from './app.js';
import { istNeu } from './modus.js';
import { karteGesperrt } from './sperre.js';

let tipp = null;
let aktiv = -1;

/** Halo-Kreis (Lichthof) für eine Markierung – auch von pinsSVG benutzt, damit er Neuzeichnen übersteht */
export function haloSVG(form, col) {
	const cy = form === 'pin' ? -20 : 0;
	return `<circle class="pin-halo" r="24" cy="${cy}" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-opacity=".55" stroke-width="1.6"/>`;
}

function schild() {
	if (tipp) return tipp;
	tipp = document.createElement('div');
	tipp.className = 'pin-tipp';
	tipp.setAttribute('aria-hidden', 'true');
	document.body.appendChild(tipp);
	return tipp;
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

/** Nächste Markierung unter/nahe dem Zeiger (gesperrte Karte: großzügiger Fangbereich) */
function finden(ev) {
	const direkt = ev.target.closest && ev.target.closest('#poster [data-pin]');
	if (direkt) return +direkt.dataset.pin;
	if (!karteGesperrt()) return -1;
	let best = -1,
		bd = 44;
	document.querySelectorAll('#poster [data-pin]').forEach((g) => {
		const b = (g.querySelector('path') || g).getBoundingClientRect();
		const d = Math.hypot(ev.clientX - (b.left + b.right) / 2, ev.clientY - (b.top + b.bottom) / 2);
		if (d < bd) {
			bd = d;
			best = +g.dataset.pin;
		}
	});
	return best;
}

/** aus bedienung.js bei jeder Mausbewegung ohne laufendes Ziehen */
export function pinHover(ev) {
	if (ev.pointerType && ev.pointerType !== 'mouse') return;
	if (!istNeu() || app.tool !== 'move' || !app.S || !(app.S.pins || []).length) return weg();
	const i = finden(ev);
	setzen(i);
	const t = schild();
	if (i < 0) {
		t.classList.remove('da');
		return;
	}
	t.textContent = (app.werkzeug || 'hand') === 'radierer' ? 'Antippen entfernt die Markierung' : 'Ziehen zum Verschieben';
	t.style.left = ev.clientX + 16 + 'px';
	t.style.top = ev.clientY + 18 + 'px';
	t.classList.add('da');
}

/** Überfahren beenden (Zeiger raus, Ziehen beginnt …) */
export function weg() {
	setzen(-1);
	tipp?.classList.remove('da');
}
