// Warenkorb, Kasse und Danke-Seite (neuer Editor).
// Der Korb liegt im Browser (localStorage). Bezahlt wird über die Stripe-Kasse des Shop-Servers
// (server/shop-worker); die Preise rechnet der Server noch einmal selbst nach.
// Ohne Shop-Server (KONFIG.shopApi leer) kann man schon sammeln, aber noch nicht bezahlen.
import { bildFreigabe } from '../editor/qualitaet-ui.js';
import { app as appUntyped } from '../editor/app.js';
import { istNeu } from '../editor/modus.js';
import { KONFIG } from '../konfig.js';
import { SORTIMENT, RAHMEN, LAENDER, GUTSCHEIN, euro, steuerHinweis, lieferText, postenPreis, istGutschein, gutscheinAbzug, gutscheinFormat, setPreis, setRabattFuer, setRabattText, FOLIE, folieVon, KANTEN, kanteVon } from './katalog.js';
import { initGutschein, gutscheinOeffnen, dankeGutscheine, karteLaden } from './gutschein.js';
import { draftPayload } from '../editor/entwurf.js';
import { product } from '../editor/mockup.js';
import { alsBild, buildSVG } from '../editor/zeichnen.js';
import { karteFuerExport } from '../editor/neu.js';
import { setAn, himmelZustand, himmelBild } from '../editor/himmelset.js';
import { orteAuswahl, platzhalterBild } from '../editor/orteset.js';
import { msg } from '../editor/ansicht.js';
import { EASE, reducedMotion } from '../editor/animation.js';
import { initMeine, entwurfBild, bestellungMerken } from '../editor/meine.js';
import { restoreDraft } from '../editor/wiederherstellen.js';
import { goStep } from '../editor/assistent.js';

/** @type {any} */
const app = appUntyped;
const SCHLUESSEL = 'kartenstudio.korb.v1';
/** @param {string} s */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @typedef {{ id: string, entwurf: any, produkt: { type: string, k: string, q: boolean, frame: string, mat: boolean, folie?: string, kante?: string },
 *   menge: number, titel: string, ort: string, bild: string, set?: string, gruss?: {an?: string, von?: string, text?: string} }} Posten
 */
const GS_SCHLUESSEL = 'kartenstudio.gutschein.v1';
/** Eingelöster Gutschein (im Warenkorb geprüft; maßgeblich rechnet der Server) @type {{code: string, rest: number}|null} */
let einloesung = null;
try {
	einloesung = JSON.parse(localStorage.getItem(GS_SCHLUESSEL) || 'null');
} catch {}
/** @param {{code: string, rest: number}|null} g */
function einloesungSetzen(g) {
	einloesung = g;
	try {
		g ? localStorage.setItem(GS_SCHLUESSEL, JSON.stringify(g)) : localStorage.removeItem(GS_SCHLUESSEL);
	} catch {}
}

/** @returns {Posten[]} */
function lesen() {
	try {
		const v = JSON.parse(localStorage.getItem(SCHLUESSEL) || '[]');
		return Array.isArray(v) ? v : [];
	} catch {
		return [];
	}
}
/** @param {Posten[]} k */
function schreiben(k) {
	try {
		localStorage.setItem(SCHLUESSEL, JSON.stringify(k));
	} catch {
		msg('Der Warenkorb ist zu voll für den Speicher des Browsers.', 'err');
	}
	zaehler();
}
let land = 'de';

/** Beschreibung eines Postens („Mit Holzrahmen · 30 × 40 cm · Natur · Passepartout“) @param {Posten['produkt']} p */
export function beschreibung(p) {
	if (istGutschein(p)) return `${GUTSCHEIN.name} · ${p.k} €`;
	const t = [SORTIMENT[p.type] ? SORTIMENT[p.type].name : p.type, `${p.k.replace('x', ' × ').replace('a', 'A')}${/^\d/.test(p.k) ? ' cm' : ''}${p.q ? ' quer' : ''}`];
	if (p.type === 'gerahmt') {
		t.push(/** @type {any} */ (RAHMEN)[p.frame] || p.frame);
		if (p.mat) t.push('Passepartout');
	}
	const ka = kanteVon(p);
	if (ka) t.push('Kante ' + /** @type {any} */ (KANTEN)[ka].name.toLowerCase());
	const fo = folieVon(p);
	if (fo) t.push('Glanzfolie ' + /** @type {any} */ (FOLIE)[fo].name);
	return t.join(' · ');
}

/** Kleines Vorschaubild (JPEG als Daten-URL, ≈ 15 KB) des aktuellen Posters oder des Sternenhimmels im Set
 * @param {boolean} [himmel] */
async function vorschau(himmel = false) {
	try {
		let u = '';
		if (himmel) u = await himmelBild(220);
		else {
			await karteFuerExport(500);
			u = await alsBild(buildSVG(true), 220);
		}
		const b = await (await fetch(u)).blob();
		URL.revokeObjectURL(u);
		const img = await createImageBitmap(b);
		const c = document.createElement('canvas');
		c.width = img.width;
		c.height = img.height;
		const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
		x.fillStyle = '#fff';
		x.fillRect(0, 0, c.width, c.height);
		x.drawImage(img, 0, 0);
		return c.toDataURL('image/jpeg', 0.78);
	} catch {
		return '';
	}
}

/** Aktuelles Poster mit gewähltem Produkt in den Korb (beim 2er-Set zusätzlich der Sternenhimmel) */
export async function inDenKorb() {
	const S = app.S;
	if (!S || !S.print) return;
	// Eigene Bilder zu klein? Dann zweimal bestätigen lassen (oder besseres Bild hochladen)
	if (!(await bildFreigabe('bestellen'))) return;
	const P = product(S);
	const produkt = { type: P.type, k: S.print.k, q: !!S.print.q, frame: P.frame || 'schwarz', mat: !!P.mat, folie: folieVon(P), ...(kanteVon(P) ? { kante: kanteVon(P) } : {}) };
	const zwei = setAn(S) && P.type !== 'download';
	const orte = P.type !== 'download' && !zwei ? orteAuswahl(S) : [];
	const knopf = /** @type {HTMLButtonElement|null} */ (document.querySelector('.wz-order'));
	if (knopf) knopf.disabled = true;
	const bild = await vorschau();
	if (bild) entwurfBild(bild);
	const himmelVorschau = zwei ? await vorschau(true) : '';
	if (knopf) knopf.disabled = false;
	const k = lesen();
	const entwurf = JSON.parse(JSON.stringify({ ...draftPayload(), step: 'fertig' }));
	const ort = String((app.DATA && app.DATA.place) || '');
	const titel = String(S.title.text || '');
	const id = () => Math.random().toString(36).slice(2, 10);
	const set = zwei || orte.length ? 'set-' + id() : undefined;
	k.push({ id: id(), entwurf, produkt, menge: 1, titel, ort, bild, set });
	if (zwei) k.push({ id: id(), entwurf: { ...entwurf, S: himmelZustand(S) }, produkt: { ...produkt }, menge: 1, titel: `${titel || ort} · Sternenhimmel`, ort, bild: himmelVorschau, set });
	// weitere Orte: ihr eigener Entwurf, aber Produkt und Format wie dieses Poster
	for (const e of orte) {
		const d = JSON.parse(JSON.stringify(e.d));
		d.S.print = { ...S.print };
		d.step = 'fertig';
		const ortName = String((d.place && d.place.name) || e.name);
		k.push({ id: id(), entwurf: d, produkt: { ...produkt }, menge: 1, titel: e.name, ort: ortName, bild: e.bild || platzhalterBild(e), set });
	}
	schreiben(k);
	msg(zwei ? '2er-Set im Warenkorb ✓' : orte.length ? `${orte.length + 1}er-Set im Warenkorb ✓` : 'Im Warenkorb ✓', 'ok');
	oeffnen();
}

/** Gutschein in den Korb (aus dem Gutschein-Dialog) @param {{ wert: number, gruss: Posten['gruss'] }} g */
function gutscheinInKorb(g) {
	const k = lesen();
	k.push({ id: Math.random().toString(36).slice(2, 10), entwurf: null, produkt: { type: 'gutschein', k: String(g.wert), q: false, frame: '', mat: false }, menge: 1, titel: GUTSCHEIN.name, ort: g.gruss && g.gruss.an ? 'für ' + g.gruss.an : '', bild: '', gruss: g.gruss });
	schreiben(k);
	msg('Gutschein im Warenkorb ✓', 'ok');
	oeffnen();
}

/** Zähler am Korb-Knopf */
function zaehler() {
	const n = lesen().reduce((a, p) => a + p.menge, 0);
	// Knopf in der Editor-Kopfzeile + Spiegel in der Navigation der Startseite ([data-korb])
	// Startseite: Warenkorb-Symbol immer sichtbar, nur die Zahl verschwindet bei leerem Korb (.leer)
	const knoepfe = [document.getElementById('korbBtn'), ...document.querySelectorAll('[data-korb]')];
	for (const b of knoepfe) {
		if (!b) continue;
		if (b.hasAttribute('data-korb')) b.classList.toggle('leer', !n);
		else b.classList.toggle('hidden', !n);
		const z = b.querySelector('i');
		if (z) z.textContent = String(n);
	}
}

/** Preise je Posten (mit Set-Rabatt) @param {Posten[]} k */
function preise(k) {
	const r = setRabattFuer(k);
	return k.map((p, i) => {
		const voll = postenPreis(p.produkt, land);
		return { voll, preis: r[i] ? setPreis(voll) : voll, set: r[i] };
	});
}

/** Summen für das gewählte Land (inkl. Set-Rabatt und Abzug eines eingelösten Gutscheins) */
function summen() {
	const k = lesen();
	const pr = preise(k);
	let zw = 0;
	let gs = 0;
	let physisch = false;
	for (const [i, p] of k.entries()) {
		const preis = pr[i].preis * p.menge;
		zw += preis;
		if (istGutschein(p.produkt)) gs += preis;
		else if (p.produkt.type !== 'download') physisch = true;
	}
	const versand = physisch ? /** @type {any} */ (LAENDER)[land].versand : 0;
	const abzug = einloesung ? gutscheinAbzug(zw - gs + versand, einloesung.rest) : 0;
	return { zw, versand, abzug, summe: Math.round((zw + versand - abzug) * 100) / 100, physisch };
}

function zeichnen() {
	const box = /** @type {HTMLElement} */ (document.getElementById('korbInhalt'));
	const k = lesen();
	if (!k.length) {
		box.innerHTML = '<p class="korb-leer">Dein Warenkorb ist leer.</p>';
		/** @type {HTMLElement} */ (document.getElementById('korbFuss')).hidden = true;
		return;
	}
	/** @type {HTMLElement} */ (document.getElementById('korbFuss')).hidden = false;
	const pr = preise(k);
	box.innerHTML = k
		.map((p, i) => {
			const preis = pr[i].preis;
			const gs = istGutschein(p.produkt);
			const bild = gs ? `<span class="korb-gs">${esc(p.produkt.k)} €</span>` : p.bild ? `<img src="${p.bild}" alt="">` : '';
			return `<div class="korb-p" data-id="${p.id}"><span class="korb-bild">${bild}</span><span class="korb-text"><b>${esc(gs ? p.titel + (p.ort ? ' ' + p.ort : '') : p.titel || p.ort)}</b><small>${esc(beschreibung(p.produkt))}</small><span class="korb-menge"><button type="button" data-m="-1" aria-label="Weniger">−</button><output>${p.menge}</output><button type="button" data-m="1" aria-label="Mehr">+</button><button type="button" class="korb-weg" data-weg aria-label="Entfernen">Entfernen</button></span></span><span class="korb-preis">${pr[i].set ? `<s>${euro(pr[i].voll * p.menge)}</s>` : ''}${euro(preis * p.menge)}${pr[i].set ? `<small>Set ${setRabattText()}</small>` : ''}</span></div>`;
		})
		.join('');
	const s = summen();
	/** @type {HTMLElement} */ (document.getElementById('korbSummen')).innerHTML =
		`<div><span>Zwischensumme</span><span>${euro(s.zw)}</span></div>` +
		(s.physisch ? `<div><span>Versand nach ${/** @type {any} */ (LAENDER)[land].name}</span><span>${s.versand ? euro(s.versand) : 'kostenlos'}</span></div>` : '') +
		(einloesung ? `<div class="korb-abzug"><span>Gutschein ${esc(einloesung.code)} <button type="button" class="korb-gs-weg" id="korbGsWeg" aria-label="Gutschein entfernen">✕</button></span><span>${s.abzug ? '− ' + euro(s.abzug) : 'nicht anrechenbar'}</span></div>` : '') +
		`<div class="korb-gesamt"><span>Gesamt</span><span>${euro(s.summe)}</span></div><small>${steuerHinweis()}${s.physisch ? ' · ' + lieferText(k.find((p) => p.produkt.type !== 'download')?.produkt.type || 'poster') : ''}</small>`;
	const weg = document.getElementById('korbGsWeg');
	if (weg)
		weg.onclick = () => {
			einloesungSetzen(null);
			zeichnen();
		};
	/** @type {HTMLElement} */ (document.getElementById('korbGs')).hidden = !KONFIG.shopApi || !!einloesung;
	const ok = !!KONFIG.shopApi;
	const kasse = /** @type {HTMLButtonElement} */ (document.getElementById('korbKasse'));
	kasse.disabled = !ok;
	kasse.textContent = 'Zur Kasse';
	/** @type {HTMLElement} */ (document.getElementById('korbBald')).hidden = ok;
}

function oeffnen() {
	const o = /** @type {HTMLElement} */ (document.getElementById('korb'));
	zeichnen();
	o.hidden = false;
	if (!reducedMotion()) /** @type {HTMLElement} */ (o.firstElementChild).animate([{ transform: 'translateX(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE });
	/** @type {HTMLElement} */ (document.getElementById('korbZu')).focus();
}
function schliessen() {
	/** @type {HTMLElement} */ (document.getElementById('korb')).hidden = true;
}

/** Gutscheincode prüfen und für diesen Warenkorb merken */
async function einloesen() {
	const inp = /** @type {HTMLInputElement} */ (document.getElementById('korbGsCode'));
	const code = inp.value.trim().toUpperCase().replace(/\s+/g, '');
	const fehler = /** @type {HTMLElement} */ (document.getElementById('korbGsFehler'));
	fehler.textContent = '';
	if (!gutscheinFormat(code)) {
		fehler.textContent = 'Der Code sieht so aus: KS-XXXX-XXXX';
		return;
	}
	try {
		const r = await fetch(KONFIG.shopApi.replace(/\/$/, '') + '/api/gutschein', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
		const j = await r.json();
		if (!r.ok) throw new Error(j.fehler || 'Gutschein nicht gefunden');
		einloesungSetzen({ code: j.code, rest: j.rest });
		inp.value = '';
		msg(`Gutschein eingelöst – Guthaben ${euro(j.rest)}`, 'ok');
		zeichnen();
	} catch (e) {
		fehler.textContent = /** @type {any} */ (e).message;
	}
}

async function zurKasse() {
	const agb = /** @type {HTMLInputElement} */ (document.getElementById('korbAgb'));
	if (!agb.checked) {
		msg('Bitte bestätige die AGB und den Hinweis zum Widerrufsrecht.', 'err');
		agb.focus();
		return;
	}
	const b = /** @type {HTMLButtonElement} */ (document.getElementById('korbKasse'));
	b.disabled = true;
	b.textContent = 'Einen Moment …';
	try {
		const r = await fetch(KONFIG.shopApi.replace(/\/$/, '') + '/api/kasse', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ land, agb: true, gutschein: einloesung ? einloesung.code : undefined, posten: lesen().map((p) => ({ entwurf: p.entwurf, produkt: p.produkt, menge: p.menge, titel: p.titel, gruss: p.gruss, set: p.set })) })
		});
		const j = await r.json();
		if (!r.ok || !j.url) {
			if (/Gutschein/.test(j.fehler || '')) einloesungSetzen(null);
			throw new Error(j.fehler || 'Kasse nicht erreichbar');
		}
		location.href = j.url;
	} catch (e) {
		msg('Das hat nicht geklappt: ' + /** @type {any} */ (e).message, 'err');
		b.disabled = false;
		b.textContent = 'Zur Kasse';
	}
}

/* ---------- Danke-Seite: …/#bestellt=<nummer>.<schlüssel> ---------- */
const STUFEN = [
	['bezahlt', 'Bezahlt'],
	['dateien', 'Druckdatei erstellt'],
	['in_druck', 'In Produktion'],
	['versendet', 'Versendet']
];
/** @param {string} id @param {string} s */
/** @param {string} id @param {string} s @param {boolean} [ausKasse] Rückkehr aus der Kasse (dann Korb leeren) */
async function danke(id, s, ausKasse = false) {
	const o = /** @type {HTMLElement} */ (document.getElementById('danke'));
	o.hidden = false;
	const box = /** @type {HTMLElement} */ (document.getElementById('dankeInhalt'));
	let leer = true;
	for (let i = 0; i < 120; i++) {
		try {
			const r = await fetch(`${KONFIG.shopApi.replace(/\/$/, '')}/api/bestellung/${encodeURIComponent(id)}?t=${encodeURIComponent(s)}`);
			const j = await r.json();
			if (r.ok) {
				if (leer) {
					if (ausKasse) schreiben([]); // bezahlt → Korb leeren
					leer = false;
				}
				bestellungMerken({ id: j.id, s, t: Date.now(), summe: j.zuZahlen ?? j.summe, zeilen: (j.zeilen || []).map((/** @type {any} */ z) => ({ name: z.name, menge: z.menge })), status: j.status, gutscheine: j.gutscheine || [] });
				const nurGs = (j.zeilen || []).every((/** @type {any} */ z) => /^Geschenkgutschein/.test(z.name));
				if (j.einloesung) einloesungSetzen(null);
				const idx = j.status === 'fertig' ? 3 : Math.max(0, STUFEN.findIndex((x) => x[0] === j.status));
				box.innerHTML =
					`<p class="danke-nr">Bestellnummer <b>${esc(j.id)}</b>${j.test ? ' <i>(Testbestellung)</i>' : ''}</p>` +
					(nurGs ? '' : `<ol class="danke-stufen">${STUFEN.map((x, k) => `<li class="${k <= idx ? 'ok' : ''}">${x[1]}</li>`).join('')}</ol>`) +
					(j.gutscheine && j.gutscheine.length ? dankeGutscheine(j.gutscheine) : '') +
					(j.einloesung ? `<p class="danke-gs">Gutschein ${esc(j.einloesung.code)} angerechnet: − ${euro(j.einloesung.betrag)}</p>` : '') +
					(j.downloads && j.downloads.length ? `<div class="danke-dl">${j.downloads.map((/** @type {string} */ u, /** @type {number} */ n) => `<a class="btn primary" href="${esc(u)}" download>Druckdatei ${j.downloads.length > 1 ? n + 1 : ''} herunterladen</a>`).join('')}</div>` : '') +
					(j.sendung ? `<p><a href="${esc(j.sendung)}" target="_blank" rel="noopener">Sendung verfolgen ›</a></p>` : '') +
					`<p class="danke-hinweis">Eine Bestätigung kommt per E-Mail. Du kannst diese Seite schließen.</p>`;
				box.querySelectorAll('[data-gs-karte]').forEach((b) => {
					/** @type {HTMLElement} */ (b).onclick = () => karteLaden(j.gutscheine[+(/** @type {HTMLElement} */ (b).dataset.gsKarte || 0)]);
				});
				// fertig, sobald nichts mehr passiert, worauf man hier warten müsste
				const mitDownload = (j.zeilen || []).some((/** @type {any} */ z) => /^Download/.test(z.name));
				if (['fertig', 'versendet', 'pruefen'].includes(j.status) || (j.status === 'in_druck' && (!mitDownload || (j.downloads || []).length))) break;
			}
		} catch {}
		await new Promise((r) => setTimeout(r, 3000));
	}
}

export function initKorb() {
	if (!istNeu()) return;
	const w = /** @type {any} */ (window);
	// Korb-Knopf in der Kopfzeile
	const rechts = document.querySelector('.hdr-rechts');
	if (rechts && !document.getElementById('korbBtn')) {
		const b = document.createElement('button');
		b.type = 'button';
		b.id = 'korbBtn';
		b.className = 'btn korb-btn hidden';
		b.setAttribute('aria-label', 'Warenkorb');
		b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.2L20 8H7"/><circle cx="10" cy="20" r="1.2"/><circle cx="17" cy="20" r="1.2"/></svg><i>0</i>';
		b.onclick = oeffnen;
		rechts.prepend(b);
	}
	// Korb-Fenster und Danke-Fenster
	const laender = Object.entries(LAENDER)
		.map(([k, v]) => `<option value="${k}">${v.name}</option>`)
		.join('');
	document.body.insertAdjacentHTML(
		'beforeend',
		`<div class="korb-ov" id="korb" hidden><div class="korb-panel" role="dialog" aria-modal="true" aria-labelledby="korbTitel">
<div class="korb-kopf"><h2 id="korbTitel">Warenkorb</h2><button type="button" class="ibtn" id="korbZu" aria-label="Schließen">✕</button></div>
<div class="korb-inhalt" id="korbInhalt"></div>
<div class="korb-fuss" id="korbFuss">
<label class="wz-field"><span>Lieferland</span><select id="korbLand" class="inp">${laender}</select></label>
<div class="korb-gs-feld" id="korbGs"><label class="wz-field"><span>Gutscheincode</span><span class="korb-gs-reihe"><input id="korbGsCode" class="inp" autocomplete="off" autocapitalize="characters" placeholder="KS-XXXX-XXXX" maxlength="14"><button type="button" class="btn sm" id="korbGsOk">Einlösen</button></span></label><small class="korb-gs-fehler" id="korbGsFehler" aria-live="polite"></small></div>
<div class="korb-summen" id="korbSummen"></div>
<label class="korb-agb"><input type="checkbox" id="korbAgb"><span>Ich habe die <a href="agb" target="_blank">AGB</a> gelesen. Mir ist bekannt, dass für individuell gestaltete Poster und Druckdateien <b>kein Widerrufsrecht</b> besteht (§ 312g Abs. 2 Nr. 1 BGB), und ich bin einverstanden, dass die Herstellung bzw. Bereitstellung sofort beginnt.</span></label>
<button type="button" class="btn primary korb-kasse" id="korbKasse">Zur Kasse</button>
<p class="korb-bald" id="korbBald">Bestellen ist bald möglich – dein Warenkorb bleibt so lange gespeichert.</p>
<p class="korb-sicher">Sichere Zahlung über Stripe: Karte, PayPal, Apple Pay, Google Pay, Klarna.</p>
</div></div></div>
<div class="korb-ov" id="danke" hidden><div class="korb-panel danke-panel" role="dialog" aria-modal="true" aria-labelledby="dankeTitel">
<div class="korb-kopf"><h2 id="dankeTitel">Danke für deine Bestellung!</h2><button type="button" class="ibtn" id="dankeZu" aria-label="Schließen">✕</button></div>
<div id="dankeInhalt"><p>Bestellung wird geladen …</p></div></div></div>`
	);
	/** @type {HTMLElement} */ (document.getElementById('korbZu')).onclick = schliessen;
	/** @type {HTMLElement} */ (document.getElementById('dankeZu')).onclick = () => (/** @type {HTMLElement} */ (document.getElementById('danke')).hidden = true);
	/** @type {HTMLElement} */ (document.getElementById('korb')).addEventListener('click', (e) => {
		if (e.target === e.currentTarget) schliessen();
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') schliessen();
	});
	const landSel = /** @type {HTMLSelectElement} */ (document.getElementById('korbLand'));
	landSel.onchange = () => {
		land = landSel.value;
		zeichnen();
	};
	/** @type {HTMLElement} */ (document.getElementById('korbKasse')).onclick = zurKasse;
	/** @type {HTMLElement} */ (document.getElementById('korbGsOk')).onclick = einloesen;
	/** @type {HTMLElement} */ (document.getElementById('korbGsCode')).addEventListener('keydown', (e) => {
		if (e.key === 'Enter') einloesen();
	});
	initGutschein(gutscheinInKorb);
	/** @type {HTMLElement} */ (document.getElementById('korbInhalt')).addEventListener('click', (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		const zeile = /** @type {HTMLElement|null} */ (t.closest('[data-id]'));
		if (!zeile) return;
		const k = lesen();
		const p = k.find((x) => x.id === zeile.dataset.id);
		if (!p) return;
		if (t.closest('[data-weg]')) k.splice(k.indexOf(p), 1);
		else if (t.dataset.m) p.menge = Math.max(1, Math.min(10, p.menge + +t.dataset.m));
		else return;
		schreiben(k);
		zeichnen();
	});
	// „Bestellen“-Knopf im Bereich Fertig → in den Korb
	const ob = /** @type {HTMLButtonElement|null} */ (document.querySelector('.wz-order'));
	if (ob) {
		ob.disabled = false;
		ob.removeAttribute('title');
		const sm = ob.querySelector('small');
		if (sm) sm.textContent = 'In den Warenkorb';
		ob.onclick = inDenKorb;
	}
	w.__korb = { lesen, oeffnen };
	w.__gutschein = gutscheinOeffnen;
	// „Meine Poster“: Entwürfe öffnen, Bestellstatus ansehen, neues Poster beginnen
	initMeine({
		oeffnen: async (e) => {
			app.entwurfId = e.id;
			await restoreDraft(e.d);
		},
		status: (id, s) => danke(id, s),
		neu: () => {
			app.entwurfId = '';
			if (app.DATA) {
				goStep('ort');
				setTimeout(() => document.getElementById('wq')?.focus(), 300);
			} else document.getElementById('lq')?.focus();
		}
	});
	// Knöpfe „Gutschein verschenken“ (Startseite, Bereich Fertig)
	document.querySelectorAll('[data-gutschein]').forEach((b) => /** @type {HTMLElement} */ (b).addEventListener('click', gutscheinOeffnen));
	zaehler();
	// Rückkehr aus der Kasse (beim Laden der Seite oder – im Testmodus – ohne Neuladen)
	const rueckkehr = () => {
		const m = location.hash.match(/^#bestellt=([\w-]+)\.(\w+)$/);
		if (m) {
			history.replaceState(null, '', location.pathname + location.search);
			schliessen();
			danke(m[1], m[2], true);
		} else if (location.hash === '#korb') {
			history.replaceState(null, '', location.pathname + location.search);
			setTimeout(oeffnen, 300);
		} else if (location.hash === '#gutschein') {
			// Link von den Orts-Seiten: Gutschein-Dialog direkt öffnen
			history.replaceState(null, '', location.pathname + location.search);
			setTimeout(gutscheinOeffnen, 300);
		}
	};
	window.addEventListener('hashchange', rueckkehr);
	rueckkehr();
}
