// Ebenen-Liste (neuer Editor): alle Teile des Posters als Liste neben dem Poster – wie in Canva.
// Auge = ein-/ausblenden, Antippen = nur die Einstellungen dieser Ebene aufklappen, die Ebene wird im
// Poster umrandet. Eigene Textgestaltung liegt in S.textStil (siehe textStilAnwenden() in neu.js),
// ausgeblendete Markierungen/Route in S.aus.
import './ebenen.css';
import { app as appUntyped } from './app.js';
import { $, esc } from './basis.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { liveAn, textStilAnwenden } from './neu.js';
import { liveStil } from '../karte/live-stile.js';
import { DESIGNS } from '../themen/designs.js';
import { goStep } from './assistent.js';
import { zoom } from './ansicht.js';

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
	ebenen: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
	titel: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
	sub: '<path d="M4 9h16M4 14h11"/>',
	koord: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
	widmung: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
	pins: '<path d="M12 21s-6-5.2-6-11a6 6 0 0 1 12 0c0 5.8-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
	route: '<path d="M6 19c4 0 4-6 8-6s4-6 6-8"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
	karte: '<path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20"/>',
	pfeil: '<path d="m9 6 6 6-6 6"/>',
	x: '<path d="M6 6l12 12M18 6 6 18"/>'
};
/** @param {string} d @param {number} [s] */
const ico = (d, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/** @type {HTMLElement|null} */
let feld = null;
/** gerade aufgeklappte Ebene */
let offen = '';
/** Ebene, über der die Maus steht (nur Umrandung) */
let ueber = '';

/** Ist das Feld offen? */
export const ebenenOffen = () => document.body.classList.contains('ebenen-an');

/**
 * Die Ebenen des aktuellen Posters (oberste zuerst, wie in Bildprogrammen).
 * @returns {{id: string, name: string, info: string, icon: string, an?: boolean, auge?: boolean, el?: string, fest?: boolean}[]}
 */
function liste() {
	const S = app.S;
	const karte = !S.motif || S.motif === 'karte';
	/** @type {any[]} */
	const L = [];
	L.push({ id: 'title', name: 'Titel', info: S.title.text || 'leer', icon: I.titel, an: S.title.on !== false, auge: true, el: 'titel' });
	L.push({ id: 'sub', name: 'Untertitel', info: S.sub.text || 'leer', icon: I.sub, an: S.sub.on !== false, auge: true, el: 'untertitel' });
	if (karte) L.push({ id: 'koord', name: 'Koordinaten', info: 'Lage des Ortes', icon: I.koord, an: !!(S.lay && S.lay.coords), auge: true, el: 'koordinaten' });
	L.push({ id: 'note', name: 'Widmung', info: (S.note && S.note.text) || 'leer – antippen zum Schreiben', icon: I.widmung, an: !!(S.note && S.note.on !== false && S.note.text), auge: !!(S.note && S.note.text), el: 'widmung' });
	if (karte) {
		const n = (S.pins || []).length;
		L.push({ id: 'pins', name: 'Markierungen', info: n ? `${n} gesetzt` : 'noch keine', icon: I.pins, an: !(S.aus && S.aus.pins), auge: n > 0, el: 'pins' });
		if (S.route && S.route.pts && S.route.pts.length) L.push({ id: 'route', name: 'Route', info: 'eigene Strecke', icon: I.route, an: !(S.aus && S.aus.route), auge: true });
		L.push({ id: 'karte', name: 'Karte', info: liveStil(S.karte && S.karte.stil).name, icon: I.karte, fest: true });
	}
	L.push({ id: 'quelle', name: 'Quellenangabe', info: 'Pflicht für Kartendaten – bleibt immer', icon: I.schloss, fest: true, el: 'quelle' });
	return L;
}

/* ---------- Einstellungen je Ebene ---------- */
/** @param {'title'|'sub'} k */
function textTeil(k) {
	const S = app.S;
	const t = S[k];
	const D = /** @type {any} */ (DESIGNS)[S.design] || {};
	const basis = (D[k] && D[k].size) || (k === 'title' ? 66 : 24);
	const f = Math.round((t.size / basis) * 100);
	const T = (S.textStil && S.textStil[k]) || {};
	return `<div class="eb-einst" data-k="${k}">
<label class="eb-feld"><span>Text</span><input class="inp" type="text" data-text value="${esc(t.text || '')}" maxlength="60" autocomplete="off"></label>
<div class="eb-sub">Schrift</div>
<div class="eb-schriften" role="radiogroup" aria-label="Schrift">${SCHRIFTEN.map(([id, n]) => `<button type="button" role="radio" aria-checked="${t.font === id}" class="${t.font === id ? 'on' : ''}" data-font="${id}" style="font-family:${id}" title="${n}">${id === 'SgBE' ? 'ABC' : id === 'SgSC' || id === 'SgBR' ? 'Abc' : 'Abc'}<small>${n}</small></button>`).join('')}</div>
<label class="eb-regler"><span>Größe <b data-wert="f">${f} %</b></span><input type="range" min="50" max="170" step="5" value="${f}" data-f></label>
<label class="eb-regler"><span>Laufweite <b data-wert="ls">${Math.round(t.ls)}</b></span><input type="range" min="0" max="40" step="1" value="${Math.round(t.ls)}" data-ls></label>
<div class="eb-sub">Farbe</div>
<div class="eb-farben"><button type="button" class="eb-auto${T.color ? '' : ' on'}" data-farbe="" title="Passend zum Stil">Auto</button>${FARBEN.map(([c, n]) => `<button type="button" data-farbe="${c}" title="${n}" aria-label="${n}" style="background:${c}" class="${T.color === c ? 'on' : ''}"></button>`).join('')}<label class="eb-eigen" title="Eigene Farbe"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#000000'}" data-eigen aria-label="Eigene Farbe"></label></div>
</div>`;
}
/** @param {string} id */
function einstellungen(id) {
	const S = app.S;
	if (id === 'title' || id === 'sub') return textTeil(id);
	if (id === 'note')
		return `<div class="eb-einst" data-k="note"><label class="eb-feld"><span>Text</span><input class="inp" type="text" data-widmung value="${esc((S.note && S.note.text) || '')}" maxlength="80" placeholder="z. B. 12.06.2021 · Hier hat alles begonnen" autocomplete="off"></label></div>`;
	if (id === 'koord') return `<div class="eb-einst"><p>Breiten- und Längengrad der Kartenmitte – passt sich beim Verschieben an.</p></div>`;
	if (id === 'pins') return `<div class="eb-einst"><p>Herzen, Pins und Beschriftungen setzt du im Bereich Markieren oder mit dem Werkzeug links.</p><button type="button" class="btn sm" data-geh="extras">Markieren öffnen</button></div>`;
	if (id === 'route') return `<div class="eb-einst"><p>Farbe, Stärke und Linienart der Route stellst du im Bereich Markieren ein.</p><button type="button" class="btn sm" data-geh="extras">Route bearbeiten</button></div>`;
	if (id === 'karte') return `<div class="eb-einst"><p>Den Look der Karte wählst du im Bereich Stil, den Ausschnitt im Bereich Ort.</p><div class="eb-knoepfe"><button type="button" class="btn sm" data-geh="stil">Kartenstil</button><button type="button" class="btn sm ghost" data-geh="ort">Ausschnitt</button><button type="button" class="btn sm ghost" data-geh="text">Text-Layout</button></div></div>`;
	if (id === 'quelle') return `<div class="eb-einst"><p>„© OpenStreetMap-Mitwirkende“ muss laut Lizenz auf jedem Druck stehen. Sie ist klein und dezent.</p></div>`;
	return '';
}

/* ---------- Zeichnen ---------- */
function aufbauen() {
	if (!feld || !app.S) return;
	const L = liste();
	if (offen && !L.some((e) => e.id === offen)) offen = '';
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	// beim Tippen im Feld nicht neu aufbauen (Cursor/Fokus bleiben)
	if (aktiv && feld.contains(aktiv) && (aktiv.matches('input[type=text]') || aktiv.matches('input[type=range]'))) {
		rahmen();
		return;
	}
	/** @type {HTMLElement} */ (feld.querySelector('.eb-liste')).innerHTML = L.map(
		(e) => `<li class="eb-ebene${e.id === offen ? ' offen' : ''}${e.auge && !e.an ? ' aus' : ''}" data-id="${e.id}">
<div class="eb-zeile"><button type="button" class="eb-wahl" aria-expanded="${e.id === offen}" data-wahl="${e.id}"><span class="eb-ico">${ico(e.icon)}</span><span class="eb-name"><b>${e.name}</b><small>${esc(e.info)}</small></span>${ico(I.pfeil, 16).replace('<svg', '<svg class="eb-pfeil"')}</button>${e.auge ? `<button type="button" class="eb-auge" data-auge="${e.id}" aria-pressed="${!e.an}" aria-label="${e.name} ${e.an ? 'ausblenden' : 'einblenden'}" title="${e.an ? 'Ausblenden' : 'Einblenden'}">${ico(e.an ? I.auge : I.zu, 17)}</button>` : e.fest ? `<span class="eb-fest" title="Immer im Poster">${ico(I.schloss, 14)}</span>` : ''}</div>
${e.id === offen ? einstellungen(e.id) : ''}</li>`
	).join('');
	rahmen();
}

/** Umrandung der gewählten (oder überfahrenen) Ebene im Poster */
function rahmen() {
	const huelle = /** @type {HTMLElement|null} */ (document.querySelector('.poster-huelle'));
	let r = /** @type {HTMLElement|null} */ (document.getElementById('ebRahmen'));
	const id = ueber || offen;
	const E = id && ebenenOffen() ? liste().find((e) => e.id === id) : null;
	const ziel = E && E.el ? document.querySelector(`#poster #${E.el}`) : E && E.id === 'karte' ? document.getElementById('liveKarte') : null;
	if (!huelle || !ziel || !E || (E.auge && !E.an)) {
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
	let b = ziel.getBoundingClientRect();
	if (E.id === 'karte') {
		// Kartenfläche = Poster-Fenster (die Live-Karte ragt etwas darunter)
		const p = document.getElementById('poster')?.getBoundingClientRect();
		if (p) b = { left: p.left, top: p.top, width: p.width, height: p.height, right: p.right, bottom: p.bottom, x: p.x, y: p.y, toJSON() {} };
	}
	if (!b.width && !b.height) {
		r.classList.remove('da');
		return;
	}
	const pad = 6;
	r.style.left = b.left - h.left - pad + 'px';
	r.style.top = b.top - h.top - pad + 'px';
	r.style.width = b.width + 2 * pad + 'px';
	r.style.height = b.height + 2 * pad + 'px';
	/** @type {HTMLElement} */ (r.firstElementChild).textContent = E.name;
	r.classList.add('da');
}

/** Nach jeder Änderung im Poster (aus zoom()) */
export function ebenenSync() {
	if (!feld) return;
	const an = liveAn() && ebenenOffen();
	if (!an) {
		rahmen();
		return;
	}
	aufbauen();
}

/** Feld öffnen/schließen @param {boolean} [an] */
export function ebenenUmschalten(an = !ebenenOffen()) {
	document.body.classList.toggle('ebenen-an', an);
	document.querySelector('[data-ebenen]')?.setAttribute('aria-pressed', String(an));
	if (!an) ueber = '';
	aufbauen();
	zoom();
	// Rahmen erst nach dem Neu-Einpassen des Posters
	requestAnimationFrame(rahmen);
}

/** Ebene von außen wählen (z. B. Titel im Poster angetippt) @param {string} id */
export function ebeneWaehlen(id) {
	offen = id;
	if (!ebenenOffen()) ebenenUmschalten(true);
	else aufbauen();
}

/* ---------- Bedienung ---------- */
/** @param {'title'|'sub'} k @param {(o: any) => void} fn */
function textStil(k, fn) {
	const S = app.S;
	S.textStil = S.textStil || {};
	S.textStil[k] = { ...(S.textStil[k] || {}) };
	fn(S.textStil[k]);
	textStilAnwenden(S);
	if (S.textStil[k].color === '') delete S.textStil[k].color;
}

export function initEbenen() {
	const stage = document.querySelector('.stage');
	if (!stage || document.getElementById('ebenen')) return;
	feld = document.createElement('aside');
	feld.id = 'ebenen';
	feld.className = 'eb-feld-box';
	feld.setAttribute('aria-label', 'Ebenen');
	feld.innerHTML = `<div class="eb-kopf"><span class="eb-ico">${ico(I.ebenen)}</span><b>Ebenen</b><button type="button" class="eb-zu" data-ebenen-zu aria-label="Ebenen schließen">${ico(I.x, 16)}</button></div><p class="eb-hinweis">Antippen zum Bearbeiten · Auge blendet aus</p><ul class="eb-liste"></ul>`;
	stage.appendChild(feld);

	feld.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const S = app.S;
		if (!S) return;
		if (t.closest('[data-ebenen-zu]')) return ebenenUmschalten(false);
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
			return aufbauen();
		}
		const wahl = /** @type {HTMLElement|null} */ (t.closest('[data-wahl]'));
		if (wahl) {
			offen = offen === wahl.dataset.wahl ? '' : /** @type {string} */ (wahl.dataset.wahl);
			aufbauen();
			// Widmung leer → gleich ins Feld
			const inp = /** @type {HTMLInputElement|null} */ (feld?.querySelector('.offen input[type=text]'));
			if (inp && !inp.value) inp.focus();
			return;
		}
		const geh = /** @type {HTMLElement|null} */ (t.closest('[data-geh]'));
		if (geh) return goStep(/** @type {string} */ (geh.dataset.geh));
		const k = /** @type {'title'|'sub'|undefined} */ (/** @type {HTMLElement|null} */ (t.closest('[data-k]'))?.dataset.k);
		if (k !== 'title' && k !== 'sub') return;
		const fb = /** @type {HTMLElement|null} */ (t.closest('[data-font]'));
		if (fb) {
			change(() => textStil(k, (o) => (o.font = fb.dataset.font)));
			return aufbauen();
		}
		const fa = /** @type {HTMLElement|null} */ (t.closest('[data-farbe]'));
		if (fa) {
			const c = /** @type {string} */ (fa.dataset.farbe);
			if (!c) {
				// Auto: Farbe des Stils wiederherstellen
				change(() => {
					textStil(k, (o) => delete o.color);
					const st = liveStil(S.karte && S.karte.stil);
					const ink = st.schrift || null;
					if (ink) S[k].color = ink;
					else S[k].color = k === 'title' ? S.sub.color : S.title.color;
				});
			} else change(() => textStil(k, (o) => (o.color = c)));
			return aufbauen();
		}
	});
	// Regler, Texte, eigene Farbe
	feld.addEventListener('focusin', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (t.matches('input[type=text], input[type=range]')) begin();
	});
	feld.addEventListener('focusout', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (t.matches('input[type=text], input[type=range]')) {
			commit();
			setTimeout(aufbauen, 0);
		}
	});
	feld.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		const S = app.S;
		const k = /** @type {'title'|'sub'|undefined} */ (/** @type {HTMLElement|null} */ (t.closest('[data-k]'))?.dataset.k);
		begin();
		if (t.hasAttribute('data-widmung')) S.note = { ...(S.note || {}), on: true, text: t.value.slice(0, 80), auto: false };
		else if (k && t.hasAttribute('data-text')) S[k].text = t.value.slice(0, 60);
		else if (k && t.hasAttribute('data-f')) {
			textStil(k, (o) => (o.f = +t.value / 100));
			const w = feld?.querySelector(`[data-k="${k}"] [data-wert="f"]`);
			if (w) w.textContent = t.value + ' %';
		} else if (k && t.hasAttribute('data-ls')) {
			textStil(k, (o) => (o.ls = +t.value));
			const w = feld?.querySelector(`[data-k="${k}"] [data-wert="ls"]`);
			if (w) w.textContent = t.value;
		} else if (k && t.hasAttribute('data-eigen')) {
			textStil(k, (o) => (o.color = t.value));
		} else return;
		render();
		// Eingabefelder der Seitenleiste mitziehen
		const sb = /** @type {HTMLInputElement|null} */ (k === 'title' ? $('wzTitle') : k === 'sub' ? $('wzSub') : t.hasAttribute('data-widmung') ? $('wzNote') : null);
		if (sb && t.type === 'text') sb.value = t.value;
	});
	feld.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.hasAttribute('data-eigen') || t.type === 'range') {
			commit();
			if (t.hasAttribute('data-eigen')) aufbauen();
		}
	});
	feld.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') ebenenUmschalten(false);
		e.stopPropagation();
	});
	// Überfahren einer Ebene → im Poster umranden
	feld.addEventListener('pointerover', (e) => {
		const li = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-id]'));
		const id = li ? /** @type {string} */ (li.dataset.id) : '';
		if (id !== ueber) {
			ueber = id;
			rahmen();
		}
	});
	feld.addEventListener('pointerleave', () => {
		ueber = '';
		rahmen();
	});
	addEventListener('resize', () => requestAnimationFrame(rahmen));
}
