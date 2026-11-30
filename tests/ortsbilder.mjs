// Echte Beispielbilder für die Orts-Seiten (static/orte/<slug>.webp, 360 × 480, Stil „Stadtplan“).
// Vorher: npm run build && npm run preview
// Aufruf: node tests/ortsbilder.mjs [http://localhost:4173/]   (ALLE=1: alle Orte, sonst Handliste + ab 50.000 Einw.;
//         SLUG=bamberg: nur einer; NEU=1: vorhandene Bilder überspringen)
// Braucht Internet (Kartenkacheln). Schreibt am Ende src/lib/seo/ortsbilder.js (Liste der Orte mit Bild).
import { chromium } from 'playwright';
import fs from 'node:fs';
import { ALLE_ORTE } from '../src/lib/seo/alle-orte.js';
import { appHash } from '../src/lib/seo/seite.js';

const APP = process.argv[2] || 'http://localhost:4173/';
const ORDNER = 'static/orte';
fs.mkdirSync(ORDNER, { recursive: true });
const auswahl = ALLE_ORTE.filter((o) => (process.env.SLUG ? o.slug === process.env.SLUG : process.env.ALLE || o.typ === 'dorf' || !o.einwohner || o.einwohner >= 50000 || o.bundesland === 'Bayern'))
	.filter((o) => !(process.env.NEU && fs.existsSync(`${ORDNER}/${o.slug}.webp`)));
console.log(`${auswahl.length} Orte`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
let ok = 0;
for (const [i, o] of auswahl.entries()) {
	const page = await ctx.newPage();
	try {
		await page.goto(APP.replace(/\/?$/, '/') + appHash(o));
		await page.waitForFunction((t) => (document.getElementById('poster')?.textContent || '').includes(t), o.name.toUpperCase(), { timeout: 60000 });
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		// Entwurf wird 0,7 s nach dem Laden gespeichert
		await page.waitForFunction(() => !!localStorage.getItem('kartenstudio.entwurf.v1'), null, { timeout: 20000 });
		await page.waitForTimeout(900);
		const b64 = await page.evaluate(async () => {
			const d = JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || 'null');
			const u = await /** @type {any} */ (window).__entwurfVorschau(d, 720);
			const im = new Image();
			im.src = u;
			await im.decode();
			const c = document.createElement('canvas');
			c.width = 360;
			c.height = Math.round((360 * im.naturalHeight) / im.naturalWidth);
			const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
			x.fillStyle = '#fff';
			x.fillRect(0, 0, c.width, c.height);
			x.drawImage(im, 0, 0, c.width, c.height);
			return c.toDataURL('image/webp', 0.78).split(',')[1];
		});
		fs.writeFileSync(`${ORDNER}/${o.slug}.webp`, Buffer.from(b64, 'base64'));
		ok++;
		console.log(`✓ ${i + 1}/${auswahl.length} ${o.name}`);
	} catch (e) {
		console.log(`✗ ${o.name}: ${String(/** @type {any} */ (e).message || e).slice(0, 120)}`);
	} finally {
		await page.close();
	}
}
await browser.close();
const vorhanden = fs.readdirSync(ORDNER).filter((f) => f.endsWith('.webp')).map((f) => f.replace(/\.webp$/, '')).sort();
fs.writeFileSync('src/lib/seo/ortsbilder.js', `// Orte mit echtem Beispielbild (static/orte/<slug>.webp). Erzeugt mit tests/ortsbilder.mjs.\n/** @type {Set<string>} */\nexport const BILDER = new Set(${JSON.stringify(vorhanden)});\n`);
console.log(`${ok} Bilder neu, ${vorhanden.length} insgesamt`);
