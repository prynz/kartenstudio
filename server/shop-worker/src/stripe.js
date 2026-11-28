// Stripe: Kasse erstellen, Zahlung bestätigen (ohne Stripe-Bibliothek – nur fetch und WebCrypto).
// Kleinunternehmer: keine Steuerberechnung durch Stripe (Endpreise).

/** Objekt → Formular-Kodierung, wie Stripe sie erwartet (a[b][0][c]=…) @param {any} o @param {string} [p] @param {string[]} [out] */
function form(o, p = '', out = []) {
	for (const [k, v] of Object.entries(o)) {
		const key = p ? `${p}[${k}]` : k;
		if (v === undefined || v === null) continue;
		if (typeof v === 'object') form(v, key, out);
		else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
	}
	return out.join('&');
}

/**
 * Stripe-Kasse (Checkout Session) für eine Bestellung.
 * @param {any} best @param {{ env: any, f: typeof fetch, danke: string, abbruch: string }} o
 */
export async function stripeKasse(best, { env, f, danke, abbruch }) {
	/** @type {any[]} */
	const posten = best.zeilen.map((/** @type {any} */ z) => ({
		price_data: { currency: 'eur', unit_amount: Math.round(z.preis * 100), product_data: { name: z.name, description: z.titel || undefined } },
		quantity: z.menge
	}));
	if (best.versand > 0) posten.push({ price_data: { currency: 'eur', unit_amount: Math.round(best.versand * 100), product_data: { name: 'Versand' } }, quantity: 1 });
	const body = {
		mode: 'payment',
		locale: 'de',
		success_url: danke,
		cancel_url: abbruch,
		client_reference_id: best.id,
		metadata: { bestellung: best.id },
		payment_intent_data: { metadata: { bestellung: best.id }, description: `Kartenstudio ${best.id}` },
		customer_email: best.email || undefined,
		line_items: posten,
		// Lieferadresse nur für Drucke; das Land wurde vorher auf der Website gewählt (Versandpreis)
		shipping_address_collection: best.physisch ? { allowed_countries: [best.land.toUpperCase()] } : undefined,
		phone_number_collection: best.physisch ? { enabled: true } : undefined,
		billing_address_collection: 'auto'
	};
	const r = await f('https://api.stripe.com/v1/checkout/sessions', {
		method: 'POST',
		headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': best.id },
		body: form(body)
	});
	const j = await r.json();
	if (!r.ok) throw new Error('Stripe: ' + ((j.error && j.error.message) || r.status));
	return { id: j.id, url: j.url };
}

/** Sitzung mit Kunden- und Lieferdaten holen @param {string} id @param {{ env: any, f: typeof fetch }} o */
export async function stripeSitzung(id, { env, f }) {
	const r = await f(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
	const j = await r.json();
	if (!r.ok) throw new Error('Stripe: ' + ((j.error && j.error.message) || r.status));
	return j;
}

/**
 * Webhook-Signatur prüfen (Stripe-Signature: t=…,v1=…; HMAC-SHA256 über „t.body“), max. 5 Min. alt.
 * @param {string} body @param {string} kopf @param {string} geheim
 */
export async function stripeSignaturOk(body, kopf, geheim) {
	if (!geheim || !kopf) return false;
	const teile = Object.fromEntries(kopf.split(',').map((x) => x.split('=').map((s) => s.trim())));
	const t = teile.t;
	const v1 = kopf
		.split(',')
		.filter((x) => x.trim().startsWith('v1='))
		.map((x) => x.trim().slice(3));
	if (!t || !v1.length || Math.abs(Date.now() / 1000 - +t) > 300) return false;
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(geheim), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`));
	const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
	return v1.some((v) => v.length === hex.length && [...v].every((c, i) => c === hex[i]));
}

/** Für Tests: gültige Signatur erzeugen @param {string} body @param {string} geheim */
export async function stripeSignieren(body, geheim) {
	const t = Math.floor(Date.now() / 1000);
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(geheim), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`));
	return `t=${t},v1=${[...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
