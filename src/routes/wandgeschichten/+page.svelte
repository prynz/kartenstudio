<script lang="ts">
	import '#lib/design/grundlage.js';
	// Wandgeschichten: Ideen-Pinnwand (wie Pinterest) – Raumbilder und Poster zum Stöbern, Merken und Nachgestalten.
	// Inhalte kommen aus #lib/wandgeschichten/eintraege.js (neue Idee = ein Eintrag).
	import { onMount } from 'svelte';
	import { resolve, asset } from '$app/paths';
	import { KONFIG } from '#lib/konfig.js';
	import { ALLE_ORTE } from '#lib/seo/alle-orte.js';
	import { appHash } from '#lib/seo/seite.js';
	import { EINTRAEGE, THEMEN, RAEUME, FREIE_ORTE } from '#lib/wandgeschichten/eintraege.js';
	import NachOben from '#lib/design/NachOben.svelte';

	type E = (typeof EINTRAEGE)[number];
	const GEMERKT_KEY = 'kartenstudio.gemerkt.v1';

	let thema = $state(''); // '' = alle, 'gemerkt' = Merkliste
	let suche = $state('');
	let gemerkt = $state<string[]>([]);
	let offen = $state<E | null>(null);
	let spalten = $state(4);
	let kopiert = $state(false);
	let dialog = $state<HTMLDivElement>();

	/** srcset 700w + 1400w für die hochaufgelösten Poster (tests/wandbilder.mjs) */
	// Poster-Bildchen gibt es zusätzlich in 350 px (kleine Kacheln am Handy laden sonst 700-px-Dateien mit bis zu 190 KB)
	const hoch = (pfad: string) =>
		/-700\.webp$/.test(pfad)
			? `${pfad.includes('/poster/') ? `${asset(pfad.replace(/-700\.webp$/, '-350.webp') as any)} 350w, ` : ''}${asset(pfad as any)} 700w, ${asset(pfad.replace(/-700\.webp$/, '-1400.webp') as any)} 1400w`
			: undefined;
	const ortVon = (slug?: string): any => (slug ? ALLE_ORTE.find((o) => o.slug === slug) || FREIE_ORTE[slug] : undefined);
	const themaName = (id: string) => THEMEN.find((t) => t.id === id)?.name || id;
	const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

	/** Seitenverhältnis (Höhe/Breite) eines Eintrags – für die Spalten-Verteilung ohne Springen */
	function hoehe(e: E) {
		if (e.art === 'raum' && e.raum) return RAEUME[e.raum].h / RAEUME[e.raum].b;
		return (e.h || 4) / (e.b || 3);
	}

	const liste = $derived.by(() => {
		const q = fold(suche.trim());
		return EINTRAEGE.filter((e) => {
			if (thema === 'gemerkt' && !gemerkt.includes(e.id)) return false;
			if (thema && thema !== 'gemerkt' && !e.themen.includes(thema)) return false;
			if (!q) return true;
			const o = ortVon(e.ort);
			const text = fold([e.titel, e.text, e.raumName || '', o?.name || '', ...e.themen.map(themaName)].join(' '));
			return q.split(/\s+/).every((w) => text.includes(w));
		});
	});

	/** Pinnwand: jede Karte kommt in die gerade kürzeste Spalte → Reihenfolge bleibt von links nach rechts lesbar */
	const reihen = $derived.by(() => {
		const s: E[][] = Array.from({ length: spalten }, () => []);
		const h = new Array(spalten).fill(0);
		for (const e of liste) {
			const i = h.indexOf(Math.min(...h));
			s[i].push(e);
			h[i] += hoehe(e) + 0.32; // + Textzeilen unter dem Bild
		}
		return s;
	});

	/** Kurzzeile unter der Karte: Raum bzw. Ort + ein Thema, das dort noch nicht steht */
	function unterzeile(e: E) {
		const vorn = e.raumName || ortVon(e.ort)?.name || '';
		const t = e.themen.map(themaName).find((n) => !vorn.includes(n));
		return [vorn, t].filter(Boolean).join(' · ');
	}

	function aehnliche(e: E) {
		return EINTRAEGE.filter((x) => x.id !== e.id)
			.map((x) => ({ x, p: x.themen.filter((t) => e.themen.includes(t)).length + (x.stil && x.stil === e.stil ? 1 : 0) + (x.art === e.art ? 0.5 : 0) }))
			.filter((a) => a.p > 0)
			.sort((a, b) => b.p - a.p)
			.slice(0, 6)
			.map((a) => a.x);
	}

	/** Link in die App: Ort (+ Anlass) + Kartenstil */
	function gestaltenLink(e: E) {
		const o = ortVon(e.ort);
		if (!o) return resolve('/');
		let h = appHash(o, e.anlass || '');
		if (e.stil) h += '&stil=' + encodeURIComponent(e.stil);
		return resolve('/') + h;
	}

	function merken(e: E, ev?: Event) {
		ev?.stopPropagation();
		gemerkt = gemerkt.includes(e.id) ? gemerkt.filter((x) => x !== e.id) : [...gemerkt, e.id];
		try {
			localStorage.setItem(GEMERKT_KEY, JSON.stringify(gemerkt));
		} catch {
			/* privater Modus: nur für diesen Besuch */
		}
	}

	let zuvor: HTMLElement | null = null;
	function oeffnen(e: E) {
		zuvor = document.activeElement as HTMLElement | null;
		offen = e;
		kopiert = false;
		history.replaceState(null, '', '#idee=' + e.id);
		queueMicrotask(() => {
			dialog?.scrollTo({ top: 0 });
			dialog?.querySelector<HTMLElement>('.dl-zu')?.focus();
		});
	}
	function schliessen() {
		offen = null;
		history.replaceState(null, '', location.pathname + location.search);
		zuvor?.focus?.();
	}
	function blaettern(r: number) {
		if (!offen) return;
		const i = liste.findIndex((x) => x.id === offen!.id);
		const n = liste[(i + r + liste.length) % liste.length];
		if (n) oeffnen(n);
	}
	async function linkKopieren() {
		if (!offen) return;
		const url = `${KONFIG.site}/wandgeschichten#idee=${offen.id}`;
		try {
			if (navigator.share) await navigator.share({ title: offen.titel, url });
			else {
				await navigator.clipboard.writeText(url);
				kopiert = true;
			}
		} catch {
			/* abgebrochen */
		}
	}

	function taste(ev: KeyboardEvent) {
		if (!offen) return;
		if (ev.key === 'Escape') schliessen();
		else if (ev.key === 'ArrowRight') blaettern(1);
		else if (ev.key === 'ArrowLeft') blaettern(-1);
		else if (ev.key === 'Tab' && dialog) {
			// Tab bleibt im Fenster
			const f = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
			if (!f.length) return;
			const erstes = f[0],
				letztes = f[f.length - 1];
			if (ev.shiftKey && document.activeElement === erstes) {
				ev.preventDefault();
				letztes.focus();
			} else if (!ev.shiftKey && document.activeElement === letztes) {
				ev.preventDefault();
				erstes.focus();
			}
		}
	}

	let wand = $state<HTMLElement>();
	onMount(() => {
		try {
			const g = JSON.parse(localStorage.getItem(GEMERKT_KEY) || '[]');
			if (Array.isArray(g)) gemerkt = g.filter((x) => typeof x === 'string');
		} catch {
			/* nichts gemerkt */
		}
		const m = location.hash.match(/^#idee=([\w-]+)/);
		const e = m && EINTRAEGE.find((x) => x.id === m[1]);
		if (e) oeffnen(e);
		const ro = new ResizeObserver(([r]) => {
			const w = r.contentRect.width;
			spalten = w < 520 ? 2 : w < 860 ? 3 : w < 1240 ? 4 : 5;
		});
		if (wand) ro.observe(wand);
		return () => ro.disconnect();
	});

	$effect(() => {
		document.documentElement.style.overflow = offen ? 'hidden' : '';
	});
</script>

<svelte:window onkeydown={taste} />

<svelte:head>
	<title>Wandgeschichten – Ideen für dein Kartenposter | Kartenstudio</title>
	<meta name="description" content="Wandgeschichten: Ideen, wie Kartenposter, Sternenhimmel und Sets in echten Räumen wirken – stöbern, merken und mit deinem eigenen Ort nachgestalten." />
	<link rel="canonical" href={`${KONFIG.site}/wandgeschichten`} />
	<meta property="og:title" content="Wandgeschichten – Ideen für dein Kartenposter" />
	<meta property="og:type" content="website" />
	<meta property="og:image" content={`${KONFIG.site}/wandgeschichten/regal-japandi-1400.webp`} />
	<meta name="theme-color" content="#f6f2ec" />
</svelte:head>

{#snippet bild(e: E, gross: boolean)}
	{#if e.art === 'raum' && e.raum}
		{@const R = RAEUME[e.raum]}
		<div class="raum" style:aspect-ratio="{R.b} / {R.h}">
			<img
				class="raum-foto"
				src={asset(`wandgeschichten/${e.raum}-800.webp` as any)}
				srcset="{asset(`wandgeschichten/${e.raum}-800.webp` as any)} 800w, {asset(`wandgeschichten/${e.raum}-1400.webp` as any)} 1400w"
				sizes={gross ? '(max-width: 760px) 100vw, 60vw' : '(max-width: 520px) 50vw, 25vw'}
				alt=""
				loading={gross ? 'eager' : 'lazy'}
				decoding="async"
			/>
			<!-- Maske direkt im style-Attribut: url() in einer CSS-Variable würde relativ zur CSS-Datei aufgelöst (404) -->
			<div class="ebene" class:maskiert={!!R.maske} style:mask-image={R.maske ? `url(${asset(R.maske as any)})` : undefined} style:-webkit-mask-image={R.maske ? `url(${asset(R.maske as any)})` : undefined}>
			{#each R.papier as f, i (i)}
				{#if e.poster?.[i]}
					<span class="papier" style:left="{f.x}%" style:top="{f.y}%" style:width="{f.w}%" style:height="{f.h}%" style:transform={f.r ? `rotate(${f.r}deg)` : undefined} class:voll={f.voll}>
						<img src={asset(e.poster[i] as any)} srcset={hoch(e.poster[i])} sizes={gross ? '(max-width: 760px) 50vw, 30vw' : '(max-width: 520px) 25vw, 12vw'} alt="" loading={gross ? 'eager' : 'lazy'} decoding="async" />
					</span>
				{/if}
			{/each}
			</div>
		</div>
	{:else if e.art === 'poster'}
		<div class="poster-flaeche">
			<img src={asset(e.bild as any)} srcset={hoch(e.bild || '')} sizes={gross ? '(max-width: 760px) 90vw, 40vw' : '(max-width: 520px) 50vw, 25vw'} alt="" width={e.b} height={e.h} loading={gross ? 'eager' : 'lazy'} decoding="async" />
		</div>
	{:else}
		<img class="foto" src={asset(e.bild as any)} srcset={hoch(e.bild || '')} sizes={gross ? '(max-width: 760px) 100vw, 60vw' : '(max-width: 520px) 50vw, 25vw'} alt="" width={e.b} height={e.h} loading={gross ? 'eager' : 'lazy'} decoding="async" />
	{/if}
{/snippet}

<div class="wg">
	<header class="kopf">
		<a class="marke" href={resolve('/')} data-sveltekit-reload>Kartenstudio</a>
		<nav>
			<a href={resolve('/poster')}>Orte</a>
			<a class="btn primary klein-btn" href={resolve('/')} data-sveltekit-reload>Poster gestalten</a>
		</nav>
	</header>

	<section class="intro">
		<h1>Wandgeschichten</h1>
		<p>Jeder Ort erzählt eine Geschichte – hier siehst du, wie sie an der Wand aussieht. Stöbere durch Räume, Stile und Anlässe, merk dir, was dir gefällt, und gestalte es mit deinem eigenen Ort nach.</p>
		<label class="suche">
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
			<span class="sr">Ideen durchsuchen</span>
			<input class="inp" type="search" placeholder="Ideen durchsuchen, z. B. Schlafzimmer, Berge, Wien" bind:value={suche} autocomplete="off" />
		</label>
		<div class="chips" role="group" aria-label="Themen">
			<button type="button" class="chip" class:an={thema === ''} aria-pressed={thema === ''} onclick={() => (thema = '')}>Alle</button>
			{#each THEMEN as t (t.id)}
				<button type="button" class="chip" class:an={thema === t.id} aria-pressed={thema === t.id} onclick={() => (thema = thema === t.id ? '' : t.id)}>{t.name}</button>
			{/each}
			<button type="button" class="chip merk-chip" class:an={thema === 'gemerkt'} aria-pressed={thema === 'gemerkt'} onclick={() => (thema = thema === 'gemerkt' ? '' : 'gemerkt')}>
				<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 20s-7-4.4-9-8.7C1.6 8.1 3.6 5 6.8 5c2 0 3.4 1.1 4.3 2.5h1.8C13.8 6.1 15.2 5 17.2 5c3.2 0 5.2 3.1 3.8 6.3C19 15.6 12 20 12 20z" fill="currentColor" /></svg>
				Gemerkt{gemerkt.length ? ` (${gemerkt.length})` : ''}
			</button>
		</div>
	</section>

	<main class="wand" bind:this={wand} aria-live="polite">
		{#if !liste.length}
			<p class="leer">
				{#if thema === 'gemerkt'}Noch nichts gemerkt – tippe bei einer Idee auf das Herz, dann findest du sie hier wieder.{:else}Keine Idee passt dazu. Versuch ein anderes Stichwort oder <button type="button" class="link" onclick={() => ((suche = ''), (thema = ''))}>zeig alle</button>.{/if}
			</p>
		{/if}
		{#each reihen as spalte, s (s)}
			<div class="spalte">
				{#each spalte as e (e.id)}
					<article class="pin">
						<button type="button" class="pin-bild" onclick={() => oeffnen(e)} aria-label="{e.titel} ansehen">
							{@render bild(e, false)}
						</button>
						<button type="button" class="merk" class:an={gemerkt.includes(e.id)} onclick={(ev) => merken(e, ev)} aria-pressed={gemerkt.includes(e.id)} aria-label={gemerkt.includes(e.id) ? 'Nicht mehr merken' : 'Merken'}>
							<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7-4.4-9-8.7C1.6 8.1 3.6 5 6.8 5c2 0 3.4 1.1 4.3 2.5h1.8C13.8 6.1 15.2 5 17.2 5c3.2 0 5.2 3.1 3.8 6.3C19 15.6 12 20 12 20z" /></svg>
						</button>
						<div class="pin-text">
							<b>{e.titel}</b>
							<small>{unterzeile(e)}</small>
						</div>
					</article>
				{/each}
			</div>
		{/each}
	</main>

	<section class="wachsen">
		<h2>Die Wand wächst</h2>
		<p>Wir ergänzen laufend neue Räume, Stile und Ideen. Deine Idee ist noch nicht dabei? Gestalte sie einfach selbst – jeder Ort der Welt ist möglich.</p>
		<a class="btn primary" href={resolve('/')} data-sveltekit-reload>Eigenes Poster gestalten</a>
	</section>

	<footer>
		Kartendaten © OpenStreetMap-Mitwirkende ·
		<a href={resolve('/impressum')}>Impressum</a> · <a href={resolve('/datenschutz')}>Datenschutz</a> · <a href={resolve('/agb')}>AGB</a> · <a href={resolve('/lizenzen')}>Lizenzen</a>
	</footer>
</div>

{#if offen}
	{@const e = offen}
	{@const o = ortVon(e.ort)}
	<div class="dl-grund" role="presentation" onclick={schliessen}></div>
	<div class="dl" role="dialog" aria-modal="true" aria-labelledby="dlTitel" bind:this={dialog}>
		<button type="button" class="dl-zu" onclick={schliessen} aria-label="Schließen">✕</button>
		<div class="dl-haupt">
			<div class="dl-bild">{@render bild(e, true)}</div>
			<div class="dl-info">
				<div class="dl-nav">
					<button type="button" onclick={() => blaettern(-1)} aria-label="Vorherige Idee">‹</button>
					<button type="button" onclick={() => blaettern(1)} aria-label="Nächste Idee">›</button>
				</div>
				{#if e.raumName}<span class="dl-raum">{e.raumName}</span>{/if}
				<h2 id="dlTitel">{e.titel}</h2>
				<p>{e.text}</p>
				<div class="chips klein">
					{#each e.themen as t (t)}<button type="button" class="chip" onclick={() => ((thema = t), (suche = ''), schliessen())}>{themaName(t)}</button>{/each}
				</div>
				<div class="dl-aktionen">
					{#if o}<a class="btn primary" href={gestaltenLink(e)} data-sveltekit-reload>Mit {o.name} gestalten</a>{:else}<a class="btn primary" href={resolve('/')} data-sveltekit-reload>Mit deinem Ort gestalten</a>{/if}
					<button type="button" class="btn" class:gemerkt={gemerkt.includes(e.id)} onclick={() => merken(e)} aria-pressed={gemerkt.includes(e.id)}>
						<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 20s-7-4.4-9-8.7C1.6 8.1 3.6 5 6.8 5c2 0 3.4 1.1 4.3 2.5h1.8C13.8 6.1 15.2 5 17.2 5c3.2 0 5.2 3.1 3.8 6.3C19 15.6 12 20 12 20z" /></svg>
						{gemerkt.includes(e.id) ? 'Gemerkt' : 'Merken'}
					</button>
					<button type="button" class="btn" onclick={linkKopieren}>{kopiert ? 'Link kopiert ✓' : 'Teilen'}</button>
				</div>
				{#if o}<p class="dl-hinweis">Tipp: Im Editor kannst du statt {o.name} jeden anderen Ort suchen – Stil{e.anlass ? ', Herz und Widmung' : ''} bleiben.{#if o.bild}{' '}· <a href={resolve('/poster/[ort]', { ort: o.slug })}>Mehr zu {o.name}</a>{/if}</p>{/if}
			</div>
		</div>
		{#if aehnliche(e).length}
			<h3 class="dl-mehr">Mehr Ideen wie diese</h3>
			<div class="dl-aehnlich">
				{#each aehnliche(e) as x (x.id)}
					<button type="button" class="pin-bild" onclick={() => oeffnen(x)} aria-label="{x.titel} ansehen">{@render bild(x, false)}<span>{x.titel}</span></button>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<NachOben />

<style>
	:global(body) {
		margin: 0;
		background: var(--c-bg);
	}
	.wg {
		color: var(--c-ink, #1d2420);
		font: var(--fs-md, 15px) / 1.6 var(--f-ui);
		max-width: min(var(--breite, 1280px), 100%);
		margin: 0 auto;
		padding: 0 max(16px, env(safe-area-inset-left, 0px)) var(--s-7, 48px) max(16px, env(safe-area-inset-right, 0px));
		box-sizing: border-box;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.kopf {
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
		padding: 0 20px;
		border-radius: var(--r-pill);
		border: 1.5px solid var(--c-primary);
		color: var(--c-primary);
		background: var(--c-surface);
		font: 600 var(--fs-sm) var(--f-ui);
		text-decoration: none;
		cursor: pointer;
		transition: transform var(--t-1) var(--ease), background-color var(--t-1) var(--ease);
	}
	.btn.primary {
		background: var(--c-primary);
		color: #fff;
		box-shadow: var(--sh-2);
	}
	.btn svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
	}
	.btn.gemerkt svg {
		fill: var(--c-accent);
		stroke: var(--c-accent);
	}
	@media (hover: hover) {
		.btn:hover {
			transform: translateY(-1px);
		}
	}
	.klein-btn {
		min-height: 38px;
		padding: 0 16px;
	}
	.btn:focus-visible,
	a:focus-visible,
	button:focus-visible {
		outline: 2px solid var(--c-primary);
		outline-offset: 3px;
	}

	/* ---- Einleitung ---- */
	.intro {
		text-align: center;
		padding: var(--s-6, 32px) 0 var(--s-5, 24px);
	}
	h1 {
		font: 700 clamp(36px, 6vw, 64px) / 1.05 var(--f-display);
		letter-spacing: -0.02em;
		color: var(--c-primary);
		margin: 0 0 var(--s-3);
	}
	.intro p {
		max-width: 640px;
		margin: 0 auto var(--s-5);
		color: var(--c-ink-2, #4a544e);
	}
	.suche {
		display: flex;
		align-items: center;
		gap: 10px;
		max-width: 520px;
		margin: 0 auto var(--s-4);
		padding: 0 18px;
		border: 1px solid var(--c-line, rgba(0, 0, 0, 0.1));
		border-radius: var(--r-pill);
		background: var(--c-surface);
		box-shadow: var(--sh-1);
		color: var(--c-ink-2, #4a544e);
	}
	.suche input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: none;
		height: 48px;
		font: inherit;
		color: var(--c-ink);
		outline: none;
		box-shadow: none;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: 0 14px;
		border-radius: var(--r-pill);
		border: 1px solid var(--c-line, rgba(0, 0, 0, 0.12));
		background: var(--c-surface);
		color: var(--c-ink);
		font: 500 var(--fs-sm) var(--f-ui);
		cursor: pointer;
		transition: background-color var(--t-1) var(--ease), color var(--t-1) var(--ease), border-color var(--t-1) var(--ease);
	}
	.chip.an {
		background: var(--c-primary);
		border-color: var(--c-primary);
		color: #fff;
	}
	.merk-chip svg {
		color: var(--c-accent);
	}
	.merk-chip.an svg {
		color: #fff;
	}
	@media (hover: hover) {
		.chip:not(.an):hover {
			border-color: var(--c-primary);
		}
	}

	/* ---- Pinnwand ---- */
	.wand {
		display: flex;
		gap: 16px;
		align-items: flex-start;
		min-height: 200px;
	}
	.spalte {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.leer {
		flex: 1;
		text-align: center;
		color: var(--c-ink-2);
		padding: var(--s-7) 0;
	}
	.link {
		border: 0;
		background: none;
		color: var(--c-accent-ink);
		text-decoration: underline;
		font: inherit;
		cursor: pointer;
		padding: 0;
	}
	.pin {
		position: relative;
	}
	.pin-bild {
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		border-radius: var(--r-lg, 16px);
		overflow: hidden;
		cursor: zoom-in;
		box-shadow: var(--sh-1);
		transition: box-shadow var(--t-2) var(--ease), transform var(--t-2) var(--ease);
	}
	@media (hover: hover) {
		.pin:hover .pin-bild {
			box-shadow: var(--sh-3);
			transform: translateY(-2px);
		}
		.pin:hover .merk {
			opacity: 1;
			transform: scale(1);
		}
	}
	.merk {
		position: absolute;
		top: 10px;
		right: 10px;
		width: 38px;
		height: 38px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 0;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: var(--sh-1);
		color: var(--c-ink);
		cursor: pointer;
		opacity: 0;
		transform: scale(0.85);
		transition: opacity var(--t-1) var(--ease), transform var(--t-1) var(--ease);
	}
	.merk svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
	}
	.merk.an,
	.merk:focus-visible {
		opacity: 1;
		transform: scale(1);
	}
	.merk.an svg {
		fill: var(--c-accent);
		stroke: var(--c-accent);
	}
	@media (hover: none) {
		.merk {
			opacity: 1;
			transform: none;
		}
	}
	.pin-text {
		padding: 8px 4px 0;
		line-height: 1.35;
	}
	.pin-text b {
		display: block;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.pin-text small {
		color: var(--c-ink-2, #6a736e);
		font-size: 12.5px;
	}

	/* ---- Bilder (Raum mit eingesetztem Poster, Poster, Foto) ---- */
	.raum {
		position: relative;
		overflow: hidden;
		background: #e9e2d8;
	}
	.raum-foto,
	.foto {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.foto {
		height: auto;
	}
	/* Poster auf dem leeren Papier: „gedruckt“ (multiply übernimmt Licht und Schatten des Fotos) */
	/* Ebene über dem Foto; bei Flat Lays mit Maske (Blumen/Schere liegen auf dem Papier) */
	.ebene {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.ebene.maskiert {
		-webkit-mask-size: 100% 100%;
		mask-size: 100% 100%;
		-webkit-mask-repeat: no-repeat;
		mask-repeat: no-repeat;
	}
	/* voll: Poster füllt das Papier ganz (lose Blätter ohne Rand, z. B. Flat Lay) */
	.papier.voll img {
		object-fit: cover;
	}
	.papier {
		position: absolute;
		overflow: hidden;
	}
	.papier img {
		width: 100%;
		height: 100%;
		/* contain: Papierflächen sind oft etwas schmaler als 3:4 – nichts abschneiden, der Rest wirkt wie Papierrand */
		object-fit: contain;
		display: block;
		mix-blend-mode: multiply;
	}
	.poster-flaeche {
		background: linear-gradient(160deg, #efe9e1, #e4dcd1);
		padding: 9% 12%;
	}
	.poster-flaeche img {
		display: block;
		width: 100%;
		height: auto;
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.12),
			0 14px 30px rgba(40, 30, 20, 0.18);
	}

	/* ---- Abschluss ---- */
	.wachsen {
		text-align: center;
		margin-top: var(--s-8, 64px);
		padding: var(--s-6) clamp(18px, 4vw, 40px);
		background: var(--c-surface);
		border-radius: var(--r-xl);
		box-shadow: var(--sh-1);
	}
	.wachsen h2 {
		font: 700 clamp(24px, 3vw, 32px) / 1.15 var(--f-display);
		color: var(--c-primary);
		margin: 0 0 var(--s-2);
	}
	.wachsen p {
		max-width: 560px;
		margin: 0 auto var(--s-4);
		color: var(--c-ink-2);
	}
	footer {
		margin-top: var(--s-6);
		text-align: center;
		font-size: 12.5px;
		color: var(--c-ink-2);
	}
	footer a {
		color: inherit;
	}

	/* ---- Detailfenster ---- */
	.dl-grund {
		position: fixed;
		inset: 0;
		z-index: 80;
		background: rgba(20, 26, 23, 0.55);
		animation: wg-ein 0.2s ease both;
	}
	.dl {
		position: fixed;
		z-index: 81;
		inset: max(3vh, 16px) 50% auto;
		transform: translateX(-50%);
		width: min(1080px, calc(100% - 32px));
		max-height: calc(100dvh - max(6vh, 32px));
		overflow: auto;
		overscroll-behavior: contain;
		background: var(--c-surface, #fff);
		border-radius: var(--r-xl, 24px);
		box-shadow: var(--sh-3);
		padding: clamp(16px, 3vw, 28px);
		box-sizing: border-box;
		color: var(--c-ink);
		font: var(--fs-md, 15px) / 1.6 var(--f-ui);
		animation: wg-hoch 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	@keyframes wg-ein {
		from {
			opacity: 0;
		}
	}
	@keyframes wg-hoch {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(16px);
		}
	}
	.dl-zu {
		/* schwebt oben rechts über dem Inhalt, bleibt beim Scrollen im Fenster sichtbar */
		position: sticky;
		top: 0;
		display: block;
		margin: 0 0 -40px auto;
		box-shadow: var(--sh-1);
		z-index: 2;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		border: 1px solid var(--c-line);
		background: var(--c-surface);
		font-size: 16px;
		cursor: pointer;
		color: var(--c-ink);
	}
	.dl-haupt {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		gap: clamp(18px, 3vw, 36px);
		align-items: start;
	}
	.dl-bild {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.dl-info h2 {
		font: 700 clamp(24px, 2.6vw, 32px) / 1.15 var(--f-display);
		color: var(--c-primary);
		margin: 6px 0 10px;
	}
	.dl-raum {
		font-size: 12.5px;
		font-weight: 600;
		color: var(--c-accent-ink);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.dl-nav {
		display: flex;
		padding-right: 48px;
		gap: 6px;
		margin-bottom: 10px;
	}
	.dl-nav button {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		border: 1px solid var(--c-line);
		background: var(--c-surface);
		font-size: 20px;
		line-height: 1;
		cursor: pointer;
		color: var(--c-ink);
	}
	.chips.klein {
		justify-content: flex-start;
		margin: var(--s-3) 0;
	}
	.chips.klein .chip {
		min-height: 30px;
		font-size: 12.5px;
	}
	.dl-aktionen {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: var(--s-4);
	}
	.dl-hinweis {
		font-size: 13px;
		color: var(--c-ink-2);
		margin-top: var(--s-3);
	}
	.dl-hinweis a {
		color: var(--c-accent-ink);
	}
	.dl-mehr {
		font: 700 20px var(--f-display);
		color: var(--c-primary);
		margin: var(--s-6) 0 var(--s-3);
	}
	.dl-aehnlich {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 14px;
		align-items: start;
	}
	.dl-aehnlich .pin-bild span {
		display: block;
		padding: 6px 8px 8px;
		font-size: 12.5px;
		font-weight: 600;
		text-align: left;
		color: var(--c-ink);
		background: var(--c-surface);
	}
	@media (max-width: 760px) {
		.dl {
			inset: auto 0 0;
			transform: none;
			width: 100%;
			max-height: 92dvh;
			border-radius: var(--r-xl) var(--r-xl) 0 0;
			animation-name: wg-hoch-handy;
		}
		@keyframes wg-hoch-handy {
			from {
				transform: translateY(40px);
				opacity: 0;
			}
		}
		.dl-haupt {
			grid-template-columns: 1fr;
		}
		.wand {
			gap: 10px;
		}
		.spalte {
			gap: 14px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dl,
		.dl-grund {
			animation: none;
		}
	}
</style>
