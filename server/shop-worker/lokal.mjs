// Shop-Server lokal starten (ohne Cloudflare-Konto) – zum Testen im Testmodus.
// node server/shop-worker/lokal.mjs   (PORT 8787; Umgebungsvariablen wie in wrangler.toml)
import http from 'node:http';
import { handle } from './src/index.js';

const PORT = +(process.env.PORT || 8787);
const env = {
	TESTMODUS: process.env.TESTMODUS ?? '1',
	ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'http://localhost:4173,http://localhost:5173',
	SHOP_URL: process.env.SHOP_URL || 'http://localhost:4173',
	SELBST_URL: process.env.SELBST_URL || `http://localhost:${PORT}`,
	DRUCK_DIENST_URL: process.env.DRUCK_DIENST_URL || '',
	INTERN_TOKEN: process.env.INTERN_TOKEN || 'lokal-geheim',
	HINWEIS_TOKEN: process.env.HINWEIS_TOKEN || "",
	GELATO_API: process.env.GELATO_API || '',
	GELATO_API_KEY: process.env.GELATO_API_KEY || '',
	GELATO_WEBHOOK_TOKEN: process.env.GELATO_WEBHOOK_TOKEN || 'lokal',
	STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || '',
	STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || '',
	MAIL_KEY: process.env.MAIL_KEY || '',
	MAIL_API: process.env.MAIL_API || '',
	MAIL_FROM: process.env.MAIL_FROM || ''
};

/** Hintergrundarbeit wie bei Cloudflare (waitUntil) */
const offen = new Set();
export const server = http.createServer(async (req, res) => {
	let body = '';
	for await (const c of req) body += c;
	const request = new Request(`http://localhost:${PORT}${req.url}`, {
		method: req.method,
		headers: /** @type {any} */ (req.headers),
		body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body
	});
	const r = await handle(request, env, {
		warte: (p) => {
			offen.add(p);
			p.catch((e) => console.error('Hintergrund', e)).finally(() => offen.delete(p));
		}
	});
	res.writeHead(r.status, Object.fromEntries(r.headers));
	res.end(await r.text());
});

if (import.meta.url === `file://${process.argv[1]}`) server.listen(PORT, () => console.log(`Shop-Server (lokal, ${env.TESTMODUS ? 'TESTMODUS' : 'echt'}) auf ${PORT}`));
