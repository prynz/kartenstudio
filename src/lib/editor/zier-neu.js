// Zeile „Zierde & Symbol“ in der Ebenen-Liste (neuer Editor, Abschnitt Text):
// Aufbau (Trennlinie, zwischen den Wörtern, über dem Titel, Emblem) · Symbol · Linienart · Farbe,
// beim Emblem zusätzlich Text oben/unten, Lage, Größe und Füllung. Zustand S.zier, gezeichnet in zeichnen.js.
import './zier-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { msg } from './ansicht.js';
import { geo } from './zeichnen.js';
import { bildHochladen, bildInfo } from './bilder.js';
import { logoQualitaet } from './foto.js';
import { qualiHTML, empfehlungHTML } from './qualitaet-ui.js';
import { ZIER_ARTEN, ZIER_SYMBOLE, ZIER_SYMBOL_IDS, ZIER_LINIEN, ZIER_LAGEN, zierVon, zierArt, symbolBild, linieBild } from '../themen/zier.js';

/** @type {any} */
const app = appUntyped;

const FUELLUNG = [
	['hell', 'Hell'],
	['dunkel', 'Dunkel'],
	['frei', 'Ohne Fläche']
];
/** Skizze je Aufbau (klein, im Stil der Text-Layouts) @param {string} id */
function skizze(id) {
	const t = '<rect x="14" y="44" width="32" height="5" rx="1.5" fill="currentColor"/>';
	const s = '<rect x="20" y="54" width="20" height="3" rx="1.5" fill="currentColor" opacity=".55"/>';
	const sym = (/** @type {number} */ x, /** @type {number} */ y, r = 3.2) => `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" fill="var(--c-accent)"/>`;
	const karte = '<rect x="6" y="6" width="48" height="32" rx="2" fill="currentColor" opacity=".12"/>';
	let inhalt = '';
	if (id === 'aus') inhalt = karte + t + s;
	else if (id === 'trenner') inhalt = karte + '<rect x="14" y="42" width="32" height="5" rx="1.5" fill="currentColor"/><path d="M12 52.5H26M34 52.5H48" stroke="currentColor" stroke-width="1.2"/>' + sym(30, 52.5) + '<rect x="20" y="57" width="20" height="2.6" rx="1.3" fill="currentColor" opacity=".55"/>';
	else if (id === 'zwischen') inhalt = karte + '<rect x="9" y="44" width="16" height="5" rx="1.5" fill="currentColor"/><rect x="35" y="44" width="16" height="5" rx="1.5" fill="currentColor"/>' + sym(30, 46.5) + s;
	else if (id === 'ueber') inhalt = karte + sym(30, 43, 2.6) + '<rect x="14" y="48" width="32" height="5" rx="1.5" fill="currentColor"/><rect x="20" y="56" width="20" height="2.6" rx="1.3" fill="currentColor" opacity=".55"/>';
	else inhalt = karte + '<circle cx="42" cy="24" r="10" fill="var(--c-surface)" stroke="currentColor" stroke-width="1.4"/><circle cx="42" cy="24" r="6" fill="none" stroke="currentColor" stroke-width=".8"/>' + sym(42, 24, 2.4) + t + s;
	return `<svg viewBox="0 0 60 64" aria-hidden="true">${inhalt}</svg>`;
}

/** Zustand ändern (ein Rückgängig-Schritt) @param {Record<string, any>} neu */
function setzen(neu) {
	change(() => {
		app.S.zier = { ...zierVon(app.S), ...neu };
	});
	render();
	zierSync();
}

/** Inhalt neu aufbauen (nicht, während getippt/gezogen wird) */
export function zierSync() {
	const box = document.getElementById('zrBox');
	const S = app.S;
	if (!box || !S) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	if (aktiv && box.contains(aktiv) && aktiv.matches('input')) return;
	const z = zierVon(S);
	const art = z.art;
	const wirk = zierArt(S);
	const emblem = art === 'emblem';
	const hinweis =
		art === 'zwischen' && wirk !== 'zwischen'
			? '<p class="zr-hinweis">Der Titel hat nur ein Wort – das Symbol steht deshalb darüber. Mit zwei Wörtern (z. B. „Anna Tom“) rückt es in die Mitte.</p>'
			: art === 'trenner' && wirk !== 'trenner'
				? '<p class="zr-hinweis">Für die Trennlinie braucht es Titel und Untertitel – solange einer fehlt, steht das Symbol über dem Titel.</p>'
				: '';
	const farbeOk = /^#[0-9a-f]{6}$/i.test(z.farbe);
	const html = `<p class="ns-satz">Symbole, Linien und Embleme geben deinem Poster eine eigene Note – oder setze dein eigenes Logo ein (SVG oder PNG).</p>
<div class="lab">Aufbau</div>
<div class="zr-arten" role="radiogroup" aria-label="Aufbau">${ZIER_ARTEN.map((a) => `<button type="button" role="radio" aria-checked="${art === a.id}" class="${art === a.id ? 'on' : ''}" data-zr-art="${a.id}" title="${a.desc || a.name}">${skizze(a.id)}<span>${a.name}</span></button>`).join('')}</div>
${hinweis}
${
	art === 'aus'
		? ''
		: `<div class="lab">Symbol</div>
<div class="zr-symbole" role="radiogroup" aria-label="Symbol">${ZIER_SYMBOL_IDS.map((id) => `<button type="button" role="radio" aria-checked="${z.sym === id}" class="${z.sym === id ? 'on' : ''}" data-zr-sym="${id}" title="${ZIER_SYMBOLE[/** @type {keyof typeof ZIER_SYMBOLE} */ (id)].name}" aria-label="${ZIER_SYMBOLE[/** @type {keyof typeof ZIER_SYMBOLE} */ (id)].name}">${symbolBild(id, 24)}</button>`).join('')}${logoKnopf(z)}</div>
${z.sym === 'logo' ? logoTeil(z) : ''}
${
	art === 'zwischen' && wirk === 'zwischen'
		? ''
		: `<div class="lab">${emblem ? 'Rand' : 'Linie'}</div>
<div class="zr-linien" role="radiogroup" aria-label="Linienart">${ZIER_LINIEN.filter((x) => !(emblem && x.id === 'keine')).map((x) => `<button type="button" role="radio" aria-checked="${z.linie === x.id}" class="${z.linie === x.id ? 'on' : ''}" data-zr-linie="${x.id}" title="${x.name}">${linieBild(x.id)}<span>${x.name}</span></button>`).join('')}</div>`
}
${
	emblem
		? `<div class="lab">Text im Bogen</div>
<label class="zr-feld"><span>Oben</span><input class="inp" maxlength="40" data-zr-text="oben" value="${esc(z.oben)}" placeholder="${esc((S.title.text || '').toUpperCase())}"></label>
<label class="zr-feld"><span>Unten</span><input class="inp" maxlength="40" data-zr-text="unten" value="${esc(z.unten)}" placeholder="${esc(((S.sub.on && S.sub.text) || 'Koordinaten').toUpperCase())}"></label>
<div class="lab">Lage auf der Karte</div>
<div class="zr-chips">${ZIER_LAGEN.map((x) => `<button type="button" class="chip${z.lage === x.id ? ' on' : ''}" data-zr-lage="${x.id}">${x.name}</button>`).join('')}</div>
<div class="lab">Fläche</div>
<div class="zr-chips">${FUELLUNG.map(([k, n]) => `<button type="button" class="chip${z.fl === k ? ' on' : ''}" data-zr-fl="${k}">${n}</button>`).join('')}</div>
<label class="zr-regler"><span>Größe</span><input type="range" min="70" max="320" step="5" value="${z.gr}" data-zr-gr aria-label="Größe des Emblems"></label>`
		: ''
}
<div class="lab">Farbe</div>
<div class="zr-chips"><button type="button" class="chip${farbeOk ? '' : ' on'}" data-zr-farbe="">Wie die Schrift</button><label class="zr-eigen chip${farbeOk ? ' on' : ''}"><input type="color" value="${farbeOk ? z.farbe : S.pinColor || '#d64545'}" data-zr-farbwahl aria-label="Eigene Farbe"><span style="background:${farbeOk ? z.farbe : 'conic-gradient(#e27a55,#e6b84a,#5a9e6f,#4a7fd1,#9b6ad1,#e27a55)'}"></span>Eigene Farbe</label></div>`
}`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}
/** Knopf „Eigenes Logo“ am Ende des Symbol-Rasters @param {any} z */
function logoKnopf(z) {
	const I = z.logo ? bildInfo(z.logo) : null;
	const bild = I && I.status === 'da' ? `<img src="${I.schirm}" alt="">` : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
	const on = z.sym === 'logo';
	return `<button type="button" role="radio" aria-checked="${on}" class="zr-logo${on ? ' on' : ''}" data-zr-logo title="Eigenes Logo (SVG oder PNG)" aria-label="Eigenes Logo">${bild}</button><input type="file" accept=".svg,image/svg+xml,image/png,image/webp,image/jpeg" hidden data-zr-logodatei>`;
}
/** Einstellungen zum Logo (Name, tauschen, einfarbig, Qualität) @param {any} z */
function logoTeil(z) {
	const I = bildInfo(z.logo);
	if (!I || I.status !== 'da') return `<div class="zr-logo-zeile"><button type="button" class="chip" data-zr-logoneu>${I && I.status === 'fehlt' ? 'Logo fehlt – neu hochladen' : 'Logo hochladen'}</button></div>${empfehlungHTML(4, 4, true)}`;
	const q = app.zierGroesse ? logoQualitaet(geo(), z.logo, app.zierGroesse) : null;
	return `<div class="zr-logo-zeile"><span class="zr-logo-name">${esc(I.name || 'Logo')}${I.vektor ? ' · Vektor (immer scharf)' : ` · ${I.w} × ${I.h} px`}</span><button type="button" class="chip${z.logoFarbe ? ' on' : ''}" data-zr-logofarbe aria-pressed="${!!z.logoFarbe}">Einfarbig</button><button type="button" class="chip" data-zr-logoneu>Anderes Logo</button><button type="button" class="chip" data-zr-logoweg>Entfernen</button></div>${q ? qualiHTML(q) : ''}`;
}

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Kurzinfo für den Kopf der Zeile */
export function zierInfo() {
	const S = app.S;
	const z = zierVon(S);
	if (z.art === 'aus' || !z.art) return 'Anker, Herz, Kompass, Emblem …';
	const a = ZIER_ARTEN.find((x) => x.id === z.art);
	return (a ? a.name : '') + ' · ' + (z.sym === 'logo' ? 'Eigenes Logo' : ZIER_SYMBOLE[/** @type {keyof typeof ZIER_SYMBOLE} */ (z.sym)].name);
}

/** Einmal beim Start: Kasten anlegen (zieht in die Zeile „Zierde & Symbol“ um) */
export function initZierNeu() {
	const nach = document.getElementById('fbBox') || document.getElementById('nsBox');
	if (!nach || document.getElementById('zrBox')) return;
	const box = document.createElement('div');
	box.id = 'zrBox';
	box.className = 'neu-stil zr-box';
	nach.after(box);
	// Testhilfe
	/** @type {any} */ (window).__zier = (/** @type {any} */ z) => setzen(z);

	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (!app.S) return;
		const datei = () => /** @type {HTMLInputElement|null} */ (box.querySelector('[data-zr-logodatei]'))?.click();
		if (t.closest('[data-zr-logo]')) {
			const z = zierVon(app.S);
			if (z.logo && bildInfo(z.logo)?.status === 'da') setzen({ sym: 'logo' });
			else datei();
			return;
		}
		if (t.closest('[data-zr-logoneu]')) return datei();
		if (t.closest('[data-zr-logofarbe]')) return setzen({ logoFarbe: !zierVon(app.S).logoFarbe });
		if (t.closest('[data-zr-logoweg]')) {
			setzen({ sym: 'anker', logo: '' });
			msg('Logo entfernt – Strg+Z holt es zurück', 'ok');
			return;
		}
		const b = /** @type {HTMLElement|null} */ (t.closest('[data-zr-art],[data-zr-sym],[data-zr-linie],[data-zr-lage],[data-zr-fl],[data-zr-farbe]'));
		if (!b) return;
		const d = b.dataset;
		if (d.zrArt) {
			const neu = /** @type {Record<string, any>} */ ({ art: d.zrArt });
			// Emblem ohne Rand sieht nicht aus – dann Seil als schöner Standard
			if (d.zrArt === 'emblem' && zierVon(app.S).linie === 'keine') neu.linie = 'seil';
			setzen(neu);
		} else if (d.zrSym) setzen({ sym: d.zrSym });
		else if (d.zrLinie) setzen({ linie: d.zrLinie });
		else if (d.zrLage) setzen({ lage: d.zrLage });
		else if (d.zrFl) setzen({ fl: d.zrFl });
		else if (d.zrFarbe !== undefined) setzen({ farbe: '' });
	});
	// Tippen/Ziehen: live zeichnen, ein Rückgängig-Schritt je Feld
	let offen = false;
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S) return;
		if (!offen) {
			begin();
			offen = true;
		}
		const z = zierVon(app.S);
		if (t.dataset.zrText) z[/** @type {'oben'|'unten'} */ (t.dataset.zrText)] = t.value.slice(0, 40);
		else if (t.matches('[data-zr-gr]')) z.gr = +t.value;
		else if (t.matches('[data-zr-farbwahl]')) z.farbe = t.value;
		app.S.zier = z;
		render();
	});
	const fertig = () => {
		if (offen) {
			commit();
			offen = false;
		}
		setTimeout(zierSync, 0);
	};
	box.addEventListener('change', async (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!t.matches('[data-zr-logodatei]')) return fertig();
		const f = t.files && t.files[0];
		t.value = '';
		if (!f) return;
		msg('Logo wird vorbereitet …', 'busy');
		try {
			const { id } = await bildHochladen(f);
			const z = zierVon(app.S);
			setzen({ sym: 'logo', logo: id, art: z.art === 'aus' ? 'ueber' : z.art });
			msg('Logo eingesetzt ✓', 'ok');
		} catch (err) {
			msg(/** @type {Error} */ (err).message || 'Das Logo konnte nicht geladen werden.', 'err');
		}
	});
	box.addEventListener('focusout', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('input:not([type=file])')) fertig();
	});
	window.addEventListener('ks-bild', () => zierSync());
}
