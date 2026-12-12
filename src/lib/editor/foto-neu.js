// Zeile „Foto“ in der Ebenen-Liste (neuer Editor, Abschnitt Persönlich):
// Foto hochladen (Knopf oder hineinziehen) · Layout (geteilt oder als Form) · Ausschnitt (ziehen + Zoom) ·
// Größe/Lage/Rand · Qualitätsanzeige mit Empfehlung. Zustand S.foto, gezeichnet in foto.js.
import './foto-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change } from './zustand.js';
import { render, geo } from './zeichnen.js';
import { msg } from './ansicht.js';
import { bildHochladen, bildInfo } from './bilder.js';
import { FOTO_LAYOUTS, FOTO_LAGEN, FOTO_RAENDER, fotoVon, fotoRahmen, bildFeld, fotoQualitaet } from './foto.js';
import { qualiHTML, empfehlungHTML } from './qualitaet-ui.js';
import { paperOrFree } from './druck.js';
import { MW } from './basis.js';

/** @type {any} */
const app = appUntyped;

/** Skizze je Layout @param {string} id */
function skizze(id) {
	const k = '<rect x="6" y="6" width="48" height="40" rx="2" fill="currentColor" opacity=".12"/>';
	const t = '<rect x="16" y="51" width="28" height="4" rx="1.5" fill="currentColor"/><rect x="21" y="58" width="18" height="2.6" rx="1.3" fill="currentColor" opacity=".55"/>';
	const f = 'fill="var(--c-accent)" fill-opacity=".85"';
	/** @type {Record<string,string>} */
	const F = {
		aus: '<path d="M22 20l16 12M38 20 22 32" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>',
		oben: `<rect x="6" y="6" width="48" height="17" ${f}/>`,
		unten: `<rect x="6" y="29" width="48" height="17" ${f}/>`,
		links: `<rect x="6" y="6" width="21" height="40" ${f}/>`,
		rechts: `<rect x="33" y="6" width="21" height="40" ${f}/>`,
		rechteck: `<rect x="21" y="12" width="18" height="24" rx="1" ${f} stroke="var(--c-surface)" stroke-width="1.6"/>`,
		kreis: `<circle cx="30" cy="26" r="12" ${f} stroke="var(--c-surface)" stroke-width="1.6"/>`,
		herz: `<path d="M30 38c-7-5-12-9-12-15 0-4 3-7 6-7 3 0 5 2 6 4 1-2 3-4 6-4 3 0 6 3 6 7 0 6-5 10-12 15z" ${f} stroke="var(--c-surface)" stroke-width="1.4"/>`,
		herzhalb: '<path d="M30 38c-7-5-12-9-12-15 0-4 3-7 6-7 3 0 5 2 6 4 1-2 3-4 6-4 3 0 6 3 6 7 0 6-5 10-12 15z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M30 20c1-2 3-4 6-4 3 0 6 3 6 7 0 6-5 10-12 15z" fill="var(--c-accent)" fill-opacity=".85"/>'
	};
	return `<svg viewBox="0 0 60 64" aria-hidden="true">${k}${F[id] || ''}${t}</svg>`;
}

/** @param {string} s */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => /** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Mitte des freien Kartenteils gegenüber der Kartenmitte (Poster-Einheiten) – bei geteilten Layouts
 * rückt die Karte mit, damit der Ort nicht unter dem Foto verschwindet.
 * @param {any} F
 */
function versatz(F) {
	const MH = geo().MH;
	const a = F.anteil;
	if (F.lay === 'oben') return { x: 0, y: (MH * a) / 2 };
	if (F.lay === 'unten') return { x: 0, y: (-MH * a) / 2 };
	if (F.lay === 'links') return { x: (MW * a) / 2, y: 0 };
	if (F.lay === 'rechts') return { x: (-MW * a) / 2, y: 0 };
	return { x: 0, y: 0 };
}
/** Foto-Zustand setzen und die Karte passend nachschieben @param {any} alt @param {any} neu */
function uebernehmen(alt, neu) {
	app.S.foto = neu;
	const v = app.S.view;
	if (!v || !(v.z > 0)) return;
	const a = versatz(alt),
		b = versatz(neu);
	v.cx -= (b.x - a.x) / v.z;
	v.cy -= (b.y - a.y) / v.z;
}

/** Zustand ändern (ein Rückgängig-Schritt) @param {Record<string, any>} neu */
function setzen(neu) {
	change(() => {
		const alt = fotoVon(app.S);
		uebernehmen(alt, { ...alt, ...neu });
	});
	render();
	fotoSync();
}

/** Druckmaß der Fotofläche (für Empfehlungen vor dem Hochladen) */
function fotoFlaecheCm() {
	const S = app.S;
	const g = geo();
	const F = fotoVon(S);
	const probe = F.lay === 'aus' ? { ...S, foto: { ...F, lay: 'oben' } } : S;
	const r = fotoRahmen(g, probe);
	const P = paperOrFree(S);
	const mm = Math.min((P.w * 10) / g.W, (P.h * 10) / g.H);
	if (!r) return { w: P.w, h: P.h * 0.45 };
	return { w: ((r.nurRechts ? r.w * 2 : r.w) * mm) / 10, h: (r.h * mm) / 10 };
}

/** Ausschnitt-Vorschau: Bild im Seitenverhältnis des Rahmens, verschiebbar */
function ausschnittHTML() {
	const S = app.S;
	const F = fotoVon(S);
	const I = bildInfo(F.id);
	const r = fotoRahmen(geo(), S);
	if (!r || !I || I.status !== 'da') return '';
	const B = bildFeld(r, I, F);
	const pct = (/** @type {number} */ v, /** @type {number} */ b) => ((v / b) * 100).toFixed(3) + '%';
	const form = r.lay === 'kreis' ? ' rund' : r.lay === 'herz' || r.lay === 'herzhalb' ? ' herz' : '';
	return `<div class="ft-aus${form}" data-ft-aus style="aspect-ratio:${(r.w / r.h).toFixed(4)}" title="Ziehen, um den Ausschnitt zu verschieben">
<img src="${I.schirm}" alt="" draggable="false" style="left:${pct(B.x - r.x, r.w)};top:${pct(B.y - r.y, r.h)};width:${pct(B.w, r.w)};height:${pct(B.h, r.h)}">
<span class="ft-aus-hinweis" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>Ziehen zum Verschieben</span>
</div>`;
}

/** Inhalt neu aufbauen (nicht, während getippt/gezogen wird) */
export function fotoSync() {
	const box = document.getElementById('ftBox');
	const S = app.S;
	if (!box || !S || box.dataset.zieht) return;
	const aktiv = /** @type {HTMLElement|null} */ (document.activeElement);
	if (aktiv && box.contains(aktiv) && aktiv.matches('input[type=range]') && box.dataset.regler) return;
	const F = fotoVon(S);
	const I = bildInfo(F.id);
	const da = !!(F.id && I && I.status === 'da');
	const teil = !!(FOTO_LAYOUTS.find((l) => l.id === F.lay) || { teil: false }).teil;
	const form = F.lay !== 'aus' && !teil;
	const flaeche = fotoFlaecheCm();
	const q = da && F.lay !== 'aus' ? fotoQualitaet(geo(), S) : null;
	const datei = `<input type="file" accept="image/*" hidden data-ft-datei>`;
	const html = `<p class="ns-satz">Dein Lieblingsfoto neben der Karte – geteilt oder als Kreis, Herz und Rechteck auf der Karte.</p>
${
	da
		? `<div class="ft-bild"><img src="${I && I.schirm}" alt=""><div><b>${esc(F.name || (I && I.name) || 'Dein Foto')}</b><span>${I ? `${I.w.toLocaleString('de-DE')} × ${I.h.toLocaleString('de-DE')} px` : ''}</span></div><button type="button" class="chip" data-ft-neu>Anderes Foto</button><button type="button" class="ft-weg" data-ft-weg aria-label="Foto entfernen" title="Foto entfernen"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>`
		: `<div class="ft-hoch" data-ft-hoch tabindex="0" role="button" aria-label="Foto hochladen">
<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 15-5-5-8 9"/></svg>
<b>${F.id && I && I.status === 'fehlt' ? 'Foto fehlt auf diesem Gerät – neu hochladen' : 'Foto hochladen'}</b><span>oder hierher ziehen</span></div>
${empfehlungHTML(flaeche.w, flaeche.h)}`
}
${datei}
<div class="lab">Layout</div>
<div class="ft-layouts" role="radiogroup" aria-label="Foto-Layout">${FOTO_LAYOUTS.map((l) => `<button type="button" role="radio" aria-checked="${F.lay === l.id}" class="${F.lay === l.id ? 'on' : ''}" data-ft-lay="${l.id}">${skizze(l.id)}<span>${l.name}</span></button>`).join('')}</div>
${q ? qualiHTML(q) : ''}
${
	F.lay !== 'aus' && da
		? `<div class="lab">Ausschnitt</div>${ausschnittHTML()}
<label class="zr-regler"><span>Zoom</span><input type="range" min="1" max="4" step="0.01" value="${F.z}" data-ft-z aria-label="Foto vergrößern"></label>`
		: ''
}
${teil ? `<label class="zr-regler"><span>Anteil</span><input type="range" min="0.25" max="0.7" step="0.01" value="${F.anteil}" data-ft-anteil aria-label="Anteil des Fotos"></label>` : ''}
${
	form
		? `<label class="zr-regler"><span>Größe</span><input type="range" min="160" max="820" step="5" value="${F.gr}" data-ft-gr aria-label="Größe des Fotos"></label>
<div class="lab">Lage auf der Karte</div>
<div class="zr-chips">${FOTO_LAGEN.map((x) => `<button type="button" class="chip${F.lage === x.id ? ' on' : ''}" data-ft-lage="${x.id}">${x.name}</button>`).join('')}</div>
${F.lay === 'herzhalb' ? '' : `<div class="lab">Rand</div><div class="zr-chips">${FOTO_RAENDER.map((x) => `<button type="button" class="chip${F.rand === x.id ? ' on' : ''}" data-ft-rand="${x.id}">${x.name}</button>`).join('')}</div>`}`
		: ''
}`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}

/** Kurzinfo für den Kopf der Zeile */
export function fotoInfo() {
	const F = fotoVon(app.S);
	if (F.lay === 'aus') return 'Eigenes Foto einsetzen';
	const l = FOTO_LAYOUTS.find((x) => x.id === F.lay);
	const q = F.id ? fotoQualitaet(geo(), app.S) : null;
	return (l ? l.name : '') + (F.id ? (q ? ' · ' + q.stufe.name : '') : ' · noch kein Foto');
}

/** Datei übernehmen @param {File} f */
async function hochladen(f) {
	msg('Foto wird vorbereitet …', 'busy');
	try {
		const { id, info } = await bildHochladen(f);
		const F = fotoVon(app.S);
		setzen({ id, name: info.name, lay: F.lay === 'aus' ? 'oben' : F.lay, z: 1, px: 0.5, py: 0.5 });
		const q = fotoQualitaet(geo(), app.S);
		msg(q && q.stufe.k === 'schlecht' ? `Foto eingesetzt – aber nur ${q.dpi} dpi im Druck. Größeres Bild empfohlen.` : 'Foto eingesetzt ✓', q && q.stufe.k === 'schlecht' ? 'err' : 'ok');
	} catch (e) {
		msg(/** @type {Error} */ (e).message || 'Das Foto konnte nicht geladen werden.', 'err');
	}
}

/** Einmal beim Start: Kasten anlegen (zieht in die Zeile „Foto“ um) */
export function initFotoNeu() {
	const nach = document.getElementById('zrBox') || document.getElementById('fbBox') || document.getElementById('nsBox');
	if (!nach || document.getElementById('ftBox')) return;
	const box = document.createElement('div');
	box.id = 'ftBox';
	box.className = 'neu-stil ft-box';
	nach.after(box);
	// Testhilfe
	/** @type {any} */ (window).__foto = (/** @type {any} */ f) => setzen(f);
	window.addEventListener('ks-bild', () => {
		if (app.DATA) render();
		fotoSync();
	});

	const waehlen = () => /** @type {HTMLInputElement|null} */ (box.querySelector('[data-ft-datei]'))?.click();
	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (!app.S) return;
		if (t.closest('[data-ft-hoch],[data-ft-neu]')) return waehlen();
		const b = /** @type {HTMLElement|null} */ (t.closest('[data-ft-lay],[data-ft-lage],[data-ft-rand],[data-ft-weg]'));
		if (!b) return;
		const d = b.dataset;
		if (d.ftLay) setzen({ lay: d.ftLay, z: 1, px: 0.5, py: 0.5 });
		else if (d.ftLage) setzen({ lage: d.ftLage });
		else if (d.ftRand) setzen({ rand: d.ftRand });
		else if (b.matches('[data-ft-weg]')) {
			setzen({ id: '', name: '', lay: 'aus' });
			msg('Foto entfernt – Strg+Z holt es zurück', 'ok');
		}
	});
	box.addEventListener('keydown', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if ((e.key === 'Enter' || e.key === ' ') && t.matches('[data-ft-hoch]')) {
			e.preventDefault();
			waehlen();
		}
	});
	box.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (t.matches('[data-ft-datei]') && t.files && t.files[0]) {
			hochladen(t.files[0]);
			t.value = '';
		}
	});
	// hineinziehen
	box.addEventListener('dragover', (e) => {
		if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
		e.preventDefault();
		box.classList.add('ft-drop');
	});
	box.addEventListener('dragleave', (e) => {
		if (!box.contains(/** @type {Node} */ (e.relatedTarget))) box.classList.remove('ft-drop');
	});
	box.addEventListener('drop', (e) => {
		box.classList.remove('ft-drop');
		const f = e.dataTransfer && e.dataTransfer.files[0];
		if (!f) return;
		e.preventDefault();
		hochladen(f);
	});
	// Regler: live, ein Rückgängig-Schritt
	let offen = false;
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!app.S || t.type !== 'range') return;
		if (!offen) {
			begin();
			offen = true;
		}
		box.dataset.regler = '1';
		const alt = fotoVon(app.S);
		const F = { ...alt };
		if (t.matches('[data-ft-z]')) F.z = +t.value;
		else if (t.matches('[data-ft-anteil]')) F.anteil = +t.value;
		else if (t.matches('[data-ft-gr]')) F.gr = +t.value;
		uebernehmen(alt, F);
		render();
		ausschnittAuffrischen();
	});
	const fertig = () => {
		if (offen) {
			commit();
			offen = false;
		}
		delete box.dataset.regler;
		setTimeout(fotoSync, 0);
	};
	box.addEventListener('change', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('input[type=range]')) fertig();
	});
	box.addEventListener('focusout', (e) => {
		if (/** @type {HTMLElement} */ (e.target).matches('input[type=range]')) fertig();
	});

	// Ausschnitt verschieben
	box.addEventListener('pointerdown', (e) => {
		const a = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-ft-aus]'));
		if (!a || !app.S) return;
		e.preventDefault();
		a.setPointerCapture(e.pointerId);
		const F0 = fotoVon(app.S);
		const I = bildInfo(F0.id);
		const r = fotoRahmen(geo(), app.S);
		if (!I || !r) return;
		const B = bildFeld(r, I, F0);
		const kw = a.clientWidth / r.w; // Bildschirm-px je Poster-Einheit
		const x0 = e.clientX,
			y0 = e.clientY;
		begin();
		box.dataset.zieht = '1';
		a.classList.add('zieht');
		const bewegen = (/** @type {PointerEvent} */ ev) => {
			const F = fotoVon(app.S);
			const dx = (ev.clientX - x0) / kw,
				dy = (ev.clientY - y0) / kw;
			if (r.w - B.w < -0.5) F.px = Math.min(1, Math.max(0, F0.px + dx / (r.w - B.w)));
			if (r.h - B.h < -0.5) F.py = Math.min(1, Math.max(0, F0.py + dy / (r.h - B.h)));
			app.S.foto = F;
			render();
			ausschnittAuffrischen();
		};
		const los = () => {
			a.removeEventListener('pointermove', bewegen);
			a.removeEventListener('pointerup', los);
			a.removeEventListener('pointercancel', los);
			a.classList.remove('zieht');
			delete box.dataset.zieht;
			commit();
			fotoSync();
		};
		a.addEventListener('pointermove', bewegen);
		a.addEventListener('pointerup', los);
		a.addEventListener('pointercancel', los);
	});
	/** nur das Bild in der Vorschau nachführen (ohne Neuaufbau) */
	function ausschnittAuffrischen() {
		const a = box.querySelector('[data-ft-aus]');
		const img = /** @type {HTMLImageElement|null} */ (a && a.querySelector('img'));
		const F = fotoVon(app.S);
		const I = bildInfo(F.id);
		const r = fotoRahmen(geo(), app.S);
		if (!a || !img || !I || !r) return;
		const B = bildFeld(r, I, F);
		const pct = (/** @type {number} */ v, /** @type {number} */ b) => ((v / b) * 100).toFixed(3) + '%';
		/** @type {HTMLElement} */ (a).style.aspectRatio = (r.w / r.h).toFixed(4);
		Object.assign(img.style, { left: pct(B.x - r.x, r.w), top: pct(B.y - r.y, r.h), width: pct(B.w, r.w), height: pct(B.h, r.h) });
	}
}
