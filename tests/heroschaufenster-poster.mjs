// Ganze Beispiel-Poster für das Hero-Schaufenster (Einträge mit `poster` in hero-schaufenster.ts):
// der echte Editor gestaltet das Poster (Ort, Ausschnitt, Stil, Text-Layout), das Bild wird genau auf das Papier im
// Raumfoto zugeschnitten → static/startseite/schau-<nr>-{700,1200}.webp.
// Aufruf: `npx vite dev --port 5180` laufen lassen, dann `node tests/heroschaufenster-poster.mjs` (braucht Internet;
// NUR=<nr>). Karten-Einträge erzeugt tests/heroschaufenster-bilder.mjs.
// Radio vor dem Poster: dort wird das Bild weiß – im Foto liegt es per `multiply` auf, Weiß ändert nichts.
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL = process.env.URL || 'http://localhost:5180/';
const ZIEL = 'static/startseite/';
// Papier im Raumfoto (Anteile des quadratischen Fotos, gemessen an hero-poster-1800.webp) – gleich in startseite-v2.css
const PAPIER = { x: 552 / 1800, y: 259 / 1800, w: 762 / 1800, h: 986 / 1800 };
const b = await chromium.launch();
const vorab = await b.newPage();
await vorab.goto(URL, { waitUntil: 'networkidle' });
await vorab.waitForTimeout(4000);
await vorab.waitForLoadState('networkidle');
const liste = await vorab.evaluate(async () => (await import('/src/lib/startseite/hero-schaufenster.ts')).SCHAUFENSTER.map((s, nr) => ({ ...s, nr })).filter((s) => s.poster));
await vorab.close();
for (const s of liste) {
	if (process.env.NUR && +process.env.NUR !== s.nr) continue;
	const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
	await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
	const p = await ctx.newPage();
	const h = `ort=${encodeURIComponent(s.name.toLowerCase())}&n=${encodeURIComponent(s.name)}&lat=${s.lat}&lon=${s.lon}&r=${encodeURIComponent(s.sub)}&t=stadt&stil=${s.stil}`;
	await p.goto(URL + '#' + h);
	await p.waitForSelector('#liveKarte canvas', { timeout: 90000 });
	await p.waitForTimeout(2500);
	await p.evaluate(([lo, la, km]) => { window.__ohneQuelle(true); window.__ansichtGeo(lo, la, km); }, [s.lon, s.lat, s.m / 1000]);
	if (s.poster.tl) {
		await p.evaluate(() => window.__bereich('text'));
		await p.waitForTimeout(600);
		await p.locator(`[data-tl="${s.poster.tl}"]`).first().click({ force: true });
		await p.waitForTimeout(1200);
	}
	await p.waitForTimeout(3500);
	const bilder = await p.evaluate(async ({ s, PAPIER }) => {
		await new Promise((r) => setTimeout(r, 1200));
		const d = JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || 'null');
		const S = d.S;
		S.title.text = s.poster.titel; S.title.on = true;
		S.sub.text = s.poster.sub; S.sub.on = !!s.poster.sub;
		S.note = { ...(S.note || {}), text: '', on: false };
		S.print = { k: '40x50', q: false };
		S.pins = [];
		const laden = async (u) => { const im = new Image(); im.src = u; await im.decode(); return im; };
		const poster = await laden(await window.__entwurfVorschau(d, 1600));
		const foto = await laden('/startseite/hero-poster-1800.webp');
		const aus = {};
		for (const W of [700, 1200]) {
			const H = Math.round((W * PAPIER.h) / PAPIER.w);
			const c = document.createElement('canvas'); c.width = W; c.height = H;
			const g = c.getContext('2d');
			g.imageSmoothingQuality = 'high';
			// Poster füllt das Papier (oben bündig, seitlich mittig beschnitten)
			const k = Math.max(W / poster.naturalWidth, H / poster.naturalHeight);
			g.drawImage(poster, (W - poster.naturalWidth * k) / 2, 0, poster.naturalWidth * k, poster.naturalHeight * k);
			// Radio links unten: dunkle Fotopixel → Poster dort weich weiß
			const f = document.createElement('canvas'); f.width = W; f.height = H;
			const fg = f.getContext('2d');
			const F = foto.naturalWidth;
			fg.drawImage(foto, PAPIER.x * F, PAPIER.y * F, PAPIER.w * F, PAPIER.h * F, 0, 0, W, H);
			const fd = fg.getImageData(0, 0, W, H).data;
			const pd = g.getImageData(0, 0, W, H);
			for (let y = Math.floor(H * 0.86); y < H; y++)
				for (let x = 0; x < Math.ceil(W * 0.2); x++) {
					const i = (y * W + x) * 4;
					const lum = 0.3 * fd[i] + 0.59 * fd[i + 1] + 0.11 * fd[i + 2];
					const a = Math.max(0, Math.min(1, (125 - lum) / 35));
					for (let c3 = 0; c3 < 3; c3++) pd.data[i + c3] = pd.data[i + c3] * (1 - a) + 255 * a;
				}
			g.putImageData(pd, 0, 0);
			aus[W] = c.toDataURL('image/webp', 0.82).split(',')[1];
		}
		return aus;
	}, { s, PAPIER });
	for (const W of [700, 1200]) fs.writeFileSync(`${ZIEL}schau-${s.nr}-${W}.webp`, Buffer.from(bilder[W], 'base64'));
	console.log('✓', s.nr, s.name, Math.round(Buffer.from(bilder[1200], 'base64').length / 1024) + ' KB');
	await ctx.close();
}
await b.close();
