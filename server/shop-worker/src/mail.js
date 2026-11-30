// Bestätigungs-E-Mail nach der Zahlung: Bestellnummer, Posten, Summe, Gutschein-Codes und ein Link zur
// Statusseite. Versand über Brevo (EU, kostenlos bis 300 E-Mails/Tag) – austauschbar über MAIL_API.
// Ohne MAIL_KEY wird nichts verschickt (Stripe schickt die Zahlungsquittung ohnehin selbst).

/** @param {any} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {number} v */
const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';
/** 2029-12-31 → 31.12.2029 @param {string} iso */
const datum = (iso) => String(iso || '').split('-').reverse().join('.');

/**
 * Inhalt der E-Mail (auch für Tests nutzbar).
 * @param {any} best Bestellung @param {string} link Statusseite
 */
export function mailInhalt(best, link) {
	const zeilen = (best.zeilen || []).map((/** @type {any} */ z) => ({ name: `${z.menge > 1 ? z.menge + ' × ' : ''}${z.name}${z.titel ? ' – ' + z.titel : ''}`, preis: z.preis * z.menge }));
	const zahlen = best.zuZahlen ?? best.summe;
	const gs = best.gutscheine || [];
	const betreff = `Deine Bestellung ${best.id} bei Kartenstudio`;
	const text = [
		'Danke für deine Bestellung!',
		'',
		`Bestellnummer: ${best.id}`,
		...zeilen.map((z) => `- ${z.name}: ${euro(z.preis)}`),
		best.versand ? `- Versand: ${euro(best.versand)}` : '',
		best.einloesung ? `- Gutschein ${best.einloesung.code}: −${euro(best.einloesung.betrag)}` : '',
		`Bezahlt: ${euro(zahlen)} (Endpreis, keine Umsatzsteuer nach § 19 UStG)`,
		'',
		...gs.map((/** @type {any} */ g) => `Dein Gutschein über ${euro(g.wert)}: ${g.code} (gültig bis ${datum(g.gueltigBis)})`),
		gs.length ? '' : '',
		`Status deiner Bestellung: ${link}`,
		'',
		'Viele Grüße',
		'Kartenstudio'
	]
		.filter((x, i, a) => x !== '' || a[i - 1] !== '')
		.join('\n');
	const html = `<!doctype html><html lang="de"><body style="margin:0;background:#f6f2ec;font-family:Inter,Arial,sans-serif;color:#1d2420">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<h1 style="font-family:Georgia,serif;font-weight:600;font-size:28px;margin:0 0 8px">Danke für deine Bestellung!</h1>
<p style="margin:0 0 20px;color:#66706a">Bestellnummer <b style="color:#1d2420">${esc(best.id)}</b></p>
<table style="width:100%;border-collapse:collapse;background:#fff;border-radius:12px">
${zeilen.map((z) => `<tr><td style="padding:12px 16px;border-bottom:1px solid #eee">${esc(z.name)}</td><td style="padding:12px 16px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${euro(z.preis)}</td></tr>`).join('')}
${best.versand ? `<tr><td style="padding:12px 16px;border-bottom:1px solid #eee">Versand</td><td style="padding:12px 16px;border-bottom:1px solid #eee;text-align:right">${euro(best.versand)}</td></tr>` : ''}
${best.einloesung ? `<tr><td style="padding:12px 16px;border-bottom:1px solid #eee">Gutschein ${esc(best.einloesung.code)}</td><td style="padding:12px 16px;border-bottom:1px solid #eee;text-align:right">−${euro(best.einloesung.betrag)}</td></tr>` : ''}
<tr><td style="padding:12px 16px;font-weight:700">Bezahlt</td><td style="padding:12px 16px;text-align:right;font-weight:700">${euro(zahlen)}</td></tr>
</table>
<p style="font-size:12px;color:#66706a;margin:8px 0 24px">Endpreis · keine Umsatzsteuer nach § 19 UStG</p>
${gs
	.map(
		(/** @type {any} */ g) =>
			`<div style="background:#fff;border:1px solid #e8e1d6;border-radius:12px;padding:16px 20px;margin:0 0 12px"><div style="font-size:12px;letter-spacing:2px;color:#b14a2c;font-weight:700">GESCHENKGUTSCHEIN ${euro(g.wert)}</div><div style="font-size:24px;font-weight:700;letter-spacing:2px;color:#1f3d32;margin:6px 0">${esc(g.code)}</div><div style="font-size:12px;color:#66706a">gültig bis ${datum(g.gueltigBis)}</div></div>`
	)
	.join('')}
<p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;background:#1f3d32;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">Bestellstatus ansehen</a></p>
<p style="color:#66706a;font-size:13px">Viele Grüße<br>Kartenstudio</p>
</div></body></html>`;
	return { betreff, text, html };
}

/**
 * E-Mail senden (Brevo-Schnittstelle). Liefert 'gesendet', 'aus' (kein Schlüssel/keine Adresse) oder 'fehler'.
 * @param {any} best @param {{ env: any, f: typeof fetch, link: string }} o
 */
export async function bestaetigungSenden(best, { env, f, link }) {
	if (!env.MAIL_KEY || !best.email) return 'aus';
	const { betreff, text, html } = mailInhalt(best, link);
	const r = await f(env.MAIL_API || 'https://api.brevo.com/v3/smtp/email', {
		method: 'POST',
		headers: { 'content-type': 'application/json', accept: 'application/json', 'api-key': env.MAIL_KEY },
		body: JSON.stringify({
			sender: { name: env.MAIL_NAME || 'Kartenstudio', email: env.MAIL_FROM || 'bestellung@example.invalid' },
			to: [{ email: best.email }],
			subject: betreff,
			textContent: text,
			htmlContent: html
		})
	});
	return r.ok ? 'gesendet' : 'fehler';
}
