// Alle Orte für die Google-Seiten: die von Hand geprüften Orte aus Franken/Bayern (orte.js, auch Dörfer)
// + alle Städte in Deutschland und Österreich ab 20.000 Einwohnern (staedte.js, aus OpenStreetMap).
// Nur von den Orts-Seiten und der Sitemap benutzt – nicht im App-Paket (die App kennt nur ORTE).
import { ORTE } from './orte.js';
import { STAEDTE } from './staedte.js';
import { BILDER } from './ortsbilder.js';

/**
 * @typedef {{ slug: string, name: string, lat: number, lon: number, typ: string, landkreis: string, bezirk: string,
 *   bundesland: string, land: string, einwohner?: number, gross: boolean, fs: boolean, insel: boolean, bild: boolean }} Ort
 */

/** Entfernung in km (grob, für Doppelte) @param {{lat:number, lon:number}} a @param {{lat:number, lon:number}} b */
const abstand = (a, b) => {
	const r = Math.PI / 180;
	const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
};

/** @type {Ort[]} */
const hand = ORTE.map((o) => {
	// Einwohner aus der Städteliste übernehmen, falls dieselbe Stadt dort steht
	const s = /** @type {any[]} */ (STAEDTE).find((x) => x.name === o.name && abstand(x, o) < 8);
	return { ...o, bundesland: 'Bayern', land: 'Deutschland', einwohner: s ? s.einwohner : undefined, gross: o.gross || !!(s && s.gross), bild: BILDER.has(o.slug) };
});

/** @type {Ort[]} */
export const ALLE_ORTE = [
	...hand,
	...(/** @type {any[]} */ (STAEDTE))
		// schon von Hand gepflegt (gleicher Name, gleiche Gegend) oder gleiche Adresse → weglassen
		.filter((s) => !hand.some((h) => h.slug === s.slug || (h.name === s.name && abstand(h, s) < 8)))
		.map((s) => ({ ...s, bild: BILDER.has(s.slug) }))
];

/** @param {string} slug */
export const ortZu = (slug) => ALLE_ORTE.find((o) => o.slug === slug);
