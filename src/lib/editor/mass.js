// @ts-nocheck
// Größenangabe am Poster (unten Breite, rechts Höhe in cm) + Drehknopf Hoch ↔ Quer
// – wie man es von Druckshops kennt. Nur im neuen Editor, nicht in der Wandansicht.
import { app } from './app.js';
import { istNeu } from './modus.js';
import { paper } from './druck.js';
import { sperreSync, sperreUmschalten } from './sperre.js';

let el = null;

function bauen() {
	el = document.createElement('div');
	el.className = 'poster-mass';
	el.innerHTML =
		'<div class="pm-linie pm-unten"><button type="button" class="pm-wert pm-format" data-tip="Format &amp; Größe ändern"><span></span><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div>' +
		'<div class="pm-linie pm-rechts"><span class="pm-wert"></span></div>' +
		'<button type="button" class="pm-drehen" aria-label="Poster drehen" data-tip="Hoch-/Querformat">' +
		'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		'<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3h3"/><path d="M4 13a8 8 0 0 0 14.6 4.5M20 20v-3h-3"/></svg></button>' +
		// Schloss oben links: Karte sperren, damit nur Markierungen bewegt werden
		'<button type="button" class="pm-sperre" aria-pressed="false">' +
		'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		'<rect x="5" y="11" width="14" height="10" rx="2.5"/><path class="ps-zu" d="M8 11V8a4 4 0 0 1 8 0v3"/><path class="ps-auf" d="M8 11V8a4 4 0 0 1 7.6-1.8"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/></svg></button>';
	el.querySelector('.pm-drehen').addEventListener('click', (e) => {
		e.stopPropagation();
		const p = paper(app.S);
		if (!p || p.w === p.h) return;
		const ziel = p.w > p.h ? 'hoch' : 'quer';
		const b = document.querySelector(`#wzAusr button[data-o="${ziel}"]`);
		if (b) b.click();
	});
	el.querySelector('.pm-sperre').addEventListener('click', (e) => {
		e.stopPropagation();
		sperreUmschalten();
	});
	// Maß antippen → Zeile „Ort & Ausschnitt“ öffnen und zu „Format & Größe“ springen
	el.querySelector('.pm-format').addEventListener('click', (e) => {
		e.stopPropagation();
		const w = /** @type {any} */ (window);
		if (w.__bereich) w.__bereich('ort');
		document.dispatchEvent(new CustomEvent('ks-ebene-auf', { detail: 'ort' }));
		setTimeout(() => {
			const lab = document.getElementById('wzFormatLab');
			const box = document.querySelector('.oa-groessen');
			if (!lab) return;
			// nur die Seitenleiste scrollen (scrollIntoView würde auch die ganze Seite verschieben)
			const sc = matchMedia('(max-width: 900px)').matches ? document.getElementById('side') : document.querySelector('.wz-panes');
			if (sc) sc.scrollTo({ top: sc.scrollTop + lab.getBoundingClientRect().top - sc.getBoundingClientRect().top - 70, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
			if (box) {
				box.classList.remove('pm-hinweis');
				void (/** @type {HTMLElement} */ (box).offsetWidth);
				box.classList.add('pm-hinweis');
			}
		}, 380);
	});
	// Klicks auf die Anzeige sollen nicht die Karte verschieben
	el.addEventListener('pointerdown', (e) => e.stopPropagation());
}

/** Nach jedem Zeichnen/Zoomen aufgerufen. */
export function massSync() {
	const P = app.poster;
	if (!P) return;
	const p = istNeu() && app.S ? paper(app.S) : null;
	if (!p) {
		if (el) el.hidden = true;
		return;
	}
	if (!el) bauen();
	let h = P.parentElement;
	if (!h || !h.classList.contains('poster-huelle')) {
		h = document.createElement('div');
		h.className = 'poster-huelle';
		P.before(h);
		h.appendChild(P);
	}
	if (el.parentElement !== h) h.appendChild(el);
	el.hidden = false;
	const fmt = (v) => String(v).replace('.', ',') + ' cm';
	const [u, r] = el.querySelectorAll('.pm-wert');
	const ut = fmt(p.w).replace(' cm', '') + ' × ' + fmt(p.h);
	const us = u.querySelector('span');
	if (us.textContent !== ut) us.textContent = ut;
	u.setAttribute('aria-label', `Format ${ut} – ändern`);
	r.textContent = fmt(p.h);
	const d = el.querySelector('.pm-drehen');
	d.hidden = p.w === p.h;
	d.setAttribute('aria-label', p.w > p.h ? 'Ins Hochformat drehen' : 'Ins Querformat drehen');
	sperreSync();
}
