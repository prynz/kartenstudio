// Hochauflösende Bilder für „So einfach geht's“ auf der Startseite (static/startseite/*.webp).
// Doppelte Auflösung, damit sie auch auf großen und scharfen Bildschirmen nicht pixelig wirken.
// Vorher: npm run build && npm run preview  ·  Aufruf: node tests/szenenbilder.mjs [url]  (braucht Internet)
import { chromium } from 'playwright';
import fs from 'node:fs';

const URL = process.argv[2] || 'http://localhost:4173/';
const ZIEL = 'static/startseite';
const STILE = ['stadtplan', 'navy', 'vintage', 'nachtgold'];
const POSTER = ['n-bamberg-stadtplan', 'n-nuernberg-gold', 'n-regensburg-schwarz', 'n-forchheim-hochzeit', 'n-siegritz-navy'];
fs.mkdirSync(ZIEL, { recursive: true });

const browser = await chromium.launch();
/** PNG im Browser als WebP speichern (höchstens maxB breit) */
async function speichern(page, png, datei, maxB, q = 0.86) {
	const webp = await page.evaluate(
		async ([b64, maxB, q]) => {
			const img = new Image();
			img.src = 'data:image/png;base64,' + b64;
			await img.decode();
			const k = Math.min(1, maxB / img.naturalWidth);
			const c = document.createElement('canvas');
			c.width = Math.round(img.naturalWidth * k);
			c.height = Math.round(img.naturalHeight * k);
			const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
			x.imageSmoothingQuality = 'high';
			x.drawImage(img, 0, 0, c.width, c.height);
			return c.toDataURL('image/webp', q).split(',')[1];
		},
		[png.toString('base64'), maxB, q]
	);
	const buf = Buffer.from(webp, 'base64');
	fs.writeFileSync(`${ZIEL}/${datei}.webp`, buf);
	console.log('✓', datei, Math.round(buf.length / 1024), 'KB');
}
const ruhig = async (page) => {
	await page.waitForTimeout(800);
	await page.waitForFunction(() => !document.getElementById('liveKarte')?.classList.contains('laedt'), null, { timeout: 60000 }).catch(() => {});
	await page.waitForTimeout(1200);
};

// 1) Kartenstile: hochformatiger Ausschnitt, Bamberg nah
if (!process.env.NUR || process.env.NUR === 'stil') {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 });
	await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
	const page = await ctx.newPage();
	await page.goto(URL);
	await page.fill('#lq', 'Bamberg');
	await page.click('#lgo');
	await page.waitForSelector('#lresults button', { timeout: 30000 });
	await page.click('#lresults button');
	await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
	await page.waitForFunction(() => typeof (/** @type {any} */ (window)).__bereich === 'function');
	await page.evaluate(() => (/** @type {any} */ (window)).__bereich('stil'));
	await page.evaluate(() => document.querySelector('#wzUmfang [data-z="kern"]')?.click());
	await page.waitForTimeout(800);
	const p = await page.locator('#poster').boundingBox();
	if (p) {
		await page.mouse.move(p.x + p.width / 2, p.y + p.height * 0.42);
		for (let i = 0; i < 3; i++) {
			await page.mouse.wheel(0, -240);
			await page.waitForTimeout(150);
		}
	}
	for (const id of STILE) {
		await page.click(`#nsBox [data-ls="${id}"]`);
		await ruhig(page);
		const r = await page.locator('#liveKarte').boundingBox();
		if (!r) continue;
		const h = Math.min(r.height * 0.92, r.width * 1.25);
		const w = h * 0.8;
		const png = await page.screenshot({ clip: { x: r.x + (r.width - w) / 2, y: r.y + (r.height - h) / 2, width: w, height: h } });
		await speichern(page, png, `stil-${id}`, 1000);
	}
	await ctx.close();
}

// 2) Fertige Poster (Wand, Bestellen) in hoher Auflösung
if (!process.env.NUR || process.env.NUR === 'poster') {
	for (const id of POSTER) {
		const ctx = await browser.newContext({ viewport: { width: 1200, height: 1100 }, deviceScaleFactor: 2 });
		await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
		const page = await ctx.newPage();
		await page.goto(URL);
		await page.waitForFunction(() => document.querySelectorAll('#bspStrip [data-id]').length > 0, null, { timeout: 30000 });
		await page.addStyleTag({ content: '.toast{display:none!important}' });
		await page.click(`#bspStrip [data-id="${id}"]`);
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		await ruhig(page);
		await page.waitForTimeout(1500);
		const png = await page.locator('#poster').screenshot({ type: 'png' });
		await speichern(page, png, `poster-${id}`, 900);
		await ctx.close();
	}
}
await browser.close();
