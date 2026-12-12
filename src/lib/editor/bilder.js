// Eigene Bilder (Fotos, Logos) für das Poster.
// Das Original bleibt im Browser (IndexedDB) – der Entwurf merkt sich nur die Kennung.
// Für die Anzeige gibt es eine kleine Fassung (≤ 1600 px), für Druck/Download die große (bis 8000 px).
// Beim Bestellen wird das Original später zusammen mit dem Entwurf hochgeladen (siehe docs/shop-start.md).
import { app as appUntyped } from './app.js';

/** @type {any} */
const app = appUntyped;

const DB = 'kartenstudio-bilder';
const STORE = 'bilder';
/** größte Datei, die angenommen wird */
export const MAX_MB = 40;
/** Kantenlänge der großen Fassung (Druck) */
const GROSS = 8000;
const KLEIN = 1600;

/**
 * @typedef {{w: number, h: number, typ: string, name: string, vektor: boolean, status: 'laedt'|'da'|'fehlt', schirm?: string, klein?: string, gross?: string, blob?: Blob}} BildInfo
 */
/** @type {Map<string, BildInfo>} */
const CACHE = new Map();

/** @returns {Promise<IDBDatabase>} */
function db() {
	return new Promise((ok, nein) => {
		const r = indexedDB.open(DB, 1);
		r.onupgradeneeded = () => r.result.createObjectStore(STORE);
		r.onsuccess = () => ok(r.result);
		r.onerror = () => nein(r.error);
	});
}
/** @param {'readonly'|'readwrite'} art @param {(s: IDBObjectStore) => IDBRequest} fn */
async function tx(art, fn) {
	const d = await db();
	return new Promise((ok, nein) => {
		const t = d.transaction(STORE, art);
		const r = fn(t.objectStore(STORE));
		t.oncomplete = () => ok(r.result);
		t.onerror = () => nein(t.error);
	});
}

/** @param {Blob} b @returns {Promise<string>} */
const alsDataURL = (b) =>
	new Promise((ok, nein) => {
		const f = new FileReader();
		f.onload = () => ok(String(f.result));
		f.onerror = () => nein(f.error);
		f.readAsDataURL(b);
	});

/** SVG-Logo entschärfen: keine Skripte, keine Ereignisse, keine fremden Verweise */
function svgSauber(/** @type {string} */ text) {
	const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
	const svg = doc.documentElement;
	if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('svg');
	doc.querySelectorAll('script,foreignObject,iframe,object,embed,audio,video').forEach((e) => e.remove());
	doc.querySelectorAll('*').forEach((e) => {
		for (const a of [...e.attributes]) {
			const n = a.name.toLowerCase();
			const v = a.value.trim().toLowerCase();
			if (n.startsWith('on')) e.removeAttribute(a.name);
			else if ((n === 'href' || n === 'xlink:href') && !v.startsWith('#') && !v.startsWith('data:image/')) e.removeAttribute(a.name);
			else if (/url\(\s*['"]?(?!#)/i.test(a.value) && n !== 'id') e.removeAttribute(a.name);
		}
	});
	// Größe aus viewBox bzw. width/height
	const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
	let w = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(svg.getAttribute('width') || '') || 100;
	let h = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(svg.getAttribute('height') || '') || 100;
	if (!(vb.length === 4 && vb[2] > 0)) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
	svg.setAttribute('width', String(w));
	svg.setAttribute('height', String(h));
	svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
	return { text: new XMLSerializer().serializeToString(svg), w, h };
}

/** Rasterbild verkleinert neu kodieren @param {ImageBitmap} bm @param {number} max @param {string} typ */
async function verkleinern(bm, max, typ) {
	const k = Math.min(1, max / Math.max(bm.width, bm.height));
	const c = document.createElement('canvas');
	c.width = Math.max(1, Math.round(bm.width * k));
	c.height = Math.max(1, Math.round(bm.height * k));
	const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	x.imageSmoothingQuality = 'high';
	x.drawImage(bm, 0, 0, c.width, c.height);
	const durch = typ !== 'image/jpeg'; // PNG/WebP/GIF können durchsichtig sein (Logos)
	const b = await /** @type {Promise<Blob|null>} */ (new Promise((r) => c.toBlob(r, durch ? 'image/png' : 'image/jpeg', 0.9)));
	if (!b) throw new Error('Das Bild ist zu groß für dieses Gerät.');
	return b;
}

/** Fassungen für Bildschirm und Vorschau anlegen @param {string} id @param {Blob} blob @param {any} meta */
async function vorbereiten(id, blob, meta) {
	/** @type {BildInfo} */
	const I = { w: meta.w, h: meta.h, typ: meta.typ, name: meta.name || '', vektor: !!meta.vektor, status: 'laedt', blob };
	if (I.vektor) {
		const url = await alsDataURL(new Blob([await blob.text()], { type: 'image/svg+xml' }));
		I.schirm = I.klein = I.gross = url;
	} else {
		const bm = await createImageBitmap(blob);
		const klein = await verkleinern(bm, KLEIN, I.typ);
		bm.close();
		I.schirm = URL.createObjectURL(klein);
		I.klein = await alsDataURL(klein);
	}
	I.status = 'da';
	CACHE.set(id, I);
	return I;
}

/** Ereignis: ein Bild ist da (oder fehlt) → neu zeichnen */
const melden = () => window.dispatchEvent(new Event('ks-bild'));

/**
 * Infos zu einem Bild (synchron). Unbekannte Bilder werden im Hintergrund aus dem Speicher geholt.
 * @param {string|undefined|null} id @returns {BildInfo|null}
 */
export function bildInfo(id) {
	if (!id || typeof id !== 'string') return null;
	const I = CACHE.get(id);
	if (I) return I;
	/** @type {BildInfo} */
	const platz = { w: 0, h: 0, typ: '', name: '', vektor: false, status: 'laedt' };
	CACHE.set(id, platz);
	tx('readonly', (s) => s.get(id))
		.then(async (/** @type {any} */ r) => {
			if (!r || !r.blob) throw new Error('fehlt');
			await vorbereiten(id, r.blob, r.meta);
		})
		.catch(() => {
			platz.status = 'fehlt';
		})
		.finally(melden);
	return platz;
}

/** Bildschirm-, Vorschau- oder Druckfassung @param {BildInfo} I @param {boolean} forExport */
export function bildHref(I, forExport) {
	if (!forExport) return I.schirm || '';
	return (app.bildGross && I.gross) || I.klein || '';
}

/**
 * Datei prüfen, speichern und vorbereiten.
 * @param {File} f @returns {Promise<{id: string, info: BildInfo}>}
 */
export async function bildHochladen(f) {
	if (f.size > MAX_MB * 1024 * 1024) throw new Error(`Die Datei ist größer als ${MAX_MB} MB.`);
	const name = (f.name || 'Bild').slice(0, 80);
	const istSvg = f.type === 'image/svg+xml' || /\.svg$/i.test(name);
	/** @type {Blob} */
	let blob = f;
	let meta;
	if (istSvg) {
		let s;
		try {
			s = svgSauber(await f.text());
		} catch {
			throw new Error('Diese SVG-Datei lässt sich nicht lesen.');
		}
		blob = new Blob([s.text], { type: 'image/svg+xml' });
		meta = { w: s.w, h: s.h, typ: 'image/svg+xml', name, vektor: true };
	} else {
		let bm;
		try {
			bm = await createImageBitmap(f);
		} catch {
			throw new Error(/\.hei[cf]$/i.test(name) ? 'HEIC-Fotos kann dieser Browser nicht öffnen. Am iPhone: Einstellungen › Kamera › Formate › „Maximale Kompatibilität“ – oder das Foto als JPG teilen.' : 'Dieses Bildformat kann dein Browser nicht öffnen. Bitte JPG, PNG oder WebP verwenden.');
		}
		meta = { w: bm.width, h: bm.height, typ: f.type || 'image/jpeg', name, vektor: false };
		bm.close();
	}
	const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
	try {
		await tx('readwrite', (s) => s.put({ blob, meta, zeit: Date.now() }, id));
	} catch {
		// Speicher voll/privates Fenster: Bild bleibt nur bis zum Neuladen
	}
	const info = await vorbereiten(id, blob, meta);
	return { id, info };
}

/** Große Druckfassung eines Bildes anlegen (einmal) @param {string} id */
async function grossFassung(id) {
	const I = CACHE.get(id);
	if (!I || I.status !== 'da' || I.gross || !I.blob) return;
	const passt = Math.max(I.w, I.h) <= GROSS && /^image\/(jpeg|png|webp)$/.test(I.typ);
	if (passt) I.gross = await alsDataURL(I.blob);
	else {
		const bm = await createImageBitmap(I.blob);
		I.gross = await alsDataURL(await verkleinern(bm, GROSS, I.typ === 'image/jpeg' ? 'image/jpeg' : 'image/png'));
		bm.close();
	}
}

/** Alle Bilder, die das Poster gerade nutzt */
export function bilderImPoster(S = app.S) {
	const ids = [];
	if (S && S.foto && S.foto.lay && S.foto.lay !== 'aus' && S.foto.id) ids.push(S.foto.id);
	if (S && S.zier && S.zier.sym === 'logo' && S.zier.logo && S.zier.art && S.zier.art !== 'aus') ids.push(S.zier.logo);
	return ids;
}

/** Bilder warten lassen, bis sie da sind (z. B. vor einem Export nach dem Neuladen) */
async function bereit(/** @type {string[]} */ ids) {
	for (let i = 0; i < 60 && ids.some((id) => (bildInfo(id) || { status: 'fehlt' }).status === 'laedt'); i++) await new Promise((r) => setTimeout(r, 50));
}

let zurueck = 0;
/**
 * Vor einem Export aufrufen (aus karteFuerExport): große Fassungen bei großen Exporten.
 * @param {number} pxW Breite der Kartenfläche in Bildpunkten
 */
export async function bilderFuerExport(pxW) {
	const ids = bilderImPoster();
	if (!ids.length) return;
	await bereit(ids);
	const gross = pxW > 1800;
	if (gross) for (const id of ids) await grossFassung(id);
	app.bildGross = gross;
	clearTimeout(zurueck);
	// Danach wieder kleine Fassung für Vorschaubilder (sonst wird jedes Bildchen riesig)
	if (gross) zurueck = /** @type {any} */ (setTimeout(() => (app.bildGross = false), 8000));
}
