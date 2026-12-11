// @ts-nocheck
// Markierungen ausrichten (wie Hilfslinien in Grafikprogrammen):
//  • Beim Verschieben der Karte rastet eine Markierung an Hilfslinien ein – senkrechte Mitte,
//    waagrechte Mitte, oberes Drittel. Eine Linie im Poster zeigt, woran gerade eingerastet ist.
//  • Beim Ziehen einer Markierung (Markierungsmodus) rastet sie an denselben Linien ein.
//  • Ein Klick („Mitte“ / „Oberes Drittel“) schiebt die Karte samt Markierung sanft dorthin.
// Alt-Taste beim Ziehen = ohne Einrasten. Alles in Kartenflächen-Koordinaten (Breite MW, Höhe MH).
import { app } from './app.js';
import { MW } from './basis.js';
import { geo, render, renderView } from './zeichnen.js';
import { begin, clampView, commit } from './zustand.js';
import { msg } from './ansicht.js';

/** Waagrechte Linien als Anteil der Kartenhöhe */
export const ZIELE = { mitte: 1 / 2, oben: 1 / 3 };
const NAME = { 0.5: 'Mitte', [1 / 3]: 'Oberes Drittel' };
const FANG = 9; // Bildschirm-Pixel

/** Bildschirm-Pixel je Poster-Einheit */
function skala() {
	const m = app.poster && app.poster.getScreenCTM();
	return m ? Math.hypot(m.a, m.b) || 1 : 1;
}
function sichtbarePins() {
	const S = app.S;
	if (!S || !S.pins || !S.pins.length || (S.aus && S.aus.pins)) return [];
	if (S.motif && S.motif !== 'karte') return [];
	return S.pins;
}
/** Lage einer Markierung in der Kartenfläche bei Ansicht v */
const lage = (p, v, MH) => ({ x: MW / 2 + (p.x - v.cx) * v.z, y: MH / 2 + (p.y - v.cy) * v.z });

/**
 * Karte beim Verschieben einrasten: ändert v (vor clampView aufrufen).
 * @returns {{x: boolean, y: number|null}} woran eingerastet wurde
 */
export function fangKarte(v) {
	const pins = sichtbarePins();
	const r = { x: false, y: null };
	if (!pins.length) return r;
	const MH = MW * v.a,
		tol = FANG / skala();
	let bx = null,
		by = null;
	for (const p of pins) {
		const l = lage(p, v, MH);
		if (l.x < 0 || l.x > MW || l.y < 0 || l.y > MH) continue;
		const dx = MW / 2 - l.x;
		if (Math.abs(dx) < tol && (!bx || Math.abs(dx) < Math.abs(bx.d))) bx = { d: dx };
		for (const f of Object.values(ZIELE)) {
			const dy = MH * f - l.y;
			if (Math.abs(dy) < tol && (!by || Math.abs(dy) < Math.abs(by.d))) by = { d: dy, f };
		}
	}
	if (bx) v.cx -= bx.d / v.z;
	if (by) v.cy -= by.d / v.z;
	return { x: !!bx, y: by ? by.f : null };
}

/** Prüft nach clampView, ob die Linien noch stimmen (am Kartenrand kann der Ausschnitt nicht weiter) */
export function fangPruefen(f, v) {
	const pins = sichtbarePins(),
		MH = MW * v.a;
	const ok = (fx, fy) => pins.some((p) => {
		const l = lage(p, v, MH);
		return (fx == null || Math.abs(l.x - MW / 2) < 0.5) && (fy == null || Math.abs(l.y - MH * fy) < 0.5);
	});
	return { x: f.x && ok(true, null), y: f.y != null && ok(null, f.y) ? f.y : null };
}

/** Markierung beim Ziehen einrasten (Karte steht): ändert P */
export function fangPin(P) {
	const v = app.S.view,
		MH = MW * v.a,
		tol = FANG / skala(),
		l = lage(P, v, MH);
	const r = { x: false, y: null };
	if (Math.abs(l.x - MW / 2) < tol) {
		P.x = v.cx;
		r.x = true;
	}
	let best = null;
	for (const f of Object.values(ZIELE)) {
		const d = MH * f - l.y;
		if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, f };
	}
	if (best) {
		P.y = v.cy + (MH * best.f - MH / 2) / v.z;
		r.y = best.f;
	}
	return r;
}

/* ---------- Hilfslinien im Poster ---------- */
let el = null,
	weg = 0;
function ebene() {
	const h = app.poster && (app.poster.closest('.poster-huelle') || app.poster.parentElement);
	if (!h) return null;
	if (!el || el.parentElement !== h) {
		el = document.createElement('div');
		el.className = 'hilfslinien';
		el.setAttribute('aria-hidden', 'true');
		el.innerHTML = '<i class="hl-v"></i><i class="hl-h"><span></span></i>';
		h.appendChild(el);
	}
	return el;
}
/** Linien zeigen (x: senkrechte Mitte, y: Anteil der Höhe) – ohne Treffer ausblenden */
export function linien(f) {
	const e = ebene();
	if (!e) return;
	clearTimeout(weg);
	const m = app.poster.getScreenCTM(),
		h = e.parentElement.getBoundingClientRect(),
		g = geo();
	if (!m) return;
	const pt = (x, y) => new DOMPoint(x, y).matrixTransform(m);
	const a = pt(g.mx, g.my),
		b = pt(g.mx + MW, g.my + g.MH);
	const L = a.x - h.left,
		T = a.y - h.top,
		W = b.x - a.x,
		H = b.y - a.y;
	const v = e.children[0],
		w = e.children[1];
	v.classList.toggle('an', !!(f && f.x));
	w.classList.toggle('an', !!(f && f.y != null));
	v.style.cssText = `left:${L + W / 2}px;top:${T}px;height:${H}px`;
	if (f && f.y != null) {
		w.style.cssText = `left:${L}px;top:${T + H * f.y}px;width:${W}px`;
		w.firstElementChild.textContent = NAME[f.y] || '';
	}
}
export function linienAus(nach = 0) {
	clearTimeout(weg);
	weg = setTimeout(() => linien(null), nach);
}

/* ---------- Ein Klick: Markierung an eine Stelle bringen ---------- */
let anim = 0;
/** @param {number} i Markierung @param {'mitte'|'oben'} wo */
export function ausrichten(i, wo = 'mitte') {
	const P = app.S && app.S.pins && app.S.pins[i];
	if (!P) return;
	const v0 = { ...app.S.view },
		MH = MW * v0.a,
		fy = ZIELE[wo] ?? 0.5;
	const ziel = { ...v0, cx: +P.x, cy: +P.y - (MH * fy - MH / 2) / v0.z };
	clampView(ziel);
	begin();
	cancelAnimationFrame(anim);
	const t0 = performance.now(),
		D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
	const schritt = (t) => {
		const k = D ? Math.min(1, (t - t0) / D) : 1,
			e = 1 - Math.pow(1 - k, 3);
		app.S.view = { ...v0, cx: v0.cx + (ziel.cx - v0.cx) * e, cy: v0.cy + (ziel.cy - v0.cy) * e };
		renderView();
		if (k < 1) anim = requestAnimationFrame(schritt);
		else {
			app.S.view = ziel;
			render();
			commit();
			const f = fangPruefen({ x: true, y: fy }, ziel);
			linien(f);
			if (!f.x || f.y == null) msg('Am Rand der Karte – näher heranzoomen, dann passt es genau', 'ok');
			linienAus(1400);
		}
	};
	anim = requestAnimationFrame(schritt);
}
