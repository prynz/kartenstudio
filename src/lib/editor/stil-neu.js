// Bereich „Stil“ im neuen Editor: Kartenstile der Live-Karte (Gezeichnet / Landkarte) + Höhenlinien.
// Vorschaubilder sind feste Bilder (static/vorschau/live/<id>.webp, erzeugt mit tests/vorschaubilder-live.mjs).
import { asset } from '$app/paths';
import { app as appUntyped } from './app.js';
import { $ } from './basis.js';
import { change } from './zustand.js';
import { LIVE_STILE, STIL_KATEGORIEN, inBayern, liveStil } from '../karte/live-stile.js';
import { KONTINENTE } from '../karte/flaggen.js';
import { stilSetzen } from './neu.js';
import { msg } from './ansicht.js';

/** @type {any} */
const app = appUntyped;

/** @param {string} id */
const bild = (id) => asset(/** @type {any} */ (`vorschau/live/${id}.webp`));

/** Luftbild nur in Bayern */
function luftbildOk() {
	const c = app.DATA && app.DATA.center;
	return !!c && inBayern(c[0], c[1]);
}

/**
 * Bedienung verbinden.
 * @param {(fn: () => void) => void} smooth weiche Überblendung
 */
export function initStilNeu(smooth) {
	const karte = (/** @type {import('../karte/live-stile.js').LiveStil} */ s) =>
		`<button type="button" class="wz-card${s.folie ? ' ns-folie' : ''}" role="radio" data-ls="${s.id}" title="${s.desc}"${s.gruppe === 'flagge' ? ` data-kont="${s.kontinent}"${s.beliebt ? ' data-beliebt' : ''} data-land="${s.name.toLowerCase()}"` : ''}><span class="th"><img src="${bild(s.id)}" alt="" loading="lazy" decoding="async">${s.folie ? '<i class="ns-schimmer"></i>' : ''}</span><span class="nm">${s.name}</span>${s.folie ? '<i class="wz-bald-marke">bald</i>' : ''}</button>`;
	// Gezeichnete Stile nach Kategorien: Chips zum Filtern + je Kategorie Überschrift und Raster
	const gez = LIVE_STILE.filter((s) => s.art === 'gezeichnet');
	const kats = STIL_KATEGORIEN.map((k) => ({ ...k, stile: gez.filter((s) => s.gruppe === k.id) })).filter((k) => k.stile.length);
	const ohne = gez.filter((s) => !kats.some((k) => k.id === s.gruppe));
	if (ohne.length) kats.push({ id: 'weitere', name: 'Weitere', satz: '', stile: ohne });
	/** @type {HTMLElement} */ ($('nsGez')).innerHTML = kats
		.map((k) => `<section class="ns-gr" data-kat="${k.id}"><div class="ns-gr-kopf"><b>${k.name}</b><span>${k.stile.length}</span>${/** @type {any} */ (k).bald ? '<em class="wz-bald-marke">bald bestellbar</em>' : ''}${k.satz ? `<small>${k.satz}</small>` : ''}</div>${k.id === 'flagge' ? laenderKopf() : ''}<div class="wz-cards ns-cards">${(k.id === 'flagge' ? [...k.stile].sort((a, b) => Number(!!b.beliebt) - Number(!!a.beliebt) || a.name.localeCompare(b.name, 'de')) : k.stile).map(karte).join('')}</div>${k.id === 'flagge' ? '<p class="ns-land-leer" hidden>Kein Land gefunden.</p>' : ''}</section>`)
		.join('');
	const chips = /** @type {HTMLElement} */ ($('nsKat'));
	chips.innerHTML = [`<button type="button" role="tab" data-kat="" class="on" aria-selected="true">Alle <span>${gez.length}</span></button>`, ...kats.map((k) => `<button type="button" role="tab" data-kat="${k.id}" aria-selected="false">${k.name}</button>`)].join('');
	chips.querySelectorAll('button').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = () => katWaehlen(/** @type {string} */ (el.dataset.kat));
	});
	// Länderfarben: Kontinent-Chips + Suche
	const lk = document.querySelector('#nsGez [data-kat="flagge"]');
	if (lk) {
		lk.querySelectorAll('[data-kont-wahl]').forEach((b) => {
			const el = /** @type {HTMLButtonElement} */ (b);
			el.onclick = () => laenderFiltern(/** @type {string} */ (el.dataset.kontWahl), '');
		});
		const such = /** @type {HTMLInputElement} */ (lk.querySelector('.ns-land-suche input'));
		such.oninput = () => laenderFiltern(LAND.kont, such.value);
		laenderFiltern('beliebt', '');
	}
	/** @type {HTMLElement} */ ($('nsLand')).innerHTML = LIVE_STILE.filter((s) => s.art === 'landkarte').map(karte).join('');
	document.querySelectorAll('#nsBox [data-ls]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		el.onclick = () => {
			const id = /** @type {string} */ (el.dataset.ls);
			if (el.getAttribute('aria-disabled') === 'true' || !app.S) return;
			if (app.S.karte && app.S.karte.stil === id) return;
			// Knopf sofort markieren, Karte folgt
			document.querySelectorAll('#nsBox [data-ls]').forEach((x) => x.classList.toggle('on', x === el));
			const vorher = app.S.product && app.S.product.type;
			smooth(() => change(() => stilSetzen(app.S, id)));
			const neuFolie = !!liveStil(id).folie;
			if (neuFolie && vorher !== 'folie') msg('Vorschau als Metallic-Folie (Gold oder Silber wählst du unter „Fertig“) – bestellbar bald.', 'ok');
			else if (vorher === 'folie' && !neuFolie) msg('Produkt zurück auf „Poster“ – Metallic-Folie gibt es mit den Folien-Stilen.', 'ok');
		};
	});
	const h = /** @type {HTMLInputElement} */ ($('nsHoehen'));
	h.onchange = () => change(() => (app.S.karte = { ...(app.S.karte || {}), hoehen: h.checked }));
}

/** Kopf der Länderfarben: Chips je Kontinent + Suchfeld */
function laenderKopf() {
	return `<div class="ns-laender"><div class="ns-kont" role="tablist">${KONTINENTE.map((k) => `<button type="button" role="tab" data-kont-wahl="${k.id}">${k.name}</button>`).join('')}</div><label class="ns-land-suche"><input type="search" aria-label="Land suchen" placeholder="Land suchen, z. B. Italien" autocomplete="off"></label></div>`;
}

const LAND = { kont: 'beliebt', q: '' };
/**
 * Länderfarben filtern: Kontinent oder Suchtext (Suche gilt für alle Kontinente).
 * @param {string} kont @param {string} q
 */
export function laenderFiltern(kont, q) {
	LAND.kont = kont;
	LAND.q = q;
	const sek = document.querySelector('#nsGez [data-kat="flagge"]');
	if (!sek) return;
	const t = q.trim().toLowerCase();
	let n = 0;
	sek.querySelectorAll('[data-ls]').forEach((b) => {
		const el = /** @type {HTMLElement} */ (b);
		const zeigen = t ? (el.dataset.land || '').includes(t) : kont === 'beliebt' ? el.hasAttribute('data-beliebt') : el.dataset.kont === kont;
		el.hidden = !zeigen;
		if (zeigen) n++;
	});
	sek.querySelectorAll('[data-kont-wahl]').forEach((b) => {
		const on = !t && /** @type {HTMLElement} */ (b).dataset.kontWahl === kont;
		b.classList.toggle('on', on);
		b.setAttribute('aria-selected', String(on));
	});
	const leer = /** @type {HTMLElement|null} */ (sek.querySelector('.ns-land-leer'));
	if (leer) leer.hidden = n > 0;
	const such = /** @type {HTMLInputElement|null} */ (sek.querySelector('.ns-land-suche input'));
	if (such && such.value !== q) such.value = q;
}

/**
 * Nur eine Kategorie zeigen ('' = alle).
 * @param {string} kat
 */
export function katWaehlen(kat) {
	document.querySelectorAll('#nsKat button').forEach((b) => {
		const on = /** @type {HTMLElement} */ (b).dataset.kat === kat;
		b.classList.toggle('on', on);
		b.setAttribute('aria-selected', String(on));
	});
	document.querySelectorAll('#nsGez .ns-gr').forEach((g) => {
		/** @type {HTMLElement} */ (g).hidden = !!kat && /** @type {HTMLElement} */ (g).dataset.kat !== kat;
	});
}

/** Anzeige mit dem Zustand abgleichen */
export function syncStilNeu() {
	const S = app.S;
	if (!S) return;
	const akt = liveStil(S.karte && S.karte.stil).id;
	const lb = luftbildOk();
	document.querySelectorAll('#nsBox [data-ls]').forEach((b) => {
		const el = /** @type {HTMLButtonElement} */ (b);
		const on = el.dataset.ls === akt;
		el.classList.toggle('on', on);
		el.setAttribute('aria-checked', String(on));
		if (el.dataset.ls === 'luftbild') {
			el.setAttribute('aria-disabled', String(!lb));
			el.title = lb ? 'Amtliches Luftbild (40 cm) – Bayerische Vermessungsverwaltung' : 'Luftbilder gibt es bisher nur für Orte in Bayern';
		}
	});
	// Gewähltes Land sichtbar halten (z. B. nach dem Laden eines Entwurfs)
	const st = liveStil(akt);
	if (st.gruppe === 'flagge' && !LAND.q) {
		const k = st.beliebt && LAND.kont === 'beliebt' ? 'beliebt' : /** @type {string} */ (st.kontinent);
		if (LAND.kont !== k && !(st.beliebt && LAND.kont === 'beliebt')) laenderFiltern(k, '');
	}
	// Topografie-Stile haben ihre Höhenlinien schon eingebaut
	const topo = !!(liveStil(akt).farben || {}).topo;
	const h = /** @type {HTMLInputElement} */ ($('nsHoehen'));
	h.checked = topo || !!(S.karte && S.karte.hoehen);
	h.disabled = topo;
}
