// Druckdienst: rechnet nach der Bezahlung die Druckdateien (PDF, 300 dpi, 3 mm Beschnitt).
// Läuft später auf einem kleinen eigenen Server (z. B. Hetzner, ≈ 4–8 €/Monat) – vorerst lokal zum Testen.
//
// Ablauf: Shop-Server → POST /auftrag {id, posten:[{entwurf, produkt}], zurueck}
//   → für jeden Posten den Entwurf im echten Editor öffnen (Browser ohne Bildschirm) → Druckdatei holen
//   → unter /dateien/<zufall>.pdf bereitstellen (geheime Adresse, für Gelato und Download)
//   → Shop-Server melden: POST <zurueck>/api/intern/fertig {id, dateien:[{posten, url}]}
//
// Start:  APP_URL=https://… INTERN_TOKEN=… OEFFENTLICH=https://druck.meine-domain.de node server/druck-dienst/dienst.mjs
//   APP_URL      Adresse der Website (Editor)
//   INTERN_TOKEN gleiches Geheimwort wie im Shop-Server
//   OEFFENTLICH  Adresse, unter der dieser Dienst von außen erreichbar ist (für die Datei-Links)
//   PORT (8790), ORDNER (./druckdateien), DPI (300)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright';

const PORT = +(process.env.PORT || 8790);
const APP_URL = process.env.APP_URL || 'http://localhost:4173/';
const TOKEN = process.env.INTERN_TOKEN || '';
const OEFFENTLICH = (process.env.OEFFENTLICH || `http://localhost:${PORT}`).replace(/\/$/, '');
const ORDNER = path.resolve(process.env.ORDNER || 'druckdateien');
const DPI = +(process.env.DPI || 300);
fs.mkdirSync(ORDNER, { recursive: true });

/** Entwurf → Link, den der Editor öffnet (#e=j<base64url>) @param {any} entwurf */
const link = (entwurf) => APP_URL.replace(/#.*$/, '') + '#e=j' + Buffer.from(JSON.stringify(entwurf)).toString('base64url');

/** @type {import('playwright').Browser|null} */
let browser = null;
/** Aufträge nacheinander (ein Browser, wenig Speicher) */
let kette = Promise.resolve();

/**
 * Eine Druckdatei rechnen.
 * @param {any} entwurf @param {{k:string,q?:boolean,type?:string,kante?:string}} produkt
 * @returns {Promise<string>} Dateiname
 */
export async function druckdatei(entwurf, produkt) {
	browser = browser || (await chromium.launch());
	const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
	await ctx.addInitScript(() => {
		localStorage.setItem('kartenstudio.tipps.v1', '1');
		localStorage.removeItem('kartenstudio.alteditor');
	});
	const page = await ctx.newPage();
	try {
		await page.goto(link(entwurf));
		await page.waitForFunction(() => /** @type {any} */ (window).__bereit && /** @type {any} */ (window).__bereit(), null, { timeout: 90000 });
		const r = await page.evaluate((p) => /** @type {any} */ (window).__druckdatei(p), { k: produkt.k, q: !!produkt.q, dpi: DPI, leinwand: produkt.type === 'leinwand' ? { kante: produkt.kante || 'spiegel' } : null });
		const datei = crypto.randomBytes(18).toString('base64url') + '.pdf';
		fs.writeFileSync(path.join(ORDNER, datei), Buffer.concat(r.teile.map((/** @type {string} */ t) => Buffer.from(t, 'base64'))));
		console.log(`✓ Druckdatei ${datei} (${Math.round(r.bytes / 1024)} KB, ${r.dpi} dpi)`);
		return datei;
	} finally {
		await ctx.close();
	}
}

/** @param {any} auftrag */
async function bearbeiten(auftrag) {
	const dateien = [];
	for (let i = 0; i < auftrag.posten.length; i++) {
		const p = auftrag.posten[i];
		if (!p) continue; // Gutschein – keine Druckdatei
		const datei = await druckdatei(p.entwurf, p.produkt);
		dateien.push({ posten: i, url: `${OEFFENTLICH}/dateien/${datei}` });
	}
	const r = await fetch(String(auftrag.zurueck).replace(/\/$/, '') + '/api/intern/fertig', {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
		body: JSON.stringify({ id: auftrag.id, dateien })
	});
	console.log(`→ Shop-Server: Bestellung ${auftrag.id}`, r.status, await r.text());
}

export const server = http.createServer(async (req, res) => {
	try {
		// Dateien ausliefern (Adresse ist ein langes Zufallswort – nicht erratbar)
		const m = (req.url || '').match(/^\/dateien\/([\w-]+\.pdf)$/);
		if (req.method === 'GET' && m && fs.existsSync(path.join(ORDNER, m[1]))) {
			res.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="kartenstudio-${m[1].slice(0, 6)}.pdf"`, 'access-control-allow-origin': '*' });
			fs.createReadStream(path.join(ORDNER, m[1])).pipe(res);
			return;
		}
		if (req.method === 'POST' && req.url === '/auftrag') {
			if (!TOKEN || req.headers.authorization !== `Bearer ${TOKEN}`) {
				res.writeHead(401).end();
				return;
			}
			let body = '';
			for await (const c of req) body += c;
			const auftrag = JSON.parse(body);
			// sofort antworten, im Hintergrund rechnen
			kette = kette.then(() => bearbeiten(auftrag)).catch((e) => console.error('Auftrag fehlgeschlagen', auftrag.id, e));
			res.writeHead(202, { 'content-type': 'application/json' }).end('{"ok":true}');
			return;
		}
		res.writeHead(404).end();
	} catch (e) {
		console.error(e);
		res.writeHead(500).end();
	}
});

if (import.meta.url === `file://${process.argv[1]}`) server.listen(PORT, () => console.log(`Druckdienst läuft auf ${PORT} (Editor: ${APP_URL})`));
