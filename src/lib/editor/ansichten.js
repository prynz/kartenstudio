// @ts-nocheck
// Ansichten neben dem Poster (nach Vorbild großer Poster-Shops, eigene Umsetzung):
// „Live“ = der Editor, dazu ein kleiner Film und Produktbilder (Rahmen an der Wand, Nahaufnahme,
// Detail, Rahmenecke, Wohnzimmer). Alles wird aus DEINEM Poster gezeichnet – keine Fotos,
// keine Videos von außen: ein Bild des Posters (wie die Wandansicht) in CSS-Szenen.
import './ansichten.css';
import { app } from './app.js';
import { alsBild, buildSVG, geo } from './zeichnen.js';
import { product, FRAMES, wallScene } from './mockup.js';
import { liveAn, karteBild, karteBildLive } from './neu.js';
import { folieVon, kanteVon } from '../shop/katalog.js';
import { paperOrFree } from './druck.js';
import { leinwandHTML, leinwand3dBinden } from './leinwand3d.js';
import { reducedMotion } from './animation.js';

const ANSICHTEN = [
	{ id: 'live', name: 'Live', lang: 'Live-Vorschau zum Bearbeiten' },
	{ id: 'film', name: 'Film', lang: 'Kurzer Film deines Posters', film: true },
	{ id: 'rahmen', name: 'Rahmen', lang: 'Im Rahmen an der Wand' },
	{ id: 'nah', name: 'Nah', lang: 'Nahaufnahme' },
	{ id: 'detail', name: 'Detail', lang: 'Detail des Motivs' },
	{ id: 'ecke', name: 'Ecke', lang: 'Rahmenecke' },
	{ id: 'raum', name: 'Raum', lang: 'Im Wohnzimmer' },
	{ id: 'leinwand', name: '3D', lang: 'Leinwand in 3D – mit Kante und Umschlag', nurLeinwand: true },
	{ id: 'glanz', name: 'Glanz', lang: 'Metallic-Folie im Licht – bewege die Maus über das Poster', nurFolie: true }
];
/** Ansichten, die zum gewählten Produkt passen (Leinwand: 3D statt Rahmen/Ecke) */
function liste() {
	const lw = istLeinwand();
	const fo = !!app.S && product(app.S).type === 'folie';
	return ANSICHTEN.filter((a) => (a.nurFolie ? fo : a.nurLeinwand ? lw : !(lw && (a.id === 'rahmen' || a.id === 'ecke'))));
}
const istLeinwand = () => !!app.S && product(app.S).type === 'leinwand';

/** Daten für die Leinwand-Szene */
export function leinwandDaten() {
	const P = product(app.S);
	const Z = paperOrFree(app.S);
	const papier = (app.S.lay && app.S.lay.papier) || (app.S.bg && app.S.bg !== 'none' ? app.S.bg : '#ffffff');
	return { url, wcm: Z.w, hcm: Z.h, kante: kanteVon(P) || 'spiegel', papier };
}

/** Posterbild holen (für das 3D-Fenster im Bereich Fertig) */
export async function posterBild() {
	if (schluessel() !== bildKey || !url) {
		await bildRechnen();
		while (laeuft) await new Promise((r) => setTimeout(r, 60));
	}
	return url;
}

/** Leinwand-Bühne nach Moduswechsel neu zeichnen */
export function leinwandNeu() {
	if (buehne && app.ansicht === 'leinwand') buehneZeichnen();
}

let leiste = null,
	buehne = null,
	url = '',
	bildKey = '',
	timer = 0,
	szKey = '';

/** Sichtbar nur im neuen Editor mit geladenem Poster, nicht in der Produkt-Wandansicht */
function sichtbar() {
	const B = document.body.classList;
	return !!app.DATA && !!app.S && B.contains('wiz-on') && !B.contains('mk-on');
}

/** Schlüssel des Posterbilds: alles außer der Produktwahl (+ Folie) */
function schluessel() {
	const { product: _p, ...rest } = app.S;
	return JSON.stringify([rest, folieVon(product(app.S)), app.DATA && app.DATA.place]);
}

// Zwei Bilder: ein schnelles kleines für die Leiste (gleich nach jeder Änderung) und – nur wenn eine
// große Ansicht offen ist – ein scharfes in der Größe, in der das Poster dort wirklich erscheint
// (Nah/Detail/Ecke zeigen das Poster mehrfach vergrößert; ein kleines Bild wirkte dort verschwommen).
const KLEIN = 1000;
const GROSS_MAX = 4200;
/** Wie breit das Poster in der großen Ansicht ist – Anteil an der Bühnenbreite */
const ANTEIL = { film: 1.3, rahmen: 0.5, nah: 0.95, detail: 1.65, ecke: 1.5, raum: 0.45, leinwand: 0.6, glanz: 0.55 };
let gross = '',
	grossKey = '',
	grossPx = 0,
	laeuft = false,
	nochmal = false;

/** Nötige Bildbreite für die offene große Ansicht (0 = keine) */
function zielPx() {
	const id = app.ansicht;
	if (!id || id === 'live' || !buehne) return 0;
	const w = buehne.clientWidth || 1000;
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	return Math.round(Math.min(GROSS_MAX, w * (ANTEIL[id] || 1) * dpr));
}

function grossDa() {
	return !!gross && grossKey === bildKey;
}

function setzeBilder() {
	if (!url) return;
	const g = grossDa() ? gross : url;
	document.querySelectorAll('.av-img').forEach((el) => {
		const ziel = buehne && buehne.contains(el) ? g : url;
		if (el.getAttribute('src') !== ziel) el.setAttribute('src', ziel);
	});
	document.querySelectorAll('.av-lade').forEach((el) => el.classList.remove('av-lade'));
}

/** Posterbild in Breite w (Bildpunkte), Kartenbild vorher passend gerechnet */
async function posterRechnen(w) {
	if (liveAn()) {
		// kleines Bild: Karte direkt von der Live-Vorschau übernehmen (schon gezeichnet), sonst rechnen
		const b = w <= KLEIN ? await karteBildLive().catch(() => null) : null;
		if (!b) await karteBild(Math.min(GROSS_MAX, w)).catch(() => null);
	}
	// w = Breite des Posterbilds (die Szenen geben die Posterbreite vor, nicht die lange Seite)
	const breite = w;
	return alsBild(buildSVG(true), breite);
}

function weg(u) {
	if (u) setTimeout(() => URL.revokeObjectURL(u), 1500);
}

async function bildRechnen() {
	// nie zwei Rechnungen gleichzeitig (jede braucht eine unsichtbare Karte) – danach den neuesten Stand
	if (laeuft) {
		nochmal = true;
		return;
	}
	laeuft = true;
	try {
		for (let runde = 0; runde < 4; runde++) {
			const key = schluessel();
			if (key !== bildKey || !url) {
				const u = await posterRechnen(KLEIN);
				if (schluessel() !== key) {
					URL.revokeObjectURL(u);
					continue;
				}
				weg(url);
				url = u;
				bildKey = key;
				setzeBilder();
			}
			const ziel = zielPx();
			if (ziel > KLEIN * 1.15 && !(grossDa() && grossPx >= ziel * 0.9)) {
				const u = await posterRechnen(ziel);
				if (schluessel() !== key) {
					URL.revokeObjectURL(u);
					continue;
				}
				weg(gross);
				gross = u;
				grossKey = key;
				grossPx = ziel;
				setzeBilder();
			}
			break;
		}
	} catch (e) {
		console.warn('Ansichten', e);
	} finally {
		laeuft = false;
		if (nochmal) {
			nochmal = false;
			planen(80);
		}
	}
}

/** Muss neu gerechnet werden? */
function veraltet() {
	if (schluessel() !== bildKey || !url) return true;
	const ziel = zielPx();
	return ziel > KLEIN * 1.15 && !(grossDa() && grossPx >= ziel * 0.9);
}

function planen(ms) {
	clearTimeout(timer);
	timer = window.setTimeout(() => {
		const go = () => bildRechnen();
		if (app.ansicht && app.ansicht !== 'live') go();
		else if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 600 });
		else go();
	}, ms);
}

/** Rahmen-Daten für die Szenen */
function rahmenStil() {
	const P = product(app.S);
	const g = geo();
	const gerahmt = P.type === 'gerahmt';
	const fr = (FRAMES[P.frame] || FRAMES.schwarz).css;
	const papier = (app.S.lay && app.S.lay.papier) || (app.S.bg && app.S.bg !== 'none' ? app.S.bg : '#ffffff');
	return {
		gerahmt,
		mat: gerahmt && !!P.mat,
		folie: !!folieVon(P),
		typ: P.type,
		stil: `--ar:${(g.W / g.H).toFixed(4)};--frame:${fr};--paper:${papier};`
	};
}

/** Poster-Objekt (gerahmt oder ohne Rahmen), Bild + Glanz */
function poster(R, extra = '') {
	// Glanz nur, wo das Material glänzt: Glas im Rahmen (über Papier + Passepartout), Acrylglas, Alu.
	// Mattes Papier, Leinwand und Download glänzen nicht – außer die Glanzfolie selbst.
	const art = R.gerahmt ? 'glas' : R.typ === 'acryl' ? 'acryl' : R.typ === 'alu' ? 'alu' : '';
	// Metallic-Folie: Metallverlauf durch die Folien-Maske (--fo-maske, folie-druck.js); Glanzfolie nur als Reflex
	const imPapier =
		(art === 'acryl' || art === 'alu' ? `<i class="av-glanz av-${art}"></i>` : '') + (R.typ === 'folie' ? '<i class="fo-metall"></i>' : R.folie ? '<i class="av-glanz av-folie"></i>' : '');
	return `<div class="av-p${R.gerahmt ? ' av-gerahmt' : ''}${R.mat ? ' av-mat' : ''}${extra}"><div class="av-papier"><img class="av-img" alt="" draggable="false"${url ? ` src="${url}"` : ''}>${imPapier}</div>${art === 'glas' ? '<i class="av-glanz av-glas"></i>' : ''}</div>`;
}

/** Szene als HTML (dieselbe Szene in groß und als Bildchen) */
function szene(id) {
	const R = rahmenStil();
	const wand = 'av-wand';
	if (id === 'leinwand') return `<div class="av-sz av-lw">${leinwandHTML({ ...leinwandDaten(), mini: true })}</div>`;
	if (id === 'raum') return `<div class="av-sz av-raum">${wallScene(product(app.S)).replace(/class="mk-img"/g, 'class="mk-img av-img"')}</div>`;
	if (id === 'film')
		return `<div class="av-sz ${wand} av-film" style="${R.stil}"><div class="av-licht"></div><div class="av-kamera">${poster(R)}</div></div>`;
	if (id === 'rahmen') return `<div class="av-sz ${wand}" style="${R.stil}"><div class="av-licht"></div><div class="av-fenster"></div>${poster({ ...R, gerahmt: true, mat: R.mat || !R.gerahmt })}</div>`;
	if (id === 'nah') return `<div class="av-sz av-tisch av-nah" style="${R.stil}">${poster({ ...R, gerahmt: false, mat: false })}<div class="av-licht"></div></div>`;
	if (id === 'detail')
		return `<div class="av-sz av-tisch av-detail" style="${R.stil}"><div class="av-scharf">${poster({ ...R, gerahmt: false, mat: false })}</div><div class="av-unscharf" aria-hidden="true">${poster({ ...R, gerahmt: false, mat: false })}</div></div>`;
	if (id === 'glanz')
		return `<div class="av-sz av-tisch av-glanzbuehne" style="${R.stil}"><div class="av-glanz-kippe">${poster({ ...R, gerahmt: false, mat: false })}</div><p class="av-glanz-tipp">Bewege die Maus oder den Finger über das Poster</p></div>`;
	if (id === 'ecke') return `<div class="av-sz ${wand} av-ecke" style="${R.stil}"><div class="av-licht"></div>${poster({ ...R, gerahmt: true, mat: R.mat || !R.gerahmt })}</div>`;
	return '';
}

function leisteBauen() {
	leiste = document.createElement('div');
	leiste.className = 'av-leiste';
	leiste.id = 'avLeiste';
	leiste.setAttribute('role', 'tablist');
	leiste.setAttribute('aria-label', 'Ansichten');
	buehne = document.createElement('div');
	buehne.className = 'av-buehne';
	buehne.id = 'avBuehne';
	buehne.hidden = true;
	const stage = document.querySelector('.stage');
	stage.appendChild(buehne);
	stage.appendChild(leiste);
	leiste.addEventListener('click', (e) => {
		const b = e.target.closest('[data-av]');
		if (b) waehlen(b.dataset.av);
	});
	leiste.addEventListener('keydown', (e) => {
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		e.preventDefault();
		const L = liste();
		const i = L.findIndex((a) => a.id === (app.ansicht || 'live'));
		const n = (i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length;
		waehlen(L[n].id);
		leiste.querySelector(`[data-av="${L[n].id}"]`).focus();
	});
	leinwand3dBinden(() => leinwandNeu());
	buehne.addEventListener('click', (e) => {
		if (e.target.closest('.av-zurueck')) waehlen('live');
		const p = e.target.closest('.av-pause');
		if (p) {
			const an = buehne.classList.toggle('av-angehalten');
			p.setAttribute('aria-label', an ? 'Film abspielen' : 'Film anhalten');
			p.innerHTML = an ? ICON_PLAY : ICON_PAUSE;
		}
	});
}

const ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor"/></svg>';

/** Bildchen der Leiste (nur neu, wenn sich Rahmen/Format/Folie ändern) */
function leisteZeichnen() {
	const R = rahmenStil();
	const key = JSON.stringify([R, liste().length, product(app.S).room, product(app.S).wall, product(app.S).type, kanteVon(product(app.S)), app.ansicht, paperOrFree(app.S)]);
	if (key === szKey) return;
	szKey = key;
	const akt = app.ansicht || 'live';
	leiste.innerHTML = liste().map(
		(a) =>
			`<button type="button" class="av-t${a.id === akt ? ' on' : ''}${url ? '' : ' av-lade'}" role="tab" aria-selected="${a.id === akt}" tabindex="${a.id === akt ? 0 : -1}" data-av="${a.id}" aria-label="${a.lang}" title="${a.lang}"><span class="av-mini">${
				a.id === 'live' ? `<span class="av-sz av-live-mini" style="${R.stil}">${poster({ ...R, gerahmt: false, mat: false })}</span>` : szene(a.id)
			}</span>${a.film ? `<i class="av-play">${ICON_PLAY}</i>` : ''}${a.id === 'live' ? '<b>Live</b>' : a.id === 'leinwand' ? '<b>3D</b>' : a.id === 'glanz' ? '<b>Glanz</b>' : ''}</button>`
	).join('');
	if (akt !== 'live') buehneZeichnen();
}

function buehneZeichnen() {
	const id = app.ansicht;
	const a = ANSICHTEN.find((x) => x.id === id);
	buehne.classList.remove('av-angehalten');
	if (id === 'leinwand') {
		buehne.innerHTML = `<div class="av-gross av-gross-lw">${leinwandHTML(leinwandDaten())}</div><button type="button" class="av-zurueck">Zurück zur Live-Vorschau</button>`;
		if (!url) buehne.querySelectorAll('.lw3').forEach((p) => p.classList.add('av-lade'));
		return setzeBilder();
	}
	buehne.innerHTML = `<div class="av-gross">${szene(id)}</div>${
		a && a.film && !reducedMotion() ? `<button type="button" class="av-pause" aria-label="Film anhalten">${ICON_PAUSE}</button>` : ''
	}<button type="button" class="av-zurueck">Zurück zur Live-Vorschau</button><p class="av-hinweis">Darstellung · im Druck wirken Glanz und Farben je nach Licht etwas anders</p>`;
	if (!url) buehne.querySelectorAll('.av-p').forEach((p) => p.classList.add('av-lade'));
	setzeBilder();
}

/** Ansicht wählen */
export function waehlen(id) {
	if (!leiste) return;
	const vorher = app.ansicht || 'live';
	app.ansicht = id;
	leiste.querySelectorAll('[data-av]').forEach((b) => {
		const on = b.dataset.av === id;
		b.classList.toggle('on', on);
		b.setAttribute('aria-selected', String(on));
		b.tabIndex = on ? 0 : -1;
	});
	szKey = '';
	const live = id === 'live';
	document.body.classList.toggle('av-an', !live);
	buehne.hidden = live;
	if (!live) {
		buehneZeichnen();
		if (!reducedMotion() && vorher === 'live') buehne.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
		if (veraltet()) planen(0);
	}
}

/** Nach jedem Zeichnen (aus zoom()) – prüft, ob Bilder/Leiste neu müssen */
export function ansichtenSync() {
	const an = sichtbar();
	if (!leiste) {
		if (!an) return;
		leisteBauen();
	}
	document.body.classList.toggle('av-leiste-an', an);
	leiste.hidden = !an;
	if (!an) {
		if (app.ansicht && app.ansicht !== 'live') waehlen('live');
		return;
	}
	if (app.ansicht && !liste().some((a) => a.id === app.ansicht)) waehlen('live');
	leisteZeichnen();
	if (veraltet()) planen(app.ansicht && app.ansicht !== 'live' ? 200 : 250);
}
