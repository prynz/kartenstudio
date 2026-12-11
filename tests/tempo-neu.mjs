// Tempo-Test des neuen Editors: misst, was Kunden spüren – und schlägt Alarm bei Rucklern.
// Vorher: npm run build && npm run preview  ·  Aufruf: node tests/tempo-neu.mjs [url]
// CPU=4 simuliert ein 4× langsameres Gerät (etwa ein Mittelklasse-Handy), HANDY=1 iPhone-Größe.
// Ergebnis zusätzlich als test-results/tempo.json (für den Verlauf in GitHub Actions).
import { chromium, devices } from 'playwright';
import fs from 'node:fs';

const URL = process.argv[2] || 'http://localhost:4173/';
const CPU = +(process.env.CPU || 1);
const ORT = process.env.ORT || 'Bamberg';
/** Grenzwerte (bei CPU=1). Mit CPU=n entsprechend großzügiger.
 * Bilder/s: Testrechner ohne Grafikkarte zeichnen die Karte mit dem Prozessor – echte Geräte schaffen 60. */
const GRENZE = { startseite: 2500, posterDa: 6000, ziehenFps: 30, blockadeZiehen: 250, blockadeStil: 600 };
let fehler = 0;
/** @param {boolean} b @param {string} t */
const ok = (b, t) => (console.log((b ? '✓ ' : '✗ ') + t), b || fehler++);

const browser = await chromium.launch();
const ctx = await browser.newContext(process.env.HANDY ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
	localStorage.setItem('kartenstudio.tipps.v1', '1');
	// Blockaden (lange Aufgaben > 50 ms) mitschreiben
	/** @type {any} */ (window).__lang = [];
	new PerformanceObserver((l) => l.getEntries().forEach((e) => /** @type {any} */ (window).__lang.push({ t: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
const g = (/** @type {number} */ x) => x * Math.max(1, CPU * 0.75);

/** Summe der Blockaden ab Zeitpunkt t0 (ms, Seitenzeit) */
const blockaden = (/** @type {number} */ t0) => page.evaluate((t) => /** @type {any} */ (window).__lang.filter((/** @type {any} */ e) => e.t >= t).reduce((/** @type {number} */ a, /** @type {any} */ e) => a + Math.max(0, e.d - 50), 0), t0);
const jetzt = () => page.evaluate(() => performance.now());

// 1. Startseite
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('#lq', { state: 'visible' });
const start = Date.now() - t0;
const js = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /** @type {any} */ (r).initiatorType === 'script').reduce((a, r) => a + (/** @type {any} */ (r).transferSize || 0), 0));
ok(start < g(GRENZE.startseite), `Startseite bedienbar nach ${start} ms (JavaScript ${Math.round(js / 1024)} KB)`);

// 2. Suche → Poster sichtbar
await page.fill('#lq', ORT);
await page.click('#lgo');
await page.waitForSelector('#lresults button', { timeout: 30000 });
const t1 = Date.now();
await page.click('#lresults button');
await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
await page.waitForFunction(() => !document.getElementById('liveKarte')?.classList.contains('laedt'), null, { timeout: 60000 }).catch(() => {});
const poster = Date.now() - t1;
ok(poster < g(GRENZE.posterDa), `Poster mit Karte fertig nach ${poster} ms`);
await page.waitForTimeout(800);

// 3. Ziehen: Bilder pro Sekunde und Blockaden
const box = await page.locator('#poster').boundingBox();
if (!box) throw new Error('kein Poster');
const tz = await jetzt();
await page.evaluate(() => {
	const w = /** @type {any} */ (window);
	w.__bilder = 0;
	w.__zaehlen = true;
	const f = () => {
		w.__bilder++;
		if (w.__zaehlen) requestAnimationFrame(f);
	};
	requestAnimationFrame(f);
});
const ta = Date.now();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
await page.mouse.down();
for (let i = 0; i < 40; i++) {
	await page.mouse.move(box.x + box.width / 2 + Math.sin(i / 6) * 160, box.y + box.height / 3 + Math.cos(i / 6) * 90);
	await page.waitForTimeout(25);
}
await page.mouse.up();
const dauer = (Date.now() - ta) / 1000;
const bilder = await page.evaluate(() => {
	const w = /** @type {any} */ (window);
	w.__zaehlen = false;
	return w.__bilder;
});
const fps = Math.round(bilder / dauer);
const bz = Math.round(await blockaden(tz));
ok(fps >= GRENZE.ziehenFps / Math.max(1, CPU / 2), `Ziehen: ${fps} Bilder/s`);
ok(bz < g(GRENZE.blockadeZiehen), `Ziehen: ${bz} ms Blockade`);

// 4. Stilwechsel
await page.evaluate(() => /** @type {any} */ (window).__bereich('stil'));
await page.waitForTimeout(600);
const ts = await jetzt();
for (const id of ['navy', 'nachtgold', 'vintage', 'stadtplan']) {
	await page.click(`#nsBox [data-ls="${id}"]`);
	await page.waitForTimeout(700);
}
const bs = Math.round(await blockaden(ts));
ok(bs < g(GRENZE.blockadeStil), `4 Stilwechsel: ${bs} ms Blockade`);

const bericht = { zeit: new Date().toISOString(), cpu: CPU, handy: !!process.env.HANDY, startseite: start, jsKB: Math.round(js / 1024), posterDa: poster, ziehenFps: fps, blockadeZiehen: bz, blockadeStil: bs };
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/tempo.json', JSON.stringify(bericht, null, 1));
console.log(JSON.stringify(bericht));
await browser.close();
console.log(fehler ? `\n${fehler} Tempo-Grenze(n) überschritten` : '\nTempo in Ordnung');
process.exit(fehler ? 1 : 0);
