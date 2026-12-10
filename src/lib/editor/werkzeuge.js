// Werkzeuge direkt am Poster (neuer Editor): senkrechte Leiste neben dem Poster wie in einem
// Bildprogramm – Verschieben · Färben · Markierung · Entfernen · Farbe · Standort –, dazu ein
// Rechtsklick-Menü und ein kleines Eingabefeld für die Beschriftung einer Markierung.
// Die eigentliche Karten-Logik (was liegt unter dem Zeiger, Färben, Standort-Punkt) steckt in neu.js.
import { ebenenUmschalten } from './ebenen.js';
import './werkzeuge.css';
import { app as appUntyped } from './app.js';
import { change, clampView } from './zustand.js';
import { render, PIN_SHAPES } from './zeichnen.js';
import { toSvg, svgToMap } from './bedienung.js';
import { msg } from './ansicht.js';
import { liveAn, trefferBei, faerbenBei, entfernenBei, markeFaerben, markeEntfernen, standortZeigen, standortSichtbar, kartenXY } from './neu.js';

/** @type {any} */
const app = appUntyped;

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

const ICON = {
	hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5.5a1.5 1.5 0 0 1 3 0V12M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.6-2.2L3.6 14.5a1.6 1.6 0 0 1 2.4-2.1L8 14"/>',
	farbe: '<path d="m19 11-8-8-8.5 8.5a2.1 2.1 0 0 0 0 3L7 19a2.1 2.1 0 0 0 3 0Z"/><path d="m5 2 5 5M2.5 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 2-4 2-4s2 2.4 2 4Z"/>',
	pin: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
	radierer: '<path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1l9.9-9.9a1.5 1.5 0 0 1 2.1 0l5.6 5.6a1.5 1.5 0 0 1 0 2.1L13 19.7a4 4 0 0 1-2.8 1.3Z"/><path d="M21 21H7M5.5 11.5l7 7"/>',
	standort: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/>'
};
/** @param {string} d */
const svg = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const WERKZEUGE = [
	{ id: 'hand', name: 'Verschieben', taste: 'H', satz: 'Karte ziehen, mit dem Mausrad zoomen' },
	{ id: 'farbe', name: 'Färben', taste: 'F', satz: 'Haus oder Straße antippen – nochmal antippen entfernt die Farbe' },
	{ id: 'pin', name: 'Markierung', taste: 'M', satz: 'Herz, Pin, Stern oder Punkt setzen' },
	{ id: 'radierer', name: 'Entfernen', taste: 'E', satz: 'Färbung oder Markierung antippen' }
];

/** @type {HTMLElement} */
let leiste;
/** @type {HTMLElement|null} */
let popup = null;

const farbe = () => app.markFarbe || (app.S && app.S.pinColor) || '#d64545';

/* ---------- Werkzeug wählen ---------- */
/** @param {string} w */
export function werkzeugSetzen(w) {
	app.werkzeug = w;
	// „Haus hervorheben“ aus dem Bereich Markieren = Färben-Werkzeug
	app.hausWahl = w === 'farbe';
	document.body.classList.toggle('haus-wahl', app.hausWahl);
	document.body.dataset.werkzeug = w;
	schliessen();
	sync();
	const W = WERKZEUGE.find((x) => x.id === w);
	if (W && w !== 'hand') msg(`${W.name}: ${W.satz}`, 'ok');
	dispatchEvent(new Event('ks-werkzeug'));
}

/** Leiste an den Zustand anpassen */
function sync() {
	if (!leiste) return;
	const w = app.werkzeug || 'hand';
	leiste.querySelectorAll('[data-w]').forEach((b) => {
		const an = /** @type {HTMLElement} */ (b).dataset.w === w;
		b.classList.toggle('an', an);
		b.setAttribute('aria-pressed', String(an));
	});
	const f = /** @type {HTMLElement} */ (leiste.querySelector('.wp-farbe i'));
	if (f) f.style.background = farbe();
	const st = /** @type {HTMLElement} */ (leiste.querySelector('[data-standort]'));
	if (st) {
		st.hidden = !app.standort;
		st.classList.toggle('an', !!app.standortAn);
		st.setAttribute('aria-pressed', String(!!app.standortAn));
	}
	const form = /** @type {HTMLElement} */ (leiste.querySelector('[data-w="pin"] .wp-form'));
	if (form) form.innerHTML = pinSvg(app.pinForm || 'herz', 12);
}

/** @param {string} i */
const pinSvg = (i, s = 18) => `<svg viewBox="-20 -34 40 50" width="${s}" height="${s}" aria-hidden="true"><path d="${(/** @type {any} */ (PIN_SHAPES)[i] || PIN_SHAPES.herz).d}" fill="currentColor" fill-rule="evenodd"/></svg>`;

/* ---------- Klicks im Poster ---------- */
/** Kurzer Tipp/Klick (ohne Ziehen) im Poster – aus bedienung.js @param {PointerEvent} ev */
function werkzeugTippen(ev) {
	if (!liveAn()) return false;
	const w = app.werkzeug || 'hand';
	if (w === 'farbe') return faerbenBei(ev.clientX, ev.clientY, farbe());
	if (w === 'radierer') return entfernenBei(ev.clientX, ev.clientY);
	if (w === 'pin') {
		pinSetzen(ev.clientX, ev.clientY, app.pinForm || 'herz');
		return true;
	}
	return false;
}

/** Klick auf eine vorhandene Markierung (ohne Ziehen) – Änderung ohne eigenes Rückgängig-Paket
 * (bedienung.js hat beim Anfassen schon begin() gerufen und ruft danach commit()) @param {number} i @param {PointerEvent} ev */
function pinTippen(i, ev) {
	const S = app.S;
	if (!S.pins || !S.pins[i]) return;
	if ((app.werkzeug || 'hand') === 'radierer') {
		S.pins.splice(i, 1);
		msg('Markierung entfernt', 'ok');
		setTimeout(render, 0);
		return;
	}
	setTimeout(() => beschriftung(i, ev.clientX, ev.clientY), 0);
}

/** Markierung an einem Bildschirmpunkt setzen @param {number} cx @param {number} cy @param {string} form */
function pinSetzen(cx, cy, form) {
	const S = app.S;
	S.pins = S.pins || [];
	if (S.pins.length >= 20) {
		msg('Höchstens 20 Markierungen', 'err');
		return;
	}
	const m = svgToMap(toSvg(cx, cy));
	change(() => S.pins.push({ i: form, x: +m.x.toFixed(2), y: +m.y.toFixed(2) }));
	beschriftung(S.pins.length - 1, cx, cy, true);
}

/* ---------- Kleines Eingabefeld für die Beschriftung ---------- */
/** @param {number} i @param {number} cx @param {number} cy @param {boolean} [neu] */
function beschriftung(i, cx, cy, neu = false) {
	const p = app.S.pins && app.S.pins[i];
	if (!p) return;
	schliessen();
	const el = document.createElement('div');
	el.className = 'wp-pop wp-text';
	el.innerHTML = `<label>${neu ? 'Beschriftung (optional)' : 'Beschriftung'}<input class="inp" type="text" maxlength="40" placeholder="z. B. Hier haben wir uns kennengelernt" autocomplete="off"></label><small>Enter übernimmt · Esc schließt</small>`;
	const inp = /** @type {HTMLInputElement} */ (el.querySelector('input'));
	inp.value = p.label || '';
	let fertig = false;
	const ok = () => {
		if (fertig) return;
		fertig = true;
		const v = inp.value.trim().slice(0, 40);
		if (v !== (p.label || '')) change(() => (app.S.pins[i] = { ...app.S.pins[i], label: v || undefined }));
		schliessen();
	};
	inp.onkeydown = (e) => {
		e.stopPropagation();
		if (e.key === 'Enter') ok();
		else if (e.key === 'Escape') {
			fertig = true;
			schliessen();
		}
	};
	inp.onblur = () => setTimeout(ok, 0);
	zeigen(el, cx, cy + 14);
	setTimeout(() => inp.focus(), 30);
}

/* ---------- Popups (Farbe, Form, Rechtsklick) ---------- */
/** @param {HTMLElement} el @param {number} x @param {number} y */
function zeigen(el, x, y) {
	schliessen();
	popup = el;
	document.body.appendChild(el);
	const r = el.getBoundingClientRect();
	el.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
	el.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
	requestAnimationFrame(() => el.classList.add('da'));
}
function schliessen() {
	if (popup) popup.remove();
	popup = null;
}

/** Farbfelder als Knöpfe @param {(c:string)=>void} wahl @param {string} [aktiv] */
function farbFelder(wahl, aktiv = farbe()) {
	const box = document.createElement('div');
	box.className = 'wp-felder';
	for (const [c, n] of FARBEN) {
		const b = document.createElement('button');
		b.type = 'button';
		b.title = n;
		b.setAttribute('aria-label', n);
		b.style.background = c;
		b.classList.toggle('an', c === aktiv);
		b.onclick = () => wahl(c);
		box.appendChild(b);
	}
	const eigen = document.createElement('label');
	eigen.className = 'wp-eigen';
	eigen.title = 'Eigene Farbe';
	eigen.innerHTML = '<input type="color" aria-label="Eigene Farbe">';
	const ci = /** @type {HTMLInputElement} */ (eigen.querySelector('input'));
	ci.value = aktiv;
	ci.onchange = () => wahl(ci.value);
	box.appendChild(eigen);
	return box;
}

/** Markierfarbe wählen (gilt für neue Färbungen und alle Markierungen) @param {string} c */
function farbeWaehlen(c) {
	app.markFarbe = c;
	if (app.S) change(() => (app.S.pinColor = c));
	schliessen();
	sync();
}

/** @param {HTMLElement} knopf */
function farbPopup(knopf) {
	const el = document.createElement('div');
	el.className = 'wp-pop';
	el.dataset.art = 'farbe';
	el.innerHTML = '<b>Markierfarbe</b><small>Für neue Färbungen und alle Herzen/Pins</small>';
	el.appendChild(farbFelder(farbeWaehlen));
	const r = knopf.getBoundingClientRect();
	zeigen(el, r.right + 10, r.top - 8);
}

/** @param {HTMLElement} knopf */
function formPopup(knopf) {
	const el = document.createElement('div');
	el.className = 'wp-pop';
	el.innerHTML = '<b>Form der Markierung</b>';
	const box = document.createElement('div');
	box.className = 'wp-formen';
	for (const [k, P] of Object.entries(PIN_SHAPES)) {
		const b = document.createElement('button');
		b.type = 'button';
		b.innerHTML = pinSvg(k, 20) + `<span>${/** @type {any} */ (P).name}</span>`;
		b.classList.toggle('an', k === (app.pinForm || 'herz'));
		b.onclick = () => {
			app.pinForm = k;
			schliessen();
			werkzeugSetzen('pin');
		};
		box.appendChild(b);
	}
	el.appendChild(box);
	const r = knopf.getBoundingClientRect();
	zeigen(el, r.right + 10, r.top - 8);
}

/** Rechtsklick-Menü im Poster @param {MouseEvent} ev */
function kontextMenue(ev) {
	if (!liveAn() || !app.DATA) return;
	const t = /** @type {Element} */ (ev.target);
	if (!t.closest || !t.closest('#poster, .poster-huelle')) return;
	ev.preventDefault();
	const { clientX: cx, clientY: cy } = ev;
	/** @type {[string, ()=>void][]} */
	const punkte = [];
	const el = document.createElement('div');
	el.className = 'wp-pop wp-menue';
	el.setAttribute('role', 'menu');
	const pe = t.closest('[data-pin]');
	if (pe) {
		const i = Number(/** @type {HTMLElement} */ (pe).dataset.pin);
		el.innerHTML = '<b>Markierung</b>';
		punkte.push(['Beschriftung bearbeiten', () => beschriftung(i, cx, cy)]);
		punkte.push([
			'Markierung entfernen',
			() =>
				change(() => {
					app.S.pins.splice(i, 1);
				})
		]);
	} else {
		const tr = trefferBei(cx, cy);
		if (tr && tr.art !== 'nichts') {
			const name = tr.art === 'haus' ? 'Haus' : `„${/** @type {any} */ (tr).name}“`;
			el.innerHTML = `<b>${tr.art === 'haus' ? 'Haus' : 'Straße'}${tr.art === 'strasse' ? ` <span>${esc(/** @type {any} */ (tr).name)}</span>` : ''}</b>`;
			if (tr.idx >= 0) {
				const liste = tr.art === 'haus' ? app.S.haeuser : app.S.strassen;
				const f = liste[tr.idx].f || app.S.pinColor || '#d64545';
				el.appendChild(
					farbFelder((c) => {
						markeFaerben(/** @type {any} */ (tr.art), tr.idx, c);
						schliessen();
					}, f)
				);
				punkte.push([tr.art === 'haus' ? 'Färbung entfernen' : 'Straße wieder normal', () => markeEntfernen(/** @type {any} */ (tr.art), tr.idx)]);
			} else punkte.push([`${name} färben`, () => faerbenBei(cx, cy, farbe())]);
		}
		punkte.push(['Herz hier setzen', () => pinSetzen(cx, cy, 'herz')]);
		punkte.push(['Pin hier setzen', () => pinSetzen(cx, cy, 'pin')]);
		punkte.push([
			'Hier zentrieren',
			() => {
				const m = svgToMap(toSvg(cx, cy));
				change(() => {
					app.S.view.cx = m.x;
					app.S.view.cy = m.y;
					clampView(app.S.view);
				});
			}
		]);
		if (app.standort) punkte.push([app.standortAn ? 'Standort ausblenden' : 'Meinen Standort zeigen', standortKnopf]);
	}
	for (const [text, f] of punkte) {
		const b = document.createElement('button');
		b.type = 'button';
		b.setAttribute('role', 'menuitem');
		b.textContent = text;
		b.onclick = () => {
			schliessen();
			f();
		};
		el.appendChild(b);
	}
	zeigen(el, cx + 4, cy + 4);
	/** @type {HTMLElement|null} */ (el.querySelector('button'))?.focus({ preventScroll: true });
}
/** @param {string} s */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);

/* ---------- Standort ---------- */
function standortKnopf() {
	if (!app.standort) return;
	if (app.standortAn) {
		standortZeigen(false);
		return;
	}
	if (!standortSichtbar()) {
		// außerhalb des Ausschnitts → Karte dorthin schieben (lässt sich rückgängig machen)
		const p = kartenXY(app.standort.lon, app.standort.lat);
		change(() => {
			app.S.view.cx = p.x;
			app.S.view.cy = p.y;
			clampView(app.S.view);
		});
		msg('Karte zu deinem Standort verschoben', 'ok');
	}
	// Von Hand eingeblendet: bleibt, bis man ihn wieder ausblendet
	setTimeout(() => standortZeigen(true), 60);
}

/* ---------- Aufbau ---------- */
export function initWerkzeuge() {
	const stage = document.querySelector('.stage');
	if (!stage || document.getElementById('wzPalette')) return;
	app.werkzeug = 'hand';
	leiste = document.createElement('div');
	leiste.id = 'wzPalette';
	leiste.className = 'wz-palette';
	leiste.setAttribute('role', 'toolbar');
	leiste.setAttribute('aria-label', 'Werkzeuge');
	leiste.setAttribute('aria-orientation', 'vertical');
	let h = '';
	for (const W of WERKZEUGE)
		h += `<button type="button" class="wp" data-w="${W.id}" aria-label="${W.name} (${W.taste})" data-tip="${W.name}" data-key="${W.taste}">${svg(/** @type {any} */ (ICON)[W.id])}${W.id === 'pin' ? '<span class="wp-form"></span>' : ''}</button>`;
	h += '<i class="wp-trenn" aria-hidden="true"></i>';
	h += '<button type="button" class="wp wp-farbe" data-farbe aria-label="Markierfarbe wählen" data-tip="Farbe"><i></i></button>';
	h += `<button type="button" class="wp" data-standort hidden aria-label="Meinen Standort zeigen (L)" data-tip="Mein Standort" data-key="L">${svg(ICON.standort)}</button>`;
	h += '<i class="wp-trenn" aria-hidden="true"></i>';
	h += `<button type="button" class="wp" data-ebenen aria-pressed="false" aria-label="Ebenen" data-tip="Ebenen">${svg('<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>')}</button>`;
	leiste.innerHTML = h;
	stage.appendChild(leiste);

	leiste.addEventListener('click', (e) => {
		const b = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('button'));
		if (!b) return;
		if (b.dataset.w) {
			// Markierung schon aktiv → zweiter Klick wählt die Form
			if (b.dataset.w === 'pin' && app.werkzeug === 'pin') formPopup(b);
			else werkzeugSetzen(b.dataset.w);
		} else if (b.hasAttribute('data-farbe')) {
			if (popup && popup.dataset.art === 'farbe') schliessen();
			else farbPopup(b);
		}
		else if (b.hasAttribute('data-standort')) standortKnopf();
		else if (b.hasAttribute('data-ebenen')) ebenenUmschalten();
	});
	// Rechtsklick auf das Markierungs-Werkzeug = Form wählen (wie in Bildprogrammen)
	leiste.addEventListener('contextmenu', (e) => {
		const b = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('[data-w="pin"]'));
		if (!b) return;
		e.preventDefault();
		formPopup(b);
	});

	app.werkzeugTippen = werkzeugTippen;
	app.pinTippen = pinTippen;
	const cv = document.getElementById('canvas');
	cv?.addEventListener('contextmenu', kontextMenue);
	// Popups schließen: Klick daneben, Esc, Scrollen/Zoomen im Poster
	document.addEventListener(
		'pointerdown',
		(e) => {
			if (popup && !popup.contains(/** @type {Node} */ (e.target)) && !leiste.contains(/** @type {Node} */ (e.target))) schliessen();
		},
		true
	);
	cv?.addEventListener('wheel', schliessen, { passive: true });

	// Tastenkürzel (vor den alten Kürzeln V/H des klassischen Editors)
	document.addEventListener(
		'keydown',
		(e) => {
			if (!liveAn() || !app.DATA || e.ctrlKey || e.metaKey || e.altKey) return;
			const t = /** @type {HTMLElement} */ (e.target);
			if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
			if (document.getElementById('landing') && !document.getElementById('landing')?.classList.contains('hidden')) return;
			const k = e.key.toLowerCase();
			if (e.key === 'Escape' && popup) {
				schliessen();
				return;
			}
			/** @type {Record<string,string>} */
			const map = { h: 'hand', v: 'hand', f: 'farbe', m: 'pin', e: 'radierer' };
			if (map[k]) {
				e.preventDefault();
				e.stopImmediatePropagation();
				werkzeugSetzen(map[k]);
			} else if (k === 'l' && app.standort) {
				e.preventDefault();
				standortKnopf();
			}
		},
		true
	);
	addEventListener('ks-werkzeug', sync);
	addEventListener('ks-standort', sync);
	addEventListener('ks-standort-anzeige', sync);
	// Markierfarbe folgt der Farbe aus dem Bereich „Markieren“
	addEventListener('ks-gespeichert', () => {
		if (app.S && app.S.pinColor && app.S.pinColor !== app.markFarbe) {
			app.markFarbe = app.S.pinColor;
			sync();
		}
	});
	sync();
}
