// Bestellungen speichern: Cloudflare KV (kostenlos bis 1.000 Schreibvorgänge/Tag) – oder im Speicher (Tests).
const LOKAL = new Map();

/** @param {any} env */
export function speicher(env) {
	const kv = env && env.BESTELLUNGEN;
	return {
		/** @param {string} id */
		async hole(id) {
			if (kv) {
				const v = await kv.get('b:' + id);
				return v ? JSON.parse(v) : null;
			}
			return LOKAL.has(id) ? JSON.parse(LOKAL.get(id)) : null;
		},
		/** @param {string} id @param {any} wert */
		async setze(id, wert) {
			wert.geaendert = new Date().toISOString();
			const s = JSON.stringify(wert);
			if (kv) await kv.put('b:' + id, s);
			else LOKAL.set(id, s);
		}
	};
}
