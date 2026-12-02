import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
await p.goto('http://localhost:4173/'); await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/pc-0.png` });
await p.mouse.move(1150, 300); await p.waitForTimeout(800);
await p.locator('#lq').click(); await p.keyboard.type('Siegritz', { delay: 60 }); await p.waitForTimeout(700);
await p.screenshot({ path: `${out}/pc-tippen.png` });
await p.keyboard.press('Escape'); await p.mouse.click(300, 820);
for (const y of [300, 650]) { await p.mouse.move(800, 500); await p.mouse.wheel(0, y === 300 ? 300 : 350); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/pc-scroll${y}.png` }); }
const h = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await h.goto('http://localhost:4173/'); await h.waitForTimeout(2500);
await h.screenshot({ path: `${out}/handy-0.png`, fullPage: false });
await h.evaluate(() => document.getElementById('landing').scrollBy(0, 560)); await h.waitForTimeout(800);
await h.screenshot({ path: `${out}/handy-1.png` });
console.log('Fehler:', fehler);
await b.close();
