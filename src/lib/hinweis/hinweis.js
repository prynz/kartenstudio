// Kunden-Hinweise: Fehler, Ideen, Wünsche, Fragen – direkt an der Stelle, wo sie auffallen.
//
// • Lasche „Feedback“ am rechten Rand (und alles mit [data-hinweis]) öffnet ein kleines Fenster.
// • „Stelle zeigen“: Kunde tippt auf die Stelle (Knopf, Menü, Poster) → wir bekommen Beschreibung + Lage.
// • Ab und zu – selten, nie mitten in der Arbeit – fragt eine kleine Sprechblase, ob alles geklappt hat.
// • Versand an KONFIG.hinweisApi (server/shop-worker → POST /api/hinweis). Ohne Server oder offline
//   bleibt der Hinweis im Browser und wird beim nächsten Besuch nachgeschickt.
// • Gelesen werden die Hinweise auf /intern/hinweise.
// Läuft auf der Startseite und im Editor, unabhängig davon, ob der Editor schon geladen ist.
import { resolve } from '$app/paths';
import { KONFIG } from '../konfig.js';
import './hinweis.css';

const ARTEN = [
	{ id: 'fehler', name: 'Fehler', satz: 'Was ist passiert – und was hättest du erwartet?', ico: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>' },
	{ id: 'idee', name: 'Idee', satz: 'Was würde Kartenstudio für dich besser machen?', ico: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/>' },
	{ id: 'fehlt', name: 'Fehlt mir', satz: 'Welches Motiv, welche Funktion oder welcher Ort fehlt dir?', ico: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>' },
	{ id: 'frage', name: 'Frage', satz: 'Wobei kommst du nicht weiter?', ico: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5M12 16.5h.01"/>' }
];
const ICO = (/** @type {string} */ p, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
	sprech: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>',
	ziel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
	zu: '<path d="M6 6l12 12M18 6 6 18"/>',
	haken: '<path d="M5 12.5l4.5 4.5L19 7"/>',
	daumen: '<path d="M7 11v9H4v-9h3zM7 11l4-7c1.5 0 2.5 1.2 2.2 2.7L12.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/>'
};

const SPEICHER = 'kartenstudio.hinweise.v1'; // noch nicht gesendete Hinweise (Warteschlange)
const FRAGE = 'kartenstudio.hinweis-frage.v1'; // {naechste: Zeitpunkt, nie: bool}
const TAG = 86400000;

/** @type {{art: string, text: string, email: string, technik: boolean, stelle: any, offen: boolean, gesendet: string}} */
const Z = { art: '', text: '', email: '', technik: true, stelle: null, offen: false, gesendet: '' };
/** letzte Fehlermeldungen der Seite (helfen beim Nachstellen) @type {string[]} */
const FEHLER = [];
const esc = (/** @type {any} */ s) => String(s ?? '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lesen = (/** @type {string} */ k, /** @type {any} */ d) => {
	try {
		return JSON.parse(localStorage.getItem(k) || '') ?? d;
	} catch {
		return d;
	}
};
const schreiben = (/** @type {string} */ k, /** @type {any} */ v) => {
	try {
		localStorage.setItem(k, JSON.stringify(v));
	} catch {
		/* voller Speicher – dann eben nicht */
	}
};

let fenster = /** @type {HTMLElement|null} */ (null);
let tab = /** @type {HTMLElement|null} */ (null);
let frage = /** @type {HTMLElement|null} */ (null);

/* ---------------- Fenster ---------------- */

function fensterHTML() {
	if (Z.gesendet)
		return `<div class="hw-danke"><span class="hw-danke-ico">${ICO(I.haken, 28)}</span><b>Danke dir!</b><p>${esc(Z.gesendet)}</p><button type="button" class="hw-knopf" data-hw-zu>Schließen</button></div>`;
	const art = ARTEN.find((a) => a.id === Z.art);
	const st = Z.stelle;
	return `<div class="hw-kopf"><div><b id="hwTitel">Feedback an uns</b><small>Fehler, Ideen, Wünsche – wir lesen alles.</small></div><button type="button" class="hw-x" data-hw-zu aria-label="Schließen">${ICO(I.zu)}</button></div>
<div class="hw-arten" role="radiogroup" aria-label="Worum geht es?">${ARTEN.map((a) => `<button type="button" role="radio" aria-checked="${a.id === Z.art}" class="hw-art${a.id === Z.art ? ' on' : ''}" data-hw-art="${a.id}">${ICO(a.ico)}<span>${a.name}</span></button>`).join('')}</div>
<label class="hw-feld"><span class="hw-lab">${esc(art ? art.satz : 'Worum geht es? Erzähl kurz.')}</span><textarea data-hw-text rows="4" maxlength="2000" placeholder="Schreib einfach drauflos …">${esc(Z.text)}</textarea></label>
<div class="hw-stelle">${
		st
			? `<div class="hw-stelle-gew">${ICO(I.ziel, 16)}<span><small>Stelle</small><b>${esc(st.titel)}</b></span><button type="button" data-hw-zeigen>Ändern</button><button type="button" class="hw-x klein" data-hw-stelle-weg aria-label="Stelle entfernen">${ICO(I.zu, 14)}</button></div>`
			: `<button type="button" class="hw-zeigen" data-hw-zeigen>${ICO(I.ziel, 17)}<span><b>Stelle zeigen</b><small>Tippe auf den Knopf, das Menü oder die Stelle im Poster</small></span></button>`
	}</div>
<details class="hw-mehr"><summary>Antwort erwünscht? <span>(freiwillig)</span></summary><label class="hw-feld"><span class="hw-lab">E-Mail für Rückfragen</span><input type="email" data-hw-email maxlength="120" autocomplete="email" placeholder="du@beispiel.de" value="${esc(Z.email)}"></label></details>
<label class="hw-technik"><input type="checkbox" data-hw-technik ${Z.technik ? 'checked' : ''}><span>Technische Angaben mitsenden <small>(Seite, Bereich, Ort &amp; Stil des Posters, Gerät, Browser – hilft beim Nachstellen)</small></span></label>
<div class="hw-fuss"><button type="button" class="hw-knopf" data-hw-senden ${Z.text.trim().length < 3 ? 'disabled' : ''}>Absenden</button><small>Keine Anmeldung nötig. <a href="${esc(resolve(/** @type {any} */ ('/datenschutz')))}" target="_blank" rel="noopener">Datenschutz</a></small></div>`;
}

function zeichnen() {
	if (!fenster) return;
	fenster.innerHTML = fensterHTML();
}

/** Fenster öffnen @param {string} [art] */
export function hinweisOeffnen(art) {
	frageZu();
	if (art && ARTEN.some((a) => a.id === art)) Z.art = art;
	if (Z.gesendet) Z.gesendet = '';
	Z.offen = true;
	if (!fenster) aufbauen();
	zeichnen();
	/** @type {HTMLElement} */ (fenster).hidden = false;
	requestAnimationFrame(() => {
		fenster?.classList.add('auf');
		/** @type {HTMLElement|null} */ (fenster?.querySelector('[data-hw-text]'))?.focus({ preventScroll: true });
	});
	tab?.setAttribute('aria-expanded', 'true');
}

function schliessen() {
	Z.offen = false;
	fenster?.classList.remove('auf');
	setTimeout(() => {
		if (fenster && !Z.offen) fenster.hidden = true;
	}, 220);
	tab?.setAttribute('aria-expanded', 'false');
	if (Z.gesendet) {
		Z.gesendet = '';
		Z.text = '';
		Z.stelle = null;
		Z.art = '';
	}
}

/* ---------------- Stelle zeigen ---------------- */

let zeigeBand = /** @type {HTMLElement|null} */ (null);
let rahmen = /** @type {HTMLElement|null} */ (null);
const eigen = (/** @type {Element|null} */ el) => !!el && !!el.closest('.hw-fenster, .hw-tab, .hw-band, .hw-rahmen, .hw-frage');

function zeigenStarten() {
	document.body.classList.add('hw-zeigt');
	if (fenster) fenster.hidden = true;
	if (!zeigeBand) {
		zeigeBand = document.createElement('div');
		zeigeBand.className = 'hw-band';
		zeigeBand.setAttribute('role', 'status');
		zeigeBand.innerHTML = `${ICO(I.ziel, 18)}<span>Tippe auf die Stelle, um die es geht</span><button type="button" data-hw-abbrechen>Abbrechen</button>`;
		document.body.appendChild(zeigeBand);
		rahmen = document.createElement('div');
		rahmen.className = 'hw-rahmen';
		document.body.appendChild(rahmen);
	}
	zeigeBand.hidden = false;
	/** @type {HTMLElement} */ (rahmen).hidden = true;
	addEventListener('pointermove', ueber, true);
	addEventListener('pointerdown', schlucken, true);
	addEventListener('click', getippt, true);
	addEventListener('keydown', taste, true);
}

function zeigenEnde() {
	document.body.classList.remove('hw-zeigt');
	if (zeigeBand) zeigeBand.hidden = true;
	if (rahmen) rahmen.hidden = true;
	removeEventListener('pointermove', ueber, true);
	removeEventListener('pointerdown', schlucken, true);
	removeEventListener('click', getippt, true);
	removeEventListener('keydown', taste, true);
	if (fenster && Z.offen) {
		fenster.hidden = false;
		zeichnen();
	}
}

/** Element unter dem Zeiger, ohne unsere eigenen Teile @param {number} x @param {number} y */
function ziel(x, y) {
	return document.elementsFromPoint(x, y).find((e) => !eigen(e) && e !== document.documentElement && e !== document.body) || null;
}
/** sinnvolle Einheit: Knopf, Feld, Karte, Zeile – sonst das Element selbst @param {Element} el */
function einheit(el) {
	return el.closest('button, a, input, select, textarea, label, summary, [role=button], [role=tab], li, .chip, .wz-card, .eb-zeile, .gb-kachel, .gb-eintrag, svg#poster, .poster-huelle, .lp-sec, section') || el;
}
function ueber(/** @type {PointerEvent} */ e) {
	if (!rahmen) return;
	const el = ziel(e.clientX, e.clientY);
	if (!el) return void (rahmen.hidden = true);
	const r = einheit(el).getBoundingClientRect();
	Object.assign(rahmen.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
	rahmen.hidden = false;
}
function schlucken(/** @type {PointerEvent} */ e) {
	if (eigen(/** @type {Element} */ (e.target))) return;
	e.preventDefault();
	e.stopPropagation();
}
function getippt(/** @type {MouseEvent} */ e) {
	const t = /** @type {Element} */ (e.target);
	if (t.closest('[data-hw-abbrechen]')) {
		e.preventDefault();
		e.stopPropagation();
		return zeigenEnde();
	}
	if (eigen(t)) return;
	e.preventDefault();
	e.stopPropagation();
	const el = ziel(e.clientX, e.clientY);
	if (el) Z.stelle = beschreiben(el, e.clientX, e.clientY);
	zeigenEnde();
}
function taste(/** @type {KeyboardEvent} */ e) {
	if (e.key === 'Escape') {
		e.preventDefault();
		e.stopPropagation();
		zeigenEnde();
	}
}

/** Kurzer, lesbarer Text eines Elements @param {Element|null} el */
function kurztext(el) {
	if (!el) return '';
	// Hauptzeile bevorzugen (Knöpfe mit Name + Zusammenfassung: „Ort & Ausschnitt / Bamberg“)
	const fett = el.querySelector(':scope b, :scope strong');
	const roh = el.getAttribute('aria-label') || el.getAttribute('title') || (/** @type {HTMLInputElement} */ (el).placeholder) || (fett && /** @type {HTMLElement} */ (fett).innerText) || /** @type {HTMLElement} */ (el).innerText || el.textContent || '';
	const zeile = roh.split('\n').map((z) => z.trim()).find(Boolean) || '';
	return zeile.replace(/\s+/g, ' ').slice(0, 70);
}

/**
 * Was wurde angetippt? Beschreibung für Menschen + Pfad für uns.
 * @param {Element} roh @param {number} x @param {number} y
 */
function beschreiben(roh, x, y) {
	const el = einheit(roh);
	// Überschriften der umgebenden Bereiche („Gebiet hervorheben › Stadtbezirke von Paris“)
	/** @type {string[]} */
	const bereiche = [];
	for (let a = el.parentElement; a && bereiche.length < 3; a = a.parentElement) {
		if (!a.matches('section, li, details, fieldset, [role=dialog], .eb-gruppe, .lp-sec, .wz-pane, .oa-box')) continue;
		const k = a.querySelector(':scope > .eb-zeile .eb-name b, :scope > summary, :scope > h1, :scope > h2, :scope > h3, :scope > legend, :scope > .lab, :scope > header h2, :scope > .eb-gruppe-kopf b, :scope > div > h2');
		const t = kurztext(k);
		if (t && !bereiche.includes(t) && t !== kurztext(el)) bereiche.unshift(t);
	}
	// im Poster? → Lage in Prozent
	let poster = null;
	const p = document.querySelector('.poster-huelle') || document.getElementById('poster');
	if (p && (p.contains(roh) || roh.closest('#canvas'))) {
		const r = p.getBoundingClientRect();
		if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) poster = { x: Math.round(((x - r.left) / r.width) * 100), y: Math.round(((y - r.top) / r.height) * 100) };
	}
	const eigenerText = kurztext(el);
	const titel = poster ? `Im Poster (${poster.x} % von links, ${poster.y} % von oben)` : [...bereiche.slice(-2), eigenerText || el.tagName.toLowerCase()].join(' › ');
	/** @type {string[]} */
	const pfad = [];
	for (let a = /** @type {Element|null} */ (roh); a && a !== document.body && pfad.length < 6; a = a.parentElement) {
		const kl = [...a.classList].filter((k) => !/^(on|auf|hidden|svelte-)/.test(k)).slice(0, 2);
		pfad.unshift(a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') + (kl.length ? '.' + kl.join('.') : ''));
	}
	return { titel: titel.slice(0, 160), text: eigenerText, bereiche, pfad: pfad.join(' > ').slice(0, 300), poster, x: Math.round(x), y: Math.round(y) };
}

/* ---------------- Senden ---------------- */

function seite() {
	// Teilen-/Entwurfs-Links (#e=…) enthalten das ganze Poster → nur die Schlüssel mitschicken
	const h = location.hash.replace(/^#/, '');
	const schluessel = h ? h.split('&').map((t) => t.split('=')[0]).filter((k) => /^\w{1,12}$/.test(k)) : [];
	return location.pathname + (schluessel.length ? ' #' + schluessel.join(',') : '');
}

function technik() {
	const w = /** @type {any} */ (window);
	let editor = null;
	try {
		editor = typeof w.__ksKontext === 'function' ? w.__ksKontext() : null;
	} catch {
		/* Editor noch nicht bereit */
	}
	const editorSichtbar = document.body.classList.contains('wiz-on');
	return {
		seite: seite(),
		ansicht: editorSichtbar ? 'editor' : document.getElementById('landing') && !document.getElementById('landing')?.classList.contains('hidden') ? 'startseite' : 'seite',
		editor: editorSichtbar ? editor : null,
		geraet: `${innerWidth}×${innerHeight} @${Math.round(devicePixelRatio * 100) / 100}`,
		touch: matchMedia('(pointer: coarse)').matches,
		browser: navigator.userAgent.slice(0, 220),
		sprache: navigator.language,
		fehler: FEHLER.slice(-5)
	};
}

function api() {
	const k = /** @type {any} */ (KONFIG);
	return String(k.hinweisApi || k.shopApi || '').replace(/\/$/, '');
}

/** @param {any} h */
async function senden(h) {
	const a = api();
	if (!a) return false;
	try {
		const r = await fetch(a + '/api/hinweis', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(h), keepalive: true });
		return r.ok;
	} catch {
		return false;
	}
}

/** Warteschlange nachschicken (beim Laden und nach erfolgreichem Senden) */
async function nachschicken() {
	const offen = lesen(SPEICHER, []);
	if (!Array.isArray(offen) || !offen.length || !api()) return;
	/** @type {any[]} */
	const rest = [];
	for (const h of offen) if (!(await senden(h))) rest.push(h);
	schreiben(SPEICHER, rest);
}

async function absenden() {
	const text = Z.text.trim();
	if (text.length < 3) return;
	const h = {
		art: Z.art || 'sonstiges',
		text: text.slice(0, 2000),
		email: /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,}$/i.test(Z.email.trim()) ? Z.email.trim() : '',
		stelle: Z.stelle,
		technik: Z.technik ? technik() : { seite: seite() },
		zeit: new Date().toISOString()
	};
	const knopf = /** @type {HTMLButtonElement|null} */ (fenster?.querySelector('[data-hw-senden]'));
	if (knopf) {
		knopf.disabled = true;
		knopf.textContent = 'Wird gesendet …';
	}
	const ok = await senden(h);
	if (!ok) {
		const offen = lesen(SPEICHER, []);
		schreiben(SPEICHER, [...(Array.isArray(offen) ? offen : []), h].slice(-20));
	} else nachschicken();
	// wer etwas geschickt hat, wird eine Weile nicht mehr gefragt
	const f = lesen(FRAGE, {});
	schreiben(FRAGE, { ...f, naechste: Date.now() + 45 * TAG });
	Z.gesendet = ok ? 'Dein Hinweis ist bei uns angekommen. Wir schauen ihn uns an.' : 'Dein Hinweis ist gespeichert und wird automatisch gesendet, sobald die Verbindung klappt.';
	zeichnen();
	window.dispatchEvent(new CustomEvent('ks-hinweis', { detail: { ok, art: h.art } }));
}

/* ---------------- Nachfrage (selten, schonend) ---------------- */

let aktiv = 0; // Minuten mit Bedienung im Editor
let aenderungen = 0;
let zuletztBedient = 0;
let gefragt = false;

function darfFragen() {
	const f = lesen(FRAGE, {});
	if (f.nie || Date.now() < (f.naechste || 0)) return false;
	if (gefragt || Z.offen || document.body.classList.contains('hw-zeigt')) return false;
	if (!document.body.classList.contains('wiz-on') || document.hidden) return false;
	// nicht mitten in der Arbeit: tippen, ziehen, offene Fenster, gerade bedient
	const a = document.activeElement;
	if (a && a.matches('input, textarea, select, [contenteditable]')) return false;
	if (Date.now() - zuletztBedient < 4000) return false;
	if (document.querySelector('[role=dialog]:not([hidden]):not(.hidden), .tour-blase, #korb:not(.hidden), #meine:not(.hidden), #chat.open')) return false;
	return true;
}

/** Sprechblase zeigen @param {'normal'|'fehler'} [art] */
export function hinweisFrage(art = 'normal') {
	gefragt = true;
	if (!frage) {
		frage = document.createElement('div');
		frage.className = 'hw-frage';
		frage.setAttribute('role', 'dialog');
		frage.setAttribute('aria-label', 'Kurze Frage');
		document.body.appendChild(frage);
	}
	const fehler = art === 'fehler';
	frage.innerHTML = `<button type="button" class="hw-x klein" data-hw-frage-zu aria-label="Später">${ICO(I.zu, 14)}</button>
<b>${fehler ? 'Da hat gerade etwas nicht geklappt.' : 'Kurze Frage: Läuft alles rund?'}</b>
<p>${fehler ? 'Magst du uns kurz sagen, was du gemacht hast? Dann können wir es beheben.' : 'Fehlt dir etwas oder hakt es irgendwo? Ein Satz genügt.'}</p>
<div class="hw-frage-knoepfe">${fehler ? `<button type="button" class="hw-knopf" data-hw-frage="fehler">Problem melden</button>` : `<button type="button" class="hw-chip" data-hw-frage="gut">${ICO(I.daumen, 15)} Alles gut</button><button type="button" class="hw-chip" data-hw-frage="fehler">Etwas hakt</button><button type="button" class="hw-chip" data-hw-frage="idee">Ich hätte eine Idee</button>`}</div>
<button type="button" class="hw-nie" data-hw-nie>Nicht mehr fragen</button>`;
	frage.hidden = false;
	requestAnimationFrame(() => frage?.classList.add('auf'));
}

function frageZu(/** @type {number} */ tage = 0) {
	if (!frage || frage.hidden) return;
	frage.classList.remove('auf');
	setTimeout(() => frage && (frage.hidden = true), 220);
	if (tage) {
		const f = lesen(FRAGE, {});
		schreiben(FRAGE, { ...f, naechste: Date.now() + tage * TAG });
	}
}

/* ---------------- Aufbau ---------------- */

function aufbauen() {
	fenster = document.createElement('div');
	fenster.className = 'hw-fenster';
	fenster.setAttribute('role', 'dialog');
	fenster.setAttribute('aria-labelledby', 'hwTitel');
	fenster.hidden = true;
	document.body.appendChild(fenster);
	fenster.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.matches('[data-hw-text]')) {
			Z.text = t.value;
			const k = /** @type {HTMLButtonElement|null} */ (fenster?.querySelector('[data-hw-senden]'));
			if (k) k.disabled = Z.text.trim().length < 3;
		}
		if (t.matches('[data-hw-email]')) Z.email = t.value;
		if (t.matches('[data-hw-technik]')) Z.technik = t.checked;
	});
	fenster.addEventListener('click', (e) => {
		const t = /** @type {Element} */ (e.target);
		const art = t.closest('[data-hw-art]');
		if (art) {
			const id = art.getAttribute('data-hw-art') || '';
			Z.art = Z.art === id ? '' : id;
			zeichnen();
			/** @type {HTMLElement|null} */ (fenster?.querySelector('[data-hw-text]'))?.focus({ preventScroll: true });
		}
		if (t.closest('[data-hw-zu]')) schliessen();
		if (t.closest('[data-hw-zeigen]')) zeigenStarten();
		if (t.closest('[data-hw-stelle-weg]')) {
			Z.stelle = null;
			zeichnen();
		}
		if (t.closest('[data-hw-senden]')) absenden();
	});
	fenster.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') schliessen();
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) absenden();
	});
}

export function initHinweis() {
	if (/** @type {any} */ (window).__hinweisAn) return;
	/** @type {any} */ (window).__hinweisAn = true;
	// Lasche am Rand
	const knopf = document.createElement('button');
	tab = knopf;
	knopf.type = 'button';
	tab.className = 'hw-tab';
	tab.setAttribute('aria-expanded', 'false');
	tab.setAttribute('aria-label', 'Feedback geben: Fehler, Idee, Wunsch oder Frage');
	tab.innerHTML = `${ICO(I.sprech, 15)}<span>Feedback</span>`;
	tab.addEventListener('click', () => (Z.offen ? schliessen() : hinweisOeffnen()));
	document.body.appendChild(tab);
	// alles mit [data-hinweis] öffnet ebenfalls (Fußzeile, Hilfe-Menü, Chat …)
	document.addEventListener('click', (e) => {
		const t = /** @type {Element} */ (e.target).closest?.('[data-hinweis]');
		if (!t) return;
		e.preventDefault();
		hinweisOeffnen(t.getAttribute('data-hinweis') || '');
	});
	// Sprechblase
	document.addEventListener('click', (e) => {
		const t = /** @type {Element} */ (e.target);
		const k = t.closest?.('[data-hw-frage]');
		if (k) {
			const w = k.getAttribute('data-hw-frage');
			if (w === 'gut') {
				frageZu(60);
				return;
			}
			frageZu(45);
			hinweisOeffnen(w || '');
		}
		if (t.closest?.('[data-hw-frage-zu]')) frageZu(10);
		if (t.closest?.('[data-hw-nie]')) {
			frageZu();
			schreiben(FRAGE, { nie: true });
		}
	});
	// Fehler merken (für die technischen Angaben) und einmal nachfragen
	const fehler = (/** @type {string} */ m) => {
		FEHLER.push(String(m || 'Fehler').replace(/https?:\/\/\S+/g, '[adresse]').slice(0, 200));
		if (FEHLER.length > 10) FEHLER.shift();
		if (!navigator.webdriver && !gefragt) setTimeout(() => darfFragen() && hinweisFrage('fehler'), 1500);
	};
	addEventListener('error', (e) => e.message && fehler(e.message));
	addEventListener('unhandledrejection', (e) => fehler(e.reason && (e.reason.message || String(e.reason))));
	// Nutzung messen: erst nach einiger echter Arbeit im Editor fragen
	const bedient = () => (zuletztBedient = Date.now());
	addEventListener('pointerdown', bedient, { passive: true });
	addEventListener('keydown', bedient, { passive: true });
	addEventListener('ks-gespeichert', () => aenderungen++);
	setInterval(() => {
		if (document.body.classList.contains('wiz-on') && !document.hidden && Date.now() - zuletztBedient < 60000) aktiv++;
	}, 60000);
	setInterval(() => {
		if (navigator.webdriver) return; // automatische Tests: nie von selbst
		if (aktiv >= 4 && aenderungen >= 3 && darfFragen()) hinweisFrage();
	}, 20000);
	/** @type {any} */ (window).__hinweisFrage = (/** @type {any} */ a) => hinweisFrage(a);
	/** @type {any} */ (window).__hinweis = (/** @type {any} */ a) => hinweisOeffnen(a);
	setTimeout(nachschicken, 4000);
}
