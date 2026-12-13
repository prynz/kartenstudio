// Zeile „Zweite Karte“ in der Ebenen-Liste (neuer Editor, Abschnitt Karte):
// Kartenfläche teilen – nebeneinander oder übereinander – mit eigenem Ort, Ausschnitt und Zoom.
import './karte2-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change, clampView, vLimits } from './zustand.js';
import { render, geo } from './zeichnen.js';
import { msg } from './ansicht.js';
import { MW } from './basis.js';
import { holen, ortsliste } from '../karte/suche.js';
import { KONFIG } from '../konfig.js';
import { mercInv } from '../karte/raster.js';
import { kartenXY, liveAn } from './neu.js';
import { KARTE2_LAYOUTS, karte2Von, karte2Aktiv, fotoTeilt, teilVersatz, mitteB } from './karte2.js';

/** @type {any} */
const app = appUntyped;

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Suchzustand (nicht im Entwurf) */
const SUCHE = { q: '', laeuft: false, fehler: '', treffer: /** @type {any[]} */ ([]) };
let sucheNr = 0;

/** Kurzinfo für den Kopf der Zeile */
export function karte2Info() {
	const K = karte2Von(app.S);
	if (!K.an) return 'aus';
	return (K.lay === 'ueber' ? 'Übereinander' : 'Nebeneinander') + (K.name ? ' · ' + K.name : '');
}

/** Teil-Wörter für Hinweise @param {string} lay */
const teilName = (lay) => (lay === 'ueber' ? { a: 'oberen', b: 'unteren' } : { a: 'linken', b: 'rechten' });

/** Inhalt aufbauen (nicht während getippt wird) */
export function karte2Sync(immer = false) {
	const box = document.getElementById('k2Box');
	const S = app.S;
	if (!box || !S) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	if (!immer && aktiv && box.contains(aktiv) && aktiv.matches('input')) return;
	const K = karte2Von(S);
	const sperre = fotoTeilt(S);
	const T = teilName(K.lay);
	const treffer = SUCHE.treffer.length
		? `<div class="gb-treffer" role="list">${SUCHE.treffer.map((t, i) => `<button type="button" role="listitem" data-k2-nimm="${i}"><b>${esc(t.name)}</b><span>${esc(t.zeile)}</span></button>`).join('')}</div>`
		: '';
	const skizze = (/** @type {string} */ id) =>
		id === 'ueber'
			? '<svg viewBox="0 0 36 44" width="30" height="36" aria-hidden="true"><rect x="2" y="2" width="32" height="40" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="5" y="5" width="26" height="15" rx="1" fill="currentColor" opacity=".35"/><rect x="5" y="22" width="26" height="15" rx="1" fill="currentColor" opacity=".7"/></svg>'
			: '<svg viewBox="0 0 36 44" width="30" height="36" aria-hidden="true"><rect x="2" y="2" width="32" height="40" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="5" y="5" width="12" height="32" rx="1" fill="currentColor" opacity=".35"/><rect x="19" y="5" width="12" height="32" rx="1" fill="currentColor" opacity=".7"/></svg>';
	const html = `<p class="ns-satz">Zwei Orte in einem Poster – zum Beispiel wo ihr euch kennengelernt habt und wo ihr heute wohnt. Jede Karte hat ihren eigenen Ausschnitt, der Stil ist für beide gleich.</p>
${sperre ? '<p class="gb-fehler">Das geteilte Foto-Layout nutzt die Kartenfläche schon. Wähle unter „Foto“ eine Form (z. B. Kreis) oder „Kein Foto“, dann geht auch die zweite Karte.</p>' : ''}
<div class="k2-schalter">
<button type="button" class="k2-wahl${K.an ? '' : ' on'}" data-k2-an="0" ${sperre ? 'disabled' : ''}><svg viewBox="0 0 36 44" width="30" height="36" aria-hidden="true"><rect x="2" y="2" width="32" height="40" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="5" y="5" width="26" height="32" rx="1" fill="currentColor" opacity=".5"/></svg><span>Eine Karte</span></button>
${KARTE2_LAYOUTS.map((l) => `<button type="button" class="k2-wahl${K.an && K.lay === l.id ? ' on' : ''}" data-k2-lay="${l.id}" ${sperre ? 'disabled' : ''}>${skizze(l.id)}<span>${l.name}</span></button>`).join('')}
</div>
${
	K.an && !sperre
		? `<div class="lab">Ort der zweiten Karte</div>
<form class="gb-suche" data-k2-form>
<input class="inp" type="search" data-k2-q placeholder="Stadt, Adresse oder Ort" value="${esc(SUCHE.q)}" aria-label="Ort der zweiten Karte suchen" autocomplete="off">
<button type="submit" class="chip on" ${SUCHE.laeuft ? 'disabled' : ''}>${SUCHE.laeuft ? 'Sucht …' : 'Suchen'}</button>
</form>
${SUCHE.fehler ? `<p class="gb-fehler">${esc(SUCHE.fehler)}</p>` : ''}
${treffer}
${K.name ? `<div class="gb-aktiv k2-aktiv"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg><div><b>${esc(K.name)}</b><span>Zweite Karte</span></div></div>` : ''}
<p class="k2-tipp">Im Poster verschiebst und zoomst du jede Karte für sich: Ziehen im ${T.a} Teil bewegt die erste, im ${T.b} Teil die zweite Karte.</p>
<div class="lab">Beschriftung der Karten</div>
<label class="k2-feld"><span>${K.lay === 'ueber' ? 'Oben' : 'Links'}</span><input class="inp" type="text" maxlength="60" data-k2-text="A" value="${esc(K.textA)}" placeholder="z. B. Hier haben wir uns kennengelernt"></label>
<label class="k2-feld"><span>${K.lay === 'ueber' ? 'Unten' : 'Rechts'}</span><input class="inp" type="text" maxlength="60" data-k2-text="B" value="${esc(K.textB)}" placeholder="z. B. Hier wohnen wir heute"></label>`
		: ''
}`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}

/**
 * Zweite Karte ein-/umschalten. Die erste Karte rückt so, dass ihr Ort mittig in ihrem Teil bleibt;
 * die zweite behält ihren Ort (beim ersten Einschalten = derselbe Ort wie die erste Karte).
 * @param {string|null} lay neues Layout oder null = aus
 */
function schalten(lay) {
	const S = app.S;
	if (!S || !S.view || !app.DATA) return;
	const vorher = karte2Von(S);
	const war = karte2Aktiv(S);
	const MH = geo().MH;
	if (!lay && !war) return;
	change(() => {
		const v = S.view;
		// Mitte der ersten Karte (in ihrem Teil) und der zweiten Karte festhalten
		const dAalt = war ? teilVersatz(vorher.lay, 'a', MH) : { x: 0, y: 0 };
		const mA = { x: v.cx + dAalt.x / v.z, y: v.cy + dAalt.y / v.z };
		const mB = war ? mitteB(geo()) : { cx: mA.x, cy: mA.y, z: v.z };
		if (!lay) {
			S.karte2 = { ...(S.karte2 || {}), an: false };
			v.cx = mA.x;
			v.cy = mA.y;
			clampView(v);
			return;
		}
		const dA = teilVersatz(lay, 'a', MH),
			dB = teilVersatz(lay, 'b', MH);
		v.cx = mA.x - dA.x / v.z;
		v.cy = mA.y - dA.y / v.z;
		clampView(v);
		S.karte2 = { ...(S.karte2 || {}), an: true, lay, view: { cx: mB.cx - dB.x / mB.z, cy: mB.cy - dB.y / mB.z, z: mB.z } };
	});
	karte2Sync(true);
	if (lay && !war) msg('Zweite Karte an – suche jetzt ihren Ort', 'ok');
}

/** Zeile unter dem Namen eines Treffers @param {any} p */
function zeile(p) {
	const ort = p.city && p.city !== p.name ? p.city : p.county || p.state || '';
	return [p.street ? [p.street, p.housenumber].filter(Boolean).join(' ') : '', ort, p.country].filter(Boolean).join(', ');
}

/** Ort der zweiten Karte suchen (Photon) @param {string} q */
async function suchen(q) {
	q = q.trim();
	if (!q) return;
	const nr = ++sucheNr;
	SUCHE.q = q;
	SUCHE.laeuft = true;
	SUCHE.fehler = '';
	SUCHE.treffer = [];
	karte2Sync(true);
	try {
		// fällt der Suchdienst aus: Orte aus der eigenen Liste
		const j = await holen(KONFIG.geocoder + '?lang=de&limit=6&q=' + encodeURIComponent(q)).catch(async () => ({ features: await ortsliste(q) }));
		if (nr !== sucheNr) return;
		const f = (j.features || []).filter((/** @type {any} */ x) => x.geometry && x.geometry.coordinates);
		SUCHE.treffer = f.map((/** @type {any} */ x) => {
			const p = x.properties || {};
			return { name: p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || 'Ort', zeile: zeile(p), lon: x.geometry.coordinates[0], lat: x.geometry.coordinates[1], ext: Array.isArray(p.extent) && p.extent.length === 4 ? p.extent : null };
		});
		if (!SUCHE.treffer.length) SUCHE.fehler = 'Nichts gefunden – versuch es mit Stadt oder Straße und Ort.';
	} catch (e) {
		if (nr !== sucheNr) return;
		SUCHE.fehler = 'Die Suche ist gerade nicht erreichbar. Bitte gleich nochmal versuchen.';
	}
	SUCHE.laeuft = false;
	karte2Sync(true);
	const box = document.getElementById('k2Box');
	const z = /** @type {HTMLElement|null} */ (box && box.querySelector('[data-k2-nimm], [data-k2-q]'));
	if (z) z.focus({ preventScroll: true });
}

/**
 * Ort für die zweite Karte übernehmen: Mitte auf den Ort, Zoom passend zur Fläche (Stadt ganz, Adresse nah).
 * @param {{name: string, lon: number, lat: number, ext?: number[]|null}} t
 */
export function karte2Ort(t) {
	const S = app.S;
	if (!S || !app.DATA || !karte2Aktiv(S)) return;
	const g = geo();
	const K = karte2Von(S);
	const L = vLimits(S.view);
	const r = { w: K.lay === 'ueber' ? MW : MW / 2, h: K.lay === 'ueber' ? g.MH / 2 : g.MH };
	const m = kartenXY(t.lon, t.lat);
	let z = /** @type {any} */ (K.view).z;
	if (t.ext) {
		// Photon: [West, Nord, Ost, Süd]
		const a = kartenXY(t.ext[0], t.ext[1]),
			b = kartenXY(t.ext[2], t.ext[3]);
		const bw = Math.abs(b.x - a.x),
			bh = Math.abs(b.y - a.y);
		if (bw > 0 && bh > 0) z = Math.min(r.w / (bw * 1.1), r.h / (bh * 1.1));
	} else z = Math.max(z, S.view.z);
	z = Math.min(L.zmax, Math.max(L.zmin, z));
	const d = teilVersatz(K.lay, 'b', g.MH);
	change(() => {
		S.karte2 = { ...S.karte2, name: t.name, lon: t.lon, lat: t.lat, view: { cx: m.x - d.x / z, cy: m.y - d.y / z, z } };
		// Beschriftungen vorschlagen, solange noch keine da sind
		if (!K.textB) S.karte2.textB = t.name;
		if (!K.textA && app.DATA.place) S.karte2.textA = app.DATA.place;
	});
	SUCHE.treffer = [];
	SUCHE.q = '';
	karte2Sync(true);
	msg(`Zweite Karte zeigt jetzt „${t.name}“`, 'ok');
}

/** Einmal beim Start: Kasten anlegen (zieht in die Zeile „Zweite Karte“) */
export function initKarte2Neu() {
	const nach = document.getElementById('gbBox') || document.getElementById('fbBox') || document.getElementById('nsBox');
	if (!nach || document.getElementById('k2Box')) return;
	const box = document.createElement('div');
	box.id = 'k2Box';
	box.className = 'neu-stil k2-box';
	nach.after(box);

	box.addEventListener('submit', (e) => {
		e.preventDefault();
		const q = /** @type {HTMLInputElement|null} */ (box.querySelector('[data-k2-q]'));
		if (q) suchen(q.value);
	});
	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (!app.S || !liveAn()) return;
		/** @param {string} sel */
		const el = (sel) => /** @type {HTMLElement|null} */ (t.closest(sel));
		/** @type {any} */
		let x;
		if ((x = el('[data-k2-an]'))) return schalten(null);
		if ((x = el('[data-k2-lay]'))) return schalten(x.dataset.k2Lay);
		if ((x = el('[data-k2-nimm]'))) return karte2Ort(SUCHE.treffer[+x.dataset.k2Nimm]);
	});
	box.addEventListener('focusin', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('[data-k2-text]')) begin();
	});
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S) return;
		if (t.matches('[data-k2-q]')) {
			SUCHE.q = t.value;
			return;
		}
		if (t.matches('[data-k2-text]')) {
			app.S.karte2 = { ...(app.S.karte2 || {}), ['text' + t.dataset.k2Text]: t.value.slice(0, 60) };
			render();
		}
	});
	box.addEventListener('focusout', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('[data-k2-text]')) {
			commit();
			karte2Sync();
		}
	});
	box.addEventListener('keydown', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (e.key === 'Enter' && t.matches('[data-k2-text]')) t.blur();
		if (e.key === 'Escape' && SUCHE.treffer.length) {
			SUCHE.treffer = [];
			karte2Sync(true);
		}
	});
}

// für Tests: window.__karte2('neben'|'ueber'|null) schaltet, __karte2({name, lon, lat}) setzt den Ort
if (typeof window !== 'undefined')
	/** @type {any} */ (window).__karte2 = (/** @type {any} */ x) => {
		if (x === null || typeof x === 'string') schalten(x);
		else if (x) karte2Ort(x);
		karte2Sync(true);
		const S = app.S,
			P = app.DATA && app.DATA.proj;
		if (!karte2Aktiv(S) || !P) return null;
		const m = mitteB(geo());
		const [lon, lat] = mercInv(m.cx / P.sc + P.x0, m.cy / P.sc + P.y0);
		return { ...karte2Von(S), mitte: [lon, lat] };
	};
