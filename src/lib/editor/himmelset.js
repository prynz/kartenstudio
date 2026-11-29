// 2er-Set: Kartenposter + Sternenhimmel über demselben Ort zum gewählten Zeitpunkt.
// Der Himmel ist kein eigener Entwurf, sondern wird aus dem Kartenposter abgeleitet: gleiches Papier,
// gleiche Schrift, Titel und Untertitel, Himmelsscheibe in der Schriftfarbe (helles Papier) bzw. auf dem
// dunklen Papier. So passen beide immer zusammen, auch nach Änderungen am Kartenposter.
import { app as appUntyped } from './app.js';
import { viewCenterLL } from './seitenleiste.js';
import { lum } from '../themen/designs.js';
import { loadSky, skyLabel } from '../themen/himmel.js';
import { alsBild, buildSVG } from './zeichnen.js';
import { fitPrint } from './druck.js';

/** @type {any} */
const app = appUntyped;

/** Standard: heute, 22 Uhr @returns {{ an: boolean, date: string, min: number }} */
export function setStandard() {
	const d = new Date();
	return { an: false, date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, min: 22 * 60 };
}
/** Aktuelle Set-Einstellung des Posters @param {any} [S] */
export function setWahl(S = app.S) {
	return { ...setStandard(), ...((S && S.set2) || {}) };
}
/** Ist das 2er-Set gewählt (und möglich)? */
export const setAn = (S = app.S) => !!(S && S.set2 && S.set2.an && app.DATA && (!S.motif || S.motif === 'karte'));

/**
 * Zustand des Himmel-Posters aus dem Kartenposter.
 * @param {any} [S] Kartenposter (Standard: aktuelles)
 */
export function himmelZustand(S = app.S) {
	const keep = app.S;
	const c = JSON.parse(JSON.stringify(S));
	app.S = S;
	let lon = 0,
		lat = 0;
	try {
		[lon, lat] = viewCenterLL();
	} finally {
		app.S = keep;
	}
	const w = setWahl(S);
	const papier = !c.bg || c.bg === 'none' ? '#ffffff' : c.bg;
	const dunkel = lum(papier) < 0.35;
	const tinte = (c.title && c.title.color) || '#1c2233';
	c.motif = 'sterne';
	c.sky = {
		date: w.date,
		min: w.min,
		theme: 'eigen',
		// helles Papier: dunkle Himmelsscheibe in der Schriftfarbe, Sterne in Papierfarbe; dunkles Papier: umgekehrt
		farben: dunkel ? { bg: papier, star: tinte, line: tinte, mw: tinte } : { bg: tinte, star: papier, line: papier, mw: papier },
		kreis: true,
		lines: true,
		names: false,
		grid: false,
		mw: true,
		lat: +lat.toFixed(4),
		lon: +lon.toFixed(4)
	};
	c.note = { on: true, text: skyLabel(c.sky), auto: true };
	c.pins = [];
	c.haeuser = [];
	delete c.set2;
	return c;
}

/**
 * Bild des Himmel-Posters (z. B. für Wandansicht und Warenkorb).
 * @param {number} breite Bildbreite in Bildpunkten
 * @returns {Promise<string>} Blob-Adresse
 */
export async function himmelBild(breite) {
	await loadSky();
	const keep = app.S;
	const c = himmelZustand(keep);
	app.S = c;
	let svg = '';
	try {
		fitPrint(c);
		svg = buildSVG(true);
	} finally {
		app.S = keep;
	}
	return alsBild(svg, breite);
}
