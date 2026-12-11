// @ts-nocheck
// Leinwand in 3D (neuer Editor): dein Poster als echte Leinwand auf dem Keilrahmen – drehbar,
// mit sichtbarer Kante (gespiegelt, Papierfarbe oder Weiß) und auf Wunsch markiertem Umschlag.
// Zweite Darstellung „Aufgeklappt“ = der Druckbogen, wie er an den Druckdienst geht
// (Vorderseite + Kante + Umschlag auf die Rückseite, Maße nach der Gelato-Vorlage, siehe LEINWAND).
// Reines HTML/CSS (3D-Transformationen) aus EINEM Posterbild – keine Fotos von außen.
import './leinwand.css';
import { LEINWAND, KANTEN } from '../shop/katalog.js';
import { reducedMotion } from './animation.js';

/** Blickwinkel (Grad) – gemeinsam für Ansicht und Fenster */
export const BLICKE = {
	schraeg: { name: 'Schräg', rx: -14, ry: -32 },
	vorn: { name: 'Vorne', rx: 0, ry: 0 },
	kante: { name: 'Kante', rx: -6, ry: -72 },
	oben: { name: 'Von oben', rx: -58, ry: -18 },
	hinten: { name: 'Rückseite', rx: -10, ry: 160 }
};
/** Zustand der Darstellung (nicht im Entwurf) */
export const LW = { rx: BLICKE.schraeg.rx, ry: BLICKE.schraeg.ry, modus: '3d', marken: true };

const z = (v) => String(+v.toFixed(4));
const cmText = (v) => String(+v.toFixed(1)).replace('.', ',');

/** Bild (gespiegelt) für eine Seitenfläche / einen Streifen. Lage in % der Fläche. */
function spiegelBild(url, w, h, l, t, sx, sy) {
	return `<span class="lw3-sp" style="width:${z(w)}%;height:${z(h)}%;left:${z(l)}%;top:${z(t)}%;transform:scale(${sx},${sy})"><img class="av-img" alt="" draggable="false"${url ? ` src="${url}"` : ''}></span>`;
}

/**
 * HTML der Leinwand. @param {{url:string, wcm:number, hcm:number, kante:string, papier:string,
 *   modus?:'3d'|'bogen', marken?:boolean, mini?:boolean, steuerung?:boolean}} o
 */
export function leinwandHTML(o) {
	const kante = KANTEN[o.kante] ? o.kante : 'spiegel';
	const modus = o.modus || LW.modus;
	const marken = o.marken ?? LW.marken;
	const fl = kante === 'weiss' ? '#ffffff' : o.papier;
	const kopf = `--ar:${z(o.wcm / o.hcm)};--dr:${z(LEINWAND.tiefe / 10 / o.wcm)};--kf:${fl};--paper:${o.papier};`;
	const inhalt = modus === 'bogen' ? bogen(o, kante, fl, marken) : wuerfel(o, kante, marken);
	if (o.mini) return `<div class="lw3 lw3-mini" style="${kopf}--rx:${BLICKE.schraeg.rx}deg;--ry:${BLICKE.schraeg.ry}deg">${wuerfel(o, kante, false)}</div>`;
	const st = o.steuerung === false ? '' : steuerung(modus, marken);
	const tab = modus === '3d' ? ' tabindex="0" aria-label="Leinwand in 3D – mit Pfeiltasten drehen"' : '';
	return `<div class="lw3 lw3-m-${modus}${marken ? ' lw3-marken' : ''}" style="${kopf}--rx:${LW.rx}deg;--ry:${LW.ry}deg" data-lw3${tab}>${inhalt}${st}</div>`;
}

/** 3D-Körper: Vorderseite, vier Kanten, Rückseite mit Keilrahmen */
function wuerfel(o, kante, marken) {
	const u = o.url;
	const sp = kante === 'spiegel';
	// Seitenflächen: Bild so gespiegelt, dass es an der Vorderkante nahtlos weiterläuft
	const W = 100 / (LEINWAND.tiefe / 10 / o.wcm); // Bildbreite in % der Seitenfläche (rechts/links)
	const H = 100 / (LEINWAND.tiefe / 10 / o.hcm); // Bildhöhe in % der Seitenfläche (oben/unten)
	const seite = (k, bild, label) =>
		`<div class="lw3-f lw3-${k}">${sp ? bild : ''}<i class="lw3-licht"></i>${marken ? `<i class="lw3-mark"></i>${label ? `<b class="lw3-lab">${label}</b>` : ''}` : ''}</div>`;
	const lab = `Kante ${cmText(LEINWAND.tiefe / 10)} cm`;
	// Rückseite: rohe Leinwand, umgeschlagener Rand, Keilrahmen aus Holz
	const rueck = ((LEINWAND.umschlag - LEINWAND.tiefe) / 10 / o.wcm) * 100;
	return `<div class="lw3-flaeche" data-lw3-ziehen><div class="lw3-boden"></div><div class="lw3-box">
<div class="lw3-f lw3-vorn"><img class="av-img" alt="" draggable="false"${u ? ` src="${u}"` : ''}><i class="lw3-struktur"></i>${marken ? '<i class="lw3-vmark"></i>' : ''}</div>
${seite('rechts', spiegelBild(u, W, 100, 0, 0, -1, 1), lab)}
${seite('links', spiegelBild(u, W, 100, 100 - W, 0, -1, 1), '')}
${seite('oben', spiegelBild(u, 100, H, 0, 100 - H, 1, -1), lab)}
${seite('unten', spiegelBild(u, 100, H, 0, 0, 1, -1), '')}
<div class="lw3-f lw3-hinten" style="--rueck-f:${z(rueck / 100)}"><i class="lw3-holz"></i><i class="lw3-strebe"></i>${marken ? '<b class="lw3-lab lw3-lab-h">Rückseite · Keilrahmen aus Holz</b>' : ''}</div>
</div></div>`;
}

/** Aufgeklappter Druckbogen mit Falz-Linien und Beschriftung */
function bogen(o, kante, fl, marken) {
	const U = LEINWAND.umschlag,
		T = LEINWAND.tiefe;
	const wf = o.wcm * 10,
		hf = o.hcm * 10;
	const TW = wf + 2 * U,
		TH = hf + 2 * U;
	const px = (v) => z((v / TW) * 100),
		py = (v) => z((v / TH) * 100);
	const sp = kante === 'spiegel';
	const u = o.url;
	// Streifen: Lage im Bogen + gespiegeltes Bild darin
	const streifen = (l, t, w, h, bild) =>
		`<div class="lw3-st" style="left:${px(l)}%;top:${py(t)}%;width:${px(w)}%;height:${py(h)}%">${sp ? bild : ''}</div>`;
	const Wi = (wf / U) * 100,
		Hi = (hf / U) * 100;
	const teile = [
		streifen(U + wf, U, U, hf, spiegelBild(u, Wi, 100, 0, 0, -1, 1)), // rechts
		streifen(0, U, U, hf, spiegelBild(u, Wi, 100, 100 - Wi, 0, -1, 1)), // links
		streifen(U, 0, wf, U, spiegelBild(u, 100, Hi, 0, 100 - Hi, 1, -1)), // oben
		streifen(U, U + hf, wf, U, spiegelBild(u, 100, Hi, 0, 0, 1, -1)), // unten
		streifen(0, 0, U, U, spiegelBild(u, Wi, Hi, 100 - Wi, 100 - Hi, -1, -1)),
		streifen(U + wf, 0, U, U, spiegelBild(u, Wi, Hi, 0, 100 - Hi, -1, -1)),
		streifen(0, U + hf, U, U, spiegelBild(u, Wi, Hi, 100 - Wi, 0, -1, -1)),
		streifen(U + wf, U + hf, U, U, spiegelBild(u, Wi, Hi, 0, 0, -1, -1))
	].join('');
	const rahmen = (d, cls) => `<i class="${cls}" style="left:${px(d)}%;top:${py(d)}%;right:${px(d)}%;bottom:${py(d)}%"></i>`;
	const beschr = marken
		? `${rahmen(U, 'lw3-falz-vorn')}${rahmen(U - T, 'lw3-falz-hinten')}<i class="lw3-rueckzone" style="--a:${px(U - T)}%;--b:${py(U - T)}%"></i>
<b class="lw3-bl lw3-bl-vorn" style="top:${py(U + hf * 0.04)}%">Vorderseite · ${cmText(o.wcm)} × ${cmText(o.hcm)} cm</b>
<b class="lw3-bl lw3-bl-kante" style="left:${px(U + wf + T / 2)}%;top:50%">Kante · ${cmText(T / 10)} cm</b>
<b class="lw3-bl lw3-bl-um" style="top:${py(TH - (U - T) / 2)}%">Umschlag auf die Rückseite</b>`
		: '';
	return `<div class="lw3-bogen-huelle"><div class="lw3-bogen" style="aspect-ratio:${z(TW / TH)};--br:${z(TW / TH)};--kf:${fl}">
${teile}<div class="lw3-st lw3-front" style="left:${px(U)}%;top:${py(U)}%;width:${px(wf)}%;height:${py(hf)}%"><img class="av-img" alt="" draggable="false"${u ? ` src="${u}"` : ''}></div>${beschr}
</div>${
		marken
			? `<ul class="lw3-legende"><li><i class="lg-vorn"></i>Vorderkante – hier knickt die Leinwand über den Rahmen</li><li><i class="lg-hinten"></i>Hinterkante des Rahmens (${cmText(T / 10)} cm Kante sichtbar)</li><li><i class="lg-um"></i>Umschlag – liegt auf der Rückseite, unsichtbar</li></ul><p class="lw3-mass">Druckdatei ${cmText(TW / 10)} × ${cmText(TH / 10)} cm · je Seite ${cmText(U / 10)} cm Umschlag</p>`
			: ''
	}</div>`;
}

/** Bedienleiste unter der Szene */
function steuerung(modus, marken) {
	const blick = Object.entries(BLICKE)
		.map(([k, b]) => `<button type="button" data-lw3-blick="${k}">${b.name}</button>`)
		.join('');
	return `<div class="lw3-leiste">
<div class="lw3-schalter" role="radiogroup" aria-label="Darstellung"><button type="button" role="radio" aria-checked="${modus === '3d'}" data-lw3-modus="3d">3D</button><button type="button" role="radio" aria-checked="${modus === 'bogen'}" data-lw3-modus="bogen">Aufgeklappt</button></div>
${modus === '3d' ? `<div class="lw3-blicke">${blick}</div>` : ''}
<label class="lw3-mk"><input type="checkbox" data-lw3-marken${marken ? ' checked' : ''}><span>Kante &amp; Umschlag markieren</span></label>
</div>${modus === '3d' ? `<p class="lw3-tipp">Ziehen zum Drehen${marken ? ` · markiert: ${cmText(LEINWAND.tiefe / 10)} cm Kante rundum` : ''}</p>` : ''}`;
}

/** Blickwinkel weich ändern */
function blickSetzen(el, rx, ry, weich = true) {
	LW.rx = Math.max(-75, Math.min(75, rx));
	LW.ry = ry;
	const box = el.querySelector('.lw3-box');
	if (box && weich && !reducedMotion()) {
		box.classList.add('lw3-weich');
		setTimeout(() => box.classList.remove('lw3-weich'), 700);
	}
	el.style.setProperty('--rx', LW.rx + 'deg');
	el.style.setProperty('--ry', LW.ry + 'deg');
}

let gebunden = false;
const NEU = new Set();
const neu = () => NEU.forEach((f) => f());
/** Bedienung (einmal, für alle Leinwand-Szenen der Seite). `nachher` zeichnet die Szene nach Moduswechsel neu. */
export function leinwand3dBinden(nachher) {
	if (nachher) NEU.add(nachher);
	if (gebunden) return;
	gebunden = true;
	document.addEventListener('click', (e) => {
		const el = e.target.closest && e.target.closest('[data-lw3]');
		if (!el) return;
		const b = e.target.closest('[data-lw3-blick]');
		if (b) {
			const B = BLICKE[b.dataset.lw3Blick];
			if (B) blickSetzen(el, B.rx, B.ry);
		}
		const m = e.target.closest('[data-lw3-modus]');
		if (m && m.dataset.lw3Modus !== LW.modus) {
			LW.modus = m.dataset.lw3Modus;
			neu();
		}
	});
	document.addEventListener('change', (e) => {
		if (!e.target.matches || !e.target.matches('[data-lw3-marken]')) return;
		LW.marken = e.target.checked;
		neu();
	});
	// Ziehen dreht die Leinwand
	document.addEventListener('pointerdown', (e) => {
		const f = e.target.closest && e.target.closest('[data-lw3-ziehen]');
		const el = f && f.closest('[data-lw3]');
		if (!el) return;
		e.preventDefault();
		const x0 = e.clientX,
			y0 = e.clientY,
			rx0 = LW.rx,
			ry0 = LW.ry;
		f.setPointerCapture?.(e.pointerId);
		el.classList.add('lw3-zieht');
		const mv = (ev) => blickSetzen(el, rx0 - (ev.clientY - y0) * 0.35, ry0 + (ev.clientX - x0) * 0.45, false);
		const up = () => {
			el.classList.remove('lw3-zieht');
			f.removeEventListener('pointermove', mv);
			f.removeEventListener('pointerup', up);
			f.removeEventListener('pointercancel', up);
		};
		f.addEventListener('pointermove', mv);
		f.addEventListener('pointerup', up);
		f.addEventListener('pointercancel', up);
	});
	document.addEventListener('keydown', (e) => {
		const el = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-lw3]');
		if (!el || LW.modus !== '3d' || !/^Arrow/.test(e.key) || e.target.matches('input')) return;
		e.preventDefault();
		const s = 8;
		blickSetzen(el, LW.rx + (e.key === 'ArrowUp' ? s : e.key === 'ArrowDown' ? -s : 0), LW.ry + (e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0));
	});
}
