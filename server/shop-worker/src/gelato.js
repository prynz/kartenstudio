// Gelato: Druckauftrag anlegen (Order API v4).
// Produktschlüssel (productUid) kommen aus dem Gelato-Katalog – nach dem Anlegen des Kontos in
// src/lib/shop/katalog.js → GELATO_UID eintragen (je Produkt/Größe/Rahmen).
import { gelatoUid } from '../../../src/lib/shop/katalog.js';

/** Produktschlüssel für eine Auswahl (oder null, wenn noch nicht eingetragen) @param {any} p */
export const gelatoProdukt = (p) => gelatoUid(p);

/**
 * Bestellung an Gelato. Im Testmodus nur als Entwurf (wird nicht gedruckt, kostet nichts).
 * @param {any} best @param {any[]} items @param {{ env: any, f: typeof fetch }} o
 */
export async function gelatoBestellung(best, items, { env, f }) {
	// Testmodus ohne Gelato-Schlüssel: nichts senden, nur so tun
	if (env.TESTMODUS && !env.GELATO_API_KEY) return { id: 'test-' + best.id };
	const body = {
		orderType: env.TESTMODUS || env.GELATO_ENTWURF ? 'draft' : 'order',
		orderReferenceId: best.id,
		customerReferenceId: best.email || best.id,
		currency: 'EUR',
		items,
		shipmentMethodUid: 'standard',
		shippingAddress: best.adresse
	};
	const r = await f(env.GELATO_API || 'https://order.gelatoapis.com/v4/orders', {
		method: 'POST',
		headers: { 'content-type': 'application/json', 'x-api-key': env.GELATO_API_KEY || '' },
		body: JSON.stringify(body)
	});
	const j = await r.json().catch(() => ({}));
	if (!r.ok) throw new Error('Gelato: ' + (j.message || r.status));
	return { id: j.id || '' };
}
