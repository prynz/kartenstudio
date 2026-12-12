// Gemeinsame Bausteine für eigene Bilder: Qualitäts-Abzeichen, Empfehlungen und die doppelte Bestätigung
// vor Kauf/Download, wenn ein Bild für das gewählte Format zu klein ist.
import { app as appUntyped } from './app.js';
import { geo } from './zeichnen.js';
import { fotoVon, fotoQualitaet, logoQualitaet, fotoAn } from './foto.js';
import { bildInfo } from './bilder.js';
import { zierVon, zierArt } from '../themen/zier.js';

/** @type {any} */
const app = appUntyped;

const zahl = (/** @type {number} */ n) => n.toLocaleString('de-DE');
const cm = (/** @type {number} */ n) => n.toFixed(n < 10 ? 1 : 0).replace('.', ',');

/**
 * Abzeichen + Erklärung zur Bildqualität.
 * @param {{dpi:number, stufe:{k:string,name:string,text:string}, brauch:{w:number,h:number}, mindest?:{w:number,h:number}, cm?:{w:number,h:number}, px?:{w:number,h:number}}} q
 */
export function qualiHTML(q) {
	const dpi = Math.min(q.dpi, 999);
	const balken = Math.max(6, Math.min(100, (q.dpi / 300) * 100));
	let rat = '';
	if (q.stufe.k === 'schlecht') rat = `Für einen scharfen Druck braucht das Bild mindestens <b>${zahl(q.mindest ? q.mindest.w : Math.ceil(q.brauch.w / 2))} × ${zahl(q.mindest ? q.mindest.h : Math.ceil(q.brauch.h / 2))} px</b> (besser ${zahl(q.brauch.w)} × ${zahl(q.brauch.h)} px). Lade das Original in voller Größe hoch, wähle eine kleinere Form/ein kleineres Format oder zoome weniger hinein.`;
	else if (q.stufe.k === 'knapp') rat = `Ideal wären ${zahl(q.brauch.w)} × ${zahl(q.brauch.h)} px. Aus normalem Betrachtungsabstand sieht es trotzdem gut aus.`;
	else if (q.stufe.k === 'gut') rat = `Für 300 dpi wären ${zahl(q.brauch.w)} × ${zahl(q.brauch.h)} px nötig – der Unterschied ist an der Wand kaum sichtbar.`;
	return `<div class="bq bq-${q.stufe.k}" role="status">
<div class="bq-kopf"><span class="bq-punkt" aria-hidden="true"></span><b>Druckqualität: ${q.stufe.name}</b><span class="bq-dpi">${q.dpi >= 999 ? '> 999' : dpi} dpi</span></div>
<div class="bq-balken" aria-hidden="true"><span style="width:${balken.toFixed(0)}%"></span><i style="left:33.3%"></i><i style="left:50%"></i></div>
<p>${q.stufe.text.charAt(0).toUpperCase() + q.stufe.text.slice(1)}.${q.cm && q.px ? ` Dein Bild: ${zahl(q.px.w)} × ${zahl(q.px.h)} px, gedruckt ca. ${cm(q.cm.w)} × ${cm(q.cm.h)} cm.` : ''}</p>
${rat ? `<p class="bq-rat">${rat}</p>` : ''}
</div>`;
}

/** Empfehlung vor dem Hochladen: nötige Pixel für das aktuelle Format @param {number} wCm @param {number} hCm */
export function empfehlungHTML(wCm, hCm, logo = false) {
	const px = (/** @type {number} */ c, /** @type {number} */ d) => zahl(Math.ceil((c / 2.54) * d / 100) * 100);
	if (logo)
		return `<ul class="bq-tipps"><li><b>SVG</b> ist ideal – bleibt in jeder Größe gestochen scharf.</li><li>Sonst <b>PNG mit durchsichtigem Hintergrund</b>, mindestens ${px(wCm, 300)} px breit.</li><li>Bis 40 MB, ohne Rand um das Logo.</li></ul>`;
	return `<ul class="bq-tipps"><li><b>JPG, PNG oder WebP</b> – am besten das Original vom Handy oder der Kamera (nicht aus WhatsApp, das verkleinert).</li><li>Für dieses Format (≈ ${cm(wCm)} × ${cm(hCm)} cm) ideal <b>${px(wCm, 300)} × ${px(hCm, 300)} px</b>, mindestens ${px(wCm, 150)} × ${px(hCm, 150)} px.</li><li>Bis 40 MB. Dein Foto bleibt auf deinem Gerät, bis du bestellst.</li></ul>`;
}

/** Alle Probleme mit eigenen Bildern im aktuellen Poster */
export function bildProbleme() {
	const S = app.S;
	if (!S) return [];
	const g = geo();
	/** @type {{was: string, art: 'fehlt'|'schlecht', dpi?: number, text: string}[]} */
	const P = [];
	if (fotoAn(S) && (!S.motif || S.motif === 'karte')) {
		const F = fotoVon(S);
		const I = bildInfo(F.id);
		if (!F.id || !I || I.status === 'fehlt') P.push({ was: 'Foto', art: 'fehlt', text: F.id ? 'Das Foto ist auf diesem Gerät nicht mehr gespeichert.' : 'Im Foto-Layout ist noch kein Foto eingesetzt.' });
		else {
			const q = fotoQualitaet(g, S);
			if (q && q.stufe.k === 'schlecht') P.push({ was: 'Foto', art: 'schlecht', dpi: q.dpi, text: `Dein Foto hat im Druck nur ca. ${q.dpi} dpi (empfohlen 300, mindestens 150). Nötig wären mindestens ${zahl(q.mindest.w)} × ${zahl(q.mindest.h)} px – es hat ${zahl(q.px.w)} × ${zahl(q.px.h)} px.` });
		}
	}
	const z = zierVon(S);
	if (z.sym === 'logo' && zierArt(S) !== 'aus' && (!S.motif || S.motif === 'karte')) {
		const I = bildInfo(z.logo);
		if (!I || I.status === 'fehlt') P.push({ was: 'Logo', art: 'fehlt', text: 'Das Logo ist auf diesem Gerät nicht mehr gespeichert.' });
		else {
			const gr = app.zierGroesse || z.gr;
			const q = logoQualitaet(g, z.logo, gr, S);
			if (q && q.stufe.k === 'schlecht') P.push({ was: 'Logo', art: 'schlecht', dpi: q.dpi, text: `Dein Logo hat im Druck nur ca. ${q.dpi} dpi – es wirkt pixelig. Besser als SVG oder größeres PNG (mind. ${zahl(Math.ceil(q.brauch.w / 2))} px breit).` });
		}
	}
	return P;
}

/**
 * Kleines Fenster mit Knöpfen; liefert den gewählten Wert (Esc/✕ = '').
 * @param {{titel: string, html: string, knoepfe: {wert: string, text: string, haupt?: boolean, warn?: boolean}[], haken?: string}} o
 * @returns {Promise<string>}
 */
function fenster(o) {
	return new Promise((fertig) => {
		const vorher = /** @type {HTMLElement|null} */ (document.activeElement);
		const el = document.createElement('div');
		el.className = 'bp-huelle';
		el.innerHTML = `<div class="bp-fenster" role="alertdialog" aria-modal="true" aria-labelledby="bpTitel">
<button type="button" class="bp-zu" data-wert="" aria-label="Schließen">✕</button>
<div class="bp-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.01"/></svg></div>
<h2 id="bpTitel">${o.titel}</h2>
<div class="bp-text">${o.html}</div>
${o.haken ? `<label class="bp-haken"><input type="checkbox" data-bp-haken> <span>${o.haken}</span></label>` : ''}
<div class="bp-knoepfe">${o.knoepfe.map((k) => `<button type="button" class="btn${k.haupt ? ' primary' : ''}${k.warn ? ' bp-warn' : ''}" data-wert="${k.wert}"${k.warn && o.haken ? ' disabled' : ''}>${k.text}</button>`).join('')}</div>
</div>`;
		document.body.appendChild(el);
		const zu = (/** @type {string} */ w) => {
			el.remove();
			document.removeEventListener('keydown', taste, true);
			if (vorher && vorher.isConnected) vorher.focus();
			fertig(w);
		};
		const taste = (/** @type {KeyboardEvent} */ e) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				zu('');
			} else if (e.key === 'Tab') {
				const f = [...el.querySelectorAll('button:not([disabled]),input')];
				const i = f.indexOf(/** @type {any} */ (document.activeElement));
				if (e.shiftKey && i <= 0) (/** @type {HTMLElement} */ (f[f.length - 1])).focus(), e.preventDefault();
				else if (!e.shiftKey && i === f.length - 1) (/** @type {HTMLElement} */ (f[0])).focus(), e.preventDefault();
			}
		};
		document.addEventListener('keydown', taste, true);
		el.addEventListener('click', (e) => {
			const t = /** @type {HTMLElement} */ (e.target);
			if (t === el) return zu('');
			const b = /** @type {HTMLElement|null} */ (t.closest('[data-wert]'));
			if (b && !(/** @type {HTMLButtonElement} */ (b).disabled)) zu(b.dataset.wert || '');
		});
		el.addEventListener('change', (e) => {
			const h = /** @type {HTMLInputElement} */ (e.target);
			if (h.matches('[data-bp-haken]')) el.querySelectorAll('.bp-warn').forEach((b) => ((/** @type {HTMLButtonElement} */ (b)).disabled = !h.checked));
		});
		const erst = /** @type {HTMLElement|null} */ (el.querySelector('.btn.primary') || el.querySelector('.btn'));
		if (erst) erst.focus();
	});
}

/** zur Zeile mit dem Bild springen @param {string} was */
function zumBild(was) {
	const gs = /** @type {any} */ (window).__bereich;
	if (typeof gs === 'function') gs(was === 'Logo' ? 'zier' : 'foto');
}

/**
 * Vor Kauf oder Download: Sind alle eigenen Bilder gut genug? Bei ungenügender Qualität
 * braucht es zwei Bestätigungen (Hinweis → ausdrücklich „auf eigene Verantwortung“).
 * @param {'bestellen'|'herunterladen'} aktion
 * @returns {Promise<boolean>}
 */
export async function bildFreigabe(aktion) {
	const P = bildProbleme();
	if (!P.length) return true;
	const tun = aktion === 'bestellen' ? 'bestellen' : 'herunterladen';
	const fehlt = P.find((p) => p.art === 'fehlt');
	if (fehlt) {
		const w = await fenster({
			titel: `${fehlt.was} fehlt`,
			html: `<p>${fehlt.text}</p><p>Ohne ${fehlt.was} bleibt diese Stelle im Druck leer.</p>`,
			knoepfe: [
				{ wert: 'hoch', text: `${fehlt.was} hochladen`, haupt: true },
				{ wert: 'weiter', text: `Ohne ${fehlt.was} ${tun}` }
			]
		});
		if (w === 'hoch') zumBild(fehlt.was);
		if (w !== 'weiter') return false;
	}
	const schlecht = P.filter((p) => p.art === 'schlecht');
	if (!schlecht.length) return true;
	// 1. Bestätigung: Hinweis mit Erklärung und Ausweg
	const w1 = await fenster({
		titel: 'Bildqualität ungenügend',
		html: schlecht.map((p) => `<p>${p.text}</p>`).join('') + '<p>Im Druck wirkt das unscharf oder pixelig. Am besten lädst du eine größere Fassung hoch.</p>',
		knoepfe: [
			{ wert: 'hoch', text: 'Besseres Bild hochladen', haupt: true },
			{ wert: 'weiter', text: 'Trotzdem fortfahren' }
		]
	});
	if (w1 === 'hoch') zumBild(schlecht[0].was);
	if (w1 !== 'weiter') return false;
	// 2. Bestätigung: ausdrücklich auf eigene Verantwortung
	const w2 = await fenster({
		titel: 'Wirklich mit dieser Qualität?',
		html: `<p>Für zu kleine Bilder können wir keinen scharfen Druck gewährleisten – die Unschärfe kommt dann vom Bild selbst, nicht vom Druck. Mit einem größeren Bild verschwindet dieser Hinweis.</p>`,
		haken: 'Ich habe verstanden, dass mein Bild im Druck unscharf wirken kann.',
		knoepfe: [
			{ wert: 'zurueck', text: 'Zurück', haupt: true },
			{ wert: 'ja', text: `Ja, so ${tun}`, warn: true }
		]
	});
	return w2 === 'ja';
}
