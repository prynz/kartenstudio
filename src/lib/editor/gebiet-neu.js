// Zeile „Gebiet hervorheben“ in der Ebenen-Liste (neuer Editor, Abschnitt Karte):
// Stadt/Stadtteil/Gemeinde suchen → Umriss wird betont, der Rest der Karte leicht gedämpft.
// Gesucht wird nur auf Enter/Knopf (Regeln des öffentlichen Suchdienstes: kein Suchen beim Tippen).
import './gebiet-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change, clampView } from './zustand.js';
import { render } from './zeichnen.js';
import { msg } from './ansicht.js';
import { MW } from './basis.js';
import { gebietVon, gebietSuchen, gebietHuelle, flaecheAus, GEBIET_LINIEN, DAEMPFEN } from './gebiet.js';
import { gebieteUm, grenzeFlaeche, kurzArt } from './grenzen.js';
import { kartenXY } from './neu.js';

/** @type {any} */
const app = appUntyped;

const FARBEN = ['#d64545', '#e27a55', '#e0b341', '#3f8f5f', '#2f6db5', '#7a4fb5', '#1f3d32', '#222222'];

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Suchzustand (nicht im Entwurf) */
const SUCHE = { q: '', laeuft: false, fehler: '', treffer: /** @type {any[]} */ ([]) };

/** Gebiete rund um den Ort (aus static/grenzen) – nicht im Entwurf.
 * ansicht: '' = Übersicht, sonst id der geöffneten Gruppe (Stadtteile, Viertel …) */
const UM = { key: '', laeuft: false, daten: /** @type {import('./grenzen.js').Umgebung|null} */ (null), ansicht: '', filter: '', aussehen: false, suche: false };
/** Listen, auf die die Knöpfe verweisen @type {Record<string, any[]>} */
let LISTEN = {};
/** fertige Umriss-Bildchen @type {Map<string, string>} */
const BILD = new Map();

/** Gebiete rund um die Ortsmitte holen (einmal je Ort) */
function umgebungPruefen() {
	const c = app.DATA && app.DATA.center;
	if (!c) return;
	const key = c[0].toFixed(4) + ',' + c[1].toFixed(4);
	if (key === UM.key) return;
	Object.assign(UM, { key, laeuft: true, daten: null, ansicht: '', filter: '' });
	BILD.clear();
	gebieteUm(c[0], c[1])
		.then((d) => {
			if (UM.key === key) UM.daten = d;
		})
		.catch(() => {})
		.finally(() => {
			if (UM.key !== key) return;
			UM.laeuft = false;
			gebietSync(true);
		});
}

// ---------- Umrisse als kleine SVG-Bildchen ----------
/** @param {any} g Grenze → MultiPolygon (einmal entpackt) */
const flaeche = (g) => g._f || (g._f = grenzeFlaeche(g));

/** Rahmen + Umrechnung Länge/Breite → Bildpunkte @param {number[]} b [w,s,o,n] @param {number} W */
function abbildung(b, W) {
	const kx = Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180);
	const bw = Math.max(1e-6, (b[2] - b[0]) * kx),
		bh = Math.max(1e-6, b[3] - b[1]);
	const H = Math.round(Math.min(W * 1.4, Math.max(W * 0.55, (W * bh) / bw)));
	const k = Math.min((W - 4) / bw, (H - 4) / bh);
	const ox = (W - bw * k) / 2,
		oy = (H - bh * k) / 2;
	return { W, H, xy: (/** @type {number} */ lon, /** @type {number} */ lat) => [ox + (lon - b[0]) * kx * k, oy + (b[3] - lat) * k] };
}
/** SVG-Pfad einer Fläche, Punkte näher als „min“ fallen weg @param {number[][][][]} mp @param {any} A @param {number} min */
function pfad(mp, A, min) {
	let d = '';
	for (const poly of mp)
		for (const ring of poly) {
			let lx = 1e9,
				ly = 1e9,
				n = 0,
				teil = '';
			for (const [lon, lat] of ring) {
				const [x, y] = A.xy(lon, lat);
				if (Math.abs(x - lx) + Math.abs(y - ly) < min) continue;
				teil += (n++ ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
				lx = x;
				ly = y;
			}
			if (n > 2) d += teil + 'Z';
		}
	return d;
}
/** Hülle mehrerer Grenzen @param {any[]} L */
const huelleVon = (L) => L.reduce((h, g) => [Math.min(h[0], g.huelle[0]), Math.min(h[1], g.huelle[1]), Math.max(h[2], g.huelle[2]), Math.max(h[3], g.huelle[3])], [180, 90, -180, -90]);

/**
 * Bildchen: eine oder mehrere Flächen.
 * @param {string} key @param {any[]} L @param {{W?: number, bezug?: any, hier?: string, aktiv?: string, punkt?: boolean, klick?: string, cls?: string}} o
 */
function umriss(key, L, o = {}) {
	const k = key + '|' + (o.aktiv || '');
	const fertig = BILD.get(k);
	if (fertig) return fertig;
	const W = o.W || 64;
	const A = abbildung(huelleVon(o.bezug ? [o.bezug, ...L] : L), W);
	const min = W > 120 ? 0.7 : 1.1;
	let svg = `<svg class="gb-svg ${o.cls || ''}" viewBox="0 0 ${W} ${A.H}" aria-hidden="${o.klick ? 'false' : 'true'}"${o.klick ? ' role="group" aria-label="Karte der Gebiete"' : ''}>`;
	if (o.bezug) svg += `<path class="gb-bezug" d="${pfad(flaeche(o.bezug), A, min)}"/>`;
	L.forEach((g, i) => {
		const c = g.id === o.aktiv ? ' on' : g.id === o.hier ? ' hier' : '';
		svg += o.klick
			? `<path class="gb-teil${c}" d="${pfad(flaeche(g), A, min)}" data-gb-g="${o.klick}:${i}"><title>${esc(g.name)}</title></path>`
			: `<path class="gb-teil${c}" d="${pfad(flaeche(g), A, min)}"/>`;
	});
	const c = app.DATA && app.DATA.center;
	if (o.punkt && c) {
		const [x, y] = A.xy(c[0], c[1]);
		svg += `<circle class="gb-punkt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(W / 22).toFixed(1)}"/>`;
	}
	svg += '</svg>';
	BILD.set(k, svg);
	return svg;
}

const PFEIL = '<svg class="gb-pf" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const HAKEN = '<svg class="gb-ok" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/** Übersicht: Leiter „Liegt in“ + Kacheln der Gruppen @param {string} aktiv */
function uebersichtHTML(aktiv) {
	const D = /** @type {import('./grenzen.js').Umgebung} */ (UM.daten);
	LISTEN.kette = D.kette;
	const leiter = D.kette
		.map(
			(g, i) => `<button type="button" class="gb-stufe${g.id === aktiv ? ' on' : ''}" data-gb-g="kette:${i}" aria-pressed="${g.id === aktiv}" style="--t:${i}">
<span class="gb-mini">${umriss('k' + g.id, [g], { W: 40, punkt: true })}</span><span class="gb-name"><b>${esc(g.name)}</b><small>${esc(kurzArt(g.art))}</small></span>${g.id === aktiv ? HAKEN : ''}</button>`
		)
		.join('');
	const kacheln = D.gruppen
		.map((gr) => {
			LISTEN[gr.id] = gr.liste;
			const an = gr.liste.some((g) => g.id === aktiv);
			return `<button type="button" class="gb-kachel${an ? ' hat' : ''}" data-gb-auf="${gr.id}">
<span class="gb-k-bild">${umriss('g' + gr.id, gr.liste, { W: 120, bezug: gr.bezug, hier: gr.hier, aktiv })}</span>
<span class="gb-k-text"><b>${esc(gr.titel)}</b><small>${gr.liste.length} ${gr.liste.length === 1 ? 'Gebiet' : 'Gebiete'}</small></span>${PFEIL}</button>`;
		})
		.join('');
	return `<section class="gb-abschnitt"><h4 class="gb-h">Liegt in</h4><div class="gb-leiter">${leiter}</div></section>
${kacheln ? `<section class="gb-abschnitt"><h4 class="gb-h">Darin &amp; rundherum</h4><div class="gb-kacheln">${kacheln}</div></section>` : ''}`;
}

/** Liste einer Gruppe (gefiltert, bei langen Listen nach Anfangsbuchstaben) @param {any} gr @param {string} aktiv */
function listeHTML(gr, aktiv) {
	const f = UM.filter.trim().toLocaleLowerCase('de');
	const L = gr.liste.map((/** @type {any} */ g, /** @type {number} */ i) => ({ g, i })).filter((/** @type {any} */ x) => !f || x.g.name.toLocaleLowerCase('de').includes(f));
	if (!L.length) return `<p class="gb-leer">Nichts gefunden für „${esc(UM.filter)}“.</p>`;
	const abc = L.length > 24 && !f;
	let h = '',
		zuletzt = '';
	for (const { g, i } of L) {
		const b = g.name.charAt(0).toLocaleUpperCase('de');
		if (abc && b !== zuletzt) {
			h += `<div class="gb-abc">${esc(b)}</div>`;
			zuletzt = b;
		}
		h += `<button type="button" class="gb-eintrag${g.id === aktiv ? ' on' : ''}${g.id === gr.hier ? ' hier' : ''}" data-gb-g="${gr.id}:${i}" aria-pressed="${g.id === aktiv}">
<span class="gb-mini">${umriss('e' + g.id, [g], { W: 32 })}</span><span class="gb-name"><b>${esc(g.name)}</b>${gr.id === 'nah' || g.id === gr.hier ? `<small>${g.id === gr.hier ? 'Hier' : esc(kurzArt(g.art))}</small>` : ''}</span>${g.id === aktiv ? HAKEN : ''}</button>`;
	}
	return h;
}

/** geöffnete Gruppe: Karte zum Antippen + Filter + Liste @param {string} aktiv */
function gruppeHTML(aktiv) {
	const D = /** @type {import('./grenzen.js').Umgebung} */ (UM.daten);
	const gr = D.gruppen.find((x) => x.id === UM.ansicht);
	if (!gr) return uebersichtHTML(aktiv);
	LISTEN[gr.id] = gr.liste;
	return `<div class="gb-zurueck-zeile"><button type="button" class="gb-zurueck" data-gb-zu><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Alle Gebiete</button></div>
<h4 class="gb-titel">${esc(gr.satz)} <small>${gr.liste.length}</small></h4>
<div class="gb-karte">${umriss('G' + gr.id, gr.liste, { W: 300, bezug: gr.bezug, hier: gr.hier, aktiv, klick: gr.id })}</div>
<p class="gb-tipp">Tippe auf eine Fläche oder wähle unten aus der Liste.</p>
${gr.liste.length > 10 ? `<input class="inp gb-filter" type="search" data-gb-filter placeholder="${esc(gr.titel)} filtern …" value="${esc(UM.filter)}" aria-label="${esc(gr.titel)} filtern" autocomplete="off">` : ''}
<div class="gb-liste" data-gb-liste>${listeHTML(gr, aktiv)}</div>`;
}

/** Bereich „Gebiete rund um den Ort“ @param {string} aktiv */
function umgebungHTML(aktiv) {
	LISTEN = {};
	if (UM.laeuft) return '<div class="gb-lade"><span></span><span></span><span></span></div>';
	if (!UM.daten || !UM.daten.kette.length) return '<p class="gb-tipp">Für diesen Ort gibt es keine fertigen Grenzen (nur Deutschland und Österreich). Suche unten nach einem Gebiet.</p>';
	return UM.ansicht ? gruppeHTML(aktiv) : uebersichtHTML(aktiv);
}

/** Kurzinfo für den Kopf der Zeile */
export function gebietInfo() {
	gebietRaumSetzen();
	const G = gebietVon(app.S);
	return G.an ? G.name : 'aus';
}

/** Farbreihe (leer = keine/Auto) @param {string} attr @param {string} wert @param {string} leerName */
function farbReihe(attr, wert, leerName) {
	return `<div class="gb-farben">${`<button type="button" class="gb-auto${wert ? '' : ' on'}" data-${attr}="" title="${leerName}">${leerName}</button>`}${FARBEN.map((c) => `<button type="button" data-${attr}="${c}" style="background:${c}" class="${wert === c ? 'on' : ''}" aria-label="Farbe ${c}" title="${c}"></button>`).join('')}<label class="gb-eigen" title="Eigene Farbe"><input type="color" value="${wert || '#d64545'}" data-${attr}-in aria-label="Eigene Farbe"></label></div>`;
}

/** Inhalt aufbauen (nicht während ein Regler gezogen/getippt wird) */
export function gebietSync(immer = false) {
	const box = document.getElementById('gbBox');
	const S = app.S;
	if (!box || !S) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	if (!immer && aktiv && box.contains(aktiv) && aktiv.matches('input[type=range],input[type=color],input[type=search]')) return;
	const G = gebietVon(S);
	const ort = (app.DATA && app.DATA.place) || '';
	const treffer = SUCHE.treffer.length
		? `<div class="gb-treffer" role="list">${SUCHE.treffer.map((t, i) => `<button type="button" role="listitem" data-gb-nimm="${i}"><b>${esc(t.name)}</b><span>${esc(t.art)}${t.voll ? ' · ' + esc(t.voll) : ''}</span></button>`).join('')}</div>`
		: '';
	umgebungPruefen();
	gebietRaumSetzen();
	const sucheAuf = UM.suche || !!(SUCHE.treffer.length || SUCHE.fehler || SUCHE.laeuft);
	const aktivKarte = G.an
		? `<div class="gb-aktiv"><span class="gb-mini">${umriss('a' + G.id + G.name, [{ id: '', huelle: gebietHuelle(G.poly), _f: G.poly }], { W: 44 })}</span><div><small>Hervorgehoben</small><b>${esc(G.name)}</b><span>${esc(kurzArt(G.art))}</span></div>
<button type="button" class="chip" data-gb-passen title="Karte so verschieben, dass das ganze Gebiet zu sehen ist">Einpassen</button>
<button type="button" class="ft-weg" data-gb-weg aria-label="Hervorhebung entfernen" title="Hervorhebung entfernen"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>
<details class="gb-klapp" data-gb-klapp="aussehen"${UM.aussehen ? ' open' : ''}><summary>Aussehen anpassen</summary><div class="gb-klapp-in">
<div class="lab">Rest der Karte dämpfen</div>
<div class="zr-chips">${DAEMPFEN.map((d) => `<button type="button" class="chip${Math.abs(G.daempfen - d.id) < 0.03 ? ' on' : ''}" data-gb-daempfen="${d.id}">${d.name}</button>`).join('')}</div>
<label class="zr-regler"><span>Stärke</span><input type="range" min="0" max="0.9" step="0.01" value="${G.daempfen}" data-gb-staerke aria-label="Stärke des Dämpfens"></label>
<div class="lab">Umriss</div>
<div class="zr-chips">${GEBIET_LINIEN.map((l) => `<button type="button" class="chip${G.linie === l.id ? ' on' : ''}" data-gb-linie="${l.id}">${l.name}</button>`).join('')}</div>
${G.linie !== 'keine' ? `<label class="zr-regler"><span>Linie</span><input type="range" min="0.5" max="6" step="0.1" value="${G.breite}" data-gb-breite aria-label="Stärke der Umrisslinie"></label>${farbReihe('gb-rand', G.rand, 'Auto')}` : ''}
<div class="lab">Fläche einfärben</div>
${farbReihe('gb-fuell', G.fuell, 'Keine')}
${G.fuell ? `<label class="zr-regler"><span>Deckkraft</span><input type="range" min="0.03" max="0.5" step="0.01" value="${G.deck}" data-gb-deck aria-label="Deckkraft der Fläche"></label>` : ''}
</div></details>`
		: '';
	const html = `${aktivKarte || '<p class="ns-satz">Wähle ein Gebiet – es wird entlang seiner Grenze eingezeichnet, der Rest der Karte tritt sanft zurück.</p>'}
${umgebungHTML(G.id)}
<details class="gb-klapp gb-andere" data-gb-klapp="suche"${sucheAuf ? ' open' : ''}><summary>Anderes Gebiet suchen</summary><div class="gb-klapp-in">
<form class="gb-suche" data-gb-form>
<input class="inp" type="search" data-gb-q placeholder="Stadt, Gemeinde oder Stadtbezirk" value="${esc(SUCHE.q)}" aria-label="Gebiet suchen" autocomplete="off">
<button type="submit" class="chip on" ${SUCHE.laeuft ? 'disabled' : ''}>${SUCHE.laeuft ? 'Sucht …' : 'Suchen'}</button>
</form>
${ort && !SUCHE.treffer.length ? `<button type="button" class="chip gb-schnell" data-gb-ort>Umriss von „${esc(ort)}“ suchen</button>` : ''}
${SUCHE.fehler ? `<p class="gb-fehler">${esc(SUCHE.fehler)}</p>` : ''}
${treffer}</div></details>
<p class="gb-quelle">${esc(UM.daten && UM.daten.quelle.length ? 'Grenzen: ' + UM.daten.quelle.join(' · ') : 'Grenzen © OpenStreetMap-Mitwirkende')}</p>`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}

/** Gebiet setzen (Teilwerte) @param {any} teil */
function setzen(teil) {
	const S = app.S;
	S.gebiet = { ...gebietVon(S), ...teil };
}

/** Karte auf das Gebiet einpassen (rückgängig machbar) */
/** Großes Gebiet (Regierungsbezirk …) darf ganz ins Bild – Grenzen für Zoom/Verschieben erweitern */
function gebietRaumSetzen() {
	const G = app.S ? gebietVon(app.S) : null;
	if (!G || !G.an || !G.poly.length || !app.DATA) return void (app.gebietRaum = null);
	const R = app.gebietRaum;
	if (R && R.D === app.DATA && R.poly === G.poly) return;
	const [w, s, o, n] = gebietHuelle(G.poly);
	const a = kartenXY(w, n),
		b = kartenXY(o, s);
	app.gebietRaum = { D: app.DATA, poly: G.poly, x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
}

function einpassen() {
	const S = app.S;
	const G = gebietVon(S);
	if (!G.an || !app.DATA || !S.view) return;
	const [w, s, o, n] = gebietHuelle(G.poly);
	const a = kartenXY(w, n),
		b = kartenXY(o, s);
	const bw = Math.abs(b.x - a.x),
		bh = Math.abs(b.y - a.y);
	if (!(bw > 0 && bh > 0)) return;
	gebietRaumSetzen();
	change(() => {
		const v = S.view;
		const MH = MW * v.a;
		v.z = Math.min(MW / (bw * 1.18), MH / (bh * 1.18));
		v.cx = (a.x + b.x) / 2;
		v.cy = (a.y + b.y) / 2;
		clampView(v);
	});
}

/** Suche starten @param {string} q */
async function suchen(q) {
	q = q.trim();
	if (!q || SUCHE.laeuft) return;
	SUCHE.q = q;
	SUCHE.laeuft = true;
	SUCHE.fehler = '';
	SUCHE.treffer = [];
	gebietSync(true);
	try {
		const c = app.DATA && app.DATA.center;
		SUCHE.treffer = await gebietSuchen(q, c ? { lon: c[0], lat: c[1] } : null);
		const ohne = /** @type {any} */ (SUCHE.treffer).ohne;
		if (!SUCHE.treffer.length)
			SUCHE.fehler = ohne
				? `„${ohne}“ ist in den Kartendaten nur als Punkt eingetragen, ohne Grenze. Versuch es mit dem Stadtbezirk, der Gemeinde oder der ganzen Stadt.`
				: 'Kein Gebiet mit Umriss gefunden. Versuch es mit dem Namen einer Stadt, Gemeinde oder eines Stadtbezirks.';
	} catch (e) {
		SUCHE.fehler = /** @type {Error} */ (e).message || 'Die Gebietssuche ist gerade nicht erreichbar.';
	}
	SUCHE.laeuft = false;
	gebietSync(true);
	// Fokus auf den ersten Treffer (Tastatur), sonst zurück ins Suchfeld
	const box = document.getElementById('gbBox');
	const z = /** @type {HTMLElement|null} */ (box && box.querySelector('[data-gb-nimm], [data-gb-q]'));
	if (z) z.focus({ preventScroll: true });
}

/** Treffer übernehmen @param {any} t */
function nehmen(t) {
	change(() => setzen({ an: true, id: t.id || '', name: t.name, art: t.art, poly: t.poly }));
	SUCHE.treffer = [];
	gebietSync();
	// liegt das Gebiet nicht im Bild, Karte hinschieben
	einpassen();
	msg(`„${t.name}“ ist hervorgehoben`, 'ok');
}

/** Beim Wechsel Übersicht ↔ Gruppe an den Anfang des Kastens scrollen (nur die Seitenleiste) @param {HTMLElement} box */
function nachOben(box) {
	const sc = /** @type {HTMLElement|null} */ (box.closest('.wz-panes'));
	if (!sc) return;
	const oben = box.getBoundingClientRect().top - sc.getBoundingClientRect().top;
	if (oben < 0) sc.scrollTop += oben - 60;
	const z = /** @type {HTMLElement|null} */ (box.querySelector('[data-gb-zu], [data-gb-auf]'));
	if (z) z.focus({ preventScroll: true });
}

/** Einmal beim Start: Kasten anlegen (zieht in die Zeile „Gebiet hervorheben“) */
export function initGebietNeu() {
	const nach = document.getElementById('fbBox') || document.getElementById('nsBox');
	if (!nach || document.getElementById('gbBox')) return;
	const box = document.createElement('div');
	box.id = 'gbBox';
	box.className = 'neu-stil gb-box';
	nach.after(box);

	box.addEventListener('submit', (e) => {
		e.preventDefault();
		const q = /** @type {HTMLInputElement|null} */ (box.querySelector('[data-gb-q]'));
		if (q) suchen(q.value);
	});
	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const S = app.S;
		if (!S) return;
		/** @param {string} sel */
		const el = (sel) => /** @type {HTMLElement|null} */ (t.closest(sel));
		/** @type {any} */
		let x;
		if (el('[data-gb-ort]')) {
			const q = /** @type {HTMLInputElement|null} */ (box.querySelector('[data-gb-q]'));
			const ort = (app.DATA && app.DATA.place) || '';
			if (q) q.value = ort;
			return void suchen(ort);
		}
		if ((x = el('[data-gb-g]'))) {
			const [liste, i] = String(x.dataset.gbG).split(':');
			const g = (LISTEN[liste] || [])[+i];
			if (!g) return;
			if (gebietVon(S).an && gebietVon(S).id === g.id) {
				change(() => setzen({ an: false, id: '', poly: [], name: '', art: '' }));
				return gebietSync();
			}
			const poly = flaecheAus({ type: 'MultiPolygon', coordinates: grenzeFlaeche(g) });
			if (poly) nehmen({ id: g.id, name: g.name, art: g.art, poly });
			return;
		}
		// auf-/zugeklappte Bereiche sofort merken (das „toggle“-Ereignis kommt erst später –
		// wird der Kasten dazwischen neu aufgebaut, klappte der Bereich sonst wieder zu)
		if ((x = el('details[data-gb-klapp] > summary'))) {
			const d = /** @type {HTMLDetailsElement} */ (x.parentElement);
			if (d.dataset.gbKlapp === 'aussehen') UM.aussehen = !d.open;
			if (d.dataset.gbKlapp === 'suche') UM.suche = !d.open;
			return;
		}
		if ((x = el('[data-gb-auf]'))) {
			UM.ansicht = String(x.dataset.gbAuf);
			UM.filter = '';
			gebietSync(true);
			return nachOben(box);
		}
		if (el('[data-gb-zu]')) {
			UM.ansicht = '';
			UM.filter = '';
			gebietSync(true);
			return nachOben(box);
		}
		if ((x = el('[data-gb-nimm]'))) return nehmen(SUCHE.treffer[+(/** @type {string} */ (x.dataset.gbNimm))]);
		if (el('[data-gb-passen]')) return einpassen();
		if (el('[data-gb-weg]')) {
			change(() => setzen({ an: false, id: '', poly: [], name: '', art: '' }));
			return gebietSync();
		}
		if ((x = el('[data-gb-daempfen]'))) change(() => setzen({ daempfen: +(/** @type {string} */ (x.dataset.gbDaempfen)) }));
		else if ((x = el('[data-gb-linie]'))) change(() => setzen({ linie: x.dataset.gbLinie }));
		else if ((x = el('[data-gb-rand]'))) change(() => setzen({ rand: x.dataset.gbRand }));
		else if ((x = el('[data-gb-fuell]'))) change(() => setzen({ fuell: x.dataset.gbFuell }));
		else return;
		gebietSync();
	});
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S) return;
		/** @type {any} */
		let teil = null;
		if (t.matches('[data-gb-staerke]')) teil = { daempfen: +t.value };
		else if (t.matches('[data-gb-breite]')) teil = { breite: +t.value };
		else if (t.matches('[data-gb-deck]')) teil = { deck: +t.value };
		else if (t.matches('[data-gb-rand-in]')) teil = { rand: t.value };
		else if (t.matches('[data-gb-fuell-in]')) teil = { fuell: t.value };
		else if (t.matches('[data-gb-q]')) SUCHE.q = t.value;
		else if (t.matches('[data-gb-filter]')) {
			// nur die Liste neu, damit das Feld den Fokus behält
			UM.filter = t.value;
			const gr = UM.daten && UM.daten.gruppen.find((x) => x.id === UM.ansicht);
			const ziel = box.querySelector('[data-gb-liste]');
			if (gr && ziel) ziel.innerHTML = listeHTML(gr, gebietVon(app.S).id);
			box.dataset.html = '';
		}
		if (!teil) return;
		begin();
		setzen(teil);
		render();
	});
	box.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.matches('[data-gb-q], [data-gb-filter]')) return;
		commit();
		t.blur();
		gebietSync();
	});
	box.addEventListener('keydown', (e) => {
		// Esc in der Suche leert die Trefferliste
		if (e.key === 'Escape' && SUCHE.treffer.length) {
			SUCHE.treffer = [];
			gebietSync(true);
		}
	});
}

// für Tests: window.__gebiet({name, poly, …}) bzw. __gebiet(null) zum Entfernen
if (typeof window !== 'undefined')
	/** @type {any} */ (window).__gebiet = (/** @type {any} */ g) => {
		change(() => (g ? setzen({ an: true, ...g }) : setzen({ an: false, poly: [] })));
		gebietSync();
	};
