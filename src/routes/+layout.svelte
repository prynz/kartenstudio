<script lang="ts">
	import { asset } from '$app/paths';
	import type { LayoutProps } from './$types';
	import { onMount } from 'svelte';
	import '#lib/design/global.css';

	let { children }: LayoutProps = $props();

	// Bilder, Links und markierten Text nicht herausziehen (wirkt störend; eigene Zieh-Funktionen laufen über Zeiger-Ereignisse,
	// Dateien von außen aufs Poster ziehen bleibt möglich – das ist kein dragstart auf der Seite)
	onMount(() => {
		const sperre = (e: DragEvent) => {
			const t = e.target as Element | null;
			if (!(t instanceof Element && t.closest('[data-ziehen-erlaubt]'))) e.preventDefault();
		};
		document.addEventListener('dragstart', sperre);
		return () => document.removeEventListener('dragstart', sperre);
	});
</script>

<svelte:head>
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
	<link rel="manifest" href={asset('manifest.webmanifest')} />
	<link rel="apple-touch-icon" href={asset('apple-touch-icon.png')} />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Kartenstudio" />
</svelte:head>

{@render children()}
