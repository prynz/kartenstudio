<script lang="ts">
	import '#lib/design/grundlage.js';
	// Übersicht aller Orts-Seiten nach Land und Bundesland – für Besucher (mit Suchfeld) und für Google.
	import { resolve } from '$app/paths';
	import { KONFIG } from '#lib/konfig.js';
	import { nachRegion } from '#lib/seo/seite.js';
	import { ALLE_ORTE } from '#lib/seo/alle-orte.js';

	const laender = Object.entries(nachRegion())
		.sort((a, b) => (a[0] === 'Deutschland' ? -1 : b[0] === 'Deutschland' ? 1 : a[0].localeCompare(b[0], 'de')))
		.map(([land, r]) => [land, Object.entries(r).sort((a, b) => a[0].localeCompare(b[0], 'de'))] as const);
	let such = $state('');
	const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
	const treffer = $derived(such.trim().length >= 2 ? ALLE_ORTE.filter((o) => norm(o.name).includes(norm(such.trim()))).slice(0, 24) : []);
</script>

<svelte:head>
	<title>Stadtplan-Poster für {ALLE_ORTE.length} Orte in Deutschland und Österreich | Kartenstudio</title>
	<meta name="description" content={`Dein Ort als Kartenposter: ${ALLE_ORTE.length} Städte und Dörfer in Deutschland und Österreich, fertig eingestellt – Stil wählen, Herz setzen, Widmung schreiben.`} />
	<link rel="canonical" href={`${KONFIG.site}/poster`} />
	<meta name="theme-color" content="#f6f2ec" />
</svelte:head>

<div class="seo">
	<header><a class="marke" href={resolve('/')} data-sveltekit-reload>Kartenstudio</a></header>
	<h1>Dein Ort <em>als Poster.</em></h1>
	<p class="lead">{ALLE_ORTE.length} Städte und Dörfer in Deutschland und Österreich – das Poster ist jeweils sofort fertig eingestellt. Dein Ort fehlt? Auf der <a href={resolve('/')} data-sveltekit-reload>Startseite</a> findest du jeden Ort der Welt.</p>
	<label class="such"><span class="sr">Ort suchen</span><input type="search" placeholder="Ort suchen, z. B. Bamberg" bind:value={such} autocomplete="off" /></label>
	{#if treffer.length}
		<ul class="treffer">
			{#each treffer as o (o.slug)}<li><a href={resolve('/poster/[ort]', { ort: o.slug })}>{o.name}</a> <span>{o.bundesland}</span></li>{/each}
		</ul>
	{:else if such.trim().length >= 2}
		<p class="lead">Kein Treffer – auf der <a href={resolve('/')} data-sveltekit-reload>Startseite</a> findest du jeden Ort.</p>
	{/if}
	{#each laender as [land, regionen] (land)}
		<h2>{land}</h2>
		{#each regionen as [region, orte] (region)}
			<section>
				<h3>{region} <small>{orte.length}</small></h3>
				<ul>
					{#each orte as o (o.slug)}
						<li><a href={resolve('/poster/[ort]', { ort: o.slug })}>{o.name}</a></li>
					{/each}
				</ul>
			</section>
		{/each}
	{/each}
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
		padding: var(--s-4) 0;
	}
	.marke {
		font: 600 22px var(--f-display);
		color: var(--c-primary);
		text-decoration: none;
	}
	h1,
	h2,
	h3 {
		font-family: var(--f-display);
		font-weight: 600;
		line-height: 1.15;
	}
	h1 {
		font-size: clamp(36px, 6vw, 56px);
		margin: var(--s-4) 0 var(--s-3);
	}
	h1 em {
		color: var(--c-accent-ink);
	}
	h2 {
		font-size: 30px;
		margin: var(--s-7, 48px) 0 var(--s-3);
	}
	h3 {
		font-size: 20px;
		margin: 0 0 var(--s-3);
	}
	h3 small {
		font: 600 var(--fs-xs) var(--f-ui);
		color: var(--c-muted);
	}
	.lead {
		color: var(--c-muted);
		max-width: 60ch;
	}
	.lead a,
	li a {
		color: var(--c-primary);
		font-weight: 600;
	}
	.such input {
		width: 100%;
		max-width: 420px;
		box-sizing: border-box;
		min-height: 50px;
		padding: 0 20px;
		border-radius: var(--r-pill);
		border: 1.5px solid var(--c-line);
		background: var(--c-surface);
		font: inherit;
		box-shadow: var(--sh-1);
	}
	.such input:focus {
		outline: 2px solid var(--c-primary);
		outline-offset: 2px;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.treffer {
		list-style: none;
		padding: 0;
		margin: var(--s-3) 0 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 6px 16px;
	}
	.treffer span {
		color: var(--c-muted);
		font-size: var(--fs-sm);
	}
	section {
		background: var(--c-surface);
		border-radius: var(--r-xl);
		padding: var(--s-5, 24px) clamp(18px, 4vw, 32px);
		margin-top: var(--s-3);
		box-shadow: var(--sh-1);
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 6px 16px;
	}
</style>
