// Zeile „Gebiet hervorheben“ in der Ebenen-Liste (neuer Editor, Abschnitt Karte):
// Stadt/Stadtteil/Gemeinde suchen → Umriss wird betont, der Rest der Karte leicht gedämpft.
// Gesucht wird nur auf Enter/Knopf (Regeln des öffentlichen Suchdienstes: kein Suchen beim Tippen).
import './gebiet-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change, clampView } from './zustand.js';
import { render } from './zeichnen.js';
import { msg } from './ansicht.js';
import { MW } from './basis.js';
import { gebietVon, gebietSuchen, gebietHuelle, GEBIET_LINIEN, DAEMPFEN } from './gebiet.js';
import { kartenXY } from './neu.js';

/** @type {any} */
const app = appUntyped;

const FARBEN = ['#d64545', '#e27a55', '#e0b341', '#3f8f5f', '#2f6db5', '#7a4fb5', '#1f3d32', '#222222'];

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Suchzustand (nicht im Entwurf) */
const SUCHE = { q: '', laeuft: false, fehler: '', treffer: /** @type {any[]} */ ([]) };

/** Kurzinfo für den Kopf der Zeile */
export function gebietInfo() {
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
	const html = `<p class="ns-satz">Hebe eine Stadt, einen Stadtteil oder eine Gemeinde hervor – der Rest der Karte tritt sanft zurück.</p>
<form class="gb-suche" data-gb-form>
<input class="inp" type="search" data-gb-q placeholder="Stadt, Gemeinde oder Stadtbezirk" value="${esc(SUCHE.q)}" aria-label="Gebiet suchen" autocomplete="off">
<button type="submit" class="chip on" ${SUCHE.laeuft ? 'disabled' : ''}>${SUCHE.laeuft ? 'Sucht …' : 'Suchen'}</button>
</form>
${ort && !G.an && !SUCHE.treffer.length ? `<button type="button" class="chip gb-schnell" data-gb-ort>Umriss von „${esc(ort)}“ suchen</button>` : ''}
${SUCHE.fehler ? `<p class="gb-fehler">${esc(SUCHE.fehler)}</p>` : ''}
${treffer}
${
	G.an
		? `<div class="gb-aktiv"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><path d="M5 6l5-2 5 3 4-2v13l-4 2-5-3-5 2z" stroke-dasharray="3 2"/></svg><div><b>${esc(G.name)}</b><span>${esc(G.art)}</span></div>
<button type="button" class="chip" data-gb-passen title="Karte so verschieben, dass das ganze Gebiet zu sehen ist">Einpassen</button>
<button type="button" class="ft-weg" data-gb-weg aria-label="Hervorhebung entfernen" title="Hervorhebung entfernen"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>
<div class="lab">Rest der Karte dämpfen</div>
<div class="zr-chips">${DAEMPFEN.map((d) => `<button type="button" class="chip${Math.abs(G.daempfen - d.id) < 0.03 ? ' on' : ''}" data-gb-daempfen="${d.id}">${d.name}</button>`).join('')}</div>
<label class="zr-regler"><span>Stärke</span><input type="range" min="0" max="0.9" step="0.01" value="${G.daempfen}" data-gb-staerke aria-label="Stärke des Dämpfens"></label>
<div class="lab">Umriss</div>
<div class="zr-chips">${GEBIET_LINIEN.map((l) => `<button type="button" class="chip${G.linie === l.id ? ' on' : ''}" data-gb-linie="${l.id}">${l.name}</button>`).join('')}</div>
${
	G.linie !== 'keine'
		? `<label class="zr-regler"><span>Linie</span><input type="range" min="0.5" max="6" step="0.1" value="${G.breite}" data-gb-breite aria-label="Stärke der Umrisslinie"></label>${farbReihe('gb-rand', G.rand, 'Auto')}`
		: ''
}
<div class="lab">Fläche einfärben</div>
${farbReihe('gb-fuell', G.fuell, 'Keine')}
${G.fuell ? `<label class="zr-regler"><span>Deckkraft</span><input type="range" min="0.03" max="0.5" step="0.01" value="${G.deck}" data-gb-deck aria-label="Deckkraft der Fläche"></label>` : ''}`
		: ''
}
<p class="gb-quelle">Grenzen © OpenStreetMap-Mitwirkende</p>`;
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
	change(() => setzen({ an: true, name: t.name, art: t.art, poly: t.poly }));
	SUCHE.treffer = [];
	gebietSync();
	// liegt das Gebiet nicht im Bild, Karte hinschieben
	einpassen();
	msg(`„${t.name}“ ist hervorgehoben`, 'ok');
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
		if ((x = el('[data-gb-nimm]'))) return nehmen(SUCHE.treffer[+(/** @type {string} */ (x.dataset.gbNimm))]);
		if (el('[data-gb-passen]')) return einpassen();
		if (el('[data-gb-weg]')) {
			change(() => setzen({ an: false, poly: [], name: '', art: '' }));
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
		if (!teil) return;
		begin();
		setzen(teil);
		render();
	});
	box.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.matches('[data-gb-q]')) return;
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
