// Zeile „Aquarell“ in der Ebenen-Liste (neuer Editor, Abschnitt Karte):
// Farbflecken wie Wasserfarbe, Wasser als Aquarell, Papierstruktur. Zeichnung in aquarell.js.
import './aquarell-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { liveAn, liveWasser } from './neu.js';
import { AQUA_FARBEN, AQUA_LAGEN, aquarellVon } from './aquarell.js';

/** @type {any} */
const app = appUntyped;

/** Kurzinfo für den Kopf der Zeile */
export function aquarellInfo() {
	const A = aquarellVon(app.S);
	if (!A.an) return 'aus';
	const f = AQUA_FARBEN.find((x) => x.c === A.farbe);
	return (f ? f.name : 'Eigene Farbe') + (A.wasser ? ' · Wasser' : '');
}

/** Teil des Zustands ändern @param {Record<string, any>} teil */
function setzen(teil) {
	app.S.aquarell = { ...aquarellVon(app.S), ...teil };
	// Wasser eingeschaltet: Gewässer sofort holen (sonst erst beim nächsten Laden der Karte)
	if (app.S.aquarell.an && app.S.aquarell.wasser) liveWasser();
}

/** @param {string} feld @param {string} wert @param {string} aktiv @param {string} name */
const feld = (feld, wert, aktiv, name) => `<button type="button" class="aq-farbe${wert === aktiv ? ' on' : ''}" data-aq-farbe="${feld}" data-wert="${wert}" title="${name}" aria-label="${name}" style="--f:${wert || 'transparent'}">${wert ? '' : '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4 16L16 4" stroke="currentColor" stroke-width="1.6"/></svg>'}</button>`;

/** Inhalt aufbauen (nicht während ein Regler gezogen wird) */
export function aquarellSync(immer = false) {
	const box = document.getElementById('aqBox');
	const S = app.S;
	if (!box || !S) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	if (!immer && aktiv && box.contains(aktiv) && aktiv.matches('input[type=range]')) return;
	const A = aquarellVon(S);
	const eigen = !AQUA_FARBEN.some((x) => x.c === A.farbe);
	const regler = (/** @type {string} */ k, /** @type {string} */ name, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ v) =>
		`<label class="aq-regler"><span>${name}</span><input type="range" min="${lo}" max="${hi}" step="1" value="${Math.round(v)}" data-aq-regler="${k}" aria-label="${name}"></label>`;
	const html = `<p class="ns-satz">Farbe, die wie Wasserfarbe auf Papier verläuft: ausgefranste Ränder, dunklere Kanten, wolkiges Pigment. Auch im Druck genau so.</p>
<div class="aq-an">
<button type="button" class="chip${A.an ? '' : ' on'}" data-aq-an="0">Aus</button>
<button type="button" class="chip${A.an ? ' on' : ''}" data-aq-an="1">Aquarell an</button>
</div>
${
	A.an
		? `<div class="lab">Farbflecken</div>
<div class="aq-farben">${AQUA_FARBEN.map((x) => feld('farbe', x.c, A.farbe, x.name)).join('')}<label class="aq-farbe aq-eigen${eigen ? ' on' : ''}" title="Eigene Farbe" style="--f:${A.farbe}"><input type="color" value="${A.farbe}" data-aq-in="farbe" aria-label="Eigene Fleckenfarbe"></label></div>
<div class="aq-unter">Zweite Farbe (mischt sich hinein)</div>
<div class="aq-farben">${feld('farbe2', '', A.farbe2, 'Keine')}${AQUA_FARBEN.map((x) => feld('farbe2', x.c, A.farbe2, x.name)).join('')}</div>
${regler('staerke', 'Stärke', 15, 100, A.staerke * 100)}
${regler('groesse', 'Größe', 40, 180, A.groesse * 100)}
${regler('anzahl', 'Anzahl', 1, 8, A.anzahl)}
<div class="aq-unter">Lage</div>
<div class="aq-lagen">${AQUA_LAGEN.map((l) => `<button type="button" class="chip${A.lage === l.id ? ' on' : ''}" data-aq-lage="${l.id}">${l.name}</button>`).join('')}</div>
<button type="button" class="aq-neu" data-aq-neu><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>Neu verteilen</button>
<div class="lab">Wasser</div>
<label class="aq-schalter"><input type="checkbox" data-aq-schalter="wasser" ${A.wasser ? 'checked' : ''}><span><b>Wasser als Aquarell</b><small>Seen, Flüsse und Meer werden mit Wasserfarbe gemalt – entlang ihrer echten Form.</small></span></label>
${A.wasser ? `<div class="aq-unter">Farbe des Wassers</div><div class="aq-farben">${feld('wasserFarbe', '', A.wasserFarbe, 'Wie die Flecken')}${AQUA_FARBEN.map((x) => feld('wasserFarbe', x.c, A.wasserFarbe, x.name)).join('')}</div>` : ''}
<div class="lab">Papier</div>
<label class="aq-schalter"><input type="checkbox" data-aq-schalter="papier" ${A.papier ? 'checked' : ''}><span><b>Papierstruktur</b><small>Feine Fasern wie bei Aquarellpapier über dem ganzen Poster.</small></span></label>`
		: ''
}`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}

let laeuft = 0;
/** @type {Record<string, any>} */
let wartet = {};

/** Regler/Farbwähler live (je Bild höchstens einmal zeichnen) @param {Record<string, any>} teil */
function live(teil) {
	begin();
	Object.assign(wartet, teil);
	if (laeuft) return;
	laeuft = requestAnimationFrame(() => {
		laeuft = 0;
		const t = wartet;
		wartet = {};
		setzen(t);
		render();
	});
}

/** Regelwert → Zustand @param {string} k @param {number} v */
const reglerWert = (k, v) => (k === 'anzahl' ? v : v / 100);

export function initAquarellNeu() {
	const nach = document.getElementById('fbBox') || document.getElementById('nsBox');
	if (!nach || document.getElementById('aqBox')) return;
	const box = document.createElement('div');
	box.id = 'aqBox';
	box.className = 'neu-stil aq-box';
	nach.after(box);

	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (!app.S || !liveAn()) return;
		/** @param {string} sel */
		const el = (sel) => /** @type {HTMLElement|null} */ (t.closest(sel));
		/** @type {any} */
		let x;
		if ((x = el('[data-aq-an]'))) change(() => setzen({ an: x.dataset.aqAn === '1' }));
		else if ((x = el('[data-aq-farbe]'))) change(() => setzen({ [x.dataset.aqFarbe]: x.dataset.wert }));
		else if ((x = el('[data-aq-lage]'))) change(() => setzen({ lage: x.dataset.aqLage }));
		else if (el('[data-aq-neu]')) change(() => setzen({ seed: 1 + Math.floor(Math.random() * 99998) }));
		else return;
		aquarellSync(true);
	});
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S) return;
		if (t.dataset.aqRegler) live({ [t.dataset.aqRegler]: reglerWert(t.dataset.aqRegler, +t.value) });
		else if (t.dataset.aqIn) {
			const l = /** @type {HTMLElement|null} */ (t.closest('.aq-eigen'));
			if (l) l.style.setProperty('--f', t.value);
			live({ [t.dataset.aqIn]: t.value });
		}
	});
	box.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S) return;
		if (t.dataset.aqSchalter) {
			change(() => setzen({ [String(t.dataset.aqSchalter)]: t.checked }));
			return aquarellSync(true);
		}
		if (!t.dataset.aqRegler && !t.dataset.aqIn) return;
		if (laeuft) {
			cancelAnimationFrame(laeuft);
			laeuft = 0;
		}
		setzen({ ...wartet, [String(t.dataset.aqRegler || t.dataset.aqIn)]: t.dataset.aqRegler ? reglerWert(t.dataset.aqRegler, +t.value) : t.value });
		wartet = {};
		commit();
		render();
		if (t.dataset.aqIn) t.blur();
		aquarellSync(true);
	});
}

// für Tests: window.__aquarell({...}) setzt Werte
if (typeof window !== 'undefined')
	/** @type {any} */ (window).__aquarell = (/** @type {any} */ x) => {
		if (x) change(() => setzen(x));
		aquarellSync(true);
		return aquarellVon(app.S);
	};
