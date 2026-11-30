// Hilfen für die Orts-Seiten: Nachbarorte, Koordinaten, Links in die App und abwechslungsreiche Texte.
import { ALLE_ORTE } from './alle-orte.js';

/** @typedef {import('./alle-orte.js').Ort} Ort */

/** Entfernung in km @param {{lat:number, lon:number}} a @param {{lat:number, lon:number}} b */
export function km(a, b) {
	const r = Math.PI / 180;
	const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Die nächsten Orte @param {Ort} o @param {number} n */
export function nachbarn(o, n = 6) {
	return ALLE_ORTE.filter((x) => x.slug !== o.slug)
		.map((x) => ({ ...x, km: km(o, x) }))
		.sort((a, b) => a.km - b.km)
		.slice(0, n);
}

/** 49° 53′ 30″ N @param {number} v @param {string} p @param {string} m */
export function grad(v, p, m) {
	const s = v < 0 ? m : p;
	v = Math.abs(v);
	const d = Math.floor(v),
		mi = Math.floor((v - d) * 60),
		se = Math.round(((v - d) * 60 - mi) * 60);
	return `${d}° ${String(mi).padStart(2, '0')}′ ${String(Math.min(59, se)).padStart(2, '0')}″ ${s}`;
}

/** 312.418 → „312.000“ (gerundet, wie es sich für eine Webseite gehört) @param {number} n */
export function einwohnerText(n) {
	const r = n >= 100000 ? Math.round(n / 1000) * 1000 : Math.round(n / 100) * 100;
	return r.toLocaleString('de-DE');
}

/**
 * Teil des Links in die App: Ort ist sofort eingestellt (Name + Koordinaten im Link, funktioniert für jede Stadt).
 * @param {Ort} o @param {string} [anlass]
 */
export function appHash(o, anlass = '') {
	const q = new URLSearchParams({ ort: o.slug, n: o.name, lat: String(o.lat), lon: String(o.lon), r: o.fs ? 'Fränkische Schweiz' : o.landkreis || o.bezirk, t: o.typ });
	if (anlass) q.set('anlass', anlass);
	return '#' + q.toString();
}

/** Regionsangabe für Texte („im Landkreis Bamberg“, „in Sachsen“) @param {Ort} o */
export const wo = (o) => (o.landkreis ? `im Landkreis ${o.landkreis}` : o.fs ? 'in der Fränkischen Schweiz' : `in ${o.bezirk}`);

/** Kleine, aber echte Unterschiede je Ort: Art und Größe bestimmen den Text @param {Ort} o */
export function texte(o) {
	const art = o.typ === 'dorf' ? 'Dorf' : o.gross ? 'Großstadt' : 'Stadt';
	const lead =
		o.typ === 'dorf'
			? `Dein Dorf ${o.name} ${wo(o)} als Kartenposter – jede Straße, jeder Feldweg, genau so, wie er ist. Ort ist schon eingestellt, du wählst nur noch Stil und Text.`
			: o.gross
				? `Der Stadtplan von ${o.name} als Poster: Straßen, Flüsse und Viertel – vom Zentrum bis an den Stadtrand, in deinem Stil und deiner Größe.`
				: `${o.name} ${wo(o)} als Stadtposter: die Straßen, das Wasser, dein Viertel – fertig gestaltet in wenigen Sekunden, gedruckt auf Premium-Papier.`;
	const ideen = [
		o.typ === 'dorf' ? `Für alle, die aus ${o.name} kommen: Heimat-Poster im Navy-Look, schlicht und zeitlos.` : `Mit einem Herz auf der eigenen Straße und dem Einzugsdatum wird ${o.name} zum Geschenk zum Umzug.`,
		'Euer Haus lässt sich farbig hervorheben – einfach im Poster antippen.',
		o.gross ? `Mehrere Orte als Set: wo ihr euch in ${o.name} kennengelernt habt, wo ihr geheiratet habt und wo ihr heute wohnt.` : 'Als 2er-Set mit dem Sternenhimmel über dem Ort zu eurem Datum – im gleichen Stil.',
		o.fs ? 'Mit Höhenlinien zeigt das Poster die Täler und Felsen der Fränkischen Schweiz.' : 'Lauf, Radtour oder Wanderung? Die Strecke kommt als Linie aufs Poster – als GPS-Datei oder selbst gezeichnet.'
	];
	return { art, lead, ideen };
}

/** Orte nach Land und Bundesland bzw. Regierungsbezirk gruppiert (für die Übersicht) */
export function nachRegion() {
	/** @type {Record<string, Record<string, Ort[]>>} */
	const g = {};
	for (const o of ALLE_ORTE) {
		const region = o.land === 'Deutschland' && o.bundesland === 'Bayern' ? `Bayern · ${o.bezirk}` : o.bundesland;
		((g[o.land] = g[o.land] || {})[region] = g[o.land][region] || []).push(o);
	}
	for (const r of Object.values(g)) for (const l of Object.values(r)) l.sort((a, b) => a.name.localeCompare(b.name, 'de'));
	return g;
}
