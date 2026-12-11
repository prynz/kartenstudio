// Ende-zu-Ende-Test des Shops im TESTMODUS (ohne Konten, ohne Kosten):
// Editor → Warenkorb → Kasse → (Zahlung übersprungen) → Druckdienst rechnet PDF → Gelato-Attrappe bekommt den Auftrag.
// Vorher: npm run build && npm run preview  ·  Aufruf: node tests/shop.mjs [http://localhost:4173/]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';

const APP = process.argv[2] || 'http://localhost:4173/';
// jeder Lauf in einem eigenen Ordner
const ORDNER = `test-results/druckdateien-${Date.now()}`;
let fehler = 0;
/** @param {boolean} b @param {string} t */
const ok = (b, t) => (console.log((b ? '✓ ' : '✗ ') + t), b || fehler++);

// Gelato-Attrappe: nimmt Aufträge an wie die echte Schnittstelle
/** @type {any[]} */
const gelato = [];
const gelatoServer = http
	.createServer(async (req, res) => {
		let b = '';
		for await (const c of req) b += c;
		gelato.push({ key: req.headers['x-api-key'], body: JSON.parse(b) });
		res.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({ id: 'gelato-attrappe-1' }));
	})
	.listen(8788);

// E-Mail-Attrappe: nimmt Bestätigungen an wie die Brevo-Schnittstelle
/** @type {any[]} */
const mails = [];
const mailServer = http
	.createServer(async (req, res) => {
		let b = '';
		for await (const c of req) b += c;
		mails.push({ key: req.headers['api-key'], body: JSON.parse(b) });
		res.writeHead(201, { 'content-type': 'application/json' }).end('{"messageId":"attrappe"}');
	})
	.listen(8789);

Object.assign(process.env, {
	MAIL_KEY: 'attrappe',
	MAIL_API: 'http://localhost:8789/v3/smtp/email',
	MAIL_FROM: 'bestellung@kartenstudio.test',
	TESTMODUS: '1',
	PORT: '8787',
	DRUCK_DIENST_URL: 'http://localhost:8790',
	INTERN_TOKEN: 'test-geheim',
	GELATO_API: 'http://localhost:8788/v4/orders',
	GELATO_API_KEY: 'attrappe',
	SHOP_URL: APP.replace(/\/$/, '')
});
const { server: shop } = await import('../server/shop-worker/lokal.mjs');
shop.listen(8787);
Object.assign(process.env, { PORT: '8790', APP_URL: APP, ORDNER, DPI: '150' });
const { server: druck } = await import('../server/druck-dienst/dienst.mjs');
druck.listen(8790);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
await ctx.addInitScript(() => {
	localStorage.setItem('kartenstudio.tipps.v1', '1');
	localStorage.setItem('kartenstudio.shopapi', 'http://localhost:8787');
});
const page = await ctx.newPage();
/** @type {string[]} */
const err = [];
page.on('pageerror', (e) => err.push(e.message));
await page.goto(APP);
await page.fill('#lq', 'Bamberg');
await page.click('#lgo');
await page.waitForSelector('#lresults button', { timeout: 30000 });
await page.click('#lresults button');
await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
await page.evaluate(() => /** @type {any} */ (window).__bereich('fertig'));
await page.click('#wzProd button[data-t="gerahmt"]');
await page.locator('[data-sizes] button[data-k="30x40"]').filter({ visible: true }).first().click();
await page.waitForTimeout(500);
await page.click('.wz-order');
await page.waitForSelector('#korb:not([hidden]) .korb-p', { timeout: 30000 });
ok((await page.$$('#korb .korb-p')).length === 1, 'Poster liegt im Warenkorb');
ok(/Mit Holzrahmen · 30 × 40 cm · Schwarz/.test((await page.textContent('#korbInhalt')) || ''), 'Beschreibung im Warenkorb');
ok(/\d+,\d\d €/.test((await page.textContent('#korbSummen')) || ''), 'Summe im Warenkorb');
ok(!!(await page.$('#korbInhalt img[src^="data:image/jpeg"]')), 'Vorschaubild im Warenkorb');
await page.selectOption('#korbLand', 'at');
ok(/4,90 €/.test((await page.textContent('#korbSummen')) || ''), 'Versand Österreich 4,90 €');
await page.selectOption('#korbLand', 'de');
await page.check('#korbAgb');
await page.click('#korbKasse');
await page.waitForSelector('#danke:not([hidden])', { timeout: 30000 });
ok(true, 'Kasse → Danke-Seite (Testmodus, ohne Zahlung)');
await page.waitForFunction(() => document.querySelectorAll('.danke-stufen li.ok').length >= 3, null, { timeout: 180000 }).catch(() => {});
const stufen = await page.$$eval('.danke-stufen li.ok', (l) => l.map((x) => x.textContent).join(' › '));
ok(/In Produktion/.test(stufen), `Status: ${stufen}`);
const pdfs = fs.existsSync(ORDNER) ? fs.readdirSync(ORDNER).filter((f) => f.endsWith('.pdf')) : [];
ok(pdfs.length === 1, `Druckdatei erstellt (${pdfs.length})`);
if (pdfs.length) {
	const pdf = fs.readFileSync(`${ORDNER}/${pdfs[0]}`).toString('latin1');
	const mb = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
	const mm = mb ? [(+mb[1] * 25.4) / 72, (+mb[2] * 25.4) / 72].map((x) => Math.round(x)) : [];
	ok(mm[0] === 306 && mm[1] === 406, `PDF 30 × 40 cm + 3 mm Beschnitt (${mm.join(' × ')} mm), ${Math.round(pdf.length / 1024)} KB`);
	ok(/\/TrimBox/.test(pdf), 'PDF mit Schnittkante (TrimBox)');
}
ok(gelato.length === 1, 'Gelato-Attrappe hat den Auftrag bekommen');
{
	const m = mails[0] && mails[0].body;
	ok(!!m && /^Deine Bestellung KS-/.test(m.subject) && m.to[0].email === 'test@example.invalid', `Bestätigungs-E-Mail verschickt (${m ? m.subject : 'keine'})`);
	ok(!!m && /#bestellt=KS-[\w-]+\.\w+/.test(m.htmlContent) && /Mit Holzrahmen/.test(m.textContent) && /§ 19 UStG/.test(m.textContent), 'E-Mail: Posten, Steuerhinweis und Link zur Statusseite');
}
if (gelato[0]) {
	const g = gelato[0].body;
	ok(g.orderType === 'draft' && g.items.length === 1 && /\/dateien\/.+\.pdf$/.test(g.items[0].files[0].url), 'Auftrag: Entwurf, 1 Posten, Datei-Link');
	ok(g.shippingAddress && g.shippingAddress.country === 'DE', 'Lieferadresse übergeben');
	const dl = await fetch(g.items[0].files[0].url);
	ok(dl.ok && (await dl.arrayBuffer()).byteLength > 100000, 'Datei-Link für Gelato abrufbar');
}
ok((await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]').length)) === 0, 'Warenkorb nach der Bestellung geleert');

// ---------- Geschenkgutschein: kaufen → Code → bei der nächsten Bestellung einlösen ----------
await page.click('#dankeZu');
await page.evaluate(() => /** @type {any} */ (window).__gutschein());
await page.waitForSelector('#gutschein:not([hidden])');
await page.click('#gsWerte button[data-w="75"]');
await page.fill('#gsAn', 'Anna & Tom');
await page.fill('#gsVon', 'Deine Schwester');
await page.waitForTimeout(600);
ok(!!(await page.getAttribute('#gsBild', 'src'))?.startsWith('data:image/jpeg'), 'Gutschein: Vorschau der Karte');
ok(/75,00 €/.test((await page.textContent('#gsPreis')) || ''), 'Gutschein: Wert 75 € gewählt');
await page.click('#gsKorb');
await page.waitForSelector('#korb:not([hidden]) .korb-p');
ok(/Geschenkgutschein/.test((await page.textContent('#korbInhalt')) || '') && /75,00 €/.test((await page.textContent('#korbSummen')) || ''), 'Gutschein im Warenkorb, ohne Versand');
await page.check('#korbAgb');
await page.click('#korbKasse');
await page.waitForSelector('#danke:not([hidden]) .gs-code', { timeout: 30000 });
const code = ((await page.textContent('.gs-code')) || '').trim();
ok(/^KS-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), `Danke-Seite zeigt den Gutschein-Code (${code})`);
ok(mails.some((x) => x.body.htmlContent.includes(code) && x.body.textContent.includes(code)), 'Gutschein-Code steht auch in der Bestätigungs-E-Mail');
const [karteDl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-gs-karte="0"]')]);
ok(/^Gutschein-KS-.*\.png$/.test(karteDl.suggestedFilename()), 'Gutscheinkarte als Bild');
await page.click('#dankeZu');
// einlösen: Poster 30 × 40 (24,90 €) mit dem 75-€-Gutschein → nichts mehr zu zahlen, Rest 50,10 €
await page.evaluate(() => /** @type {any} */ (window).__bereich('fertig'));
await page.click('#wzProd button[data-t="poster"]');
await page.locator('[data-sizes] button[data-k="30x40"]').filter({ visible: true }).first().click();
await page.waitForTimeout(400);
await page.click('.wz-order');
await page.waitForSelector('#korb:not([hidden]) .korb-p', { timeout: 30000 });
await page.fill('#korbGsCode', 'KS-AAAA-AAAA');
await page.click('#korbGsOk');
await page.waitForTimeout(600);
ok(/ungültig/.test((await page.textContent('#korbGsFehler')) || ''), 'Falscher Code wird abgelehnt');
await page.fill('#korbGsCode', code.toLowerCase());
await page.click('#korbGsOk');
await page.waitForSelector('.korb-abzug');
const summ = (await page.textContent('#korbSummen')) || '';
ok(/− 24,90 €/.test(summ) && /Gesamt\s*0,00 €/.test(summ), `Gutschein angerechnet (${summ.replace(/\s+/g, ' ').slice(0, 90)})`);
await page.check('#korbAgb');
await page.click('#korbKasse');
await page.waitForSelector('#danke:not([hidden]) .danke-gs', { timeout: 30000 });
ok(/24,90 €/.test((await page.textContent('.danke-gs')) || ''), 'Danke-Seite nennt den angerechneten Betrag');
const rest = await (await fetch('http://localhost:8787/api/gutschein', { method: 'POST', body: JSON.stringify({ code }) })).json();
ok(rest.rest === 50.1, `Restguthaben 50,10 € (${rest.rest})`);
await page.waitForFunction(() => document.querySelectorAll('.danke-stufen li.ok').length >= 3, null, { timeout: 180000 }).catch(() => {});
ok(gelato.length === 2, 'Bestellung mit Gutschein geht in den Druck');
ok(!(await page.evaluate(() => localStorage.getItem('kartenstudio.gutschein.v1'))), 'Eingelöster Code wird im Browser vergessen');

// ---------- 2er-Set: Karte + Sternenhimmel ----------
await page.click('#dankeZu').catch(() => {});
await page.evaluate(() => /** @type {any} */ (window).__bereich('fertig'));
await page.click('#wzProd button[data-t="poster"]');
await page.locator('[data-sizes] button[data-k="30x40"]').filter({ visible: true }).first().click();
await page.check('#set2An');
await page.fill('#set2Datum', '2024-06-21');
await page.dispatchEvent('#set2Datum', 'change');
await page.waitForTimeout(800);
ok(/44,82 €/.test((await page.textContent('#priceVal')) || ''), `Set-Preis: 2 × 22,41 € (24,90 € − 10 %) (${await page.textContent('#priceVal')})`);
await page.waitForFunction(() => /** @type {HTMLImageElement|null} */ (document.querySelector('#mkScene .mk-set-img[data-i="1"]'))?.src?.startsWith('blob:'), null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);
const setSrc = await page.$$eval('#mkScene .mk-set-img', (i) => i.map((x) => /** @type {HTMLImageElement} */ (x).src));
ok(setSrc.length === 2 && !!setSrc[1] && setSrc[0] !== setSrc[1], 'Wandansicht zeigt Karte und Sternenhimmel nebeneinander (zwei verschiedene Bilder)');
await page.screenshot({ path: 'test-results/set-wand.png' });
await page.click('.wz-order');
await page.waitForSelector('#korb:not([hidden]) .korb-p', { timeout: 30000 });
const setInhalt = (await page.textContent('#korbInhalt')) || '';
ok((await page.$$('#korb .korb-p')).length === 2 && /Sternenhimmel/.test(setInhalt), '2er-Set: zwei Posten im Warenkorb');
ok(/Gesamt\s*44,82 €/.test((await page.textContent('#korbSummen')) || '') && /Set −10 %/.test(setInhalt), 'Warenkorb: Set-Rabatt angezeigt, Summe 44,82 €');
const himmelEntwurf = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]')[1]?.entwurf?.S);
ok(!!himmelEntwurf && himmelEntwurf.motif === 'sterne' && himmelEntwurf.sky.date === '2024-06-21' && /21\. Juni 2024/.test(himmelEntwurf.note.text), 'Sternenhimmel: Ort, Datum und Widmung übernommen');
const vorher = gelato.length;
await page.check('#korbAgb');
await page.click('#korbKasse');
await page.waitForSelector('#danke:not([hidden])', { timeout: 30000 });
for (let i = 0; i < 90 && gelato.length === vorher; i++) await page.waitForTimeout(2000);
const setAuftrag = gelato[gelato.length - 1];
const letzte = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.bestellungen.v1') || '[]')[0] || {});
const setBest = await (await fetch(`http://localhost:8787/api/bestellung/${letzte.id}?t=${letzte.s}`)).json();
ok(setBest.summe === 44.82, `Server rechnet den Set-Rabatt (${setBest.summe} €)`);
ok(gelato.length === vorher + 1 && setAuftrag.body.items.length === 2, `Gelato-Auftrag mit 2 Postern (${setAuftrag ? setAuftrag.body.items.length : 0})`);
if (setAuftrag && setAuftrag.body.items[1]) {
	const r = await fetch(setAuftrag.body.items[1].files[0].url);
	const pdf = Buffer.from(await r.arrayBuffer()).toString('latin1');
	const mb = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
	const mm = mb ? [(+mb[1] * 25.4) / 72, (+mb[2] * 25.4) / 72].map((x) => Math.round(x)) : [];
	ok(r.ok && mm[0] === 306 && mm[1] === 406 && pdf.length > 50000, `Druckdatei Sternenhimmel 30 × 40 cm (${Math.round(pdf.length / 1024)} KB)`);
}

// ---------- Meine Poster › Bestellungen ----------
await page.click('#dankeZu').catch(() => {});
await page.click('[data-meine]:visible');
await page.click('#meine [data-r="bestellungen"]');
const bestAnz = (await page.$$('#meine .mp-b')).length;
ok(bestAnz >= 4, `Bestellungen in „Meine Poster“ (${bestAnz})`);
ok(/Gutschein <b>KS-|Gutschein KS-/.test((await page.innerHTML('#meineInhalt')) || ''), 'Gekaufter Gutschein-Code steht in der Bestellübersicht');
await page.evaluate(() => localStorage.setItem('kartenstudio.korb.v1', JSON.stringify([{ id: 'x', entwurf: {}, produkt: { type: 'poster', k: '30x40', q: false, frame: 'schwarz', mat: false }, menge: 1, titel: 'Test', ort: '', bild: '' }])));
await page.click('#meine [data-status]');
await page.waitForSelector('#danke:not([hidden]) .danke-nr', { timeout: 30000 });
await page.waitForTimeout(1500);
ok((await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]').length)) === 1, 'Status einer alten Bestellung ansehen leert den Warenkorb nicht');
await page.evaluate(() => localStorage.setItem('kartenstudio.korb.v1', '[]'));
ok(!err.length, 'keine Fehler im Browser' + (err.length ? ': ' + err.join(' | ') : ''));
await page.screenshot({ path: 'test-results/shop-danke.png' });
await browser.close();
shop.close();
druck.close();
gelatoServer.close();
mailServer.close();
console.log(fehler ? `\n${fehler} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
