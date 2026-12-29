// Shop-Server (Cloudflare Worker, kostenloser Tarif reicht für den Start).
//
// Ablauf einer Bestellung:
//   1. Website  → POST /api/kasse        Warenkorb + Land → Preise werden HIER neu berechnet (nie dem
//                                         Browser glauben), Bestellung gespeichert, Stripe-Kasse erstellt
//   2. Stripe   → POST /api/stripe       „bezahlt“ (Signatur geprüft) → Adresse übernehmen, Druckdienst rufen
//   3. Druckdienst → POST /api/intern/fertig   fertige Druckdateien → Bestellung an Gelato (Drucke) bzw.
//                                         Download-Links freischalten
//   4. Gelato   → POST /api/gelato       Versandstatus/Sendungsnummer
//   Website     → GET  /api/bestellung/<id>?t=<schlüssel>   Status für die Danke-Seite (inkl. Gutschein-Codes)
//   Website     → POST /api/gutschein    {code} → Restguthaben (zum Einlösen im Warenkorb)
//   Website     → POST /api/hinweis      Kunden-Feedback (Fehler, Idee, Wunsch, Frage) inkl. Stelle + Technik
//   Intern      → GET  /api/hinweise     Liste (Kopfzeile x-token = HINWEIS_TOKEN bzw. INTERN_TOKEN)
//               → POST /api/hinweise/<id> {status: neu|gelesen|erledigt, notiz}
//   Nach der Zahlung: Bestätigungs-E-Mail (mail.js, nur mit MAIL_KEY) mit Codes und Link zur Statusseite
//
// Gutscheine: Ein gekaufter Gutschein bekommt NACH der Zahlung einen Code (KV „g:<code>“ mit Wert und
// Restguthaben). Eingelöst wird er bei /api/kasse: der Server zieht den Betrag ab (Stripe-Rabatt) und
// bucht ihn erst ab, wenn die Zahlung bestätigt ist.
//
// TESTMODUS=1: keine echte Zahlung – die Kasse springt direkt auf „bezahlt“, Gelato bekommt nur
// Entwürfe (orderType "draft", werden nicht gedruckt). So lässt sich alles ohne Kosten prüfen.
import { SORTIMENT, LAENDER, GUTSCHEIN, istGutschein, postenPreis, gutscheinAbzug, gutscheinFormat, gutscheinGueltigBis, setPreis, setRabattFuer, folieVon, kanteVon, KANTEN } from '../../../src/lib/shop/katalog.js';
import { stripeKasse, stripeSignaturOk, stripeSitzung } from './stripe.js';
import { gelatoBestellung, gelatoProdukt } from './gelato.js';
import { speicher } from './speicher.js';
import { bestaetigungSenden } from './mail.js';

/** @typedef {{ type: string, k: string, q?: boolean, frame?: string, mat?: boolean }} Produkt */
/** @typedef {{ entwurf: any, produkt: Produkt, menge?: number, titel?: string, set?: string, gruss?: {an?: string, von?: string, text?: string} }} Posten */

const json = (/** @type {any} */ d, status = 200, /** @type {Record<string,string>} */ h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });
const zufall = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Bestellnummer, gut lesbar: KS-20261128-4F7A */
const nummer = () => `KS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${zufall(2).toUpperCase()}`;

/**
 * Warenkorb prüfen und Preise berechnen (Server ist maßgeblich).
 * @param {Posten[]} posten @param {string} land
 */
export function pruefeKorb(posten, land) {
	if (!Array.isArray(posten) || !posten.length || posten.length > 20) throw new Error('Warenkorb leer oder zu groß');
	if (!(land in LAENDER)) throw new Error('Lieferland nicht möglich');
	let summe = 0;
	let gutscheinWert = 0;
	let physisch = false;
	const kurz = (/** @type {any} */ v, /** @type {number} */ n) => String(v || '').slice(0, n);
	// Set-Rabatt: Kennung nur aus harmlosen Zeichen, Regel aus dem Katalog
	const sets = posten.map((p) => ({ set: p && typeof p.set === 'string' && /^[\w-]{1,24}$/.test(p.set) ? p.set : '', produkt: (p && p.produkt) || { type: '' } }));
	const rabatt = setRabattFuer(sets);
	const zeilen = posten.map((p, i) => {
		const pr = p && p.produkt;
		const voll = pr ? postenPreis(pr, land) : NaN;
		const preis = rabatt[i] ? setPreis(voll) : voll;
		if (!pr || !Number.isFinite(preis)) throw new Error('Unbekanntes Produkt');
		if (SORTIMENT[pr.type] && SORTIMENT[pr.type].bald) throw new Error('Dieses Produkt ist noch nicht bestellbar');
		const menge = Math.max(1, Math.min(10, Math.round(+(p.menge || 1))));
		summe += preis * menge;
		if (istGutschein(pr)) {
			gutscheinWert += preis * menge;
			const g = p.gruss || {};
			return { gutschein: true, produkt: { type: 'gutschein', k: String(+pr.k) }, menge, preis, name: `${GUTSCHEIN.name} ${preis} €`, titel: '', gruss: { an: kurz(g.an, 60), von: kurz(g.von, 60), text: kurz(g.text, 280) } };
		}
		const roh = JSON.stringify(p.entwurf || null);
		if (!p.entwurf || roh.length > 200000) throw new Error('Entwurf fehlt oder ist zu groß');
		if (pr.type !== 'download') physisch = true;
		const name = `${SORTIMENT[pr.type].name} ${pr.k.replace('x', ' × ')} cm${pr.q ? ' quer' : ''}${folieVon(pr) && pr.type !== 'folie' ? ' · Glanzfolie' : ''}${kanteVon(pr) ? ' · Kante ' + KANTEN[kanteVon(pr)].name.toLowerCase() : ''}${rabatt[i] ? ' · Set' : ''}`;
		return { entwurf: p.entwurf, produkt: { type: pr.type, k: pr.k, q: !!pr.q, frame: pr.frame || 'schwarz', mat: !!pr.mat, folie: folieVon(pr), ...(kanteVon(pr) ? { kante: kanteVon(pr) } : {}) }, menge, preis, voll, set: sets[i].set, name, titel: kurz(p.titel, 60) };
	});
	const versand = physisch ? LAENDER[/** @type {keyof typeof LAENDER} */ (land)].versand : 0;
	const r = (/** @type {number} */ x) => Math.round(x * 100) / 100;
	// mit einem Gutschein bezahlbar: alles außer weiteren Gutscheinen
	return { zeilen, versand, summe: r(summe + versand), einloesbar: r(summe - gutscheinWert + versand), physisch };
}

/** Kunden-Hinweis prüfen und auf erlaubte, gekürzte Felder bringen @param {any} d */
export function hinweisPruefen(d) {
	if (!d || typeof d !== 'object') return null;
	const t = (/** @type {any} */ v, /** @type {number} */ n) => (typeof v === 'string' ? v.slice(0, n) : '');
	const text = t(d.text, 2000).trim();
	if (text.length < 3) return null;
	const art = ['fehler', 'idee', 'fehlt', 'frage', 'sonstiges'].includes(d.art) ? d.art : 'sonstiges';
	const email = /^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,}$/i.test(t(d.email, 170)) ? t(d.email, 170) : '';
	const st = d.stelle && typeof d.stelle === 'object' ? d.stelle : null;
	const stelle = st
		? {
				titel: t(st.titel, 160),
				text: t(st.text, 80),
				bereiche: Array.isArray(st.bereiche) ? st.bereiche.slice(0, 3).map((/** @type {any} */ b) => t(b, 80)) : [],
				pfad: t(st.pfad, 300),
				poster: st.poster && Number.isFinite(+st.poster.x) ? { x: Math.round(+st.poster.x), y: Math.round(+st.poster.y) } : null,
				x: Math.round(+st.x || 0),
				y: Math.round(+st.y || 0)
			}
		: null;
	// technische Angaben: nur flache, kurze Werte (keine Entwürfe, keine langen Texte)
	/** @type {Record<string, any>} */
	const technik = {};
	const tk = d.technik && typeof d.technik === 'object' ? d.technik : {};
	for (const k of ['seite', 'ansicht', 'geraet', 'browser', 'sprache']) if (tk[k] != null) technik[k] = t(String(tk[k]), 240);
	if (typeof tk.touch === 'boolean') technik.touch = tk.touch;
	if (Array.isArray(tk.fehler)) technik.fehler = tk.fehler.slice(0, 5).map((/** @type {any} */ f) => t(f, 200));
	if (tk.editor && typeof tk.editor === 'object') {
		technik.editor = {};
		for (const [k, v] of Object.entries(tk.editor).slice(0, 12)) if (/^\w{1,16}$/.test(k)) technik.editor[k] = t(String(v ?? ''), 80);
	}
	return { art, text, email, stelle, technik, zeitKunde: t(d.zeit, 30) };
}

/** Gutschein-Code erzeugen: KS-XXXX-XXXX (32 Zeichen ohne 0/O/1/I → ≈ 10¹² Möglichkeiten) */
function gutscheinCode() {
	const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const z = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => A[b % 32]).join('');
	return `KS-${z.slice(0, 4)}-${z.slice(4)}`;
}

/** Gutschein laden und prüfen (gültig, Rest > 0) @param {any} db @param {string} code */
async function gutscheinHolen(db, code) {
	code = String(code || '').trim().toUpperCase();
	if (!gutscheinFormat(code)) return null;
	const g = await db.hole('g:' + code);
	if (!g || !(g.rest > 0) || g.gueltigBis < new Date().toISOString().slice(0, 10)) return null;
	return g;
}

/**
 * Nach bestätigter Zahlung: eingelösten Gutschein abbuchen, gekaufte Gutscheine anlegen,
 * Druck anstoßen (oder – nur Gutscheine – gleich fertig).
 * @param {any} best @param {any} db @param {any} env @param {typeof fetch} f @param {(p: Promise<any>) => void} [warte]
 */
async function nachZahlung(best, db, env, f, warte) {
	if (best.einloesung) {
		const g = await db.hole('g:' + best.einloesung.code);
		if (g && g.rest + 0.001 >= best.einloesung.betrag) {
			g.rest = Math.round((g.rest - best.einloesung.betrag) * 100) / 100;
			g.verwendet = [...(g.verwendet || []), { bestellung: best.id, betrag: best.einloesung.betrag }];
			await db.setze('g:' + g.code, g);
		} else best.hinweis = 'Gutschein reichte bei der Zahlung nicht mehr aus – bitte prüfen';
	}
	best.gutscheine = [];
	for (const z of best.zeilen)
		if (z.gutschein)
			for (let i = 0; i < z.menge; i++) {
				const g = { code: gutscheinCode(), wert: z.preis, rest: z.preis, bestellung: best.id, gruss: z.gruss, erstellt: new Date().toISOString(), gueltigBis: gutscheinGueltigBis(), test: !!best.test };
				await db.setze('g:' + g.code, g);
				best.gutscheine.push({ code: g.code, wert: g.wert, gruss: g.gruss, gueltigBis: g.gueltigBis });
			}
	// Bestätigung per E-Mail (nur mit MAIL_KEY; Fehler beim Versand halten die Bestellung nicht auf)
	const link = `${String(env.SHOP_URL || '').replace(/\/$/, '')}/#bestellt=${best.id}.${best.schluessel}`;
	try {
		best.mail = await bestaetigungSenden(best, { env, f, link });
	} catch {
		best.mail = 'fehler';
	}
	const druck = best.zeilen.some((/** @type {any} */ z) => !z.gutschein);
	if (!druck) best.status = 'fertig';
	if (best.hinweis) best.status = druck ? best.status : 'pruefen';
	await db.setze(best.id, best);
	if (druck) {
		const arbeit = druckAnstossen(best, env, f);
		if (warte) warte(arbeit);
	}
}

/** Herkunft prüfen (nur die eigene Website darf bestellen) @param {Request} req @param {any} env */
function cors(req, env) {
	const o = req.headers.get('origin') || '';
	const ok = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).includes(o);
	return ok ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type, x-token', vary: 'origin' } : {};
}

/**
 * @param {Request} req @param {any} env
 * @param {{ fetch?: typeof fetch, warte?: (p: Promise<any>) => void }} [hilfe] für Tests: eigenes fetch, Hintergrundarbeit
 */
export async function handle(req, env, hilfe = {}) {
	const f = hilfe.fetch || fetch;
	const db = speicher(env);
	const url = new URL(req.url);
	const h = cors(req, env);
	if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
	try {
		// 1. Kasse
		if (req.method === 'POST' && url.pathname === '/api/kasse') {
			if (!h['access-control-allow-origin'] && !env.TESTMODUS) return json({ fehler: 'Herkunft nicht erlaubt' }, 403);
			const body = await req.json();
			const land = String(body.land || 'de');
			const korb = pruefeKorb(body.posten, land);
			if (!body.agb) return json({ fehler: 'Bitte AGB und Widerrufsausschluss bestätigen' }, 400, h);
			const id = nummer();
			const schluessel = zufall(12);
			/** @type {any} */
			const best = { id, schluessel, status: 'offen', erstellt: new Date().toISOString(), land, ...korb, email: String(body.email || '').slice(0, 200), test: !!env.TESTMODUS };
			// Gutschein einlösen: Abzug hier berechnen, abgebucht wird erst nach der Zahlung
			if (body.gutschein) {
				const g = await gutscheinHolen(db, body.gutschein);
				if (!g) return json({ fehler: 'Gutschein ungültig, abgelaufen oder aufgebraucht' }, 400, h);
				const betrag = gutscheinAbzug(korb.einloesbar, g.rest);
				if (betrag > 0) {
					best.einloesung = { code: g.code, betrag };
					best.zuZahlen = Math.round((korb.summe - betrag) * 100) / 100;
				}
			}
			const zurueck = String(env.SHOP_URL || url.origin).replace(/\/$/, '');
			const danke = `${zurueck}/#bestellt=${id}.${schluessel}`;
			if (env.TESTMODUS) {
				best.status = 'bezahlt';
				best.adresse = { firstName: 'Test', lastName: 'Kunde', addressLine1: 'Musterstraße 1', city: 'Bamberg', postCode: '96047', country: land.toUpperCase(), email: 'test@example.invalid' };
				best.email = best.email || best.adresse.email;
				await db.setze(id, best);
				await nachZahlung(best, db, env, f, hilfe.warte);
				return json({ id, url: danke }, 200, h);
			}
			const s = await stripeKasse(best, { env, f, danke, abbruch: `${zurueck}/#korb` });
			best.stripe = s.id;
			await db.setze(id, best);
			return json({ id, url: s.url }, 200, h);
		}
		// 2. Zahlung bestätigt (Stripe)
		if (req.method === 'POST' && url.pathname === '/api/stripe') {
			const roh = await req.text();
			if (!(await stripeSignaturOk(roh, req.headers.get('stripe-signature') || '', env.STRIPE_WEBHOOK_SECRET))) return json({ fehler: 'Signatur ungültig' }, 400);
			const ev = JSON.parse(roh);
			if (ev.type === 'checkout.session.completed') {
				const id = ev.data.object.metadata && ev.data.object.metadata.bestellung;
				const best = id && (await db.hole(id));
				if (best && best.status === 'offen') {
					// Adresse und E-Mail aus der Stripe-Kasse übernehmen
					const s = await stripeSitzung(ev.data.object.id, { env, f });
					const a = (s.shipping_details || s.customer_details || {}).address || {};
					const name = String(((s.shipping_details || {}).name || (s.customer_details || {}).name || '')).trim();
					best.adresse = {
						firstName: name.split(' ').slice(0, -1).join(' ') || name,
						lastName: name.split(' ').slice(-1)[0] || '',
						addressLine1: a.line1 || '',
						addressLine2: a.line2 || '',
						city: a.city || '',
						postCode: a.postal_code || '',
						country: a.country || best.land.toUpperCase(),
						email: (s.customer_details || {}).email || best.email,
						phone: (s.customer_details || {}).phone || ''
					};
					best.email = best.adresse.email;
					best.status = 'bezahlt';
					await db.setze(id, best);
					await nachZahlung(best, db, env, f, hilfe.warte);
				}
			}
			return json({ ok: true });
		}
		// 3. Druckdateien fertig (vom Druckdienst)
		if (req.method === 'POST' && url.pathname === '/api/intern/fertig') {
			if (!env.INTERN_TOKEN || req.headers.get('authorization') !== `Bearer ${env.INTERN_TOKEN}`) return json({ fehler: 'nicht erlaubt' }, 401);
			const { id, dateien } = await req.json();
			const best = await db.hole(id);
			if (!best) return json({ fehler: 'unbekannt' }, 404);
			best.dateien = dateien; // [{ posten: i, url }]
			best.status = 'dateien';
			if (best.physisch) {
				const items = best.zeilen
					.map((/** @type {any} */ z, /** @type {number} */ i) => ({ z, i }))
					.filter((/** @type {any} */ x) => x.z.produkt.type !== 'download' && !x.z.gutschein)
					.map((/** @type {any} */ x) => ({ itemReferenceId: `${id}-${x.i + 1}`, productUid: gelatoProdukt(x.z.produkt) || (env.TESTMODUS ? `test|${x.z.produkt.type}|${x.z.produkt.k}` : null), files: [{ type: 'default', url: (dateien.find((/** @type {any} */ d) => d.posten === x.i) || {}).url }], quantity: x.z.menge }));
				if (items.some((/** @type {any} */ x) => !x.productUid)) {
					// Gelato-Produktschlüssel fehlt im Katalog → von Hand bestellen
					best.status = 'pruefen';
					best.hinweis = 'Gelato-Produktschlüssel fehlt (shop/katalog.js → gelato)';
				} else {
					const g = await gelatoBestellung(best, items, { env, f });
					best.gelato = g.id;
					best.status = 'in_druck';
				}
			} else best.status = 'fertig';
			await db.setze(id, best);
			return json({ ok: true, status: best.status });
		}
		// 4. Versandstatus (Gelato-Webhook)
		if (req.method === 'POST' && url.pathname === '/api/gelato') {
			if (!env.GELATO_WEBHOOK_TOKEN || url.searchParams.get('t') !== env.GELATO_WEBHOOK_TOKEN) return json({ fehler: 'nicht erlaubt' }, 401);
			const ev = await req.json();
			const id = ev.orderReferenceId;
			const best = id && (await db.hole(id));
			if (best) {
				if (ev.fulfillmentStatus) best.versand = ev.fulfillmentStatus;
				const t = ev.items && ev.items[0] && ev.items[0].fulfillments && ev.items[0].fulfillments[0];
				if (t && t.trackingUrl) best.sendung = t.trackingUrl;
				if (ev.fulfillmentStatus === 'shipped' || ev.fulfillmentStatus === 'delivered') best.status = 'versendet';
				await db.setze(id, best);
			}
			return json({ ok: true });
		}
		// Gutschein prüfen (Warenkorb: „Gutscheincode einlösen“)
		if (req.method === 'POST' && url.pathname === '/api/gutschein') {
			if (!h['access-control-allow-origin'] && !env.TESTMODUS) return json({ fehler: 'Herkunft nicht erlaubt' }, 403);
			const { code } = await req.json();
			const g = await gutscheinHolen(db, code);
			if (!g) return json({ fehler: 'Gutschein ungültig, abgelaufen oder aufgebraucht' }, 404, h);
			return json({ code: g.code, rest: g.rest, wert: g.wert, gueltigBis: g.gueltigBis }, 200, h);
		}
		// Status für die Danke-Seite (nur mit Schlüssel)
		// Kunden-Hinweise
		if (req.method === 'POST' && url.pathname === '/api/hinweis') {
			const roh = await req.text();
			if (roh.length > 20000) return json({ fehler: 'Zu groß' }, 413, h);
			const ip = req.headers.get('cf-connecting-ip') || 'lokal';
			const rl = `rl:hw:${ip}:${new Date().toISOString().slice(0, 13)}`;
			const n = +((await db.roh(rl)) || 0);
			if (n >= 20) return json({ fehler: 'Zu viele Hinweise – bitte später nochmal' }, 429, h);
			await db.rohSetzen(rl, String(n + 1), 3700);
			const hw = hinweisPruefen(JSON.parse(roh));
			if (!hw) return json({ fehler: 'Hinweis unvollständig' }, 400, h);
			const id = `${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${zufall(3)}`;
			await db.rohSetzen('h:' + id, JSON.stringify({ id, ...hw, status: 'neu', eingang: new Date().toISOString() }));
			return json({ ok: true, id }, 200, h);
		}
		if (url.pathname === '/api/hinweise' || url.pathname.startsWith('/api/hinweise/')) {
			const tok = req.headers.get('x-token') || '';
			const soll = env.HINWEIS_TOKEN || env.INTERN_TOKEN;
			if (!soll || tok !== soll) return json({ fehler: 'Nicht erlaubt' }, 401, h);
			if (req.method === 'GET' && url.pathname === '/api/hinweise') {
				const keys = await db.liste('h:', 300);
				const liste = [];
				for (const k of keys) {
					const v = await db.roh(k);
					if (v) liste.push(JSON.parse(v));
				}
				return json({ hinweise: liste }, 200, h);
			}
			const mh = url.pathname.match(/^\/api\/hinweise\/([\w-]+)$/);
			if (req.method === 'POST' && mh) {
				const v = await db.roh('h:' + mh[1]);
				if (!v) return json({ fehler: 'Nicht gefunden' }, 404, h);
				const d = await req.json();
				const alt = JSON.parse(v);
				if (['neu', 'gelesen', 'erledigt'].includes(d.status)) alt.status = d.status;
				if (typeof d.notiz === 'string') alt.notiz = d.notiz.slice(0, 1000);
				await db.rohSetzen('h:' + mh[1], JSON.stringify(alt));
				return json({ ok: true }, 200, h);
			}
		}
		const m = url.pathname.match(/^\/api\/bestellung\/([\w-]+)$/);
		if (req.method === 'GET' && m) {
			const best = await db.hole(m[1]);
			if (!best || best.schluessel !== url.searchParams.get('t')) return json({ fehler: 'unbekannt' }, 404, h);
			const downloads = (best.dateien || []).filter((/** @type {any} */ d) => best.zeilen[d.posten] && best.zeilen[d.posten].produkt.type === 'download').map((/** @type {any} */ d) => d.url);
			return json({ id: best.id, status: best.status, summe: best.summe, zeilen: best.zeilen.map((/** @type {any} */ z) => ({ name: z.name, menge: z.menge, preis: z.preis })), versand: best.versand, zuZahlen: best.zuZahlen ?? best.summe, einloesung: best.einloesung ? { code: best.einloesung.code, betrag: best.einloesung.betrag } : null, gutscheine: best.status === 'offen' ? [] : best.gutscheine || [], sendung: best.sendung || '', downloads: ['fertig', 'in_druck', 'versendet'].includes(best.status) ? downloads : [], test: !!best.test }, 200, h);
		}
		return json({ fehler: 'nicht gefunden' }, 404, h);
	} catch (e) {
		return json({ fehler: String((e && /** @type {any} */ (e).message) || e) }, 400, h);
	}
}

/**
 * Druckdienst beauftragen (eigener kleiner Server mit Browser, siehe server/druck-dienst).
 * @param {any} best @param {any} env @param {typeof fetch} f
 */
async function druckAnstossen(best, env, f) {
	if (!env.DRUCK_DIENST_URL) return;
	await f(env.DRUCK_DIENST_URL.replace(/\/$/, '') + '/auftrag', {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${env.INTERN_TOKEN}` },
		body: JSON.stringify({ id: best.id, posten: best.zeilen.map((/** @type {any} */ z) => (z.gutschein ? null : { entwurf: z.entwurf, produkt: z.produkt })), zurueck: env.SELBST_URL })
	});
}

export default {
	/** @param {Request} req @param {any} env @param {any} ctx */
	fetch: (req, env, ctx) => handle(req, env, { warte: (p) => ctx.waitUntil(p) })
};
