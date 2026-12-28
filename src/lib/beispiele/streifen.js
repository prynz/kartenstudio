// Karten des Beispiel-Streifens (Startseite) und des Beispiel-Fensters im Editor.
// Bewusst ohne Editor-Code: Die Startseite zeichnet den Streifen sofort, der Editor wird erst bei Bedarf geladen.
import { asset } from '$app/paths';
import { BEISPIELE, BEISPIELE_NEU } from './liste.js';
import { istNeu } from '../editor/modus.js';
import { liveStil } from '../karte/live-stile.js';
import { ORTE } from '../seo/orte.js';
import { SORTIMENT, euro } from '../shop/katalog.js';

/** @param {string} s */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Beispiele passend zum Editor (neu: Live-Kartenstile) @returns {any[]} */
export const liste = () => (istNeu() ? BEISPIELE_NEU : BEISPIELE);

/**
 * Eine Karte der Galerie (alter oder neuer Editor)
 * @param {any} B @param {Record<string, any>} [presets] Farbthemen des alten Editors (nur dort nötig)
 */
export function karte(B, presets) {
	const P = presets ? presets[B.preset] : null;
	const fb = B.stil ? liveStil(B.stil).farben : null;
	const farbe = fb ? fb.bg : P && P.bg && P.bg !== 'none' ? P.bg : '#ffffff';
	const bild = asset(/** @type {any} */ (`beispiele/${B.id}.webp`));
	const ort = B.ort === 'demo' ? 'Siegritz' : (ORTE.find((o) => o.slug === B.ort) || { name: '' }).name;
	// Stil und „ab“-Preis (nur auf der Startseite sichtbar, im Editor-Fenster ausgeblendet)
	const stil = B.stil ? liveStil(B.stil).name : '';
	const ab = euro(Math.min(.../** @type {number[]} */ (Object.values(SORTIMENT.poster.groessen))));
	return `<button type="button" class="bsp" data-id="${B.id}" title="${esc(B.text)}"><span class="bsp-img" style="background:${farbe}"><img src="${bild}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span><b>${esc(B.titel)}</b><small>${esc(ort)}</small><span class="bsp-meta">${stil ? `<i>Stil ${esc(stil)}</i>` : '<i></i>'}<em>ab ${ab}</em></span></button>`;
}

/** Ganzer Streifen als HTML @param {Record<string, any>} [presets] */
export function streifenHTML(presets) {
	return liste().map((B) => karte(B, presets)).join('');
}
