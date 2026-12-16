// Beispielstädte des Hero-Schaufensters als fertige Bilder (static/startseite/schau-<n>-{700,1200}.webp + schau.json).
// Warum: ein Bild überblendet auf der Grafikkarte; das große Karten-SVG musste der Browser bei jedem Bild neu malen
// (das Laufband stockte beim Wechsel). Erzeugen: `npx vite dev --port 5180` laufen lassen, dann
// `node tests/heroschaufenster-bilder.mjs`. Auf Weiß statt durchsichtig: im Foto liegt die Karte per
// `mix-blend-mode: multiply` auf dem Papier – Weiß ändert dabei nichts, die Dateien werden aber viel kleiner.
// (braucht Internet für die Kacheln; NUR=<nr> für eine Stadt).
import { chromium } from 'playwright';
import fs from 'fs';
const URL = process.env.URL || 'http://localhost:5180/';
const ZIEL = 'static/startseite/';
const B = 600; // CSS-px Breite, bei Pixeldichte 2 → 1200 px
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
await p.goto(URL, { waitUntil: 'networkidle' });
await p.waitForTimeout(4000); // Vite optimiert beim ersten Aufruf Abhängigkeiten und lädt dann neu
await p.waitForLoadState('networkidle');
const anzahl = await p.evaluate(async () => (await import('/src/lib/startseite/hero-schaufenster.ts')).SCHAUFENSTER.length);
const info = fs.existsSync(ZIEL + 'schau.json') ? JSON.parse(fs.readFileSync(ZIEL + 'schau.json', 'utf8')) : {};
for (let nr = 0; nr < anzahl; nr++) {
	if (process.env.NUR && +process.env.NUR !== nr) continue;
	let r;
	for (let versuch = 0; ; versuch++) {
	try {
	r = await p.evaluate(async ({ nr, B }) => {
		const m = await import('/src/lib/startseite/hero-karte.ts');
		const { SCHAUFENSTER, look } = await import('/src/lib/startseite/hero-schaufenster.ts');
		const s = SCHAUFENSTER[nr];
		if (s.poster) return { poster: true, name: s.name }; // ganze Poster: tests/heroschaufenster-poster.mjs
		const k = await m.heroKarte(m.ausschnittUm(s.lon, s.lat, s.m), 'galerie', 0, !s.form);
		document.getElementById('probe')?.remove();
		let st = document.getElementById('probe-stil');
		if (!st) {
			st = document.createElement('style'); st.id = 'probe-stil';
			st.textContent = 'html,body{background:transparent!important} body>*:not(#probe){visibility:hidden!important}';
			document.head.append(st);
		}
		const h = B / (790 / 902);
		const d = document.createElement('div'); d.id = 'probe';
		d.innerHTML = `<svg class="lp-h4-linien ${s.form}" style="${look(s.stil).vars};position:fixed;left:0;top:0;width:${B}px;height:${h}px;mix-blend-mode:normal;animation:none;transition:none;opacity:1;visibility:visible" viewBox="${k.vb}" preserveAspectRatio="xMidYMid slice">${k.svg}</svg>`;
		document.body.append(d);
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		return { name: s.name, weit: k.weit, h };
	}, { nr, B });
	break;
	} catch (e) { if (versuch > 3) throw e; await p.waitForTimeout(3000); await p.waitForLoadState('networkidle'); }
	}
	if (r.poster) { info[nr] = { name: r.name, poster: true }; continue; }
	await p.waitForTimeout(300);
	const png = await p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: B, height: r.h } });
	const bilder = await p.evaluate(async (daten) => {
		const img = new Image(); img.src = 'data:image/png;base64,' + daten; await img.decode();
		const aus = {};
		for (const w of [700, 1200]) {
			const c = document.createElement('canvas'); c.width = w; c.height = Math.round((w * img.naturalHeight) / img.naturalWidth);
			const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
			aus[w] = c.toDataURL('image/webp', 0.8).split(',')[1];
		}
		return aus;
	}, png.toString('base64'));
	for (const w of [700, 1200]) fs.writeFileSync(`${ZIEL}schau-${nr}-${w}.webp`, Buffer.from(bilder[w], 'base64'));
	info[nr] = { name: r.name, weit: r.weit };
	console.log(nr, r.name, 'weit:', r.weit, Math.round(Buffer.from(bilder[1200], 'base64').length / 1024) + ' KB');
}
fs.writeFileSync(ZIEL + 'schau.json', JSON.stringify(info, null, '\t') + '\n');
await b.close();
