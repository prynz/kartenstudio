// Poster an der eigenen Wand: Foto hochladen, Maßstab festlegen (zwei Punkte an etwas mit bekannter
// Länge, z. B. Tür = 80 cm), dann steht das Poster in echter Größe auf dem Foto und lässt sich verschieben.
// Das Foto bleibt im Browser (wird nicht hochgeladen und nicht im Entwurf gespeichert).

/**
 * @typedef {{ url: string, w: number, h: number, breiteCm: number, x: number, y: number,
 *   p: number[][], cm: number, mass: boolean, gemessen: boolean }} Foto
 */

/** @type {Foto|null} */
let F = null;

/** Ist ein Wandfoto geladen? */
export const wandFoto = () => F;

/** Foto entfernen */
export function fotoWeg() {
	if (F) URL.revokeObjectURL(F.url);
	F = null;
}

/**
 * Foto laden: auf höchstens 2000 px verkleinern (Tempo, Speicher), Ausrichtung aus dem Foto übernehmen.
 * @param {File} datei
 */
export async function fotoLaden(datei) {
	const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
	const f = Math.min(1, 2000 / Math.max(bild.width, bild.height));
	const w = Math.round(bild.width * f),
		h = Math.round(bild.height * f);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).drawImage(bild, 0, 0, w, h);
	bild.close();
	const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
	fotoWeg();
	// Ohne Maßstab: Annahme, das Foto zeigt ≈ 2,5 m Wand (typisches Handyfoto aus 2–3 m Abstand)
	F = { url: URL.createObjectURL(/** @type {Blob} */ (blob)), w, h, breiteCm: 250, x: 0.5, y: 0.4, p: [[0.38, 0.72], [0.62, 0.72]], cm: 80, mass: true, gemessen: false };
	return F;
}

/** Länge der Messlinie in Foto-Bildpunkten */
function linienPx() {
	if (!F) return 1;
	const [[x0, y0], [x1, y1]] = F.p;
	return Math.max(1, Math.hypot((x1 - x0) * F.w, (y1 - y0) * F.h));
}

/** Maßstab aus Messlinie und Länge in cm übernehmen @param {number} cm */
export function massUebernehmen(cm) {
	if (!F || !(cm > 0)) return;
	F.cm = cm;
	F.breiteCm = (F.w * cm) / linienPx();
	F.mass = false;
	F.gemessen = true;
}
/** Messmodus an/aus @param {boolean} an */
export function messen(an) {
	if (F) F.mass = an;
}

/**
 * Szene: Foto mit Poster in echter Größe (aus wallScene in mockup.js).
 * @param {{ cls: string, stil: string, wcm: number, label: string, hcm: number, set?: { inhalt: string, luecke: number } | null }} o
 */
export function fotoSzene(o) {
	if (!F) return '';
	const ar = F.w / F.h;
	// Bildschirm-Einheit je cm: Fotobreite (100 % = 100cqw der Fotofläche) / Wandbreite in cm
	const u = `calc(100cqw / ${F.breiteCm.toFixed(2)})`;
	const [[x0, y0], [x1, y1]] = F.p;
	const linie = F.mass
		? `<svg class="mk-mass-linie" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="${x0 * 100}" y1="${y0 * 100}" x2="${x1 * 100}" y2="${y1 * 100}" vector-effect="non-scaling-stroke"/></svg>` +
			F.p.map((p, i) => `<button type="button" class="mk-mass-p" data-mass="${i}" style="left:${p[0] * 100}%;top:${p[1] * 100}%" aria-label="Messpunkt ${i + 1} verschieben"></button>`).join('') +
			`<div class="mk-mass-info" style="left:${((x0 + x1) / 2) * 100}%;top:${((y0 + y1) / 2) * 100}%">${String(F.cm).replace('.', ',')} cm</div>`
		: '';
	return `<div class="mk-foto-huelle"><div class="mk-foto${F.mass ? ' misst' : ''}" style="--ar:${ar.toFixed(4)}">
<img class="mk-foto-bild" src="${F.url}" alt="Dein Wandfoto" draggable="false">
${
		o.set
			? `<div class="mk-set mk-auf-foto" data-foto-poster style="${o.stil}--u:${u};--gap:${o.set.luecke};left:${(F.x * 100).toFixed(2)}%;top:${(F.y * 100).toFixed(2)}%">${o.set.inhalt}</div>`
			: `<div class="${o.cls} mk-auf-foto" data-foto-poster style="${o.stil}--u:${u};left:${(F.x * 100).toFixed(2)}%;top:${(F.y * 100).toFixed(2)}%"><div class="mk-paper"><img class="mk-img" alt="Vorschau deines Motivs" draggable="false"></div></div>`
	}
${linie}
</div></div>
<div class="mk-size">${o.label}${F.gemessen ? '' : ' · Maßstab geschätzt'}</div>`;
}

/** Messlinie beim Ziehen direkt nachführen (ohne die Szene neu aufzubauen) @param {HTMLElement} szene */
function messAnzeige(szene) {
	if (!F) return;
	const [[x0, y0], [x1, y1]] = F.p;
	const l = szene.querySelector('.mk-mass-linie line');
	if (l) {
		l.setAttribute('x1', String(x0 * 100));
		l.setAttribute('y1', String(y0 * 100));
		l.setAttribute('x2', String(x1 * 100));
		l.setAttribute('y2', String(y1 * 100));
	}
	szene.querySelectorAll('[data-mass]').forEach((el) => {
		const p = F ? F.p[+(/** @type {HTMLElement} */ (el).dataset.mass || 0)] : [0, 0];
		/** @type {HTMLElement} */ (el).style.left = p[0] * 100 + '%';
		/** @type {HTMLElement} */ (el).style.top = p[1] * 100 + '%';
	});
	const info = /** @type {HTMLElement|null} */ (szene.querySelector('.mk-mass-info'));
	if (info) {
		info.style.left = ((x0 + x1) / 2) * 100 + '%';
		info.style.top = ((y0 + y1) / 2) * 100 + '%';
	}
}

/* ---------- Ziehen: Poster verschieben, Messpunkte setzen ---------- */
/** @type {{ art: 'poster'|'mass', i: number, dx: number, dy: number, el: HTMLElement, box: DOMRect } | null} */
let zug = null;

/** Zeiger-Bedienung an der Szene (einmal) @param {HTMLElement} szene */
export function initWandFoto(szene) {
	szene.addEventListener('pointerdown', (e) => {
		if (!F) return;
		const t = /** @type {HTMLElement} */ (e.target);
		const foto = /** @type {HTMLElement|null} */ (szene.querySelector('.mk-foto'));
		if (!foto) return;
		const box = foto.getBoundingClientRect();
		const m = /** @type {HTMLElement|null} */ (t.closest('[data-mass]'));
		const pe = /** @type {HTMLElement|null} */ (t.closest('[data-foto-poster]'));
		const fx = (e.clientX - box.left) / box.width,
			fy = (e.clientY - box.top) / box.height;
		if (m) {
			const i = +(m.dataset.mass || 0);
			zug = { art: 'mass', i, dx: F.p[i][0] - fx, dy: F.p[i][1] - fy, el: m, box };
		} else if (pe && !F.mass) zug = { art: 'poster', i: 0, dx: F.x - fx, dy: F.y - fy, el: pe, box };
		else return;
		szene.setPointerCapture(e.pointerId);
		e.preventDefault();
	});
	szene.addEventListener('pointermove', (e) => {
		if (!zug || !F) return;
		const k = (/** @type {number} */ v) => Math.min(1, Math.max(0, v));
		const fx = k((e.clientX - zug.box.left) / zug.box.width + zug.dx),
			fy = k((e.clientY - zug.box.top) / zug.box.height + zug.dy);
		if (zug.art === 'poster') {
			F.x = fx;
			F.y = fy;
			zug.el.style.left = fx * 100 + '%';
			zug.el.style.top = fy * 100 + '%';
		} else {
			F.p[zug.i] = [fx, fy];
			messAnzeige(szene);
		}
	});
	const ende = () => {
		zug = null;
	};
	szene.addEventListener('pointerup', ende);
	szene.addEventListener('pointercancel', ende);
}

/* ---------- Bedienung im Bereich „Fertig“ ---------- */
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Anzeige der Knöpfe abgleichen */
export function syncWandFoto() {
	const box = document.getElementById('mkFotoBox');
	if (!box) return;
	box.hidden = !F;
	$('mkFotoBtn').classList.toggle('on', !!F);
	/** @type {HTMLElement} */ ($('mkFotoBtn').querySelector('span')).textContent = F ? 'Anderes Foto wählen' : 'An deiner eigenen Wand ansehen';
	if (!F) return;
	$('mkMassBox').hidden = !F.mass;
	$('mkMassNeu').hidden = F.mass;
	const cm = /** @type {HTMLInputElement} */ ($('mkMassCm'));
	if (document.activeElement !== cm) cm.value = String(F.cm);
	$('mkFotoHinweis').textContent = F.mass
		? 'Zieh die zwei Punkte an die Enden von etwas, dessen Länge du kennst – dann stimmt die Postergröße.'
		: F.gemessen
			? 'Poster in echter Größe – zum Verschieben ziehen.'
			: 'Größe geschätzt – für echte Größe den Maßstab festlegen.';
}

/**
 * Knöpfe einbauen (einmal, aus assistent.js).
 * @param {(patch: Record<string, any>) => void} produktSetzen setzt S.product (Raum „eigen“)
 * @param {() => void} zeichnen Mockup neu zeichnen
 */
export function initWandFotoUi(produktSetzen, zeichnen) {
	const datei = /** @type {HTMLInputElement} */ ($('mkFotoDatei'));
	$('mkFotoBtn').onclick = () => datei.click();
	datei.onchange = async () => {
		const f = datei.files && datei.files[0];
		datei.value = '';
		if (!f) return;
		try {
			await fotoLaden(f);
			produktSetzen({ room: 'eigen' });
		} catch (e) {
			console.warn('Wandfoto', e);
		}
		syncWandFoto();
		zeichnen();
	};
	const cm = /** @type {HTMLInputElement} */ ($('mkMassCm'));
	$('mkMassChips').addEventListener('click', (e) => {
		const b = /** @type {HTMLElement} */ (e.target).closest('button');
		if (!b || !F) return;
		F.cm = +(b.dataset.cm || 80);
		cm.value = String(F.cm);
		zeichnen();
	});
	cm.oninput = () => {
		if (F && +cm.value > 0) {
			F.cm = +cm.value;
			const info = document.querySelector('.mk-mass-info');
			if (info) info.textContent = String(F.cm).replace('.', ',') + ' cm';
		}
	};
	$('mkMassOk').onclick = () => {
		massUebernehmen(+cm.value || (F ? F.cm : 80));
		syncWandFoto();
		zeichnen();
	};
	$('mkMassNeu').onclick = () => {
		messen(true);
		syncWandFoto();
		zeichnen();
	};
	$('mkFotoWeg').onclick = () => {
		fotoWeg();
		produktSetzen({ room: 'wohnen' });
		syncWandFoto();
		zeichnen();
	};
	syncWandFoto();
}
