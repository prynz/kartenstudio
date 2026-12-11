<script lang="ts">
	// Konto-Menü in der Navigation: Anmelden/Registrieren (Apple, Google, Passkey, E-Mail-Link –
	// kommt mit dem Shop-Server, bis dahin ehrlich als „bald“ markiert) + was heute schon geht:
	// Meine Poster, Bestellungen, Gutschein, Hilfe. Bleibt immer im DOM, damit [data-meine] verdrahtet ist.
	import './nav.css';

	let { auf = $bindable(false), gutschein }: { auf: boolean; gutschein: () => void } = $props();
	let hinweis = $state('');
	let knopf: HTMLButtonElement | undefined = $state();
	let feld: HTMLDivElement | undefined = $state();

	function bald(art: string) {
		hinweis = art;
	}
	function zu(fokus = false) {
		auf = false;
		hinweis = '';
		if (fokus) knopf?.focus();
	}
	function bestellungen() {
		zu();
		const los = (n = 0) => {
			if ((window as any).__ksBereit || n > 120) import('#lib/editor/meine.js').then((m) => m.meineOeffnen('bestellungen'));
			else setTimeout(() => los(n + 1), 100);
		};
		los();
	}
	$effect(() => {
		if (!auf) return;
		const weg = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!feld?.contains(t) && !knopf?.contains(t)) zu();
		};
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && zu(true);
		document.addEventListener('pointerdown', weg);
		document.addEventListener('keydown', esc);
		return () => {
			document.removeEventListener('pointerdown', weg);
			document.removeEventListener('keydown', esc);
		};
	});
</script>

<div class="nk">
	<button bind:this={knopf} type="button" class="lp-nav-ico nk-knopf" data-sofort aria-label="Mein Konto" title="Mein Konto" aria-haspopup="true" aria-expanded={auf} aria-controls="nkFeld" onclick={() => (auf ? zu() : ((auf = true), (hinweis = '')))}>
		<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.7" /><path d="M4.8 20c.9-3.7 3.7-5.6 7.2-5.6s6.3 1.9 7.2 5.6" /></svg>
	</button>
	<div bind:this={feld} class="nk-feld" class:auf id="nkFeld" role="region" aria-label="Mein Konto" inert={!auf}>
		<div class="nk-kopf">
			<b>Anmelden oder registrieren</b>
			<small>Ein Konto für alle Geräte – Entwürfe und Bestellungen immer dabei.</small>
		</div>
		<div class="nk-wege">
			<button type="button" data-sofort class="nk-weg" onclick={() => bald('Apple')}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8C6.9 7.4 5.4 8.3 4.6 9.8c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.1.8c1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.8-1-2.8-4.2zM14.1 5.8c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3z" /></svg>Mit Apple fortfahren<i>bald</i></button>
			<button type="button" data-sofort class="nk-weg" onclick={() => bald('Google')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" /><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" /><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-4V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" /><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z" /></svg>Mit Google fortfahren<i>bald</i></button>
			<button type="button" data-sofort class="nk-weg" onclick={() => bald('Passkey')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.6-3.3 2.9-5.2 6-5.2 1.2 0 2.3.3 3.2.8" /><circle cx="17.5" cy="13.5" r="2.2" /><path d="M17.5 15.7V21l1.4-1.2M17.5 18.6l1.2-1" /></svg>Mit Passkey<small>Face ID · Fingerabdruck</small><i>bald</i></button>
			<button type="button" data-sofort class="nk-weg" onclick={() => bald('E-Mail')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></svg>Anmelde-Link per E-Mail<i>bald</i></button>
		</div>
		{#if hinweis}
			<p class="nk-hinweis" role="status">Die Anmeldung mit {hinweis} kommt zusammen mit dem Shop. Bis dahin brauchst du kein Konto: Deine Entwürfe werden automatisch in diesem Browser gespeichert.</p>
		{:else}
			<p class="nk-klein">Konten kommen mit dem Shop. Bis dahin speichert Kartenstudio deine Entwürfe automatisch in diesem Browser – ohne Anmeldung.</p>
		{/if}
		<div class="nk-links">
			<button type="button" data-meine data-nur-neu onclick={() => zu()}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="11" height="14" rx="1.5" /><path d="M8 20.5h10.5a1.5 1.5 0 0 0 1.5-1.5V7.5" /></svg>Meine Poster</button>
			<button type="button" data-sofort data-nur-neu onclick={bestellungen}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></svg>Meine Bestellungen</button>
			<button type="button" onclick={() => (zu(), gutschein())}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8c-1.5-3-5-4-5.5-2S9 8 12 8c3 0 6-.5 5.5-2s-4-1-5.5 2z" /></svg>Gutschein verschenken</button>
			<button type="button" data-sofort onclick={() => (zu(), document.getElementById('chatBtn')?.click())}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z" /></svg>Hilfe &amp; Kontakt</button>
		</div>
	</div>
</div>
