// Markierungen (neuer Editor) – kompaktes Menü in der Zeile „Markierungen“:
// 1. Adresse/Ort suchen → Markierung genau dort, 2. Symbol antippen (Mitte) oder aufs Poster ziehen,
// 3. Liste „Deine Markierungen“ mit Beschriftung, Symbol ändern, Löschen; dazu Farbe und Größe.
// Verschieben geht direkt im Poster (Markierung anfassen und ziehen, beim Ziehen zeigt ein Kreuz den Punkt).
import './marker.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change, clampView, visRect } from './zustand.js';
import { render, PIN_SHAPES } from './zeichnen.js';
import { toSvg, svgToMap } from './bedienung.js';
import { msg } from './ansicht.js';
import { kartenXY } from './neu.js';
import { ausrichten } from './ausrichten.js';
import { mercInv } from '../karte/raster.js';
import { holen } from '../karte/suche.js';
import { KONFIG } from '../konfig.js';

/** @type {any} */
const app = appUntyped;
const MAX = 20;
const FARBEN = [
	['#d64545', 'Rot'],
	['#e27a55', 'Koralle'],
	['#c9a227', 'Gold'],
	['#1f6f43', 'Grün'],
	['#2f6fe4', 'Blau'],
	['#262c3a', 'Navy'],
	['#1c1c1e', 'Schwarz'],
	['#ffffff', 'Weiß']
];
/** @param {string} t */
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
/** @param {string} i @param {number} [s] @param {string} [fill] */
const symbol = (i, s = 22, fill = 'currentColor') =>
	`<svg viewBox="${i === 'pin' ? '-17 -42 34 43' : '-19 -19 38 38'}" width="${s}" height="${s}" aria-hidden="true"><path d="${(/** @type {any} */ (PIN_SHAPES)[i] || PIN_SHAPES.herz).d}" fill="${fill}" fill-rule="evenodd"/></svg>`;
const LUPE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const MUELL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>';
const ZIEL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>';

/** @type {HTMLElement} */
let box;
const form = () => app.pinForm || 'herz';
const farbe = () => (app.S && app.S.pinColor) || '#d64545';

/* ---------- Setzen ---------- */
/** Markierung an Kartenkoordinaten setzen @param {number} x @param {number} y @param {string} [label] */
function setzen(x, y, label) {
	const S = app.S;
	S.pins = S.pins || [];
	if (S.pins.length >= MAX) {
		msg(`Höchstens ${MAX} Markierungen`, 'err');
		return false;
	}
	change(() => {
		/** @type {any} */
		const p = { i: form(), x: +x.toFixed(2), y: +y.toFixed(2) };
		if (label) p.label = label.slice(0, 40);
		S.pins.push(p);
	});
	return true;
}
/** In die Mitte (leicht versetzt, damit nichts übereinander liegt) */
function inDieMitte() {
	const S = app.S;
	const off = (((S.pins || []).length % 5) * 14) / S.view.z;
	setzen(S.view.cx + off, S.view.cy + off); // Hinweis gibt das Band „Markierungsmodus“
}
/** Liegt der Bildschirmpunkt auf der Kartenfläche des Posters? @param {number} cx @param {number} cy */
function aufKarte(cx, cy) {
	const p = /** @type {Element|null} */ (document.getElementById('poster'));
	if (!p) return null;
	const r = p.getBoundingClientRect();
	if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
	const m = svgToMap(toSvg(cx, cy));
	const v = visRect();
	return m.x >= v[0] && m.x <= v[2] && m.y >= v[1] && m.y <= v[3] ? m : null;
}

/* ---------- Symbol aufs Poster ziehen ---------- */
/** @param {PointerEvent} e @param {HTMLElement} knopf */
function ziehenStart(e, knopf) {
	if (e.button !== 0) return;
	const x0 = e.clientX,
		y0 = e.clientY;
	const i = /** @type {string} */ (knopf.dataset.sym);
	/** @type {HTMLElement|null} */
	let geist = null;
	const weiter = (/** @type {PointerEvent} */ ev) => {
		if (!geist && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
			geist = document.createElement('div');
			geist.className = 'mk2-geist';
			geist.innerHTML = symbol(i, 34, farbe()) + '<i></i>';
			document.body.appendChild(geist);
			document.body.classList.add('mk2-zieht');
		}
		if (!geist) return;
		ev.preventDefault();
		geist.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
		geist.classList.toggle('ok', !!aufKarte(ev.clientX, ev.clientY));
	};
	const ende = (/** @type {PointerEvent} */ ev) => {
		removeEventListener('pointermove', weiter);
		removeEventListener('pointerup', ende);
		removeEventListener('pointercancel', ende);
		if (!geist) return; // nur angetippt → click setzt in die Mitte
		geist.remove();
		document.body.classList.remove('mk2-zieht');
		knopf.dataset.gezogen = '1';
		const m = ev.type === 'pointerup' ? aufKarte(ev.clientX, ev.clientY) : null;
		if (!m) return msg('Zum Setzen das Symbol auf die Karte im Poster ziehen', 'err');
		app.pinForm = i;
		if (setzen(m.x, m.y)) msg('Markierung gesetzt', 'ok');
	};
	addEventListener('pointermove', weiter, { passive: false });
	addEventListener('pointerup', ende);
	addEventListener('pointercancel', ende);
}

/* ---------- Suche (Adresse, Ort, Sehenswürdigkeit) ---------- */
let sucheNr = 0;
/** @param {any} p Photon-Eigenschaften */
function zeile(p) {
	const str = [p.street, p.housenumber].filter(Boolean).join(' ');
	const ort = [p.postcode, p.city || p.district || p.county].filter(Boolean).join(' ');
	return [p.name && str && p.name !== str ? str : '', ort, p.country].filter(Boolean).join(', ');
}
/** @param {string} q */
async function suchen(q) {
	const nr = ++sucheNr;
	const liste = /** @type {HTMLElement} */ (box.querySelector('.mk2-treffer'));
	const S = app.S,
		P = app.DATA && app.DATA.proj;
	let url = KONFIG.geocoder + '?lang=de&limit=6&q=' + encodeURIComponent(q);
	if (P) {
		const [lon, lat] = mercInv(S.view.cx / P.sc + P.x0, S.view.cy / P.sc + P.y0);
		url += `&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
	}
	liste.hidden = false;
	liste.innerHTML = '<div class="mk2-info">Suche …</div>';
	try {
		const j = await holen(url);
		if (nr !== sucheNr) return;
		const f = (j.features || []).filter((/** @type {any} */ x) => x.geometry && x.geometry.coordinates);
		if (!f.length) {
			liste.innerHTML = '<div class="mk2-info">Nichts gefunden – versuche Straße mit Ort, z. B. „Hauptstraße 3 Bamberg“.</div>';
			return;
		}
		liste.innerHTML = f
			.map((/** @type {any} */ x, /** @type {number} */ k) => {
				const p = x.properties || {};
				const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || 'Ort';
				return `<button type="button" data-treffer="${k}">${symbol(form(), 16, farbe())}<span><b>${esc(name)}</b><small>${esc(zeile(p))}</small></span></button>`;
			})
			.join('');
		liste.querySelectorAll('[data-treffer]').forEach((b) =>
			b.addEventListener('click', () => {
				const x = f[+(/** @type {HTMLElement} */ (b).dataset.treffer || 0)];
				const [lon, lat] = x.geometry.coordinates;
				const m = kartenXY(lon, lat);
				// außerhalb des Ausschnitts → Karte dorthin schieben (rückgängig machbar)
				const v = visRect();
				const draussen = !(m.x >= v[0] && m.x <= v[2] && m.y >= v[1] && m.y <= v[3]);
				if (setzen(m.x, m.y)) {
					if (draussen)
						change(() => {
							app.S.view = { ...app.S.view, cx: m.x, cy: m.y };
							clampView(app.S.view);
						});
					msg(draussen ? 'Markierung gesetzt – Karte dorthin verschoben' : 'Markierung gesetzt', 'ok');
				}
				liste.hidden = true;
				const inp = /** @type {HTMLInputElement} */ (box.querySelector('.mk2-suche input'));
				inp.value = '';
			})
		);
	} catch {
		if (nr !== sucheNr) return;
		liste.innerHTML = '<div class="mk2-info">Keine Verbindung zum Suchdienst.</div>';
	}
}

/* ---------- Aufbau ---------- */
function bauen() {
	const pane = document.querySelector('.wz-pane[data-step="extras"]');
	if (!pane || document.getElementById('mkMarker')) return;
	box = document.createElement('div');
	box.id = 'mkMarker';
	box.className = 'mk2';
	box.innerHTML = `<div class="mk2-suche"><label>${LUPE}<input class="inp" type="search" autocomplete="off" enterkeyhint="search" placeholder="Adresse oder Ort suchen …" aria-label="Adresse oder Ort für eine Markierung suchen"></label><div class="mk2-treffer" hidden></div></div>
<div class="mk2-sub">Symbol <small>antippen = Mitte · oder aufs Poster ziehen</small></div>
<div class="mk2-symbole" role="radiogroup" aria-label="Symbol der Markierung">${Object.entries(PIN_SHAPES)
		.map(([k, P]) => `<button type="button" role="radio" data-sym="${k}" title="${P.name}" aria-label="${P.name} setzen">${symbol(k)}</button>`)
		.join('')}</div>
<div class="mk2-sub mk2-sub-liste">Deine Markierungen <small class="mk2-anzahl"></small></div>
<ul class="mk2-liste"></ul>
<p class="mk2-leer">Noch keine Markierung. Tipp: Gesetzte Markierungen im Poster einfach mit der Maus oder dem Finger verschieben.</p>
<div class="mk2-stil"><div class="mk2-farben" role="radiogroup" aria-label="Farbe der Markierungen">${FARBEN.map(([c, n]) => `<button type="button" role="radio" data-farbe="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join('')}<label class="mk2-eigen" title="Eigene Farbe"><input type="color" aria-label="Eigene Farbe"></label></div>
<label class="mk2-groesse"><span>Größe</span><input type="range" min="60" max="160" step="10" aria-label="Größe der Markierungen"></label></div>`;
	// gleich unter die Überschrift des Bereichs (vor „Haus hervorheben“)
	const kopf = pane.querySelector(':scope > h3');
	pane.insertBefore(box, kopf ? kopf.nextSibling : pane.firstChild);

	// Suche
	const inp = /** @type {HTMLInputElement} */ (box.querySelector('.mk2-suche input'));
	let t = 0;
	inp.addEventListener('input', () => {
		clearTimeout(t);
		const q = inp.value.trim();
		const l = /** @type {HTMLElement} */ (box.querySelector('.mk2-treffer'));
		if (q.length < 3) {
			l.hidden = true;
			sucheNr++;
			return;
		}
		t = window.setTimeout(() => suchen(q), 320);
	});
	inp.addEventListener('keydown', (e) => {
		e.stopPropagation();
		if (e.key === 'Enter' && inp.value.trim()) {
			clearTimeout(t);
			suchen(inp.value.trim());
		}
		if (e.key === 'Escape') /** @type {HTMLElement} */ (box.querySelector('.mk2-treffer')).hidden = true;
	});
	document.addEventListener('pointerdown', (e) => {
		if (!box.querySelector('.mk2-suche')?.contains(/** @type {Node} */ (e.target))) /** @type {HTMLElement} */ (box.querySelector('.mk2-treffer')).hidden = true;
	});

	// Symbole: antippen = Mitte, ziehen = an die Stelle
	box.querySelectorAll('[data-sym]').forEach((b) => {
		const k = /** @type {HTMLElement} */ (b);
		k.addEventListener('pointerdown', (e) => ziehenStart(e, k));
		k.addEventListener('click', () => {
			if (k.dataset.gezogen) return void delete k.dataset.gezogen;
			app.pinForm = k.dataset.sym;
			inDieMitte();
		});
	});

	// Farbe & Größe
	box.querySelectorAll('[data-farbe]').forEach((b) => b.addEventListener('click', () => change(() => (app.S.pinColor = /** @type {HTMLElement} */ (b).dataset.farbe))));
	const eigen = /** @type {HTMLInputElement} */ (box.querySelector('.mk2-eigen input'));
	eigen.addEventListener('input', () => {
		begin();
		app.S.pinColor = eigen.value;
		render();
	});
	eigen.addEventListener('change', () => commit());
	const gr = /** @type {HTMLInputElement} */ (box.querySelector('.mk2-groesse input'));
	gr.addEventListener('input', () => {
		begin();
		app.S.pinSize = +gr.value / 100;
		render();
	});
	gr.addEventListener('change', () => commit());

	// Liste
	const ul = /** @type {HTMLElement} */ (box.querySelector('.mk2-liste'));
	ul.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const li = /** @type {HTMLElement|null} */ (t.closest('[data-i]'));
		if (!li) return;
		const i = +(li.dataset.i || 0);
		if (t.closest('[data-weg]')) return ((app.pinGewaehlt = null), change(() => app.S.pins.splice(i, 1)));
		if (t.closest('[data-hin]')) {
			// Karte so schieben, dass die Markierung genau in der Mitte steht (sanft, mit Hilfslinien)
			ausrichten(i, 'mitte');
			return setTimeout(() => blinken(i), 440);
		}
		if (t.closest('[data-symwahl]')) {
			li.classList.toggle('wahl');
			return;
		}
		const neu = /** @type {HTMLElement|null} */ (t.closest('[data-neuform]'));
		if (neu) change(() => (app.S.pins[i] = { ...app.S.pins[i], i: neu.dataset.neuform }));
	});
	ul.addEventListener('focusin', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('[data-label]')) begin();
	});
	ul.addEventListener('input', (e) => {
		const el = /** @type {HTMLInputElement} */ (e.target);
		if (!el.matches('[data-label]')) return;
		const P = app.S.pins[+(el.closest('[data-i]')?.getAttribute('data-i') || 0)];
		if (!P) return;
		P.label = el.value.slice(0, 40);
		if (!P.label) delete P.label;
		render();
	});
	ul.addEventListener('focusout', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('[data-label]')) commit();
	});
	ul.addEventListener('keydown', (e) => e.stopPropagation());
	// Überfahren → Markierung im Poster leuchtet kurz auf
	ul.addEventListener('pointerover', (e) => {
		const li = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-i]'));
		hervor(li ? +(li.dataset.i || 0) : -1);
	});
	ul.addEventListener('pointerleave', () => hervor(-1));
}

/** @param {number} i */
function hervor(i) {
	document.querySelectorAll('#poster [data-pin]').forEach((g) => g.classList.toggle('mk2-hervor', +(/** @type {HTMLElement} */ (g).dataset.pin || -1) === i));
}
/** @param {number} i */
function blinken(i) {
	requestAnimationFrame(() => {
		const g = document.querySelector(`#poster [data-pin="${i}"]`);
		if (!g) return;
		g.classList.remove('mk2-blink');
		/** @type {any} */ (g).getBBox && g.getBoundingClientRect();
		g.classList.add('mk2-blink');
	});
}

/** Liste und Auswahl an den Zustand anpassen (aus ebenen.js, wenn die Zeile offen ist) */
export function markerSync() {
	if (!box || !app.S) return;
	const S = app.S;
	const pins = S.pins || [];
	const ul = /** @type {HTMLElement} */ (box.querySelector('.mk2-liste'));
	const html = pins
		.map(
			(/** @type {any} */ p, /** @type {number} */ i) =>
				`<li data-i="${i}"><div class="mk2-z"><button type="button" class="mk2-sym" data-symwahl title="Symbol ändern" aria-label="Symbol von Markierung ${i + 1} ändern">${symbol(p.i, 20, esc(farbe()))}</button><input class="inp" type="text" maxlength="40" data-label placeholder="Beschriftung (optional)" aria-label="Beschriftung der Markierung ${i + 1}" autocomplete="off"><button type="button" class="mk2-k" data-hin title="In die Mitte des Posters rücken" aria-label="Markierung ${i + 1} in die Mitte des Posters rücken">${ZIEL}</button><button type="button" class="mk2-k" data-weg title="Löschen" aria-label="Markierung ${i + 1} löschen">${MUELL}</button></div><div class="mk2-formen">${Object.keys(PIN_SHAPES)
					.map((k) => `<button type="button" data-neuform="${k}" class="${k === p.i ? 'an' : ''}" aria-label="${/** @type {any} */ (PIN_SHAPES)[k].name}">${symbol(k, 16)}</button>`)
					.join('')}</div></li>`
		)
		.join('');
	if (ul.dataset.h !== html) {
		const offenI = [...ul.querySelectorAll('li.wahl')].map((l) => /** @type {HTMLElement} */ (l).dataset.i);
		ul.innerHTML = html;
		ul.dataset.h = html;
		offenI.forEach((i) => ul.querySelector(`[data-i="${i}"]`)?.classList.add('wahl'));
	}
	ul.querySelectorAll('[data-label]').forEach((el) => {
		const inp = /** @type {HTMLInputElement} */ (el);
		const P = pins[+(inp.closest('[data-i]')?.getAttribute('data-i') || 0)];
		if (P && document.activeElement !== inp && inp.value !== (P.label || '')) inp.value = P.label || '';
	});
	/** @type {HTMLElement} */ (box.querySelector('.mk2-anzahl')).textContent = pins.length ? `${pins.length} von ${MAX}` : '';
	/** @type {HTMLElement} */ (box.querySelector('.mk2-leer')).hidden = !!pins.length;
	box.querySelectorAll('[data-sym]').forEach((b) => b.setAttribute('aria-checked', String(/** @type {HTMLElement} */ (b).dataset.sym === form())));
	box.querySelectorAll('[data-farbe]').forEach((b) => b.setAttribute('aria-checked', String(/** @type {HTMLElement} */ (b).dataset.farbe === farbe())));
	/** @type {HTMLElement} */ (box.querySelector('.mk2-symbole')).style.setProperty('--mk2-farbe', farbe());
	const gr = /** @type {HTMLInputElement} */ (box.querySelector('.mk2-groesse input'));
	if (document.activeElement !== gr) gr.value = String(Math.round((S.pinSize || 1) * 100));
}

export function initMarker() {
	bauen();
	document.body.classList.add('mk2-an');
}
