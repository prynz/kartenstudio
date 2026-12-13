// Ortssuche (Photon-Geocoder): Vorschläge schon beim Tippen, zuletzt gesuchte Orte, „Mein Standort“.
import { esc } from '../editor/basis.js';
/** @param {string} id @returns {any} */
const $ = (id) => document.getElementById(id);
import { KONFIG } from '../konfig.js';

const VERLAUF = 'kartenstudio.zuletzt.v1';

/** Zuletzt gewählte Orte (max. 5) */
function verlauf() {
	try {
		const v = JSON.parse(localStorage.getItem(VERLAUF) || '[]');
		return Array.isArray(v) ? v.filter((f) => f && f.geometry && f.properties).slice(0, 5) : [];
	} catch (e) {
		return [];
	}
}
/** @param {any} f */
function merken(f) {
	try {
		const p = f.properties;
		const klein = {
			type: 'Feature',
			geometry: { type: 'Point', coordinates: f.geometry.coordinates },
			properties: { name: p.name, county: p.county, state: p.state, city: p.city, country: p.country, osm_value: p.osm_value, extent: p.extent }
		};
		const alt = verlauf().filter((x) => x.properties.name !== p.name || x.geometry.coordinates.join() !== f.geometry.coordinates.join());
		localStorage.setItem(VERLAUF, JSON.stringify([klein, ...alt].slice(0, 5)));
	} catch (e) {}
}

/**
 * Anfrage an den Suchdienst – bei einem Aussetzer (kommt beim öffentlichen Dienst vor) nach kurzer Pause noch einmal.
 * @param {string} url @returns {Promise<any>}
 */
export async function holen(url) {
	for (let versuch = 0; ; versuch++) {
		try {
			const r = await fetch(url);
			if (!r.ok) throw new Error('HTTP ' + r.status);
			return await r.json();
		} catch (e) {
			if (versuch >= 1) throw e;
			await new Promise((res) => setTimeout(res, 600));
		}
	}
}

/** Für den Vergleich: klein, ohne Umlaute/Akzente @param {string} t */
const norm = (t) => t.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim();
/**
 * Rückfall, wenn der Suchdienst ausfällt: Orte aus der eigenen, geprüften Liste (seo/orte.js),
 * im selben Format wie die Treffer des Suchdienstes.
 * @param {string} q
 */
export async function ortsliste(q) {
	try {
		const { ORTE } = await import('../seo/orte.js');
		const n = norm(q);
		return ORTE.filter((o) => norm(o.name).startsWith(n) || norm(o.name).includes(' ' + n) || norm(o.slug.replace(/-/g, ' ')).startsWith(n))
			.slice(0, 6)
			.map((o) => ({
				properties: { name: o.name, county: o.landkreis || undefined, state: 'Bayern', country: 'Deutschland', osm_value: o.typ === 'dorf' ? 'village' : 'town', type: 'city' },
				geometry: { type: 'Point', coordinates: [o.lon, o.lat] }
			}));
	} catch (e) {
		return [];
	}
}

/** Wie wichtig ist welche Art von Treffer? (Land vor Insel, Stadt vor Weiler …) @type {Record<string, number>} */
const ART = {
	country: 46, state: 26, region: 20, province: 20, county: 12, city: 36, town: 26, municipality: 22, village: 14,
	borough: 10, suburb: 10, quarter: 6, island: 8, peninsula: 6, neighbourhood: 3, hamlet: 2, locality: -4,
	isolated_dwelling: -6, farm: -6, city_block: -8, islet: -6
};

/**
 * Treffer neu sortieren – so, wie ein Mensch es erwarten würde: „Italien“ = das Land (nicht eine Insel in Dubai),
 * „Paris“ = die Stadt (nicht der gleichnamige Verwaltungsbezirk), „Hauptstraße 5 Bamberg“ = genau die Adresse.
 * Die Reihenfolge des Suchdienstes zählt mit, dazu: wie genau passt der Name, wie bedeutend ist der Ort.
 * @param {any[]} feats @param {string} q
 */
export function ordnen(feats, q) {
	const n = norm(q);
	const zahl = /\d/.test(q);
	const N = feats.length;
	const orte = new Set();
	const liste = feats.map((f, i) => {
		const p = { ...f.properties };
		// Adressen haben oft keinen Namen → „Straße Hausnummer“ anzeigen
		if (!p.name && p.street) p.name = p.street + (p.housenumber ? ' ' + p.housenumber : '');
		const nm = norm(String(p.name || ''));
		const v = String(p.osm_value || '');
		const k = String(p.osm_key || '');
		let s = (N - i) * 4;
		if (nm === n) s += 30;
		else if (nm.startsWith(n)) s += 14;
		else if (n.startsWith(nm) && nm.length > 2) s += 10; // „Würzburg Dom“ → Würzburg passt zum Anfang
		if (k === 'place' || k === 'boundary' || k === 'natural') s += ART[v] ?? (p.type === 'country' ? 46 : p.type === 'state' ? 26 : -4);
		else if (p.type === 'house') s += zahl && p.housenumber ? 40 : -14; // Gebäude/Geschäft nur bei Hausnummer vorne
		else if (p.type === 'street') s += zahl ? 8 : 2;
		if (/^(DE|AT|CH)$/.test(p.countrycode || '')) s += 8;
		// weitere Wörter der Eingabe passen zu Ort/Kreis/Land des Treffers („Hauptstraße 5 Bamberg“)
		const um = norm([p.city, p.district, p.county, p.state, p.country].filter(Boolean).join(' '));
		for (const w of n.split(' ')) if (w.length > 2 && !nm.includes(w) && um.includes(w)) s += 12;
		if (k === 'place') orte.add(nm + '|' + (p.countrycode || ''));
		return { f: { ...f, properties: p }, s, nm, k, v };
	});
	// Verwaltungsbezirk mit gleichem Namen wie ein Ort (Paris, Würzburg …) → hinter den Ort
	for (const x of liste) if (x.k === 'boundary' && orte.has(x.nm + '|' + (x.f.properties.countrycode || ''))) x.s -= 30;
	return liste.sort((a, b) => b.s - a.s).map((x) => x.f);
}

/** Unterzeile eines Treffers @param {any} p */
const zeile = (p) => [p.city && p.city !== p.name ? p.city : '', p.county, p.state, p.country].filter(Boolean).join(', ');

/**
 * Suchfeld verbinden.
 * @param {string} inp @param {string} btn @param {string} box @param {(f:any, q:string)=>void} onPick
 */
export function attachSearch(inp, btn, box, onPick) {
	const R = () => $(box);
	let nr = 0;
	/** Trefferliste zeigen @param {any[]} feats @param {string} q @param {string} [titel] */
	function liste(feats, q, titel) {
		const r = R();
		r.innerHTML = titel ? `<div class="info">${esc(titel)}</div>` : '';
		feats.forEach((f) => {
			const p = f.properties;
			const b = document.createElement('button');
			b.type = 'button';
			b.innerHTML = `<b>${esc(p.name || '(ohne Namen)')}</b><small>${esc(zeile(p))}</small>`;
			b.onclick = () => {
				r.classList.add('hidden');
				merken(f);
				onPick(f, q);
			};
			r.appendChild(b);
		});
		r.classList.toggle('hidden', !feats.length && !titel);
		// bester Treffer beim Tippen → z. B. Koordinaten live im Hero-Poster der Startseite
		if (q && feats[0]) dispatchEvent(new CustomEvent('ks-vorschlag', { detail: { feld: inp, q, f: feats[0], alle: feats } }));
	}
	/** @param {boolean} [leise] beim Tippen: keine „Suche …“-Meldung */
	async function run(leise) {
		const q = $(inp).value.trim();
		if (!q) return;
		const meine = ++nr;
		const r = R();
		if (!leise) {
			r.classList.remove('hidden');
			r.innerHTML = '<div class="info">Suche …</div>';
		}
		try {
			const j = await holen(KONFIG.geocoder + '?lang=de&limit=12&q=' + encodeURIComponent(q));
			if (meine !== nr) return; // inzwischen weitergetippt
			if (!j.features || !j.features.length) {
				r.classList.remove('hidden');
				r.innerHTML = '<div class="info">Nichts gefunden. Versuche Ort und Gemeinde, z. B. „Siegritz Heiligenstadt“.</div>';
				return;
			}
			liste(ordnen(j.features, q).slice(0, 6), q);
		} catch (e) {
			if (meine !== nr) return;
			// Suchdienst nicht erreichbar → in unserer eigenen Liste geprüfter Orte suchen
			const eigene = await ortsliste(q);
			if (meine !== nr) return;
			if (eigene.length) return liste(eigene, q, 'Suchdienst gerade nicht erreichbar – Treffer aus unserer Ortsliste');
			r.classList.remove('hidden');
			r.innerHTML = '<div class="info" style="color:var(--err)">Keine Verbindung zum Suchdienst. Ist das Internet da?</div>';
		}
	}
	$(btn).onclick = () => run();
	let t = 0;
	$(inp).addEventListener('input', () => {
		clearTimeout(t);
		const q = $(inp).value.trim();
		if (q.length < 3) {
			if (!q) zeigeVerlauf();
			else R().classList.add('hidden');
			return;
		}
		// Vorschläge erscheinen beim Tippen – kurz warten, damit nicht jeder Buchstabe eine Anfrage auslöst
		t = window.setTimeout(() => run(true), 320);
	});
	function zeigeVerlauf() {
		const v = verlauf();
		if (v.length) liste(v, '', 'Zuletzt gesucht');
		else R().classList.add('hidden');
	}
	$(inp).addEventListener('focus', () => {
		if (!$(inp).value.trim()) zeigeVerlauf();
	});
	$(inp).addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
		if (e.key === 'Enter') {
			clearTimeout(t);
			run();
		}
		if (e.key === 'Escape') R().classList.add('hidden');
	});
	document.addEventListener('pointerdown', (e) => {
		const z = /** @type {Node} */ (e.target);
		if (!R().contains(z) && z !== $(inp) && z !== $(btn)) R().classList.add('hidden');
	});
	return () => run();
}

/**
 * „Mein Standort“: Position vom Gerät holen und den Ort dazu suchen.
 * @param {(f:any, q:string)=>void} onPick @param {(t:string)=>void} meldung
 */
export function meinStandort(onPick, meldung) {
	if (!navigator.geolocation) return meldung('Dein Gerät gibt keinen Standort heraus.');
	meldung('Standort wird bestimmt …');
	navigator.geolocation.getCurrentPosition(
		async (pos) => {
			const { latitude: lat, longitude: lon } = pos.coords;
			let f = { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name: 'Mein Ort', osm_value: 'village' } };
			try {
				const j = await holen(KONFIG.geocoder.replace(/api\/?$/, 'reverse') + `?lang=de&lon=${lon}&lat=${lat}`);
				const g = j.features && j.features[0];
				if (g) {
					const p = g.properties;
					f = { ...f, properties: { ...p, name: p.city || p.name || 'Mein Ort', osm_value: p.city ? 'town' : 'village' } };
				}
			} catch (e) {}
			meldung('');
			merken(f);
			// echte Position fürs Poster („Du bist hier“, nur am Bildschirm)
			dispatchEvent(new CustomEvent('ks-standort', { detail: { lon, lat, acc: pos.coords.accuracy } }));
			onPick(f, f.properties.name);
		},
		() => meldung('Standort nicht verfügbar – bitte Ort eintippen.'),
		{ enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
	);
}
