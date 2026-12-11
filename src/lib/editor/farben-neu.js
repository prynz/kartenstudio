// Zeile „Farben“ in der Ebenen-Liste (neuer Editor): Farbvorlagen + jede Farbe einzeln.
// Eigene Farben liegen in S.karte.farben über dem gewählten gezeichneten Stil (farbenMit() in live-stile.js)
// und gelten für Live-Karte, Druck und Wandansicht gleich. Papier und Schrift gelten fürs ganze Poster.
// Alles in Echtzeit: beim Ziehen im Farbwähler färbt sich die Karte sofort um (ohne Neuladen der Kacheln).
import './farben-neu.css';
import { app as appUntyped } from './app.js';
import { begin, commit, change } from './zustand.js';
import { render } from './zeichnen.js';
import { liveStil, kartenFarben } from '../karte/live-stile.js';
import { PALETTEN, palette } from '../karte/paletten.js';
import { farbenSetzen, stilSetzen } from './neu.js';

/** @type {any} */
const app = appUntyped;

/** Felder der Einzel-Auswahl: [Schlüssel, Name, Erklärung] */
const KARTE = [
	['land', 'Land', 'Grund der Karte'],
	['haupt', 'Hauptstraßen', 'Große Straßen'],
	['strassen', 'Straßen', 'Neben- und Feldwege'],
	['gebaeude', 'Gebäude', 'Häuser'],
	['wasser', 'Wasser', 'Seen, Flüsse, Meer'],
	['gruen', 'Grün', 'Parks und Wald']
];
const POSTER = [
	['papier', 'Papier', 'Rand um die Karte'],
	['schrift', 'Schrift', 'Titel, Untertitel, Widmung']
];

/** Kleines Rundbild einer Vorlage (Grund, zwei Straßen, Papierstreifen unten) @param {any} p */
function rund(p) {
	return `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="fbk-${p.id}"><circle cx="20" cy="20" r="19"/></clipPath></defs><g clip-path="url(#fbk-${p.id})"><rect width="40" height="40" fill="${p.land}"/><path d="M-4 24 L44 9" stroke="${p.strassen}" stroke-width="2.4"/><path d="M6 -4 L22 44" stroke="${p.haupt}" stroke-width="3.6"/><path d="M-4 33 Q 14 27 44 31 L44 44 L-4 44Z" fill="${p.wasser}"/><rect y="31" width="40" height="9" fill="${p.papier}"/></g><circle cx="20" cy="20" r="19" fill="none" stroke="rgba(0,0,0,.12)"/></svg>`;
}

/** Wirksame Farben (Stil + eigene) für die Anzeige der Felder */
function aktuell() {
	const S = app.S;
	const F = kartenFarben(S.karte) || /** @type {any} */ ({});
	return {
		land: F.bg,
		haupt: F.haupt,
		strassen: F.neben,
		gebaeude: F.haus || F.hausRand,
		wasser: F.wasser || F.fluss,
		gruen: F.gruen,
		papier: S.bg,
		schrift: S.title && S.title.color
	};
}
/** gültige Hex-Farbe für <input type=color> (rgba/none → Ersatz) @param {any} c @param {string} [ersatz] */
const hex = (c, ersatz = '#cccccc') => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ersatz);

/** Selbst geänderte Felder (gegenüber Stil bzw. gewählter Vorlage) @param {any} eigen */
function geaendert(eigen) {
	const p = /** @type {any} */ (palette(eigen.vorlage));
	return Object.keys(eigen).filter((k) => k !== 'vorlage' && (!p || p[k] !== eigen[k]));
}

/** @param {string[]} f @param {any} a @param {any} eigen */
function feld([k, name, satz], a, eigen) {
	const wert = a[k];
	const leer = !wert || wert === 'none';
	const p = palette(eigen.vorlage);
	const selbst = geaendert(eigen).includes(k);
	return `<div class="fb-feld${selbst ? ' eigen' : ''}" data-fb="${k}">
<label class="fb-farbe" title="${name} färben"><input type="color" value="${hex(wert)}" data-fb-in="${k}" aria-label="${name}"><span style="background:${leer ? 'transparent' : wert}" class="${leer ? 'leer' : ''}"></span></label>
<span class="fb-name"><b>${name}</b><small>${selbst ? 'eigene Farbe' : p ? 'aus der Vorlage' : leer ? 'im Stil aus' : satz}</small></span>
${selbst ? `<button type="button" class="fb-zurueck" data-fb-weg="${k}" title="${p ? 'Farbe der Vorlage' : 'Farbe des Stils'}">Zurück</button>` : ''}
</div>`;
}

/** Inhalt neu aufbauen (nur, wenn sich etwas geändert hat und gerade nicht im Farbwähler gezogen wird) */
export function farbenSync() {
	const box = document.getElementById('fbBox');
	const S = app.S;
	if (!box || !S) return;
	const aktiv = document.activeElement;
	if (aktiv && box.contains(aktiv) && aktiv.matches('input[type=color]')) return;
	const st = liveStil(S.karte && S.karte.stil);
	const eigen = (S.karte && S.karte.farben) || {};
	const a = aktuell();
	const land = st.art !== 'gezeichnet';
	const html = `<p class="ns-satz">Wähle eine Farbvorlage oder färbe jede Ebene einzeln – die Karte ändert sich sofort.</p>
<div class="lab">Farbvorlagen</div>
<div class="fb-vorlagen" role="radiogroup" aria-label="Farbvorlagen">${PALETTEN.map((p) => `<button type="button" role="radio" aria-checked="${eigen.vorlage === p.id}" class="${eigen.vorlage === p.id ? 'on' : ''}" data-fb-vorlage="${p.id}" title="${p.name}">${rund(p)}<small>${p.name}</small></button>`).join('')}</div>
${
	land
		? `<p class="fb-hinweis">„${st.name}“ ist eine fertige Landkarte – ihre Farben sind fest. Eine Farbvorlage oben macht daraus eine gezeichnete Karte, die du frei färben kannst.</p>`
		: `<div class="lab">Karte</div><div class="fb-felder">${KARTE.map((f) => feld(f, a, eigen)).join('')}</div>`
}
<div class="lab">Poster</div><div class="fb-felder">${POSTER.map((f) => feld(f, a, eigen)).join('')}</div>
${Object.keys(eigen).length ? `<button type="button" class="fb-alle" data-fb-alle>${eigen.vorlage ? 'Vorlage entfernen – Farben des Stils' : 'Alle Farben des Stils wiederherstellen'}</button>` : ''}`;
	if (box.dataset.html !== html) {
		box.dataset.html = html;
		box.innerHTML = html;
	}
}

/** Kurzinfo für den Kopf der Zeile */
export function farbenInfo() {
	const S = app.S;
	const eigen = (S.karte && S.karte.farben) || {};
	const p = palette(eigen.vorlage);
	if (p) return 'Vorlage ' + p.name + (geaendert(eigen).length ? ' · angepasst' : '');
	if (Object.keys(eigen).length) return 'eigene Farben';
	return 'Farben von „' + liveStil(S.karte && S.karte.stil).name + '“';
}

/** Ziehen im Farbwähler: höchstens einmal je Bild neu zeichnen */
let laeuft = 0;
/** @type {Record<string,string>} */
let wartet = {};

/** Einmal beim Start: Kasten anlegen (zieht später in die Zeile „Farben“ um) und Bedienung verbinden */
export function initFarbenNeu() {
	const nach = document.getElementById('nsBox');
	if (!nach || document.getElementById('fbBox')) return;
	const box = document.createElement('div');
	box.id = 'fbBox';
	box.className = 'neu-stil fb-box';
	nach.after(box);

	box.addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const S = app.S;
		if (!S) return;
		const v = /** @type {HTMLElement|null} */ (t.closest('[data-fb-vorlage]'));
		if (v) {
			const p = palette(v.dataset.fbVorlage);
			if (!p) return;
			change(() => {
				// Vorlagen bauen auf dem Stadtplan auf (alle Ebenen, klare Linien)
				if (liveStil(S.karte && S.karte.stil).id !== 'stadtplan') stilSetzen(S, 'stadtplan');
				const { id, name, ...f } = p;
				void name;
				farbenSetzen(S, { ...f, vorlage: id }, { ersetzen: true });
			});
			return farbenSync();
		}
		const weg = /** @type {HTMLElement|null} */ (t.closest('[data-fb-weg]'));
		if (weg) {
			const k = /** @type {string} */ (weg.dataset.fbWeg);
			const p = /** @type {any} */ (palette(S.karte && S.karte.farben && S.karte.farben.vorlage));
			change(() => farbenSetzen(S, { [k]: p ? p[k] : null }));
			return farbenSync();
		}
		if (t.closest('[data-fb-alle]')) {
			change(() => farbenSetzen(S, null));
			return farbenSync();
		}
	});
	box.addEventListener('input', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		const k = t.dataset.fbIn;
		if (!k || !app.S) return;
		begin();
		wartet[k] = t.value;
		const sp = /** @type {HTMLElement|null} */ (t.nextElementSibling);
		if (sp) {
			sp.style.background = t.value;
			sp.classList.remove('leer');
		}
		if (laeuft) return;
		laeuft = requestAnimationFrame(() => {
			laeuft = 0;
			const neu = wartet;
			wartet = {};
			farbenSetzen(app.S, neu);
			render();
		});
	});
	box.addEventListener('change', (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		if (!t.dataset.fbIn || !app.S) return;
		if (laeuft) {
			cancelAnimationFrame(laeuft);
			laeuft = 0;
		}
		farbenSetzen(app.S, { ...wartet, [t.dataset.fbIn]: t.value });
		wartet = {};
		commit();
		render();
		// Farbwähler schließt → Felder neu (Knopf „Zurück“ erscheint)
		t.blur();
		farbenSync();
	});
}

// für Tests
if (typeof window !== 'undefined')
	/** @type {any} */ (window).__farben = (/** @type {any} */ f) => {
		change(() => farbenSetzen(app.S, f));
		farbenSync();
	};
