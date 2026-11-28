// Anonyme Tempo- und Besuchsmessung bei echten Besuchern: Cloudflare Web Analytics.
// Ohne Cookies, ohne Wiedererkennung von Personen → kein Cookie-Banner nötig (im Datenschutz erwähnt).
// Aktiv nur, wenn beim Bauen VITE_CF_ANALYTICS=<Token aus dem Cloudflare-Dashboard> gesetzt ist.
import { KONFIG } from './konfig.js';

export function messungStarten() {
	if (!KONFIG.cfAnalytics || document.getElementById('cf-messung')) return;
	const s = document.createElement('script');
	s.id = 'cf-messung';
	s.defer = true;
	s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
	s.setAttribute('data-cf-beacon', JSON.stringify({ token: KONFIG.cfAnalytics }));
	document.head.appendChild(s);
}
