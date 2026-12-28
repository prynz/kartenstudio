<script lang="ts">
	// „Nach oben“-Knopf: erscheint nach etwas Scrollen unten rechts und gleitet sanft zum Seitenanfang.
	// ziel = id eines eigenen Scrollbereichs (Startseite: "landing"), sonst scrollt das Fenster.
	import { onMount } from 'svelte';

	let { ziel = '', ab = 700 }: { ziel?: string; ab?: number } = $props();
	let zeigen = $state(false);

	function bereich(): HTMLElement | Window {
		return (ziel && document.getElementById(ziel)) || window;
	}

	onMount(() => {
		const b = bereich();
		let rafId = 0;
		const pruefen = () => {
			rafId = 0;
			const y = b instanceof Window ? scrollY : b.scrollTop;
			const sichtbar = b instanceof Window || !b.classList.contains('hidden');
			zeigen = sichtbar && y > ab;
		};
		const lauschen = () => {
			if (!rafId) rafId = requestAnimationFrame(pruefen);
		};
		b.addEventListener('scroll', lauschen, { passive: true });
		lauschen(); // erst im nächsten Bild prüfen – sofortiges Lesen von scrollTop erzwingt das Vermessen der ganzen Seite mitten im Start
		return () => {
			b.removeEventListener('scroll', lauschen);
			if (rafId) cancelAnimationFrame(rafId);
		};
	});

	function hoch() {
		const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
		bereich().scrollTo({ top: 0, behavior: ruhig ? 'auto' : 'smooth' });
		// Tastatur: Fokus an den Seitenanfang, damit Tab dort weitergeht
		const erstes = document.querySelector<HTMLElement>(ziel ? `#${ziel} a, #${ziel} button` : 'a, button');
		erstes?.focus({ preventScroll: true });
	}
</script>

<button type="button" class="nach-oben" class:an={zeigen} onclick={hoch} aria-label="Nach oben" title="Nach oben" tabindex={zeigen ? 0 : -1}>
	<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
</button>

<style>
	.nach-oben {
		position: fixed;
		right: max(18px, env(safe-area-inset-right, 0px));
		bottom: max(18px, env(safe-area-inset-bottom, 0px));
		z-index: 60;
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		border: 1px solid var(--c-line, rgba(0, 0, 0, 0.1));
		border-radius: 50%;
		background: var(--c-surface, #fff);
		color: var(--c-primary, #1f3d32);
		box-shadow: var(--sh-2, 0 6px 20px rgba(0, 0, 0, 0.12));
		cursor: pointer;
		opacity: 0;
		pointer-events: none;
		transform: translateY(12px) scale(0.9);
		transition:
			opacity 0.25s ease,
			transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
			background-color 0.2s ease,
			color 0.2s ease;
	}
	.nach-oben.an {
		opacity: 1;
		pointer-events: auto;
		transform: translateY(0) scale(1);
	}
	@media (hover: hover) {
		.nach-oben.an:hover {
			background: var(--c-primary, #1f3d32);
			color: #fff;
			transform: translateY(-2px);
		}
	}
	.nach-oben:focus-visible {
		outline: 2px solid var(--c-primary, #1f3d32);
		outline-offset: 3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.nach-oben {
			transition: opacity 0.15s linear;
			transform: none !important;
		}
	}
</style>
