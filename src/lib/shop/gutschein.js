// Geschenkgutschein: Wert wählen, Gruß schreiben, in den Warenkorb. Der Code entsteht erst nach der
// Zahlung auf dem Shop-Server; die Danke-Seite zeigt ihn und bietet die Gutscheinkarte als Bild an.
import { GUTSCHEIN, euro } from './katalog.js';
import { dlPlain } from '../export/export.js';
import { EASE, reducedMotion } from '../editor/animation.js';

/** @param {string} s */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** @typedef {{ an?: string, von?: string, text?: string }} Gruss */

/** Farben der Karte (wie das Design-System, aber fest – die Karte ist ein Bild) */
const F = { bg: '#f6f2ec', gruen: '#1f3d32', koralle: '#e27a55', tinte: '#1d2420', grau: '#6b6f68', linie: '#e3dbcf' };

/** Zeilen umbrechen @param {CanvasRenderingContext2D} c @param {string} t @param {number} w */
function umbrechen(c, t, w) {
	/** @type {string[]} */
	const out = [];
	for (const absatz of String(t).split(/\n/)) {
		let z = '';
		for (const wort of absatz.split(/\s+/)) {
			const test = z ? z + ' ' + wort : wort;
			if (c.measureText(test).width > w && z) {
				out.push(z);
				z = wort;
			} else z = test;
		}
		out.push(z);
	}
	return out;
}

/** Gültig-bis als „31.12.2029“ @param {string} iso */
const datum = (iso) => iso.split('-').reverse().join('.');

/**
 * Gutscheinkarte (3:2, 1800 × 1200) als Leinwand.
 * @param {{ wert: number, code?: string, gueltigBis?: string, gruss?: Gruss }} g ohne Code = Vorschau
 */
export async function karte(g) {
	await Promise.all(['600 80px "Inter Tight Variable"', '500 60px "Inter Tight Variable"', '500 30px "Inter Variable"', '600 30px "Inter Variable"', '700 30px "Inter Variable"'].map((f) => document.fonts.load(f).catch(() => {})));
	const W = 1800,
		H = 1200;
	const cv = document.createElement('canvas');
	cv.width = W;
	cv.height = H;
	const c = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
	const serif = '"Inter Tight Variable", "Inter Variable", system-ui, sans-serif',
		sans = '"Inter Variable", Inter, system-ui, sans-serif';
	c.fillStyle = F.bg;
	c.fillRect(0, 0, W, H);
	// grüner Streifen links mit Kartenlinien als Schmuck
	c.fillStyle = F.gruen;
	c.fillRect(0, 0, 520, H);
	c.save();
	c.globalAlpha = 0.18;
	c.strokeStyle = '#ffffff';
	c.lineCap = 'round';
	/** @type {[number, number, number, number, number][]} */
	const linien = [
		[-40, 180, 600, 420, 6],
		[-40, 620, 560, 380, 3],
		[120, -40, 300, 1240, 4],
		[-40, 980, 600, 760, 2.5],
		[380, -40, 220, 1240, 2],
		[-40, 300, 600, 1100, 1.5],
		[60, -40, 560, 600, 1.5]
	];
	for (const [x1, y1, x2, y2, w] of linien) {
		c.lineWidth = w;
		c.beginPath();
		c.moveTo(x1, y1);
		c.quadraticCurveTo((x1 + x2) / 2 + 60, (y1 + y2) / 2 - 40, x2, y2);
		c.stroke();
	}
	c.restore();
	// Herz-Markierung im Streifen
	c.save();
	c.translate(260, 560);
	c.scale(4.2, 4.2);
	c.fillStyle = F.koralle;
	c.fill(new Path2D('M0 15C-9 8-17 1-17-8C-17-14-12-18-7-18C-3-18-1-16 0-13C1-16 3-18 7-18C12-18 17-14 17-8C17 1 9 8 0 15Z'));
	c.restore();
	c.fillStyle = '#ffffff';
	c.font = `600 44px ${serif}`;
	c.textAlign = 'center';
	c.fillText('Kartenstudio', 260, 1100);
	// rechte Seite: Text
	const x = 620,
		breit = W - x - 110;
	c.textAlign = 'left';
	c.fillStyle = F.koralle;
	c.font = `700 30px ${sans}`;
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '6px';
	c.fillText('GESCHENKGUTSCHEIN', x, 170);
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '0px';
	// Betrag in Inter: die Serifenschrift hat auf der Leinwand nur Mediävalziffern (die 5 hängt unter die Linie)
	c.fillStyle = F.tinte;
	c.font = `600 170px ${sans}`;
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '-6px';
	c.fillText(euro(g.wert).replace(',00', ''), x - 8, 360);
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '0px';
	let y = 470;
	const gr = g.gruss || {};
	if (gr.an) {
		c.font = `500 60px ${serif}`;
		c.fillText(`für ${gr.an}`, x, y);
		y += 80;
	}
	if (gr.text) {
		c.fillStyle = F.grau;
		c.font = `500 34px ${sans}`;
		for (const z of umbrechen(c, gr.text, breit).slice(0, 4)) {
			y += 10;
			c.fillText(z, x, y);
			y += 40;
		}
	}
	if (gr.von) {
		c.fillStyle = F.tinte;
		c.font = `500 42px ${serif}`;
		y += 26;
		c.fillText(`– ${gr.von}`, x, y);
	}
	// Code-Feld unten
	const cy = 860;
	c.strokeStyle = F.linie;
	c.lineWidth = 3;
	c.beginPath();
	c.roundRect(x, cy, breit, 150, 24);
	c.stroke();
	c.fillStyle = F.grau;
	c.font = `500 26px ${sans}`;
	c.fillText('Dein Gutschein-Code', x + 40, cy + 52);
	c.fillStyle = g.code ? F.gruen : '#b8b2a7';
	c.font = `700 56px ${sans}`;
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '4px';
	c.fillText(g.code || 'KS-····-····', x + 40, cy + 118);
	if ('letterSpacing' in c) /** @type {any} */ (c).letterSpacing = '0px';
	c.fillStyle = F.grau;
	c.font = `500 26px ${sans}`;
	const host = typeof location !== 'undefined' ? location.host : '';
	c.fillText(`Einlösbar für alle Poster und Wandbilder${host ? ' auf ' + host : ''}${g.gueltigBis ? ' · gültig bis ' + datum(g.gueltigBis) : ''}`, x, 1100);
	return cv;
}

/** Karte als PNG herunterladen @param {Parameters<typeof karte>[0]} g */
export async function karteLaden(g) {
	const cv = await karte(g);
	const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
	dlPlain(`Gutschein-${g.code || 'Vorschau'}.png`, /** @type {Blob} */ (blob));
}

/* ---------- Kaufdialog ---------- */
let wert = GUTSCHEIN.standard;
/** @type {(p: { wert: number, gruss: Gruss }) => void} */
let inKorb = () => {};
let vorschauLauf = 0;

async function vorschau() {
	const n = ++vorschauLauf;
	const cv = await karte({ wert, gruss: gruss() });
	if (n !== vorschauLauf) return;
	const img = /** @type {HTMLImageElement} */ ($('gsBild'));
	img.src = cv.toDataURL('image/jpeg', 0.85);
}
/** @returns {Gruss} */
function gruss() {
	const v = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ ($(id)).value.trim();
	return { an: v('gsAn').slice(0, 60), von: v('gsVon').slice(0, 60), text: v('gsText').slice(0, 280) };
}

export function gutscheinOeffnen() {
	const o = $('gutschein');
	o.hidden = false;
	vorschau();
	if (!reducedMotion()) /** @type {HTMLElement} */ (o.firstElementChild).animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE });
	/** @type {HTMLElement} */ ($('gsWerte').querySelector('.on') || $('gsWerte')).focus();
}
function zu() {
	$('gutschein').hidden = true;
}

/**
 * Dialog einbauen (einmal, aus initKorb).
 * @param {(p: { wert: number, gruss: Gruss }) => void} fn legt den Gutschein in den Warenkorb
 */
export function initGutschein(fn) {
	inKorb = fn;
	if (document.getElementById('gutschein')) return;
	document.body.insertAdjacentHTML(
		'beforeend',
		`<div class="korb-ov gs-ov" id="gutschein" hidden><div class="korb-panel gs-panel" role="dialog" aria-modal="true" aria-labelledby="gsTitel">
<div class="korb-kopf"><h2 id="gsTitel">Geschenkgutschein</h2><button type="button" class="ibtn" id="gsZu" aria-label="Schließen">✕</button></div>
<div class="gs-inhalt">
<p class="gs-satz">Du kennst den Lieblingsort nicht? Verschenke einen Gutschein – gestaltet wird selbst. Einlösbar für alle Poster und Wandbilder, Restguthaben bleibt erhalten.</p>
<img id="gsBild" class="gs-bild" alt="Vorschau der Gutscheinkarte" width="900" height="600">
<div class="wz-sublab">Wert</div>
<div class="wz-chips gs-werte" id="gsWerte" role="group" aria-label="Wert">${GUTSCHEIN.werte.map((w) => `<button type="button" data-w="${w}"${w === wert ? ' class="on"' : ''}>${w} €</button>`).join('')}</div>
<div class="gs-felder">
<label class="wz-field"><span>Für <i>optional</i></span><input id="gsAn" class="inp" maxlength="60" autocomplete="off" placeholder="z. B. Anna & Tom"></label>
<label class="wz-field"><span>Von <i>optional</i></span><input id="gsVon" class="inp" maxlength="60" autocomplete="off" placeholder="z. B. Deine Schwester"></label>
</div>
<label class="wz-field"><span>Gruß <i>optional</i></span><textarea id="gsText" class="inp" rows="2" maxlength="280" placeholder="z. B. Für euren Lieblingsort an der Wand"></textarea></label>
<p class="gs-info">Den Code und die Karte zum Ausdrucken bekommst du direkt nach dem Kauf. Gültig ${GUTSCHEIN.jahre} Jahre bis zum Jahresende.</p>
<button type="button" class="btn primary gs-kaufen" id="gsKorb">In den Warenkorb · <span id="gsPreis">${euro(wert)}</span></button>
</div></div></div>`
	);
	$('gsZu').onclick = zu;
	$('gutschein').addEventListener('click', (e) => {
		if (e.target === e.currentTarget) zu();
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && !$('gutschein').hidden) zu();
	});
	$('gsWerte').addEventListener('click', (e) => {
		const b = /** @type {HTMLElement} */ (e.target).closest('button');
		if (!b) return;
		wert = +(b.dataset.w || GUTSCHEIN.standard);
		$('gsWerte').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
		$('gsPreis').textContent = euro(wert);
		vorschau();
	});
	let t = 0;
	for (const id of ['gsAn', 'gsVon', 'gsText'])
		$(id).addEventListener('input', () => {
			clearTimeout(t);
			t = window.setTimeout(vorschau, 250);
		});
	$('gsKorb').onclick = () => {
		inKorb({ wert, gruss: gruss() });
		zu();
	};
}

/**
 * Gekaufte Gutscheine auf der Danke-Seite (Code groß, Karte als Bild).
 * @param {{ code: string, wert: number, gueltigBis: string, gruss?: Gruss }[]} liste
 */
export function dankeGutscheine(liste) {
	return `<div class="gs-danke">${liste
		.map(
			(g, i) =>
				`<div class="gs-code-box"><small>Gutschein ${euro(g.wert)}${g.gruss && g.gruss.an ? ' für ' + esc(g.gruss.an) : ''}</small><b class="gs-code">${esc(g.code)}</b><span>gültig bis ${datum(g.gueltigBis)}</span><button type="button" class="btn sm" data-gs-karte="${i}">Gutscheinkarte als Bild speichern</button></div>`
		)
		.join('')}<p class="gs-merken">Bitte den Code notieren oder die Karte speichern – nach dem Schließen dieser Seite wird er hier nicht mehr angezeigt.</p></div>`;
}
