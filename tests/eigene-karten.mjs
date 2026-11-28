// Prüft die eigene Kartendatei (PMTiles): Karte kommt aus der Datei statt von OpenFreeMap.
// Vorher: python3 tools/karten/testdatei.py test-results/bamberg.pmtiles  ·  npm run build && npm run preview
// Aufruf: node tests/eigene-karten.mjs [http://localhost:4173/]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';

const APP = process.argv[2] || 'http://localhost:4173/';
const DATEI = process.env.DATEI || 'test-results/bamberg.pmtiles';
let fehler = 0;
/** @param {boolean} b @param {string} t */
const ok = (b, t) => (console.log((b ? '✓ ' : '✗ ') + t), b || fehler++);

// Einfache Dateiablage mit „Range“-Abruf (wie Cloudflare R2 oder jeder Webserver)
let abrufe = 0;
const ablage = http
	.createServer((req, res) => {
		const groesse = fs.statSync(DATEI).size;
		const kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'range', 'access-control-expose-headers': 'content-range,content-length,etag', 'accept-ranges': 'bytes', etag: '"test"' };
		if (req.method === 'OPTIONS') return void res.writeHead(204, kopf).end();
		abrufe++;
		const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
		const a = m ? +m[1] : 0;
		const b = m && m[2] ? +m[2] : groesse - 1;
		res.writeHead(m ? 206 : 200, { ...kopf, 'content-type': 'application/octet-stream', 'content-length': b - a + 1, ...(m ? { 'content-range': `bytes ${a}-${b}/${groesse}` } : {}) });
		fs.createReadStream(DATEI, { start: a, end: b }).pipe(res);
	})
	.listen(8799);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
await ctx.addInitScript(() => {
	localStorage.setItem('kartenstudio.tipps.v1', '1');
	localStorage.setItem('kartenstudio.pmtiles', 'http://localhost:8799/bamberg.pmtiles');
});
const page = await ctx.newPage();
let fremd = 0;
page.on('request', (r) => {
	if (/openfreemap\.org\/planet\/.*\.pbf/.test(r.url())) fremd++;
});
/** @type {string[]} */
const err = [];
page.on('pageerror', (e) => err.push(e.message));
await page.goto(APP);
await page.fill('#lq', 'Bamberg');
await page.click('#lgo');
await page.waitForSelector('#lresults button', { timeout: 30000 });
await page.click('#lresults button');
await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#wzUmfang [data-z="kern"]'))?.click());
await page.waitForTimeout(1500);
await page.waitForFunction(() => !document.getElementById('liveKarte')?.classList.contains('laedt'), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1000);
const bild = await page.locator('#liveKarte').screenshot();
const dunkel = await page.evaluate(async (b64) => {
	const img = new Image();
	img.src = 'data:image/png;base64,' + b64;
	await img.decode();
	const t = document.createElement('canvas');
	t.width = 200;
	t.height = 200;
	const x = /** @type {CanvasRenderingContext2D} */ (t.getContext('2d'));
	x.drawImage(img, 0, 0, 200, 200);
	const d = x.getImageData(0, 0, 200, 200).data;
	let n = 0;
	for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++;
	return n;
}, bild.toString('base64'));
ok(abrufe > 0, `Kacheln aus der eigenen Kartendatei gelesen (${abrufe} Abrufe)`);
ok(fremd === 0, `Keine Kacheln von OpenFreeMap für Bamberg (${fremd})`);
ok(dunkel > 300 && dunkel < 36000, `Karte gezeichnet (${dunkel} von 40000 Punkten mit Linien)`);
// Ort außerhalb des Gebiets (Italien) → wieder OpenFreeMap
await page.click('#wzSteps button[data-step="ort"]');
await page.fill('#wq', 'Rom');
await page.click('#wgo');
await page.waitForSelector('#wresults button', { timeout: 30000 });
await page.click('#wresults button');
await page.waitForTimeout(5000);
ok(fremd > 0, `Rom (außerhalb DE/AT) lädt weiter von OpenFreeMap (${fremd} Kacheln)`);
ok(!err.length, 'keine Fehler im Browser' + (err.length ? ': ' + err.join(' | ') : ''));
await page.screenshot({ path: 'test-results/eigene-karten.png' });
await browser.close();
ablage.close();
console.log(fehler ? `\n${fehler} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
