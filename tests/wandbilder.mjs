// Hochauflösende Poster für „Wandgeschichten“ (static/wandgeschichten/poster/<key>-{700,1400}.webp).
// Warum: Die Seite zeigte vorher die kleinen Vorschaubilder (beispiele/ 230 px, orte/ 360 px) – im Detailfenster
// und in den Raumfotos wurden sie hochgezogen und wirkten pixelig. Hier wird jedes Poster wie die Druckdatei
// gerechnet (__entwurfVorschau, 1400 px breit) und zusätzlich in 700 px für die Pinnwand gespeichert.
// Vorher: npm run build && npm run preview  ·  Aufruf: node tests/wandbilder.mjs [url]  (braucht Internet)
// KEY=n-garmisch-wald → nur eines; NEU=1 → vorhandene überspringen.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { EINTRAEGE } from '../src/lib/wandgeschichten/eintraege.js';
import { ALLE_ORTE } from '../src/lib/seo/alle-orte.js';
import { appHash } from '../src/lib/seo/seite.js';

const URL = (process.argv[2] || 'http://localhost:4173/').replace(/\/?$/, '/');
const ZIEL = 'static/wandgeschichten/poster';
fs.mkdirSync(ZIEL, { recursive: true });

/** Alle Poster-Schlüssel, die die Seite braucht (aus den Einträgen abgeleitet) */
const keys = new Set();
for (const e of EINTRAEGE) for (const p of [...(e.poster || []), e.bild || '']) {
	const m = /^wandgeschichten\/poster\/(.+)-700\.webp$/.exec(p);
	if (m) keys.add(m[1]);
}
const liste = [...keys].filter((k) => (!process.env.KEY || k === process.env.KEY) && !(process.env.NEU && fs.existsSync(`${ZIEL}/${k}-1400.webp`)));
console.log(liste.length, 'Poster');

const browser = await chromium.launch();
for (const key of liste) {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
	await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
	const page = await ctx.newPage();
	try {
		if (key.startsWith('n-')) {
			// Beispiel aus der Galerie (Stil, Texte, Herz …)
			await page.goto(URL);
			await page.waitForFunction(() => document.querySelectorAll('#bspStrip [data-id]').length > 0, null, { timeout: 30000 });
			await page.evaluate(() => localStorage.removeItem('kartenstudio.entwurf.v1'));
			await page.click(`#bspStrip [data-id="${key}"]`, { force: true });
			await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		} else {
			const o = ALLE_ORTE.find((x) => x.slug === key.replace(/^ort-/, ''));
			if (!o) throw new Error('Ort unbekannt');
			await page.goto(URL + appHash(o));
		}
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		await page.waitForTimeout(1500);
		await page.waitForFunction(() => !!localStorage.getItem('kartenstudio.entwurf.v1'), null, { timeout: 20000 });
		await page.waitForTimeout(1200);
		const [gross, klein] = await page.evaluate(async () => {
			const d = JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || 'null');
			const u = await /** @type {any} */ (window).__entwurfVorschau(d, 1400);
			const im = new Image();
			im.src = u;
			await im.decode();
			/** @param {number} b */
			const fassung = (b) => {
				const c = document.createElement('canvas');
				c.width = b;
				c.height = Math.round((b * im.naturalHeight) / im.naturalWidth);
				const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
				x.fillStyle = '#fff';
				x.fillRect(0, 0, c.width, c.height);
				x.imageSmoothingQuality = 'high';
				x.drawImage(im, 0, 0, c.width, c.height);
				return c.toDataURL('image/webp', 0.86).split(',')[1];
			};
			return [fassung(1400), fassung(700)];
		});
		fs.writeFileSync(`${ZIEL}/${key}-1400.webp`, Buffer.from(gross, 'base64'));
		fs.writeFileSync(`${ZIEL}/${key}-700.webp`, Buffer.from(klein, 'base64'));
		console.log('✓', key, Math.round(Buffer.from(gross, 'base64').length / 1024), 'KB');
	} catch (e) {
		console.log('✗', key, String(/** @type {any} */ (e).message || e).slice(0, 140));
	} finally {
		await ctx.close();
	}
}
await browser.close();
