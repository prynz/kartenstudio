import { chromium } from 'playwright';
const b = await chromium.launch();
const D = process.env.D;
const groessen = (process.env.G || '1280x720,1024x768,1180x820,820x1180,1366x768,1920x1080').split(',');
for (const g of groessen) {
  const [w, h] = g.split('x').map(Number);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); localStorage.setItem('kartenstudio.aktion.v1', String(Date.now())); });
  await p.goto('http://localhost:4173/');
  await p.waitForSelector('.lp-h4-galerie.an', { timeout: 20000 });
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `${D}/r-${g}.png` });
  await p.close();
}
await b.close();
