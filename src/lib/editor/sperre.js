// @ts-nocheck
// Karte sperren: Ziehen/Zoomen bewegt dann nicht mehr die Karte, sondern nur Markierungen.
// Automatisch gesperrt, solange „Markierungen“ offen ist (oder das Markierungs-Werkzeug aktiv),
// von Hand über das Schloss oben links am Poster (mass.js).
import { app } from './app.js';
import { istNeu } from './modus.js';

/** Automatische Sperre gerade aktiv? */
export function autoSperre() {
	if (!istNeu() || !document.body.classList.contains('eb-liste-an')) return app.werkzeug === 'pin';
	return !!document.querySelector('#ebListe .eb-ebene[data-id="pins"].offen') || app.werkzeug === 'pin';
}

/** Markierungsmodus: nur dann lassen sich Symbole im Poster verschieben (alter Editor: immer) */
export function markierModus() {
	if (!istNeu()) return true;
	return autoSperre();
}

/** Markierungsmodus beenden (Knopf „Fertig“ im Band) */
function modusBeenden() {
	const zeile = document.querySelector('#ebListe .eb-ebene[data-id="pins"].offen [data-eb-wahl]');
	if (zeile) zeile.click();
	if (app.werkzeug === 'pin') document.querySelector('#wzPalette [data-w="hand"]')?.click();
	sperreSync();
}

/** Band oben über dem Poster: zeigt den Modus und wie man ihn verlässt */
let band = null;
function bandSync(an) {
	if (!band) {
		const st = document.querySelector('.stage');
		if (!st) return;
		band = document.createElement('div');
		band.className = 'mk-modus';
		band.setAttribute('role', 'status');
		band.innerHTML =
			'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/></svg>' +
			'<span class="mk-modus-text"><b>Markierungsmodus</b><small>Symbole ziehen zum Verschieben</small></span>' +
			// gehört zum Modus: zeigt, dass die Karte dabei gesperrt ist (gleicher Zustand wie das Schloss am Poster)
			'<button type="button" class="mk-sperre" aria-pressed="true">' +
			'<svg class="ms-zu" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><svg class="ms-auf" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>' +
			'<span class="ms-text">Karte gesperrt</span></button>' +
			'<button type="button" class="mk-modus-fertig">Fertig</button>';
		band.querySelector('.mk-modus-fertig').addEventListener('click', (e) => {
			e.stopPropagation();
			modusBeenden();
		});
		band.querySelector('.mk-sperre').addEventListener('click', (e) => {
			e.stopPropagation();
			sperreUmschalten();
		});
		st.appendChild(band);
	}
	band.classList.toggle('da', an);
	band.setAttribute('aria-hidden', String(!an));
	band.querySelectorAll('button').forEach((b) => (b.tabIndex = an ? 0 : -1));
	document.body.classList.toggle('mk-modus-an', an);
	const fest = karteGesperrt();
	const k = band.querySelector('.mk-sperre');
	k.classList.toggle('frei', !fest);
	k.setAttribute('aria-pressed', String(fest));
	k.querySelector('.ms-text').textContent = fest ? 'Karte gesperrt' : 'Karte frei';
	k.title = fest ? 'Karte ist gesperrt, solange du markierst – antippen zum Lösen' : 'Karte bewegt sich mit – antippen zum Sperren';
}

/* ---------- Hinweis am Schloss (statt einer Meldung oben) ---------- */
/** @type {HTMLElement|null} */
let hinweis = null;
let hinweisWeg = 0;
/**
 * Kurzer Hinweis „Karte gesperrt“ als Sprechblase direkt am Schloss-Knopf: hell (anders als das grüne
 * Markierungsband), fest über allem (wird nie vom Poster verdeckt), zeigt auf den Knopf, der die Sperre löst.
 */
export function sperrHinweis() {
	const knopf = document.querySelector('.pm-sperre');
	if (knopf) {
		knopf.classList.remove('puls');
		void (/** @type {HTMLElement} */ (knopf).offsetWidth);
		knopf.classList.add('puls');
	}
	// im Markierungsmodus: das Schloss im Band wackelt kurz – kein zweites Banner
	if (band && band.classList.contains('da')) {
		const k = band.querySelector('.mk-sperre');
		k.classList.remove('wackeln');
		void k.offsetWidth;
		k.classList.add('wackeln');
		return;
	}
	const r = knopf && knopf.getBoundingClientRect();
	if (!r || !r.width) return;
	if (!hinweis) {
		hinweis = document.createElement('div');
		hinweis.className = 'sperr-hinweis';
		hinweis.setAttribute('role', 'status');
		hinweis.innerHTML =
			'<span class="sh-ico"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>' +
			'<span class="sh-text"><b>Karte gesperrt</b><small>Schloss antippen, um die Karte wieder zu bewegen</small></span>';
		document.body.appendChild(hinweis);
	}
	const h = hinweis;
	h.classList.remove('unten');
	h.style.left = h.style.top = '0px';
	h.classList.add('mess');
	const b = h.getBoundingClientRect();
	h.classList.remove('mess');
	// rechts neben dem Schloss (Pfeil zeigt darauf), sonst darunter (schmale Bildschirme)
	if (r.right + 12 + b.width <= innerWidth - 8) {
		h.style.left = r.right + 12 + 'px';
		h.style.top = Math.max(8, r.top + r.height / 2 - b.height / 2) + 'px';
	} else {
		h.classList.add('unten');
		h.style.left = Math.max(8, Math.min(r.left - 6, innerWidth - b.width - 8)) + 'px';
		h.style.top = r.bottom + 12 + 'px';
		h.style.setProperty('--pfeil-x', Math.max(14, r.left + r.width / 2 - Math.max(8, Math.min(r.left - 6, innerWidth - b.width - 8))) + 'px');
	}
	requestAnimationFrame(() => h.classList.add('da'));
	clearTimeout(hinweisWeg);
	hinweisWeg = window.setTimeout(() => h.classList.remove('da'), 3800);
}

/** Darf die Karte gerade NICHT bewegt werden? */
export function karteGesperrt() {
	if (!istNeu() || !app.S) return false;
	if (app.karteFest) return true;
	return autoSperre() && !app.autoFrei;
}

/** Schloss umschalten (Knopf am Poster) */
export function sperreUmschalten() {
	if (karteGesperrt()) {
		app.karteFest = false;
		if (autoSperre()) app.autoFrei = true;
	} else {
		app.karteFest = true;
		app.autoFrei = false;
	}
	sperreSync();
}

let warAuto = false;
/** Knopf + Körperklasse auf den aktuellen Stand bringen */
export function sperreSync() {
	const auto = autoSperre();
	// Automatik endet (Zeile zu) → Ausnahme „trotzdem frei“ vergessen
	if (warAuto && !auto) app.autoFrei = false;
	warAuto = auto;
	const fest = karteGesperrt();
	bandSync(istNeu() && auto && !!app.DATA);
	document.body.classList.toggle('karte-fest', fest);
	const b = document.querySelector('.pm-sperre');
	if (!b) return;
	b.classList.toggle('an', fest);
	b.setAttribute('aria-pressed', String(fest));
	const t = fest ? (app.karteFest ? 'Karte gesperrt – antippen zum Lösen' : 'Karte gesperrt, solange du Markierungen setzt – antippen zum Lösen') : 'Karte sperren (nur Markierungen bewegen)';
	b.setAttribute('aria-label', t);
	b.dataset.tip = fest ? 'Karte gesperrt' : 'Karte sperren';
	b.title = t;
	const zu = b.querySelector('.ps-zu'),
		auf = b.querySelector('.ps-auf');
	if (zu) zu.style.display = fest ? '' : 'none';
	if (auf) auf.style.display = fest ? 'none' : '';
}

if (typeof window !== 'undefined') {
	addEventListener('ks-werkzeug', () => sperreSync());
	// Zurück zur Startseite: Markierungsmodus beenden – das Band gehört nur in den Editor
	document.addEventListener('ks-startseite', () => {
		if (autoSperre()) modusBeenden();
	});
}
