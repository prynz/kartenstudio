// Geführter Ablauf („Assistent“): Ort → Ausschnitt → Stil → Design → Text → Fertig.
// Es ist immer nur ein Schritt sichtbar. Alle Detailregler aus dem Prototyp
// bleiben unter „Erweiterte Einstellungen“ erreichbar.
import { geo, aktuelleForm } from './zeichnen.js';
import { sheetZeigen, sheetOffen } from './sheet.js';
import { asset } from '$app/paths';
import { app as appUntyped } from './app.js';
import { karteSchwer, render } from './zeichnen.js';
import { begin, change, clampView, commit } from './zustand.js';
import { openSec } from './seitenleiste.js';
import { setTool, sliderToZ, zToSlider } from './bedienung.js';
import { STRASSEN, extZmin } from './zustand.js';
import { PRESETS as PRESETS_UNTYPED } from '../themen/vorlagen.js';
import { DESIGNS, applyDesign } from '../themen/designs.js';
import { attachSearch } from '../karte/suche.js';
import { pickPlace } from '../karte/ortswahl-start.js';
import { initStilNeu, syncStilNeu } from './stil-neu.js';
import { initFarbenNeu } from './farben-neu.js';
import { initGebietNeu } from './gebiet-neu.js';
import { initKarte2Neu } from './karte2-neu.js';
import { initZierNeu } from './zier-neu.js';
import { initFotoNeu } from './foto-neu.js';
import { initTextLayout, syncTextLayout } from './textlayout.js';
import { initMotivNeu, syncMotivNeu } from './motiv-neu.js';
import { motivSetzen } from './motiv.js';
import { ladeSternbilder, sternbildInfo, STERNZEICHEN } from '../themen/sternbild.js';
import { SORTIMENT, RAHMEN, LAENDER, hatGroesse, standardGroesse, preisNeu, steuerHinweis, lieferText, euro, setPreis, setRabattText } from '../shop/katalog.js';
import { openPicker } from '../karte/ortswahl.js';
import { EASE, reducedMotion } from './animation.js';
import { revealSection } from './sheet.js';
import { FRAMES, PRODUCTS, ROOMS, SHIRTS, WALLS, product, renderMockup, scheduleMockup } from './mockup.js';
import { msg, zoom } from './ansicht.js';
import { SIZES, fitPrint, paper, paperOrFree, quality, exportDpi } from './druck.js';
import { shareLink } from './entwurf.js';
import { ANLAESSE } from '../themen/anlaesse.js';
import { multiOn } from './mehrere.js';
import { beispielNachLaden } from '../beispiele/galerie.js';
import { liveAn, hausWahlSetzen, stilSetzen } from './neu.js';
import { liveStil } from '../karte/live-stile.js';
import { initWandFoto, initWandFotoUi, syncWandFoto } from './wandfoto.js';
import { setAn, setWahl } from './himmelset.js';
import { orteAuswahl, orteKandidaten, ORTE_MAX } from './orteset.js';
import { fehlendeBilder } from './meine.js';
import { meinStandort } from '../karte/suche.js';
import { defView } from './zustand.js';
import { initRoute, syncRoute } from './route.js';
import { preis, lieferung } from '../shop/preise.js';
import { initGift } from '../shop/geschenk.js';
import { loadSky } from '../themen/himmel.js';
import { viewCenterLL } from './seitenleiste.js';
import { esc } from './basis.js';
import { saveDraftSoon } from './entwurf.js';
import { ebenenZeigen, ebenenVerbergen, ebenenSchritt, ebenenSchrittVon, ebenenSync } from './ebenen.js';

// Der übernommene Zustand ist noch untypisiert (siehe @ts-nocheck in den Prototyp-Modulen).
/** @type {any} */
const app = appUntyped;
/** @type {Record<string, any>} */
const PRESETS = PRESETS_UNTYPED;
/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Vier Schritte; jeder zeigt einen oder zwei Bereiche (Panes) untereinander */
export const STEPS = ['ort', 'stil', 'design', 'text', 'extras', 'fertig'];
/** @type {Record<string,string[]>} */
const GRUPPE = { ort: ['ort', 'ausschnitt'], stil: ['stil'], design: ['design'], text: ['text'], extras: ['extras'], fertig: ['produkt', 'fertig'] };
/** Alter Bereichsname → Schritt (für Links, Chat-Knöpfe, gespeicherte Entwürfe) @param {string} n */
export const schrittVon = (n) => (n === 'gestalten' ? 'stil' : GRUPPE[n] ? n : Object.keys(GRUPPE).find((g) => GRUPPE[g].includes(n)) || '');
/** @type {Record<string,string>} */
const LABEL = { ort: 'Ort', stil: 'Stil', design: 'Design', text: 'Text', extras: 'Extras', fertig: 'Fertig' };
/** Ein Satz je Bereich: was man hier tut */
/** @type {Record<string,string>} */
const SATZ = {
	ort: 'Ort suchen und festlegen, welcher Ausschnitt aufs Poster kommt.',
	stil: 'Die Farben deiner Karte – einfach einen Look antippen.',
	design: 'Der Aufbau: Rahmen, Form und wo der Text steht. Die Farben bleiben.',
	text: 'Titel, Untertitel, Schrift und eine persönliche Widmung.',
	extras: 'Herzen und Pins, Effekte und 3D – alles freiwillig.',
	fertig: 'Produkt und Größe wählen, herunterladen oder teilen.'
};
/** Welcher Abschnitt der erweiterten Einstellungen passt zu welchem Schritt */
/** @type {Record<string,string>} */
const ADV_FOR = { ort: 'ausschnitt', stil: 'stil', design: 'rahmen', text: 'text', extras: 'elemente', fertig: 'farben' };

let step = 'stil';
let advOpen = false;

const wizOn = () => !advOpen;
/** @param {string} sel */
const all = (sel) => /** @type {HTMLElement[]} */ ([...document.querySelectorAll(sel)]);

/**
 * Zu einem Schritt wechseln.
 * @param {string} ziel Schritt oder Bereich (z. B. „design“)
 * @param {boolean} [animate]
 */
export function goStep(ziel, animate = true) {
	// Neuer Editor: auch Zeilen der Ebenen-Liste (z. B. „title“, „route“) sind Ziele
	let next = schrittVon(ziel) || ebenenSchrittVon(ziel);
	if (!next) return;
	// Neuer Editor: ausgeblendete Bereiche (Stil, Design, Extras) → zum ersten Bereich
	if (!STEPS.includes(next)) next = STEPS[0];
	const dir = STEPS.indexOf(next) - STEPS.indexOf(step);
	step = next;
	app.wizStep = next;
	// „Haus antippen“ gilt nur im Bereich Markieren
	// (Werkzeuge am Poster bleiben beim Bereichswechsel aktiv – die Leiste zeigt, welches gewählt ist)
	saveDraftSoon();
	besuchen(next);
	all('.wz-pane').forEach((p) => p.classList.toggle('on', GRUPPE[next].includes(/** @type {string} */ (p.dataset.step))));
	const idx = STEPS.indexOf(next);
	all('#wzSteps button[data-step]').forEach((b, i) => {
		b.classList.toggle('on', i === idx);

		b.setAttribute('aria-current', i === idx ? 'step' : 'false');
	});
	/** @type {HTMLButtonElement} */ ($('wzBack')).disabled = idx === 0;
	$('wzKopfNr').textContent = `Schritt ${idx + 1} von ${STEPS.length}`;
	$('wzKopfT').textContent = LABEL[next];
	$('wzKopfD').textContent = SATZ[next];
	const letzter = idx === STEPS.length - 1;
	$('wiz').classList.toggle('wz-last', letzter);
	$('wzNextLabel').textContent = letzter ? 'Herunterladen' : LABEL[STEPS[idx + 1]];
	requestAnimationFrame(() => markierung());
	if (!letzter) $('wzNextSmall').textContent = 'Weiter';
	else fertigKnopf();
	const pane = document.querySelector(`.wz-pane[data-step="${GRUPPE[next][0]}"]`);
	// Weicher Übergang: Kopf und Abschnitte gleiten nacheinander herein (nur transform/opacity → flüssig)
	if (animate && dir && pane && !reducedMotion()) {
		[$('wzKopf'), ...all('.wz-pane.on')].forEach((el, i) =>
			el.animate(
				[
					{ opacity: 0, transform: 'translateY(10px)' },
					{ opacity: 1, transform: 'none' }
				],
				{ duration: 240, delay: Math.min(i, 3) * 40, easing: EASE, fill: 'backwards' }
			)
		);
	}
	const side = $('side');
	// Bereich weiter unten im Schritt angefragt (z. B. „Design“) → dorthin scrollen, sonst nach oben
	if (next === 'fertig') fertigReiter(ziel === 'produkt' ? 'produkt' : $('wiz').dataset.fz || 'produkt');
	const unten = next !== 'fertig' && ziel !== next && GRUPPE[next].indexOf(ziel) > 0 ? /** @type {HTMLElement|null} */ (document.querySelector(`.wz-pane[data-step="${ziel}"]`)) : null;
	if (unten) requestAnimationFrame(() => unten.scrollIntoView({ block: 'start', behavior: reducedMotion() || !animate ? 'auto' : 'smooth' }));
	else {
		if (side) side.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
		document.querySelector('.wz-panes')?.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
	}
	setMockup(next === 'fertig' && !advOpen);
	// Eine Ebenen-Liste statt einzelner Bereiche; nur „Fertig“ ist ein eigener Schritt
	if (next === 'fertig') ebenenVerbergen();
	else ebenenZeigen(ziel, animate);
	neuKopf(next === 'fertig');
	syncWizard();
}

/** Kopf und Fußleiste im neuen Editor: „Dein Poster“ (Liste) bzw. „Fertig“ @param {boolean} fertig */
function neuKopf(fertig) {
	// Im Bereich „Fertig“ gibt es Reiter + großen Knopf zum Herunterladen → Kopf-Knopf dann ausblenden (CSS)
	document.body.classList.toggle('im-fertig', fertig);
	$('wzKopfNr').textContent = fertig ? 'Zum Schluss' : 'Gestalten';
	$('wzKopfT').textContent = fertig ? 'Fertig' : 'Dein Poster';
	$('wzKopfD').textContent = fertig ? SATZ.fertig : 'Tippe eine Ebene an, um sie zu bearbeiten. Das Auge blendet sie aus.';
	/** @type {HTMLButtonElement} */ ($('wzBack')).disabled = !fertig;
	let z = /** @type {HTMLElement|null} */ (document.getElementById('ebZurueck'));
	if (!z) {
		const k = document.createElement('button');
		k.type = 'button';
		k.id = 'ebZurueck';
		k.className = 'eb-zurueck';
		z = k;
		z.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Zurück zum Gestalten';
		z.onclick = () => goStep(ebenenSchritt());
		$('wzKopf').firstElementChild?.prepend(z);
	}
	z.hidden = !fertig;
	if (!fertig) {
		$('wiz').classList.remove('wz-last');
		$('wzNextSmall').textContent = 'Fertig';
		$('wzNextLabel').textContent = 'Produkt & Größe';
	}
}

/** Reiter im Bereich „Fertig“: Produkt · Herunterladen · Teilen @param {string} t */
export function fertigReiter(t) {
	$('wiz').dataset.fz = t;
	all('#fertigTabs button').forEach((b) => {
		b.classList.toggle('on', b.dataset.t === t);
		b.setAttribute('aria-selected', String(b.dataset.t === t));
	});
	const box = document.querySelector(`[data-fsub="${t}"]`);
	if (box && !reducedMotion()) box.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
	fertigKnopf();
}
/** Großer Knopf unten im Bereich „Fertig“: führt der Reihe nach Produkt → Herunterladen → Teilen */
function fertigKnopf() {
	if (step !== 'fertig') return;
	const t = $('wiz').dataset.fz || 'produkt';
	$('wzNextSmall').textContent = t === 'produkt' ? 'Weiter' : t === 'laden' ? 'Zum Schluss' : 'Fertig';
	$('wzNextLabel').textContent = t === 'produkt' ? 'Herunterladen' : t === 'laden' ? 'Teilen' : 'Zum Poster';
}

/** Produktauswahl ändern (mit Rückgängig). @param {Record<string, any>} patch */
function setProduct(patch) {
	change(() => {
		const S = app.S;
		S.product = { ...product(S), ...patch };
		// Druckprodukte gibt es nur in festen Größen (wie beim Druckdienst)
		{
			const t = S.product.type;
			if (!SORTIMENT[t]) S.product.type = 'gerahmt';
			// Metallic-Folie braucht einen Folien-Stil (dort steht, was glänzt)
			if (S.product.type === 'folie' && !liveStil(S.karte && S.karte.stil).folie) {
				stilSetzen(S, 'folieNacht');
				msg('Metallic-Folie: Stil „Folie Nachtblau“ gewählt – weitere Folien-Stile findest du hier und unter Kartenstil.', 'ok');
			}
			if (!RAHMEN[/** @type {keyof typeof RAHMEN} */ (S.product.frame)]) S.product.frame = 'schwarz';
			if (!S.print || !hatGroesse(S.product.type, S.print.k)) {
				S.print = { k: standardGroesse(S.product.type), q: !!(S.print && S.print.q) };
				fitPrint(S);
				clampView(S.view);
			}
		}
	});
}

/** Mockup-Ansicht im Vorschaubereich ein-/ausblenden. @param {boolean} on */
function setMockup(on) {
	const was = document.body.classList.contains('mk-on');
	document.body.classList.toggle('mk-on', on);
	if (on && !was) {
		renderMockup();
		const m = document.getElementById('mockup');
		if (m && !reducedMotion()) m.animate([{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
	}
	if (on !== was) zoom();
}

/** Auswahlzustand der Produkt-Bedienelemente abgleichen */
function syncProduct() {
	const P = product(app.S);
	all('#wzProd button').forEach((b) => b.classList.toggle('on', b.dataset.t === P.type));
	all('.mk-swatch').forEach((b) => b.classList.toggle('on', P[/** @type {string} */ (b.dataset.key)] === b.dataset.k));
	all('.mk-opt').forEach((o) => o.classList.toggle('hidden', !(o.dataset.for || '').split(' ').includes(P.type)));
	/** @type {HTMLInputElement} */ ($('mkMat')).checked = !!P.mat;
	/** @type {HTMLInputElement} */ ($('mkModel')).checked = !!P.model;
	/** @type {HTMLInputElement} */ ($('mkSet')).checked = !!P.set;
	/** @type {HTMLElement} */ ($('mkMat').closest('label')).classList.toggle('hidden', P.type !== 'gerahmt');
	{
		// Größen: nur die, die es für dieses Produkt gibt (kein „Frei“)
		all('#wzProd button').forEach((b) => b.classList.toggle('hidden', !SORTIMENT[/** @type {string} */ (b.dataset.t)]));
		all('[data-sizes] button').forEach((b) => b.classList.toggle('hidden', !hatGroesse(P.type, /** @type {string} */ (b.dataset.k))));
		all('#mkFrameSw .mk-swatch').forEach((b) => b.classList.toggle('hidden', !(/** @type {string} */ (b.dataset.k) in RAHMEN)));
		$('wzFree').classList.add('hidden');
		const pr = preisNeu(P, app.S.print);
		// 2er-Set: zwei Poster gleicher Art und Größe
		const zwei = setAn() && P.type !== 'download';
		const w = setWahl();
		/** @type {HTMLInputElement} */ ($('set2An')).checked = !!w.an;
		$('set2Felder').hidden = !w.an;
		const da = /** @type {HTMLInputElement} */ ($('set2Datum')),
			zt = /** @type {HTMLInputElement} */ ($('set2Zeit'));
		if (document.activeElement !== da) da.value = w.date;
		if (document.activeElement !== zt) zt.value = `${String(Math.floor(w.min / 60)).padStart(2, '0')}:${String(w.min % 60).padStart(2, '0')}`;
		// Set „Unsere Orte“: weitere eigene Entwürfe
		const orte = P.type !== 'download' ? orteAuswahl() : [];
		const os = app.S.ortSet || {};
		/** @type {HTMLInputElement} */ ($('osAn')).checked = !!os.an;
		$('osWahl').hidden = !os.an;
		if (os.an) {
			const kand = orteKandidaten();
			const ids = Array.isArray(os.ids) ? os.ids : [];
			const html = kand.length
				? `<p class="wz-hint">Wähle bis zu ${ORTE_MAX} weitere Poster aus „Meine Poster“ – sie werden im gleichen Produkt und Format bestellt.</p><div class="os-karten">${kand
						.map((e) => `<button type="button" class="os-karte${ids.includes(e.id) ? ' on' : ''}" data-os="${esc(e.id)}" aria-pressed="${ids.includes(e.id)}">${e.bild ? `<img src="${e.bild}" alt="">` : `<span class="os-platz" style="background:${esc(e.farbe || '#fff')}"></span>`}<b>${esc(e.name)}</b></button>`)
						.join('')}</div>`
				: '<p class="wz-hint">Gestalte zuerst weitere Orte (z. B. über „Meine Poster › Neues Poster“) – sie erscheinen dann hier.</p>';
			if ($('osWahl').dataset.h !== html) {
				$('osWahl').innerHTML = html;
				$('osWahl').dataset.h = html;
			}
			if (kand.some((e) => !e.bild)) fehlendeBilder(() => render());
		}
		const n = zwei ? 2 : 1 + orte.length;
		const gesamt = n > 1 ? euro(setPreis(pr.preis) * n) : pr.text;
		$('priceVal').textContent = gesamt;
		$('priceSteuer').textContent = steuerHinweis();
		$('priceDet').textContent = [...(n > 1 ? [`${n} Poster je ${euro(setPreis(pr.preis))} statt ${pr.text} (Set ${setRabattText()})`] : []), ...pr.details].join(' · ');
		$('orderLabel').textContent = `Bestellen · ${gesamt}`;
		// Noch nicht bestellbare Produkte (Metallic-Folie): ansehen ja, bestellen bald
		{
			const ob = /** @type {HTMLButtonElement|null} */ (document.querySelector('.wz-order'));
			const bald = !!(/** @type {any} */ (SORTIMENT)[P.type] && /** @type {any} */ (SORTIMENT)[P.type].bald);
			if (ob && ob.onclick) {
				ob.disabled = bald;
				const sm = ob.querySelector('small');
				if (sm) sm.textContent = bald ? 'Bald verfügbar' : 'In den Warenkorb';
			}
		}
		$('priceShip').textContent = P.type === 'download' ? 'Kein Versand nötig · ' + lieferText('download') : `Versand nach Deutschland kostenlos, Österreich ${euro(LAENDER.at.versand)} · ${lieferText(P.type)}`;
		return;
	}
	const pr = preis(P, app.S.print);
	$('priceVal').textContent = pr.text;
	$('priceDet').textContent = pr.details.join(' · ');
	$('orderLabel').textContent = `Bestellen · ${pr.text}`;
	$('priceShip').textContent = P.type === 'download' ? 'Kein Versand nötig · ' + lieferung('download') : `Versand in Deutschland kostenlos · ${lieferung(P.type)}`;
}

/** Assistent ↔ erweiterte Einstellungen umschalten. @param {boolean} on */
function showAdvanced(on) {
	advOpen = on;
	setMockup(!on && step === 'fertig');
	$('wiz').classList.toggle('hidden', on);
	$('adv').classList.toggle('hidden', !on);
	document.body.classList.toggle('wiz-on', !on);
	// Im Assistenten lässt sich die Karte direkt im Poster verschieben; Auswählen gibt es in den erweiterten Einstellungen
	setTool(on ? 'sel' : 'move');
	if (on) {
		sheetZeigen(true);
		openSec(ADV_FOR[step] || 'stil');
		$('side').scrollTo({ top: 0 });
	}
	const box = on ? $('adv') : $('wiz');
	if (!reducedMotion()) box.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
	if (app.DATA) render();
}

/* ---------- Vorschaubilder ----------
   Stile und Designs zeigen feste Beispielbilder (static/vorschau/…, erzeugt mit tests/vorschaubilder.mjs).
   Früher wurden sie für jeden Ort live gezeichnet – bei Städten kostete das Sekunden und bremste die Menüs. */
/** @param {'stil'|'design'} art @param {string} k */
export const vorschauBild = (art, k) => asset(/** @type {any} */ (`vorschau/${art}/${k}.webp`));

/* ---------- Anzeige mit dem Zustand abgleichen ---------- */
/** Bereich „Ort“: Zoom, Umfang, Kartendetails, Ortsnamen, Ausrichtung */
function syncOrt() {
	const S = app.S;
	if (!app.DATA) return;
	const zr = /** @type {HTMLInputElement} */ ($('wzZoomR'));
	if (document.activeElement !== zr) zr.value = String(zToSlider(S.view));
	const z = S.view.z,
		zw = extZmin(S.view);
	const umf = Math.abs(z - 1.7) < 0.02 ? 'kern' : Math.abs(z - 1) < 0.02 ? 'ort' : Math.abs(z - (app.DATA.src === 'live' ? 0.55 : zw)) < 0.02 ? 'weit' : '';
	all('#wzUmfang button').forEach((b) => b.classList.toggle('on', b.dataset.z === umf));
	const karte = !S.motif || S.motif === 'karte';
	$('oaDetails').classList.toggle('hidden', !karte || multiOn());
	const H = S.cls.haus && S.cls.haus.h,
		R = S.cls.haupt && S.cls.haupt.h && S.cls.neben && S.cls.neben.h;
	const zg = !H && !R ? 'alle' : H && !R ? 'strassen' : !H && R ? 'haeuser' : '';
	all('#wzZeig button').forEach((b) => b.classList.toggle('on', b.dataset.zg === zg));
	$('wzZeig').classList.toggle('hidden', S.mode === 'std' && !liveAn());
	const ln = (S.karte && S.karte.linien) || 'normal';
	all('#wzLinien button').forEach((b) => {
		b.classList.toggle('on', b.dataset.ln === ln);
		b.setAttribute('aria-checked', String(b.dataset.ln === ln));
	});
	const on = /** @type {HTMLInputElement} */ ($('wzOrtsnamen'));
	on.checked = S.mode === 'std' ? !!S.labels : !!S.ortsnamen;
	const keine = S.mode !== 'std' && !(app.DATA.orte && app.DATA.orte.length);
	on.disabled = keine;
	/** @type {HTMLElement} */ (on.closest('label')).classList.toggle('dis', keine);
	$('wzOrtsnamenInfo').textContent = keine ? '– für diesen Ausschnitt keine vorhanden' : '';
	const fest = !!(S.design && /** @type {any} */ (DESIGNS)[S.design] && /** @type {any} */ (DESIGNS)[S.design].aspect);
	const g = geo(),
		r = g.H / g.W;
	const o = r > 1.02 ? 'hoch' : r < 0.98 ? 'quer' : 'quadrat';
	all('#wzAusr button').forEach((b) => {
		b.classList.toggle('on', b.dataset.o === o);
		/** @type {HTMLButtonElement} */ (b).disabled = fest;
	});
	$('wzAusrInfo').classList.toggle('hidden', !fest);
	// Größen passend zur Ausrichtung (Rechteck/Quadrat) und in der richtigen Lage beschriften
	{
		const q = !!(S.print && S.print.q);
		all('.oa-groessen button').forEach((b) => {
			const z = /** @type {any} */ (SIZES)[/** @type {string} */ (b.dataset.k)];
			if (!z) return;
			const quad = z.w === z.h;
			b.classList.toggle('andere-form', quad !== (o === 'quadrat'));
			const t = quad || !q ? z.name : /^A/.test(z.name) ? z.name + ' quer' : `${z.h} × ${z.w}`;
			if (b.textContent !== t) b.textContent = t;
		});
	}
}
/** @type {string|undefined} */
let motivVorher;
export function syncWizard() {
	const S = app.S;
	if (!S) return;
	{
		syncStilNeu();
		syncTextLayout();
		syncMotivNeu();
		ebenenSync();
		// andere Bereiche sichtbar (Sternzeichen ohne Ort) → Kerbe neu ausrichten
		if (S.motif !== motivVorher) {
			motivVorher = S.motif;
			requestAnimationFrame(() => markierung());
		}
	}
	const t = /** @type {HTMLInputElement} */ ($('wzTitle')),
		u = /** @type {HTMLInputElement} */ ($('wzSub'));
	if (document.activeElement !== t) t.value = S.title.text;
	if (document.activeElement !== u) u.value = S.sub.text;
	/** @type {HTMLInputElement} */ ($('wzCoords')).checked = !!(S.lay && S.lay.coords);
	if (app.DATA) {
		$('wzPlace').textContent = app.DATA.place || 'Mein Ort';
		$('wzPlaceInfo').textContent = app.DATA.region || '';
	}
	syncOrt();
	const pr = S.print;
	all('[data-sizes] button').forEach((b) => b.classList.toggle('on', pr ? b.dataset.k === pr.k : b.dataset.k === 'frei'));
	all('[data-quer]').forEach((q) => {
		const i = /** @type {HTMLInputElement} */ (q);
		i.checked = !!(pr && pr.q);
		i.disabled = !pr || /** @type {any} */ (SIZES)[pr.k].w === /** @type {any} */ (SIZES)[pr.k].h;
		/** @type {HTMLElement} */ (i.closest('label')).classList.toggle('dis', i.disabled);
	});
	$('wzFree').classList.toggle('hidden', !!pr);
	const n = /** @type {HTMLInputElement} */ ($('wzNote'));
	if (document.activeElement !== n) n.value = (S.note && S.note.text) || '';
	syncPins();
	syncRoute();
	all('[data-occ] button').forEach((b) => b.classList.toggle('on', b.dataset.k === S.occasion));
	if (step === 'fertig') {
		syncFinish();
		scheduleMockup();
		syncWandFoto();
	}
	syncProduct();
}

/* ---------- Sanfte Führung: welche Bereiche wurden schon angesehen? ---------- */
const BESUCHT_KEY = 'kartenstudio.besucht.v1';
/** @type {Set<string>} */
let besucht = new Set();
let besuchtOrt = '';
/** Angesehene Bereiche je Ort laden (beim Wechsel des Orts) */
function besuchtLaden() {
	const ort = (app.DATA && app.DATA.place) || '';
	if (ort === besuchtOrt) return;
	besuchtOrt = ort;
	try {
		const alle = JSON.parse(localStorage.getItem(BESUCHT_KEY) || '{}');
		besucht = new Set(Array.isArray(alle[ort]) ? alle[ort] : []);
	} catch (e) {
		besucht = new Set();
	}
}
/** @param {string} s */
function besuchen(s) {
	besuchtLaden();
	if (!besucht.has(s)) {
		besucht.add(s);
		try {
			const alle = JSON.parse(localStorage.getItem(BESUCHT_KEY) || '{}');
			alle[besuchtOrt] = [...besucht];
			// höchstens 30 Orte merken
			const k = Object.keys(alle);
			if (k.length > 30) delete alle[k[0]];
			localStorage.setItem(BESUCHT_KEY, JSON.stringify(alle));
		} catch (e) {}
	}
	fortschritt();
}
/** Ring um „Fertig“ füllen und den nächsten offenen Bereich mit einem Punkt zeigen */
function fortschritt() {
	const wege = STEPS.filter((s) => s !== 'fertig');
	const n = wege.filter((s) => besucht.has(s)).length;
	const ring = document.getElementById('wzRing');
	if (ring) ring.setAttribute('stroke-dasharray', `${Math.round((n / wege.length) * 100)} 100`);
	const f = /** @type {HTMLElement|null} */ (document.querySelector('#wzSteps .wz-fertig'));
	if (f) f.dataset.tip = n < wege.length ? `Fertig · ${n} von ${wege.length} angesehen` : 'Fertig · alles angesehen';
	const naechst = wege.find((s) => !besucht.has(s));
	all('#wzSteps button[data-step]').forEach((b) => b.classList.toggle('naechst', b.dataset.step === naechst && b.dataset.step !== step));
}

/** Nach dem Laden eines Orts: im Assistenten beim Stil weitermachen. */
export function wizardAfterLoad() {
	besuchtLaden();
	// Ort ist mit der Suche schon gewählt
	besuchen('ort');
	besuchen(step);
	// Neuer Ort: Himmel über dem neuen Ort berechnen
	if (app.S && app.S.sky) {
		const [lon, lat] = viewCenterLL();
		app.S.sky = { ...app.S.sky, lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
	}
	setTool(advOpen ? 'sel' : 'move');
	// Anlass vor der Suche gewählt → jetzt anwenden und direkt zum Text (Datum eintragen)
	if (app.occasionPending) {
		app.beispielPending = '';
		const k = app.occasionPending;
		app.occasionPending = '';
		applyOccasion(k, false);
		{
			// Neues Zuhause: direkt „Haus antippen“, sonst zur Widmung (Datum ergänzen)
			const N = ANLAESSE[k].neu;
			if (N.haus) {
				goStep('extras', false);
				hausWahlSetzen(true);
				syncPins();
			} else goStep(N.note ? 'text' : N.pin ? 'extras' : 'stil', false);
		}
		return;
	}
	// Beispiel aus der Galerie geöffnet → dessen Look anwenden
	if (beispielNachLaden()) return;
	// Auf der Startseite gewählt (Navigation „Gestalten“): 2er-Set mit Sternenhimmel bzw. eigene Wand → direkt zu „Fertig“
	if (app.setPending) {
		const was = String(app.setPending);
		app.setPending = '';
		// Sternenhimmel über dem gesuchten Ort bzw. ein Sternzeichen (Startseite) → Motiv setzen, Bereich Stil
		if (was === 'sterne' || was.startsWith('sternbild')) {
			const id = was.split(':')[1] || '';
			(was === 'sterne' ? loadSky() : ladeSternbilder()).then(() => {
				change(() => motivSetzen(app.S, was === 'sterne' ? 'sterne' : 'sternbild', { id }));
				if (!advOpen) goStep('stil', false);
				// Rückmeldung passend zum Motiv (statt der allgemeinen Karten-Meldung)
				if (was === 'sterne') msg(`Sternenhimmel über ${app.DATA.place || 'deinem Ort'} – wähle jetzt Datum und Uhrzeit`, 'ok');
				else {
					const I = sternbildInfo(app.S.sternbild.id);
					const art = STERNZEICHEN.some((z) => z.id === I.id) ? 'Sternzeichen' : 'Sternbild';
					msg(`${art} „${I.name}“ – Farbe und Text kannst du jetzt anpassen`, 'ok');
				}
			});
			return;
		}
		if (was === 'himmel') change(() => (app.S.set2 = { ...setWahl(), an: true }));
		if (was === 'leinwand') setProduct({ type: 'leinwand' });
		if (!advOpen) {
			goStep('fertig', false);
			fertigReiter('produkt');
		}
		return;
	}
	// Kartenstil auf der Startseite vorgemerkt (Chips „Kartenstile“) → jetzt anwenden
	if (app.stilPending) {
		const id = app.stilPending;
		app.stilPending = '';
		change(() => stilSetzen(app.S, id));
		if (!advOpen) goStep('stil', false);
		return;
	}
	// Wer gerade am Ausschnitt arbeitet (z. B. „Größere Gegend laden“), bleibt dort
	const bleib = app.bleibAusschnitt;
	app.bleibAusschnitt = false;
	const naechster = app.nachLadenSchritt;
	app.nachLadenSchritt = '';
	if (!advOpen) goStep(naechster || (bleib ? 'ausschnitt' : 'stil'), false);
}

/**
 * Anlass-Vorlage anwenden: Stil, Design, Markierung in der Mitte, Widmung.
 * @param {string} k @param {boolean} [anim]
 */
export function applyOccasion(k, anim = true) {
	const A = ANLAESSE[k];
	if (!A || !app.S) return;
	const N = A.neu;
	const lauf = () =>
		change(() => {
			const S = app.S;
			stilSetzen(S, N.stil);
			S.note = { on: !!N.note, text: N.note, auto: false };
			S.pins = N.pin ? [{ i: N.pin, x: +S.view.cx.toFixed(2), y: +S.view.cy.toFixed(2), ...(N.label ? { label: N.label } : {}) }] : [];
			S.pinColor = N.pinColor;
			S.pinText = 'karte';
			S.occasion = k;
		});
	anim ? smooth(lauf) : lauf();
	syncOccasion();
	msg(N.pin ? `Vorlage „${A.name}“ – Markierung im Poster an die richtige Stelle ziehen` : N.note ? `Vorlage „${A.name}“ – Tipp: Datum in der Widmung ergänzen` : `Vorlage „${A.name}“ angewendet`, 'ok');
}

/** Auswahlzustand der Anlass-Knöpfe (Startseite + Assistent) */
function syncOccasion() {
	const cur = app.DATA ? app.S && app.S.occasion : app.occasionPending;
	all('[data-occ] button').forEach((b) => b.classList.toggle('on', b.dataset.k === cur));
	const A = ANLAESSE[app.occasionPending || ''];
	const lq = /** @type {HTMLInputElement|null} */ (document.getElementById('lq'));
	if (lq) lq.placeholder = A ? A.ask : 'Ort, Adresse oder Land';
}

/**
 * Wird aufgerufen, wenn im Poster etwas angeklickt wurde, das einen Abschnitt öffnen will.
 * Im Assistenten: Text → Schritt „Text“, alles andere → erweiterte Einstellungen.
 * @param {string} name
 */
export function wizardOpenSec(name) {
	if (!wizOn()) return false;
	if (name === 'text') {
		goStep('text');
		return true;
	}
	showAdvanced(true);
	return false;
}

/**
 * Design auf den Zustand anwenden. Formen wie Kreis/Herz brauchen ein festes
 * Seitenverhältnis; beim Verlassen wird das vorige wiederhergestellt.
 * @param {any} S @param {string} k
 */
export function pickDesign(S, k) {
	const D = /** @type {any} */ (DESIGNS)[k];
	const wasFixed = !!(S.design && /** @type {any} */ (DESIGNS)[S.design] && /** @type {any} */ (DESIGNS)[S.design].aspect);
	applyDesign(S, k, PRESETS[S.preset], true);
	if (D.aspect) {
		if (!wasFixed) S.aPrev = S.view.a;
		// Eigene Form: Seitenverhältnis der Form
		const F = D.lay && D.lay.shape === 'eigen' ? aktuelleForm(S) : null;
		S.view.a = F ? Math.min(2.2, Math.max(0.45, F.a)) : D.aspect;
	} else if (wasFixed && S.aPrev) S.view.a = S.aPrev;
	fitPrint(S);
	clampView(S.view);
}

/**
 * Weicher Überblendeffekt für große Änderungen (Stil, Design, Zufall).
 * Nutzt die View-Transition-Technik des Browsers, sonst einfaches Einblenden.
 * @param {() => void} fn
 */
export function smooth(fn) {
	const d = /** @type {any} */ (document);
	// Offene Ansicht (Film, Rahmen …): Die Überblendung würde das Poster kurz ÜBER die Ansicht legen
	if (reducedMotion() || document.body.classList.contains('av-an')) return fn();
	// Große Karten (Städte): Die Überblendung müsste das ganze Poster zweimal als Bild erfassen →
	// stattdessen nur sanft einblenden (läuft ohne Neumalen)
	if (d.startViewTransition && !karteSchwer()) {
		const t = d.startViewTransition(fn);
		// schnelles Weiterklicken bricht die vorige Überblendung ab – das ist kein Fehler
		[t.ready, t.finished, t.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
		return;
	}
	fn();
	app.poster.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260, easing: EASE });
}

/** Pins-Liste (mit Beschriftung) und Farbwahl abgleichen */
function syncPins() {
	const S = app.S;
	const pins = S.pins || [];
	const beschriftet = pins.some((/** @type {any} */ p) => p.label);
	$('wzPinText').classList.toggle('hidden', !beschriftet);
	$('wzPinTextLab').classList.toggle('hidden', !beschriftet);
	const hw = $('wzHaus');
	hw.classList.toggle('on', !!app.hausWahl);
	hw.setAttribute('aria-pressed', String(!!app.hausWahl));
	/** @type {HTMLElement} */ (hw.querySelector('span')).textContent = app.hausWahl ? 'Fertig mit Antippen' : 'Haus im Poster antippen';
	all('#wzPinText button').forEach((b) => b.classList.toggle('on', b.dataset.v === (S.pinText === 'legende' ? 'legende' : 'karte')));
	const nh = (S.haeuser || []).length;
	$('wzHausInfo').textContent = nh ? `${nh} ${nh === 1 ? 'Haus' : 'Häuser'} hervorgehoben · erneut antippen entfernt` : '';
	$('wzHausWeg').classList.toggle('hidden', !nh);
}

/** Schritt „Fertig“: Qualitäts-Ampel und PDF-Infos */
let qaKey = '';
function syncFinish() {
	const S = app.S;
	const key = JSON.stringify([S.print, S.cls, S.scale, S.mode, S.base, S.view, S.frame, S.lay, S.title.size, S.attr]);
	if (key === qaKey) return;
	qaKey = key;
	const q = quality();
	const P = paperOrFree(S);
	const head = { ok: 'Druckqualität: sehr gut', warn: 'Druckqualität: mit Hinweisen', bad: 'Druckqualität: bitte prüfen' }[q.level];
	$('wzQa').className = 'qa qa-' + q.level;
	$('wzQa').innerHTML = `<b><i></i>${head}</b><span class="qa-size">${S.print ? P.name : 'Freies Format'} · ${String(P.w).replace('.', ',')} × ${String(P.h).replace('.', ',')} cm</span><ul>${q.items.map((i) => `<li class="qa-${i.level}">${esc(i.text)}</li>`).join('')}</ul>`;
	$('wzPdfInfo').textContent = `${P.name === 'frei' ? 'freies Format' : P.name} · ${exportDpi(P)} dpi · mit 3 mm Beschnitt`;
}

/** @param {HTMLButtonElement} b @param {string} html */
function card(b, html) {
	b.type = 'button';
	b.className = 'wz-card';
	b.innerHTML = html;
	return b;
}


/**
 * Gleitende Markierung in der Werkzeugleiste: ein Element, das nur verschoben wird
 * (transform – kein Neu-Vermessen der Seite), PC senkrecht, Handy waagrecht.
 */
/** @param {HTMLElement|null} [ziel] Knopf, zu dem die Kerbe gleitet (Standard: aktives Werkzeug) */
function markierung(ziel) {
	const ind = document.getElementById('wzInd');
	const aktiv = /** @type {HTMLElement|null} */ (document.querySelector('#wzSteps button[data-step].on'));
	const b = ziel || aktiv;
	if (!ind || !b) return;
	// Kerbe unter einem anderen Knopf (Überfahren): dessen Symbol wird dunkel auf hellem Grund
	all('#wzSteps button.unter').forEach((x) => x !== b && x.classList.remove('unter'));
	b.classList.toggle('unter', b !== aktiv);
	const quer = matchMedia('(max-width: 900px)').matches;
	// „Fertig“ hat am PC einen eigenen runden Knopf – dort keine Markierung
	ind.classList.toggle('weg', !quer && b.classList.contains('wz-fertig'));
	const alt = ind.dataset.pos || '';
	if (quer) {
		// Handy: runder Hintergrund, mittig hinter dem Symbol
		ind.style.transform = `translate3d(${b.offsetLeft + b.offsetWidth / 2 - 22}px,0,0)`;
		ind.style.width = '';
		ind.style.height = '';
	} else {
		// PC: Kerbe mittig auf dem Knopf (Höhe der Kerbe 56 px)
		ind.style.transform = `translate3d(0,${b.offsetTop + b.offsetHeight / 2 - 28}px,0)`;
		ind.style.height = '';
		ind.style.width = '';
	}
	const neu = (quer ? 'q' : 's') + b.dataset.step;
	ind.dataset.pos = neu;
	// Flüssiges „Strecken“ während der Fahrt und ein kleiner Hüpfer des neuen Symbols
	if (alt && alt !== neu && !reducedMotion()) {
		ind.animate([{ scale: '1 1' }, { scale: quer ? '1.18 0.92' : '0.94 1.16' }, { scale: '1 1' }], { duration: 320, easing: EASE });
		const svg = b.querySelector('svg');
		if (svg) svg.animate([{ scale: '0.82' }, { scale: '1.12' }, { scale: '1' }], { duration: 340, easing: EASE });
	}
}

export function initWizard() {
	// Ort → Stil → Text → Fertig
	{
		document.body.classList.add('neu');
		initStilNeu(smooth);
		initFarbenNeu();
		initGebietNeu();
		initKarte2Neu();
		initZierNeu();
		initFotoNeu();
		initTextLayout(smooth);
		initMotivNeu(smooth);
		SATZ.extras = 'Herz, Pin oder Stern auf deine Lieblingsorte setzen – und im Poster an die richtige Stelle ziehen.';
		LABEL.extras = 'Markieren';
		const xb = document.querySelector('#wzSteps button[data-step="extras"]');
		if (xb) {
			xb.setAttribute('data-tip', 'Markieren');
			xb.setAttribute('aria-label', 'Markieren');
			const sp = xb.querySelector('span');
			if (sp) sp.textContent = 'Markieren';
		}
		for (const t of ['design']) {
			document.querySelector(`#wzSteps button[data-step="${t}"]`)?.remove();
			const i = STEPS.indexOf(t);
			if (i >= 0) STEPS.splice(i, 1);
		}
	}
	// Schritte
	all('#wzSteps button[data-step]').forEach(
		(b) =>
			(b.onclick = () => {
				const t = /** @type {string} */ (b.dataset.step);
				if (advOpen) showAdvanced(false);
				// Handy: aktives Werkzeug nochmal antippen schließt die Einstellungen (Poster wieder groß)
				else if (t === step && sheetOffen() && matchMedia('(max-width: 900px)').matches) return sheetZeigen(false);
				goStep(t);
				sheetZeigen(true);
			})
	);
	// Leiste: Hilfe öffnet den Chat; Markierung bei Größenänderung mitnehmen
	$('railHilfe').onclick = () => $('chatBtn').click();
	// … auch wenn die Leiste erst sichtbar wird (nach der Startseite) oder sich ihre Größe ändert
	if ('ResizeObserver' in window) new ResizeObserver(() => markierung()).observe($('wzSteps'));
	else addEventListener('resize', () => requestAnimationFrame(() => markierung()));
	// Handy: die Leiste hängt direkt an der Seite statt im Einstellungsfeld. Grund: iOS zeichnet fest
	// positionierte Elemente in animierten/scrollenden Bereichen fehlerhaft (Leiste wurde überdeckt).
	const leiste = $('wzSteps'),
		heimat = $('wiz'),
		handy = matchMedia('(max-width: 900px)');
	const umhaengen = () => {
		if (handy.matches) {
			if (leiste.parentElement !== document.body) document.body.appendChild(leiste);
		} else if (leiste.parentElement !== heimat) heimat.prepend(leiste);
		requestAnimationFrame(() => markierung());
	};
	handy.addEventListener('change', umhaengen);
	umhaengen();
	// Überfahren (PC mit Maus): die Kerbe folgt flüssig der Maus und kehrt beim Verlassen zurück
	const maus = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 901px)');
	let zurueck = 0;
	all('#wzSteps button[data-step]:not(.wz-fertig)').forEach((b) =>
		b.addEventListener('pointerenter', () => {
			if (!maus.matches) return;
			clearTimeout(zurueck);
			markierung(b);
		})
	);
	$('wzSteps').addEventListener('pointerleave', () => {
		if (!maus.matches) return;
		// kurze Pause: beim Wechsel zwischen zwei Knöpfen nicht erst zurückspringen
		zurueck = window.setTimeout(() => markierung(), 90);
	});
	all('#wzSteps .wz-fertig, #wzSteps .wz-unten button').forEach((b) =>
		b.addEventListener('pointerenter', () => maus.matches && markierung())
	);
	// Tasten 1–6 wechseln die Werkzeuge (nicht beim Tippen in Feldern)
	document.addEventListener('keydown', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (e.ctrlKey || e.metaKey || e.altKey || !app.DATA || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
		const n = +e.key;
		if (n >= 1 && n <= STEPS.length) {
			if (advOpen) showAdvanced(false);
			goStep(STEPS[n - 1]);
		}
	});
	/** @type {any} */ (window).__bereich = (/** @type {string} */ s) => goStep(s);
	$('wzBack').onclick = () => goStep(ebenenSchritt());
	$('wzNext').onclick = () => {
		if (step !== 'fertig') return goStep('fertig');
		// Letzter Schritt: Produkt → Herunterladen → Teilen → zurück zum Poster (Handy: Feld zuklappen)
		const t = $('wiz').dataset.fz || 'produkt';
		if (t === 'produkt') fertigReiter('laden');
		else if (t === 'laden') fertigReiter('teilen');
		else if (matchMedia('(max-width: 900px)').matches) sheetZeigen(false);
		else document.querySelector('.wz-panes')?.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
	};
	all('#fertigTabs button').forEach((b) => (b.onclick = () => fertigReiter(/** @type {string} */ (b.dataset.t))));
	fertigReiter('produkt');
	$('wzAdv').onclick = () => showAdvanced(true);
	all('[data-adv-open]').forEach((b) => (b.onclick = () => showAdvanced(true)));
	// Kopfzeile am Handy: „Fertig“ führt direkt zu Produkt, Preis und Download
	$('hdrFertig').onclick = () => {
		if (advOpen) showAdvanced(false);
		goStep('fertig');
		sheetZeigen(true);
	};
	$('wzZu').onclick = () => sheetZeigen(false);
	// Querverweise im Text („Ort › Ausrichtung“): springen zum Bereich und holen den Abschnitt in Sicht
	document.addEventListener('click', (e) => {
		const l = /** @type {HTMLElement} */ (e.target).closest('[data-geh]');
		if (!l) return;
		goStep(/** @type {string} */ (/** @type {HTMLElement} */ (l).dataset.geh));
		setTimeout(() => $('wzAusr').scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }), 260);
	});
	// Werkzeuge am Poster: Vorschau-Größe (Regler #zoom, 40–300 %), Einpassen, Vergleichen
	const zr = /** @type {HTMLInputElement} */ ($('zoom'));
	const zSetz = (/** @type {number} */ v) => {
		zr.value = String(Math.round(Math.min(300, Math.max(40, v))));
		zr.dispatchEvent(new Event('input'));
	};
	const zText = () => ($('ptProz').textContent = zr.value + ' %');
	zr.addEventListener('input', zText);
	zText();
	$('ptIn').onclick = () => zSetz(+zr.value * 1.25);
	$('ptOut').onclick = () => zSetz(+zr.value / 1.25);
	$('ptProz').onclick = $('ptFit').onclick = () => zSetz(100);
	// Kopfzeile: Ortsname führt zum Bereich „Ort“
	$('hdrProjekt').onclick = () => {
		if (advOpen) showAdvanced(false);
		goStep('ort');
		sheetZeigen(true);
	};
	$('advBack').onclick = () => showAdvanced(false);
	$('wzPick').onclick = () => {
		app.bleibAusschnitt = true;
		openPicker(false);
	};

	// 1 Ort
	attachSearch('wq', 'wgo', 'wresults', pickPlace);

	// 2 Ausschnitt
	all('#wzFmt button').forEach(
		(b) =>
			(b.onclick = () =>
				change(() => {
					app.S.view.a = +(b.dataset.a || 1);
					clampView(app.S.view);
				}))
	);
	// Zoom-Regler im Bereich „Ort“ (gleiche Skala wie der Regler in „Alle Einstellungen“)
	const kz = /** @type {HTMLInputElement} */ ($('wzZoomR'));
	kz.addEventListener('input', () => {
		begin();
		app.S.view.z = sliderToZ(+kz.value, app.S.view);
		clampView(app.S.view);
		render();
	});
	kz.addEventListener('change', () => commit());
	// Kartendetails: Straßen & Gebäude / nur Straßen / nur Gebäude (bleibt beim Stilwechsel erhalten)
	all('#wzZeig button').forEach(
		(b) =>
			(b.onclick = () =>
				smooth(() =>
					change(() => {
						const S = app.S,
							z = b.dataset.zg;
						S.zeig = z;
						const P = PRESETS[S.preset].cls;
						S.cls.haus.h = z === 'strassen';
						// Wege/Bahn zurück wie im Stil vorgesehen, Haupt-/Nebenstraßen immer sichtbar (außer „nur Gebäude“)
						STRASSEN.forEach((k) => S.cls[k] && (S.cls[k].h = z === 'haeuser' ? true : k === 'haupt' || k === 'neben' ? false : !!(P[k] && P[k].h)));
					})
				))
	);
	// Linienstärke (neuer Editor): drei feste, druckfeste Stufen – gilt für alle Kartenstile
	all('#wzLinien button').forEach(
		(b) => (b.onclick = () => change(() => (app.S.karte = { ...(app.S.karte || {}), linien: b.dataset.ln })))
	);
	$('wzOrtsnamen').addEventListener('change', (e) => {
		const an = /** @type {HTMLInputElement} */ (e.target).checked;
		change(() => (app.S.mode === 'std' ? (app.S.labels = an) : (app.S.ortsnamen = an)));
	});
	// Ausrichtung: Hoch/Quadrat/Quer – mit Druckgröße über „Querformat“, sonst passendes Seitenverhältnis
	all('#wzAusr button').forEach(
		(b) =>
			(b.onclick = () =>
				smooth(() =>
					change(() => {
						const S = app.S,
							o = b.dataset.o;
						// Immer eine echte Druckgröße (Quadrat ↔ Rechteck wechselt die Größe)
						const z = S.print && /** @type {any} */ (SIZES)[S.print.k];
						const quad = z && z.w === z.h;
						const gross = z && Math.max(z.w, z.h) >= 50;
						if (o === 'quadrat') S.print = { k: quad ? S.print.k : gross ? '50x50' : '30x30', q: false };
						else S.print = { k: z && !quad ? S.print.k : gross ? '50x70' : '30x40', q: o === 'quer' };
						const t = product(S).type;
						if (!hatGroesse(t, S.print.k)) S.print.k = standardGroesse(t);
						fitPrint(S);
						clampView(S.view);
					})
				))
	);
	$('wzZIn').onclick = () => $('zIn').click();
	$('wzZOut').onclick = () => $('zOut').click();
	$('wzReset').onclick = () => $('vReset').click();

	// Wie viel vom Ort? (statt + / −)
	all('#wzUmfang button').forEach(
		(b) =>
			(b.onclick = () =>
				smooth(() =>
					change(() => {
						const S = app.S;
						const v = { ...defView(), a: S.view.a };
						v.z = b.dataset.z === 'kern' ? 1.7 : b.dataset.z === 'ort' ? 1 : app.DATA.src === 'live' ? 0.55 : extZmin(v);
						S.view = v;
						clampView(S.view);
					})
				))
	);

	// Widmungs-Ideen zum Antippen
	[
		'Hier hat alles begonnen',
		'Unser Zuhause seit …',
		'Wo unser Herz wohnt',
		'Willkommen auf der Welt',
		'Heimat ist kein Ort, sondern ein Gefühl',
		'Hier haben wir Ja gesagt'
	].forEach((t) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.textContent = t;
		b.onclick = () => {
			change(() => (app.S.note = { ...(app.S.note || {}), on: true, auto: false, text: t }));
			// „…“ = hier fehlt noch etwas (z. B. das Jahr) → Eingabefeld mit Cursor ans Ende
			if (t.includes('…')) {
				const inp = /** @type {HTMLInputElement} */ ($('wzNote'));
				inp.focus();
				inp.setSelectionRange(inp.value.length - 1, inp.value.length);
			}
		};
		$('wzNoteIdeen').appendChild(b);
	});

	// Mein Standort (Startseite und Schritt „Ort“)
	['lgeo', 'wgeo'].forEach((id) => ($(id).onclick = () => meinStandort(pickPlace, (t) => t && msg(t, t.includes('…') ? 'busy' : 'err'))));


	// 5 Text
	/** @param {string} id @param {(v:string)=>void} set */
	const textInput = (id, set) => {
		const e = /** @type {HTMLInputElement} */ ($(id));
		e.addEventListener('input', () => {
			begin();
			set(e.value);
			render();
		});
		e.addEventListener('change', () => commit());
		e.addEventListener('focus', () => {
			// Am Handy: Eingabefeld in Sicht holen
			revealSection(e.closest('label'));
		});
	};
	textInput('wzTitle', (v) => (app.S.title.text = v));
	textInput('wzSub', (v) => (app.S.sub.text = v));
	$('wzCoords').addEventListener('change', (e) =>
		change(() => (app.S.lay = { ...(app.S.lay || {}), coords: /** @type {HTMLInputElement} */ (e.target).checked }))
	);

	// 6 Produkt
	const PICON = {
		poster: '<rect x="9" y="5" width="22" height="30" rx="1.5"/>',
		gerahmt: '<rect x="7" y="3" width="26" height="34" rx="2" stroke-width="3.2"/><rect x="12" y="9" width="16" height="22"/>',
		leinwand: '<path d="M8 6h22v28H8z"/><path d="M30 6l3 3v28l-3-3M8 34l3 3h22"/>',
		shirt: '<path d="M14 5c2 3 10 3 12 0l8 4 4 9-6 3-1-2v17H9V19l-1 2-6-3 4-9z"/>',
		tasse: '<path d="M7 8h20v22c0 3-3 5-10 5S7 33 7 30z"/><path d="M27 13c7-1 7 11 0 10"/>',
		alu: '<rect x="8" y="5" width="24" height="30" rx="1"/><path d="M11 8h18v24" stroke-opacity=".45"/>',
		acryl: '<rect x="8" y="5" width="24" height="30" rx="2.5"/><path d="M12 10l6-3M12 16l12-6" stroke-opacity=".5"/><circle cx="11" cy="8" r="1" fill="currentColor"/><circle cx="29" cy="8" r="1" fill="currentColor"/>',
		aufsteller: '<rect x="11" y="6" width="18" height="24" rx="1.5" stroke-width="2.6"/><path d="M20 30l-5 7M20 30l5 7"/>',
		download: '<path d="M20 6v18M13 17l7 7 7-7"/><path d="M8 28v6h24v-6"/>',
		folie: '<rect x="9" y="5" width="22" height="30" rx="1.5"/><path d="M13 27l6-8 4 4 5-7" stroke-width="2.4"/><path d="M27 7.5v4M25 9.5h4" stroke-width="1.6"/>'
	};
	Object.entries(PRODUCTS).forEach(([k, P]) => {
		const b = card(document.createElement('button'), `<svg viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${PICON[/** @type {keyof typeof PICON} */ (k)]}</svg><span class="nm">${P.name}</span>`);
		b.dataset.t = k;
		b.title = P.desc;
		if (/** @type {any} */ (SORTIMENT)[k] && /** @type {any} */ (SORTIMENT)[k].bald) {
			b.classList.add('wz-bald');
			b.insertAdjacentHTML('beforeend', '<i class="wz-bald-marke">bald</i>');
		}
		b.onclick = () => setProduct({ type: k });
		$('wzProd').appendChild(b);
	});
	/** @param {string} id @param {Record<string,{name:string,css?:string,c?:string}>} list @param {string} key */
	const swatches = (id, list, key) =>
		Object.entries(list).forEach(([k, v]) => {
			const s = document.createElement('button');
			s.type = 'button';
			s.className = 'mk-swatch';
			s.dataset.k = k;
			s.dataset.key = key;
			s.title = v.name;
			s.setAttribute('aria-label', v.name);
			s.innerHTML = `<i style="background:${v.css || v.c}"></i><span>${v.name}</span>`;
			s.onclick = () => setProduct({ [key]: k });
			$(id).appendChild(s);
		});
	// Eigene Wand (Foto)
	initWandFoto($('mkScene'));
	initWandFotoUi(setProduct, () => scheduleMockup(0));
	// 2er-Set mit Sternenhimmel
	/** @param {Record<string, any>} patch */
	const setAendern = (patch) => change(() => (app.S.set2 = { ...setWahl(), ...patch }));
	$('set2An').addEventListener('change', (e) => {
		const an = /** @type {HTMLInputElement} */ (e.target).checked;
		change(() => {
			app.S.set2 = { ...setWahl(), an };
			// nur ein Set auf einmal
			if (an && app.S.ortSet) app.S.ortSet = { ...app.S.ortSet, an: false };
		});
	});
	// Set „Unsere Orte“
	$('osAn').addEventListener('change', (e) => {
		const an = /** @type {HTMLInputElement} */ (e.target).checked;
		change(() => {
			app.S.ortSet = { ids: [], ...(app.S.ortSet || {}), an };
			if (an && app.S.set2) app.S.set2 = { ...app.S.set2, an: false };
		});
	});
	$('osWahl').addEventListener('click', (e) => {
		const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-os]'));
		if (!b) return;
		const id = b.dataset.os || '';
		change(() => {
			const ids = [...((app.S.ortSet && app.S.ortSet.ids) || [])].filter((x) => orteKandidaten().some((k) => k.id === x));
			const i = ids.indexOf(id);
			if (i >= 0) ids.splice(i, 1);
			else {
				ids.push(id);
				if (ids.length > ORTE_MAX) ids.shift();
			}
			app.S.ortSet = { an: true, ids };
		});
	});
	$('set2Datum').addEventListener('change', (e) => {
		const v = /** @type {HTMLInputElement} */ (e.target).value;
		if (/^\d{4}-\d{2}-\d{2}$/.test(v)) setAendern({ date: v });
	});
	$('set2Zeit').addEventListener('change', (e) => {
		const m = /** @type {HTMLInputElement} */ (e.target).value.match(/^(\d{2}):(\d{2})/);
		if (m) setAendern({ min: +m[1] * 60 + +m[2] });
	});
	swatches('mkFrameSw', { ...FRAMES, eiche: { ...FRAMES.eiche, name: RAHMEN.eiche } }, 'frame');
	swatches('mkShirtSw', SHIRTS, 'shirt');
	swatches('mkWallSw', WALLS, 'wall');
	$('mkMat').addEventListener('change', (e) => setProduct({ mat: /** @type {HTMLInputElement} */ (e.target).checked }));

	// Druckgrößen (Ausschnitt- und Produkt-Schritt)
	all('[data-sizes]').forEach((box) => {
		[...Object.entries(SIZES), ['frei', { name: 'Frei' }]].forEach(([k, z]) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.dataset.k = /** @type {string} */ (k);
			b.textContent = /** @type {any} */ (z).name;
			b.onclick = () => {
				const vorher = paper(app.S);
				smooth(() =>
					change(() => {
						const S = app.S;
						if (k === 'frei') S.print = null;
						else S.print = { k, q: !!(S.print && S.print.q) };
						fitPrint(S);
						clampView(S.view);
					})
				);
				// anderes Seitenverhältnis → der Ausschnitt ändert sich mit: kurz darauf hinweisen
				const nach = k === 'frei' ? null : paper({ print: { k, q: !!(app.S.print && app.S.print.q) } });
				if (vorher && nach && Math.abs(vorher.w / vorher.h - nach.w / nach.h) > 0.01) msg(`${String(nach.w).replace('.', ',')} × ${String(nach.h).replace('.', ',')} cm hat ein anderes Seitenverhältnis – prüfe kurz den Kartenausschnitt`, 'ok');
			};
			box.appendChild(b);
		});
	});
	all('[data-quer]').forEach((q) =>
		q.addEventListener('change', (e) =>
			smooth(() =>
				change(() => {
					if (app.S.print) app.S.print.q = /** @type {HTMLInputElement} */ (e.target).checked;
					fitPrint(app.S);
					clampView(app.S.view);
				})
			)
		)
	);

	initRoute();
	initGift();

	// Anlass-Vorlagen (Startseite und Schritt „Ort“)
	all('[data-occ]').forEach((box) =>
		Object.entries(ANLAESSE).forEach(([k, A]) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.dataset.k = k;
			b.dataset.fuer = (A.fuer || []).join(' ');
			b.title = A.neu.desc;
			b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${A.icon}</svg><span>${A.name}</span>`;
			b.onclick = () => {
				if (app.DATA) applyOccasion(k);
				else {
					// Noch kein Ort: merken und nach der Suche anwenden
					app.occasionPending = app.occasionPending === k ? '' : k;
					syncOccasion();
					const lq = /** @type {HTMLInputElement|null} */ (document.getElementById('lq'));
					if (lq && app.occasionPending) lq.focus();
				}
			};
			box.appendChild(b);
		})
	);

	$('softproof').addEventListener('change', (e) => document.body.classList.toggle('softproof', /** @type {HTMLInputElement} */ (e.target).checked));

	// Widmung / Datum
	textInput('wzNote', (v) => (app.S.note = { ...(app.S.note || {}), on: true, text: v, auto: false }));

	// Beschriftung an der Markierung oder als Legende
	all('#wzPinText button').forEach((b) => (b.onclick = () => change(() => (app.S.pinText = b.dataset.v === 'legende' ? 'legende' : 'karte'))));
	// Haus hervorheben: Antipp-Modus an/aus (das Antippen selbst übernimmt neu.js)
	$('wzHaus').onclick = () => {
		hausWahlSetzen(!app.hausWahl);
		syncPins();
	};
	$('wzHausWeg').onclick = () => change(() => (app.S.haeuser = []));
	// Werkzeug in der Leiste am Poster gewechselt → Knopf „Haus antippen“ angleichen
	addEventListener('ks-werkzeug', () => app.S && syncPins());

	// Raum und Model (Produkt)
	swatches('mkRoomSw', ROOMS, 'room');
	$('mkSet').addEventListener('change', (e) => setProduct({ set: /** @type {HTMLInputElement} */ (e.target).checked }));
	$('mkModel').addEventListener('change', (e) => setProduct({ model: /** @type {HTMLInputElement} */ (e.target).checked }));

	// Teilen
	$('wzShare').onclick = async () => {
		try {
			const url = await shareLink();
			const nav = /** @type {any} */ (navigator);
			if (nav.share && matchMedia('(pointer: coarse)').matches) {
				await nav.share({ title: 'Mein Kartenstudio-Entwurf', url }).catch(() => {});
				return;
			}
			await navigator.clipboard.writeText(url);
			msg('Link kopiert – einfach einfügen und teilen', 'ok');
		} catch (e) {
			window.prompt('Link zum Entwurf:', await shareLink());
		}
	};

	// 7 Fertig
	all('.wz-dl button').forEach(
		(b) =>
			(b.onclick = () => {
				app.dlF = b.dataset.f;
				if (b.dataset.w) /** @type {HTMLSelectElement} */ ($('pngW')).value = b.dataset.w;
				$('dlGo').click();
			})
	);

	document.body.classList.add('wiz-on');
	goStep(step, false);
}
