// @ts-nocheck
// Karte sperren: Ziehen/Zoomen bewegt dann nicht mehr die Karte, sondern nur Markierungen.
// Automatisch gesperrt, solange „Markierungen“ offen ist (oder das Markierungs-Werkzeug aktiv),
// von Hand über das Schloss oben links am Poster (mass.js).
import { app } from './app.js';
import { istNeu } from './modus.js';
import { msg } from './ansicht.js';

let warFest = false,
	gemeldet = false;

/** Automatische Sperre gerade aktiv? */
export function autoSperre() {
	if (!istNeu() || !document.body.classList.contains('eb-liste-an')) return app.werkzeug === 'pin';
	return !!document.querySelector('#ebListe .eb-ebene[data-id="pins"].offen') || app.werkzeug === 'pin';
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
	// Einmal je Sitzung erklären, warum die Karte plötzlich stillsteht
	if (fest && !warFest && auto && !app.karteFest && !gemeldet && app.DATA) {
		gemeldet = true;
		msg('Karte gesperrt – jetzt bewegst du nur die Markierungen (Schloss oben links löst sie)', 'ok');
	}
	warFest = fest;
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

if (typeof window !== 'undefined') addEventListener('ks-werkzeug', () => sperreSync());
