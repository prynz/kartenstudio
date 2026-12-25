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
		},
		/** Allgemeiner Schlüssel (Hinweise, Zähler) @param {string} k */
		async roh(k) {
			if (kv) return kv.get(k);
			return LOKAL.has(k) ? LOKAL.get(k) : null;
		},
		/** @param {string} k @param {string} v @param {number} [ttl] Sekunden */
		async rohSetzen(k, v, ttl) {
			if (kv) await kv.put(k, v, ttl ? { expirationTtl: Math.max(60, ttl) } : undefined);
			else LOKAL.set(k, v);
		},
		/** Schlüssel mit Präfix (neueste zuerst, höchstens n) @param {string} prefix @param {number} n */
		async liste(prefix, n) {
			/** @type {string[]} */
			let keys = [];
			if (kv) {
				/** @type {string|undefined} */
				let cursor;
				do {
					const r = await kv.list({ prefix, cursor });
					keys.push(...r.keys.map((/** @type {any} */ x) => x.name));
					cursor = r.list_complete ? undefined : r.cursor;
				} while (cursor && keys.length < 5000);
			} else keys = [...LOKAL.keys()].filter((k) => k.startsWith(prefix));
			return keys.sort().reverse().slice(0, n);
		}
	};
}
