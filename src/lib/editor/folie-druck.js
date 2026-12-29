// @ts-nocheck
// Metallic-Folie (Produkt „folie“, bald bestellbar): Straßen, Wasser und Schrift in echter Gold-/Silberfolie.
//
// Prinzip (wie bei Folien-Druckpartnern üblich): EINE Druckdatei – wo sie reinweiß (#FFFFFF) ist, liegt
// Folie, alles andere wird normal gedruckt (echtes Weiß, das keine Folie sein soll, wird zu #FEFEFE).
// Dafür rechnen wir das Poster zusätzlich als MASKE: Folie weiß, alles andere schwarz
// (Folien-Teile stehen im Kartenstil unter „folie“, die Schrift über folieDefs()).
//
// Am Bildschirm wird aus derselben Maske eine Glanz-Ebene: ein Metallverlauf, der nur durch die
// Maske sichtbar ist (CSS-Maske, Variable --fo-maske) – über der Live-Vorschau, den Ansichten und der
// Wandansicht. Beim Verschieben der Karte passt die Maske kurz nicht → Glanz blendet aus und kommt
// nach der Neuberechnung wieder.
import './folie-druck.css';
import { app } from './app.js';
import { buildSVG, geo } from './zeichnen.js';
import { karteBild, karteMaske, liveAn } from './neu.js';
import { product } from './mockup.js';
import { reducedMotion } from './animation.js';
import { MW } from './basis.js';

/** Ist das Poster ein Folien-Druck? */
export const istFolienDruck = (S = app.S) => !!S && !!S.product && S.product.type === 'folie';

const PX = 1400; // Breite der Masken-Bilder am Bildschirm
let maskeUrl = '',
	maskeKey = '',
	laeuft = false,
	nochmal = false,
	timer = 0;

/** Schlüssel der Maske: alles am Poster außer Raum/Wand/Rahmen */
function schluessel() {
	const { product: P, ...rest } = app.S;
	return JSON.stringify([rest, P && P.folieText !== false, app.DATA && app.DATA.place]);
}

/** Svg → Bild mit Deckkraft = Helligkeit (weiß = Folie sichtbar, schwarz = durchsichtig) */
async function alsMaske(svg, w) {
	const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
	try {
		const img = new Image();
		await new Promise((ok, nein) => {
			img.onload = ok;
			img.onerror = nein;
			img.src = u;
		});
		await img.decode().catch(() => {});
		if (svg.includes('data:image')) await new Promise((r) => setTimeout(r, 150));
		const c = document.createElement('canvas');
		c.width = w;
		c.height = Math.max(1, Math.round((w * (img.naturalHeight || 1)) / (img.naturalWidth || 1)));
		const x = c.getContext('2d', { willReadFrequently: true });
		x.fillStyle = '#000';
		x.fillRect(0, 0, c.width, c.height);
		x.drawImage(img, 0, 0, c.width, c.height);
		const d = x.getImageData(0, 0, c.width, c.height);
		const a = d.data;
		for (let i = 0; i < a.length; i += 4) {
			a[i + 3] = a[i];
			a[i] = a[i + 1] = a[i + 2] = 255;
		}
		x.putImageData(d, 0, 0);
		return { canvas: c, daten: d };
	} finally {
		URL.revokeObjectURL(u);
	}
}

/**
 * Masken-SVG des Posters (Folie weiß, Rest schwarz) – Kartenmaske vorher in Breite px gerechnet.
 * @param {number} px Breite der Kartenfläche
 */
async function maskeSVG(px) {
	const m = await karteMaske(px);
	app.karteBildFuer = m;
	app.folieMaske = true;
	try {
		return buildSVG(true);
	} finally {
		app.karteBildFuer = null;
		app.folieMaske = false;
	}
}

/** Masken-Bild in Posterbreite w (Blob-Adresse, durchsichtig wo keine Folie) */
export async function posterMaske(w) {
	const g = geo();
	const { canvas } = await alsMaske(await maskeSVG(Math.round((w * MW) / g.W)), w);
	const b = await new Promise((r) => canvas.toBlob(r, 'image/png'));
	return URL.createObjectURL(b);
}

async function rechnen() {
	if (laeuft) {
		nochmal = true;
		return;
	}
	laeuft = true;
	try {
		for (let i = 0; i < 3; i++) {
			const key = schluessel();
			if (key === maskeKey && maskeUrl) break;
			const u = await posterMaske(PX);
			if (schluessel() !== key || !istFolienDruck()) {
				URL.revokeObjectURL(u);
				continue;
			}
			const alt = maskeUrl;
			maskeUrl = u;
			maskeKey = key;
			document.documentElement.style.setProperty('--fo-maske', `url("${u}")`);
			if (alt) setTimeout(() => URL.revokeObjectURL(alt), 2000);
			anzeigen();
			break;
		}
	} catch (e) {
		console.warn('Folien-Maske', e);
	} finally {
		laeuft = false;
		if (nochmal) {
			nochmal = false;
			planen(120);
		}
	}
}

function planen(ms) {
	clearTimeout(timer);
	timer = window.setTimeout(rechnen, ms);
}

/** Glanz-Ebene über der Live-Vorschau (in der gemeinsamen Hülle von Poster und Live-Karte) */
function liveEbene() {
	const h = app.poster && app.poster.parentElement;
	if (!h || !h.classList.contains('poster-huelle')) return null;
	let e = h.querySelector(':scope > .fo-live');
	if (!e) {
		e = document.createElement('i');
		e.className = 'fo-metall fo-live';
		e.setAttribute('aria-hidden', 'true');
		h.appendChild(e);
	}
	return e;
}

/** Klassen am body: Glanz an, Gold/Silber, Maske passt zur aktuellen Ansicht */
function anzeigen() {
	const an = istFolienDruck() && liveAn();
	const B = document.body.classList;
	const P = an ? product(app.S) : null;
	B.toggle('fo-druck', an);
	B.toggle('fo-silber', !!P && P.folie === 'silber');
	B.toggle('fo-bereit', an && !!maskeUrl);
	// Live-Vorschau: nur zeigen, wenn die Maske genau zum Poster passt (beim Ziehen ausblenden)
	const e = an ? liveEbene() : null;
	if (e) e.classList.toggle('fo-passt', maskeKey === schluessel());
}

/** Nach jedem Zeichnen (aus zoom()) */
export function folieGlanzSync() {
	if (!app.S || !app.DATA) return;
	anzeigen();
	if (!istFolienDruck() || !liveAn()) return;
	if (schluessel() !== maskeKey || !maskeUrl) planen(maskeUrl ? 650 : 200);
}

/**
 * Druckdatei für den Folien-Druck (Vorbereitung für den Druckpartner): PNG, Folie = reinweiß #FFFFFF,
 * echtes Weiß ohne Folie = #FEFEFE, scharfe Kanten (Folie ab 50 % Maske).
 * @param {number} w Breite in Bildpunkten
 * @returns {Promise<{ url: string, w: number, h: number, folie: number }>} folie = Anteil der Folienfläche
 */
export async function folieDruckdatei(w = 2400) {
	const g = geo();
	const kpx = Math.round((w * MW) / g.W);
	await karteBild(kpx);
	// Grundbild (normal gedruckt) und Maske in gleicher Größe
	const u = URL.createObjectURL(new Blob([buildSVG(true)], { type: 'image/svg+xml' }));
	const grund = await new Promise((ok, nein) => {
		const img = new Image();
		img.onload = () => ok(img);
		img.onerror = nein;
		img.src = u;
	});
	await new Promise((r) => setTimeout(r, 150));
	setTimeout(() => URL.revokeObjectURL(u), 1000);
	const { daten: m } = await alsMaske(await maskeSVG(kpx), w);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = m.height;
	const x = c.getContext('2d', { willReadFrequently: true });
	x.drawImage(grund, 0, 0, c.width, c.height);
	const d = x.getImageData(0, 0, c.width, c.height);
	const a = d.data,
		ma = m.data;
	let n = 0;
	for (let i = 0; i < a.length; i += 4) {
		if (ma[i + 3] >= 128) {
			a[i] = a[i + 1] = a[i + 2] = a[i + 3] = 255;
			n++;
		} else if (a[i] === 255 && a[i + 1] === 255 && a[i + 2] === 255) a[i] = a[i + 1] = a[i + 2] = 254;
		else a[i + 3] = 255;
	}
	x.putImageData(d, 0, 0);
	const b = await new Promise((r) => c.toBlob(r, 'image/png'));
	return { url: URL.createObjectURL(b), w: c.width, h: c.height, folie: n / (a.length / 4) };
}

/** Glanz folgt der Maus/dem Finger (Ansicht „Glanz“ und Live-Vorschau am PC) */
function zeigerLicht() {
	if (reducedMotion()) return;
	let raf = 0;
	document.addEventListener(
		'pointermove',
		(e) => {
			if (!document.body.classList.contains('fo-bereit')) return;
			const ziel = e.target.closest && e.target.closest('.av-glanzbuehne, .poster-huelle');
			if (!ziel) return;
			const r = ziel.getBoundingClientRect();
			const fx = (e.clientX - r.left) / r.width,
				fy = (e.clientY - r.top) / r.height;
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(() => {
				ziel.style.setProperty('--fo-x', `${(fx * 100).toFixed(1)}%`);
				ziel.style.setProperty('--fo-y', `${(fy * 100).toFixed(1)}%`);
				ziel.style.setProperty('--fo-kx', `${((fy - 0.5) * -10).toFixed(2)}deg`);
				ziel.style.setProperty('--fo-ky', `${((fx - 0.5) * 12).toFixed(2)}deg`);
				ziel.classList.add('fo-zeiger');
			});
		},
		{ passive: true }
	);
	document.addEventListener(
		'pointerout',
		(e) => {
			const ziel = e.target.closest && e.target.closest('.av-glanzbuehne, .poster-huelle');
			if (ziel && !ziel.contains(e.relatedTarget)) ziel.classList.remove('fo-zeiger');
		},
		{ passive: true }
	);
}

export function initFolieDruck() {
	zeigerLicht();
	if (typeof window !== 'undefined') {
		// Tests/Fehlersuche: Druckdatei und Maske
		window.__folieDatei = (w) => folieDruckdatei(w).then((r) => ({ w: r.w, h: r.h, folie: r.folie, url: r.url }));
		window.__folieMaske = () => ({ url: maskeUrl, passt: !!app.S && maskeKey === schluessel() });
	}
}
