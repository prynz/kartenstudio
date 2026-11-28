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

Object.assign(process.env, {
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
await page.click('#wzSteps button[data-step="fertig"]');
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
if (gelato[0]) {
	const g = gelato[0].body;
	ok(g.orderType === 'draft' && g.items.length === 1 && /\/dateien\/.+\.pdf$/.test(g.items[0].files[0].url), 'Auftrag: Entwurf, 1 Posten, Datei-Link');
	ok(g.shippingAddress && g.shippingAddress.country === 'DE', 'Lieferadresse übergeben');
	const dl = await fetch(g.items[0].files[0].url);
	ok(dl.ok && (await dl.arrayBuffer()).byteLength > 100000, 'Datei-Link für Gelato abrufbar');
}
ok((await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]').length)) === 0, 'Warenkorb nach der Bestellung geleert');
ok(!err.length, 'keine Fehler im Browser' + (err.length ? ': ' + err.join(' | ') : ''));
await page.screenshot({ path: 'test-results/shop-danke.png' });
await browser.close();
shop.close();
druck.close();
gelatoServer.close();
console.log(fehler ? `\n${fehler} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
