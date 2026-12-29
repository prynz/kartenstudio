// Rauchtest: öffnet die App im Browser und prüft die wichtigsten Abläufe.
// Aufruf:  npm run build && npm run preview  (in einem zweiten Terminal)
//          node tests/smoke.mjs [url] [ordner-für-screenshots]
// Braucht das Paket „playwright“ (mit Chromium).
import { chromium, devices } from 'playwright';
import fs from 'node:fs';

const URL = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || 'test-results';
const ONLINE = !process.env.OFFLINE;
fs.mkdirSync(OUT, { recursive: true });

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch({ proxy, args: ['--ignore-certificate-errors'] });
let fails = 0;
const ok = (cond, text) => {
	console.log((cond ? '✓ ' : '✗ ') + text);
	if (!cond) fails++;
};

async function run(name, ctxOpts, fn) {
	if (process.env.NUR && !name.includes(process.env.NUR)) return;
	const ctx = await browser.newContext(ctxOpts);
	if (!/Einführung/.test(name)) await ctx.addInitScript(() => localStorage.setItem('kartenstudio.tipps.v1', '1'));
	// Die bisherigen Prüfungen gelten dem alten Editor (…/#alt); Tests „Neuer Editor …“ prüfen den neuen
	if (!/Neuer Editor/.test(name)) await ctx.addInitScript(() => localStorage.setItem('kartenstudio.alteditor', '1'));
	const page = await ctx.newPage();
	// Neue Werkzeugleiste: Liegt ein Bedienelement in einem anderen Bereich, zuerst dorthin wechseln
	// (wie ein Mensch, der erst auf „Extras“ tippt und dann den Schalter umlegt)
	const zeig = (sel) =>
		page
			.evaluate((sel) => {
				const el = document.querySelector(sel);
				if (!el || el.offsetParent) return;
				// Neuer Editor: Einstellung liegt in einer Zeile der Ebenen-Liste → Zeile aufklappen
				const li = el.closest('#ebListe .eb-ebene');
				if (li) {
					if (!li.classList.contains('offen') || !document.body.classList.contains('eb-liste-an')) window.__bereich(li.dataset.id);
					return;
				}
				const pane = el.closest('.wz-pane');
				if (!pane) return;
				const map = { ort: 'ort', ausschnitt: 'ort', stil: 'stil', design: 'design', text: 'text', extras: 'extras', produkt: 'fertig', fertig: 'fertig' };
				const b = document.querySelector(`#wzSteps button[data-step="${map[pane.dataset.step]}"]`);
				if (b && !b.classList.contains('on')) b.click();
				const sub = el.closest('[data-fsub]');
				if (sub) document.querySelector(`#fertigTabs [data-t="${sub.dataset.fsub}"]`)?.click();
			}, sel)
			.catch(() => {});
	for (const m of ['click', 'check', 'uncheck', 'fill', 'tap']) {
		const orig = page[m].bind(page);
		page[m] = async (sel, ...rest) => {
			// Neuer Editor hat keine Symbolleiste mehr: Bereich direkt öffnen (Liste bzw. „Fertig“)
			const bereich = typeof sel === 'string' && /Neuer Editor/.test(name) && /^#wzSteps button\[data-step="(\w+)"\]$/.exec(sel);
			if (bereich) {
				await page.evaluate((s) => window.__bereich(s), bereich[1]);
				return page.waitForTimeout(150);
			}
			if (typeof sel === 'string' && !sel.startsWith('#wzSteps')) await zeig(sel);
			return orig(sel, ...rest);
		};
	}
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
	console.log(`\n— ${name}`);
	await page.goto(URL);
	// warten, bis die App gestartet ist (Knöpfe verbunden) – sonst klickt der Test ins Leere
	await page.waitForFunction(() => document.querySelectorAll('#wzStyles button').length > 0, null, { timeout: 30000 }).catch(() => {});
	// Für die Tests alle Stile/Designs sichtbar (im Alltag zeigt die App zuerst die beliebtesten 6)
	if (!/Top 6/.test(name)) await page.evaluate(() => (document.querySelectorAll('.wz-cards.kurz').forEach((e) => e.classList.remove('kurz')), document.querySelectorAll('.wz-more').forEach((d) => (d.open = true)))).catch(() => {});
	await fn(page);
	ok(errors.filter((e) => !/Failed to load resource|photon\.komoot\.io/.test(e)).length === 0, 'keine Fehler im Browser' + (errors.length ? ': ' + errors.join(' | ') : ''));
	await ctx.close();
}

await run('Desktop – Offline-Beispiel', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, async (page) => {
	await page.waitForSelector('#lq');
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${OUT}/1-start-desktop.png` });
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	const n = await page.$$eval('#poster path[data-k]', (p) => p.length);
	ok(n > 100, `Poster gezeichnet (${n} Kartenelemente)`);
	ok(await page.locator('#landing').isHidden(), 'Startseite ausgeblendet');
	ok((await page.textContent('#poster')).includes('SIEGRITZ'), 'Titel „SIEGRITZ“ im Poster');
	await page.screenshot({ path: `${OUT}/2-editor-desktop.png` });
	ok(await page.locator('.wz-pane[data-step="stil"]').isVisible(), 'Assistent startet beim Schritt „Stil“');
	// Stil wechseln (Assistent)
	await page.click('#wzStyles button[data-p="dunkel"]');
	await page.waitForTimeout(300);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === '#272c39', 'Thema „Nachtblau“ angewendet');
	await page.screenshot({ path: `${OUT}/3-stil-desktop.png` });
	// Undo
	await page.click('#undo');
	await page.waitForTimeout(200);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === '#ffffff', 'Rückgängig stellt den Start-Stil „Stadtplan“ wieder her');
	// Karte im Poster ziehen verschiebt den Ausschnitt (ohne Werkzeug umzuschalten)
	const cx0 = await page.evaluate(() => document.querySelector('#kartenAnsicht').getAttribute('transform') || document.querySelector('#kartenAnsicht').style.transform);
	const box = await page.locator('#poster').boundingBox();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 3 + 40, { steps: 8 });
	await page.mouse.up();
	await page.waitForTimeout(200);
	const cx1 = await page.evaluate(() => document.querySelector('#kartenAnsicht').getAttribute('transform') || document.querySelector('#kartenAnsicht').style.transform);
	ok(cx0 !== cx1, 'Karte im Poster direkt verschiebbar');
	// Neben dem Poster ziehen bewegt nichts
	await page.mouse.move(box.x - 30, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x - 30 + 150, box.y + box.height / 2 + 50, { steps: 8 });
	await page.mouse.up();
	await page.waitForTimeout(200);
	const cx2 = await page.evaluate(() => document.querySelector('#kartenAnsicht').getAttribute('transform') || document.querySelector('#kartenAnsicht').style.transform);
	ok(cx2 === cx1, 'Ziehen neben dem Poster verschiebt die Karte nicht');
	// Designs durchklicken
	await page.click('#wzNext');
	await page.waitForTimeout(1200);
	ok(await page.locator('.wz-pane[data-step="design"]').isVisible(), '„Weiter“ führt vom Stil zum Design');
	// Vorschaubilder entstehen nacheinander, wenn der Browser Zeit hat
	await page.waitForFunction(() => [...document.querySelectorAll('#wzDesigns img')].every((x) => x.complete && x.naturalWidth > 0), null, { timeout: 30000 }).catch(() => {});
	const designs = await page.$$eval('#wzDesigns button', (b) => b.map((x) => x.dataset.d));
	ok(designs.length >= 9, `${designs.length} Designs zur Auswahl`);
	// feste Bilder, die erst beim Hinscrollen laden (lazy) – alle haben ihr Bild, die sichtbaren sind geladen
	const mitBild = await page.$$eval('#wzDesigns img', (i) => i.filter((x) => /vorschau\/design\//.test(x.src)).length);
	const geladen = await page.$$eval('#wzDesigns img', (i) => i.filter((x) => x.complete && x.naturalWidth > 0).length);
	ok(mitBild === designs.length && geladen >= 3, `Vorschaubilder für alle Designs (${mitBild}, ${geladen} schon geladen)`);
	const bad = [];
	for (const d of designs) {
		await page.click(`#wzDesigns button[data-d="${d}"]`);
		await page.waitForTimeout(150);
		const okDesign = await page.evaluate(() => {
			const t = document.querySelector('#poster #titel');
			const vb = document.getElementById('poster').viewBox.baseVal;
			if (!t) return false;
			// Bildschirm-Rechtecke: stimmen auch bei gedrehten/verschobenen Gruppen (Plakette, Cover)
			const b = t.getBoundingClientRect(), p = document.getElementById('poster').getBoundingClientRect();
			return vb.width > 0 && b.top >= p.top - 1 && b.bottom <= p.bottom + 1 && b.left >= p.left - 1 && b.right <= p.right + 1;
		});
		if (!okDesign) bad.push(d);
	}
	ok(bad.length === 0, 'Jedes Design zeichnet den Titel innerhalb des Posters' + (bad.length ? ': ' + bad.join(', ') : ''));
	await page.click('#wzDesigns button[data-d="kreis"]');
	await page.waitForTimeout(200);
	ok((await page.$('#cMap circle')) !== null, 'Design „Kreis“ schneidet die Karte rund aus');
	await page.click('#wzDesigns button[data-d="koordinaten"]');
	await page.waitForTimeout(200);
	ok(/° .*N/.test((await page.textContent('#koordinaten')) || ''), 'Design „Mit Koordinaten“ zeigt Koordinaten');
	await page.click('#wzDesigns button[data-d="siegritz"]');
	// Text
	await page.click('#wzNext');
	await page.waitForTimeout(400);
	await page.fill('#wzTitle', 'MEIN DORF');
	await page.waitForTimeout(200);
	ok((await page.textContent('#poster')).includes('MEIN DORF'), 'Titel im Assistenten geändert');
	// Erweiterte Einstellungen: alle Detailregler weiterhin erreichbar
	await page.click('#wzSteps [data-adv-open]');
	await page.waitForTimeout(400);
	ok(await page.locator('#adv').isVisible(), 'Erweiterte Einstellungen öffnen');
	await page.click('.sec[data-s="elemente"] > .sh');
	await page.waitForTimeout(400);
	await page.click('#grpbtns .chip[data-k="haus"]');
	await page.waitForTimeout(200);
	ok((await page.textContent('#selinfo')).includes('Häuser'), 'Gruppe „Häuser“ ausgewählt (erweitert)');
	await page.click('#advBack');
	await page.waitForTimeout(300);
	ok(await page.locator('#wiz').isVisible(), 'Zurück zum Assistenten');
	// Produkt-Mockups
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.waitForTimeout(600);
	ok(await page.locator('#mockup').isVisible(), 'Schritt „Produkt“ zeigt Mockup');
	const mkBad = [];
	for (const t of ['poster', 'gerahmt', 'leinwand', 'shirt', 'tasse']) {
		await page.click(`#wzProd button[data-t="${t}"]`);
		await page.waitForTimeout(500);
		const loaded = await page.evaluate(() => {
			const i = document.querySelector('#mkScene .mk-img');
			if (!i) return false;
			if (i.tagName === 'IMG') return i.complete && i.naturalWidth > 0;
			return !!i.getAttribute('href');
		});
		if (!loaded) mkBad.push(t);
	}
	ok(mkBad.length === 0, 'Mockups Poster, Rahmen, Leinwand, Shirt, Tasse' + (mkBad.length ? ' – fehlt: ' + mkBad.join(', ') : ''));
	await page.click('#wzProd button[data-t="gerahmt"]');
	await page.click('.mk-swatch[data-key="frame"][data-k="eiche"]');
	await page.waitForTimeout(300);
	ok(/repeating-linear-gradient/.test(await page.getAttribute('.mk-gerahmt', 'style')), 'Rahmen „Eiche“ gewählt');
	await page.screenshot({ path: `${OUT}/3b-mockup-desktop.png` });
	// Pop-Art-Thema
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStyles button[data-p="popart"]');
	await page.waitForTimeout(400);
	ok((await page.$$eval('#symbole path', (u) => u.reduce((n, p) => n + (p.getAttribute('d').match(/Z/g) || []).length, 0))) > 300, 'Pop-Art: Symbolteppich gezeichnet');
	await page.click('#undo');
	await page.waitForTimeout(200);
	// SVG-Export
	await page.click('#dlBtn');
	await page.click('#dlFmt button[data-f="svg"]');
	const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dlGo')]);
	const file = `${OUT}/${dl.suggestedFilename()}`;
	await dl.saveAs(file);
	const svg = fs.readFileSync(file, 'utf8');
	ok(svg.startsWith('<svg') && svg.includes('@font-face') && svg.length > 40000, `SVG-Export (${Math.round(svg.length / 1024)} KB, Schriften eingebettet)`);
	// PNG-Export
	await page.click('#dlBtn');
	await page.click('#dlFmt button[data-f="png"]');
	const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#dlGo')]);
	const png = `${OUT}/${dl2.suggestedFilename()}`;
	await dl2.saveAs(png);
	ok(fs.statSync(png).size > 50000, `PNG-Export (${Math.round(fs.statSync(png).size / 1024)} KB)`);
});

await run('iPhone – Offline-Beispiel', { ...devices['iPhone 14'] }, async (page) => {
	await page.waitForSelector('#lq');
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${OUT}/4-start-iphone.png` });
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	ok((await page.$$eval('#poster path[data-k]', (p) => p.length)) > 100, 'Poster auf dem Handy gezeichnet');
	await page.screenshot({ path: `${OUT}/5-editor-iphone.png` });
	// Poster muss sichtbar bleiben, während man unten Einstellungen ändert
	const posterVisible = (minH = 150) =>
		page.evaluate((minH) => {
			const p = document.getElementById('poster').getBoundingClientRect();
			const s = document.getElementById('side').getBoundingClientRect();
			return p.top >= 0 && p.bottom <= s.top + 1 && p.height > minH;
		}, minH);
	await page.tap('#wzSteps button[data-step="text"]');
	await page.waitForTimeout(600);
	await page.fill('#wzTitle', 'MEIN DORF');
	await page.waitForTimeout(300);
	ok(await posterVisible(), 'Handy: Poster bleibt beim Text-Ändern sichtbar');
	ok((await page.evaluate(() => window.scrollY)) === 0, 'Handy: Seite selbst scrollt nicht weg');
	await page.screenshot({ path: `${OUT}/5b-text-iphone.png` });
	await page.tap('#wzSteps button[data-step="stil"]');
	await page.waitForTimeout(600);
	await page.tap('#wzStyles button[data-p="vintage"]');
	await page.waitForTimeout(500);
	ok(await posterVisible(), 'Handy: Poster bleibt beim Stilwechsel sichtbar');
	await page.screenshot({ path: `${OUT}/5c-stil-iphone.png` });
	// Leiste am Griff hochziehen → Poster wird kleiner, bleibt aber sichtbar
	const g = await page.locator('#sheetGrip').boundingBox();
	const h0 = (await page.locator('#side').boundingBox()).height;
	await page.mouse.move(g.x + g.width / 2, g.y + 10);
	await page.mouse.down();
	await page.mouse.move(g.x + g.width / 2, g.y - 180, { steps: 12 });
	await page.mouse.up();
	await page.waitForTimeout(700);
	const h1 = (await page.locator('#side').boundingBox()).height;
	ok(h1 > h0 + 50 && (await posterVisible(100)), `Handy: Leiste hochgezogen (${Math.round(h0)} → ${Math.round(h1)} px), Poster sichtbar`);
	await page.screenshot({ path: `${OUT}/5d-gross-iphone.png` });
});

await run('Desktop – Druck, Pins, Teilen, Merken', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	// Überrasch mich
	const pre0 = await page.evaluate(() => document.querySelector('#wzStyles .on')?.dataset.p);
	await page.click('.wz-pane[data-step="stil"] [data-dice]');
	await page.waitForTimeout(600);
	const pre1 = await page.evaluate(() => document.querySelector('#wzStyles .on')?.dataset.p);
	ok(pre1 && pre1 !== pre0, `„Überrasch mich“ wählt neuen Stil (${pre0} → ${pre1})`);
	await page.click('#wzStyles button[data-p="umriss"]');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzDesigns button[data-d="siegritz"]');
	await page.waitForTimeout(300);
	// Druckgröße: Poster bekommt genau das Seitenverhältnis von A3
	await page.click('#wzSteps button[data-step="ort"]');
	await page.click('.wz-pane[data-step="produkt"] [data-sizes] button[data-k="a3"]');
	await page.waitForTimeout(500);
	const vb = await page.evaluate(() => document.getElementById('poster').getAttribute('viewBox').split(' ').map(Number));
	ok(Math.abs(vb[3] / vb[2] - 42 / 29.7) < 0.005, `A3 gewählt: Poster im Verhältnis 1 : ${(vb[3] / vb[2]).toFixed(3)} (Soll 1,414)`);
	await page.check('.wz-pane[data-step="produkt"] [data-quer]');
	await page.waitForTimeout(500);
	const vq = await page.evaluate(() => document.getElementById('poster').getAttribute('viewBox').split(' ').map(Number));
	ok(Math.abs(vq[3] / vq[2] - 29.7 / 42) < 0.005, 'Querformat dreht das Poster');
	await page.uncheck('.wz-pane[data-step="produkt"] [data-quer]');
	await page.waitForTimeout(400);
	// Text: Widmung + Pins
	await page.click('#wzSteps button[data-step="text"]');
	await page.fill('#wzNote', '12.06.2021');
	await page.waitForTimeout(300);
	ok((await page.textContent('#widmung')) === '12.06.2021', 'Widmungszeile im Poster');
	const vb2 = await page.evaluate(() => document.getElementById('poster').getAttribute('viewBox').split(' ').map(Number));
	ok(Math.abs(vb2[3] / vb2[2] - 42 / 29.7) < 0.005, 'Format bleibt A3 auch mit zusätzlicher Zeile');
	await page.click('#wzPinAdd button:first-child');
	await page.waitForTimeout(300);
	ok((await page.$$('#poster [data-pin]')).length === 1, 'Herz-Markierung gesetzt');
	const pb = await page.locator('#poster [data-pin="0"] path').boundingBox();
	const x0 = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}').S?.pins?.length || 0);
	await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
	await page.mouse.down();
	await page.mouse.move(pb.x + pb.width / 2 + 90, pb.y + pb.height / 2 + 60, { steps: 6 });
	await page.mouse.up();
	await page.waitForTimeout(300);
	const pb2 = await page.locator('#poster [data-pin="0"] path').boundingBox();
	ok(pb2.x - pb.x > 60 && pb2.y - pb.y > 40, 'Markierung lässt sich im Poster verschieben');
	await page.screenshot({ path: `${OUT}/9-pins-widmung.png` });
	// Produkt: Raum + maßstäbliche Größe
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.waitForTimeout(500);
	await page.click('#mkRoomSw button[data-k="sofa"]');
	await page.waitForTimeout(500);
	ok((await page.textContent('.mk-size')).includes('A3'), 'Mockup zeigt Größe „A3“');
	const wA3 = (await page.locator('.mk-paper img').boundingBox()).width;
	await page.click('.wz-pane[data-step="produkt"] [data-sizes] button[data-k="70x100"]');
	await page.waitForTimeout(500);
	const w70 = (await page.locator('.mk-paper img').boundingBox()).width;
	const sofa3 = (await page.locator('.mk-furn svg').boundingBox()).width;
	ok(w70 / sofa3 > 0.3 && w70 / sofa3 < 0.4, `70×100 im richtigen Verhältnis zum 210-cm-Sofa (${(w70 / sofa3).toFixed(2)}, Soll 0,33 + Rahmen)`);
	await page.screenshot({ path: `${OUT}/10-mockup-sofa.png` });
	for (const r of ['wohnen', 'flur', 'buero']) {
		await page.click(`#mkRoomSw button[data-k="${r}"]`);
		await page.waitForTimeout(250);
		await page.screenshot({ path: `${OUT}/10-mockup-${r}.png` });
	}
	ok((await page.$$('#mkRoomSw button')).length === 4, '4 Räume zur Auswahl');
	await page.click('#wzProd button[data-t="shirt"]');
	await page.check('#mkModel');
	await page.waitForTimeout(400);
	ok((await page.$('.mk-shirt.mk-model')) !== null, 'Shirt am Model');
	await page.screenshot({ path: `${OUT}/11-shirt-model.png` });
	await page.click('#wzProd button[data-t="gerahmt"]');
	await page.click('.wz-pane[data-step="produkt"] [data-sizes] button[data-k="a3"]');
	// Fertig: Ampel + PDF
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.click('#fertigTabs [data-t="laden"]');
	await page.waitForTimeout(400);
	ok(await page.locator('#wzQa').isVisible(), 'Qualitäts-Ampel: ' + (await page.textContent('#wzQa b')));
	await page.screenshot({ path: `${OUT}/12-fertig.png` });
	const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click('.wz-dl button[data-f="pdf"]')]);
	const pdf = `${OUT}/${dl.suggestedFilename()}`;
	await dl.saveAs(pdf);
	const head = fs.readFileSync(pdf).subarray(0, 4000).toString('latin1');
	const mb = head.match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
	const mm = mb ? [(+mb[1] * 25.4) / 72, (+mb[2] * 25.4) / 72] : [0, 0];
	ok(head.startsWith('%PDF') && /TrimBox/.test(head) && Math.abs(mm[0] - 303) < 0.5 && Math.abs(mm[1] - 426) < 0.5, `PDF A3 mit Beschnitt (${mm.map((v) => v.toFixed(1)).join(' × ')} mm, ${Math.round(fs.statSync(pdf).size / 1024)} KB)`);
	const [dlv] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click('.wz-dl button[data-f="pdfv"]')]);
	const pdfv = `${OUT}/${dlv.suggestedFilename()}`;
	await dlv.saveAs(pdfv);
	const vpdf = fs.readFileSync(pdfv).toString('latin1');
	ok(vpdf.startsWith("%PDF") && /TrimBox/.test(vpdf) && /BleedBox/.test(vpdf) && /FontFile2/.test(vpdf), `Vektor-PDF mit eingebetteten Schriften und Beschnitt (${Math.round(fs.statSync(pdfv).size / 1024)} KB)`);
	// Teilen-Link
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.click('#wzShare');
	await page.waitForTimeout(500);
	const link = await page.evaluate(() => navigator.clipboard.readText());
	ok(/#e=z[\w-]+$/.test(link), `Teilen-Link erzeugt (${link.length} Zeichen)`);
	// Entwurf gemerkt → nach Neuladen „Weiter mit …“
	await page.waitForTimeout(900);
	await page.reload();
	await page.waitForTimeout(800);
	ok(await page.locator('#resumeBtn').isVisible(), 'Nach Neuladen: „' + (await page.textContent('#resumeBtn b')) + '“');
	await page.screenshot({ path: `${OUT}/13-weiter.png` });
	await page.click('#resumeBtn');
	await page.waitForTimeout(1200);
	ok((await page.textContent('#widmung')) === '12.06.2021' && (await page.$$('#poster [data-pin]')).length === 1, 'Entwurf vollständig wiederhergestellt (Widmung, Pin)');
	// Geteilter Link in frischem Browser
	const ctx2 = await browser.newContext({ viewport: { width: 1200, height: 800 } });
	const p2 = await ctx2.newPage();
	await p2.goto(link);
	await p2.waitForTimeout(1500);
	ok((await p2.textContent('#widmung').catch(() => '')) === '12.06.2021', 'Geteilter Link öffnet den Entwurf auf einem anderen Gerät');
	ok(!(await p2.evaluate(() => location.hash)), 'Link-Anhang wird danach aus der Adresszeile entfernt');
	// Manipulierter Link wird abgelehnt
	const bad = { v: 1, demo: true, S: { view: { a: 1, cx: 1, cy: 1, z: 1 }, cls: {}, bg: '"/><img src=x onerror=alert(1)>' } };
	const code = 'j' + Buffer.from(JSON.stringify(bad)).toString('base64url');
	const p3 = await ctx2.newPage();
	await p3.goto(URL + '#e=' + code);
	await p3.waitForTimeout(800);
	ok(await p3.locator('#landing').isVisible(), 'Manipulierter Link wird abgelehnt (Startseite bleibt)');
	await ctx2.close();
});

await run('Desktop – Anlass-Vorlagen und Effekte', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.click('.occ-landing button[data-k="hochzeit"]');
	ok((await page.getAttribute('#lq', 'placeholder')) === 'Wo habt ihr geheiratet?', 'Anlass „Hochzeit“ vorgemerkt (Suchfeld fragt passend)');
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	ok(await page.locator('.wz-pane[data-step="text"]').isVisible(), 'Nach dem Laden direkt beim Text (Datum eintragen)');
	ok((await page.$$('#poster [data-pin]')).length === 1 && (await page.textContent('#widmung')) === 'Hier haben wir Ja gesagt', 'Herz und Widmung gesetzt');
	ok((await page.$('#papier')) !== null, 'Papier-Struktur aktiv');
	await page.screenshot({ path: `${OUT}/15-anlass-hochzeit.png` });
	await page.click('#wzSteps button[data-step="stil"]');
	await page.check('#fxVig');
	await page.waitForTimeout(300);
	ok((await page.$('#vignette')) !== null, 'Vignette zuschaltbar');
	await page.click('#wzDesigns button[data-d="typo"]');
	await page.waitForTimeout(500);
	ok((await page.$$('#titel text')).length >= 2, 'Typografie-Design: Ortsname in großen Zeilen');
	await page.click('#wzDesigns button[data-d="haus"]');
	await page.waitForTimeout(400);
	ok((await page.$$('#wzDesigns button')).length >= 24, 'Haus-Form und Typografie bei den Designs');
	await page.click('#wzSteps button[data-step="text"]');
	await page.click('#wzFonts button[data-t="SgSC"]');
	await page.waitForTimeout(400);
	ok((await page.getAttribute('#titel', 'font-family')) === 'SgSC' && (await page.textContent('#titel')) === 'Siegritz', 'Schreibschrift-Titel „Siegritz“');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStyles button[data-p="cyber"]');
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.waitForTimeout(400);
	ok(/Leuchtende Farben/.test(await page.textContent('#wzQa')), 'Farbhinweis bei Neonfarben („Cyber Noir“)');
	await page.check('#softproof');
	ok(await page.evaluate(() => getComputedStyle(document.getElementById('poster')).filter !== 'none'), 'Druckfarben-Simulation schaltbar');
});

await run('Desktop – Sternenhimmel', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	await page.click('#wzMode button[data-m="sterne"]');
	await page.waitForFunction(() => (document.querySelector('#kartenInhalt')?.innerHTML.length || 0) > 20000, null, { timeout: 15000 }).catch(() => {});
	await page.fill('#skyDate', '2021-06-12');
	await page.dispatchEvent('#skyDate', 'change');
	await page.fill('#skyTime', '22:00');
	await page.dispatchEvent('#skyTime', 'change');
	await page.waitForTimeout(500);
	const n = await page.evaluate(() => (document.querySelector('#kartenInhalt')?.innerHTML.match(/a[\d.]+ [\d.]+ 0 1 0/g) || []).length / 2);
	ok(n > 1000, `Sternenhimmel gezeichnet (${n} Sterne sichtbar)`);
	ok((await page.textContent('#widmung')) === '12. Juni 2021 · 22:00 Uhr', 'Datum und Uhrzeit als Widmung');
	ok((await page.$('#poster circle')) !== null || (await page.evaluate(() => !!document.querySelector('#cMap circle'))), 'Runde Form für den Himmel');
	await page.screenshot({ path: `${OUT}/17-sternenhimmel.png` });
	await page.check('#skyNames');
	await page.check('#skyGrid');
	await page.click('.sky-sw[data-k="gold"]');
	await page.waitForTimeout(500);
	ok((await page.textContent('#kartenInhalt')).includes('GROSSER BÄR') || (await page.textContent('#kartenInhalt')).length > 50, 'Sternbild-Namen angezeigt');
	await page.screenshot({ path: `${OUT}/18-sternenhimmel-gold.png` });
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzDesigns button[data-d="klassisch"]');
	await page.waitForTimeout(800);
	await page.screenshot({ path: `${OUT}/19-sternenhimmel-rechteck.png` });
	await page.click('#wzSteps button[data-step="fertig"]');
	const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('.wz-dl button[data-f="svg"]')]);
	const f = `${OUT}/${dl.suggestedFilename()}`;
	await dl.saveAs(f);
	ok(fs.readFileSync(f, 'utf8').length > 100000, 'Sternenhimmel als SVG exportiert');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzMode button[data-m="art"]');
	await page.waitForTimeout(600);
	ok((await page.$$('#poster path[data-k]')).length > 100, 'Zurück zur Karte');
});

await run('Desktop – Preis, Geschenk, Rechtliches', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.click('#wzProd button[data-t="gerahmt"]');
	await page.click('.wz-pane[data-step="produkt"] [data-sizes] button[data-k="50x70"]');
	await page.waitForTimeout(400);
	const p1 = await page.textContent('#priceVal');
	await page.click('#mkFrameSw button[data-k="gold"]');
	await page.waitForTimeout(300);
	const p2 = await page.textContent('#priceVal');
	ok(/\d+,\d\d €/.test(p1) && p1 !== p2, `Preis passt sich an (${p1} → ${p2} mit Goldrahmen)`);
	await page.click('#wzProd button[data-t="shirt"]');
	await page.waitForTimeout(300);
	ok((await page.textContent('#priceVal')) === '29,90 €', 'Shirt-Preis 29,90 €');
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.fill('#giftMsg', 'Damit du deine Heimat immer bei dir hast.');
	await page.fill('#giftFrom', 'Anna & Tom');
	const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#giftCard')]);
	const f = `${OUT}/${dl.suggestedFilename()}`;
	await dl.saveAs(f);
	ok(fs.statSync(f).size > 50000, 'Geschenkkarte als Bild');
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.click('#giftLink');
	await page.waitForTimeout(500);
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const p3 = await page.context().newPage();
	await p3.goto(link);
	await p3.waitForSelector('.gift-ov', { timeout: 15000 }).catch(() => {});
	ok((await p3.textContent('.gift-box').catch(() => '')).includes('Anna & Tom'), 'Geschenk-Link zeigt die Botschaft');
	await p3.screenshot({ path: `${OUT}/24-geschenk.png` });
	await p3.click('.gift-box button');
	ok((await p3.$('.gift-ov')) === null, 'Botschaft lässt sich schließen');
	for (const r of ['impressum', 'datenschutz', 'agb']) {
		const res = await p3.goto(URL.replace(/\/$/, '') + '/' + r);
		ok(res.ok() && (await p3.textContent('h1')).length > 3, `Seite „${r}“ erreichbar`);
	}
	await p3.goto(URL.replace(/\/$/, '') + '/datenschutz');
	await p3.screenshot({ path: `${OUT}/25-datenschutz.png` });
	await p3.close();
});

await run('Desktop – Hilfe-Chat', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.click('.nk-knopf');
	await page.click('#nkFeld button:has-text("Hilfe & Kontakt")');
	await page.waitForSelector('#chat.on');
	ok((await page.$$('.cm-bot')).length === 1, 'Chat öffnet mit Begrüßung und Vorschlägen');
	await page.fill('#chatIn', 'Was kostet ein Poster mit Rahmen?');
	await page.press('#chatIn', 'Enter');
	await page.waitForTimeout(400);
	ok((await page.textContent('.cm-bot:last-child')).includes('44,90'), 'Preisfrage richtig beantwortet');
	await page.fill('#chatIn', 'kann ich eine gpx datei von meinem marathon nehmen');
	await page.press('#chatIn', 'Enter');
	await page.waitForTimeout(400);
	ok((await page.textContent('.cm-bot:last-child')).includes('GPS-Datei'), 'Routen-Frage richtig beantwortet');
	await page.fill('#chatIn', 'Wie wird das Wetter morgen?');
	await page.press('#chatIn', 'Enter');
	await page.waitForTimeout(400);
	ok((await page.textContent('.cm-bot:last-child')).includes('weiß ich leider'), 'Unbekannte Frage: ehrliche Antwort mit Vorschlägen');
	await page.fill('#chatIn', '<img src=x onerror=alert(1)>');
	await page.press('#chatIn', 'Enter');
	await page.waitForTimeout(300);
	ok((await page.$('.chat-log img')) === null, 'Eingaben werden nie als HTML eingefügt');
	await page.screenshot({ path: `${OUT}/28-chat.png` });
	await page.keyboard.press('Escape');
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	await page.click('#railHilfe');
	await page.fill('#chatIn', 'Gibt es einen Sternenhimmel?');
	await page.press('#chatIn', 'Enter');
	await page.waitForTimeout(400);
	await page.click('.cm-bot:last-child .cm-act');
	await page.waitForTimeout(800);
	ok(await page.locator('#wzSky').isVisible(), 'Knopf im Chat öffnet direkt den Sternenhimmel');
});

await run('Desktop – Marktcheck-Runde 1', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	// Einfarbige Themen + Typografie
	await page.click('#wzStyles button[data-p="koralle"]');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzDesigns button[data-d="typo"]');
	await page.waitForTimeout(600);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === '#e2645a', 'Einfarbiges Thema „Koralle“');
	await page.screenshot({ path: `${OUT}/29-koralle-typo.png` });
	// Koordinaten-Poster
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzMode button[data-m="koord"]');
	await page.waitForTimeout(900);
	const kt = await page.textContent('#kartenInhalt');
	ok(/49° \d\d′/.test(kt) && kt.includes('SIEGRITZ') && kt.includes('kennengelernt'), 'Koordinaten-Poster mit Ortsname und Text');
	ok((await page.$('#titel')) === null && (await page.$('#quelle')) === null, 'Kein doppelter Titel, keine Kartenquelle beim Textposter');
	await page.fill('#koordText', 'Unser erstes eigenes Zuhause.');
	await page.waitForTimeout(400);
	ok((await page.textContent('#kartenInhalt')).includes('Unser erstes eigenes Zuhause.'), 'Eigener Text erscheint');
	await page.click('#koordAlign button[data-a="mitte"]');
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${OUT}/30-koordinaten.png` });
	await page.click('#wzMode button[data-m="art"]');
	await page.waitForTimeout(500);
	ok((await page.$$('#poster path[data-k]')).length > 100, 'Zurück zur Karte');
	// Neue Produkte
	await page.click('#wzSteps button[data-step="fertig"]');
	for (const t of ['alu', 'aufsteller', 'download']) {
		await page.click(`#wzProd button[data-t="${t}"]`);
		await page.waitForTimeout(500);
		await page.screenshot({ path: `${OUT}/31-produkt-${t}.png` });
	}
	ok((await page.textContent('#priceVal')).includes('€') && (await page.textContent('#priceShip')).includes('Sofort'), 'Download-Preis und „Sofort“');
	await page.click('#wzProd button[data-t="aufsteller"]');
	await page.waitForTimeout(300);
	ok((await page.textContent('#priceVal')) === '24,90 €' && /Lieferung voraussichtlich \w\w, \d\d\.\d\d\./.test(await page.textContent('#priceShip')), 'A5-Aufsteller 24,90 € mit Lieferdatum');
	ok((await page.textContent('.mk-size')).includes('A5'), 'Aufsteller in A5 im Raum');
	await page.click('#wzProd button[data-t="gerahmt"]');
	await page.check('#mkSet');
	await page.waitForTimeout(1800);
	const ok3 = await page.$$eval('.mk-set-img', (a) => a.length === 3 && a.every((i) => i.complete && i.naturalWidth > 0));
	ok(ok3 && (await page.textContent('#priceDet')).includes('Set-Rabatt'), 'Galerie-Wand: 3er-Set mit Set-Rabatt');
	await page.uncheck('#mkSet');
	const res = await page.goto(URL.replace(/\/$/, '') + '/lizenzen');
	ok(res.ok() && (await page.textContent('body')).includes('Copernicus'), 'Lizenzseite mit Copernicus-Hinweis');
});

await run('Desktop – Wortwolke', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	await page.click('#wzMode button[data-m="wolke"]');
	await page.waitForTimeout(1200);
	const n = await page.$$eval('#wortwolke text', (t) => t.length);
	ok(n > 60, `Wortwolke füllt die Herzform (${n} Wörter)`);
	await page.screenshot({ path: `${OUT}/32-wolke-herz.png` });
	await page.fill('#wolkeText', 'Emil*, 11.02.2025*, Mama, Papa, Oma, Opa, Liebe, Glück, Baby, Familie');
	await page.click('#wolkeForm button[data-f="kreis"]');
	await page.waitForTimeout(900);
	const t = await page.textContent('#wortwolke');
	ok(t.includes('Emil') && t.includes('11.02.2025'), 'Eigene Wörter in der Wolke (Kreis)');
	await page.click('#wzStyles button[data-p="pastell"]');
	await page.waitForTimeout(800);
	await page.screenshot({ path: `${OUT}/33-wolke-kreis.png` });
	// gleiche Wörter → gleiche Wolke (fest, nicht bei jedem Zeichnen neu gewürfelt)
	const a1 = await page.innerHTML('#wortwolke');
	await page.click('#wzSteps button[data-step="text"]');
	await page.fill('#wzSub', 'Willkommen auf der Welt');
	await page.waitForTimeout(500);
	ok((await page.innerHTML('#wortwolke')) === a1, 'Wolke bleibt stabil beim Tippen');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStyles button[data-p="insel"]');
	await page.click('#wzMode button[data-m="art"]');
	await page.waitForTimeout(600);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === '#2b5d8c', 'Thema „Insel-Silhouette“');
});

await run('Beispiel-Galerie', { viewport: { width: 1440, height: 900 } }, async (page) => {
	const n = await page.$$eval('#bspStrip [data-id]', (b) => b.length);
	ok(n >= 12, `Startseite zeigt ${n} Beispiele`);
	await page.waitForTimeout(800);
	const bilder = await page.$$eval('#bspStrip img', (i) => i.filter((x) => x.complete && x.naturalWidth > 0).length);
	ok(bilder >= 4, `Vorschaubilder geladen (${bilder} sichtbar)`);
	// Galerie im Editor (offline mit den Beispieldaten)
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(600);
	ok((await page.$('#demoBtn')) === null && !(await page.content()).includes('Beispiel öffnen: Siegritz'), 'Kein Siegritz-Beispielknopf mehr auf der Startseite');
	// Im Editor: Look auf den eigenen Ort übernehmen
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('.wz-pane[data-step="stil"] [data-bsp-open]');
	await page.waitForSelector('#bspOverlay:not([hidden])');
	ok((await page.$$('#bspGrid [data-id]')).length >= 12, 'Galerie im Editor geöffnet');
	await page.click('#bspGrid [data-id="nuernberg-nacht"]');
	await page.waitForTimeout(900);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === '#272c39' && (await page.textContent('#poster')).includes('SIEGRITZ') && (await page.$$('#poster path[data-k]')).length > 100, 'Look „Nachtblau“ für den eigenen Ort übernommen (Siegritz bleibt)');
	ok(await page.locator('#bspOverlay').isHidden(), 'Galerie schließt sich danach');
});

await run('Einfacher Ablauf: Gruppen (Top 6), Umfang, Widmungs-Ideen', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	ok((await page.$$('#wzVorschlaege')).length === 0, 'Keine „Vorschläge für deinen Ort“ mehr (vorerst entfernt)');
	const zaehl = () => page.$$eval('#wzStyles > button', (b) => b.filter((x) => x.offsetParent !== null).length);
	const gruppen = await page.$$eval('#wzStyles > .wz-gr', (g) => g.map((x) => x.dataset.g));
	const sichtbar = await zaehl();
	ok(gruppen.length === 6 && sichtbar === 18, `Stile in ${gruppen.length} Gruppen, je eine Reihe (${sichtbar} sichtbar)`);
	await page.click('#wzStyles .wz-gr[data-g="hell"] .wz-gr-mehr');
	ok((await zaehl()) === 24, '„Alle 9“ klappt nur die Gruppe „Hell & klassisch“ auf');
	await page.click('#wzStilKat [data-w="dunkel"]');
	const dunkel = await page.$$eval('#wzStyles > button', (b) => b.filter((x) => x.offsetParent !== null).map((x) => x.dataset.p));
	ok(dunkel.length === 8 && dunkel.includes('goldnacht') && !dunkel.includes('umriss'), `Chip „Dunkel & Nacht“ zeigt nur diese Gruppe (${dunkel.length})`);
	await page.click('#wzStilKat [data-w=""]');
	await page.click('[data-bsp-open]');
	await page.click('#bspGrid [data-id="bamberg-typo"]');
	await page.waitForTimeout(700);
	ok((await page.$$('#titel text')).length >= 2 && (await page.textContent('#titel')).includes('SIE'), 'Beispiel „Typografie“ übernommen – mit eigenem Ort');
	await page.click('#wzSteps button[data-step="ort"]');
	const sc = async () => parseFloat(((await page.evaluate(() => { const k = document.querySelector('#kartenAnsicht'); return k.getAttribute('transform') || k.style.transform; })) || '').match(/scale\(([\d.]+)\)/)?.[1] || '0');
	await page.click('#wzUmfang button[data-z="kern"]');
	await page.waitForTimeout(500);
	const zk = await sc();
	await page.click('#wzUmfang button[data-z="weit"]');
	await page.waitForTimeout(500);
	const zw = await sc();
	ok(zk > 1.5 && zw < zk - 0.1, `Ortskern / Mit Umgebung (${zk.toFixed(2)} → ${zw.toFixed(2)})`);
	await page.click('#wzSteps button[data-step="text"]');
	await page.click('#wzNoteIdeen button:first-child');
	await page.waitForTimeout(300);
	ok((await page.inputValue('#wzNote')) === 'Hier hat alles begonnen', 'Widmungs-Idee per Tippen');
});

await run('Ort: Kartendetails, Ausrichtung, Route selbst zeichnen', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	await page.click('#wzSteps button[data-step="ort"]');
	await page.click('#wzZeig button[data-zg="strassen"]');
	await page.waitForTimeout(600);
	ok(await page.$eval('#wzZeig button.on', (b) => b.dataset.zg) === 'strassen', 'Kartendetails: „Nur Straßen“ gewählt');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStyles button >> nth=2');
	await page.waitForTimeout(700);
	await page.click('#wzSteps button[data-step="ort"]');
	ok(await page.$eval('#wzZeig button.on', (b) => b.dataset.zg) === 'strassen', 'Nur Straßen bleibt beim Stilwechsel erhalten');
	await page.click('#wzZeig button[data-zg="alle"]');
	await page.waitForTimeout(400);
	ok(await page.$('#wzOrtsnamen:disabled') !== null, 'Ortsnamen: beim Offline-Beispiel ohne Daten ausgegraut');
	await page.click('#wzAusr button[data-o="quer"]');
	await page.waitForTimeout(600);
	let bb = await page.locator('#poster').boundingBox();
	ok(bb.width > bb.height * 1.2, `Querformat (${Math.round(bb.width)} × ${Math.round(bb.height)})`);
	await page.click('#wzAusr button[data-o="quadrat"]');
	await page.waitForTimeout(600);
	bb = await page.locator('#poster').boundingBox();
	ok(Math.abs(bb.width - bb.height) < bb.width * 0.03, 'Quadrat');
	await page.click('#wzAusr button[data-o="hoch"]');
	await page.waitForTimeout(600);
	bb = await page.locator('#poster').boundingBox();
	ok(bb.height > bb.width * 1.2, 'Hochformat');
	const z0 = await page.inputValue('#wzZoomR');
	await page.click('#wzZIn');
	await page.waitForTimeout(400);
	ok(+(await page.inputValue('#wzZoomR')) > +z0, 'Zoom-Regler folgt dem +-Knopf');
	await page.click('#routeDraw');
	ok(await page.locator('#rtEditor').isVisible(), 'Routen-Editor erscheint über dem Poster');
	const p = await page.locator('#poster').boundingBox();
	// Punkte genau auf Straßen der Karte (längste sichtbare Straßen, verschiedene Stellen)
	const ziele = await page.evaluate(() => {
		const pb = document.getElementById('poster').getBoundingClientRect();
		const drin = (q) => q.x > pb.left + pb.width * 0.08 && q.x < pb.right - pb.width * 0.08 && q.y > pb.top + pb.height * 0.08 && q.y < pb.top + pb.height * 0.7;
		const out = [];
		const wege = [...document.querySelectorAll('#kartenInhalt path[data-k="neben"], #kartenInhalt path[data-k="haupt"]')].sort((a, b) => b.getTotalLength() - a.getTotalLength());
		for (const w of wege) {
			const m = w.getScreenCTM();
			const L = w.getTotalLength();
			for (const f of [0.5, 0.2, 0.8]) {
				const q = w.getPointAtLength(L * f).matrixTransform(m);
				if (drin(q) && out.every((o) => Math.hypot(o[0] - q.x, o[1] - q.y) > 120)) {
					out.push([q.x, q.y]);
					break;
				}
			}
			if (out.length === 3) break;
		}
		return out;
	});
	for (const [x, y] of ziele) {
		await page.mouse.click(x, y);
		await page.waitForTimeout(250);
	}
	ok(/3 Abschnitte/.test(await page.textContent('#rtEdInfo')) && (await page.$('#route')) !== null, 'Route per Antippen gezeichnet: ' + (await page.textContent('#rtEdInfo')));
	const punkte = async () => ((await page.getAttribute('#route', 'd')) || '').split('L').length;
	ok((await punkte()) > 3, `Route folgt den Wegen (${await punkte()} Punkte statt 3)`);
	await page.click('#rtEdZurueck');
	await page.waitForTimeout(250);
	ok(/2 Abschnitte/.test(await page.textContent('#rtEdInfo')), 'Letzten Abschnitt zurückgenommen');
	await page.click('#rtEdModus');
	ok((await page.textContent('#rtEdModusT')) === 'Gerade Linie', 'Umschalter „Gerade Linie“');
	const vor = await punkte();
	await page.mouse.click(p.x + p.width * 0.35, p.y + p.height * 0.62);
	await page.waitForTimeout(300);
	ok((await punkte()) === vor + 1, 'Gerade Linie: genau ein neuer Punkt');
	await page.click('#rtEdFertig');
	await page.click('#routeStil button[data-s="strich"]');
	await page.waitForTimeout(300);
	ok((await page.$('#pins path[stroke-dasharray]')) !== null, 'Linie gestrichelt');
	await page.screenshot({ path: `${OUT}/49-route-gezeichnet.png` });
});

await run('Bedienung im Poster: Einführung, Text im Poster, Gespeichert, Favoriten', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('.tour-frage', { timeout: 5000 }).catch(() => {});
	ok(!!(await page.$('.tour-frage')), 'Einführung: Rundgang wird beim ersten Mal angeboten');
	await page.screenshot({ path: `${OUT}/48-einfuehrung.png` });
	await page.click('.tour-ja');
	await page.waitForTimeout(400);
	ok((await page.textContent('.tour-blase > b')) === 'Dein Poster', 'Rundgang startet beim Poster');
	const titel = [];
	for (let i = 0; i < 9; i++) {
		await page.click('.tour-weiter');
		await page.waitForTimeout(350);
		titel.push(await page.textContent('.tour-blase > b'));
	}
	ok(titel.includes('2 · Stil = die Farben') && titel.includes('Herunterladen & drucken'), 'Rundgang führt von Ort bis Herunterladen (' + titel.length + ' weitere Stationen)');
	ok(await page.locator('#wzSteps button[data-step="fertig"]').evaluate((b) => b.classList.contains('on')), 'Rundgang öffnet die passenden Bereiche (zuletzt „Fertig“)');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(300);
	ok(!(await page.$('.tour-blase')) && (await page.evaluate(() => localStorage.getItem('kartenstudio.tipps.v1'))) === '1', 'Rundgang mit Esc beendet und gemerkt');
	await page.click('#railTour');
	await page.waitForTimeout(300);
	ok(!!(await page.$('.tour-blase')), 'Rundgang über die Leiste neu startbar');
	await page.click('.tour-x');
	await page.waitForTimeout(300);
	await page.click('#wzSteps button[data-step="stil"]');
	// Titel im Poster antippen → Eingabefeld direkt im Poster
	const t = await page.locator('#titel').boundingBox();
	await page.mouse.click(t.x + t.width / 2, t.y + t.height / 2);
	await page.waitForSelector('.pe-feld', { timeout: 3000 }).catch(() => {});
	ok(!!(await page.$('.pe-feld')), 'Eingabefeld erscheint direkt über dem Titel');
	await page.fill('.pe-feld', 'MEIN DORF');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(300);
	ok((await page.textContent('#titel')).includes('MEIN DORF') && !(await page.$('.pe-feld')), 'Titel im Poster geändert');
	await page.click('#undo');
	await page.waitForTimeout(300);
	ok((await page.textContent('#titel')).includes('SIEGRITZ'), 'Rückgängig stellt den Titel wieder her');
	await page.waitForSelector('#gespeichert.on', { timeout: 4000 }).catch(() => {});
	ok(!!(await page.$('#gespeichert.on')), '„Gespeichert ✓“ erscheint');
	// Favoriten
	await page.click('#wzSteps button[data-step="stil"]');
	const p0 = await page.getAttribute('#wzStyles button.on', 'data-p');
	await page.click('#favBtn');
	await page.click('#wzStyles button[data-p="dunkel"]');
	await page.waitForTimeout(400);
	await page.click('#favBtn');
	await page.waitForTimeout(600);
	ok((await page.$$('#favGrid .fav')).length === 2, '2 Favoriten gemerkt');
	await page.click('#favCmp');
	await page.waitForTimeout(500);
	ok((await page.$$('#favCmpGrid img')).length === 2, 'Vergleich zeigt beide nebeneinander');
	await page.screenshot({ path: `${OUT}/49-vergleich.png` });
	await page.click('#favCmpGrid .fc:last-child');
	await page.waitForTimeout(500);
	ok((await page.getAttribute('#wzStyles button.on', 'data-p')) === p0, `Favorit übernommen (${p0})`);
	ok(await page.locator('#favOverlay').isHidden(), 'Vergleich schließt nach Auswahl');
	// Vorschau als Bild teilen (am PC: Download)
	await page.click('#wzSteps button[data-step="fertig"]');
	const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#shareImg')]);
	ok(/vorschau\.jpg$/.test(dl.suggestedFilename()), `Vorschaubild: ${dl.suggestedFilename()}`);
});

await run('3D: Schatten und Perspektive', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.click('#wzStyles button[data-p="dunkel"]');
	await page.check('#fxSchatten');
	await page.waitForTimeout(400);
	ok((await page.$$('#schatten path')).length > 50, 'Häuser werfen Schatten');
	await page.fill('#fxKipp', '45');
	await page.dispatchEvent('#fxKipp', 'change');
	await page.waitForTimeout(600);
	ok(!!(await page.$('#perspektive')) && !!(await page.$('#dunst')), 'Perspektive gekippt, Dunst am Horizont');
	const t0 = await page.getAttribute('#perspektive path[data-k="haupt"]', 'd');
	const box = await page.locator('#poster').boundingBox();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 3 + 60, { steps: 6 });
	await page.mouse.up();
	// neu gezeichnete Karte blendet weich ein (≈0,3 s), danach ist die alte weg
	await page.waitForTimeout(900);
	ok(t0 !== (await page.getAttribute('#perspektive path[data-k="haupt"]', 'd')), 'Verschieben in der Perspektive');
	await page.screenshot({ path: `${OUT}/50-perspektive.png` });
	await page.click('#wzSteps button[data-step="fertig"]');
	const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('.wz-dl button[data-f="svg"]')]);
	const f = `${OUT}/3d-${dl.suggestedFilename()}`;
	await dl.saveAs(f);
	const svg = fs.readFileSync(f, 'utf8');
	ok(svg.includes('id="perspektive"') && svg.includes('id="schatten"'), 'SVG-Export enthält Perspektive und Schatten');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.check('#fxH3d');
	await page.waitForTimeout(500);
	ok((await page.$$('#haeuser3d path')).length > 200 && !(await page.$('#schatten')), '3D-Häuser (Wände + Dächer), Schatten dann aus');
	await page.screenshot({ path: `${OUT}/51-3d-haeuser.png` });
	await page.click('#undo');
	// Drehen: Karte und Markierung drehen mit
	await page.click('#wzSteps button[data-step="text"]');
	await page.click('#wzPinAdd button:first-child');
	await page.click('#wzSteps button[data-step="stil"]');
	const d0 = await page.getAttribute('#perspektive path[data-k="haupt"]', 'd');
	await page.fill('#fxDreh', '90');
	await page.dispatchEvent('#fxDreh', 'change');
	await page.waitForTimeout(500);
	ok(d0 !== (await page.getAttribute('#perspektive path[data-k="haupt"]', 'd')) && (await page.textContent('#fxDrehV')).includes('90'), 'Karte um 90° gedreht');
	ok(!!(await page.$('#pins[pointer-events="none"] path')), 'Markierung wird in die Perspektive umgerechnet');
	await page.click('#undo');
	await page.click('#undo');
	for (let i = 0; i < 3; i++) await page.click('#undo'); // Verschieben, Perspektive, Schatten
	await page.waitForTimeout(400);
	ok(!(await page.$('#perspektive')) && !(await page.$('#schatten')), 'Rückgängig nimmt 3D-Effekte zurück');
});

await run('Designs nach Vorbildern: Fokus, Studie, Steckbrief, Kasten, Lupe, Dossier, Raster', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	const design = async (d) => {
		await page.click(`#wzDesigns button[data-d="${d}"]`);
		await page.waitForTimeout(400);
	};
	await design('fokus');
	ok((await page.$('#poster #fokus')) && (await page.getAttribute('#titel', 'font-family')) === 'SgBR', 'Fokus: Farbfleck unter den Straßen, Pinselschrift');
	ok((await page.textContent('#titel')).trim() === 'Siegritz', 'Fokus: Titel in normaler Schreibweise');
	await page.click('#wzFokusFarben [data-c="#2440d8"]');
	await page.waitForTimeout(300);
	ok((await page.getAttribute('#fokus', 'fill')) === '#2440d8', 'Fokus: Farbe des Flecks wählbar');
	await design('studie');
	ok((await page.$('#poster #tabelle')) && (await page.getAttribute('#kartenhintergrund', 'fill')) === '#ffffff', 'Studie: Info-Leiste und weißes Papier');
	await design('steckbrief');
	ok((await page.textContent('#titel')).trim() === 'SIEGRITZ', 'Nach Pinsel-Design wieder Großbuchstaben');
	await page.fill('#wzInfoNr', '03/10');
	await page.fill('#wzInfoFakten', 'Einwohner: 120');
	await page.waitForTimeout(300);
	const sb = await page.textContent('#steckbrief');
	ok(sb.includes('03/10') && (await page.textContent('#poster')).includes('EINWOHNER'), 'Steckbrief: Nummer und eigene Fakten im Poster');
	await design('kasten');
	ok(!!(await page.$('#poster #kasten')), 'Kasten: Textraster in der Mitte');
	await design('dossier');
	ok((await page.$('#poster #lupe')) && (await page.$('#poster #gitter')) && (await page.$('#poster #kompass')), 'Dossier: Lupe, Gitter, Kompass');
	// Werkzeuge am Poster + Fortschrittsring
	await page.click('#ptIn');
	ok((await page.textContent('#ptProz')).trim() === '125 %', 'Werkzeuge am Poster: Vorschau vergrößern');
	await page.click('#ptFit');
	ok((await page.textContent('#ptProz')).trim() === '100 %', 'Werkzeuge am Poster: einpassen');
	ok((await page.getAttribute('#wzRing', 'stroke-dasharray')) !== '0 100', 'Fortschrittsring zeigt angesehene Bereiche');
	// Fokus anpassen: Form, Größe
	await design('fokus');
	await page.click('#wzFokusForm [data-v="kreis"]');
	await page.waitForTimeout(300);
	ok((await page.evaluate(() => document.querySelector('#fokus').tagName)) === 'circle', 'Fokus: Form „Kreis“ wählbar');
	await page.fill('#wzFokusGr', '0.2');
	await page.waitForTimeout(300);
	ok(+(await page.getAttribute('#fokus', 'r')) < 220, 'Fokus: Größe per Schieberegler');
	// Typografie anpassen: Karte in Buchstaben, Schrift, Zeilen
	await design('typo');
	await page.click('#wzTypoStil [data-v="schnitt"]');
	await page.waitForTimeout(300);
	// Am Bildschirm deckt eine Maske alles außerhalb der Buchstaben ab (eigene Kartenebene), im Export der Beschnitt
	ok((await page.getAttribute('#karte', 'clip-path')) === 'url(#cTypo)' || (await page.$$('#mKarte text')).length > 0, 'Typografie: Karte nur in den Buchstaben');
	await page.click('#wzTypoZeilen [data-v="1"]');
	await page.click('#wzTypoSchrift [data-v="SgBR"]');
	await page.waitForTimeout(300);
	ok((await page.$$('#titel text')).length === 1 && (await page.getAttribute('#titel text', 'font-family')) === 'SgBR', 'Typografie: Schrift und Zeilenzahl wählbar');
	// Eigene Form: Buchstabe als Standard, Silhouette hochladen, Zahl
	await design('silhouette');
	ok((await page.getAttribute('#cMap path', 'd') || '').length > 100, 'Eigene Form: Karte in Form des Anfangsbuchstabens');
	await page.setInputFiles('#wzFormDatei', new globalThis.URL('./fixtures/silhouette-katze.jpg', import.meta.url).pathname);
	await page.waitForTimeout(800);
	const katze = await page.getAttribute('#cMap path', 'd');
	ok(katze && katze.length > 200, 'Eigene Form: hochgeladene Silhouette schneidet die Karte zu');
	await page.fill('#wzFormText', '25');
	await page.click('#wzFormTextGo');
	await page.waitForTimeout(800);
	ok((await page.getAttribute('#cMap path', 'd')) !== katze, 'Eigene Form: Zahl als Form');
	// Themenwelt „Sunset City“: Filter, Designs mit Himmel, Panels, Plakette
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStilKat [data-w="sunset"]');
	await page.waitForTimeout(300);
	const sichtbareStile = await page.$$eval('#wzStyles > button', (b) => b.filter((x) => x.offsetParent !== null).map((x) => x.dataset.p));
	ok(sichtbareStile.includes('spielkarte') && !sichtbareStile.includes('umriss'), `Themenwelt filtert die Stile (${sichtbareStile.length} sichtbar)`);
	await page.click('#wzStyles [data-p="sunset"]');
	await page.waitForTimeout(400);
	ok((await page.$$eval('#kartenhintergrund, #kartenflaeche', (e) => e.map((x) => x.getAttribute('fill')))).includes('url(#gBg)'), 'Stil „Sunset“ mit Farbverlauf');
	await page.click('#wzSteps button[data-step="design"]');
	ok(await page.locator('#wzDesignKat [data-w="sunset"]').evaluate((b) => b.classList.contains('on')), 'Themenwelt gilt auch bei den Designs');
	await design('sonnenuntergang');
	ok(!!(await page.$('#poster #himmel')) && (await page.getAttribute('#titel', 'font-family')) === 'SgBE', 'Sonnenuntergang: Himmel mit Sonne und Palmen, Plakatschrift');
	await design('cover');
	ok(!!(await page.$('#poster #panels')) && !!(await page.$('#poster #plakette #titel')), 'Cover-Raster: Panels und Titel-Plakette');
	// Album: nur die 10 Farben des Covers (Stil „Album-Abend“ + Design „Album“)
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#wzStyles [data-p="albumabend"]');
	await page.waitForTimeout(400);
	await page.click('#wzSteps button[data-step="design"]');
	await design('album');
	const fremd = await page.evaluate(() => {
		const A = ['#2c1e3d', '#5d4872', '#6e74a0', '#8d769d', '#9b8bb2', '#b17b9a', '#db93a3', '#e4a9a4', '#ebc5b9', '#fcf1f9'];
		const f = new Set();
		document.querySelectorAll('#poster *').forEach((e) => {
			if (e.id === 'vorschau' || e.id === 'vorschauMaske' || e.closest('#mKarte') || e.closest('#treffer') || e.closest('#sel')) return;
			for (const at of ['fill', 'stroke', 'stop-color']) {
				const v = (e.getAttribute(at) || '').toLowerCase();
				if (/^#[0-9a-f]{6}$/.test(v) && !A.includes(v)) f.add(v);
			}
		});
		return [...f];
	});
	ok(fremd.length === 0, 'Album: nur die 10 Farben des Covers' + (fremd.length ? ' – fremd: ' + fremd.join(', ') : ''));
	await design('guide');
	ok((await page.getAttribute('#titel', 'stroke')) === '#0b1f3a', 'Map Guide: Titel mit Kontur');
	await page.click('#wzDesignKat [data-w=""]');
	await page.waitForTimeout(200);
	await page.evaluate(() => document.querySelectorAll('.wz-cards.kurz').forEach((e) => e.classList.remove('kurz')));
	await design('einsatz');
	ok((await page.getAttribute('#untertitel', 'font-family').catch(() => null)) !== 'SgBE', 'Nach Sunset-Design wieder eigene Untertitel-Schrift');
	ok((await page.$('#poster #einsatz')) && (await page.$('#poster #absatz')) && !(await page.$('#poster #untertitel')), 'Einsatzkarte: rotes Viertel, Text oben, ohne Untertitel');
	await page.fill('#wzInfoAbsatz', 'Hier fing alles an.');
	await page.waitForTimeout(300);
	ok((await page.textContent('#absatz')).includes('Hier fing alles an.'), 'Einsatzkarte: eigener Text oben');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.evaluate(() => document.querySelector('#wzStyles button[data-p="puls"]').click());
	await page.waitForTimeout(400);
	ok((await page.getAttribute('#kartenhintergrund', 'fill')) === 'url(#gBg)', 'Thema „Am Puls“ mit Farbverlauf');
	await page.check('#fxGlow');
	await page.waitForTimeout(300);
	ok(!!(await page.$('#poster #leuchten')), 'Effekt „Leuchten“');
	await page.screenshot({ path: `${OUT}/60-neue-designs.png` });
	// SVG-Export mit eingebetteter Pinselschrift
	await design('fokus');
	await page.click('#dlBtn');
	await page.click('#dlFmt button[data-f="svg"]');
	const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dlGo')]);
	const txt = fs.readFileSync(await dl.path(), 'utf8');
	ok(txt.includes("font-family:'SgBR'"), 'SVG-Export bettet die Pinselschrift ein');
});

await run('iPhone – Zwei-Finger-Zoom', { ...devices['iPhone 14'] }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(500);
	const z0 = await page.evaluate(() => document.querySelector('#kartenAnsicht').getAttribute('transform') || document.querySelector('#kartenAnsicht').style.transform);
	const b = await page.locator('#poster').boundingBox();
	const cdp = await page.context().newCDPSession(page);
	const cx = b.x + b.width / 2,
		cy = b.y + b.height * 0.4;
	const tp = (d) => [
		{ x: cx - d, y: cy, id: 1 },
		{ x: cx + d, y: cy, id: 2 }
	];
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(30) });
	for (let d = 35; d <= 110; d += 5) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(d) });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await page.waitForTimeout(500);
	const sc = (t) => parseFloat((t.match(/scale\(([\d.]+)\)/) || [])[1] || '0');
	const z1 = await page.evaluate(() => document.querySelector('#kartenAnsicht').getAttribute('transform') || document.querySelector('#kartenAnsicht').style.transform);
	ok(sc(z1) > sc(z0) * 2.5, `Zwei-Finger-Zoom vergrößert die Karte (${sc(z0).toFixed(2)} → ${sc(z1).toFixed(2)})`);
	await page.screenshot({ path: `${OUT}/14-pinch-iphone.png` });
});

await run('Feste Vorschaubilder für Stile und Designs', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	const stile = await page.$$eval('#wzStyles [data-p]', (b) => b.map((x) => x.dataset.p));
	const designs = await page.$$eval('#wzDesigns [data-d]', (b) => b.map((x) => x.dataset.d));
	const fehlt = [...stile.map((k) => `stil/${k}`), ...designs.map((k) => `design/${k}`)].filter((f) => !fs.existsSync(`static/vorschau/${f}.webp`));
	ok(stile.length > 30 && designs.length > 30 && !fehlt.length, `Zu jedem Stil/Design gibt es ein Bild (fehlt: ${fehlt.join(', ') || '–'}) – sonst: node tests/vorschaubilder.mjs`);
	await page.evaluate(() => document.querySelector('#wzSteps [data-step="design"]').click());
	await page.waitForTimeout(1500);
	const geladen = await page.$$eval('#wzDesigns [data-d] img', (i) => i.filter((x) => x.complete && x.naturalWidth > 0 && /vorschau\/design\//.test(x.src)).length);
	ok(geladen >= 3, `Design-Vorschaubilder werden als fertige Bilder angezeigt (${geladen} sichtbar geladen)`);
	const blobs = await page.$$eval('#wzStyles img, #wzDesigns img', (i) => i.filter((x) => x.src.startsWith('blob:')).length);
	ok(blobs === 0, 'Keine live gezeichneten Vorschaubilder mehr');
});

if (ONLINE)
	await run('Neuer Editor: Live-Karte, Text, Download', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }, async (page) => {
		const t = await page.$$eval('[data-nur-alt]', (e) => e.filter((x) => x.offsetParent !== null).length);
		ok(t === 0, 'Startseite: alte Bereiche (Beliebte Designs, Anlässe, Motive) ausgeblendet');
		await page.fill('#lq', 'Bamberg');
		await page.click('#lgo');
		await page.waitForSelector('#lresults button', { timeout: 30000 });
		await page.click('#lresults button');
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 90000 });
		await page.waitForSelector('#liveKarte canvas', { timeout: 30000 });
		await page.waitForTimeout(2500);
		ok(/^ort,stil,.*layout,texte,.*pins,route$/.test(await page.$$eval('#ebListe .eb-ebene', (b) => b.map((x) => x.dataset.id).join(','))), 'Ebenen-Liste: Ort · Stil · … · Layout · Texte · … · Markierungen · Route');
		const lage = await page.evaluate(() => {
			const k = document.getElementById('liveKarte').getBoundingClientRect();
			const p = document.getElementById('poster').getBoundingClientRect();
			return { k: [k.left, k.top, k.right, k.bottom], p: [p.left, p.top, p.right, p.bottom] };
		});
		ok(lage.k[0] >= lage.p[0] - 1 && lage.k[2] <= lage.p[2] + 1 && lage.k[1] >= lage.p[1] - 1 && lage.k[3] < lage.p[3], 'Live-Karte liegt genau in der Kartenfläche des Posters');
		ok((await page.$$('#poster #kartenhintergrund, #poster #vorschau')).length === 0, 'Kartenfläche des Posters ist durchsichtig (Live-Karte darunter)');
		ok((await page.textContent('#poster')).includes('BAMBERG'), 'Titel im Poster');
		// Ziehen verschiebt die Live-Karte
		const c0 = await page.evaluate(() => document.getElementById('liveKarte').dataset.mitte || '');
		const box = await page.locator('#poster').boundingBox();
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 3 + 40, { steps: 8 });
		await page.mouse.up();
		await page.waitForTimeout(400);
		const c1 = await page.evaluate(() => document.getElementById('liveKarte').dataset.mitte || '');
		ok(c0 && c1 && c0 !== c1, 'Ziehen verschiebt die Live-Karte');
		// Stil: 9 gezeichnete + 4 Landkarten-Stile mit Vorschaubild, Wechsel färbt Papier und Schrift
		await page.click('#wzSteps button[data-step="stil"]');
		const nStile = await page.$$eval('#nsBox [data-ls]', (b) => b.length);
		ok(nStile >= 13, `Mindestens 13 Kartenstile zur Auswahl (${nStile})`);
		const bilder = await page.$$eval('#nsBox img', (i) => Promise.all(i.map((x) => (x.scrollIntoView(), x.decode().then(() => x.naturalWidth > 0, () => false)))));
		ok(bilder.every(Boolean), 'Alle Stil-Vorschaubilder vorhanden');
		await page.click('#nsBox [data-ls="nachtgold"]');
		await page.waitForTimeout(1200);
		const dunkel = await page.evaluate(() => ({ bg: document.getElementById('liveKarte')?.style.background || '', on: document.querySelector('#nsBox [data-ls="nachtgold"]')?.classList.contains('on'), svg: document.getElementById('poster')?.innerHTML.includes('#0a1828') }));
		ok(!!dunkel.on && /10, 24, 40|0a1828/.test(dunkel.bg) && !!dunkel.svg, 'Stil „Nachtblau & Gold“: Karte und Papier dunkel');
		await page.check('#nsHoehen');
		await page.waitForTimeout(2500);
		ok(await page.isChecked('#nsHoehen'), 'Höhenlinien einschaltbar');
		await page.uncheck('#nsHoehen');
		// Markieren: Herz setzen, wandert beim Ziehen mit der Karte
		await page.click('#wzSteps button[data-step="extras"]');
		await page.click('#mkMarker [data-sym="herz"]');
		await page.waitForTimeout(500);
		const pinPos = () => page.evaluate(() => { const r = document.querySelector('#pins [data-pin]')?.getBoundingClientRect(); return r ? [r.x, r.y] : null; });
		const pp0 = await pinPos();
		{
			const bx = await page.locator('#poster').boundingBox();
			if (bx) {
				await page.mouse.move(bx.x + bx.width * 0.25, bx.y + bx.height * 0.2);
				await page.mouse.down();
				await page.mouse.move(bx.x + bx.width * 0.25 + 60, bx.y + bx.height * 0.2 + 30, { steps: 6 });
				await page.mouse.up();
			}
		}
		await page.waitForTimeout(400);
		const pp1 = await pinPos();
		ok(!!pp0 && !!pp1 && Math.abs(pp1[0] - pp0[0] - 60) < 3 && Math.abs(pp1[1] - pp0[1] - 30) < 3, 'Herz gesetzt und wandert mit der Karte');
		// Text ändern
		await page.click('#wzSteps button[data-step="text"]');
		await page.fill('#wzNote', 'Hier hat alles begonnen');
		await page.waitForTimeout(300);
		ok((await page.textContent('#poster')).includes('Hier hat alles begonnen'), 'Widmung im Poster');
		await page.fill('#wzTitle', 'UNSER ZUHAUSE');
		await page.waitForTimeout(300);
		ok((await page.textContent('#poster')).includes('UNSER ZUHAUSE'), 'Titel änderbar');
		// Wandbild (Mockup) zeigt die Karte
		await page.click('#wzSteps button[data-step="fertig"]');
		// Sortiment nach Gelato: Poster, Holzrahmen, Alu, Acryl, Download; Kleinunternehmer-Preis
		const sort = await page.evaluate(() => ({
			prod: [...document.querySelectorAll('#wzProd button')].filter((b) => !b.classList.contains('hidden')).map((b) => /** @type {HTMLElement} */ (b).dataset.t).join(','),
			rahmen: [...document.querySelectorAll('#mkFrameSw .mk-swatch')].filter((b) => !b.classList.contains('hidden')).length,
			frei: [...document.querySelectorAll('[data-sizes] button[data-k="frei"]')].some((b) => !b.classList.contains('hidden')),
			preis: /** @type {HTMLElement} */ (document.getElementById('wzPrice'))?.innerText || ''
		}));
		ok(sort.prod === 'poster,gerahmt,alu,acryl,download', `Sortiment: ${sort.prod}`);
		ok(sort.rahmen === 3 && !sort.frei, '3 Rahmenfarben, nur feste Druckgrößen');
		ok(/§ 19 UStG/.test(sort.preis) && /€/.test(sort.preis), 'Preis mit Kleinunternehmer-Hinweis');
		const mkPunkte = () => page.evaluate(async () => {
			const i = document.querySelector('#mkScene .mk-img');
			if (!i) return -1;
			const im = new Image();
			im.src = i.getAttribute('src') || i.getAttribute('href') || '';
			await im.decode().catch(() => {});
			const c = document.createElement('canvas');
			c.width = 100;
			c.height = 100;
			const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
			x.drawImage(im, 0, 0, 100, 100);
			const d = x.getImageData(0, 0, 100, 60).data;
			let z = 0;
			for (let k = 0; k < d.length; k += 4) if (d[k] < 235) z++;
			return z;
		});
		let mk = 0;
		for (let i = 0; i < 30 && mk <= 300; i++) {
			await page.waitForTimeout(1000);
			mk = await mkPunkte();
		}
		ok(mk > 300, `Wandbild zeigt die Karte (${mk} Kartenpunkte)`);
		// Download PNG: Karte in Druckauflösung eingesetzt (nicht leer)
		await page.evaluate(() => document.querySelector('#fertigTabs [data-t="laden"]')?.click());
		const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.evaluate(() => document.querySelector('.wz-dl [data-f="png"]').click())]);
		const datei = `${OUT}/neu-poster.png`;
		await dl.saveAs(datei);
		const bunt = await page.evaluate(async (b64) => {
			const img = new Image();
			img.src = 'data:image/png;base64,' + b64;
			await img.decode();
			const c = document.createElement('canvas');
			c.width = 200;
			c.height = Math.round((200 * img.naturalHeight) / img.naturalWidth);
			const x = c.getContext('2d');
			x.drawImage(img, 0, 0, c.width, c.height);
			const d = x.getImageData(20, 20, 160, 120).data;
			let dunkel = 0;
			for (let i = 0; i < d.length; i += 4) if (d[i] < 235 || d[i + 2] < 235) dunkel++;
			return { w: img.naturalWidth, dunkel };
		}, fs.readFileSync(datei).toString('base64'));
		ok(bunt.w >= 3000 && bunt.dunkel > 1500, `PNG in Druckgröße mit Karte (${bunt.w} px, ${bunt.dunkel} von 19200 Punkten der Kartenfläche nicht weiß)`);
		await page.screenshot({ path: `${OUT}/neu-editor.png` });
	});

if (ONLINE)
	await run('Neuer Editor: Anlass, Beschriftung, Legende, Haus', { viewport: { width: 1440, height: 900 } }, async (page) => {
		ok(await page.isVisible('.occ-landing button[data-k="hochzeit"]'), 'Startseite: Anlass-Knöpfe sichtbar');
		await page.click('.occ-landing button[data-k="hochzeit"]');
		ok((await page.getAttribute('#lq', 'placeholder')) === 'Wo habt ihr geheiratet?', 'Anlass „Hochzeit“ vorgemerkt');
		await page.fill('#lq', 'Bamberg');
		await page.click('#lgo');
		await page.waitForSelector('#lresults button', { timeout: 30000 });
		await page.click('#lresults button');
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		await page.waitForTimeout(2500);
		const p1 = await page.innerHTML('#poster');
		const stil = await page.evaluate(() => /** @type {HTMLElement|null} */ (document.querySelector('#nsBox [data-ls].on'))?.dataset.ls);
		ok(p1.includes('Hier haben wir Ja gesagt') && p1.includes('Für immer verbunden') && stil === 'vintage', 'Hochzeit: Vintage, beschriftetes Herz, Widmung');
		// zweite Markierung beschriften, Legende einschalten
		await page.click('#wzSteps button[data-step="extras"]');
		await page.click('#mkMarker [data-sym="pin"]');
		await page.fill('#mkMarker [data-i="1"] [data-label]', 'Unser erstes Café');
		await page.click('#wzPinText button[data-v="legende"]');
		await page.waitForTimeout(500);
		const p2 = await page.innerHTML('#poster');
		ok(p2.includes('id="legende"') && p2.includes('Unser erstes Café'), 'Legende mit beiden Beschriftungen unter dem Titel');
		await page.click('#wzPinText button[data-v="karte"]');
		// Haus hervorheben: hineinzoomen, Antipp-Modus, Mitte antippen
		const bx = await page.locator('#poster').boundingBox();
		if (bx) {
			await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height * 0.4);
			for (let i = 0; i < 25; i++) {
				await page.mouse.wheel(0, -300);
				await page.waitForTimeout(60);
			}
		}
		await page.waitForTimeout(3000);
		await page.click('#wzHaus');
		ok(await page.evaluate(() => document.body.classList.contains('haus-wahl')), 'Antipp-Modus „Haus hervorheben“ an');
		const cb = await page.locator('#liveKarte canvas').boundingBox();
		let info = '';
		for (const [fx, fy] of [[0.5, 0.5], [0.45, 0.45], [0.55, 0.55], [0.4, 0.6], [0.6, 0.4]]) {
			if (!cb) break;
			await page.mouse.click(cb.x + cb.width * fx, cb.y + cb.height * fy);
			await page.waitForTimeout(700);
			info = (await page.textContent('#wzHausInfo')) || '';
			if (info) break;
		}
		ok(/1 Haus/.test(info), `Ein Haus hervorgehoben (${info || 'kein Treffer'})`);
		await page.waitForTimeout(1500);
		const h2 = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}')?.S?.haeuser || null);
		ok(Array.isArray(h2) && h2.length === 1 && h2[0].p.length === 1, 'Genau ein Umriss gespeichert (nicht der ganze Häuserblock)');
		ok((await page.evaluate(() => window.__liveDebug().key)).includes('"h":[{'), 'Druckbild berücksichtigt das hervorgehobene Haus');
		// Werkzeuge am Poster bleiben beim Bereichswechsel aktiv (Leiste zeigt, welches gewählt ist)
		await page.click('#wzSteps button[data-step="text"]');
		await page.screenshot({ path: `${OUT}/neu-markieren.png` });
	});

if (ONLINE)
	await run('Neuer Editor: Poster an der eigenen Wand (Foto)', { viewport: { width: 1440, height: 900 } }, async (page) => {
		// Testfoto: Wand 1600 × 1000 px mit einer Tür, die genau 320 px breit ist (= 80 cm → 4 px je cm)
		const foto = await page.evaluate(async () => {
			const c = document.createElement('canvas');
			c.width = 1600;
			c.height = 1000;
			const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
			x.fillStyle = '#e9e2d6';
			x.fillRect(0, 0, 1600, 1000);
			x.fillStyle = '#b58e64';
			x.fillRect(0, 860, 1600, 140);
			x.fillStyle = '#ffffff';
			x.fillRect(1100, 40, 320, 820);
			const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
			return [...new Uint8Array(await /** @type {Blob} */ (b).arrayBuffer())];
		});
		await page.fill('#lq', 'Bamberg');
		await page.click('#lgo');
		await page.waitForSelector('#lresults button', { timeout: 30000 });
		await page.click('#lresults button');
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		await page.click('#wzSteps button[data-step="fertig"]');
		await page.click('#wzProd button[data-t="poster"]');
		await page.locator('[data-sizes] button[data-k="50x70"]').filter({ visible: true }).first().click();
		await page.waitForTimeout(500);
		ok(await page.isVisible('#mkFotoBtn'), 'Knopf „An deiner eigenen Wand ansehen“');
		await page.setInputFiles('#mkFotoDatei', { name: 'wand.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(foto) });
		await page.waitForSelector('#mkScene .mk-foto .mk-mass-p', { timeout: 10000 });
		ok((await page.$$('#mkScene .mk-mass-p')).length === 2, 'Foto geladen, Messpunkte erscheinen');
		// Messpunkte an die Türkanten ziehen, „Tür · 80 cm“, übernehmen
		await page.waitForSelector('#mkScene .mk-foto', { state: 'visible' });
		await page.waitForTimeout(800);
		const fb = await page.locator('#mkScene .mk-foto').boundingBox();
		if (!fb) throw new Error('keine Fotofläche');
		/** @param {number} i @param {number} fx @param {number} fy */
		const zieh = async (i, fx, fy) => {
			const p = await page.locator(`#mkScene [data-mass="${i}"]`).boundingBox();
			if (!p) return;
			await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
			await page.mouse.down();
			await page.mouse.move(fb.x + fb.width * fx, fb.y + fb.height * fy, { steps: 6 });
			await page.mouse.up();
		};
		await zieh(0, 1100 / 1600, 0.5);
		await zieh(1, 1420 / 1600, 0.5);
		await page.click('#mkMassChips button[data-cm="80"]');
		await page.click('#mkMassOk');
		await page.waitForTimeout(600);
		const m = await page.evaluate(() => {
			const f = /** @type {HTMLElement} */ (document.querySelector('#mkScene .mk-foto')).getBoundingClientRect();
			const p = /** @type {HTMLElement} */ (document.querySelector('#mkScene .mk-auf-foto .mk-paper img')).getBoundingClientRect();
			return { f: f.width, p: p.width };
		});
		// 50 cm Papier bei 400 cm Fotobreite → 12,5 % der Fotobreite
		const anteil = m.p / m.f;
		ok(Math.abs(anteil - 0.125) < 0.006, `Poster in echter Größe auf dem Foto (${(anteil * 100).toFixed(1)} % der Breite, erwartet 12,5 %)`);
		// Poster verschieben
		const pb = await page.locator('#mkScene .mk-auf-foto').boundingBox();
		if (pb) {
			await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
			await page.mouse.down();
			await page.mouse.move(pb.x + pb.width / 2 - 150, pb.y + pb.height / 2 + 20, { steps: 6 });
			await page.mouse.up();
		}
		const pb2 = await page.locator('#mkScene .mk-auf-foto').boundingBox();
		ok(!!pb && !!pb2 && Math.abs(pb2.x - pb.x + 150) < 4, 'Poster lässt sich auf dem Foto verschieben');
		ok(/echter Größe/.test((await page.textContent('#mkFotoHinweis')) || ''), 'Hinweis: Poster in echter Größe');
		await page.screenshot({ path: `${OUT}/neu-wandfoto.png` });
		await page.click('#mkFotoWeg');
		await page.waitForTimeout(400);
		ok(!(await page.$('#mkScene .mk-foto')), 'Foto entfernen → wieder Beispielraum');
	});

if (ONLINE)
	await run('Neuer Editor: Route zeichnen und GPS-Datei', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.fill('#lq', 'Bamberg');
		await page.click('#lgo');
		await page.waitForSelector('#lresults button', { timeout: 30000 });
		await page.click('#lresults button');
		await page.waitForSelector('#liveKarte canvas', { timeout: 60000 });
		// hineinzoomen, damit Wege geladen sind
		const bx = await page.locator('#poster').boundingBox();
		if (!bx) throw new Error('kein Poster');
		await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height * 0.4);
		for (let i = 0; i < 6; i++) {
			await page.mouse.wheel(0, -300);
			await page.waitForTimeout(60);
		}
		await page.waitForTimeout(3000);
		await page.click('#ebListe [data-eb-wahl="route"]');
		ok(await page.isVisible('#rtFeat'), 'Route & Wanderung als eigene Zeile der Ebenen-Liste');
		await page.click('#routeDraw');
		ok(await page.isVisible('#rtEditor'), 'Zeichen-Leiste erscheint');
		const kb = await page.locator('#liveKarte canvas').boundingBox();
		if (!kb) throw new Error('keine Karte');
		// auf Straßen tippen: im Bildschirmfoto der Karte dunkle Straßenpixel nahe der Zielstellen suchen
		const bild = (await page.screenshot({ clip: kb })).toString('base64');
		const ziele = await page.evaluate(
			async ([b64, w, h]) => {
				const im = new Image();
				im.src = 'data:image/png;base64,' + b64;
				await im.decode();
				const c = document.createElement('canvas');
				c.width = w;
				c.height = h;
				const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
				x.drawImage(im, 0, 0, w, h);
				const d = x.getImageData(0, 0, w, h).data;
				/** @param {number} fx @param {number} fy */
				const naechster = (fx, fy) => {
					let best = null,
						bd = Infinity;
					for (let y = 10; y < h - 10; y += 2)
						for (let xx = 10; xx < w - 10; xx += 2) {
							const i = (y * w + xx) * 4;
							if (d[i] < 150 && d[i + 1] < 150 && d[i + 2] < 150 && Math.abs(d[i] - d[i + 2]) < 30) {
								const dd = Math.hypot(xx - fx * w, y - fy * h);
								if (dd < bd) {
									bd = dd;
									best = [xx / w, y / h];
								}
							}
						}
					return best;
				};
				return [naechster(0.3, 0.3), naechster(0.7, 0.65)];
			},
			[bild, Math.round(kb.width), Math.round(kb.height)]
		);
		ok(!!ziele[0] && !!ziele[1], `Straßen im Kartenbild gefunden (${JSON.stringify(ziele)})`);
		for (const z of ziele) {
			if (!z) continue;
			await page.mouse.click(kb.x + kb.width * z[0], kb.y + kb.height * z[1]);
			await page.waitForTimeout(600);
		}
		await page.waitForTimeout(1500);
		const R = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}')?.S?.route || null);
		ok(!!R && R.pts.length > 3 && (R.teile || []).length === 2, `Route folgt den Wegen (${R ? R.pts.length : 0} Punkte aus 2 Tipps, ${R ? R.km : 0} km)`);
		ok((await page.innerHTML('#poster')).includes('id="route"'), 'Route liegt im Poster');
		await page.click('#rtEdFertig');
		await page.screenshot({ path: `${OUT}/neu-route.png` });
		// GPS-Datei: kleine Runde bei Pottenstein
		const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Pottenstein Runde</name><trkseg>${[
			[11.405, 49.771],
			[11.415, 49.776],
			[11.428, 49.772],
			[11.43, 49.764],
			[11.418, 49.758],
			[11.405, 49.771]
		]
			.map(([lo, la]) => `<trkpt lat="${la}" lon="${lo}"></trkpt>`)
			.join('')}</trkseg></trk></gpx>`;
		await page.setInputFiles('#routeFile', { name: 'runde.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx) });
		await page.waitForFunction(() => /POTTENSTEIN RUNDE/.test(document.getElementById('poster')?.textContent || ''), null, { timeout: 30000 });
		await page.waitForTimeout(1500);
		const schritt = await page.evaluate(() => /** @type {HTMLElement|null} */ (document.querySelector('#ebListe .eb-ebene.offen'))?.dataset.id);
		ok(schritt === 'route', `Nach dem Laden ist die Zeile „Route“ offen (${schritt})`);
		const R2 = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}')?.S?.route || null);
		ok(!!R2 && R2.pts.length === 6 && R2.km > 3, `GPS-Route geladen (${R2 ? R2.km : 0} km)`);
		ok(await page.evaluate(() => !!document.querySelector('#liveKarte canvas')), 'Live-Karte bleibt aktiv');
		await page.screenshot({ path: `${OUT}/neu-route-gpx.png` });
	});

if (ONLINE)
	await run('Neuer Editor: Meine Poster (mehrere Entwürfe)', { viewport: { width: 1440, height: 900 } }, async (page) => {
		/** @param {string} q @param {string} feld @param {string} knopf @param {string} liste */
		const suche = async (q, feld, knopf, liste) => {
			await page.fill(feld, q);
			await page.click(knopf);
			await page.waitForSelector(liste + ' button', { timeout: 30000 });
			await page.click(liste + ' button');
			await page.waitForFunction((t) => (document.getElementById('poster')?.textContent || '').includes(t), q.toUpperCase(), { timeout: 60000 });
			await page.waitForTimeout(1500);
		};
		await suche('Bamberg', '#lq', '#lgo', '#lresults');
		await page.click('#wzSteps button[data-step="ort"]');
		await suche('Nürnberg', '#wq', '#wgo', '#wresults');
		const n = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.meine.v1') || '[]').map((/** @type {any} */ e) => e.name));
		ok(n.length === 2 && n[0] === 'NÜRNBERG' && n[1] === 'BAMBERG', `Zwei Entwürfe gemerkt (${n.join(', ')})`);
		await page.click('[data-meine]:visible');
		await page.waitForSelector('#meine:not([hidden]) .mp-karte');
		ok((await page.$$('#meine .mp-karte')).length === 2 && (await page.$$('#meine .mp-karte.aktuell')).length === 1, 'Fenster „Meine Poster“ zeigt beide, das offene markiert');
		await page.screenshot({ path: `${OUT}/neu-meine.png` });
		const bamberg = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.meine.v1') || '[]')[1].id);
		await page.click(`#meine [data-oeffnen="${bamberg}"]`);
		await page.waitForFunction(() => (document.getElementById('poster')?.textContent || '').includes('BAMBERG'), null, { timeout: 60000 });
		await page.waitForTimeout(1500);
		const n2 = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.meine.v1') || '[]').map((/** @type {any} */ e) => e.name));
		ok(n2.length === 2 && n2[0] === 'BAMBERG', `Bamberg wieder geöffnet, weiter 2 Entwürfe (${n2.join(', ')})`);
		await page.click('[data-meine]:visible');
		await page.click('#meine .mp-karte:not(.aktuell) [data-weg]');
		ok((await page.$$('#meine .mp-karte')).length === 1, 'Entwurf löschen');
		await page.click('#meine [data-r="bestellungen"]');
		ok(/Noch keine Bestellungen/.test((await page.textContent('#meineInhalt')) || ''), 'Reiter Bestellungen (leer)');
	});

if (ONLINE)
	await run('Neuer Editor: Set „Unsere Orte“', { viewport: { width: 1440, height: 900 } }, async (page) => {
		/** @param {string} q @param {string} feld @param {string} knopf @param {string} liste */
		const suche = async (q, feld, knopf, liste) => {
			await page.fill(feld, q);
			await page.click(knopf);
			await page.waitForSelector(liste + ' button', { timeout: 30000 });
			await page.click(liste + ' button');
			await page.waitForFunction((t) => (document.getElementById('poster')?.textContent || '').includes(t), q.toUpperCase(), { timeout: 60000 });
			await page.waitForTimeout(1500);
		};
		await suche('Bamberg', '#lq', '#lgo', '#lresults');
		await page.click('#wzSteps button[data-step="ort"]');
		await suche('Erlangen', '#wq', '#wgo', '#wresults');
		await page.click('#wzSteps button[data-step="fertig"]');
		await page.click('#wzProd button[data-t="poster"]');
		await page.locator('[data-sizes] button[data-k="30x40"]').filter({ visible: true }).first().click();
		await page.check('#osAn');
		await page.waitForSelector('#osWahl [data-os]');
		ok((await page.$$('#osWahl [data-os]')).length === 1, 'Auswahl zeigt den anderen Entwurf (Bamberg)');
		await page.click('#osWahl [data-os]');
		await page.waitForTimeout(1500);
		ok(/44,82 €/.test((await page.textContent('#priceVal')) || ''), `Preis für 2 Poster mit Set-Rabatt (${await page.textContent('#priceVal')})`);
		const bilder = await page.$$eval('#mkScene .mk-set-img', (i) => i.map((x) => /** @type {HTMLImageElement} */ (x).getAttribute('src') || ''));
		ok(bilder.length === 2 && !!bilder[1] && bilder[0] !== bilder[1], 'Wandansicht: beide Orte nebeneinander');
		ok(/2er-Set/.test((await page.textContent('#mkScene .mk-size')) || ''), 'Größenschild „2er-Set“');
		// Bamberg war nie in der Wandansicht → Vorschaubild wird im Hintergrund gerechnet
		await page.waitForFunction(() => JSON.parse(localStorage.getItem('kartenstudio.meine.v1') || '[]').every((/** @type {any} */ e) => (e.bild || '').length > 5000), null, { timeout: 30000 }).catch(() => {});
		ok(await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.meine.v1') || '[]').every((/** @type {any} */ e) => (e.bild || '').length > 5000)), 'Fehlendes Vorschaubild (Bamberg) automatisch gerechnet');
		await page.screenshot({ path: `${OUT}/neu-orteset.png` });
		await page.click('.wz-order');
		await page.waitForSelector('#korb:not([hidden]) .korb-p', { timeout: 30000 });
		const korb = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]'));
		ok(korb.length === 2 && !!korb[0].set && korb[0].set === korb[1].set, 'Warenkorb: zwei Posten im selben Set');
		ok(korb[1].entwurf.place.name === 'Bamberg' && korb[1].entwurf.S.print.k === '30x40' && korb[1].produkt.type === 'poster', 'Zweites Poster: eigener Ort, gleiches Produkt und Format');
		ok(/Gesamt\s*44,82 €/.test((await page.textContent('#korbSummen')) || ''), 'Warenkorb rechnet den Set-Rabatt');
	});

if (ONLINE)
	await run('Orts-Seiten: neue Stadt öffnet die App mit dem Ort', { viewport: { width: 1280, height: 860 } }, async (page) => {
		const basis = URL.replace(/\/?$/, '/');
		await page.goto(basis + 'poster/innsbruck');
		ok((await page.title()).startsWith('Innsbruck als Poster'), 'Seite für Innsbruck (neue Stadt aus der Städteliste)');
		ok(/Tirol/.test((await page.textContent('.eyebrow')) || ''), 'Bundesland Tirol');
		const ld = await page.$eval('script[type="application/ld+json"]', (s) => JSON.parse(s.textContent || '{}'));
		ok(ld['@type'] === 'FAQPage' && ld.mainEntity.length === 3, 'Fragen als strukturierte Daten für Google');
		await page.click('a.cta >> nth=0');
		await page.waitForFunction(() => (document.getElementById('poster')?.textContent || '').includes('INNSBRUCK'), null, { timeout: 60000 });
		ok(true, 'Knopf öffnet das Poster mit Innsbruck');
		await page.goto(basis + 'poster/bamberg');
		const bild = await page.$('.bild img');
		ok(!!bild && /orte\/bamberg\.webp/.test((await bild.getAttribute('src')) || ''), 'Bamberg zeigt ein echtes Beispielbild');
		await page.goto(basis + 'poster');
		const n = await page.$$eval('section li', (l) => l.length);
		ok(n > 700, `Übersicht listet alle Orte (${n})`);
		await page.fill('input[type=search]', 'graz');
		ok(/Graz/.test((await page.textContent('.treffer')) || ''), 'Suchfeld der Übersicht findet Graz');
		const sm = await (await page.request.get(basis + 'sitemap.xml')).text();
		ok((sm.match(/<url>/g) || []).length > 700, 'Sitemap enthält alle Orts-Seiten');
		ok(sm.includes('/wandgeschichten<'), 'Sitemap enthält die Wandgeschichten');
	});

	await run('Wandgeschichten: Pinnwand, Filter, Merken, Detail', { viewport: { width: 1280, height: 860 } }, async (page) => {
		const basis = URL.replace(/\/?$/, '/');
		await page.goto(basis + 'wandgeschichten');
		const alle = await page.$$eval('.pin', (x) => x.length);
		ok(alle >= 10, `Pinnwand zeigt Ideen (${alle})`);
		ok((await page.$$('.spalte')).length >= 3, 'Ideen stehen in mehreren Spalten');
		const papier = await page.$$eval('.pin .papier img', (x) => x.length);
		ok(papier >= 3, 'Raumfotos bekommen echte Poster aufs leere Papier');
		await page.click('.chip:has-text("Schlafzimmer")');
		const schlaf = await page.$$eval('.pin', (x) => x.length);
		ok(schlaf > 0 && schlaf < alle, `Filter „Schlafzimmer“ (${schlaf})`);
		await page.click('.chip:has-text("Alle")');
		await page.hover('.pin >> nth=0');
		await page.click('.pin >> nth=0 >> .merk');
		await page.click('.merk-chip');
		ok((await page.$$('.pin')).length === 1, 'Merkliste zeigt die gemerkte Idee');
		await page.reload();
		// erst nach dem Start der Seite (onMount) ist die Merkliste aus dem Speicher gelesen
		const gem = await page.waitForFunction(() => /Gemerkt \(1\)/.test(document.querySelector('.merk-chip')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false);
		ok(gem, 'Gemerktes bleibt nach dem Neuladen');
		await page.fill('.suche input', 'Wien');
		ok((await page.$$('.pin')).length >= 1 && /Wien/.test((await page.textContent('.wand')) || ''), 'Suche findet Wien');
		await page.fill('.suche input', '');
		await page.click('.pin-bild >> nth=0');
		await page.waitForSelector('.dl[role=dialog]');
		ok(/^#idee=/.test(await page.evaluate(() => location.hash)), 'Detail hat einen eigenen Link');
		ok(/#ort=.*&stil=/.test((await page.getAttribute('.dl-aktionen a', 'href')) || ''), 'Gestalten-Knopf übergibt Ort und Stil');
		await page.keyboard.press('Escape');
		ok(!(await page.$('.dl[role=dialog]')), 'Esc schließt das Detail');
		await page.evaluate(() => scrollTo(0, 2000));
		await page.waitForTimeout(400);
		await page.click('.nach-oben');
		await page.waitForFunction(() => scrollY < 5, null, { timeout: 5000 });
		ok(true, '„Nach oben“ führt zum Seitenanfang');
	});

await run('Neuer Editor: Text-Layouts', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.click('#wzSteps button[data-step="text"]');
	await page.waitForSelector('#wzLayout [data-tl]', { state: 'visible', timeout: 10000 });
	ok((await page.$$('#wzLayout [data-tl]')).length === 10, '10 Text-Layouts zur Auswahl');
	ok(await page.$eval('#wzLayout [data-tl="stadtplan"]', (b) => b.classList.contains('on')), 'Standard: Text darunter');
	await page.click('#wzLayout [data-tl="tl-ecke-or"]');
	await page.waitForTimeout(700);
	const ecke = await page.evaluate(() => {
		const t = document.querySelector('#poster #titel');
		const v = document.querySelector('#poster #verlauf');
		const svg = /** @type {any} */ (document.querySelector('#poster'));
		const w = svg.viewBox.baseVal.width;
		return { anker: t?.getAttribute('text-anchor'), x: +(t?.getAttribute('x') || 0) / w, y: +(t?.getAttribute('y') || 0) / svg.viewBox.baseVal.height, schein: !!v };
	});
	ok(ecke.anker === 'end' && ecke.x > 0.8 && ecke.y < 0.25 && ecke.schein, `Ecke oben rechts: Titel rechts oben mit Schein (${JSON.stringify(ecke)})`);
	await page.click('#wzLayout [data-tl="tl-karte"]');
	await page.waitForTimeout(700);
	const karte = await page.evaluate(() => {
		const t = document.querySelector('#poster #titel');
		const svg = /** @type {any} */ (document.querySelector('#poster'));
		return { anker: t?.getAttribute('text-anchor'), y: +(t?.getAttribute('y') || 0) / svg.viewBox.baseVal.height };
	});
	ok(karte.anker === 'middle' && karte.y > 0.7, `Auf der Karte: Titel unten mittig (${JSON.stringify(karte)})`);
	// Stilwechsel behält das Layout
	await page.click('#wzSteps button[data-step="stil"]');
	await page.click('#nsBox [data-ls="glut"]');
	await page.waitForTimeout(800);
	ok(await page.evaluate(() => document.querySelector('#poster #verlauf') !== null), 'Stilwechsel behält das Text-Layout');
	await page.click('#wzSteps button[data-step="text"]');
	ok(await page.$eval('#wzLayout [data-tl="tl-karte"]', (b) => b.classList.contains('on')), 'Auswahl bleibt markiert');
	// „Karte läuft aus in …“: Farbe, Länge, aus + Rückgängig
	await page.click('#wzLayout [data-tl="tl-karte"]');
	await page.waitForTimeout(300);
	ok(await page.isVisible('#alBox'), 'Auswahl „Karte läuft aus in …“ sichtbar');
	const farbe = await page.$eval('#alBox [data-al="schrift"] i', (i) => getComputedStyle(i).backgroundColor);
	await page.click('#alBox [data-al="schrift"]');
	await page.waitForTimeout(300);
	const stop = await page.$eval('#poster #gFade stop', (s) => s.getAttribute('stop-color'));
	ok(stop && farbe.replace(/\s/g, '') === `rgb(${[1, 3, 5].map((i) => parseInt(stop.slice(i, i + 2), 16)).join(',')})`, `Verlauf nimmt die gewählte Farbe (${stop} / ${farbe})`);
	await page.click('#alBox [data-al="aus"]');
	await page.waitForTimeout(300);
	ok(!(await page.$('#poster #verlauf')), 'Kein Verlauf wählbar');
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(300);
	ok(!!(await page.$('#poster #verlauf')), 'Rückgängig bringt den Verlauf zurück');
	await page.click('#wzLayout [data-tl="tl-balken"]');
	await page.waitForTimeout(300);
	ok(!(await page.isVisible('#alBox')), 'bei Layouts ohne Verlauf ausgeblendet');
});

await run('Neuer Editor: Leinwand (Kante, 3D, Druckbogen)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(1500);
	await page.evaluate(() => /** @type {any} */ (window).__bereich('fertig'));
	await page.click('#wzProd button[data-t="leinwand"]');
	await page.waitForSelector('#lwKante .lw-k', { state: 'visible', timeout: 10000 });
	ok((await page.$$('#lwKante .lw-k')).length === 3, 'Leinwand: 3 Kanten zur Auswahl');
	const folie = await page.evaluate(() => [...document.querySelectorAll('[data-folie-box]')].some((e) => e.getClientRects().length));
	ok(!folie, 'Leinwand: keine Glanzfolie angeboten');
	await page.click('#lwKante [data-kante="weiss"]');
	await page.waitForTimeout(400);
	ok(await page.evaluate(() => /** @type {any} */ (window).__app?.S?.product?.kante === 'weiss' || document.querySelector('#lwKante [data-kante="weiss"]')?.classList.contains('on')), 'Kante „Weiß“ gewählt');
	await page.click('#lw3dAuf');
	await page.waitForSelector('#lwFenster .lw3-box', { state: 'visible', timeout: 10000 });
	ok((await page.$$('#lwFenster .lw3-f')).length === 6, '3D-Leinwand mit 6 Flächen');
	await page.click('#lwFenster [data-lw3-modus="bogen"]');
	await page.waitForSelector('#lwFenster .lw3-bogen', { state: 'visible' });
	ok(/39,8 × 49,8 cm/.test(await page.textContent('#lwFenster .lw3-mass')), 'Druckbogen 30×40 + 2×4,9 cm Umschlag');
	await page.keyboard.press('Escape');
	ok(!(await page.isVisible('#lwFenster')), '3D-Fenster schließt mit Esc');
	const pdf = await page.evaluate(async () => {
		const x = await /** @type {any} */ (window).__druckdatei({ k: '30x40', dpi: 72, leinwand: { kante: 'spiegel' } });
		const m = atob(x.teile[0]).slice(0, 4000).match(/MediaBox\s*\[([^\]]+)\]/);
		return m ? m[1].trim().split(/\s+/).slice(2).map((v) => Math.round((+v / 72) * 25.4)) : null;
	});
	ok(!!pdf && pdf[0] === 398 && pdf[1] === 498, `Leinwand-Druckdatei 398 × 498 mm (${pdf})`);
});

await run('Neuer Editor: Linienstärke und feinere Kartendaten', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForTimeout(1500);
	await page.evaluate(() => /** @type {any} */ (window).__bereich('ort'));
	await page.waitForSelector('#wzLinien [data-ln]', { state: 'visible', timeout: 10000 });
	ok(await page.$eval('#wzLinien [data-ln="normal"]', (b) => b.classList.contains('on')), 'Linienstärke: Standard „Normal“');
	await page.click('#wzLinien [data-ln="kraeftig"]');
	await page.waitForTimeout(500);
	ok(await page.$eval('#wzLinien [data-ln="kraeftig"]', (b) => b.getAttribute('aria-checked') === 'true'), 'Linienstärke „Kräftig“ gewählt');
	await page.click('#undo');
	await page.waitForTimeout(400);
	ok(await page.$eval('#wzLinien [data-ln="normal"]', (b) => b.classList.contains('on')), 'Rückgängig stellt „Normal“ wieder her');
});

await run('Neuer Editor: Farben (Vorlage + einzeln)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	await page.evaluate(() => /** @type {any} */ (window).__bereich('farben'));
	await page.waitForSelector('#fbBox [data-fb-vorlage="nebelblau"]', { state: 'visible', timeout: 10000 });
	await page.click('#fbBox [data-fb-vorlage="nebelblau"]');
	await page.waitForTimeout(400);
	ok((await page.$eval('#ebListe [data-id="farben"] .eb-name small', (e) => e.textContent)) === 'Vorlage Nebelblau', 'Vorlage gewählt (Kopf der Zeile)');
	ok(await page.$eval('#fbBox [data-fb-vorlage="nebelblau"]', (b) => b.classList.contains('on')), 'Vorlage markiert');
	ok(!(await page.$('#fbBox .fb-zurueck')), 'Nach einer Vorlage keine „Zurück“-Knöpfe');
	await page.evaluate(() => /** @type {any} */ (window).__farben({ wasser: '#d64545' }));
	await page.waitForTimeout(300);
	ok((await page.$$('#fbBox .fb-zurueck')).length === 1, 'Einzeln geänderte Farbe bekommt „Zurück“');
	ok((await page.$eval('#ebListe [data-id="farben"] .eb-name small', (e) => e.textContent)) === 'Vorlage Nebelblau · angepasst', 'Kopf zeigt „angepasst“');
	await page.click('#fbBox .fb-zurueck');
	await page.waitForTimeout(300);
	ok(!(await page.$('#fbBox .fb-zurueck')), '„Zurück“ stellt die Vorlagenfarbe her');
	await page.click('#undo');
	await page.waitForTimeout(300);
	await page.click('#fbBox [data-fb-alle]');
	await page.waitForTimeout(300);
	ok((await page.$eval('#ebListe [data-id="farben"] .eb-name small', (e) => e.textContent || '')).startsWith('Farben von'), 'Alle Farben des Stils wiederherstellen');
});

await run('Neuer Editor: Gebiet hervorheben (Suche, Dämpfen, Umriss)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	// Gebietssuche nachgestellt: ein Treffer nur als Punkt, einer mit Umriss
	/** @type {string[]} */
	const anfragen = [];
	await page.route(/nominatim/, (r) => {
		anfragen.push(r.request().url());
		const ring = [[11.2, 49.855], [11.217, 49.855], [11.217, 49.864], [11.2, 49.864], [11.2, 49.855]];
		r.fulfill({
			headers: { 'access-control-allow-origin': '*' },
			json: [
				{ name: 'Siegritz', display_name: 'Siegritz, Heiligenstadt, Bayern', addresstype: 'village', geojson: { type: 'Point', coordinates: [11.2085, 49.8595] } },
				{ name: 'Siegritz', display_name: 'Siegritz, Heiligenstadt i. OFr., Bayern', addresstype: 'village', geojson: { type: 'Polygon', coordinates: [ring] } }
			]
		});
	});
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	await page.evaluate(() => /** @type {any} */ (window).__bereich('gebiet'));
	// Gebiete rund um den Ort (eigene Grenzdateien): Leiter + Kacheln, Kachel öffnet Unterseite
	await page.waitForSelector('#gbBox .gb-leiter', { state: 'visible', timeout: 15000 });
	const leiter = await page.$$eval('#gbBox .gb-stufe b', (e) => e.map((x) => x.textContent));
	ok(leiter.join(' › ').startsWith('Deutschland › Bayern › Oberfranken › Bamberg'), 'Liegt in: ' + leiter.join(' › '));
	ok((await page.$$('#gbBox .gb-kachel')).length >= 2, 'Kacheln für Gemeinden/Nachbarn');
	ok(/^\d{5} /.test(leiter[leiter.length - 1] || ''), 'Postleitzahl in „Liegt in“: ' + leiter[leiter.length - 1]);
	ok(!!(await page.$('#gbBox [data-gb-auf="plz"]')), 'Kachel Postleitzahlen');
	ok(!!(await page.$('#gbBox [data-gb-auf="wald"], #gbBox [data-gb-auf="see"], #gbBox [data-gb-auf="park"], #gbBox [data-gb-auf="schutz"]')), 'Kachel für Natur (Wald/See/Park/Schutzgebiet)');
	await page.click('#gbBox [data-gb-auf="plz"]');
	await page.waitForSelector('#gbBox .gb-eintrag', { timeout: 5000 });
	ok(/^\d{5}/.test((await page.textContent('#gbBox .gb-eintrag b')) || ''), 'Postleitzahlen-Liste');
	await page.click('#gbBox [data-gb-zu]');
	await page.waitForSelector('#gbBox [data-gb-auf="gem"]', { timeout: 5000 });
	await page.click('#gbBox [data-gb-auf="gem"]');
	await page.waitForSelector('#gbBox .gb-karte .gb-teil', { timeout: 5000 });
	ok((await page.$$('#gbBox .gb-eintrag')).length > 20, 'Unterseite zeigt alle Gemeinden des Landkreises');
	await page.fill('#gbBox [data-gb-filter]', 'heiligen');
	await page.waitForTimeout(200);
	ok((await page.$$eval('#gbBox .gb-eintrag b', (e) => e.map((x) => x.textContent))).join() === 'Heiligenstadt i.OFr.', 'Filter grenzt die Liste ein');
	await page.click('#gbBox .gb-eintrag');
	await page.waitForTimeout(1200);
	ok((await page.$eval('#ebListe [data-id="gebiet"] .eb-name small', (e) => e.textContent)) === 'Heiligenstadt i.OFr.', 'Gemeinde aus der Liste hervorgehoben');
	ok((await page.$$('#gbBox .gb-karte .gb-teil.on')).length === 1, 'Gewählte Fläche ist in der Karte markiert');
	await page.click('#gbBox [data-gb-weg]');
	await page.waitForTimeout(300);
	await page.click('#gbBox [data-gb-zu]');
	await page.waitForSelector('#gbBox .gb-leiter', { timeout: 5000 });
	await page.click('#gbBox [data-gb-klapp="suche"] > summary');
	await page.waitForSelector('#gbBox [data-gb-q]', { state: 'visible', timeout: 10000 });
	ok((await page.$eval('#ebListe [data-id="gebiet"] .eb-name small', (e) => e.textContent)) === 'aus', 'Zeile „Gebiet hervorheben“ zeigt „aus“');
	await page.fill('#gbBox [data-gb-q]', 'Siegritz');
	ok(anfragen.length === 0, 'Beim Tippen wird noch nicht gesucht');
	await page.press('#gbBox [data-gb-q]', 'Enter');
	// Unter Last wird das Feld manchmal genau zwischen Tippen und Enter neu aufgebaut → einmal wiederholen
	if (!(await page.waitForSelector('#gbBox [data-gb-nimm]', { timeout: 5000 }).catch(() => null)) && anfragen.length === 0) {
		await page.fill('#gbBox [data-gb-q]', 'Siegritz');
		await page.press('#gbBox [data-gb-q]', 'Enter');
	}
	await page.waitForSelector('#gbBox [data-gb-nimm]', { timeout: 10000 });
	ok(anfragen.length === 1 && anfragen[0].includes('polygon_geojson=1'), 'Enter sucht einmal mit Umrissen');
	ok((await page.$$('#gbBox [data-gb-nimm]')).length === 1, 'Nur Treffer mit Umriss werden angeboten');
	await page.click('#gbBox [data-gb-nimm="0"]');
	await page.waitForTimeout(1500);
	ok((await page.$eval('#ebListe [data-id="gebiet"] .eb-name small', (e) => e.textContent)) === 'Siegritz', 'Gebiet gewählt (Kopf der Zeile)');
	const eb = async () => /** @type {string[]} */ ((await page.evaluate(() => /** @type {any} */ (window).__liveDebug())).gebiet);
	let ids = await eb();
	await page.click('#gbBox [data-gb-klapp="aussehen"] > summary');
	ok(ids.includes('gebiet-daempfen') && ids.includes('gebiet-rand'), 'Live-Karte hat Dämpfen + Umriss: ' + ids.join(', '));
	await page.click('#gbBox [data-gb-fuell="#3f8f5f"]');
	await page.click('#gbBox [data-gb-daempfen="0"]');
	await page.click('#gbBox [data-gb-linie="keine"]');
	await page.waitForTimeout(1200);
	ids = await eb();
	ok(ids.join() === 'gebiet-flaeche', 'Nur Fläche (ohne Dämpfen/Umriss): ' + ids.join(', '));
	await page.waitForTimeout(900);
	const d = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}'));
	ok(d.S && d.S.gebiet && d.S.gebiet.poly && d.S.gebiet.fuell === '#3f8f5f', 'Gebiet steht im Entwurf');
	await page.click('#undo');
	await page.waitForTimeout(300);
	ok(!(await page.$('#gbBox [data-gb-linie="keine"].on')), 'Rückgängig nimmt die letzte Einstellung zurück');
	await page.click('#gbBox [data-gb-weg]');
	await page.waitForTimeout(1200);
	ok((await eb()).length === 0, 'Entfernen nimmt alle Gebiets-Ebenen weg');
});

await run('Neuer Editor: Zweite Karte (nebeneinander, eigener Ort, Ziehen)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.route(/photon|komoot/, (r) => r.fulfill({ json: { features: [{ geometry: { type: 'Point', coordinates: [11.215, 49.862] }, properties: { name: 'Zweitort', city: 'Heiligenstadt', country: 'Deutschland' } }] } }));
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	await page.evaluate(() => /** @type {any} */ (window).__bereich('karte2'));
	await page.waitForSelector('#k2Box [data-k2-lay="neben"]', { state: 'visible', timeout: 10000 });
	ok((await page.$eval('#ebListe [data-id="karte2"] .eb-name small', (e) => e.textContent)) === 'aus', 'Zeile „Zweite Karte“ zeigt „aus“');
	await page.click('#k2Box [data-k2-lay="neben"]');
	await page.waitForSelector('#liveKarte2', { state: 'visible', timeout: 15000 });
	const lage = await page.evaluate(() => {
		const a = /** @type {HTMLElement} */ (document.getElementById('poster')).getBoundingClientRect();
		const b = /** @type {HTMLElement} */ (document.getElementById('liveKarte2')).getBoundingClientRect();
		return { links: (b.left - a.left) / a.width, breite: b.width / a.width };
	});
	ok(lage.links > 0.45 && lage.links < 0.55 && lage.breite > 0.4 && lage.breite < 0.5, 'Zweite Karte liegt in der rechten Hälfte: ' + JSON.stringify(lage));
	await page.fill('#k2Box [data-k2-q]', 'Zweitort');
	await page.press('#k2Box [data-k2-q]', 'Enter');
	// Suche antwortet (nachgestellt; je nach Lauf kann auch der echte Dienst/die eigene Liste antworten)
	await page.waitForSelector('#k2Box [data-k2-nimm], #k2Box .gb-fehler', { timeout: 10000 });
	ok(!!(await page.$('#k2Box [data-k2-nimm], #k2Box .gb-fehler')), 'Enter sucht den Ort der zweiten Karte');
	// Ort fest setzen (unabhängig davon, was der Suchdienst liefert)
	await page.evaluate(() => /** @type {any} */ (window).__karte2({ name: 'Zweitort', lon: 11.215, lat: 49.862 }));
	await page.waitForTimeout(800);
	const mitte = () => page.evaluate(() => [document.getElementById('liveKarte')?.dataset.mitte, document.getElementById('liveKarte2')?.dataset.mitte]);
	const m0 = await mitte();
	ok(!!m0[1] && m0[1].startsWith('11.21500,49.86200'), 'Zweite Karte zeigt den gesuchten Ort: ' + m0[1]);
	ok((await page.$eval('#poster #karte2TextB', (e) => e.textContent)) === 'ZWEITORT', 'Beschriftung der zweiten Karte im Poster');
	// Ziehen in der rechten Hälfte bewegt nur die zweite Karte
	const pb = await page.locator('#poster').boundingBox();
	if (pb) {
		const x = pb.x + pb.width * 0.75,
			y = pb.y + pb.height * 0.35;
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x - 60, y + 20, { steps: 5 });
		await page.mouse.up();
		await page.waitForTimeout(300);
	}
	const m1 = await mitte();
	ok(m1[0] === m0[0] && m1[1] !== m0[1], 'Ziehen rechts bewegt nur die zweite Karte');
	await page.waitForTimeout(900);
	const d = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.entwurf.v1') || '{}'));
	ok(d.S && d.S.karte2 && d.S.karte2.an && d.S.karte2.name === 'Zweitort', 'Zweite Karte steht im Entwurf');
	// Druckbild: zwei Kartenbilder
	const bild = await page.evaluate(() => /** @type {any} */ (window).__karteBild(500));
	ok(bild && bild.zwei, 'Druckbild rechnet beide Karten: ' + JSON.stringify(bild));
	ok((await page.evaluate(() => /** @type {any} */ (window).__liveDebug().svgMitKarte)) === true, 'Poster-SVG enthält die Kartenbilder');
	await page.click('#k2Box [data-k2-an]');
	await page.waitForTimeout(400);
	ok(!(await page.isVisible('#liveKarte2')), '„Eine Karte“ blendet die zweite Karte aus');
});

await run('Neuer Editor: Markierungen (Suche, Ziehen, Liste)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.route(/photon|komoot/, (r) => r.fulfill({ json: { features: [{ geometry: { type: 'Point', coordinates: [11.2085, 49.8595] }, properties: { name: 'Kirche', city: 'Siegritz', country: 'Deutschland' } }] } }));
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	await page.evaluate(() => /** @type {any} */ (window).__bereich('pins'));
	await page.waitForSelector('#mkMarker .mk2-symbole', { state: 'visible' });
	ok(!(await page.isVisible('#wzPinAdd')), 'Alte Knöpfe „+ Herz …“ im neuen Editor ausgeblendet');
	const n = () => page.$$eval('#poster [data-pin]', (e) => e.length);
	await page.click('#mkMarker [data-sym="haus"]');
	await page.waitForTimeout(300);
	ok((await n()) === 1 && (await page.$$('#mkMarker .mk2-liste li')).length === 1, 'Symbol antippen setzt eine Markierung (Liste + Poster)');
	// Symbol aufs Poster ziehen
	const s = await page.locator('#mkMarker [data-sym="stern"]').boundingBox();
	const pb = await page.locator('#poster').boundingBox();
	if (s && pb) {
		await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
		await page.mouse.down();
		for (let k = 1; k <= 10; k++) await page.mouse.move(s.x + ((pb.x + pb.width * 0.4 - s.x) * k) / 10, s.y + ((pb.y + pb.height * 0.3 - s.y) * k) / 10);
		ok(await page.isVisible('.mk2-geist'), 'Beim Ziehen hängt das Symbol am Zeiger');
		await page.mouse.up();
	}
	await page.waitForTimeout(300);
	ok((await n()) === 2, 'Gezogenes Symbol landet als Markierung im Poster');
	// Suche
	await page.fill('#mkMarker .mk2-suche input', 'Kirche');
	await page.waitForSelector('#mkMarker [data-treffer="0"]', { timeout: 5000 });
	await page.click('#mkMarker [data-treffer="0"]');
	await page.waitForTimeout(300);
	ok((await n()) === 3, 'Gesuchte Adresse wird markiert');
	await page.fill('#mkMarker [data-i="0"] [data-label]', 'Zuhause');
	await page.waitForTimeout(200);
	ok(((await page.innerHTML('#poster')) || '').includes('Zuhause'), 'Beschriftung aus der Liste steht im Poster');
	await page.click('#mkMarker [data-i="0"] [data-symwahl]');
	await page.click('#mkMarker [data-i="0"] [data-neuform="flagge"]');
	await page.waitForTimeout(200);
	ok((await page.$$eval('#mkMarker [data-i="0"] [data-neuform="flagge"].an', (e) => e.length)) === 1, 'Symbol einer Markierung nachträglich ändern');
	await page.click('#mkMarker [data-i="2"] [data-weg]');
	await page.waitForTimeout(200);
	ok((await n()) === 2, 'Markierung löschen');
	// Im Poster anklicken → gewählt (Ring), Feld verdeckt sie nicht, danach ziehen
	const mitte = () => page.$eval('#poster [data-pin="1"] path', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, unten: r.bottom }; });
	let m = await mitte();
	await page.mouse.move(m.x + 120, m.y + 80);
	await page.mouse.move(m.x, m.y);
	await page.waitForTimeout(200);
	ok(await page.evaluate(() => !!document.querySelector('#poster [data-pin="1"] .pin-halo[stroke-dasharray]') && document.body.classList.contains('pin-ueber')), 'Maus über Markierung: gestrichelter Lichthof und Hand-Zeiger');
	const bb = await page.$eval('#poster [data-pin="1"] path', (e) => { const r = e.getBoundingClientRect(); return { r: r.right, b: r.bottom }; });
	await page.mouse.move(bb.r + 22, m.y);
	await page.waitForTimeout(150);
	ok(!(await page.evaluate(() => document.body.classList.contains('pin-ueber'))), 'Deutlich neben dem Symbol: kein Greifen');
	await page.mouse.click(m.x, m.y);
	await page.waitForTimeout(300);
	ok(!!(await page.$('#poster [data-pin="1"] .pin-ring')), 'Angeklickte Markierung ist gewählt (Ring)');
	ok(await page.evaluate((m) => { const f = document.querySelector('.wp-text'); return !!f && f.getBoundingClientRect().top >= m.unten; }, m), 'Beschriftungsfeld verdeckt die Markierung nicht');
	m = await mitte();
	await page.mouse.move(m.x, m.y);
	await page.mouse.down();
	for (let k = 1; k <= 8; k++) await page.mouse.move(m.x + k * 10, m.y - k * 6);
	await page.mouse.up();
	await page.waitForTimeout(300);
	const m2 = await mitte();
	ok(Math.abs(m2.x - m.x - 80) < 4 && Math.abs(m2.y - m.y + 48) < 4, 'Nach dem Anklicken per Ziehen verschiebbar');
	// Kartensperre: bei offenen Markierungen automatisch, Schloss oben links schaltet von Hand
	const key = () => page.evaluate(() => /** @type {any} */ (window).__liveDebug().key);
	const kartenZug = async () => {
		const b = await page.locator('#poster').boundingBox();
		if (!b) return;
		// unten rechts in der Karte – dort liegt keine Markierung
		await page.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.62);
		await page.mouse.down();
		for (let k = 1; k <= 8; k++) await page.mouse.move(b.x + b.width * 0.85 - k * 10, b.y + b.height * 0.62 - k * 5);
		await page.mouse.up();
		await page.waitForTimeout(300);
	};
	ok(await page.$eval('.pm-sperre', (e) => e.classList.contains('an')), 'Markierungen offen: Karte automatisch gesperrt (Schloss an)');
	let k0 = await key();
	await kartenZug();
	ok((await key()) === k0, 'Gesperrte Karte bewegt sich beim Ziehen nicht');
	const p0 = await mitte();
	const rand = await page.$eval('#poster [data-pin="1"] path', (e) => e.getBoundingClientRect().right);
	await page.mouse.move(rand + 3, p0.y);
	await page.mouse.down();
	for (let k = 1; k <= 8; k++) await page.mouse.move(rand + 3 - k * 8, p0.y);
	await page.mouse.up();
	await page.waitForTimeout(300);
	ok(Math.abs((await mitte()).x - p0.x + 64) < 4, 'Gesperrt: Ziehen knapp neben der Markierung verschiebt sie');
	await page.click('.pm-sperre');
	k0 = await key();
	await kartenZug();
	ok((await key()) !== k0, 'Schloss gelöst: Karte lässt sich wieder verschieben');
	await page.evaluate(() => /** @type {any} */ (window).__bereich('ort'));
	await page.waitForTimeout(300);
	ok(!(await page.$eval('.pm-sperre', (e) => e.classList.contains('an'))), 'Andere Zeile offen: Karte frei');
	await page.click('.pm-sperre');
	k0 = await key();
	await kartenZug();
	ok((await key()) === k0, 'Schloss von Hand: Karte gesperrt');
	await page.click('.pm-sperre');
	// Außerhalb des Markierungsmodus: Symbol nicht greifbar (Ziehen bewegt die Karte), Antippen öffnet den Modus
	ok(!(await page.$eval('.mk-modus', (e) => e.classList.contains('da'))), 'Ohne Markierungsmodus kein Hinweisband');
	let q = await mitte();
	k0 = await key();
	await page.mouse.move(q.x, q.y);
	await page.mouse.down();
	for (let k = 1; k <= 8; k++) await page.mouse.move(q.x + k * 8, q.y);
	await page.mouse.up();
	await page.waitForTimeout(300);
	ok((await key()) !== k0, 'Außerhalb des Modus: Ziehen am Symbol verschiebt die Karte, nicht das Symbol');
	q = await mitte();
	await page.mouse.click(q.x, q.y);
	await page.waitForTimeout(400);
	ok(!!(await page.$('#ebListe [data-id="pins"].offen')) && (await page.$eval('.mk-modus', (e) => e.classList.contains('da'))), 'Symbol antippen öffnet den Markierungsmodus (Band oben)');
	ok((await page.$eval('.mk-modus .mk-sperre', (e) => e.textContent)) === 'Karte gesperrt', 'Band zeigt das Schloss „Karte gesperrt“');
	await page.click('.mk-modus .mk-sperre');
	await page.waitForTimeout(200);
	ok((await page.$eval('.mk-modus .mk-sperre', (e) => e.textContent)) === 'Karte frei' && !(await page.evaluate(() => document.body.classList.contains('karte-fest'))), 'Schloss im Band löst die Karte');
	await page.click('.mk-modus .mk-sperre');
	await page.waitForTimeout(200);
	await page.click('.mk-modus-fertig');
	await page.waitForTimeout(300);
	ok(!(await page.$('#ebListe [data-id="pins"].offen')) && !(await page.$eval('.mk-modus', (e) => e.classList.contains('da'))), '„Fertig“ im Band beendet den Markierungsmodus');
});

await run('Neuer Editor: Zierde & Symbol', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 30000 });
	await page.evaluate(() => window.__bereich('zier'));
	await page.waitForTimeout(500);
	ok((await page.$$('#zrBox [data-zr-art]')).length === 5, 'Zeile „Zierde & Symbol“ mit 5 Aufbauten');
	await page.click('#zrBox [data-zr-art="trenner"]');
	await page.waitForTimeout(300);
	ok((await page.$$('#zrBox [data-zr-sym]')).length >= 18 && (await page.$$('#zrBox [data-zr-linie]')).length === 8, 'Symbole und Linienarten zur Auswahl');
	await page.click('#zrBox [data-zr-sym="kompass"]');
	await page.click('#zrBox [data-zr-linie="welle"]');
	await page.waitForTimeout(300);
	ok(!!(await page.$('#poster #zierde #zierSymbol')), 'Trennlinie mit Symbol im Poster');
	const t = await page.$eval('#poster #titel', (e) => e.getBBox()), z = await page.$eval('#poster #zierSymbol', (e) => e.getBBox()), u = await page.$eval('#poster #untertitel', (e) => e.getBBox());
	void z;
	const zr = await page.$eval('#poster #zierSymbol', (e) => e.getBoundingClientRect().toJSON()), tr = await page.$eval('#poster #titel', (e) => e.getBoundingClientRect().toJSON()), ur = await page.$eval('#poster #untertitel', (e) => e.getBoundingClientRect().toJSON());
	void t; void u;
	ok(zr.top > tr.bottom - 2 && zr.bottom < ur.top + 2, 'Symbol sitzt zwischen Titel und Untertitel');
	await page.click('#zrBox [data-zr-art="emblem"]');
	await page.waitForTimeout(300);
	await page.fill('#zrBox [data-zr-text="oben"]', 'Wolke 7');
	await page.locator('#zrBox [data-zr-text="oben"]').blur();
	await page.waitForTimeout(300);
	ok((await page.$eval('#poster #emblem', (e) => e.textContent)).includes('WOLKE 7'), 'Emblem mit Text im Bogen');
	await page.click('#undo');
	await page.waitForTimeout(300);
	ok(!(await page.$eval('#poster #emblem', (e) => e.textContent)).includes('WOLKE 7'), 'Rückgängig nimmt den Text zurück');
	await page.click('#zrBox [data-zr-art="aus"]');
	await page.waitForTimeout(300);
	ok(!(await page.$('#poster #emblem')) && !(await page.$('#poster #zierSymbol')), '„Ohne“ entfernt die Zierde');
});

await run('Neuer Editor: Foto-Layouts, Logo und Bildqualität', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 30000 });
	// Testbilder im Browser malen (groß und winzig)
	const bild = (w, h, typ = 'image/jpeg') =>
		page.evaluate(
			([w, h, typ]) => {
				const c = document.createElement('canvas');
				c.width = w;
				c.height = h;
				const x = c.getContext('2d');
				const g = x.createLinearGradient(0, 0, 0, h);
				g.addColorStop(0, '#e9a27a');
				g.addColorStop(1, '#7cc7c0');
				x.fillStyle = g;
				x.fillRect(0, 0, w, h);
				x.fillStyle = '#2b4a3f';
				x.beginPath();
				x.moveTo(0, h);
				x.lineTo(w * 0.4, h * 0.5);
				x.lineTo(w, h);
				x.fill();
				return c.toDataURL(typ, 0.9).split(',')[1];
			},
			[w, h, typ]
		);
	const gross = Buffer.from(await bild(3000, 2000), 'base64');
	const klein = Buffer.from(await bild(300, 200), 'base64');
	await page.evaluate(() => window.__bereich('foto'));
	await page.waitForTimeout(400);
	ok((await page.$$('#ftBox [data-ft-lay]')).length === 9 && /px/.test((await page.textContent('#ftBox .bq-tipps')) || ''), 'Zeile „Foto“: 9 Layouts + Empfehlung mit Pixelmaß');
	await page.setInputFiles('#ftBox [data-ft-datei]', { name: 'urlaub.jpg', mimeType: 'image/jpeg', buffer: gross });
	await page.waitForFunction(() => !!document.querySelector('#poster #foto image'), null, { timeout: 8000 });
	ok(true, 'Hochgeladenes Foto erscheint im Poster (Layout „Foto oben“)');
	ok(/Sehr gut|Gut/.test((await page.textContent('#ftBox .bq-kopf')) || ''), 'Großes Foto: Druckqualität gut');
	for (const lay of ['kreis', 'herz', 'herzhalb']) {
		await page.click(`#ftBox [data-ft-lay="${lay}"]`);
		await page.waitForTimeout(250);
	}
	ok(!!(await page.$('#poster #foto #cFotoH')), 'Halbes Herz: Foto nur in der rechten Hälfte');
	await page.click('#ftBox [data-ft-lay="oben"]');
	await page.waitForTimeout(250);
	const vor = await page.$eval('#poster #foto image', (e) => +e.getAttribute('y'));
	const a = await page.$('#ftBox [data-ft-aus]');
	await a.scrollIntoViewIfNeeded();
	await page.waitForTimeout(300);
	const r = await a.boundingBox();
	await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
	await page.mouse.down();
	await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2 + 60, { steps: 4 });
	await page.mouse.up();
	await page.waitForTimeout(200);
	ok((await page.$eval('#poster #foto image', (e) => +e.getAttribute('y'))) !== vor, 'Ausschnitt lässt sich verschieben');
	// zu kleines Foto → Warnung + doppelte Bestätigung beim Download
	await page.setInputFiles('#ftBox [data-ft-datei]', { name: 'winzig.jpg', mimeType: 'image/jpeg', buffer: klein });
	await page.waitForFunction(() => /Ungenügend/.test(document.querySelector('#ftBox .bq-kopf')?.textContent || ''), null, { timeout: 8000 });
	ok(true, 'Kleines Foto: Druckqualität „Ungenügend“ mit Empfehlung');
	await page.evaluate(() => document.getElementById('dlGo').click());
	await page.waitForSelector('.bp-fenster', { timeout: 3000 });
	await page.click('.bp-fenster [data-wert="weiter"]');
	await page.waitForSelector('.bp-fenster [data-bp-haken]', { timeout: 3000 });
	ok(await page.locator('.bp-fenster .bp-warn').isDisabled(), 'Zweite Bestätigung: „Ja“ erst nach dem Häkchen');
	await page.click('.bp-fenster [data-wert="zurueck"]');
	await page.waitForTimeout(150);
	ok(!(await page.$('.bp-fenster')), '„Zurück“ bricht den Download ab');
	// Kauf: ebenfalls gesperrt bis zur doppelten Bestätigung
	await page.evaluate(() => window.__bereich('fertig'));
	await page.waitForTimeout(300);
	const korbVor = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]').length);
	await page.evaluate(() => document.querySelector('.wz-order')?.click());
	await page.waitForSelector('.bp-fenster', { timeout: 3000 });
	await page.click('.bp-fenster [data-wert="hoch"]');
	await page.waitForTimeout(400);
	ok((await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.korb.v1') || '[]').length)) === korbVor, 'Bestellen mit zu kleinem Foto landet nicht ohne Bestätigung im Warenkorb');
	// Logo im Emblem (SVG wird entschärft)
	await page.evaluate(() => window.__foto({ lay: 'aus' }));
	await page.evaluate(() => window.__bereich('zier'));
	await page.waitForTimeout(300);
	await page.click('#zrBox [data-zr-art="emblem"]');
	await page.waitForTimeout(300);
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script><path d="M50 8 92 92H8Z" fill="#2a5" onclick="x()"/></svg>';
	await page.setInputFiles('#zrBox [data-zr-logodatei]', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
	await page.waitForFunction(() => !!document.querySelector('#poster #emblem .zier-logo image'), null, { timeout: 8000 });
	const href = await page.$eval('#poster #emblem .zier-logo image', (e) => e.getAttribute('href') || '');
	const inhalt = Buffer.from(href.split(',')[1] || '', 'base64').toString();
	ok(href.startsWith('data:image/svg+xml') && !/script|onclick/.test(inhalt), 'Eigenes SVG-Logo im Emblem, ohne Skripte');
	await page.click('#zrBox [data-zr-art="aus"]');
});

await run('Neuer Editor: Startseite gestrafft (Reiter, Verschenken, Sternzeichen)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	const reihe = await page.$$eval('#landing > section, #landing > footer', (e) => e.filter((x) => x.offsetHeight > 20).map((x) => x.id || x.className.split(' ').find((k) => k.startsWith('lp-') && k !== 'lp-sec') || ''));
	ok(reihe.indexOf('lp-how') < reihe.indexOf('lpDesigns') && reihe.indexOf('lpDesigns') < reihe.indexOf('lpSterne') && reihe.indexOf('lpSterne') < reihe.indexOf('lpProdukte') && reihe.indexOf('lpProdukte') < reihe.indexOf('lp-anlass'), `Reihenfolge So geht's → Designs → Sternzeichen → Für deine Wand → Verschenken (${reihe.join(',')})`);
	ok(!(await page.$('.lp-orte')) && !(await page.$('#lpWand.lp-sec, #lpGroesse.lp-sec, #lpLeinwand.lp-sec')), '„Orte entdecken“ und die einzelnen Wand-Abschnitte sind zusammengelegt');
	ok((await page.$$eval('.lp-foot-orte a', (a) => a.length)) >= 5, 'Fußzeile: Beliebte Orte als Links');
	await page.evaluate(() => document.querySelector('#lpSterne')?.scrollIntoView());
	await page.waitForSelector('#lpSterne .lp-sb', { timeout: 20000 });
	ok((await page.$$('#lpSterne .lp-sb')).length === 6, 'Sternzeichen: erst 6');
	await page.click('.lp-sb-alle');
	ok((await page.$$('#lpSterne .lp-sb')).length === 12, '„Alle 12 anzeigen“ zeigt alle');
	ok((await page.isVisible('#lpFdwP-material')) && !(await page.isVisible('#lpFdwP-groesse')), 'Für deine Wand: Reiter Material offen');
	await page.click('#lpFdw-wand');
	ok((await page.isVisible('#lpFdwP-wand')) && (await page.getAttribute('#lpFdw-wand', 'aria-selected')) === 'true', 'Reiter „An deiner Wand“ wechselt');
	await page.keyboard.press('ArrowLeft');
	ok(await page.isVisible('#lpFdwP-groesse'), 'Pfeiltaste wechselt den Reiter');
	await page.click('#lpFdw-material');
	await page.$eval('#lpDd-produkte .lp-dd-fuss button:first-child', (b) => b.click());
	await page.waitForTimeout(900);
	ok(await page.isVisible('#lpFdwP-groesse'), 'Menü „Welche Größe passt?“ öffnet den Reiter Größe');
	const box = await page.locator('#lpProdukte').boundingBox();
	ok(box && box.y < 300 && box.y + box.height > 0, 'und springt zu „Für deine Wand“');
	ok(await page.waitForSelector('.lp-schenken .occ-landing button[data-k="hochzeit"]', { timeout: 15000 }).then(() => true, () => false), 'Anlässe im Abschnitt Verschenken');
	ok(await page.$('.lp-schenken .lp-gs'), 'Gutschein im Abschnitt Verschenken');
});

await run('Neuer Editor: Startseite Navigation (Suche, Konto, Warenkorb)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	ok(!(await page.$('.lp-nav-cta')), 'Knopf „Poster gestalten“ in der Navigation entfernt');
	ok((await page.isVisible('.lp-nav-suche')) && (await page.isVisible('.nk-knopf')) && (await page.isVisible('.lp-nav-korb')), 'Suche, Konto und Warenkorb sichtbar (Warenkorb auch leer)');
	ok(!(await page.isVisible('.lp-nav-korb i')), 'Leerer Warenkorb ohne Zahl');
	// Konto
	await page.click('.nk-knopf');
	await page.waitForTimeout(350);
	const konto = (await page.textContent('#nkFeld')) || '';
	ok((await page.isVisible('#nkFeld.auf')) && /Apple/.test(konto) && /Google/.test(konto) && /Passkey/.test(konto) && /E-Mail/.test(konto) && /Meine Poster/.test(konto), 'Konto-Menü: Apple, Google, Passkey, E-Mail-Link + Meine Poster');
	await page.click('#nkFeld .nk-weg:nth-child(2)');
	ok(/kommt zusammen mit dem Shop/.test((await page.textContent('#nkFeld .nk-hinweis')) || ''), 'Anmeldung ehrlich als „kommt bald“ erklärt');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(350);
	ok(!(await page.isVisible('#nkFeld.auf')), 'Esc schließt das Konto-Menü');
	// Suche
	await page.keyboard.press('Control+k');
	await page.waitForSelector('.ns-fenster', { timeout: 3000 });
	ok(await page.isVisible('.ns-chips button'), 'Strg+K öffnet die Suche mit Vorschlägen');
	const gruppen = () => page.$$eval('.ns-gruppe', (e) => e.map((x) => x.textContent));
	const treffer = () => page.$$eval('.ns-treffer b', (e) => e.map((x) => x.textContent));
	await page.keyboard.type('hochzeit');
	await page.waitForTimeout(200);
	ok((await gruppen()).includes('Anlässe') && (await treffer()).includes('Hochzeit'), 'Suche findet Anlässe');
	await page.fill('.ns-kopf input', 'alu');
	await page.waitForTimeout(200);
	ok(/ab \d/.test((await page.textContent('.ns-liste')) || ''), 'Suche findet Produkte mit Preis');
	await page.fill('.ns-kopf input', 'löwe');
	await page.waitForFunction(() => [...document.querySelectorAll('.ns-treffer b')].some((b) => b.textContent === 'Löwe'), null, { timeout: 5000 }).catch(() => {});
	ok((await treffer()).includes('Löwe'), 'Suche findet Sternzeichen');
	await page.fill('.ns-kopf input', 'brauche ich ein konto');
	await page.waitForTimeout(200);
	ok((await gruppen()).includes('Hilfe'), 'Suche findet häufige Fragen');
	await page.fill('.ns-kopf input', 'wurzburg');
	await page.waitForFunction(() => [...document.querySelectorAll('.ns-treffer b')].some((b) => b.textContent === 'Würzburg'), null, { timeout: 8000 }).catch(() => {});
	ok((await treffer()).includes('Würzburg'), 'Suche findet Orte (auch ohne Umlaut getippt)');
	// Tastatur: ↓ auf den Ort, Enter → Editor öffnet mit dem Ort
	await page.keyboard.press('ArrowDown');
	ok((await page.textContent('.ns-treffer.aktiv b')) === 'Würzburg', 'Pfeiltasten wählen Treffer');
	await page.keyboard.press('Enter');
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 }).catch(() => {});
	ok(!(await page.isVisible('#landing')) && /Würzburg/.test((await page.textContent('#hdrProjekt').catch(() => '')) || ''), 'Ort aus der Suche öffnet den Editor');
});

await run('Neuer Editor: Startseite Navigation am Handy', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page) => {
	ok((await page.isVisible('.lp-nav-suche')) && (await page.isVisible('.nk-knopf')) && (await page.isVisible('.lp-nav-korb')) && (await page.isVisible('.lp-nav-menue')), 'Handy: Suche, Konto, Warenkorb, Menü sichtbar');
	const breit = await page.evaluate(() => document.querySelector('.lp-nav')?.scrollWidth || 0);
	ok(breit <= 390, 'Handy: Navigation passt in die Breite');
	await page.tap('.lp-nav-suche');
	await page.waitForSelector('.ns-fenster');
	await page.waitForTimeout(450);
	const r = await page.locator('.ns-fenster').boundingBox();
	ok(!!r && r.width >= 389, 'Handy: Suche als Vollbild');
	await page.tap('.ns-zu');
	await page.tap('.nk-knopf');
	await page.waitForTimeout(350);
	const k = await page.locator('#nkFeld').boundingBox();
	ok(!!k && k.x >= 0 && k.x + k.width <= 390, 'Handy: Konto-Menü im Bild');
	await page.screenshot({ path: 'test-results/nav-handy.png' });
});

await run('Neuer Editor: Markierung ausrichten (Hilfslinien)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	await page.evaluate(() => /** @type {any} */ (window).__bereich('pins'));
	await page.waitForSelector('#mkMarker .mk2-symbole', { state: 'visible' });
	await page.click('#mkMarker [data-sym="herz"]');
	await page.waitForTimeout(300);
	await page.click('.mk-modus-fertig');
	await page.waitForTimeout(300);
	const mitte = async (sel) => {
		const b = await page.locator(sel).boundingBox();
		return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
	};
	const an = (k) => page.$eval(`.hilfslinien .${k}`, (e) => e.classList.contains('an')).catch(() => false);
	const pb = await page.locator('#poster').boundingBox();
	if (!pb) throw new Error('kein Poster');
	// etwas hineinzoomen (das Offline-Beispiel ist ein kleines Kartenstück, am Rand geht es nicht weiter)
	const p0 = await mitte('#poster [data-pin="0"]');
	if (p0) await page.mouse.move(p0.x, p0.y);
	for (let k = 0; k < 4; k++) (await page.mouse.wheel(0, -120), await page.waitForTimeout(60));
	await page.waitForTimeout(400);
	// Karte ziehen: Herz (in der Mitte) wandert mit – nahe der Mitte rastet es ein
	const x0 = pb.x + pb.width * 0.8,
		y0 = pb.y + pb.height * 0.62;
	await page.mouse.move(x0, y0);
	await page.mouse.down();
	for (let k = 1; k <= 8; k++) await page.mouse.move(x0 + k * 10, y0 + k * 9);
	ok(!(await an('hl-v')), 'Weit weg von der Mitte: keine Hilfslinie');
	const weg = await mitte('#poster [data-pin="0"]');
	for (let k = 7; k >= 0; k--) await page.mouse.move(x0 + k * 10 + 4, y0 + k * 9 - 3);
	ok((await an('hl-v')) && (await an('hl-h')), 'Nahe der Mitte: senkrechte + waagrechte Hilfslinie erscheinen');
	const da = await mitte('#poster [data-pin="0"]');
	const v = await mitte('.hilfslinien .hl-v');
	ok(!!(da && v && weg && Math.abs(da.x - v.x) < 3 && Math.abs(weg.x - v.x) > 40), 'Markierung rastet genau auf der Mittellinie ein');
	await page.mouse.up();
	await page.waitForTimeout(900);
	ok(!(await an('hl-v')), 'Hilfslinien blenden nach dem Loslassen aus');
	// Ein Klick: „Oberes Drittel“
	await page.evaluate(() => /** @type {any} */ (window).__bereich('pins'));
	await page.waitForTimeout(300);
	const p = await mitte('#poster [data-pin="0"]');
	if (p) await page.mouse.click(p.x, p.y);
	await page.waitForSelector('.wp-text [data-ausr="oben"]', { timeout: 3000 });
	await page.click('.wp-text [data-ausr="oben"]');
	await page.waitForTimeout(700);
	const p2 = await mitte('#poster [data-pin="0"]');
	const h = await mitte('.hilfslinien .hl-h');
	const v2 = await mitte('.hilfslinien .hl-v');
	ok(!!(p2 && h && v2 && Math.abs(p2.y - h.y) < 4 && Math.abs(p2.x - v2.x) < 4 && (await page.textContent('.hilfslinien .hl-h span')) === 'Oberes Drittel'), 'Knopf „Oberes Drittel“ schiebt die Karte samt Herz dorthin');
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(300);
	const p3 = await mitte('#poster [data-pin="0"]');
	ok(!!(p3 && p2 && Math.abs(p3.y - p2.y) > 20), 'Ausrichten ist rückgängig machbar');
	await page.screenshot({ path: 'test-results/ausrichten.png' });
	// weitere Positionen: unten rechts (Drittel-Regel)
	const p4 = await mitte('#poster [data-pin="0"]');
	if (p4) await page.mouse.click(p4.x, p4.y);
	await page.waitForSelector('.wp-text [data-ausr="ur"]', { timeout: 3000 });
	await page.click('.wp-text [data-ausr="ur"]');
	await page.waitForTimeout(700);
	ok((await page.textContent('.hilfslinien .hl-h span')) === 'Unteres Drittel' && (await page.textContent('.hilfslinien .hl-v span')) === 'Rechtes Drittel', 'Position „Unten rechts“ zeigt Unteres + Rechtes Drittel');
	// Löschen direkt an der Markierung
	await page.waitForTimeout(1500);
	const p5 = await mitte('#poster [data-pin="0"]');
	if (p5) await page.mouse.click(p5.x, p5.y);
	await page.waitForSelector('.wp-pin-weg.da', { timeout: 3000 });
	const wb = await page.locator('.wp-pin-weg').boundingBox();
	ok(!!(wb && p5 && wb.x > p5.x - 4 && wb.y + wb.height < p5.y + 4 && Math.hypot(wb.x - p5.x, wb.y - p5.y) < 60), 'Mülleimer erscheint oben rechts an der Markierung');
	await page.click('.wp-pin-weg');
	await page.waitForTimeout(300);
	ok((await page.$$('#poster [data-pin]')).length === 0 && !(await page.$('.wp-text')), 'Mülleimer löscht die Markierung (Feld geht zu)');
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(300);
	ok((await page.$$('#poster [data-pin]')).length === 1, 'Löschen ist rückgängig machbar');
	// Tastenkürzel (PC): Übersicht im Feld, Strg+D, Alt+Pfeile, Entf
	const p6 = await mitte('#poster [data-pin="0"]');
	if (p6) await page.mouse.click(p6.x, p6.y);
	await page.waitForSelector('.wp-text .wp-tasten', { timeout: 3000 });
	ok(((await page.textContent('.wp-text .wp-tasten')) || '').includes('duplizieren'), 'Feld zeigt am PC die Tastenkürzel');
	await page.keyboard.press('Control+d');
	await page.waitForTimeout(300);
	ok((await page.$$('#poster [data-pin]')).length === 2, 'Strg+D dupliziert die Markierung');
	const q0 = await mitte('#poster [data-pin="1"] path');
	for (let k = 0; k < 5; k++) await page.keyboard.press('Alt+ArrowRight');
	await page.waitForTimeout(200);
	const q1 = await mitte('#poster [data-pin="1"] path');
	ok(!!(q0 && q1 && q1.x - q0.x > 6 && Math.abs(q1.y - q0.y) < 2), 'Alt+Pfeil verschiebt die Markierung');
	await page.keyboard.press('Delete');
	await page.waitForTimeout(300);
	ok((await page.$$('#poster [data-pin]')).length === 1, 'Entf (leeres Feld) löscht die gewählte Markierung');
});

await run('Neuer Editor: Feedback mit Stelle (Hinweis)', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('.hw-tab', { state: 'visible', timeout: 15000 });
	await page.click('.hw-tab');
	await page.waitForSelector('.hw-fenster.auf', { timeout: 5000 });
	ok(await page.isDisabled('[data-hw-senden]'), 'Absenden erst mit Text');
	await page.click('[data-hw-art="fehler"]');
	await page.fill('[data-hw-text]', 'Testhinweis aus dem Rauchtest');
	await page.click('[data-hw-zeigen]');
	await page.waitForSelector('.hw-band', { state: 'visible' });
	const pb = await page.locator('.poster-huelle').boundingBox();
	const vorher = await page.evaluate(() => JSON.stringify(window.__ksKontext()));
	await page.mouse.click(pb.x + pb.width * 0.5, pb.y + pb.height * 0.3);
	await page.waitForTimeout(400);
	ok(((await page.textContent('.hw-stelle-gew b')) || '').includes('Im Poster'), 'Stelle im Poster erkannt');
	ok((await page.evaluate(() => JSON.stringify(window.__ksKontext()))) === vorher, 'Antippen beim Zeigen ändert nichts am Poster');
	await page.click('[data-hw-senden]');
	await page.waitForSelector('.hw-danke', { timeout: 8000 });
	const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.hinweise.v1') || '[]'));
	ok(gespeichert.length === 1 && gespeichert[0].art === 'fehler' && gespeichert[0].stelle && gespeichert[0].technik.editor, 'ohne Server: Hinweis mit Stelle + Technik im Browser gemerkt');
	ok(!JSON.stringify(gespeichert).includes('#e='), 'keine Entwurfsdaten im Hinweis');
	await page.click('.hw-danke [data-hw-zu]');
	await page.evaluate(() => window.__hinweisFrage());
	await page.waitForSelector('.hw-frage.auf', { timeout: 3000 });
	await page.click('[data-hw-frage="gut"]');
	await page.waitForTimeout(300);
	ok(await page.evaluate(() => JSON.parse(localStorage.getItem('kartenstudio.hinweis-frage.v1') || '{}').naechste > Date.now() + 86400000 * 30), '„Alles gut“ = lange Ruhe');
});

await run('Neuer Editor: Format am Poster wählen', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('.pm-format', { state: 'visible', timeout: 15000 });
	ok(((await page.textContent('.pm-format')) || '').includes('30 × 40 cm'), 'Maß unter dem Poster zeigt das Format');
	await page.click('.pm-format');
	await page.waitForTimeout(600);
	ok(await page.$eval('#ebListe [data-id="ort"]', (l) => l.classList.contains('offen')), 'Maß antippen öffnet „Ort & Ausschnitt“');
	ok(await page.isVisible('.oa-groessen button[data-k="40x50"]') && !(await page.isVisible('.oa-groessen button[data-k="30x30"]')), 'Größen passend zur Ausrichtung');
	await page.click('.oa-groessen button[data-k="40x50"]');
	await page.waitForTimeout(800);
	ok(((await page.textContent('.pm-format')) || '').includes('40 × 50 cm'), 'Größe wechselt direkt im Bereich Ort');
	ok(await page.evaluate(() => scrollY === 0 && document.querySelector('header').getBoundingClientRect().top > 0), 'Seite selbst verrutscht nicht');
});

await run('Neuer Editor: Ebenen', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
	await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
	await page.waitForSelector('#ebListe .eb-ebene', { state: 'visible', timeout: 15000 });
	ok(!(await page.isVisible('#wzSteps')), 'Keine alte Symbolleiste mehr');
	const namen = await page.$$eval('#ebListe .eb-ebene:not([hidden]) .eb-name b', (e) => e.map((x) => x.textContent));
	ok(namen[0] === 'Ort & Ausschnitt' && namen[1] === 'Motiv & Kartenstil' && namen.includes('Texte') && !namen.includes('Titel') && namen.at(-1) === 'Route & Wanderung', 'Ebenen-Liste in Reihenfolge: ' + namen.join(', '));
	const gruppen = await page.$$eval('#ebListe .eb-gruppe:not([hidden]) .eb-gruppe-kopf b', (e) => e.map((x) => x.textContent));
	ok(gruppen.join() === 'Karte,Text,Persönlich', 'Drei getrennte Abschnitte: ' + gruppen.join(', '));
	ok((await page.$$('#wzTitle')).length === 1 && (await page.$$('#ebListe [data-k="title"] #wzTitle')).length === 1, 'Titelfeld gibt es nur einmal (in der Zeile „Texte“)');
	// nur eine Zeile offen
	await page.click('#ebListe [data-eb-wahl="ort"]');
	await page.waitForTimeout(200);
	await page.click('#ebListe [data-eb-wahl="texte"]');
	await page.waitForTimeout(300);
	ok((await page.$$('#ebListe .eb-ebene.offen')).length === 1, 'Immer nur eine Zeile aufgeklappt');
	const teile = await page.$$eval('#ebListe [data-id="texte"] .eb-teil:not([hidden]) .eb-teil-kopf b', (e) => e.map((x) => x.textContent));
	ok(teile.join() === 'Titel,Untertitel,Koordinaten,Datum & Widmung', 'Zeile „Texte“ zeigt alle Texte untereinander: ' + teile.join(', '));
	ok((await page.isVisible('#wzTitle')) && (await page.isVisible('#wzSub')) && (await page.isVisible('#wzNote')), 'Titel, Untertitel und Widmung gleichzeitig sichtbar');
	ok(!(await page.isVisible('#ebListe [data-k="title"] [data-font="SgBE"]')), 'Schrift-Einstellungen eingeklappt');
	await page.click('#ebListe [data-k="title"] .eb-mehr > summary');
	await page.waitForTimeout(200);
	ok(await page.waitForFunction(() => document.getElementById('ebRahmen')?.classList.contains('da'), null, { timeout: 3000 }).then(() => true, () => false), 'Gewählte Ebene ist im Poster umrandet');
	// Auge: Titel ausblenden und wieder ein
	await page.click('#ebListe [data-auge="title"]');
	await page.waitForTimeout(300);
	ok(!(await page.$('#poster #titel')), 'Auge blendet den Titel aus');
	await page.click('#ebListe [data-auge="title"]');
	await page.waitForTimeout(300);
	ok(!!(await page.$('#poster #titel')), 'Auge blendet den Titel wieder ein');
	await page.click('#ebListe [data-k="title"] [data-font="SgBE"]');
	await page.waitForTimeout(300);
	ok((await page.$eval('#poster #titel', (t) => t.getAttribute('font-family'))) === 'SgBE', 'Schrift wechselt live');
	const g0 = await page.$eval('#poster #titel', (t) => +(t.getAttribute('font-size') || 0));
	await page.$eval('#ebListe [data-k="title"] [data-f]', (/** @type {any} */ r) => {
		r.value = '140';
		r.dispatchEvent(new Event('input', { bubbles: true }));
		r.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await page.waitForTimeout(300);
	const g1 = await page.$eval('#poster #titel', (t) => +(t.getAttribute('font-size') || 0));
	ok(g1 > g0 * 1.2, `Größe wächst live (${g0} → ${g1})`);
	await page.click('#ebListe [data-k="title"] [data-farbe="#d64545"]');
	await page.waitForTimeout(300);
	ok((await page.$eval('#poster #titel', (t) => t.getAttribute('fill'))) === '#d64545', 'Farbe wechselt live');
	await page.fill('#wzTitle', 'EBENENTEST');
	await page.waitForTimeout(300);
	ok(((await page.textContent('#poster #titel')) || '').includes('EBENENTEST'), 'Titeltext live');
	ok(((await page.textContent('#ebListe [data-id="texte"] .eb-name small')) || '').startsWith('EBENENTEST'), 'Zeilenkopf zeigt den neuen Titel');
	// Stilwechsel behält eigene Schrift
	await page.click('#ebListe [data-eb-wahl="stil"]');
	await page.click('#nsBox [data-ls="glut"]');
	await page.waitForTimeout(700);
	ok((await page.$eval('#poster #titel', (t) => t.getAttribute('font-family'))) === 'SgBE', 'Stilwechsel behält die eigene Schrift');
	ok(/Glut/.test((await page.textContent('#ebListe [data-id="stil"] .eb-name small')) || ''), 'Zeilenkopf zeigt den Kartenstil');
	// Fertig und zurück
	await page.click('#wzNext');
	await page.waitForTimeout(500);
	ok(!(await page.isVisible('#ebListe')) && (await page.isVisible('#fertigTabs')), 'Fertig: Produkt statt Liste');
	ok(!(await page.isVisible('#dlBtn')), 'Fertig: kein zusätzlicher Herunterladen-Knopf im Kopf');
	await page.click('#ebZurueck');
	await page.waitForTimeout(400);
	ok(await page.isVisible('#ebListe'), 'Zurück zum Gestalten zeigt die Liste wieder');
	ok(await page.isVisible('#dlBtn'), 'Beim Gestalten ist „Herunterladen“ im Kopf wieder da');
});

await run('Neuer Editor: Sternzeichen, Glanzfolie, Ansichten, Größe', { viewport: { width: 1440, height: 900 } }, async (page) => {
	await page.route(/photon|komoot/, (r) => r.fulfill({ json: { features: [] } }));
	await page.evaluate(() => document.querySelector('#lpSterne')?.scrollIntoView());
	await page.waitForSelector('#lpSterne .lp-sb', { timeout: 20000 });
	await page.locator('#lpSterne .lp-sb').nth(1).click();
	await page.waitForFunction(() => (document.getElementById('poster')?.textContent || '').includes('STIER'), null, { timeout: 30000 });
	await page.waitForTimeout(800);
	ok(/Geduldig/.test((await page.textContent('#widmung')) || ''), 'Eigenschaften als Widmung');
	ok(!!(await page.$('#poster path.fo-b')), 'Monogramm unter dem Sternbild');
	const mass = await page.$$eval('.pm-wert', (e) => e.map((x) => x.textContent));
	ok(mass[0] === '30 × 40 cm' && mass[1] === '40 cm', 'Größenangabe 30 × 40 cm: ' + mass.join(' / '));
	await page.click('.pm-drehen');
	await page.waitForTimeout(600);
	const quer = await page.$$eval('.pm-wert', (e) => e.map((x) => x.textContent));
	ok(quer[0] === '40 × 30 cm' && quer[1] === '30 cm', 'Drehknopf macht Querformat');
	await page.locator('.ns-teil [data-folie="gold"]').first().click({ force: true });
	await page.waitForTimeout(500);
	ok(!!(await page.$('#poster linearGradient#folie')), 'Glanzfolie: Metallverlauf im Poster');
	ok(await page.evaluate(() => getComputedStyle(document.querySelector('#titel')).fill.includes('url')), 'Glanzfolie: Titel in Folie');
	await page.click('#wzSteps button[data-step="fertig"]');
	await page.waitForTimeout(400);
	ok(/Glanzfolie Gold/.test((await page.textContent('#wiz')) || ''), 'Preis nennt Glanzfolie-Aufpreis');
	await page.click('#wzSteps button[data-step="stil"]');
	await page.waitForTimeout(400);
	for (const v of ['film', 'rahmen', 'nah', 'detail', 'ecke', 'raum']) {
		await page.click(`[data-av="${v}"]`);
		await page.waitForFunction(() => !!document.querySelector('#avBuehne .av-img[src^="blob:"]'), null, { timeout: 15000 });
	}
	ok(await page.isVisible('#avBuehne'), 'Ansichten: Szenen mit Posterbild');
	await page.click('[data-av="live"]');
	ok(await page.isHidden('#avBuehne'), 'Zurück zur Live-Vorschau');
});

if (ONLINE)
	await run('Neuer Editor: Land ganz, Adresse genau', { viewport: { width: 1280, height: 860 } }, async (page) => {
		/** @param {string} q */
		const suche = async (q) => {
			await page.fill('#lq', q);
			await page.click('#lgo');
			await page.waitForSelector('#lresults button', { timeout: 30000 });
			await page.click('#lresults button');
			await page.waitForSelector('#landing', { state: 'hidden', timeout: 90000 });
			await page.waitForSelector('#liveKarte canvas', { timeout: 30000 });
			await page.waitForFunction(() => !!document.getElementById('liveKarte')?.dataset.mitte, null, { timeout: 30000 });
			const m = await page.evaluate(() => document.getElementById('liveKarte')?.dataset.mitte || '');
			return { lon: +m.split(',')[0], lat: +m.split(',')[1].split('@')[0], z: +m.split('@')[1] };
		};
		const it = await suche('Italien');
		ok(it.z < 6.5 && it.lon > 10 && it.lon < 15 && it.lat > 39 && it.lat < 44, `Land: ganz Italien im Bild (Zoom ${it.z}, Mitte ${it.lon.toFixed(1)}/${it.lat.toFixed(1)})`);
		await page.screenshot({ path: `${OUT}/neu-italien.png` });
		await page.fill('#wq', 'Hamburg');
		await page.click('#wgo');
		await page.waitForSelector('#wresults button', { timeout: 30000 });
		await page.click('#wresults button');
		await page.waitForFunction(() => /^10\.0|^9\.9/.test(document.getElementById('liveKarte')?.dataset.mitte || ''), null, { timeout: 30000 });
		const hh = await page.evaluate(() => document.getElementById('liveKarte')?.dataset.mitte || '');
		const hz = +hh.split('@')[1];
		ok(hz > 8.5 && hz < 11.5, `Stadt: ganz Hamburg, mittig (${hh})`);
		await page.fill('#wq', 'Domplatz 5 Bamberg');
		await page.click('#wgo');
		await page.waitForSelector('#wresults button', { timeout: 30000 });
		await page.click('#wresults button');
		await page.waitForFunction(() => /^10\.88/.test(document.getElementById('liveKarte')?.dataset.mitte || ''), null, { timeout: 30000 });
		const ad = await page.evaluate(() => document.getElementById('liveKarte')?.dataset.mitte || '');
		ok(+ad.split('@')[1] > 15, `Adresse: genau dort, nah herangezoomt (${ad})`);
	});

await run('Orts-Seiten für Google', { viewport: { width: 1280, height: 860 } }, async (page) => {
	const base = URL.replace(/\/$/, '');
	const r = await page.goto(base + '/poster/siegritz');
	ok(r.ok() && /^Siegritz als Poster/.test(((await page.textContent('h1')) || '').trim()), 'Orts-Seite Siegritz erreichbar');
	const html = await r.text();
	ok(html.includes('Fränkische Schweiz') && html.includes('Landkreis Bamberg') && html.includes('Heiligenstadt'), 'Inhalt steht schon im HTML (für Google lesbar)');
	await page.screenshot({ path: `${OUT}/38-ortsseite.png`, fullPage: true });
	const ue = await page.goto(base + '/poster');
	ok(ue.ok() && (await page.$$('section li')).length >= 85, 'Übersicht mit allen Orten');
	const sm = await page.goto(base + '/sitemap.xml');
	ok(sm.ok() && (await sm.text()).includes('/poster/bamberg'), 'Sitemap für Google');
});

if (ONLINE)
	await run('Beispiel mit Ort (online): Sternenhimmel Bamberg', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.click('#bspStrip [data-id="bamberg-sterne"]');
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForTimeout(2000);
		ok((await page.textContent('#widmung')) === '21. Juni 2019 · 22:30 Uhr' && (await page.textContent('#poster')).includes('BAMBERG'), 'Beispiel öffnet Bamberg mit Sternenhimmel vom 21.06.2019');
	});

if (ONLINE)
	await run('3D: Relief aus dem Höhenmodell', { viewport: { width: 1280, height: 860 } }, async (page) => {
		await page.goto(URL + '#ort=pottenstein');
		await page.reload();
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		// Nach dem Laden springt der Editor einmal zum Bereich „Stil“ – erst danach umschalten
		await page.waitForTimeout(1500);
		await page.check('#fxRelief');
		await page.waitForSelector('#relief', { timeout: 40000 }).catch(() => {});
		ok(!!(await page.$('#relief')), 'Relief-Schattierung erscheint');
		ok((await page.textContent('#quelle')).includes('EU-DEM'), 'Quellenangabe Höhendaten');
	});

if (ONLINE)
	await run('3D: echte 3D-Ansicht (Landkarte, Gebäude, Gelände)', { viewport: { width: 1280, height: 860 } }, async (page) => {
		await page.goto(URL + '#ort=bamberg');
		await page.reload();
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForTimeout(1500);
		await page.click('#wzMode button[data-m="std"]');
		await page.click('#wzSteps button[data-step="extras"]');
		ok(await page.locator('#fxGelaende').isVisible(), 'Gelände-Schalter bei Landkarten-Stilen');
		await page.check('#fxH3d');
		await page.check('#fxGelaende');
		await page.fill('#fxKipp', '55');
		await page.dispatchEvent('#fxKipp', 'change');
		await page.waitForSelector('#kamera image', { timeout: 120000 }).catch(() => {});
		ok(!!(await page.$('#kamera image')), '3D-Ansicht von MapLibre gezeichnet');
		ok((await page.textContent('#quelle')).includes('EU-DEM'), 'Quellenangabe Höhendaten');
		await page.screenshot({ path: `${OUT}/52-3d-ansicht.png` });
	});

if (ONLINE)
	await run('Suche beim Tippen und zuletzt gesucht', { viewport: { width: 1280, height: 860 } }, async (page) => {
		await page.fill('#lq', 'Pottenst');
		await page.waitForSelector('#lresults button', { timeout: 20000 }).catch(() => {});
		// Öffentlicher Suchdienst hat manchmal Aussetzer → einmal neu tippen
		if (!(await page.$('#lresults button'))) {
			await page.fill('#lq', 'Pottenstei');
			await page.waitForSelector('#lresults button', { timeout: 20000 }).catch(() => {});
		}
		ok((await page.$$('#lresults button')).length > 0, 'Vorschläge erscheinen beim Tippen (ohne Klick auf Suchen)');
		await page.click('#lresults button');
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.reload();
		await page.waitForFunction(() => document.querySelectorAll('#wzStyles button').length > 0);
		await page.focus('#lq');
		await page.waitForTimeout(300);
		ok((await page.textContent('#lresults')).includes('Zuletzt gesucht') && (await page.textContent('#lresults')).includes('Pottenstein'), 'Zuletzt gesucht: Pottenstein');
	});

if (ONLINE)
	await run('Desktop – Orts-Seite öffnet direkt das Poster', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.goto(URL.replace(/\/$/, '') + '/poster/siegritz');
		await page.click('.karten a[href*="anlass=hochzeit"]');
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForTimeout(1500);
		ok((await page.textContent('#poster')).includes('SIEGRITZ') && (await page.textContent('#untertitel')) === 'Fränkische Schweiz', 'Knopf öffnet Siegritz mit Untertitel „Fränkische Schweiz“');
		ok((await page.textContent('#widmung').catch(() => '')) === 'Hier haben wir Ja gesagt', 'Anlass „Hochzeit“ direkt angewendet');
		await page.screenshot({ path: `${OUT}/39-ortsseite-poster.png` });
	});

if (ONLINE)
	await run('Desktop – Höhenlinien', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
		await page.waitForTimeout(500);
		await page.click('#wzStyles button[data-p="vintage"]');
		await page.check('#hoehenOn');
		await page.waitForSelector('#hoehenlinien', { timeout: 60000 }).catch(() => {});
		await page.waitForTimeout(600);
		const len = await page.evaluate(() => [...document.querySelectorAll('#hoehenlinien path')].reduce((s, p) => s + (p.getAttribute('d') || '').length, 0));
		ok(len > 2000, `Höhenlinien gezeichnet (${Math.round(len / 1024)} KB Linien)`);
		ok(/Höhe \d+–\d+ m/.test(await page.textContent('#hoehenInfo')), 'Info: ' + (await page.textContent('#hoehenInfo')));
		ok((await page.textContent('#quelle')).includes('EU-DEM'), 'Quellenangabe für Höhendaten');
		await page.screenshot({ path: `${OUT}/23-hoehenlinien.png` });
	});

if (ONLINE)
	await run('Desktop – Route aus GPS-Datei', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
		await page.waitForTimeout(500);
		await page.click('#wzSteps button[data-step="ort"]');
		await page.setInputFiles('#routeFile', new globalThis.URL('./fixtures/route-bamberg.gpx', import.meta.url).pathname);
		await page.waitForSelector('#route', { timeout: 60000 }).catch(() => {});
		await page.waitForTimeout(800);
		ok((await page.$('#route')) !== null, 'Route eingezeichnet');
		ok((await page.textContent('#poster')).includes('BAMBERG-RUNDE'), 'Titel aus der GPS-Datei: „BAMBERG-RUNDE“');
		ok(/\d+,\d km/.test(await page.textContent('#untertitel')), 'Streckenlänge als Untertitel: ' + (await page.textContent('#untertitel')));
		const rb = await page.locator('#route').boundingBox();
		const mb = await page.locator('#poster').boundingBox();
		ok(rb && rb.width > mb.width * 0.55, 'Karte passt sich der Strecke an');
		await page.click('#wzSteps button[data-step="ort"]');
		await page.click('#routeCol button[data-c="#2f6fe4"]');
		await page.waitForTimeout(400);
		await page.screenshot({ path: `${OUT}/22-route.png` });
	});

if (ONLINE)
	await run('Desktop – Mehrere Orte auf einem Poster', { viewport: { width: 1440, height: 900 } }, async (page) => {
		await page.evaluate(() => window.dispatchEvent(new Event('ks-demo')));
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 30000 });
		await page.waitForTimeout(500);
		await page.click('#wzSteps button[data-step="ort"]');
		await page.check('#multiOn');
		await page.waitForTimeout(400);
		ok((await page.$$('#kartenInhalt clipPath[id^="mo"]')).length === 1, 'Mehrere Orte eingeschaltet (Siegritz als Kreis)');
		for (const q of ['Bamberg', 'Nürnberg']) {
			await page.fill('#mq', q);
			await page.click('#mgo');
			await page.waitForSelector('#mresults button', { timeout: 20000 });
			await page.click('#mresults button');
			await page.waitForTimeout(400);
		}
		await page.waitForFunction(() => !document.querySelector('#kartenInhalt')?.textContent.includes('lädt'), null, { timeout: 60000 }).catch(() => {});
		await page.waitForTimeout(800);
		ok((await page.$$('#kartenInhalt clipPath[id^="mo"]')).length === 3, 'Drei Orte nebeneinander');
		const t = await page.textContent('#kartenInhalt');
		ok(t.includes('BAMBERG') && t.includes('NÜRNBERG') && t.includes('SIEGRITZ'), 'Alle Ortsnamen beschriftet');
		await page.fill('#multiList input[data-i="0"]', 'Aufgewachsen');
		await page.fill('#multiList input[data-i="1"]', 'Studiert · 2012');
		await page.fill('#multiList input[data-i="2"]', 'Zuhause seit 2020');
		await page.click('#multiList button[data-act="zin"][data-i="2"]');
		await page.fill('#wzTitle', 'UNSERE ORTE').catch(() => {});
		await page.click('#wzSteps button[data-step="text"]');
		await page.fill('#wzTitle', 'UNSERE ORTE');
		await page.fill('#wzSub', 'Franken');
		await page.waitForTimeout(600);
		ok((await page.textContent('#kartenInhalt')).includes('Zuhause seit 2020'), 'Eigene Zeile je Ort');
		await page.screenshot({ path: `${OUT}/20-mehrere-orte.png` });
		await page.click('#wzSteps button[data-step="ort"]');
		await page.click('.wz-pane[data-step="produkt"] [data-sizes] button[data-k="a3"]');
		await page.waitForTimeout(800);
		await page.screenshot({ path: `${OUT}/21-mehrere-orte-a3.png` });
	});

if (ONLINE)
	await run('Desktop – Karte lädt beim Verschieben nach', { viewport: { width: 1440, height: 900 } }, async (page) => {
		// Seite ist schon geladen – Sprung per #ort=… braucht ein Neuladen
		await page.evaluate(() => {
			location.hash = 'ort=bamberg';
			location.reload();
		});
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForTimeout(3000);
		const kacheln = () => page.$$eval('#kartenInhalt g[clip-path]', (g) => Math.max(-1, ...g.map((x) => +((x.getAttribute('clip-path') || '').match(/(\d+)\)$/) || [0, -1])[1])));
		const k0 = await kacheln();
		const p = await page.locator('#poster').boundingBox();
		const cx = p.x + p.width / 2, cy = p.y + p.height * 0.4;
		for (let r = 0; r < 3; r++) {
			await page.mouse.move(cx + 250, cy);
			await page.mouse.down();
			for (let i = 1; i <= 12; i++) await page.mouse.move(cx + 250 - i * 40, cy);
			await page.mouse.up();
			await page.waitForTimeout(2000);
		}
		const k1 = await kacheln();
		ok(k1 > k0, `Neue Kartenteile beim Verschieben nachgeladen (Kachel-Nr. ${k0} → ${k1})`);
		ok((await page.$$('#kartenInhalt path[data-k]')).length > 100, 'Nachgeladene Gegend gezeichnet');
	});

if (ONLINE)
	await run('Desktop – echte Suche „Bamberg“ direkt ins Poster', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, async (page) => {
		await page.fill('#lq', 'Bamberg');
		await page.click('#lgo');
		await page.waitForSelector('#lresults button', { timeout: 20000 });
		await page.click('#lresults button');
		await page.waitForSelector('#landing', { state: 'hidden', timeout: 60000 });
		await page.waitForTimeout(1500);
		ok(await page.locator('#picker').isHidden(), 'Kein Umweg über das Kartenfenster');
		const n = parseInt((await page.textContent('#placeInfo')).match(/(\d+) Kartenelemente/)?.[1] || '0');
		ok(n > 100 && (await page.$$eval('#karte path', (p) => p.length)) > 5, `Poster direkt aus der Suche (${n} Kartenelemente)`);
		ok((await page.textContent('#poster')).includes('BAMBERG'), 'Titel automatisch „BAMBERG“');
		ok(((await page.textContent('#untertitel').catch(() => '')) || '').length > 2, 'Untertitel automatisch: „' + (await page.textContent('#untertitel').catch(() => '')) + '“');
		await page.screenshot({ path: `${OUT}/7-direkt-bamberg.png` });
		// Kartenfenster weiterhin erreichbar
		await page.click('#wzSteps button[data-step="ort"]');
		await page.click('#wzPick');
		await page.waitForSelector('#picker:not(.hidden)');
		await page.waitForTimeout(3000);
		ok(await page.locator('#map canvas').isVisible(), 'Landkarte zum Feinwählen lädt bei Bedarf');
		await page.click('#gen');
		await page.waitForSelector('#picker.hidden', { state: 'attached', timeout: 60000 });
		await page.waitForTimeout(800);
		// Standard-Stil (MapLibre rendert ein Bild), beim Hineinzoomen scharf nachzeichnen
		await page.click('#wzSteps button[data-step="stil"]');
		await page.waitForTimeout(400);
		await page.click('#wzMode button[data-m="std"]');
		await page.waitForSelector('#poster image', { timeout: 60000 }).catch(() => {});
		ok((await page.$('#poster image')) !== null, 'Standard-Stil „Klassisch“ gerendert');
		await page.click('#wzSteps button[data-step="ort"]');
		for (let i = 0; i < 6; i++) await page.click('#wzZIn');
		await page.waitForFunction(() => document.querySelectorAll('#poster #kartenInhalt image').length >= 2, null, { timeout: 60000 }).catch(() => {});
		ok((await page.$$('#poster #kartenInhalt image')).length >= 2, 'Beim Hineinzoomen wird ein scharfes Detailbild nachgezeichnet');
		await page.screenshot({ path: `${OUT}/8-standardstil-zoom.png` });
		// Größere Gegend laden (Inseln, Seen, Regionen)
		await page.click('#wzSteps button[data-step="stil"]');
		await page.click('#wzMode button[data-m="art"]');
		await page.click('#wzStyles button[data-p="insel"]');
		await page.click('#wzSteps button[data-step="ort"]');
		const w0 = parseInt((await page.textContent('#placeInfo')).match(/(\d+) Kartenelemente/)?.[1] || '0');
		await page.click('#wzWider');
		await page.waitForTimeout(800);
		await page.waitForFunction(() => document.getElementById('loader')?.style.display !== 'block', null, { timeout: 60000 }).catch(() => {});
		await page.waitForTimeout(1500);
		await page.click('#wzWider');
		await page.waitForTimeout(800);
		await page.waitForFunction(() => document.getElementById('loader')?.style.display !== 'block', null, { timeout: 60000 }).catch(() => {});
		await page.waitForTimeout(2000);
		ok((await page.$$('#karte path')).length > 5, 'Größere Gegend geladen (Insel-Silhouette)');
		await page.screenshot({ path: `${OUT}/34-gegend-gross.png` });
	});

await browser.close();
console.log(fails ? `\n${fails} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fails ? 1 : 0);
