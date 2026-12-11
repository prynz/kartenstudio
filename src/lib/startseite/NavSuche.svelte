<script lang="ts">
	// Suche in der Navigation der Startseite: findet Orte (alle Orts-Seiten), Beispiele, Anlässe,
	// Kartenstile, Sternzeichen/Sternbilder, Produkte & Preise, häufige Fragen und Seiten.
	// Jeder Treffer führt direkt ans Ziel (Editor mit dem Ort, Beispiel öffnen, Abschnitt …).
	// Unbekannter Ort → „weltweit suchen“ übergibt den Text an die große Suche im Hero.
	import './nav.css';
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { SORTIMENT, GUTSCHEIN, euro } from '#lib/shop/katalog.js';
	import { BEISPIELE_NEU } from '#lib/beispiele/liste.js';
	import { LIVE_STILE } from '#lib/karte/live-stile.js';
	import { TOP_ORTE } from '#lib/seo/top-orte.js';
	import { ANLAESSE } from '#lib/themen/anlaesse.js';

	type Aktionen = {
		anlass: (k: string) => void;
		beispiel: (id: string) => void;
		sternbild: (id: string) => void;
		gutschein: () => void;
		abschnitt: (sel: string) => void;
		gestaltenMit: (art: 'himmel' | 'wand' | 'sterne') => void;
		weltweit: (q: string) => void;
		stil: (id: string) => void;
	};
	let { offen = $bindable(false), aktionen }: { offen: boolean; aktionen: Aktionen } = $props();

	type Treffer = { gruppe: string; titel: string; sub?: string; rechts?: string; such: string; wert?: number; los: () => void; href?: string };

	const fold = (s: string) =>
		String(s || '')
			.toLowerCase()
			.replace(/ß/g, 'ss')
			.normalize('NFD')
			.replace(/[̀-ͯ]/g, '')
			.replace(/[^a-z0-9]+/g, ' ')
			.trim();

	/** Wartet, bis der Editor geladen ist (Orte/Stile brauchen ihn), dann ausführen */
	function mitEditor(f: () => void, n = 0) {
		if ((window as any).__ksBereit || n > 120) f();
		else setTimeout(() => mitEditor(f, n + 1), 100);
	}
	const ab = (g: Record<string, number>) => Math.min(...Object.values(g));
	const STERN_FRAGEN = ' sternzeichen sternbild sterne himmel horoskop tierkreis';

	// Feste Einträge (ohne Nachladen)
	function festeEintraege(): Treffer[] {
		const t: Treffer[] = [];
		for (const b of BEISPIELE_NEU as any[]) {
			const st = LIVE_STILE.find((s) => s.id === b.stil);
			t.push({ gruppe: 'Beispiele', titel: b.titel, sub: b.text, such: `${b.titel} ${b.text} ${b.ort} ${b.sub || ''} ${st?.name || ''} beispiel vorlage idee`, los: () => aktionen.beispiel(b.id) });
		}
		for (const [k, a] of Object.entries(ANLAESSE) as [string, any][]) {
			t.push({ gruppe: 'Anlässe', titel: a.name, sub: a.neu?.desc || a.desc, such: `${a.name} ${a.neu?.desc || ''} ${a.ask || ''} ${(a.fuer || []).join(' ')} anlass geschenk`, los: () => aktionen.anlass(k) });
		}
		for (const s of LIVE_STILE) {
			t.push({
				gruppe: 'Kartenstile',
				titel: s.name,
				sub: s.desc,
				such: `${s.name} ${s.desc} ${s.art} kartenstil stil farbe look`,
				los: () => aktionen.stil(s.id)
			});
		}
		for (const [k, p] of Object.entries(SORTIMENT) as [string, any][]) {
			t.push({ gruppe: 'Produkte & Preise', titel: p.name, sub: p.desc, rechts: `ab ${euro(ab(p.groessen))}`, such: `${p.name} ${p.desc} ${p.papier || ''} ${k} ${Object.keys(p.groessen).join(' ')} preis kosten produkt material groesse format`, los: () => aktionen.abschnitt('#lpProdukte') });
		}
		t.push({ gruppe: 'Produkte & Preise', titel: GUTSCHEIN.name, sub: `Wert frei wählbar: ${GUTSCHEIN.werte.map((w) => w + ' €').join(', ')}`, such: 'gutschein geschenk geschenkgutschein schenken verschenken wert code einloesen', los: () => aktionen.gutschein() });
		t.push({ gruppe: 'Produkte & Preise', titel: 'Welche Größe passt?', sub: 'Poster maßstäblich an der Wand vergleichen', such: 'groesse format passt cm wand sofa masse vergleich a4 a3 30x40 50x70', los: () => aktionen.abschnitt('#lpGroesse') });
		t.push({ gruppe: 'Gestalten', titel: 'Karte + Sternenhimmel', sub: 'Zwei Poster als Set: Ort und Himmel eines Tages', such: 'sternenhimmel himmel set nacht datum sterne' + STERN_FRAGEN, los: () => aktionen.gestaltenMit('himmel') });
		t.push({ gruppe: 'Gestalten', titel: 'Poster an deiner Wand ansehen', sub: 'Foto der eigenen Wand, echte Größe', such: 'wand foto eigene wand vorschau raum mockup ansehen', los: () => aktionen.gestaltenMit('wand') });
		t.push({ gruppe: 'Gestalten', titel: 'Sternzeichen-Poster', sub: 'Alle 12 Tierkreiszeichen mit Symbol', such: 'sternzeichen tierkreis' + STERN_FRAGEN, los: () => aktionen.abschnitt('#lpSterne') });
		// häufige Fragen direkt aus der Seite (immer aktuell)
		document.querySelectorAll<HTMLDetailsElement>('.lp-faq details').forEach((d) => {
			const f = d.querySelector('summary')?.textContent || '';
			const a = d.querySelector('p')?.textContent || '';
			t.push({
				gruppe: 'Hilfe',
				titel: f,
				sub: a.length > 90 ? a.slice(0, 88) + ' …' : a,
				such: `${f} ${a} frage hilfe faq`,
				los: () => {
					d.open = true;
					aktionen.abschnitt('.lp-faq');
				}
			});
		});
		const klick = (id: string) => () => document.getElementById(id)?.click();
		t.push({ gruppe: 'Hilfe', titel: 'Hilfe-Chat', sub: 'Fragen direkt beantwortet', such: 'hilfe chat frage kontakt support', los: klick('chatBtn') });
		t.push({ gruppe: 'Seiten', titel: 'Meine Poster', sub: 'Deine gespeicherten Entwürfe', such: 'meine poster entwuerfe gespeichert konto account', los: () => mitEditor(() => import('#lib/editor/meine.js').then((m) => m.meineOeffnen('entwuerfe'))) });
		t.push({ gruppe: 'Seiten', titel: 'Meine Bestellungen', sub: 'Status deiner Bestellungen', such: 'bestellungen bestellung status lieferung sendung konto', los: () => mitEditor(() => import('#lib/editor/meine.js').then((m) => m.meineOeffnen('bestellungen'))) });
		t.push({ gruppe: 'Seiten', titel: 'Alle Orte', sub: 'Übersicht nach Bundesland', such: 'orte uebersicht staedte liste bundesland', los: () => {}, href: resolve('/poster') });
		for (const [titel, pfad, such] of [
			['Impressum', '/impressum', 'impressum kontakt anbieter'],
			['Datenschutz', '/datenschutz', 'datenschutz cookies daten privatsphaere'],
			['AGB', '/agb', 'agb bedingungen widerruf'],
			['Lizenzen & Quellen', '/lizenzen', 'lizenzen quellen openstreetmap'],
			['Versand & Lieferung', '/agb', 'versand lieferung kosten lieferzeit']
		] as const)
			t.push({ gruppe: 'Seiten', titel, such: `${titel} ${such}`, los: () => {}, href: resolve(pfad as any) });
		return t;
	}

	// Nachgeladen beim ersten Öffnen: alle Orte (≈ 800) und Sternzeichen/Sternbilder
	let orte: Treffer[] = $state([]);
	let sterne: Treffer[] = $state([]);
	let fest: Treffer[] = [];
	let geladen = false;
	function laden() {
		if (geladen) return;
		geladen = true;
		fest = festeEintraege();
		import('#lib/seo/alle-orte.js').then(({ ALLE_ORTE }) => {
			orte = ALLE_ORTE.map((o) => {
				const region = o.fs ? 'Fränkische Schweiz' : o.landkreis || o.bezirk || o.bundesland;
				return {
					gruppe: 'Orte',
					titel: o.name,
					sub: [region !== o.name ? region : '', o.land].filter(Boolean).join(' · '),
					such: `${o.name} ${region} ${o.bundesland} ${o.land}`,
					wert: Math.log10(o.einwohner || 2000),
					los: () =>
						mitEditor(async () => {
							const { pickPlace } = await import('#lib/karte/ortswahl-start.js');
							const art = o.typ === 'dorf' ? 'village' : (o.einwohner || 0) > 100000 ? 'city' : 'town';
							pickPlace({ type: 'Feature', properties: { name: o.name, osm_key: 'place', osm_value: art, county: o.landkreis || undefined, state: o.bundesland, country: o.land }, geometry: { type: 'Point', coordinates: [o.lon, o.lat] } } as any, o.name);
						})
				} as Treffer;
			});
		});
		import('#lib/themen/sternbild.js').then(({ STERNZEICHEN, STERNBILDER }) => {
			sterne = [
				...STERNZEICHEN.map((z: any) => ({ gruppe: 'Sternzeichen & Sternbilder', titel: z.name, sub: `Sternzeichen · ${z.von} – ${z.bis}`, such: `${z.name} ${z.latein}` + STERN_FRAGEN, los: () => aktionen.sternbild(z.id) })),
				...STERNBILDER.map((z: any) => ({ gruppe: 'Sternzeichen & Sternbilder', titel: z.name, sub: `Sternbild · ${z.latein}`, such: `${z.name} ${z.latein}` + STERN_FRAGEN, los: () => aktionen.sternbild(z.id) }))
			];
		});
	}

	let q = $state('');
	let feld: HTMLInputElement | undefined = $state();
	let aktiv = $state(0);
	let vorher: Element | null = null;

	$effect(() => {
		if (offen) {
			laden();
			vorher = document.activeElement;
			tick().then(() => feld?.focus());
		}
	});

	/** Treffer-Wert: 0 = passt nicht. Jedes Suchwort muss vorkommen (Wortanfang zählt mehr). */
	function bewerten(t: Treffer, woerter: string[], ganz: string): number {
		const titel = fold(t.titel);
		const alles = ' ' + titel + ' ' + fold(t.such) + ' ';
		let p = 0;
		for (const w of woerter) {
			if (alles.includes(' ' + w)) p += titel.split(' ').some((x) => x.startsWith(w)) ? 4 : 2;
			else if (w.length >= 3 && alles.includes(w)) p += 1;
			else return 0;
		}
		if (titel === ganz) p += 30;
		else if (titel.startsWith(ganz)) p += 14;
		return p + (t.wert || 0);
	}

	const GRENZE: Record<string, number> = { Orte: 6, Beispiele: 3, 'Sternzeichen & Sternbilder': 4, Hilfe: 3 };
	const REIHE = ['Orte', 'Gestalten', 'Anlässe', 'Beispiele', 'Kartenstile', 'Sternzeichen & Sternbilder', 'Produkte & Preise', 'Hilfe', 'Seiten'];

	const gruppen = $derived.by(() => {
		const ganz = fold(q);
		if (ganz.length < 2) return [] as { name: string; liste: Treffer[] }[];
		const woerter = ganz.split(' ');
		const alle = [...orte, ...sterne, ...fest];
		const je = new Map<string, { t: Treffer; p: number }[]>();
		for (const t of alle) {
			const p = bewerten(t, woerter, ganz);
			if (!p) continue;
			if (!je.has(t.gruppe)) je.set(t.gruppe, []);
			je.get(t.gruppe)!.push({ t, p });
		}
		// Gruppen mit dem besten Treffer zuerst, bei Gleichstand feste Reihenfolge
		return [...je.entries()]
			.map(([name, l]) => ({ name, liste: l.sort((a, b) => b.p - a.p).slice(0, GRENZE[name] ?? 4), best: Math.max(...l.map((x) => x.p)) }))
			.sort((a, b) => b.best - a.best || REIHE.indexOf(a.name) - REIHE.indexOf(b.name))
			.map((g) => ({ name: g.name, liste: g.liste.map((x) => x.t) }));
	});
	const weltweitZeigen = $derived(fold(q).length >= 2);
	const flach = $derived([...(weltweitZeigen ? [{ gruppe: '', titel: '', such: '', los: () => aktionen.weltweit(q.trim()) } as Treffer] : []), ...gruppen.flatMap((g) => g.liste)]);
	$effect(() => {
		void q;
		aktiv = 0;
	});

	function zu() {
		offen = false;
		q = '';
		if (vorher instanceof HTMLElement) vorher.focus({ preventScroll: true });
	}
	function waehlen(t: Treffer) {
		if (t.href) {
			location.href = t.href;
			return;
		}
		offen = false;
		q = '';
		t.los();
	}
	function taste(e: KeyboardEvent) {
		if (e.key === 'Escape') (e.preventDefault(), zu());
		else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			const n = flach.length;
			if (!n) return;
			aktiv = (aktiv + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
			tick().then(() => document.querySelector('.ns-treffer.aktiv')?.scrollIntoView({ block: 'nearest' }));
		} else if (e.key === 'Enter') {
			const t = flach[aktiv];
			if (t) (e.preventDefault(), waehlen(t));
		} else if (e.key === 'Tab') {
			// Fokus bleibt im Fenster
			const f = [...document.querySelectorAll<HTMLElement>('.ns-fenster button, .ns-fenster input, .ns-fenster a[href]')];
			const i = f.indexOf(document.activeElement as HTMLElement);
			if (e.shiftKey && i <= 0) (e.preventDefault(), f[f.length - 1]?.focus());
			else if (!e.shiftKey && i === f.length - 1) (e.preventDefault(), f[0]?.focus());
		}
	}
	const idx = (t: Treffer) => flach.indexOf(t);
	const beliebt = TOP_ORTE.de.slice(0, 6);
	const VORSCHLAG = ['Hochzeit', 'Sternenhimmel', 'Gutschein', 'Vintage', 'Preise', 'Bamberg'];
	const markieren = (text: string) => {
		const w = fold(q).split(' ').filter((x) => x.length > 1);
		if (!w.length) return esc(text);
		// Buchstabengenau markieren: gefaltete Fassung Zeichen für Zeichen der Originalfassung zuordnen
		let out = '';
		let i = 0;
		while (i < text.length) {
			let hit = 0;
			for (const x of w) {
				for (let j = i + 1; j <= Math.min(text.length, i + x.length + 2); j++) {
					if (fold(text.slice(i, j)) === x && (i === 0 || /[^\p{L}\p{N}]/u.test(text[i - 1]))) {
						hit = Math.max(hit, j - i);
						break;
					}
				}
			}
			if (hit) {
				out += '<mark>' + esc(text.slice(i, i + hit)) + '</mark>';
				i += hit;
			} else out += esc(text[i++]);
		}
		return out;
	};
	function esc(s: string) {
		return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
	}
	const SYMBOL: Record<string, string> = {
		Orte: '<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
		Gestalten: '<path d="M4 20l4-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5 16l-1 4z"/>',
		Anlässe: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
		Beispiele: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 15l5-4 4 3 3-2 4 3"/>',
		Kartenstile: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" stroke="none" opacity=".25"/>',
		'Sternzeichen & Sternbilder': '<path d="M12 3.5l2.4 5 5.4.6-4 3.7 1.1 5.4L12 15.5l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
		'Produkte & Preise': '<rect x="5" y="3.5" width="14" height="17" rx="1"/><rect x="8" y="6.5" width="8" height="11"/>',
		Hilfe: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.2 2.3c-.5.2-.8.6-.8 1.1v.4M12 16.3h.01"/>',
		Seiten: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>'
	};
</script>

{#if offen}
	<div class="ns-huelle" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && zu()}>
		<div class="ns-fenster" role="dialog" aria-modal="true" aria-label="Suche" tabindex="-1" onkeydown={taste} data-lenis-prevent>
			<div class="ns-kopf">
				<svg class="ns-lupe" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
				<input bind:this={feld} bind:value={q} type="search" placeholder="Orte, Stile, Anlässe, Preise, Fragen …" aria-label="Suchbegriff" autocomplete="off" enterkeyhint="search" role="combobox" aria-expanded={flach.length > 0} aria-controls="nsListe" aria-activedescendant={flach.length ? `ns-t${aktiv}` : undefined} />
				{#if q}<button type="button" class="ns-leeren" data-sofort aria-label="Eingabe löschen" onclick={() => ((q = ''), feld?.focus())}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>{/if}
				<button type="button" class="ns-zu" data-sofort onclick={zu}>Schließen</button>
			</div>
			<div class="ns-liste" id="nsListe" role="listbox" aria-label="Ergebnisse">
				{#if !weltweitZeigen}
					<div class="ns-leer">
						<p class="ns-gruppe">Beliebte Orte</p>
						<div class="ns-chips">{#each beliebt as o (o.slug)}<button type="button" data-sofort onclick={() => (q = o.name)}>{o.name}</button>{/each}</div>
						<p class="ns-gruppe">Probier zum Beispiel</p>
						<div class="ns-chips">{#each VORSCHLAG as v (v)}<button type="button" data-sofort onclick={() => (q = v)}>{v}</button>{/each}</div>
					</div>
				{:else}
					<button type="button" data-sofort id="ns-t0" role="option" aria-selected={aktiv === 0} class="ns-treffer ns-welt" class:aktiv={aktiv === 0} onpointerenter={() => (aktiv = 0)} onclick={() => waehlen(flach[0])}>
						<span class="ns-sym"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.5 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.5-3.6-8.5s1.1-5.9 3.6-8.5z" /></svg></span>
						<span class="ns-text"><b>„{q.trim()}“ auf der Karte suchen</b><small>Jede Adresse, jedes Dorf, jedes Land – weltweit</small></span>
						<span class="ns-pfeil" aria-hidden="true">↵</span>
					</button>
					{#each gruppen as g (g.name)}
						<p class="ns-gruppe">{g.name}</p>
						{#each g.liste as t (t.gruppe + t.titel + t.sub)}
							{@const i = idx(t)}
							<button type="button" data-sofort id="ns-t{i}" role="option" aria-selected={aktiv === i} class="ns-treffer" class:aktiv={aktiv === i} onpointerenter={() => (aktiv = i)} onclick={() => waehlen(t)}>
								<span class="ns-sym"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html SYMBOL[g.name] || SYMBOL.Seiten}</svg></span>
								<span class="ns-text"><b>{@html markieren(t.titel)}</b>{#if t.sub}<small>{t.sub}</small>{/if}</span>
								{#if t.rechts}<span class="ns-rechts">{t.rechts}</span>{/if}
							</button>
						{/each}
					{/each}
					{#if !gruppen.length}<p class="ns-nichts">Sonst nichts gefunden – oben kannst du den Ort weltweit auf der Karte suchen.</p>{/if}
				{/if}
			</div>
			<div class="ns-fuss" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> auswählen</span><span><kbd>↵</kbd> öffnen</span><span><kbd>Esc</kbd> schließen</span></div>
		</div>
	</div>
{/if}
