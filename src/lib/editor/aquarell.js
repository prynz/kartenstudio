// Aquarell (neuer Editor, nur Stil „Aquarell“ der Stadtkarte): Gewässer wie mit Wasserfarbe gemalt
// (ausgefranster Rand, Farbe sammelt sich am Rand, Pigment-Wolken, Körnung) + Papierstruktur.
// Alles als SVG mit Filtern → am Bildschirm, im Download und im Druck gleich, in jeder Größe scharf.
// Kein eigener Zustand: an = Stil hat `aquarell: true`; Farbe = Wasserfarbe des Stils (bzw. eigene Farbe aus „Farben“).
import { app as appUntyped } from './app.js';
import { liveStil, kartenFarben } from '../karte/live-stile.js';

/** @type {any} */
const app = appUntyped;

/** Ist der Effekt zu sehen? (Stadtkarte im Stil mit Aquarell) @param {any} [S] */
export function aquarellAn(S = app.S) {
	return !!S && (!S.motif || S.motif === 'karte') && !!liveStil(S.karte && S.karte.stil).aquarell;
}

/** Farbe des Wassers (Stil oder eigene Wasserfarbe) @param {any} [S] */
export function wasserFarbe(S = app.S) {
	const F = kartenFarben(S && S.karte);
	return (F && F.wasser) || '#3f7cc4';
}

/**
 * Aquarell-Filter: Rand verschieben (grob + fein ausgefranst), Farbe sammelt sich am Rand,
 * Pigment-Wolken im Inneren, Körnung des Papiers. Werte in Poster-Einheiten → gleich in jeder Druckgröße.
 * @param {string} id @param {number} seed @param {number} k Größenfaktor
 * @param {string} [bereich] feste Filterfläche in Poster-Einheiten (Wasser: nur die Kartenfläche, nicht die ganze geladene Gegend)
 */
function filterDef(id, seed, k = 1, bereich = '', ver = 1) {
	const fl = bereich || 'x="-25%" y="-25%" width="150%" height="150%"';
	return `<filter id="${id}" ${fl} color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${(0.008 / k).toFixed(4)}" numOctaves="3" seed="${seed}" result="n1"/>
<feDisplacementMap in="SourceGraphic" in2="n1" scale="${(70 * k * ver).toFixed(1)}" xChannelSelector="R" yChannelSelector="B" result="f1"/>
<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="${seed + 3}" result="n2"/>
<feDisplacementMap in="f1" in2="n2" scale="${(9 * Math.sqrt(k) * Math.sqrt(ver)).toFixed(1)}" xChannelSelector="G" yChannelSelector="R" result="f2"/>
<feGaussianBlur in="f2" stdDeviation="1.4" result="weich"/>
<feGaussianBlur in="f2" stdDeviation="${(13 * Math.sqrt(k)).toFixed(1)}" result="innen"/>
<feComposite in="weich" in2="innen" operator="arithmetic" k2="1" k3="-1" result="rand"/>
<feTurbulence type="fractalNoise" baseFrequency="${(0.016 / k).toFixed(4)}" numOctaves="3" seed="${seed + 7}" result="n3"/>
<feColorMatrix in="n3" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.2 0 0 0 -0.5" result="wolke"/>
<feComposite in="weich" in2="wolke" operator="arithmetic" k1="1" result="koerper"/>
<feComposite in="koerper" in2="rand" operator="arithmetic" k2="0.6" k3="0.95" result="farbe"/>
<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="${seed + 11}" result="n4"/>
<feColorMatrix in="n4" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.7 0 0 0 0.6" result="korn"/>
<feComposite in="farbe" in2="korn" operator="arithmetic" k1="1"/>
</filter>`;
}

/* ---------- Wasser als Aquarell ---------- */
/** @typedef {{key: string, flaechen: string, fluesse: {d: string, w: number}[]}} Wasser */
/** Gewässer der Live-Karte in Kartenkoordinaten (von neu.js geliefert) @type {Wasser|null} */
let WASSER = null;
/** neu.js setzt hier die aktuellen Gewässer @param {Wasser|null} w */
export function wasserSetzen(w) {
	WASSER = w;
}
export const wasserDaten = () => WASSER;

/**
 * Gewässer als Aquarell – liegt in der Kartenansicht (bewegt sich mit), Filter in Poster-Einheiten.
 * @param {any} g geo() @param {string} vt Transform der Kartenansicht (ohne translate)
 */
function wasserSVG(g, vt) {
	if (!WASSER || (!WASSER.flaechen && !WASSER.fluesse.length)) return '';
	const z = app.S.view.z;
	const c = wasserFarbe();
	// feiner Rand in derselben Farbe schließt Nähte zwischen Kartenkacheln (sonst dunkle Linie durch den Rand-Effekt)
	let inhalt = WASSER.flaechen ? `<path d="${WASSER.flaechen}" fill="${c}" stroke="${c}" stroke-width="${(1.4 / z).toFixed(3)}" stroke-linejoin="round"/>` : '';
	for (const f of WASSER.fluesse) inhalt += `<path d="${f.d}" fill="none" stroke="${c}" stroke-width="${(f.w / z).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
	return `<g id="aquaWasser" filter="url(#aqW)" opacity=".85"><g transform="translate(${g.mx},${g.my})"><g id="aquaWasserAnsicht" transform="${vt}">${inhalt}</g></g></g>`;
}

/**
 * Aquarell-Wasser in der Kartenfläche, beschnitten auf die Kartenform.
 * @param {any} g geo() @param {string} vt Transform der Kartenansicht (ohne translate)
 */
export function aquarellSVG(g, vt) {
	if (!aquarellAn()) return '';
	const w = wasserSVG(g, vt);
	if (!w) return '';
	const defs = `<defs>${filterDef('aqW', 38, 0.45, `filterUnits="userSpaceOnUse" x="-30" y="-30" width="${(g.W + 60).toFixed(1)}" height="${(g.H + 60).toFixed(1)}"`, 0.4)}</defs>`;
	// cMap liegt in Karten-Koordinaten → hin- und zurückschieben; Filter bleiben in Poster-Einheiten
	const t = `${g.mx},${g.my}`;
	return `<g id="aquarell" clip-path="url(#cIn)" pointer-events="none">${defs}<g transform="translate(${t})"><g clip-path="url(#cMap)"><g transform="translate(${-g.mx},${-g.my})">${w}</g></g></g></g>`;
}

/** Papierstruktur über dem ganzen Poster (feine Fasern + leichte Wolken) @param {any} g */
export function aquaPapierSVG(g) {
	if (!aquarellAn()) return '';
	return `<defs><filter id="aqP" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" seed="5" result="f"/><feColorMatrix in="f" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.37  0 0 0 0 0.26  -0.7 0 0 0 0.42" result="faser"/><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="9" result="w"/><feColorMatrix in="w" type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.3  0.5 0 0 0 -0.18" result="wolke"/><feMerge><feMergeNode in="wolke"/><feMergeNode in="faser"/></feMerge></filter></defs><rect id="aquaPapier" width="${g.W.toFixed(1)}" height="${g.H.toFixed(1)}" filter="url(#aqP)" opacity=".32" pointer-events="none"/>`;
}
