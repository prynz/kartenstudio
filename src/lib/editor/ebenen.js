// Ebenen-Liste = die Seitenleiste des neuen Editors (wie Canva): alle Teile des Posters untereinander,
// in der Reihenfolge, in der man gestaltet – Ort → Motiv & Stil → Text-Layout → Titel … → Markierungen.
// Antippen klappt NUR diese Zeile auf, Auge = ein-/ausblenden, die gewählte Ebene wird im Poster umrandet.
// Die vorhandenen Einstellungen (Bereiche Ort/Stil/Text/Markieren) werden beim ersten Anzeigen einmalig
// in die Zeilen umgehängt (ihre Ereignisse bleiben erhalten) – nichts ist doppelt.
// „Fertig“ (Produkt/Herunterladen/Teilen) bleibt ein eigener Schritt (goStep('fertig')).
import './ebenen.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { textStilAnwenden, layoutFuer } from './neu.js';
import { liveStil } from '../karte/live-stile.js';
import { DESIGNS } from '../themen/designs.js';
import { TEXT_LAYOUTS } from './textlayout.js';
import { STERNZEICHEN, STERNBILDER } from '../themen/sternbild.js';
import { markerSync } from './marker.js';
import { farbenSync, farbenInfo } from './farben-neu.js';
import { gebietSync, gebietInfo } from './gebiet-neu.js';
import { karte2Sync, karte2Info } from './karte2-neu.js';
import { zierSync, zierInfo } from './zier-neu.js';
import { fotoSync, fotoInfo } from './foto-neu.js';
import { sperreSync } from './sperre.js';

/** @type {any} */
const app = appUntyped;

const SCHRIFTEN = [
	['SgMD', 'Modern'],
	['SgXB', 'Fett'],
	['SgBE', 'Plakat'],
	['SgFR', 'Fraktur'],
	['SgSC', 'Schreibschrift'],
	['SgBR', 'Pinsel']
];
const FARBEN = [
	['#1c1c1c', 'Schwarz'],
	['#ffffff', 'Weiß'],
	['#262c3a', 'Navy'],
	['#1f3d32', 'Waldgrün'],
	['#c9a227', 'Gold'],
	['#e27a55', 'Koralle'],
	['#d64545', 'Rot'],
	['#8a8f98', 'Grau']
];

const I = {
	auge: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
	zu: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
	schloss: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
	ort: '<path d="M12 21c-3.9-4-7-7.6-7-11.2a7 7 0 0 1 14 0C19 13.4 15.9 17 12 21z"/><circle cx="12" cy="9.8" r="2.6"/>',
	stil: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.1 0 1.7-.8 1.7-1.7 0-1.3-1-1.7-1-2.8 0-.9.8-1.6 1.7-1.6h2.1a4 4 0 0 0 4-4c0-3.8-3.8-6.9-8.5-6.9z"/><circle cx="7.6" cy="11.4" r="1" fill="currentColor"/><circle cx="10.2" cy="7.6" r="1" fill="currentColor"/><circle cx="14.6" cy="7.6" r="1" fill="currentColor"/>',
	layout: '<rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M4.5 14.5h15M9.5 17.5h5"/>',
	titel: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
	sub: '<path d="M4 9h16M4 14h11"/>',
	koord: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
	widmung: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
	pins: '<path d="M12 21s-6-5.2-6-11a6 6 0 0 1 12 0c0 5.8-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
	farben: '<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="12" cy="15.5" r="4.5"/>',
	foto: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 15-5-5-8 9"/>',
	zier: '<path d="M12 3v6M12 9a2 2 0 1 0 0 .01M6 13c.5 4 3 6.5 6 6.5s5.5-2.5 6-6.5M4 15l2-3 2.5 2.5M20 15l-2-3-2.5 2.5"/>',
	route: '<path d="M6 19c4 0 4-6 8-6s4-6 6-8"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
	karte2: '<rect x="3.5" y="4" width="7.5" height="16" rx="1.5"/><rect x="13" y="4" width="7.5" height="16" rx="1.5"/><path d="M7.2 9.5v3M16.8 13.5v2" stroke-linecap="round"/>',
	gebiet: '<path d="M5 6l5-2 5 3 4-2v13l-4 2-5-3-5 2z" stroke-dasharray="3 2.2"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>',
	pfeil: '<path d="m9 6 6 6-6 6"/>'
};
/** @param {string} d @param {number} [s] */
const ico = (d, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/**
 * Feste Zeilen der Liste (Reihenfolge = Ablauf beim Gestalten).
 * schritt = alter Bereichsname (goStep), inhalt = vorhandene Elemente, die in die Zeile umziehen,
 * gen = eigene, hier erzeugte Einstellungen (Schrift, Größe …), el = Element im Poster (Umrandung).
 * @type {{id: string, name: string, icon: string, schritt: string, inhalt?: string[], gen?: boolean, el?: string, auge?: boolean, fest?: boolean, hinweis?: string, teile?: string[]}[]}
 */
const ZEILEN = [
	{ id: 'ort', name: 'Ort & Ausschnitt', icon: I.ort, schritt: 'ort', inhalt: ['.wz-pane[data-step="ort"]', '.wz-pane[data-step="ausschnitt"]'] },
	{ id: 'stil', name: 'Motiv & Kartenstil', icon: I.stil, schritt: 'stil', inhalt: ['.wz-pane[data-step="stil"]'] },
	{ id: 'farben', name: 'Farben', icon: I.farben, schritt: 'stil', inhalt: ['#fbBox'] },
	{ id: 'gebiet', name: 'Gebiet hervorheben', icon: I.gebiet, schritt: 'stil', inhalt: ['#gbBox'] },
	{ id: 'karte2', name: 'Zweite Karte', icon: I.karte2, schritt: 'stil', inhalt: ['#k2Box'] },
	{ id: 'layout', name: 'Text-Layout', icon: I.layout, schritt: 'text', inhalt: ['#wzLayoutBox'] },
	{ id: 'texte', name: 'Texte', icon: I.titel, schritt: 'text', teile: ['title', 'sub', 'koord', 'note'] },
	{ id: 'zier', name: 'Zierde & Symbol', icon: I.zier, schritt: 'text', inhalt: ['#zrBox'] },
	{ id: 'foto', name: 'Foto', icon: I.foto, schritt: 'extras', inhalt: ['#ftBox'], el: 'foto' },
	{ id: 'pins', name: 'Markierungen', icon: I.pins, schritt: 'extras', inhalt: ['.wz-pane[data-step="extras"]'], el: 'pins', auge: true },
	{ id: 'route', name: 'Route & Wanderung', icon: I.route, schritt: 'extras', inhalt: ['#rtFeat'], auge: true }
];
/**
 * Teile der Zeile „Texte“: alle Texte des Posters auf einen Blick, je mit Auge.
 * Schrift/Größe/Farbe (gen) stehen eingeklappt unter „Schrift anpassen“.
 * @type {{id: string, name: string, icon: string, schritt: string, inhalt?: string[], gen?: boolean, el?: string, auge?: boolean, hinweis?: string}[]}
 */
const TEILE = [
	{ id: 'title', name: 'Titel', icon: I.titel, schritt: 'text', inhalt: ['#wzTitle'], gen: true, el: 'titel', auge: true },
	{ id: 'sub', name: 'Untertitel', icon: I.sub, schritt: 'text', inhalt: ['#wzSub'], gen: true, el: 'untertitel', auge: true },
	{ id: 'koord', name: 'Koordinaten', icon: I.koord, schritt: 'text', el: 'koordinaten', auge: true, hinweis: 'Breiten- und Längengrad der Kartenmitte – passt sich beim Verschieben an.' },
	{ id: 'note', name: 'Datum & Widmung', icon: I.widmung, schritt: 'text', inhalt: ['#wzNote', '#wzNoteIdeen'], el: 'widmung', auge: true }
];
const TEIL_IDS = TEILE.map((t) => t.id);
/** Zeile oder Teil zu einer Kennung @param {string} id */
const eintrag = (id) => ZEILEN.find((z) => z.id === id) || TEILE.find((t) => t.id === id);

/** Gruppen = sichtbare Abschnitte der Liste (je eine Karte mit Nummer) */
const GRUPPEN = [
	{ id: 'karte', name: 'Karte', satz: 'Ort und Aussehen', zeilen: ['ort', 'stil', 'farben', 'gebiet', 'karte2'] },
	{ id: 'text', name: 'Text', satz: 'Was auf dem Poster steht', zeilen: ['layout', 'texte', 'zier'] },
	{ id: 'extras', name: 'Persönlich', satz: 'Fotos, Orte markieren, Wege zeigen', zeilen: ['foto', 'pins', 'route'] }
];
/** Bereichsname → Zeile, die goStep öffnet */
const ZEILE_FUER = /** @type {Record<string,string>} */ ({ farbe: 'farben', gebiet: 'gebiet', karte2: 'karte2', ort: 'ort', ausschnitt: 'ort', stil: 'stil', gestalten: 'stil', design: 'layout', text: 'layout', extras: 'pins' });

/** @type {HTMLElement|null} */
let liste = null;
/** gerade aufgeklappte Zeile */
let offen = '';
/** zuletzt bearbeiteter Teil der Zeile „Texte“ (wird im Poster umrandet) */
let teilAktiv = '';
/** Zeile, über der die Maus steht (nur Umrandung) */
let ueber = '';

/** Ist die Liste gerade die sichtbare Seitenleiste? */
export const ebenenOffen = () => document.body.classList.contains('eb-liste-an');

/* ---------- Zusammenfassung je Zeile ---------- */
/** @param {string} id */
function zustand(id) {
	const S = app.S;
	const karte = !S.motif || S.motif === 'karte';
	/** @type {{info: string, an?: boolean, auge?: boolean, sichtbar?: boolean}} */
	const r = { info: '' };
	if (id === 'ort') r.info = S.motif === 'sternbild' ? 'beim Sternzeichen nicht nötig' : (app.DATA && app.DATA.place) || '';
	else if (id === 'stil') {
		if (S.motif === 'sterne') r.info = 'Sternenhimmel';
		else if (S.motif === 'sternbild') {
			const z = [...STERNZEICHEN, ...STERNBILDER].find((x) => x.id === (S.sternbild && S.sternbild.id));
			r.info = 'Sternzeichen' + (z ? ' · ' + z.name : '');
		} else r.info = 'Stadtkarte · ' + liveStil(S.karte && S.karte.stil).name;
	} else if (id === 'farben') {
		r.info = farbenInfo();
		r.sichtbar = karte;
	} else if (id === 'gebiet') {
		r.info = gebietInfo();
		r.sichtbar = karte;
	} else if (id === 'karte2') {
		r.info = karte2Info();
		r.sichtbar = karte;
	} else if (id === 'zier') {
		r.info = zierInfo();
		r.sichtbar = karte;
	} else if (id === 'foto') {
		r.info = fotoInfo();
		r.sichtbar = karte;
	} else if (id === 'layout') {
		const k = layoutFuer(S);
		r.info = (TEXT_LAYOUTS.find((l) => l.k === k) || { name: 'Darunter' }).name;
		r.sichtbar = karte;
	} else if (id === 'texte') {
		const t = [S.title.on !== false && S.title.text, S.sub.on !== false && S.sub.text].filter(Boolean).join(' · ');
		r.info = t || 'Titel, Untertitel, Widmung';
	} else if (id === 'title') Object.assign(r, { info: S.title.text || 'leer', an: S.title.on !== false });
	else if (id === 'sub') Object.assign(r, { info: S.sub.text || 'leer', an: S.sub.on !== false });
	else if (id === 'koord') Object.assign(r, { info: 'Lage des Ortes', an: !!(S.lay && S.lay.coords), sichtbar: karte });
	else if (id === 'note') {
		const t = S.note && S.note.text;
		Object.assign(r, { info: t || 'leer – antippen zum Schreiben', an: !!(t && S.note.on !== false), auge: !!t });
	} else if (id === 'pins') {
		const n = (S.pins || []).length + (S.haeuser || []).length + (S.strassen || []).length;
		Object.assign(r, { info: n ? `${n} gesetzt` : 'Herz, Pin, Haus hervorheben', an: !(S.aus && S.aus.pins), auge: n > 0, sichtbar: karte });
	} else if (id === 'route') {
		const da = !!(S.route && S.route.pts && S.route.pts.length);
		Object.assign(r, { info: da ? 'eigene Strecke' : 'GPS-Datei laden oder selbst zeichnen', an: !(S.aus && S.aus.route), auge: da, sichtbar: karte });
	}
	return r;
}

/* ---------- Einstellungen für Titel/Untertitel (erzeugt) ---------- */
/** @param {'title'|'sub'} k */
function textTeil(k) {
	const S = app.S;
	const t = S[k];
	const D = /** @type {any} */ (DESIGNS)[S.design] || {};
	const basis = (D[k] && D[k].size) || (k === 'title' ? 66 : 24);
	const f = Math.round((t.size / basis) * 100);
	const T = (S.textStil && S.textStil[k]) || {};
	return `<div class="eb-sub">Schrift</div>
<div class="eb-schriften" role="radiogroup" aria-label="Schrift">${SCHRIFTEN.map(([id, n]) => `<button type="button" role="radio" aria-checked="${t.font === id}" class="${t.font === id ? 'on' : ''}" data-font="${id}" style="font-family:${id}" title="${n}">${id === 'SgBE' ? 'ABC' : 'Abc'}<small>${n}</small></button>`).join('')}</div>
<label class="eb-regler"><span>Größe <b data-wert="f">${f} %</b></span><input type="range" min="50" max="170" step="5" value="${f}" data-f></label>
<label class="eb-regler"><span>Laufweite <b data-wert="ls">${Math.round(t.ls)}</b></span><input type="range" min="0" max="40" step="1" value="${Math.round(t.ls)}" data-ls></label>
<div class="eb-sub">Farbe</div>
<div class="eb-farben"><button type="button" class="eb-auto${T.color ? '' : ' on'}" data-farbe="" title="Passend zum Stil">Auto</button>${FARBEN.map(([c, n]) => `<button type="button" data-farbe="${c}" title="${n}" aria-label="${n}" style="background:${c}" class="${T.color === c ? 'on' : ''}"></button>`).join('')}<label class="eb-eigen" title="Eigene Farbe"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#000000'}" data-eigen aria-label="Eigene Farbe"></label></div>`;
}

/* ---------- Aufbau (einmalig) ---------- */
/** Ein Teil der Zeile „Texte“: Kopf (Name + Auge), Eingabe, eingeklappt Schrift/Größe/Farbe
 * @param {typeof TEILE[number]} T @param {HTMLElement} L */
function teilBauen(T, L) {
	const d = document.createElement('div');
	d.className = 'eb-teil';
	d.dataset.k = T.id;
	d.dataset.teil = T.id;
	d.innerHTML = `<div class="eb-teil-kopf"><span class="eb-teil-ico">${ico(T.icon, 15)}</span><b>${T.name}</b>${T.auge ? `<button type="button" class="eb-auge" data-auge="${T.id}">${ico(I.auge, 17)}</button>` : ''}</div>`;
	for (const sel of T.inhalt || []) {
		let el = /** @type {HTMLElement|null} */ (L.querySelector(sel) || document.querySelector(sel));
		if (!el) continue;
		if (el.matches('input')) el = /** @type {HTMLElement} */ (el.closest('label') || el);
		d.appendChild(el);
	}
	if (T.hinweis) d.insertAdjacentHTML('beforeend', `<p class="eb-p">${T.hinweis}</p>`);
	if (T.gen) d.insertAdjacentHTML('beforeend', '<details class="eb-mehr"><summary>Schrift anpassen</summary><div class="eb-gen"></div></details>');
	return d;
}

function bauen() {
	const panes = document.querySelector('.wz-panes');
	if (!panes || liste) return;
	const L = document.createElement('div');
	liste = L;
	L.id = 'ebListe';
	liste.className = 'eb-liste';
	liste.setAttribute('aria-label', 'Ebenen deines Posters');
	GRUPPEN.forEach((G, gi) => {
		const sec = document.createElement('section');
		sec.className = 'eb-gruppe';
		sec.dataset.gruppe = G.id;
		sec.setAttribute('aria-labelledby', 'ebG-' + G.id);
		sec.innerHTML = `<div class="eb-gruppe-kopf"><span class="eb-nr" aria-hidden="true">${gi + 1}</span><b id="ebG-${G.id}">${G.name}</b><small>${G.satz}</small></div><ul class="eb-gruppe-liste"></ul>`;
		const ul = /** @type {HTMLElement} */ (sec.querySelector('ul'));
		// gleich einhängen: spätere Zeilen suchen ihre Inhalte auch in früheren (z. B. #rtFeat in „Markierungen“)
		L.appendChild(sec);
		for (const id of G.zeilen) {
			const Z = /** @type {any} */ (ZEILEN.find((z) => z.id === id));
			const li = document.createElement('li');
			li.className = 'eb-ebene';
			li.dataset.id = Z.id;
			li.innerHTML = `<div class="eb-zeile"><button type="button" class="eb-wahl" aria-expanded="false" data-eb-wahl="${Z.id}"><span class="eb-ico">${ico(Z.icon)}</span><span class="eb-name"><b>${Z.name}</b><small></small></span>${ico(I.pfeil, 16).replace('<svg', '<svg class="eb-pfeil"')}</button>${Z.auge ? `<button type="button" class="eb-auge" data-auge="${Z.id}">${ico(I.auge, 17)}</button>` : ''}</div><div class="eb-koerper" hidden><div class="eb-einst" data-k="${Z.id}"></div></div>`;
			const einst = /** @type {HTMLElement} */ (li.querySelector('.eb-einst'));
			// vorhandene Einstellungen umhängen (bei Eingabefeldern das ganze Feld mit Beschriftung)
			for (const sel of Z.inhalt || []) {
				// auch in schon gebauten Zeilen suchen (die Liste hängt erst am Ende in der Seite)
				let el = /** @type {HTMLElement|null} */ (L.querySelector(sel) || document.querySelector(sel));
				if (!el) continue;
				if (el.matches('input')) el = /** @type {HTMLElement} */ (el.closest('label') || el);
				einst.appendChild(el);
			}
			if (Z.hinweis) einst.insertAdjacentHTML('beforeend', `<p class="eb-p">${Z.hinweis}</p>`);
			if (Z.gen) einst.insertAdjacentHTML('beforeend', '<div class="eb-gen"></div>');
			for (const tid of Z.teile || []) einst.appendChild(teilBauen(/** @type {any} */ (TEILE.find((t) => t.id === tid)), L));
			ul.appendChild(li);
		}
	});
	// Quellenangabe: keine eigene Zeile mehr – sie steht immer ganz klein im Poster
	liste.insertAdjacentHTML('beforeend', `<p class="eb-quelle">${ico(I.schloss, 13)}<span>Die Quellenangabe der Kartendaten steht laut Lizenz immer ganz klein am Rand – kaum sichtbar.</span></p>`);
	panes.insertBefore(liste, document.getElementById('wzKopf')?.nextSibling || panes.firstChild);
	bedienung();
}

/** Köpfe und erzeugte Einstellungen auf den aktuellen Stand bringen */
function aktualisieren() {
	if (!liste || !app.S) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	const tippt = !!(aktiv && liste.contains(aktiv) && aktiv.matches('input[type=range]'));
	for (const Z of ZEILEN) {
		const li = /** @type {HTMLElement} */ (liste.querySelector(`[data-id="${Z.id}"]`));
		const r = zustand(Z.id);
		const sichtbar = r.sichtbar !== false;
		if (li.hidden === sichtbar) li.hidden = !sichtbar;
		if (!sichtbar && offen === Z.id) offen = '';
		const auf = offen === Z.id;
		li.classList.toggle('offen', auf);
		const augeDa = !!Z.auge && r.auge !== false;
		li.classList.toggle('aus', augeDa && r.an === false);
		const sm = /** @type {HTMLElement} */ (li.querySelector('.eb-name small'));
		if (sm.textContent !== r.info) sm.textContent = r.info;
		li.querySelector('.eb-wahl')?.setAttribute('aria-expanded', String(auf));
		const k = /** @type {HTMLElement} */ (li.querySelector('.eb-koerper'));
		if (k.hidden === auf) k.hidden = !auf;
		augeSetzen(li.querySelector('.eb-zeile > .eb-auge'), augeDa, r.an !== false, Z.name);
		// erzeugte Einstellungen nur in der offenen Zeile und nicht, während dort ein Regler gezogen wird
		if (Z.gen && auf && !(tippt && li.contains(aktiv))) {
			const g = /** @type {HTMLElement} */ (li.querySelector('.eb-gen'));
			const html = textTeil(/** @type {'title'|'sub'} */ (Z.id));
			if (g.dataset.html !== html) {
				g.dataset.html = html;
				g.innerHTML = html;
			}
		}
	}
	for (const T of TEILE) {
		const d = /** @type {HTMLElement|null} */ (liste.querySelector(`.eb-teil[data-teil="${T.id}"]`));
		if (!d) continue;
		const r = zustand(T.id);
		const sichtbar = r.sichtbar !== false;
		if (d.hidden === sichtbar) d.hidden = !sichtbar;
		const augeDa = !!T.auge && r.auge !== false;
		d.classList.toggle('aus', augeDa && r.an === false);
		augeSetzen(d.querySelector('.eb-auge'), augeDa, r.an !== false, T.name);
		if (T.gen && offen === 'texte') {
			const g = /** @type {HTMLElement} */ (d.querySelector('.eb-gen'));
			if (!(tippt && d.contains(aktiv))) {
				const html = textTeil(/** @type {'title'|'sub'} */ (T.id));
				if (g.dataset.html !== html) {
					g.dataset.html = html;
					g.innerHTML = html;
				}
			}
		}
	}
	if (offen === 'pins') markerSync();
	if (offen === 'farben') farbenSync();
	if (offen === 'gebiet') gebietSync();
	if (offen === 'karte2') karte2Sync();
	if (offen === 'zier') zierSync();
	if (offen === 'foto') fotoSync();
	sperreSync();
	liste.querySelectorAll('.eb-gruppe').forEach((g) => {
		const leer = !g.querySelector('.eb-ebene:not([hidden])');
		if (/** @type {HTMLElement} */ (g).hidden !== leer) /** @type {HTMLElement} */ (g).hidden = leer;
	});
	rahmen();
}

/** Auge-Knopf auf den Stand bringen @param {Element|null} a @param {boolean} da @param {boolean} an @param {string} name */
function augeSetzen(a, da, an, name) {
	if (!(a instanceof HTMLElement)) return;
	if (a.hidden === da) a.hidden = !da;
	if (a.dataset.an === String(an)) return;
	a.dataset.an = String(an);
	a.innerHTML = ico(an ? I.auge : I.zu, 17);
	a.setAttribute('aria-pressed', String(!an));
	a.setAttribute('aria-label', `${name} ${an ? 'ausblenden' : 'einblenden'}`);
	a.title = an ? 'Ausblenden' : 'Einblenden';
}

/** Umrandung der gewählten (oder überfahrenen) Ebene im Poster */
function rahmen() {
	const huelle = /** @type {HTMLElement|null} */ (document.querySelector('.poster-huelle'));
	let r = /** @type {HTMLElement|null} */ (document.getElementById('ebRahmen'));
	// überfahrene Zeile nur, wenn sie im Poster etwas umranden kann – sonst bleibt die geöffnete umrandet
	const uZ = ueber ? eintrag(ueber) : null;
	// … und nur, wenn es das Element im Poster gerade gibt (leere Widmung, ausgeblendete Koordinaten)
	const id = uZ && uZ.el && document.querySelector(`#poster #${uZ.el}`) ? ueber : offen === 'texte' ? teilAktiv || 'title' : offen;
	const Z = id && ebenenOffen() && app.S ? eintrag(id) : null;
	const z = Z ? zustand(Z.id) : null;
	const ziel = Z && Z.el ? document.querySelector(`#poster #${Z.el}`) : null;
	if (!huelle || !ziel || !Z || (z && z.an === false)) {
		if (r) r.classList.remove('da');
		return;
	}
	if (!r) {
		r = document.createElement('div');
		r.id = 'ebRahmen';
		r.className = 'eb-rahmen';
		r.innerHTML = '<span></span>';
	}
	if (r.parentElement !== huelle) huelle.appendChild(r);
	const h = huelle.getBoundingClientRect();
	const b = ziel.getBoundingClientRect();
	if (!b.width && !b.height) {
		r.classList.remove('da');
		return;
	}
	const pad = 6;
	r.style.left = b.left - h.left - pad + 'px';
	r.style.top = b.top - h.top - pad + 'px';
	r.style.width = b.width + 2 * pad + 'px';
	r.style.height = b.height + 2 * pad + 'px';
	/** @type {HTMLElement} */ (r.firstElementChild).textContent = Z.name;
	r.classList.add('da');
}

/** Nach jeder Änderung im Poster (aus zoom() und syncWizard()) */
export function ebenenSync() {
	if (liste && ebenenOffen()) aktualisieren();
	else rahmen();
}

/**
 * Liste anzeigen (statt der alten Bereiche) und passende Zeile öffnen – aus goStep().
 * @param {string} ziel Bereichs- oder Zeilenname
 * @param {boolean} [scroll]
 */
export function ebenenZeigen(ziel, scroll = true) {
	bauen();
	document.body.classList.add('eb-liste-an');
	const teil = TEIL_IDS.includes(ziel) ? ziel : '';
	if (teil) teilAktiv = teil;
	let id = teil ? 'texte' : ZEILEN.some((z) => z.id === ziel) ? ziel : ZEILE_FUER[ziel] || '';
	// Text-Layout gibt es nur bei der Stadtkarte → sonst gleich die Texte
	if (id && app.S && zustand(id).sichtbar === false) id = id === 'layout' ? 'texte' : '';
	if (id) offen = id;
	aktualisieren();
	if (id && scroll) zeileZeigen(id, teil);
}
/** Liste ausblenden (Bereich „Fertig“) */
export function ebenenVerbergen() {
	document.body.classList.remove('eb-liste-an');
	ueber = '';
	rahmen();
}
/** Bereichsname zu einer Zeile (z. B. „title“ → „text“), sonst '' @param {string} id */
export const ebenenSchrittVon = (id) => (eintrag(id) || { schritt: '' }).schritt;
/** Alter Bereichsname der offenen Zeile (für Entwurf/Fortschritt) */
export const ebenenSchritt = () => (ZEILEN.find((z) => z.id === offen) || { schritt: 'ort' }).schritt || 'ort';

/** Zeile (bzw. einen Teil der Zeile „Texte“) oben ins Bild holen @param {string} id @param {string} [teil] */
function zeileZeigen(id, teil = '') {
	const li = liste && /** @type {HTMLElement|null} */ (liste.querySelector(teil ? `.eb-teil[data-teil="${teil}"]` : `[data-id="${id}"]`));
	if (!li) return;
	requestAnimationFrame(() => {
		const handy = matchMedia('(max-width: 900px)').matches;
		const sc = /** @type {HTMLElement|null} */ (handy ? document.getElementById('side') : document.querySelector('.wz-panes'));
		if (!sc) return;
		// am Handy steht der Kopf („Dein Poster“) fest oben im Fenster
		const kopf = handy ? /** @type {HTMLElement|null} */ (document.getElementById('wzKopf')) : null;
		const ab = handy ? (kopf ? kopf.getBoundingClientRect().bottom - sc.getBoundingClientRect().top : 80) + 6 : 8;
		const top = li.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - ab;
		sc.scrollTo({ top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
	});
}

/* ---------- Bedienung ---------- */
/** @param {'title'|'sub'} k @param {(o: any) => void} fn */
function textStil(k, fn) {
	const S = app.S;
	S.textStil = S.textStil || {};
	S.textStil[k] = { ...(S.textStil[k] || {}) };
	fn(S.textStil[k]);
	textStilAnwenden(S);
}

function bedienung() {
	const L = /** @type {HTMLElement} */ (liste);
	L.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const S = app.S;
		if (!S) return;
		const auge = /** @type {HTMLElement|null} */ (t.closest('[data-auge]'));
		if (auge) {
			const id = auge.dataset.auge;
			change(() => {
				if (id === 'title') S.title.on = S.title.on === false;
				else if (id === 'sub') S.sub.on = S.sub.on === false;
				else if (id === 'koord') S.lay.coords = !S.lay.coords;
				else if (id === 'note') S.note = { ...(S.note || {}), on: S.note && S.note.on === false };
				else if (id === 'pins' || id === 'route') S.aus = { ...(S.aus || {}), [id]: !(S.aus && S.aus[id]) };
			});
			return aktualisieren();
		}
		const wahl = /** @type {HTMLElement|null} */ (t.closest('[data-eb-wahl]'));
		if (wahl) {
			const id = /** @type {string} */ (wahl.dataset.ebWahl);
			offen = offen === id ? '' : id;
			aktualisieren();
			if (offen) {
				zeileZeigen(offen);
				const ab = L.querySelector(`[data-id="${offen}"] .eb-koerper`);
				if (ab && !matchMedia('(prefers-reduced-motion: reduce)').matches) ab.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
				document.dispatchEvent(new CustomEvent('ks-ebene-auf', { detail: offen }));
			}
			return;
		}
		const gen = t.closest('.eb-gen');
		const k = /** @type {'title'|'sub'|undefined} */ (gen?.closest('[data-k]')?.getAttribute('data-k'));
		if (k !== 'title' && k !== 'sub') return;
		const fb = /** @type {HTMLElement|null} */ (t.closest('[data-font]'));
		if (fb) {
			change(() => textStil(k, (o) => (o.font = fb.dataset.font)));
			return aktualisieren();
		}
		const fa = /** @type {HTMLElement|null} */ (t.closest('[data-farbe]'));
		if (fa) {
			const c = /** @type {string} */ (fa.dataset.farbe);
			if (!c) {
				// Auto: Farbe des Stils wiederherstellen
				change(() => {
					textStil(k, (o) => delete o.color);
					const st = liveStil(S.karte && S.karte.stil);
					S[k].color = st.schrift || (k === 'title' ? S.sub.color : S.title.color);
				});
			} else change(() => textStil(k, (o) => (o.color = c)));
			return aktualisieren();
		}
	});
	// Regler und eigene Farbe (die umgezogenen Eingabefelder haben ihre eigenen Ereignisse)
	L.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		const gen = t.closest('.eb-gen');
		if (!gen) {
			// umgezogene Felder: nur die Zusammenfassung im Kopf mitziehen
			requestAnimationFrame(aktualisieren);
			return;
		}
		const k = /** @type {'title'|'sub'} */ (gen.closest('[data-k]')?.getAttribute('data-k'));
		begin();
		if (t.hasAttribute('data-f')) {
			textStil(k, (o) => (o.f = +t.value / 100));
			const w = gen.querySelector('[data-wert="f"]');
			if (w) w.textContent = t.value + ' %';
		} else if (t.hasAttribute('data-ls')) {
			textStil(k, (o) => (o.ls = +t.value));
			const w = gen.querySelector('[data-wert="ls"]');
			if (w) w.textContent = t.value;
		} else if (t.hasAttribute('data-eigen')) textStil(k, (o) => (o.color = t.value));
		else return;
		render();
	});
	L.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!t.closest('.eb-gen')) return;
		commit();
		if (t.hasAttribute('data-eigen')) aktualisieren();
	});
	L.addEventListener('focusout', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (t.closest('.eb-gen') && t.matches('input[type=range]')) commit();
	});
	// Überfahren einer Zeile → im Poster umranden
	L.addEventListener('pointerover', (e) => {
		const tg = /** @type {HTMLElement} */ (e.target);
		const li = /** @type {HTMLElement|null} */ (tg.closest('[data-teil]') || tg.closest('[data-id]'));
		const id = li ? /** @type {string} */ (li.dataset.teil || li.dataset.id) : '';
		if (id !== ueber) {
			ueber = id;
			rahmen();
		}
	});
	L.addEventListener('focusin', (e) => {
		const d = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-teil]'));
		if (d && d.dataset.teil !== teilAktiv) {
			teilAktiv = /** @type {string} */ (d.dataset.teil);
			rahmen();
		}
	});
	L.addEventListener('pointerleave', () => {
		ueber = '';
		rahmen();
	});
	addEventListener('resize', () => requestAnimationFrame(rahmen));
}
