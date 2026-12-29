// Bedienung am Poster: „Gespeichert ✓“ im Kopf und „Vorschau als Bild teilen“ (Bereich Fertig › Teilen).
// (Favoriten/Vergleich und Text-im-Poster gehörten zum alten Editor und sind mit Paket D entfallen.)
import { app as appUntyped } from './app.js';
import { renderPNG, dlPlain } from '../export/export.js';
import { msg } from './ansicht.js';

/** @type {any} */
const app = appUntyped;
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/* ---------- „Gespeichert ✓“ ---------- */
let gespTimer = 0;
export function gespeichertZeigen() {
	const e = document.getElementById('gespeichert');
	if (!e) return;
	e.classList.add('on');
	clearTimeout(gespTimer);
	gespTimer = window.setTimeout(() => e.classList.remove('on'), 1800);
}

async function bildTeilen() {
	if (!app.DATA) return;
	const btn = /** @type {HTMLButtonElement} */ ($('shareImg'));
	btn.disabled = true;
	try {
		const cv = await renderPNG(1400);
		// Weißer Hintergrund, damit das Bild im Messenger nicht schwarz erscheint
		const c2 = document.createElement('canvas');
		c2.width = cv.width;
		c2.height = cv.height;
		const x = /** @type {CanvasRenderingContext2D} */ (c2.getContext('2d'));
		x.fillStyle = '#ffffff';
		x.fillRect(0, 0, c2.width, c2.height);
		x.drawImage(cv, 0, 0);
		const blob = await new Promise((res) => c2.toBlob(res, 'image/jpeg', 0.9));
		const name = `${String(app.DATA.place || 'poster').replace(/[^\p{L}\p{N}]+/gu, '-')}-vorschau.jpg`;
		const file = new File([/** @type {Blob} */ (blob)], name, { type: 'image/jpeg' });
		const nav = /** @type {any} */ (navigator);
		if (nav.canShare && nav.canShare({ files: [file] })) {
			try {
				await nav.share({ files: [file], title: 'Mein Kartenposter', text: `Wie findest du mein Poster von ${app.DATA.place}?` });
			} catch (e) {
				/* abgebrochen */
			}
		} else {
			dlPlain(name, /** @type {Blob} */ (blob));
			msg('Vorschaubild gespeichert – jetzt z. B. per WhatsApp verschicken', 'ok');
		}
	} finally {
		btn.disabled = false;
	}
}

export function initDirekt() {
	$('shareImg').onclick = bildTeilen;
	addEventListener('ks-gespeichert', gespeichertZeigen);
}
