// Bedienung „Motiv“ im Bereich Stil (neuer Editor): Stadtkarte · Sternenhimmel · Sternzeichen,
// Sternzeichen-/Sternbild-Auswahl mit kleinen, live gezeichneten Vorschaubildern und Farbwelten.
import { app as appUntyped } from './app.js';
import { $ } from './basis.js';
import { change } from './zustand.js';
import { loadSky } from '../themen/himmel.js';
import { HIMMEL_FARBEN, STERNBILDER, STERNZEICHEN, himmelFarbe, istTierkreis, ladeSternbilder, sternbildSVG } from '../themen/sternbild.js';
import { eigenschaftenSetzen, farbeAnwenden, himmelZeit, motivSetzen } from './motiv.js';
import { stilSetzen } from './neu.js';

/** @type {any} */
const app = appUntyped;

/** Kleines Vorschaubild eines Sternbilds (SVG direkt im Knopf) @param {string} id @param {string} fid */
const mini = (id, fid) => `<svg viewBox="0 0 120 120" aria-hidden="true">${sternbildSVG({ id, farbe: fid, kreis: false, fern: false }, 0, 0, 120, 120)}</svg>`;

/** Vorschaubilder in der aktuellen Farbe zeichnen (erst wenn die Daten da sind) */
let miniFarbe = '';
function minisZeichnen() {
	const fid = (app.S && app.S.hfarbe) || 'nacht';
	if (fid === miniFarbe) return;
	ladeSternbilder().then(() => {
		miniFarbe = fid;
		document.querySelectorAll('#nsBox [data-sb]').forEach((b) => {
			const t = /** @type {HTMLElement} */ (b).querySelector('.ns-sb-bild');
			if (t) t.innerHTML = mini(/** @type {string} */ (/** @type {HTMLElement} */ (b).dataset.sb), fid);
		});
	});
}

/**
 * @param {(fn: () => void) => void} smooth weiche Überblendung
 */
export function initMotivNeu(smooth) {
	/** @param {typeof STERNZEICHEN | typeof STERNBILDER} liste */
	const knoepfe = (liste) => liste.map((s) => `<button type="button" role="radio" data-sb="${s.id}" title="${s.latein}"><span class="ns-sb-bild"></span><span class="nm">${s.name}</span></button>`).join('');
	/** @type {HTMLElement} */ ($('nsZeichen')).innerHTML = knoepfe(STERNZEICHEN);
	/** @type {HTMLElement} */ ($('nsBilder')).innerHTML = knoepfe(STERNBILDER);
	/** @type {HTMLElement} */ ($('nsFarben')).innerHTML = HIMMEL_FARBEN.map((f) => `<button type="button" role="radio" data-hf="${f.id}" title="${f.name}"><i style="background:${f.papier};color:${f.stern}"></i><span>${f.name}</span></button>`).join('');

	document.querySelectorAll('#nsMotiv [data-motiv]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = async () => {
			const m = /** @type {'karte'|'sterne'|'sternbild'} */ (el.dataset.motiv);
			if (!app.S || (app.S.motif || 'karte') === m) return;
			if (m !== 'karte') await (m === 'sterne' ? loadSky() : ladeSternbilder());
			smooth(() =>
				change(() => {
					motivSetzen(app.S, m);
					// zurück zur Karte: Papier und Schrift wieder passend zum Kartenstil
					if (m === 'karte') stilSetzen(app.S, (app.S.karte && app.S.karte.stil) || 'stadtplan');
				})
			);
		};
	});
	document.querySelectorAll('#nsBox [data-sb]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = async () => {
			await ladeSternbilder();
			document.querySelectorAll('#nsBox [data-sb]').forEach((x) => x.classList.toggle('on', x === el));
			smooth(() => change(() => motivSetzen(app.S, 'sternbild', { id: el.dataset.sb })));
		};
	});
	document.querySelectorAll('#nsFarben [data-hf]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = () => smooth(() => change(() => farbeAnwenden(app.S, el.dataset.hf)));
	});
	const datum = /** @type {HTMLInputElement} */ ($('nsDatum')),
		zeit = /** @type {HTMLInputElement} */ ($('nsZeit'));
	datum.onchange = () => /^\d{4}-\d{2}-\d{2}$/.test(datum.value) && change(() => himmelZeit(app.S, { date: datum.value }));
	zeit.onchange = () => {
		const m = zeit.value.match(/^(\d{1,2}):(\d{2})/);
		if (m) change(() => himmelZeit(app.S, { min: +m[1] * 60 + +m[2] }));
	};
	/** @param {string} id @param {(S:any, v:boolean)=>void} fn */
	const schalter = (id, fn) => {
		const i = /** @type {HTMLInputElement} */ ($(id));
		i.onchange = () => change(() => fn(app.S, i.checked));
	};
	schalter('nsLinien', (S, v) => S.sky && (S.sky.lines = v));
	schalter('nsNamen', (S, v) => S.sky && (S.sky.names = v));
	schalter('nsMilch', (S, v) => S.sky && (S.sky.mw = v));
	schalter('nsKreis', (S, v) => S.sternbild && (S.sternbild.kreis = v));
	schalter('nsFern', (S, v) => S.sternbild && (S.sternbild.fern = v));
	schalter('nsSymbol', (S, v) => S.sternbild && (S.sternbild.symbol = v));
	schalter('nsEigen', (S, v) => eigenschaftenSetzen(S, v));
}

/** Anzeige mit dem Zustand abgleichen */
export function syncMotivNeu() {
	const S = app.S;
	if (!S) return;
	const m = S.motif === 'sterne' || S.motif === 'sternbild' ? S.motif : 'karte';
	document.body.classList.toggle('motiv-sterne', m === 'sterne');
	document.body.classList.toggle('motiv-sternbild', m === 'sternbild');
	document.querySelectorAll('#nsMotiv [data-motiv]').forEach((b) => {
		const on = /** @type {HTMLElement} */ (b).dataset.motiv === m;
		b.classList.toggle('on', on);
		b.setAttribute('aria-checked', String(on));
	});
	document.querySelectorAll('#nsBox .ns-teil').forEach((t) => {
		/** @type {HTMLElement} */ (t).hidden = !String(/** @type {HTMLElement} */ (t).dataset.fuer).split(' ').includes(m);
	});
	if (m === 'karte') return;
	const fid = himmelFarbe(S.hfarbe).id;
	document.querySelectorAll('#nsFarben [data-hf]').forEach((b) => {
		const on = /** @type {HTMLElement} */ (b).dataset.hf === fid;
		b.classList.toggle('on', on);
		b.setAttribute('aria-checked', String(on));
	});
	if (m === 'sterne' && S.sky) {
		/** @type {HTMLInputElement} */ ($('nsDatum')).value = S.sky.date || '';
		const min = S.sky.min || 0;
		/** @type {HTMLInputElement} */ ($('nsZeit')).value = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
		/** @type {HTMLInputElement} */ ($('nsLinien')).checked = S.sky.lines !== false;
		/** @type {HTMLInputElement} */ ($('nsNamen')).checked = !!S.sky.names;
		/** @type {HTMLInputElement} */ ($('nsMilch')).checked = S.sky.mw !== false;
	}
	if (m === 'sternbild' && S.sternbild) {
		document.querySelectorAll('#nsBox [data-sb]').forEach((b) => {
			const on = /** @type {HTMLElement} */ (b).dataset.sb === S.sternbild.id;
			b.classList.toggle('on', on);
			b.setAttribute('aria-checked', String(on));
		});
		/** @type {HTMLInputElement} */ ($('nsKreis')).checked = S.sternbild.kreis !== false;
		/** @type {HTMLInputElement} */ ($('nsFern')).checked = S.sternbild.fern !== false;
		// Symbol und Eigenschaften gibt es nur bei den zwölf Tierkreiszeichen
		const tk = istTierkreis(S.sternbild.id);
		/** @type {HTMLElement} */ ($('nsSymbolBox')).hidden = !tk;
		/** @type {HTMLElement} */ ($('nsEigenBox')).hidden = !tk;
		/** @type {HTMLInputElement} */ ($('nsSymbol')).checked = S.sternbild.symbol !== false;
		/** @type {HTMLInputElement} */ ($('nsEigen')).checked = S.sternbild.eigen !== false;
		minisZeichnen();
	}
}
