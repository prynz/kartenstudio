// Motiv des Posters im neuen Editor: Stadtkarte (Live-Karte), Sternenhimmel über dem Ort
// oder ein einzelnes Sternzeichen/Sternbild. Hier nur Zustand (keine Bedienung) – die Knöpfe
// stehen in motiv-neu.js. Texte der Karte werden beim Wechsel gemerkt und zurückgeholt.
import { app as appUntyped } from './app.js';
import { viewCenterLL } from './seitenleiste.js';
import { lum, applyDesign, DESIGNS } from '../themen/designs.js';
import { PRESETS } from '../themen/vorlagen.js';
import { defaultSky, skyLabel } from '../themen/himmel.js';
import { himmelFarbe, istSternbild, sternbildTexte, sternzeichenAm } from '../themen/sternbild.js';

/** @type {any} */
const app = appUntyped;

/** @param {any} S */
export const himmelMotiv = (S) => !!S && (S.motif === 'sterne' || S.motif === 'sternbild');

/** Ist der gespeicherte Motiv-Zustand brauchbar? @param {any} S */
export function motivGueltig(S) {
	if (S.motif === 'sterne') return !!(S.sky && S.sky.date);
	if (S.motif === 'sternbild') return !!(S.sternbild && istSternbild(S.sternbild.id));
	return false;
}

/**
 * Farbwelt auf Papier, Schrift und Himmel übertragen.
 * @param {any} S @param {string} [fid]
 */
export function farbeAnwenden(S, fid) {
	const F = himmelFarbe(fid || (S.sternbild && S.sternbild.farbe) || (S.sky && S.sky.fid));
	S.bg = F.papier;
	S.title.color = F.tinte;
	S.sub.color = F.tinte;
	S.hfarbe = F.id;
	if (S.sky) {
		const dunkel = lum(F.papier) < 0.35;
		S.sky.theme = 'eigen';
		S.sky.fid = F.id;
		S.sky.kreis = true;
		// helles Papier: Himmelsscheibe in der Schriftfarbe, Sterne in Papierfarbe; dunkles Papier: Sterne direkt aufs Papier
		S.sky.farben = dunkel ? { bg: F.papier, star: F.stern, line: F.linie, mw: F.linie } : { bg: F.tinte, star: F.papier, line: F.papier, mw: F.papier };
	}
	if (S.sternbild) S.sternbild.farbe = F.id;
}

/** Texte der Karte merken (einmal, beim Verlassen der Karte) @param {any} S */
function textMerken(S) {
	if (S.motif && S.motif !== 'karte') return;
	S.kartenText = { title: S.title.text, sub: S.sub.text, note: { ...(S.note || {}) } };
}
/** @param {any} S */
function textZurueck(S) {
	const t = S.kartenText;
	if (!t) return;
	S.title.text = t.title;
	S.sub.text = t.sub;
	S.note = { ...t.note };
	delete S.kartenText;
}

/**
 * Motiv wechseln.
 * @param {any} S @param {'karte'|'sterne'|'sternbild'} motiv @param {{id?: string}} [opt]
 */
export function motivSetzen(S, motiv, opt = {}) {
	const fid = S.hfarbe || 'nacht';
	if (motiv === 'karte') {
		textZurueck(S);
		S.motif = 'karte';
		return;
	}
	textMerken(S);
	// Text-Layouts (Ecke, auf der Karte …) gelten nur für die Stadtkarte → Himmel/Sternzeichen im ruhigen Grundaufbau
	if (S.design && /** @type {any} */ (DESIGNS)[S.design] && /** @type {any} */ (DESIGNS)[S.design].nurNeu) applyDesign(S, 'stadtplan', /** @type {any} */ (PRESETS)[S.preset] || PRESETS.stadtplan, true);
	if (motiv === 'sterne') {
		let lon = 0,
			lat = 50;
		try {
			[lon, lat] = viewCenterLL();
		} catch (e) {
			/* ohne Karte: Mitteleuropa */
		}
		S.sky = { ...defaultSky(lat, lon), ...(S.sky && S.sky.date ? { date: S.sky.date, min: S.sky.min, lines: S.sky.lines, names: S.sky.names, mw: S.sky.mw } : {}), lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
		S.motif = 'sterne';
		S.note = { on: true, text: skyLabel(S.sky), auto: true };
		// Stadtkarte → Himmel: Titel bleibt der Ort
		if (S.kartenText && S.kartenText.title) S.title.text = S.kartenText.title;
		if (S.kartenText) S.sub.text = S.kartenText.sub;
	} else {
		const d = new Date();
		const id = opt.id && istSternbild(opt.id) ? opt.id : (S.sternbild && S.sternbild.id) || sternzeichenAm(d.getMonth() + 1, d.getDate());
		const vorher = S.sternbild && S.sternbild.id && S.motif === 'sternbild' ? sternbildTexte(S.sternbild.id, S.sternbild.eigen !== false) : null;
		S.sternbild = { kreis: true, fern: true, symbol: true, eigen: true, ...(S.sternbild || {}), id };
		S.motif = 'sternbild';
		const t = sternbildTexte(id, S.sternbild.eigen !== false);
		// Texte nur ersetzen, wenn sie noch die automatisch gesetzten sind
		if (!vorher || S.title.text === vorher.titel) S.title.text = t.titel;
		if (!vorher || S.sub.text === vorher.sub) S.sub.text = t.sub;
		if (!vorher || !S.note || !S.note.text || S.note.text === vorher.widmung) S.note = { on: true, text: t.widmung, auto: true };
	}
	farbeAnwenden(S, fid);
}

/** Datum/Uhrzeit des Himmels ändern (Widmung folgt, solange sie automatisch ist) @param {any} S @param {{date?: string, min?: number}} w */
export function himmelZeit(S, w) {
	if (!S.sky) return;
	const alt = skyLabel(S.sky);
	Object.assign(S.sky, w);
	if (!S.note || !S.note.text || S.note.text === alt) S.note = { on: true, text: skyLabel(S.sky), auto: true };
}

/** Eigenschaften-Zeile an/aus: Widmung folgt, solange sie noch die automatische ist @param {any} S @param {boolean} an */
export function eigenschaftenSetzen(S, an) {
	if (!S.sternbild) return;
	const alt = sternbildTexte(S.sternbild.id, S.sternbild.eigen !== false).widmung;
	S.sternbild.eigen = an;
	if (!S.note || !S.note.text || S.note.text === alt) S.note = { on: true, text: sternbildTexte(S.sternbild.id, an).widmung, auto: true };
}
