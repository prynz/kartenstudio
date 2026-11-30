<script lang="ts">
	import '#lib/design/grundlage.js';
	// Orts-Seite für Google: „Bamberg als Poster“ – mit echtem Beispielbild (falls vorhanden), aktuellem
	// Sortiment und direktem Einstieg ins fertig eingestellte Poster.
	import { resolve, asset } from '$app/paths';
	import { KONFIG } from '#lib/konfig.js';
	import { grad, nachbarn, texte, appHash, einwohnerText } from '#lib/seo/seite.js';
	import { ANLAESSE } from '#lib/themen/anlaesse.js';
	import { SORTIMENT, GUTSCHEIN, euro, steuerHinweis } from '#lib/shop/katalog.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const o = $derived(data.ort);
	const t = $derived(texte(o));
	const nah = $derived(nachbarn(o, 8));
	const app = $derived(resolve('/'));
	const start = $derived(app + appHash(o));
	const region = $derived(o.fs ? 'Fränkische Schweiz' : o.landkreis ? 'Landkreis ' + o.landkreis : o.bezirk);
	const titel = $derived(`${o.name} als Poster – Stadtplan & Karte gestalten | Kartenstudio`);
	const beschreibung = $derived(`${o.name} (${o.bundesland}) als Kartenposter, gerahmt, auf Alu oder Acryl: Ort ist schon eingestellt – Stil wählen, Herz setzen, Widmung schreiben. Poster ab ${ab('poster')}.`);
	const ANL = Object.entries(ANLAESSE);
	const PROD = Object.entries(SORTIMENT);
	/** kleinster Preis eines Produkts @param {string} k */
	function ab(k: string) {
		const g = (SORTIMENT as any)[k].groessen as Record<string, number>;
		return euro(Math.min(...Object.values(g)));
	}
	const FRAGEN = $derived([
		[`Ist ${o.name} schon fertig eingestellt?`, `Ja. Der Link öffnet das Poster mit ${o.name} in der Mitte – Ausschnitt verschieben, hinein- oder herauszoomen kannst du danach frei.`],
		['Wie schnell ist das Poster da?', 'Jedes Poster wird einzeln gedruckt: Herstellung meist 2–3 Werktage, Versand 1–3 Werktage. Die Druckdatei zum Selbstdrucken gibt es sofort.'],
		['Kann ich auch verschenken, ohne den Ort zu kennen?', `Ja – mit einem Geschenkgutschein ab ${GUTSCHEIN.werte[0]} €. Die beschenkte Person gestaltet dann selbst.`]
	]);
	const faqLd = $derived(
		JSON.stringify({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: FRAGEN.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
		})
	);
	// Zierbild für Orte ohne echtes Beispielbild (für jeden Ort etwas anders)
	const linien = $derived.by(() => {
		let s = [...o.slug].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647 || 1;
		const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
		const out: string[] = [];
		for (let i = 0; i < 10; i++) {
			const y0 = r() * 180,
				y1 = r() * 180;
			out.push(`M-10 ${y0.toFixed(0)} C60 ${(y0 + (r() - 0.5) * 80).toFixed(0)} 100 ${(y1 + (r() - 0.5) * 80).toFixed(0)} 170 ${y1.toFixed(0)}`);
		}
		for (let i = 0; i < 7; i++) {
			const x0 = r() * 160;
			out.push(`M${x0.toFixed(0)} -10 C${(x0 + (r() - 0.5) * 60).toFixed(0)} 60 ${(x0 + (r() - 0.5) * 60).toFixed(0)} 120 ${(x0 + (r() - 0.5) * 40).toFixed(0)} 190`);
		}
		return out;
	});
</script>

<svelte:head>
	<title>{titel}</title>
	<meta name="description" content={beschreibung} />
	<link rel="canonical" href={`${KONFIG.site}/poster/${o.slug}`} />
	<meta property="og:title" content={titel} />
	<meta property="og:description" content={beschreibung} />
	<meta property="og:type" content="website" />
	{#if o.bild}<meta property="og:image" content={`${KONFIG.site}/orte/${o.slug}.webp`} />{/if}
	<meta name="theme-color" content="#f6f2ec" />
	{@html `<script type="application/ld+json">${faqLd}</script>`}
</svelte:head>

<div class="seo">
	<header>
		<a class="marke" href={app} data-sveltekit-reload>Kartenstudio</a>
		<nav><a href={resolve('/poster')}>Alle Orte</a><a class="btn primary klein-btn" href={start} data-sveltekit-reload>Gestalten</a></nav>
	</header>

	<main>
		<section class="hero">
			<div class="txt">
				<span class="eyebrow"><i></i>{t.art} · {region}{o.land === 'Österreich' ? ' · Österreich' : ''}</span>
				<h1>{o.name} <em>als Poster.</em></h1>
				<p class="lead">{t.lead}</p>
				<a class="btn primary cta" href={start} data-sveltekit-reload>{o.name} jetzt gestalten</a>
				<ul class="trust"><li>Ohne Anmeldung</li><li>Vorschau sofort</li><li>Poster ab {ab('poster')}</li></ul>
			</div>
			<div class="bild">
				{#if o.bild}
					<img src={asset(`orte/${o.slug}.webp` as any)} alt={`Beispiel: Stadtplan-Poster von ${o.name}`} width="360" height="480" />
				{:else}
					<svg viewBox="0 0 160 214" role="img" aria-label={`Poster-Skizze ${o.name}`}>
						<rect width="160" height="214" rx="4" fill="#fff" />
						<clipPath id="k"><rect x="10" y="10" width="140" height="160" /></clipPath>
						<g clip-path="url(#k)">
							{#each linien as d, i (i)}
								<path {d} fill="none" stroke="#1d2420" stroke-width={i < 2 ? 2 : 0.7} stroke-linecap="round" />
							{/each}
						</g>
						<text x="80" y="191" text-anchor="middle" fill="#1d2420" font-family="Inter, sans-serif" font-weight="600" font-size={o.name.length > 12 ? 8 : 11} letter-spacing="2">{o.name.toUpperCase()}</text>
						<text x="80" y="202" text-anchor="middle" fill="#66706a" font-family="Inter, sans-serif" font-size="5.5">{grad(o.lat, 'N', 'S')} · {grad(o.lon, 'O', 'W')}</text>
					</svg>
				{/if}
			</div>
		</section>

		<section>
			<h2>Für jeden Anlass</h2>
			<p class="satz">Wähle einen Anlass – Stil, Markierung und Widmung sind für {o.name} schon passend gesetzt. Danach ist alles änderbar.</p>
			<div class="karten">
				{#each ANL as [k, A] (k)}
					<a class="karte" href={app + appHash(o, k)} data-sveltekit-reload><b>{A.name}</b><span>{A.neu.desc}</span></a>
				{/each}
			</div>
		</section>

		<section>
			<h2>Ideen für dein {o.name}-Poster</h2>
			<ul class="ideen">{#each t.ideen as i (i)}<li>{i}</li>{/each}</ul>
		</section>

		<section>
			<h2>Für deine Wand</h2>
			<div class="prod">
				{#each PROD as [k, P] (k)}
					<div><b>{P.name}</b><span>{P.desc}</span><em>ab {ab(k)}</em></div>
				{/each}
			</div>
			<p class="klein">{steuerHinweis()} · Versand nach Deutschland kostenlos, Österreich 4,90 €</p>
		</section>

		<section class="gs">
			<div>
				<h2>Ort nicht sicher? <em>Gutschein verschenken.</em></h2>
				<p>Ab {GUTSCHEIN.werte[0]} € – gestaltet wird von der beschenkten Person selbst. Code und Karte zum Ausdrucken gibt es sofort.</p>
			</div>
			<a class="btn" href={app + '#gutschein'} data-sveltekit-reload>Gutschein verschenken</a>
		</section>

		<section class="fakten">
			<h2>{o.name} auf einen Blick</h2>
			<dl>
				<div><dt>Koordinaten</dt><dd>{grad(o.lat, 'N', 'S')} · {grad(o.lon, 'O', 'W')}</dd></div>
				{#if o.einwohner}<div><dt>Einwohner</dt><dd>rund {einwohnerText(o.einwohner)}</dd></div>{/if}
				{#if o.landkreis}<div><dt>Landkreis</dt><dd>{o.landkreis}</dd></div>{/if}
				<div><dt>{o.land === 'Österreich' ? 'Bundesland' : o.bundesland === 'Bayern' ? 'Regierungsbezirk' : 'Bundesland'}</dt><dd>{o.bundesland === 'Bayern' && o.land === 'Deutschland' ? o.bezirk : o.bundesland}</dd></div>
				<div><dt>Land</dt><dd>{o.land}</dd></div>
			</dl>
			<p class="klein">Die Koordinaten stehen auf Wunsch klein unter dem Titel – schön für Geschenke.</p>
		</section>

		<section>
			<h2>So entsteht dein Poster</h2>
			<ol class="schritte">
				<li><b>{o.name} ist schon eingestellt.</b> Ausschnitt verschieben oder zoomen.</li>
				<li><b>Kartenstil wählen</b> – vom klassischen Stadtplan über Navy und Vintage bis Nachtblau & Gold.</li>
				<li><b>Persönlich machen:</b> Titel, Widmung, Herz oder Pin mit Beschriftung, euer Haus farbig.</li>
				<li><b>An der Wand ansehen</b> – maßstäblich, auf Wunsch auf einem Foto deiner eigenen Wand.</li>
			</ol>
			<a class="btn primary cta" href={start} data-sveltekit-reload>Los geht’s mit {o.name}</a>
		</section>

		<section>
			<h2>Häufige Fragen</h2>
			<div class="faq">
				{#each FRAGEN as [q, a] (q)}<details><summary>{q}</summary><p>{a}</p></details>{/each}
			</div>
		</section>

		<section>
			<h2>Orte in der Nähe</h2>
			<ul class="nah">
				{#each nah as n (n.slug)}
					<li><a href={resolve('/poster/[ort]', { ort: n.slug })}>{n.name}</a> <span>{Math.round(n.km)} km</span></li>
				{/each}
			</ul>
		</section>
	</main>

	<footer>
		Kartendaten © OpenStreetMap-Mitwirkende ·
		<a href={resolve('/impressum')}>Impressum</a> · <a href={resolve('/datenschutz')}>Datenschutz</a> · <a href={resolve('/agb')}>AGB</a> · <a href={resolve('/lizenzen')}>Lizenzen</a>
	</footer>
</div>

<style>
	:global(body) {
		margin: 0;
		background: var(--c-bg);
	}
	.seo {
		color: var(--c-ink, #1d2420);
		font: var(--fs-md, 15px) / 1.6 var(--f-ui);
		max-width: var(--breite, 1040px);
		margin: 0 auto;
		padding: 0 max(16px, env(safe-area-inset-left, 0px)) var(--s-7, 48px) max(16px, env(safe-area-inset-right, 0px));
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--s-4) 0;
	}
	.marke {
		font: 600 22px var(--f-display);
		color: var(--c-primary);
		text-decoration: none;
	}
	nav {
		display: flex;
		align-items: center;
		gap: var(--s-4);
	}
	nav a:not(.btn) {
		color: var(--c-primary);
		font-weight: 600;
		font-size: var(--fs-sm);
		text-decoration: none;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 22px;
		border-radius: var(--r-pill);
		border: 1.5px solid var(--c-primary);
		color: var(--c-primary);
		background: var(--c-surface);
		font-weight: 600;
		text-decoration: none;
		transition:
			transform var(--t-1) var(--ease),
			box-shadow var(--t-1) var(--ease);
	}
	.btn.primary {
		background: var(--c-primary);
		color: #fff;
		box-shadow: var(--sh-2);
	}
	.btn:hover {
		transform: translateY(-1px);
	}
	.btn:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--c-primary);
		outline-offset: 3px;
	}
	.klein-btn {
		min-height: 38px;
		padding: 0 16px;
		font-size: var(--fs-sm);
	}
	section {
		background: var(--c-surface);
		border-radius: var(--r-xl);
		padding: var(--s-6, 32px) clamp(18px, 4vw, 40px);
		margin-top: var(--s-4);
		box-shadow: var(--sh-1);
	}
	h1,
	h2 {
		font-family: var(--f-display);
		font-weight: 600;
		line-height: 1.15;
		font-variant-numeric: lining-nums;
		margin: 0 0 var(--s-3);
	}
	h1 {
		font-size: clamp(36px, 6vw, 60px);
	}
	h2 {
		font-size: clamp(24px, 3vw, 32px);
	}
	h1 em,
	h2 em {
		color: var(--c-accent-ink);
	}
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: var(--s-6, 32px);
		align-items: center;
		background: transparent;
		box-shadow: none;
		padding-left: 0;
		padding-right: 0;
	}
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 6px 12px;
		border-radius: var(--r-pill);
		background: var(--c-surface);
		box-shadow: var(--sh-1);
		font-size: var(--fs-xs);
		font-weight: 600;
		margin-bottom: var(--s-3);
	}
	.eyebrow i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--c-accent);
	}
	.lead {
		color: var(--c-muted);
		font-size: 17px;
		margin: 0 0 var(--s-4);
		max-width: 52ch;
	}
	.cta {
		min-height: 52px;
		padding: 0 28px;
	}
	.trust {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
		list-style: none;
		padding: 0;
		margin: var(--s-3) 0 0;
		font-size: var(--fs-sm);
		color: var(--c-muted);
	}
	.trust li::before {
		content: '✓ ';
		color: var(--c-primary);
		font-weight: 700;
	}
	.bild {
		display: grid;
		place-items: center;
	}
	.bild img,
	.bild svg {
		width: min(100%, 340px);
		height: auto;
		border-radius: 4px;
		box-shadow: var(--sh-3);
		transform: rotate(1.5deg);
		background: #fff;
	}
	@media (max-width: 760px) {
		.hero {
			grid-template-columns: minmax(0, 1fr);
		}
		.bild {
			order: -1;
		}
		.bild img,
		.bild svg {
			width: min(52%, 200px);
		}
	}
	.satz,
	.klein {
		color: var(--c-muted);
		margin: 0 0 var(--s-4);
	}
	.klein {
		font-size: var(--fs-sm);
		margin: var(--s-3) 0 0;
	}
	.karten {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--s-3);
	}
	.karte {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: var(--s-4);
		border-radius: var(--r-lg);
		background: var(--c-bg);
		color: inherit;
		text-decoration: none;
		transition:
			transform var(--t-1) var(--ease),
			box-shadow var(--t-1) var(--ease);
	}
	.karte:hover {
		transform: translateY(-2px);
		box-shadow: var(--sh-2);
	}
	.karte span {
		color: var(--c-muted);
		font-size: var(--fs-sm);
	}
	.ideen {
		margin: 0;
		padding-left: 20px;
		display: grid;
		gap: 8px;
	}
	.prod {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: var(--s-3);
	}
	.prod div {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: var(--s-4);
		border-radius: var(--r-lg);
		background: var(--c-bg);
	}
	.prod span {
		font-size: var(--fs-sm);
		color: var(--c-muted);
	}
	.prod em {
		font-style: normal;
		font-weight: 700;
		color: var(--c-accent-ink);
		margin-top: auto;
	}
	.gs {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-4);
		background: var(--c-primary);
		color: #fff;
	}
	.gs h2 em {
		color: var(--c-accent);
	}
	.gs p {
		margin: 0;
		opacity: 0.85;
	}
	.gs .btn {
		background: #fff;
		border-color: #fff;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--s-3);
		margin: 0;
	}
	dl div {
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-bg);
	}
	dt {
		font-size: var(--fs-xs);
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	dd {
		margin: 2px 0 0;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.schritte {
		margin: 0 0 var(--s-4);
		padding-left: 22px;
		display: grid;
		gap: 8px;
	}
	.faq details {
		border-bottom: 1px solid var(--c-line);
		padding: var(--s-3) 0;
	}
	.faq summary {
		cursor: pointer;
		font-weight: 600;
	}
	.faq p {
		margin: 8px 0 0;
		color: var(--c-muted);
	}
	.nah {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 8px 16px;
	}
	.nah a {
		color: var(--c-primary);
		font-weight: 600;
	}
	.nah span {
		color: var(--c-muted);
		font-size: var(--fs-sm);
	}
	footer {
		margin-top: var(--s-6, 32px);
		font-size: var(--fs-sm);
		color: var(--c-muted);
		text-align: center;
	}
	footer a {
		color: inherit;
	}
	@media (prefers-reduced-motion: reduce) {
		.btn,
		.karte {
			transition: none;
		}
	}
</style>
