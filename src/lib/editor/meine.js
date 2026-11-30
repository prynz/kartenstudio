// „Meine Poster“: mehrere Entwürfe und die eigenen Bestellungen – ohne Konto, nur in diesem Browser.
//
// Entwürfe: Jedes Poster (je Suche/Ort) bekommt eine Kennung (app.entwurfId). Beim automatischen
// Speichern (saveDraft) wird der Eintrag in der Liste aktualisiert. Ein Vorschaubild entsteht nur dort,
// wo das Poster ohnehin als Bild gerechnet wird (Wandansicht, Warenkorb) – sonst bremste es das Gestalten.
// Bestellungen: Die Danke-Seite merkt sich Nummer, Schlüssel, Posten und Gutschein-Codes.
import { app as appUntyped } from './app.js';
import { EASE, reducedMotion } from './animation.js';
import { entwurfVorschau } from './neu.js';

/** @type {any} */
const app = appUntyped;
const ENTWUERFE = 'kartenstudio.meine.v1';
const BESTELLUNGEN = 'kartenstudio.bestellungen.v1';
const MAX = 12;

/** @param {string} s */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @typedef {{ id: string, t: number, name: string, ort: string, bild?: string, farbe?: string, d: any }} Eintrag
 * @typedef {{ id: string, s: string, t: number, summe?: number, zeilen?: {name: string, menge: number}[], status?: string, gutscheine?: any[] }} Bestellung
 */

/** @param {string} k */
function lies(k) {
	try {
		const v = JSON.parse(localStorage.getItem(k) || '[]');
		return Array.isArray(v) ? v : [];
	} catch {
		return [];
	}
}
/** @param {string} k @param {any[]} v */
function schreib(k, v) {
	try {
		localStorage.setItem(k, JSON.stringify(v));
		return true;
	} catch {
		return false;
	}
}

/** @returns {Eintrag[]} */
export const entwuerfe = () => lies(ENTWUERFE);
/** @returns {Bestellung[]} */
export const bestellungen = () => lies(BESTELLUNGEN);

const neueId = () => Math.random().toString(36).slice(2, 10);

/** Neues Poster beginnen (neue Suche, Orts-Link): beim nächsten Speichern entsteht ein neuer Eintrag */
export function neuesPoster() {
	app.entwurfId = '';
}

/**
 * Aktuellen Stand in die Liste übernehmen (aus saveDraft).
 * @param {any} d Entwurf (draftPayload)
 */
export function entwurfMerken(d) {
	if (!d || d.demo || !d.S) return;
	if (!app.entwurfId) app.entwurfId = neueId();
	const liste = entwuerfe();
	const alt = liste.find((e) => e.id === app.entwurfId);
	const ort = String((d.place && d.place.name) || '');
	/** @type {Eintrag} */
	const e = { id: app.entwurfId, t: Date.now(), name: String((d.S.title && d.S.title.text) || ort || 'Mein Poster').slice(0, 60), ort, farbe: d.S.bg && d.S.bg !== 'none' ? d.S.bg : '#ffffff', bild: alt && alt.bild, d };
	const rest = liste.filter((x) => x.id !== e.id);
	let neu = [e, ...rest].slice(0, MAX);
	// Speicher voll? Älteste Einträge weglassen, bis es passt
	while (!schreib(ENTWUERFE, neu) && neu.length > 1) neu = neu.slice(0, -1);
}

/**
 * Vorschaubild für einen Entwurf aus einem schon gerechneten Posterbild (Blob- oder Daten-URL).
 * @param {string} url @param {string} [id] Standard: das offene Poster
 */
export async function entwurfBild(url, id = app.entwurfId) {
	if (!id || !url) return;
	try {
		const im = new Image();
		im.src = url;
		await im.decode();
		const b = 360;
		const k = b / Math.max(im.naturalWidth, im.naturalHeight);
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(im.naturalWidth * k));
		c.height = Math.max(1, Math.round(im.naturalHeight * k));
		const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
		x.fillStyle = '#fff';
		x.fillRect(0, 0, c.width, c.height);
		x.drawImage(im, 0, 0, c.width, c.height);
		const bild = c.toDataURL('image/jpeg', 0.8);
		const liste = entwuerfe();
		const e = liste.find((x) => x.id === id);
		if (!e) return;
		e.bild = bild;
		schreib(ENTWUERFE, liste);
	} catch {}
}

/** Läuft gerade die Erzeugung fehlender Vorschaubilder? */
let bilderLaufen = false;
/**
 * Fehlende Vorschaubilder nacheinander im Hintergrund rechnen (Entwürfe, die nie in der Wandansicht waren).
 * @param {(id: string) => void} [jeBild] nach jedem fertigen Bild (z. B. Anzeige auffrischen)
 */
export async function fehlendeBilder(jeBild) {
	if (bilderLaufen) return;
	bilderLaufen = true;
	try {
		for (const e of entwuerfe()) {
			if (e.bild || !e.d || !e.d.b || (e.d.S && e.d.S.motif && e.d.S.motif !== 'karte')) continue;
			try {
				const u = await entwurfVorschau(e.d, 360);
				await entwurfBild(u, e.id);
				URL.revokeObjectURL(u);
				if (jeBild) jeBild(e.id);
			} catch (err) {
				console.warn('Vorschaubild', err);
			}
		}
	} finally {
		bilderLaufen = false;
	}
}

/** @param {string} id */
export function entwurfLoeschen(id) {
	schreib(
		ENTWUERFE,
		entwuerfe().filter((e) => e.id !== id)
	);
	if (app.entwurfId === id) app.entwurfId = '';
}

/**
 * Bestellung merken bzw. aktualisieren (Danke-Seite).
 * @param {Bestellung} b
 */
export function bestellungMerken(b) {
	const liste = bestellungen();
	const alt = liste.find((x) => x.id === b.id);
	const neu = { ...(alt || {}), ...b, t: (alt && alt.t) || Date.now() };
	schreib(BESTELLUNGEN, [neu, ...liste.filter((x) => x.id !== b.id)].slice(0, 30));
}

/* ---------- Fenster ---------- */
/** @type {{ oeffnen: (e: Eintrag) => Promise<any>, status: (id: string, s: string) => void, neu: () => void }} */
let aktionen = { oeffnen: async () => {}, status: () => {}, neu: () => {} };

/** Zeitpunkt kurz („heute 14:05“, „3. Nov.“) @param {number} t */
function wann(t) {
	const d = new Date(t);
	const heute = new Date();
	const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	if (d.toDateString() === heute.toDateString()) return `heute ${hm}`;
	return `${d.getDate()}. ${['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'][d.getMonth()]}${d.getFullYear() !== heute.getFullYear() ? ' ' + d.getFullYear() : ''}`;
}

const STATUS = /** @type {Record<string, string>} */ ({ offen: 'Zahlung offen', bezahlt: 'Bezahlt', dateien: 'In Vorbereitung', in_druck: 'In Produktion', versendet: 'Versendet', fertig: 'Abgeschlossen', pruefen: 'Wird geprüft' });

/** @param {'entwuerfe'|'bestellungen'} reiter */
function zeichnen(reiter) {
	const box = $('meineInhalt');
	$('meine').dataset.reiter = reiter;
	document.querySelectorAll('#meineReiter button').forEach((b) => {
		const an = /** @type {HTMLElement} */ (b).dataset.r === reiter;
		b.classList.toggle('on', an);
		b.setAttribute('aria-selected', String(an));
	});
	if (reiter === 'entwuerfe') {
		const l = entwuerfe();
		box.innerHTML =
			`<button type="button" class="mp-neu" data-neu><span>+</span>Neues Poster</button>` +
			(l.length
				? `<div class="mp-raster">${l
						.map(
							(e) =>
								`<div class="mp-karte${e.id === app.entwurfId ? ' aktuell' : ''}"><button type="button" class="mp-bild" data-oeffnen="${esc(e.id)}" aria-label="${esc(e.name)} öffnen">${e.bild ? `<img src="${e.bild}" alt="">` : `<span class="mp-platz" style="background:${esc(e.farbe || '#fff')}"><b>${esc(e.name)}</b></span>`}</button><span class="mp-text"><b>${esc(e.name)}</b><small>${e.id === app.entwurfId ? 'Gerade offen · ' : ''}${wann(e.t)}</small></span><button type="button" class="mp-weg" data-weg="${esc(e.id)}" aria-label="${esc(e.name)} löschen">✕</button></div>`
						)
						.join('')}</div>`
				: '<p class="mp-leer">Noch keine Entwürfe. Jedes Poster, das du gestaltest, landet automatisch hier.</p>') +
			'<p class="mp-hinweis">Entwürfe bleiben nur in diesem Browser gespeichert. Zum Weitergeben: Fertig › Teilen.</p>';
	} else {
		const l = bestellungen();
		box.innerHTML = l.length
			? `<div class="mp-best">${l
					.map(
						(b) =>
							`<div class="mp-b"><div class="mp-b-kopf"><b>${esc(b.id)}</b><span class="mp-st">${esc(STATUS[b.status || ''] || 'Status ansehen')}</span></div><small>${wann(b.t)}${b.summe != null ? ' · ' + String(b.summe.toFixed(2)).replace('.', ',') + ' €' : ''}</small>${(b.zeilen || []).length ? `<ul>${(b.zeilen || []).map((z) => `<li>${z.menge > 1 ? z.menge + ' × ' : ''}${esc(z.name)}</li>`).join('')}</ul>` : ''}${(b.gutscheine || []).map((g) => `<p class="mp-gs">Gutschein <b>${esc(g.code)}</b> · ${esc(String(g.wert))} €</p>`).join('')}<button type="button" class="btn sm" data-status="${esc(b.id)}" data-s="${esc(b.s)}">Status ansehen</button></div>`
					)
					.join('')}</div>`
			: '<p class="mp-leer">Noch keine Bestellungen in diesem Browser.</p>';
	}
}

export function meineOeffnen(reiter = /** @type {'entwuerfe'|'bestellungen'} */ ('entwuerfe')) {
	const o = $('meine');
	zeichnen(reiter);
	o.hidden = false;
	// Entwürfe ohne Bild bekommen nach und nach eines
	fehlendeBilder(() => {
		if (!o.hidden && o.dataset.reiter === 'entwuerfe') zeichnen('entwuerfe');
	});
	if (!reducedMotion()) /** @type {HTMLElement} */ (o.firstElementChild).animate([{ transform: 'translateX(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE });
	$('meineZu').focus();
}
function zu() {
	$('meine').hidden = true;
}

/**
 * Fenster und Knopf einbauen (einmal).
 * @param {typeof aktionen} a
 */
export function initMeine(a) {
	aktionen = a;
	if (document.getElementById('meine')) return;
	document.body.insertAdjacentHTML(
		'beforeend',
		`<div class="korb-ov" id="meine" hidden><div class="korb-panel mp-panel" role="dialog" aria-modal="true" aria-labelledby="meineTitel">
<div class="korb-kopf"><h2 id="meineTitel">Meine Poster</h2><button type="button" class="ibtn" id="meineZu" aria-label="Schließen">✕</button></div>
<div class="mp-reiter" id="meineReiter" role="tablist"><button type="button" role="tab" data-r="entwuerfe">Entwürfe</button><button type="button" role="tab" data-r="bestellungen">Bestellungen</button></div>
<div class="mp-inhalt" id="meineInhalt"></div></div></div>`
	);
	$('meineZu').onclick = zu;
	$('meine').addEventListener('click', async (e) => {
		if (e.target === e.currentTarget) return zu();
		const t = /** @type {HTMLElement} */ (e.target);
		const r = /** @type {HTMLElement|null} */ (t.closest('[data-r]'));
		if (r) return zeichnen(/** @type {any} */ (r.dataset.r));
		const o = /** @type {HTMLElement|null} */ (t.closest('[data-oeffnen]'));
		if (o) {
			const eintrag = entwuerfe().find((x) => x.id === o.dataset.oeffnen);
			if (!eintrag) return;
			zu();
			await aktionen.oeffnen(eintrag);
			return;
		}
		const w = /** @type {HTMLElement|null} */ (t.closest('[data-weg]'));
		if (w) {
			entwurfLoeschen(w.dataset.weg || '');
			return zeichnen('entwuerfe');
		}
		const s = /** @type {HTMLElement|null} */ (t.closest('[data-status]'));
		if (s) {
			zu();
			return aktionen.status(s.dataset.status || '', s.dataset.s || '');
		}
		if (t.closest('[data-neu]')) {
			zu();
			aktionen.neu();
		}
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && !$('meine').hidden) zu();
	});
	document.querySelectorAll('[data-meine]').forEach((b) => b.addEventListener('click', () => meineOeffnen()));
}
