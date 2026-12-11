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
			'<span><b>Markierungsmodus</b><small>Symbole ziehen zum Verschieben · Karte steht still</small></span>' +
			'<button type="button" class="mk-modus-fertig">Fertig</button>';
		band.querySelector('button').addEventListener('click', (e) => {
			e.stopPropagation();
			modusBeenden();
		});
		st.appendChild(band);
	}
	band.classList.toggle('da', an);
	band.setAttribute('aria-hidden', String(!an));
	band.querySelector('button').tabIndex = an ? 0 : -1;
	document.body.classList.toggle('mk-modus-an', an);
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
