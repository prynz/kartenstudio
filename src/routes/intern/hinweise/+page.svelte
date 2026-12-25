<script lang="ts">
	import '#lib/design/grundlage.js';
	// Interne Seite: Kunden-Hinweise lesen und abhaken (server/shop-worker → GET /api/hinweise).
	// Zugang mit dem Schlüssel HINWEIS_TOKEN (bzw. INTERN_TOKEN) des Servers – bleibt nur in diesem Browser.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { KONFIG } from '#lib/konfig.js';

	type Hinweis = {
		id: string;
		art: string;
		text: string;
		email?: string;
		status: 'neu' | 'gelesen' | 'erledigt';
		notiz?: string;
		eingang: string;
		stelle?: { titel: string; text?: string; bereiche?: string[]; pfad?: string; poster?: { x: number; y: number } | null } | null;
		technik?: Record<string, any>;
	};
	const ARTEN: Record<string, string> = { fehler: 'Fehler', idee: 'Idee', fehlt: 'Fehlt mir', frage: 'Frage', sonstiges: 'Sonstiges' };
	const ZUGANG = 'kartenstudio.intern.v1';

	let adresse = $state('');
	let schluessel = $state('');
	let liste = $state<Hinweis[]>([]);
	let lokal = $state<any[]>([]);
	let fehler = $state('');
	let laedt = $state(false);
	let artFilter = $state('');
	let statusFilter = $state<'' | 'neu' | 'gelesen' | 'erledigt'>('neu');
	let offen = $state<Record<string, boolean>>({});

	const gezeigt = $derived(liste.filter((h) => (!artFilter || h.art === artFilter) && (!statusFilter || h.status === statusFilter)));
	const zahl = (f: (h: Hinweis) => boolean) => liste.filter(f).length;
	const datum = (s: string) => new Date(s).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

	onMount(() => {
		try {
			const z = JSON.parse(localStorage.getItem(ZUGANG) || '{}');
			adresse = z.adresse || (KONFIG as any).hinweisApi || KONFIG.shopApi || '';
			schluessel = z.schluessel || '';
			lokal = JSON.parse(localStorage.getItem('kartenstudio.hinweise.v1') || '[]');
		} catch {
			/* leer */
		}
		if (adresse && schluessel) laden();
	});

	async function laden() {
		fehler = '';
		laedt = true;
		try {
			localStorage.setItem(ZUGANG, JSON.stringify({ adresse, schluessel }));
			const r = await fetch(adresse.replace(/\/$/, '') + '/api/hinweise', { headers: { 'x-token': schluessel } });
			if (r.status === 401) throw new Error('Schlüssel stimmt nicht.');
			if (!r.ok) throw new Error('Server antwortet nicht (' + r.status + ').');
			liste = (await r.json()).hinweise || [];
		} catch (e: any) {
			fehler = e.message || 'Server nicht erreichbar.';
		}
		laedt = false;
	}

	async function setzen(h: Hinweis, daten: { status?: string; notiz?: string }) {
		const r = await fetch(adresse.replace(/\/$/, '') + '/api/hinweise/' + h.id, {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'x-token': schluessel },
			body: JSON.stringify(daten)
		});
		if (r.ok) Object.assign(h, daten), (liste = [...liste]);
		else fehler = 'Konnte nicht speichern (' + r.status + ').';
	}

	function kopieren() {
		const t = gezeigt
			.map((h) => `[${ARTEN[h.art] || h.art}] ${datum(h.eingang)}\n${h.text}${h.stelle ? `\nStelle: ${h.stelle.titel}` : ''}${h.technik?.editor ? `\nPoster: ${Object.entries(h.technik.editor).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join(', ')}` : ''}`)
			.join('\n\n');
		navigator.clipboard?.writeText(t);
	}
</script>

<svelte:head>
	<title>Kunden-Hinweise · Kartenstudio intern</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="hi">
	<header>
		<a href={resolve('/')} class="hi-zurueck">← Kartenstudio</a>
		<h1>Kunden-Hinweise</h1>
		<p>Fehler, Ideen, Wünsche und Fragen, die Kunden über „Feedback“ geschickt haben – mit der Stelle, die sie gezeigt haben.</p>
	</header>

	<form
		class="hi-zugang"
		onsubmit={(e) => {
			e.preventDefault();
			laden();
		}}
	>
		<label>Server-Adresse<input bind:value={adresse} placeholder="https://kartenstudio-shop.….workers.dev" /></label>
		<label>Schlüssel<input type="password" bind:value={schluessel} placeholder="HINWEIS_TOKEN" autocomplete="off" /></label>
		<button type="submit" disabled={laedt || !adresse || !schluessel}>{laedt ? 'Lädt …' : 'Laden'}</button>
	</form>
	{#if fehler}<p class="hi-fehler">{fehler}</p>{/if}
	{#if !adresse}<p class="hi-info">Noch kein Server eingerichtet (siehe <code>docs/shop-start.md</code>, Abschnitt „Kunden-Hinweise“). Bis dahin bleiben Hinweise im Browser der Kunden und werden später nachgeschickt.</p>{/if}

	{#if liste.length}
		<div class="hi-filter">
			<div>
				{#each [['neu', 'Neu'], ['gelesen', 'Gelesen'], ['erledigt', 'Erledigt'], ['', 'Alle']] as [k, t] (k)}
					<button class:on={statusFilter === k} onclick={() => (statusFilter = k as any)}>{t} <small>{zahl((h) => !k || h.status === k)}</small></button>
				{/each}
			</div>
			<div>
				<button class:on={!artFilter} onclick={() => (artFilter = '')}>Alle Arten</button>
				{#each Object.entries(ARTEN) as [k, t] (k)}
					{#if zahl((h) => h.art === k)}<button class:on={artFilter === k} onclick={() => (artFilter = k)}>{t} <small>{zahl((h) => h.art === k)}</small></button>{/if}
				{/each}
			</div>
			<button class="hi-kopie" onclick={kopieren}>Liste kopieren</button>
		</div>
	{/if}

	<ul class="hi-liste">
		{#each gezeigt as h (h.id)}
			<li class="hi-karte {h.art}" class:fertig={h.status === 'erledigt'}>
				<div class="hi-kopf">
					<span class="hi-art">{ARTEN[h.art] || h.art}</span>
					<time>{datum(h.eingang)}</time>
					{#if h.email}<a href="mailto:{h.email}">{h.email}</a>{/if}
				</div>
				<p class="hi-text">{h.text}</p>
				{#if h.stelle}
					<p class="hi-stelle"><b>Stelle:</b> {h.stelle.titel}{#if h.stelle.bereiche?.length} <small>({h.stelle.bereiche.join(' › ')})</small>{/if}</p>
				{/if}
				{#if h.technik?.editor}
					<p class="hi-poster">{Object.entries(h.technik.editor).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
				{/if}
				<button class="hi-mehr" onclick={() => (offen[h.id] = !offen[h.id])}>{offen[h.id] ? 'Technik ausblenden' : 'Technik zeigen'}</button>
				{#if offen[h.id]}
					<pre>{JSON.stringify({ stelle: h.stelle, technik: h.technik }, null, 2)}</pre>
				{/if}
				<div class="hi-aktion">
					{#each [['neu', 'Neu'], ['gelesen', 'Gelesen'], ['erledigt', 'Erledigt ✓']] as [k, t] (k)}
						<button class:on={h.status === k} onclick={() => setzen(h, { status: k })}>{t}</button>
					{/each}
					<input
						placeholder="Notiz (z. B. „behoben in Runde …“)"
						value={h.notiz || ''}
						onchange={(e) => setzen(h, { notiz: (e.target as HTMLInputElement).value })}
					/>
				</div>
			</li>
		{:else}
			{#if liste.length}<li class="hi-leer">Keine Hinweise in dieser Auswahl.</li>{/if}
		{/each}
	</ul>

	{#if lokal.length}
		<section class="hi-lokal">
			<h2>Auf diesem Gerät gespeichert, noch nicht gesendet ({lokal.length})</h2>
			<ul>
				{#each lokal as h, i (i)}<li><b>{ARTEN[h.art] || h.art}:</b> {h.text}{#if h.stelle} <small>– {h.stelle.titel}</small>{/if}</li>{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	.hi {
		max-width: 980px;
		margin: 0 auto;
		padding: 32px 20px 80px;
		font-family: var(--f-ui);
		color: var(--c-ink);
	}
	h1 {
		font: 700 var(--fs-h2) var(--f-display);
		margin: 8px 0 4px;
	}
	header p,
	.hi-info {
		color: var(--c-muted);
	}
	.hi-zurueck {
		color: var(--c-accent-ink);
		text-decoration: none;
		font-weight: 600;
	}
	.hi-zugang {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: end;
		margin: 20px 0;
		padding: 16px;
		background: var(--c-surface);
		border: 1px solid var(--c-line);
		border-radius: var(--r-lg);
	}
	.hi-zugang label {
		display: grid;
		gap: 4px;
		flex: 1 1 240px;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	input {
		padding: 9px 12px;
		border: 1px solid var(--c-line-2);
		border-radius: var(--r-md);
		font: inherit;
		background: var(--c-surface);
		color: var(--c-ink);
	}
	button {
		padding: 8px 14px;
		border: 1px solid var(--c-line-2);
		border-radius: var(--r-pill);
		background: var(--c-surface);
		color: var(--c-ink);
		font: 600 var(--fs-sm) var(--f-ui);
		cursor: pointer;
	}
	button.on,
	.hi-zugang button {
		background: var(--c-primary);
		border-color: var(--c-primary);
		color: var(--c-surface);
	}
	button:disabled {
		opacity: 0.5;
	}
	.hi-fehler {
		color: var(--c-err);
		font-weight: 600;
	}
	.hi-filter {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		justify-content: space-between;
		margin-bottom: 16px;
	}
	.hi-filter > div {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.hi-filter small {
		opacity: 0.7;
	}
	.hi-liste {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.hi-karte {
		padding: 16px 18px;
		background: var(--c-surface);
		border: 1px solid var(--c-line);
		border-left: 4px solid var(--c-soft);
		border-radius: var(--r-lg);
	}
	.hi-karte.fehler {
		border-left-color: var(--c-err);
	}
	.hi-karte.idee,
	.hi-karte.fehlt {
		border-left-color: var(--c-accent);
	}
	.hi-karte.frage {
		border-left-color: var(--c-primary);
	}
	.hi-karte.fertig {
		opacity: 0.6;
	}
	.hi-kopf {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: center;
		font-size: var(--fs-xs);
		color: var(--c-muted);
	}
	.hi-art {
		font-weight: 700;
		color: var(--c-ink);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.hi-kopf a {
		color: var(--c-accent-ink);
	}
	.hi-text {
		white-space: pre-wrap;
		margin: 8px 0;
		font-size: var(--fs-md);
	}
	.hi-stelle,
	.hi-poster {
		margin: 4px 0;
		font-size: var(--fs-sm);
	}
	.hi-poster {
		color: var(--c-muted);
	}
	.hi-mehr {
		border: 0;
		padding: 4px 0;
		background: none;
		color: var(--c-accent-ink);
	}
	pre {
		overflow: auto;
		padding: 10px;
		background: var(--c-bg);
		border-radius: var(--r-md);
		font-size: 12px;
	}
	.hi-aktion {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 10px;
	}
	.hi-aktion input {
		flex: 1 1 220px;
	}
	.hi-leer {
		color: var(--c-muted);
	}
	.hi-lokal {
		margin-top: 32px;
		padding: 16px;
		border: 1px dashed var(--c-line-2);
		border-radius: var(--r-lg);
	}
	.hi-lokal h2 {
		font-size: var(--fs-md);
		margin: 0 0 8px;
	}
</style>
