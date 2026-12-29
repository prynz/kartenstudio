<script lang="ts">
	// Kartenstudio – Editor-Seite.
	// Das HTML-Gerüst stammt aus dem Prototyp; die Logik liegt in #lib/editor, #lib/karte, #lib/themen, #lib/export.
	import '#lib/design/grundlage.js';
	import '#lib/editor/editor.css';
	import '#lib/startseite.css';
	import '#lib/design/ci.css';
	import '#lib/design/startseite-v2.css';
	import { SORTIMENT, GUTSCHEIN, euro } from '#lib/shop/katalog.js';
	import { BEISPIELE_NEU } from '#lib/beispiele/liste.js';
	import { streifenHTML } from '#lib/beispiele/streifen.js';
	import { LIVE_STILE } from '#lib/karte/live-stile.js';
	import { TOP_ORTE } from '#lib/seo/top-orte.js';
	import { ANLAESSE } from '#lib/themen/anlaesse.js';
	import { app as editorApp } from '#lib/editor/app.js';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { cubicInOut } from 'svelte/easing';
	import { updateHinweis } from '#lib/update.js';
	import { messungStarten } from '#lib/messung.js';
	import { istNeu } from '#lib/editor/modus.js';
	import { startseiteBewegung, gleiten } from '#lib/startseite/bewegung.ts';
	import { resolve, asset } from '$app/paths';
	import { PREISE, FESTPREISE, fmt } from '#lib/shop/preise.js';
	import NavSuche from '#lib/startseite/NavSuche.svelte';
	import NavKonto from '#lib/startseite/NavKonto.svelte';
	import NachOben from '#lib/design/NachOben.svelte';

	// Startseite: Preise „ab …“ aus der Preisliste, Anlässe und Motive zum Antippen
	const P: Record<string, Record<string, number>> = PREISE;
	const F: Record<string, number> = FESTPREISE;
	const ab = (k: string) => fmt(F[k] ?? Math.min(...Object.values(P[k] || { x: 0 })));
	const ANL = [
		['hochzeit', 'Hochzeit', 'Vintage-Look, Herz am Ort des Ja-Worts'],
		['geburt', 'Geburt', 'Sanfter Sandton mit Stern und Widmung'],
		['zuhause', 'Neues Zuhause', 'Euer Haus farbig hervorgehoben'],
		['heimat', 'Heimat', 'Navy-Linien – das Original, schlicht und zeitlos'],
		['urlaub', 'Urlaub', 'Kräftiges Blau mit goldenem Stern'],
		['verein', 'Verein & Firma', 'Schwarz-weiß, Punkt am Vereinsheim']
	];
	const MOTIVE = [
		['bamberg-sterne', 'Sternenhimmel', 'Der echte Himmel über deinem Ort an deinem Datum'],
		['erlangen-koord', 'Koordinaten', 'Große Koordinaten mit deiner Geschichte'],
		['kulmbach-geburt', 'Wortwolke', 'Namen und Daten in Herz, Kreis oder Haus'],
		['bamberg-typo', 'Typografie', 'Der Ortsname in riesigen Buchstaben'],
		['pottenstein-hoehen', 'Höhenlinien', 'Berge und Täler als feine Linien'],
		['lindau-insel', 'Insel & See', 'Land und Wasser als klare Silhouette']
	];
	// Sortiment (neuer Editor): Wandbilder nach shop/katalog.js
	const PROD = [
		['poster', 'Poster', 'Mattes Premium-Papier, A4 bis 70 × 100'],
		['gerahmt', 'Mit Holzrahmen', 'Schwarz, Weiß oder Natur'],
		['leinwand', 'Leinwand', 'Auf Holz-Keilrahmen gespannt'],
		['alu', 'Alu-Dibond', 'Matt, mit Aufhängung'],
		['acryl', 'Acrylglas', 'Brillant, mit Wandhalterung'],
		['download', 'Download', 'Druckdatei sofort']
	];
	const abNeu = (k: string) => euro(Math.min(...Object.values((SORTIMENT as any)[k]?.groessen || { x: 0 }) as number[]));
	// Fächer auf der Startseite: echte Beispiel-Poster (Mitte = 4. Bild)
	// Hero: zwei echte Beispielposter als gestapelte Karten
	// Navigation der Startseite: Schatten nach dem Scrollen, Menü am Handy
	let navUnten = $state(false);
	let navMenue = $state(false);
	// Navigation rechts: Suche (Fenster) und Konto-Menü
	let sucheAuf = $state(false);
	let kontoAuf = $state(false);
	/** Was ein Suchtreffer auslöst – die Suche selbst kennt die Startseite nicht */
	const sucheAktionen = {
		anlass: (k: string) => anlass(k),
		beispiel: (id: string) => beispiel(id),
		sternbild: (id: string) => sternbildStarten(id),
		gutschein: () => gutschein(),
		abschnitt: (sel: string) => zuAbschnitt(sel),
		gestaltenMit: (art: 'himmel' | 'wand' | 'sterne') => gestaltenMit(art),
		stil: (id: string) => {
			(editorApp as any).stilPending = id;
			zurSuche();
		},
		weltweit: (t: string) => {
			const q = document.getElementById('lq') as HTMLInputElement | null;
			gleiten(0);
			if (!q) return;
			q.value = t;
			q.dispatchEvent(new Event('input', { bubbles: true }));
			setTimeout(() => q.focus({ preventScroll: true }), 400);
		}
	};
	// Aufklapp-Felder der Navigation (PC: beim Überfahren, Handy: im Menü als Akkordeon)
	let navDd = $state('');
	let navDdUhr: ReturnType<typeof setTimeout> | undefined;
	const mausPC = () => matchMedia('(hover: hover) and (min-width: 961px)').matches;
	function ddAuf(id: string) {
		if (!mausPC()) return;
		clearTimeout(navDdUhr);
		navDd = id;
	}
	function ddZu() {
		if (!mausPC()) return;
		clearTimeout(navDdUhr);
		navDdUhr = setTimeout(() => (navDd = ''), 180);
	}
	/** Aktion aus der Navigation: Felder + Handy-Menü schließen, dann ausführen */
	function navTu(f: () => void) {
		navDd = '';
		navMenue = false;
		f();
	}
	/** Startet die Suche mit einem Ziel nach dem Laden: 2er-Set mit Sternenhimmel oder eigenes Wandfoto */
	function gestaltenMit(art: 'himmel' | 'wand' | 'sterne' | 'leinwand') {
		(editorApp as any).setPending = art;
		zurSuche();
	}
	// Sternzeichen/Sternbild: braucht keinen Ort – der Editor öffnet direkt (mit Deutschland als Karte im Hintergrund)
	async function sternbildStarten(id: string) {
		(editorApp as any).setPending = 'sternbild:' + id;
		const { pickPlace } = await import('#lib/karte/ortswahl-start.js');
		pickPlace({ type: 'Feature', properties: { name: 'Deutschland', osm_key: 'place', osm_value: 'country', country: 'Deutschland', countrycode: 'DE', extent: [5.87, 55.06, 15.04, 47.27] }, geometry: { type: 'Point', coordinates: [10.45, 51.16] } }, 'Deutschland');
	}
	// Abschnitt „Sternzeichen“: Daten und Zeichnung erst laden, wenn der Abschnitt in die Nähe kommt
	let sbMod: typeof import('#lib/themen/sternbild.js') | null = $state(null);
	let sbAlle = $state(false);
	let sbFarbe: 'nacht' | 'gold' | 'wald' | 'creme' = $state('nacht');
	// Posterfarben (wie HIMMEL_FARBEN in themen/sternbild.js): Name, Papier, Schrift
	const SB_FARBEN = { nacht: ['Nachtblau', '#141b2d', '#f3efe6'], gold: ['Gold', '#10151f', '#e9cf8f'], wald: ['Waldgrün', '#1f3d32', '#f6f2ec'], creme: ['Creme', '#f6f2ec', '#1f3d32'] } as const;
	const SB_ZEICHEN = [
		['Ari', 'Widder', '21.3. – 20.4.'],
		['Tau', 'Stier', '21.4. – 20.5.'],
		['Gem', 'Zwillinge', '21.5. – 21.6.'],
		['Cnc', 'Krebs', '22.6. – 22.7.'],
		['Leo', 'Löwe', '23.7. – 23.8.'],
		['Vir', 'Jungfrau', '24.8. – 23.9.'],
		['Lib', 'Waage', '24.9. – 23.10.'],
		['Sco', 'Skorpion', '24.10. – 22.11.'],
		['Sgr', 'Schütze', '23.11. – 21.12.'],
		['Cap', 'Steinbock', '22.12. – 20.1.'],
		['Aqr', 'Wassermann', '21.1. – 19.2.'],
		['Psc', 'Fische', '20.2. – 20.3.']
	];
	function sternbilderLaden(el: HTMLElement) {
		const io = new IntersectionObserver(
			(e) => {
				if (!e.some((x) => x.isIntersecting)) return;
				io.disconnect();
				import('#lib/themen/sternbild.js').then(async (m) => {
					await m.ladeSternbilder();
					sbMod = m;
				});
			},
			{ rootMargin: '600px 0px' }
		);
		io.observe(el);
		return { destroy: () => io.disconnect() };
	}
	// Anlässe: für wen? (Filter über den Anlass-Knöpfen)
	const FUER = [
		['', 'Alle'],
		['paar', 'Partner/in'],
		['familie', 'Familie'],
		['freunde', 'Freunde'],
		['selbst', 'Für mich'],
		['firma', 'Firma & Verein']
	] as const;
	let anlFuer = $state('');
	const ANL_LISTE = Object.entries(ANLAESSE as Record<string, any>).map(([k, a]) => ({ k, name: a.name as string, desc: (a.neu?.desc || a.desc) as string, icon: a.icon as string }));
	function anlassFuer(f: string) {
		anlFuer = f;
		navTu(() => zuAbschnitt('.lp-anlass'));
	}
	// Saison-Band über der Navigation: je Jahreszeit ein Anlass, wegklickbar (gemerkt je Saison und Jahr)
	type Saison = { id: string; von: string; bis: string; text: string; mehr: string; knopf: string; aktion: string };
	const SAISONS: Saison[] = [
		{ id: 'valentin', von: '01-20', bis: '02-14', text: 'Valentinstag', mehr: 'Euer Ort mit Herz – dort, wo alles begann.', knopf: 'Idee ansehen', aktion: 'anlass:liebe' },
		{ id: 'muttertag', von: '04-20', bis: '05-12', text: 'Muttertag', mehr: 'Mamas Lieblingsort als Poster.', knopf: 'Idee ansehen', aktion: 'anlass:heimat' },
		{ id: 'hochzeit', von: '05-13', bis: '09-15', text: 'Hochzeitssaison', mehr: 'Das Geschenk mit Bedeutung: der Ort eurer Hochzeit.', knopf: 'Idee ansehen', aktion: 'anlass:hochzeit' },
		{ id: 'weihnachten', von: '11-10', bis: '12-24', text: 'Last-Minute-Geschenk', mehr: 'Gutschein sofort als Karte zum Ausdrucken.', knopf: 'Gutschein ansehen', aktion: 'gutschein' }
	];
	const SAISON_KEY = 'kartenstudio.saison.v1';
	let saison = $state<Saison | null>(null);
	function saisonFinden(d = new Date()) {
		const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return SAISONS.find((x) => x.von <= md && md <= x.bis) || null;
	}
	const saisonSchluessel = (x: Saison) => `${x.id}-${new Date().getFullYear()}`;
	function saisonZu() {
		if (saison)
			try {
				localStorage.setItem(SAISON_KEY, saisonSchluessel(saison));
			} catch {}
		saison = null;
	}
	function saisonLos() {
		const a = saison?.aktion || '';
		if (a === 'gutschein') gutschein();
		else if (a.startsWith('anlass:')) anlass(a.slice(7));
	}
	// Welche Größe passt? Poster in echter Größe über Sofa oder Sideboard (Wand 340 × 230 cm)
	const GROESSEN = [
		['a4', 'A4', 21, 29.7],
		['30x40', '30 × 40', 30, 40],
		['40x50', '40 × 50', 40, 50],
		['50x70', '50 × 70', 50, 70],
		['70x100', '70 × 100', 70, 100]
	] as const;
	const MOEBEL = { sofa: { name: 'Sofa', b: 210, h: 84 }, sideboard: { name: 'Sideboard', b: 160, h: 76 } } as const;
	let grK = $state<string>('50x70');
	let grMoebel = $state<'sofa' | 'sideboard'>('sofa');
	const grG = $derived(GROESSEN.find((x) => x[0] === grK) || GROESSEN[3]);
	const grAnteil = $derived(Math.round((grG[2] / MOEBEL[grMoebel].b) * 100));
	const grHinweis = $derived(
		grAnteil < 30
			? 'Wirkt über dem Möbel eher klein – schön als Teil einer Bildergruppe oder auf einem Regal.'
			: grAnteil <= 70
				? 'Passt gut: Bilder wirken über Möbeln am ruhigsten, wenn sie etwa ein Drittel bis zwei Drittel so breit sind.'
				: 'Großer Auftritt – ein echtes Statement. Lass rechts und links etwas Wand frei.'
	);
	// Werbe-Fenster (Geschenkidee): erscheint einmal nach kurzer Zeit, dann 14 Tage Ruhe
	let aktionAuf = $state(false);
	let aktionOrt = $state('');
	let aktionEl: HTMLElement | null = $state(null);
	let aktionVorher: HTMLElement | null = null;
	const AKTION_KEY = 'kartenstudio.aktion.v1';
	const AKTION_PAUSE = 14 * 864e5;
	let heroTitel = $state('');
	// Hero: Poster im Foto beschriftet sich mit dem Ort, den man ins Suchfeld tippt.
	// Ohne Eingabe Platzhalter; Koordinaten + Region kommen live vom ersten Suchvorschlag (Ereignis „ks-vorschlag“ aus suche.js).
	let heroTreffer = $state<{ q: string; lat: number; lon: number; region: string; f: any } | null>(null);
	/** 49.72, 'N','S' → „49°43′ N“ */
	const gradMin = (w: number, plus: string, minus: string) => {
		const a = Math.abs(w);
		let g = Math.floor(a);
		let m = Math.round((a - g) * 60);
		if (m === 60) (g++, (m = 0));
		return `${g}°${String(m).padStart(2, '0')}′ ${w < 0 ? minus : plus}`;
	};
	const heroPoster = $derived.by(() => {
		const t = heroTitel.trim();
		const tr = heroTreffer && t && t.toLowerCase().startsWith(heroTreffer.q.toLowerCase()) ? heroTreffer : null;
		// leeres Eingabefeld → die gerade gezeigte Schaufenster-Stadt
		if (!t && schau) return { titel: schau.name.toUpperCase(), sub: schau.sub, koord: `${gradMin(schau.lat, 'N', 'S')}  ${gradMin(schau.lon, 'O', 'W')}`, widmung: schau.widmung };
		return {
			titel: t ? t.toUpperCase().slice(0, 34) : 'DEINE STADT',
			sub: tr ? tr.region : 'Deine Region',
			koord: tr ? `${gradMin(tr.lat, 'N', 'S')}  ${gradMin(tr.lon, 'O', 'W')}` : '00°00′ N  00°00′ O',
			widmung: 'Mein Lieblingsort'
		};
	});
	function heroTippen(e: Event) {
		heroTitel = (e.currentTarget as HTMLInputElement).value;
		if (heroTitel.trim()) return void schauPause();
		// Eingabe gelöscht → Karte blendet weich aus, danach zeichnet sich die nächste Schaufenster-Stadt
		heroTreffer = null;
		designNr = -1;
		karteWeg();
		schauWeiter(700);
	}
	function heroVorschlag(e: Event) {
		const d = (e as CustomEvent).detail;
		if (d?.feld !== 'lq' || !d.f?.geometry?.coordinates || !heroTitel.trim()) return;
		// Liste ist schon schlau sortiert (suche.js → ordnen): erster Treffer = was gemeint ist
		const f = d.f;
		const [lon, lat] = f.geometry.coordinates;
		const p = f.properties || {};
		const name = String(p.name || '').toLowerCase();
		const region =
			[p.county, p.state, p.country]
				.map((x) => String(x || '').replace(/^(Landkreis|Kreis|Lkr\.?|Region|Bezirk)\s+/i, '').trim())
				.find((x) => x && x.toLowerCase() !== name) || '';
		heroTreffer = { q: d.q, lat, lon, region, f };
		clearTimeout(karteUhr);
		karteUhr = window.setTimeout(() => karteLaden(f), 420);
	}
	// Echte Karte des Orts zeichnet sich ins Poster (hero-karte.ts). Mehrere Lagen → alte blendet aus.
	type Lage = { id: number; svg: string; vb: string; bild?: string; ganz?: boolean; weg?: boolean; look: string; vars: string; marker: string; form: string; art: string; maske?: string; skizze?: string; nach?: number; weit?: boolean; text?: { titel: string; sub: string; koord: string; widmung: string } };
	let heroKarten = $state<Lage[]>([]);
	let heroLaedt = $state(false);
	let karteUhr = 0;
	let karteNr = 0;
	/** fortlaufende Kennung der Lagen (getrennt von karteNr, das laufende Ladevorgänge ungültig macht) */
	let lageId = 0;
	let karteSchluessel = '';
	const reinesFoto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	// Übergang zwischen den Postern im Hero: Standard „galerie“ (ruhiges Überblenden wie in einer Bildergalerie);
	// zum Vergleich per Link ?uebergang=pinsel / blende / druck / tinte
	type Uebergang = 'feder' | 'pinsel' | 'tinte' | 'blende' | 'druck' | 'galerie';
	function uebergang(): Uebergang {
		const w = new URLSearchParams(location.search).get('uebergang');
		return w === 'druck' || w === 'tinte' || w === 'blende' || w === 'pinsel' ? w : 'galerie';
	}
	/** Lage ausblenden – Tinten-Karten lösen sich in Flecken auf (neue Maske), andere blenden aus */
	function aufloesen(x: Lage, m: any): Lage {
		if (x.weg) return x;
		return x.art === 'tinte' ? { ...x, weg: true, maske: m.tinteUrl(m.tinteAus()) } : { ...x, weg: true };
	}
	/** Karte holen und als neue Lage einblenden; gibt false zurück, wenn inzwischen etwas anderes gewünscht ist */
	async function karteZeigen(schl: string, holen: (m: any, art: Uebergang, nach: number, voll: boolean) => Promise<{ svg: string; vb: string; weit: boolean; maske?: string; skizze?: string; bild?: string; ganz?: boolean }>, art: { look: string; marker: string; form: string; art: Uebergang; text?: Lage['text'] }, gilt: () => boolean) {
		if (schl === karteSchluessel) return true;
		karteSchluessel = schl;
		const nr = ++karteNr;
		heroLaedt = true;
		try {
			const m = await import('#lib/startseite/hero-karte.ts');
			// Tinte: die alte Karte löst sich erst in Flecken auf, dann wächst die neue auf
			const nach = art.art === 'tinte' && heroKarten.some((x) => !x.weg) ? 0.9 : 0;
			const k = await holen(m, art.art, nach, !art.form);
			if (nr !== karteNr || !gilt()) return false;
			const { look } = await import('#lib/startseite/hero-schaufenster.ts');
			const l = look(art.look);
			// Neue Lage zuerst einhängen; die alte geht erst, wenn die neue gemalt ist (großes SVG braucht einen Moment –
			// sonst blendet die alte schon aus, bevor die neue zu sehen ist → kurz leeres Papier)
			lageEinhaengen(m, { id: 0, svg: k.svg, vb: k.vb, bild: k.bild, ganz: k.ganz, look: l.id, vars: l.vars, marker: k.weit && art.marker === 'herz' ? '' : art.marker, form: art.form, art: art.art, maske: k.maske || '', skizze: k.skizze || '', nach, weit: k.weit, text: art.text });
			return true;
		} catch (e) {
			karteSchluessel = '';
			return false;
		} finally {
			if (nr === karteNr) heroLaedt = false;
		}
	}
	/** Neue Lage einhängen; die alten gehen erst, wenn die neue gemalt ist (großes SVG braucht einen Moment –
	 * sonst blendet die alte schon aus, bevor die neue zu sehen ist → kurz leeres Papier) */
	function lageEinhaengen(m: any, neu: Lage) {
		const id = ++lageId;
		requestAnimationFrame(() => requestAnimationFrame(() => (heroKarten = heroKarten.map((x) => (x.id < id ? aufloesen(x, m) : x)))));
		heroKarten = [...heroKarten, { ...neu, id, weg: false }];
		setTimeout(() => (heroKarten = heroKarten.filter((x) => !x.weg || x.id > id)), 1800);
	}
	/** Eingetippter Ort: gleicher Ausschnitt wie gleich im Editor, im Design des gerade gezeigten Beispiels */
	async function karteLaden(f: any) {
		const [lon, lat] = f.geometry.coordinates;
		const p = f.properties || {};
		const { trefferArt } = await import('#lib/karte/ausschnitt.js');
		const art = trefferArt(p);
		const schl = `${p.osm_id || ''}${lon.toFixed(4)},${lat.toFixed(4)},${art}`;
		const { SCHAUFENSTER } = await import('#lib/startseite/hero-schaufenster.ts');
		if (designNr < 0) designNr = Math.max(0, schauNr);
		const d = SCHAUFENSTER[designNr];
		const ok = await karteZeigen(schl, (m, a, n, v) => m.heroKarteHg(m.ausschnittFuer(p, lon, lat), a, n, v), { look: d.stil, marker: art === 'land' || art === 'gebiet' ? '' : d.marker, form: d.form, art: uebergang() }, () => !!heroTitel.trim());
		if (ok) galerieNeu();
	}
	function karteWeg() {
		clearTimeout(karteUhr);
		karteNr++;
		karteSchluessel = '';
		heroLaedt = false;
		import('#lib/startseite/hero-karte.ts').then((m) => {
			heroKarten = heroKarten.map((x) => aufloesen(x, m));
			setTimeout(() => (heroKarten = heroKarten.filter((x) => !x.weg)), 1800);
		});
	}
	const aktLook = $derived(heroKarten.findLast((x) => !x.weg)?.look || 'poster');
	/** Name des Kartenstils der gerade gezeigten Lage (für das Schild) */
	const aktStilName = $derived(LIVE_STILE.find((x: any) => x.id === aktLook)?.name || 'Klassisch');
	/** Schild beim eingetippten Ort: Name vom Suchtreffer (schön geschrieben), sonst die Eingabe */
	const tippName = $derived.by(() => {
		const t = heroTitel.trim();
		const tr = heroTreffer && t && t.toLowerCase().startsWith(heroTreffer.q.toLowerCase()) ? heroTreffer : null;
		return { name: String(tr?.f?.properties?.name || t), sub: tr?.region || '' };
	});
	// Schaufenster: ohne Eingabe wechseln beliebte Städte durch – jede in einem anderen Stil, mal mit Herz, Pin oder ohne
	let schau = $state<import('#lib/startseite/hero-schaufenster.ts').Schaufenster | null>(null);
	let schauNr = $state(-1);
	/** zuletzt angeforderte Stadt (beim schnellen Weiterklicken schon weiter als schauNr) */
	let schauZiel = -1;
	/** Zähler je gezeigter Stadt → Fortschrittsbalken startet neu */
	let schauRunde = $state(0);
	let schauAuto = $state(false);
	let schauLaedt = $state(false);
	let schauUhr = 0;
	let fotoSichtbar = $state(true);
	const schauStil = $derived(schau ? LIVE_STILE.find((x: any) => x.id === schau!.stil)?.name || 'Klassisch' : '');
	function schauPause() {
		clearTimeout(schauUhr);
	}
	function schauWeiter(ms: number) {
		clearTimeout(schauUhr);
		if ((navigator as any).connection?.saveData) return;
		schauUhr = window.setTimeout(() => schauGehe(1), ms);
	}
	/**
	 * Galerie: nächste/vorige Beispiel-Stadt zeigen (rel = +1/−1) oder direkt eine (ziel).
	 * Weiter geht es automatisch, wenn der Fortschrittsbalken voll ist (animationend) – bei
	 * „Bewegung reduzieren“ nie von selbst, nur per Knopf.
	 */
	async function schauGehe(rel = 1, ziel?: number) {
		if (heroTitel.trim()) return;
		const vonHand = ziel !== undefined || rel !== 1;
		// nicht im Bild oder Tab im Hintergrund → später nochmal schauen (spart Daten)
		if (ziel === undefined && (!fotoSichtbar || document.hidden)) return schauWeiter(1500);
		clearTimeout(schauUhr);
		const { SCHAUFENSTER } = await import('#lib/startseite/hero-schaufenster.ts');
		const L = SCHAUFENSTER.length;
		const nr = ziel ?? (((schauZiel + rel) % L) + L) % L;
		if (nr === schauNr && schau) return;
		schauZiel = nr;
		schauLaedt = true;
		const s = SCHAUFENSTER[nr];
		// Beispielstädte = fertige Bilder (tests/heroschaufenster-bilder.mjs): Überblenden läuft auf der Grafikkarte,
		// das große Karten-SVG musste der Browser bei jedem Bild neu malen (Laufband stockte). Nur andere Auftritte
		// (?uebergang=pinsel …) zeichnen die Karte weiter live.
		const art = uebergang();
		// Einträge mit `poster` = ganzes Poster aus dem Editor (deckt das Papier, Schrift steckt im Bild)
		const ganz = !!s.poster;
		const ok = await karteZeigen('schau' + nr, art === 'galerie' || ganz ? () => schauBild(nr, ganz) : (m, a, n, v) => m.heroKarteHg(m.ausschnittUm(s.lon, s.lat, s.m), a, n, v), { look: s.stil, marker: s.marker, form: s.form, art: ganz ? 'galerie' : art, text: ganz ? undefined : { titel: s.name.toUpperCase(), sub: s.sub, koord: `${gradMin(s.lat, 'N', 'S')}  ${gradMin(s.lon, 'O', 'W')}`, widmung: s.widmung } }, () => !heroTitel.trim() && schauZiel === nr);
		if (heroTitel.trim() || schauZiel !== nr) return;
		schauLaedt = false;
		if (ok) {
			schauNr = nr;
			schau = s;
			galerieNeu();
		} else {
			schauZiel = schauNr;
			if (!vonHand) schauWeiter(4000);
		}
	}
	const SCHAU_SIZES = '(max-width: 860px) 58vw, 30vw';
	// Startseiten-Bilder in zwei Größen: der Browser nimmt je nach Platz die kleine (≈ 80 KB) oder große Fassung (≈ 300 KB)
	const zweiGr = (p: string) => {
		const w = p.includes('poster-n-') ? 450 : 500;
		return `${asset(p.replace('.webp', `-${w}.webp`) as any)} ${w}w, ${asset(p as any)} ${w * 2}w`;
	};
	const KLEIN = '(max-width: 960px) 40vw, 220px';
	const MITTEL = '(max-width: 960px) 70vw, 32vw';
	const schauSrcset = (nr: number) => `${asset(`startseite/schau-${nr}-700.webp` as any)} 700w, ${asset(`startseite/schau-${nr}-1200.webp` as any)} 1200w`;
	/** Beispielbild vorladen und entschlüsseln, bevor es eingeblendet wird (sonst blendet ein leeres Bild über) */
	async function schauBild(nr: number, ganz = false) {
		const img = new Image();
		img.sizes = SCHAU_SIZES;
		img.srcset = schauSrcset(nr);
		await img.decode();
		return { svg: '', vb: '', weit: false, bild: schauSrcset(nr), ganz };
	}
	/** „Dieses Poster gestalten“: Editor mit der gezeigten Stadt und ihrem Kartenstil öffnen */
	async function schauGestalten() {
		const s = schau;
		if (!s) return;
		if (s.stil !== 'poster') (editorApp as any).stilPending = s.stil;
		const { pickPlace } = await import('#lib/karte/ortswahl-start.js');
		pickPlace({ type: 'Feature', properties: { name: s.name, osm_key: 'place', osm_value: 'city', country: s.sub }, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } }, s.name);
	}
	// Eingetippter Ort: das Galerie-Schild blättert durch die Designs der Beispiele – der Ort bleibt.
	// Kein neues Laden: dieselbe Karte als neue Lage in anderem Stil/Form/Markierung, weich überblendet.
	let designNr = $state(-1);
	async function designGehe(rel = 1, ziel?: number) {
		const t = heroTitel.trim();
		const akt = heroKarten.findLast((x) => !x.weg);
		if (!t || !akt || akt.bild) return; // Beispielbild: der eingetippte Ort lädt noch
		const { SCHAUFENSTER, look } = await import('#lib/startseite/hero-schaufenster.ts');
		const m = await import('#lib/startseite/hero-karte.ts');
		if (heroTitel.trim() !== t) return;
		const L = SCHAUFENSTER.length;
		designNr = ziel ?? (((Math.max(0, designNr) + rel) % L) + L) % L;
		const d = SCHAUFENSTER[designNr];
		const l = look(d.stil);
		const basis = heroKarten.findLast((x) => !x.weg) || akt;
		lageEinhaengen(m, { ...basis, look: l.id, vars: l.vars, form: d.form, marker: basis.weit ? '' : d.marker, art: uebergang() === 'galerie' ? 'galerie' : 'blende', maske: '', nach: 0 });
		galerieNeu();
	}
	/** Fortschrittsbalken neu starten (nach jedem gezeigten Beispiel/Design) */
	function galerieNeu() {
		schauAuto = !reinesFoto() && !(navigator as any).connection?.saveData;
		schauRunde++;
	}
	/** Pfeile/Striche/Balken: ohne Eingabe Beispiel-Städte, mit Eingabe Designs für den eigenen Ort */
	const tippModus = $derived(!!heroTitel.trim());
	const galerieNr = $derived(tippModus ? designNr : schauNr);
	function galerieGehe(rel: number, ziel?: number) {
		if (tippModus) designGehe(rel, ziel);
		else schauGehe(rel, ziel);
	}
	/** Fortschrittsbalken pausiert, solange man mit der Galerie beschäftigt ist */
	let schauHalt = $state(false);
	let schauFokus = $state(false); // nur Tastatur-Fokus hält an – nach einem Klick bleibt der Knopf fokussiert
	/** „Poster gestalten“ mit gefundenem Ort → direkt in den Editor, gleicher Ausschnitt, gerade gezeigter Stil */
	async function heroGestalten(e: MouseEvent) {
		if (!(e.target as HTMLElement).closest('#lgo') || !trefferPasst()) return;
		e.stopPropagation(); // sofort – sonst startet zusätzlich die normale Suche
		ortGestalten();
	}
	const trefferPasst = () => {
		const t = heroTitel.trim();
		return !!(heroTreffer?.f && t && t.toLowerCase().startsWith(heroTreffer.q.toLowerCase()));
	};
	/** Editor mit dem eingetippten Ort im gerade gezeigten Stil öffnen; false = noch kein passender Treffer */
	async function ortGestalten() {
		const tr = heroTreffer;
		const t = heroTitel.trim();
		if (!tr || !trefferPasst()) return false;
		document.getElementById('lresults')?.classList.add('hidden');
		if (aktLook !== 'poster') (editorApp as any).stilPending = aktLook;
		const { pickPlace } = await import('#lib/karte/ortswahl-start.js');
		pickPlace(tr.f, t);
		return true;
	}
	// Lange Ortsnamen: Titel so verkleinern, dass er aufs Papier passt (gemessen, nicht geschätzt)
	let heroDruck: HTMLElement | undefined = $state();
	function titelPassen() {
		const foto = heroDruck?.parentElement;
		if (!heroDruck || !foto) return;
		for (const b of heroDruck.querySelectorAll('b')) {
			b.style.setProperty('--k', '1');
			const w = b.offsetWidth;
			if (w) b.style.setProperty('--k', String(Math.max(0.28, Math.min(1, (foto.clientWidth * 0.265) / w))));
		}
	}
	$effect(() => {
		heroPoster.titel;
		heroKarten.length;
		heroDruck;
		queueMicrotask(titelPassen);
	});
	const LAUFBAND = ['Jeder Ort der Welt', `${LIVE_STILE.length} Kartenstile`, 'Vorschau an deiner Wand', 'Druck bis 300 dpi', 'Herz, Route & Widmung', 'Rahmen, Alu oder Acryl', 'Druckdatei sofort'];
	// Karussell „Beliebte Designs“
	let fortschritt = $state(0.2);
	function streifenFortschritt(e: Event) {
		const el = e.currentTarget as HTMLElement;
		const max = el.scrollWidth - el.clientWidth;
		fortschritt = max > 0 ? Math.max(0.12, (el.scrollLeft + el.clientWidth) / el.scrollWidth) : 1;
	}
	function blaettern(r: number) {
		const el = document.getElementById('bspStrip');
		if (el) el.scrollBy({ left: r * el.clientWidth * 0.8, behavior: 'smooth' });
	}
	// „Für deine Wand“: ein Abschnitt mit Reitern (früher vier Abschnitte)
	const WAND_REITER = [
		['material', 'Material'],
		['groesse', 'Welche Größe?'],
		['wand', 'An deiner Wand']
	] as const;
	let wandReiter = $state<'material' | 'groesse' | 'wand'>('material');
	/** Pfeiltasten wechseln zwischen den Reitern (wie bei echten Tabs) */
	function reiterTaste(e: KeyboardEvent) {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		const knoepfe = [...(e.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLButtonElement>('[role=tab]')].filter((b) => b.offsetParent);
		const i = knoepfe.indexOf(e.currentTarget as HTMLButtonElement);
		const n = knoepfe[(i + (e.key === 'ArrowRight' ? 1 : -1) + knoepfe.length) % knoepfe.length];
		n?.click();
		n?.focus();
		e.preventDefault();
	}
	const FAECHER = ['n-passau-blau', 'n-garmisch-wald', 'n-forchheim-hochzeit', 'n-nuernberg-gold', 'n-siegritz-navy', 'n-regensburg-schwarz', 'n-pottenstein-vintage']
		.map((id) => BEISPIELE_NEU.find((b) => b.id === id))
		.filter((b): b is (typeof BEISPIELE_NEU)[number] => !!b);
	const PICON: Record<string, string> = {
		poster: '<rect x="9" y="5" width="22" height="30" rx="1.5"/>',
		gerahmt: '<rect x="7" y="3" width="26" height="34" rx="2" stroke-width="3.2"/><rect x="12" y="9" width="16" height="22"/>',
		leinwand: '<path d="M8 6h22v28H8z"/><path d="M30 6l3 3v28l-3-3M8 34l3 3h22"/>',
		alu: '<rect x="8" y="5" width="24" height="30" rx="1"/><path d="M11 8h18v24" stroke-opacity=".45"/>',
		acryl: '<rect x="8" y="5" width="24" height="30" rx="2.5"/><path d="M12 10l6-3M12 16l12-6" stroke-opacity=".5"/>',
		download: '<path d="M20 6v18M13 17l7 7 7-7"/><path d="M8 28v6h24v-6"/>',
		shirt: '<path d="M14 5c2 3 10 3 12 0l8 4 4 9-6 3-1-2v17H9V19l-1 2-6-3 4-9z"/>',
		tasse: '<path d="M7 8h20v22c0 3-3 5-10 5S7 33 7 30z"/><path d="M27 13c7-1 7 11 0 10"/>'
	};
	// „So einfach geht's“: aufklappende Schritt-Karten (wechseln von selbst, solange sichtbar)
	let howAktiv = $state(0);
	let howSicht = $state(false);
	// Stil-Szene: Karte + Papier- und Schriftfarbe direkt aus dem jeweiligen Stil
	const STIL_RUNDE = ['stadtplan', 'navy', 'vintage', 'nachtgold'].map((id) => {
		const st = LIVE_STILE.find((x) => x.id === id) as any;
		return { id, name: st?.name || id, papier: st?.farben?.bg || '#ffffff', tinte: st?.farben?.haupt || '#1b1b1b' };
	});
	/** Zu einem Abschnitt der Startseite gleiten */
	// Alte Sprungziele zeigen auf den passenden Reiter bzw. Abschnitt
	const ZIEL: Record<string, [string, 'material' | 'groesse' | 'wand' | null]> = {
		'#lpGroesse': ['#lpProdukte', 'groesse'],
		'#lpWand': ['#lpProdukte', 'wand'],
		'#lpLeinwand': ['#lpProdukte', 'material'],
		'#lpProdukte': ['#lpProdukte', 'material'],
		'.lp-orte': ['.lp-foot-orte', null]
	};
	function zuAbschnitt(sel: string) {
		const z = ZIEL[sel];
		if (z) {
			if (z[1]) wandReiter = z[1];
			sel = z[0];
		}
		const el = document.querySelector<HTMLElement>(sel);
		if (el) gleiten(el, -16);
	}
	// Wand-Szene: drei echte Produkte, maßstäblich zueinander, Preise aus dem Katalog
	const preisVon = (k: string, g: string) => euro((SORTIMENT as any)[k]?.groessen?.[g] ?? 0);
	// Wand-Szene: EIN Rahmen verwandelt sich – Rahmenfarbe, Größe, Kartenstil und Preis im selben Takt
	const WAND = [
		{ art: 'natur', stil: 'vintage', b: 30, h: 40, c1: ['Rahmen', 'Holz · Natur'], c2: ['Passepartout', 'optional'], preis: preisVon('gerahmt', '30x40') },
		{ art: 'schwarz', stil: 'stadtplan', b: 50, h: 70, c1: ['Rahmen', 'Holz · Schwarz'], c2: ['Passepartout', 'optional'], preis: preisVon('gerahmt', '50x70') },
		{ art: 'weiss', stil: 'navy', b: 40, h: 50, c1: ['Rahmen', 'Holz · Weiß'], c2: ['Passepartout', 'optional'], preis: preisVon('gerahmt', '40x50') },
		{ art: 'alu', stil: 'stadtplan', b: 40, h: 50, c1: ['Alu-Dibond', 'matt, rahmenlos'], c2: ['Aufhängung', 'inklusive'], preis: preisVon('alu', '40x50') },
		{ art: 'acryl', stil: 'nachtgold', b: 30, h: 40, c1: ['Acrylglas', 'brillant'], c2: ['Wandhalterung', 'inklusive'], preis: preisVon('acryl', '30x40') }
	].map((w) => ({ ...w, ...STIL_RUNDE.find((x) => x.id === w.stil), id: w.art }));
	/** Hauptknopf in einer offenen Karte: Welle vom Klickpunkt, Feder-Effekt, Pfeil fliegt – dann die Aktion */
	function losKlick(e: MouseEvent, los: () => void) {
		const b = e.currentTarget as HTMLElement;
		const r = b.getBoundingClientRect();
		const tastatur = !e.detail;
		b.style.setProperty('--rx', `${tastatur ? r.width / 2 : e.clientX - r.left}px`);
		b.style.setProperty('--ry', `${tastatur ? r.height / 2 : e.clientY - r.top}px`);
		b.classList.remove('klick');
		void b.offsetWidth; // Animation neu starten
		b.classList.add('klick');
		setTimeout(() => b.classList.remove('klick'), 750);
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) los();
		else setTimeout(los, 300);
	}
	const SCHRITTE = [
		{ id: 'suche', titel: 'Ort eintippen', text: 'Dorf, Stadt, Adresse oder ein ganzes Land – dein Poster steht in Sekunden.', los_text: 'Ort suchen', los: () => zurSuche() },
		{ id: 'stil', titel: 'Stil wählen', text: `${LIVE_STILE.length} Kartenstile, dazu Herz-Markierung, Route und Widmung.`, los_text: 'Beispiele ansehen', los: () => zuAbschnitt('#lpDesigns') },
		{ id: 'wand', titel: 'An der Wand ansehen', text: 'Maßstäblich im Raum – als Poster, im Rahmen, auf Alu oder Acryl. Auch auf deinem eigenen Wandfoto.', los_text: 'Beispiel öffnen', los: () => beispiel('n-siegritz-navy') },
		{ id: 'kasse', titel: 'Bestellen', text: 'Als Druckdatei sofort herunterladen – oder als Wandbild bestellen, sobald Druck und Versand starten.', los_text: 'Preise ansehen', los: () => zuAbschnitt('#lpProdukte') }
	];
	// Szenen zum Mitmachen: Stil-Kreise (02), Material-Punkte (03) und der Umschalter (04) steuern die
	// laufende Animation. Alle Animationen einer Szene teilen einen Takt (CSS, gleiche Dauer) – wir
	// springen per Web Animations API an die passende Stelle und halten dort an, solange die Maus darauf ist.
	const TAKT: Record<string, number> = { stil: 10000, wand: 20000, kasse: 13000 };
	const EASE = 'cubic-bezier(.2,.8,.2,1)';
	const taktAnis = (sz: Element, d: number) =>
		sz.getAnimations({ subtree: true }).filter((a) => {
			const t = a.effect?.getTiming();
			return t?.duration === d && t.iterations === Infinity && a instanceof CSSAnimation;
		});
	/** Alle Takt-Animationen auf Zeitpunkt t (ms im Takt) setzen; der Vorlauf deckt jede Verzögerung ab */
	function taktZeit(anis: Animation[], t: number, d: number, halten: boolean) {
		for (const a of anis) {
			if (halten) a.pause();
			else if (a.playState === 'paused') a.play();
			a.currentTime = 4 * d + t;
		}
	}
	const wandDip = new WeakMap<Element, { ziel: number }>();
	let szUhr: ReturnType<typeof setTimeout> | undefined;
	function szeneWahl(e: PointerEvent, id: string) {
		const el = (e.target as Element).closest<HTMLElement>('[data-wahl]');
		const sz = e.currentTarget as HTMLElement;
		const d = TAKT[id];
		if (!el || !d || !sz.closest('.lp-how-k.on')) return;
		const n = Number(el.dataset.wahl);
		const anis = taktAnis(sz, d);
		if (!anis.length) return; // „Bewegung reduzieren“: nichts zu steuern
		clearTimeout(szUhr);
		// Finger: Auswahl kurz halten, dann läuft die Szene von dort weiter
		if (e.pointerType !== 'mouse') szUhr = setTimeout(() => taktAnis(sz, d).forEach((a) => a.play()), 3500);
		for (const x of sz.querySelectorAll('[data-wahl].gewaehlt')) x.classList.remove('gewaehlt');
		if (id === 'stil') {
			// sichtbare Ebene merken, springen, dann weich überblenden statt hart umschalten
			const eb = [...sz.querySelectorAll<HTMLElement>('.sz-ebene')];
			let k = -1;
			for (let m = eb.length - 1; m >= 0; m--) if (+getComputedStyle(eb[m]).opacity > 0.5) { k = m; break; }
			taktZeit(anis, n * 2500 + 1550, d, true);
			el.classList.add('gewaehlt');
			const o = { duration: 420, easing: EASE };
			if (k > n) eb[k].animate([{ opacity: 1 }, { opacity: 0 }], o);
			else if (k >= 0 && k < n) {
				eb[n].animate([{ opacity: 0 }, { opacity: 1 }], o);
				eb[k].animate([{ opacity: 1 }, { opacity: 1 }], o);
			}
		} else if (id === 'wand') {
			el.classList.add('gewaehlt');
			if (sz.dataset.gezeigt === String(n) && anis[0].playState === 'paused') return;
			sz.dataset.gezeigt = String(n);
			// Bühne kurz aus- und wieder einblenden, dazwischen auf die gewählte Ausführung springen
			const b = sz.querySelector<HTMLElement>('.sz-buehne');
			if (!b) return;
			const lauf = wandDip.get(b);
			if (lauf) { lauf.ziel = n; return; }
			const st = { ziel: n };
			wandDip.set(b, st);
			const aus = b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
			aus.onfinish = () => {
				taktZeit(taktAnis(sz, d), st.ziel * 4000 + 2000, d, true);
				aus.cancel();
				b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: EASE });
				wandDip.delete(b);
			};
		} else if (id === 'kasse') {
			// zum anderen Weg wechseln: alte Phase ausblenden, Takt kurz vor den Wechsel stellen – Umschalter
			// und Hintergrund gleiten dann von selbst hinüber
			const t = (Number(anis[0].currentTime) || 0) % d;
			const jetzt = t < 0.48 * d ? 0 : 1;
			if (jetzt === n) return;
			const raus = sz.querySelector<HTMLElement>(jetzt ? '.sz-ph-wand' : '.sz-ph-dl');
			const f = raus?.animate([{ opacity: getComputedStyle(raus).opacity }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
			taktZeit(anis, (n ? 0.46 : 0.96) * d, d, false);
			setTimeout(() => f?.cancel(), 700);
		}
	}
	/** Maus verlässt die Auswahl: Szene läuft ab der gewählten Stelle weiter */
	function szeneFrei(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		const gr = (e.target as Element).closest('[data-gruppe]');
		if (!gr || gr.contains(e.relatedTarget as Node)) return;
		const sz = e.currentTarget as HTMLElement;
		delete sz.dataset.gezeigt;
		for (const x of sz.querySelectorAll('[data-wahl].gewaehlt')) x.classList.remove('gewaehlt');
		for (const a of sz.getAnimations({ subtree: true })) if (a.playState === 'paused' && a instanceof CSSAnimation) a.play();
	}
	/** Tipp/Klick auf eine Auswahl in der Szene löst nicht die Karten-Aktion aus */
	const szeneTipp = (e: MouseEvent, id: string) => !!TAKT[id] && !!(e.target as Element).closest('[data-wahl]');
	/** Überfahren mit der Maus öffnet die Karte (nur am PC mit breiter Ansicht) */
	function howHover(i: number) {
		if (matchMedia('(hover: hover) and (min-width: 961px)').matches) howAktiv = i;
	}
	/** Meldet, ob ein Element im Bild ist */
	function sichtbar(el: HTMLElement, melde: (v: boolean) => void) {
		const io = new IntersectionObserver(([e]) => melde(e.isIntersecting), { threshold: 0.35 });
		io.observe(el);
		return { destroy: () => io.disconnect() };
	}
	/** Navigation: zu einem Abschnitt (Menü am Handy schließt dabei) */
	function navZu(sel: string) {
		navMenue = false;
		zuAbschnitt(sel);
	}
	/** Darf das Werbe-Fenster jetzt erscheinen? Nur auf der Startseite und wenn niemand gerade etwas tut */
	function aktionPasst() {
		const land = document.getElementById('landing');
		const q = document.getElementById('lq') as HTMLInputElement | null;
		if (!land || land.classList.contains('hidden') || document.hidden) return false;
		if (location.hash.length > 1 || navMenue || sucheAuf || kontoAuf) return false;
		if (q && (q.value.trim() || document.activeElement === q)) return false;
		if (document.querySelector('#lresults:not(.hidden), .korb-ov:not([hidden]), #chat[aria-hidden="false"]')) return false;
		return true;
	}
	function aktionZeigen() {
		aktionVorher = document.activeElement as HTMLElement | null;
		aktionAuf = true;
		try {
			localStorage.setItem(AKTION_KEY, String(Date.now()));
		} catch (e) {}
		setTimeout(() => aktionEl?.focus({ preventScroll: true }), 30);
	}
	function aktionZu() {
		if (!aktionAuf) return;
		aktionAuf = false;
		aktionVorher?.focus?.({ preventScroll: true });
	}
	/** Suche aus dem Fenster: Ort oben ins Suchfeld übernehmen, Vorschläge zeigen */
	function aktionSuchen(e: SubmitEvent) {
		e.preventDefault();
		const q = document.getElementById('lq') as HTMLInputElement | null;
		const t = aktionOrt.trim();
		aktionAuf = false;
		gleiten(0);
		if (!q) return;
		q.value = t;
		q.dispatchEvent(new Event('input', { bubbles: true }));
		setTimeout(() => q.focus({ preventScroll: true }), 400);
	}
	/** Tastatur im Fenster: Esc schließt, Tab bleibt im Fenster */
	function aktionTaste(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			aktionZu();
		} else if (e.key === 'Tab' && aktionEl) {
			const f = [...aktionEl.querySelectorAll<HTMLElement>('button, input, a[href]')].filter((x) => x.offsetParent);
			if (!f.length) return;
			const erst = f[0], letzt = f[f.length - 1];
			if (e.shiftKey && document.activeElement === erst) (e.preventDefault(), letzt.focus());
			else if (!e.shiftKey && document.activeElement === letzt) (e.preventDefault(), erst.focus());
		}
	}
	/** Zur Suche oben springen */
	function zurSuche() {
		gleiten(0);
		setTimeout(() => document.getElementById('lq')?.focus({ preventScroll: true }), 350);
	}
	/** Anlass vormerken (wie die Knöpfe oben) und zur Suche */
	function anlass(k: string) {
		const b = document.querySelector<HTMLButtonElement>(`.occ-landing button[data-k="${k}"]`);
		if (b && !b.classList.contains('on')) b.click();
		zurSuche();
	}
	/** Gutschein-Dialog öffnen (wartet kurz, falls der Editor/Shop gerade erst lädt) */
	function gutschein(n = 0) {
		const w = window as any;
		if (w.__gutschein) w.__gutschein();
		else if (n < 60) setTimeout(() => gutschein(n + 1), 150);
	}
	/** Ein Beispiel aus der Galerie öffnen (wartet kurz, falls der Editor gerade erst lädt) */
	function beispiel(id: string, n = 0) {
		const b = document.querySelector<HTMLButtonElement>(`#bspStrip [data-id="${id}"]`);
		if (b) b.click();
		else if (n < 40) setTimeout(() => beispiel(id, n + 1), 150);
	}

	/**
	 * Den Editor erst laden, wenn er gebraucht wird – die Startseite ist so schneller bedienbar.
	 * Auslöser: erste Bedienung (Tippen, Klicken, Tastatur), Beispiel-Streifen kommt in Sicht,
	 * Link mit Entwurf/Ort, gespeicherter Entwurf (für „Weiter mit …“) – spätestens kurz nach dem Laden.
	 */
	onMount(() => {
		updateHinweis();
		// Kunden-Feedback (Lasche am Rand, „Stelle zeigen“, seltene Nachfrage) – klein, unabhängig vom Editor
		import('#lib/hinweis/hinweis.js').then((m) => m.initHinweis());
		const s0 = saisonFinden();
		try {
			if (s0 && localStorage.getItem(SAISON_KEY) !== saisonSchluessel(s0)) saison = s0;
		} catch {
			saison = s0;
		}
		const ddWeg = (e: Event) => {
			if (navDd && !(e.target as HTMLElement)?.closest?.('.lp-dd')) navDd = '';
		};
		const ddEsc = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && navDd) navDd = '';
			// Suche: Strg/⌘ + K oder „/“ (nicht beim Tippen), nur auf der Startseite
			const t = e.target as HTMLElement;
			const tippt = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
			if (((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !tippt)) && !document.getElementById('landing')?.classList.contains('hidden')) {
				e.preventDefault();
				navMenue = false;
				kontoAuf = false;
				sucheAuf = true;
			}
		};
		document.addEventListener('pointerdown', ddWeg);
		document.addEventListener('keydown', ddEsc);
		messungStarten();
		addEventListener('ks-vorschlag', heroVorschlag);
		// Schaufenster nur, solange das Foto zu sehen ist
		const fotoEl = document.querySelector('.lp-h4-foto');
		const beob = fotoEl && 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => (fotoSichtbar = e.isIntersecting)) : null;
		if (fotoEl) beob?.observe(fotoEl);
		if (!navigator.webdriver) schauWeiter(600);
		document.fonts?.ready.then(titelPassen);
		const landingEl = document.getElementById('landing');
		const bewegungAus = landingEl ? startseiteBewegung(landingEl) : () => {};
		const navScroll = () => (navUnten = (landingEl?.scrollTop || 0) > 8);
		landingEl?.addEventListener('scroll', navScroll, { passive: true });
		// Werbe-Fenster: nach 14 s, sonst später erneut versuchen (höchstens ~1 Min.); nicht in automatischen Tests
		(window as any).__aktion = aktionZeigen;
		let aktionUhr: ReturnType<typeof setTimeout> | undefined;
		let aktionVersuche = 0;
		const aktionPruefen = () => {
			if (aktionPasst()) return aktionZeigen();
			if (++aktionVersuche < 10) aktionUhr = setTimeout(aktionPruefen, 5000);
		};
		try {
			const zuletzt = +(localStorage.getItem(AKTION_KEY) || 0);
			if (!navigator.webdriver && Date.now() - zuletzt > AKTION_PAUSE) aktionUhr = setTimeout(aktionPruefen, 14000);
		} catch (e) {}
		// Neuer Editor (Standard) oder alter Editor (…/#alt)
		document.body.classList.toggle('neu', istNeu());
		let bereit = false;
		let laedt: Promise<void> | null = null;
		let warteKlick: HTMLElement | null = null;
		// Beispiel-Streifen sofort zeichnen – braucht keinen Editor-Code (alter Editor: macht das die Galerie)
		const streifen = document.getElementById('bspStrip');
		if (streifen && istNeu() && !streifen.childElementCount) streifen.innerHTML = streifenHTML();
		// Editor erst laden, wenn jemand etwas will: Taste, Fokus (z. B. Suchfeld) oder Antippen eines Bedienelements.
		// NICHT beim bloßen Scrollen/Wischen – das Laden blockiert das Handy sonst mitten im Scrollen.
		const EREIGNISSE = ['keydown'];
		const BEDIEN = 'button, a, input, select, textarea, label, summary, [role="button"], [tabindex]:not([tabindex="-1"])';
		const zeiger = (e: Event) => {
			const t = e.target as Element | null;
			if (t && t !== document.body && t.closest && t.closest(BEDIEN)) los();
		};
		const los = () =>
			(laedt ||= import('#lib/editor/start.js').then(({ start }) => {
				start();
				bereit = true;
				(window as any).__ksBereit = true;
				EREIGNISSE.forEach((e) => removeEventListener(e, los, true));
				removeEventListener('pointerdown', zeiger, true);
				removeEventListener('focusin', zeiger, true);
				removeEventListener('click', klick, true);
				// schon getippt, bevor der Editor da war → Vorschläge jetzt zeigen
				const q = document.getElementById('lq') as HTMLInputElement | null;
				if (q && q.value.trim()) q.dispatchEvent(new Event('input'));
				// Klick, der vor dem Laden kam, nachholen
				if (warteKlick) setTimeout(() => warteKlick?.click(), 0);
			}));
		// Klicks auf Knöpfe der Startseite, bevor der Editor da ist: merken und danach ausführen
		const klick = (e: MouseEvent) => {
			if (bereit) return;
			const t = e.target as HTMLElement;
			const el = t.closest('#landing button:not([data-sofort]), #resumeBtn') as HTMLElement | null;
			if (!el || t.closest('a[href]')) return;
			e.preventDefault();
			e.stopPropagation();
			warteKlick = el;
			los();
		};
		addEventListener('click', klick, true);
		EREIGNISSE.forEach((e) => addEventListener(e, los, { capture: true, passive: true }));
		addEventListener('pointerdown', zeiger, { capture: true, passive: true });
		// Fokus nur auf Bedienelementen (die Seite setzt beim Start selbst den Fokus auf <body>)
		addEventListener('focusin', zeiger, { capture: true, passive: true });
		let entwurf = false;
		try {
			entwurf = !!localStorage.getItem('kartenstudio.entwurf.v1');
		} catch (e) {}
		if (location.hash.length > 1 || entwurf) los();
		else {
			// Vorab laden nur, wo es nicht stört: am PC (Maus) im Leerlauf nach dem Laden; in automatischen Tests wie bisher.
			// Am Handy/Tablet erst bei Bedarf – sonst blockiert das Auswerten des Editor-Codes das Scrollen.
			const pc = matchMedia('(hover: hover) and (pointer: fine)').matches;
			if (pc || navigator.webdriver) {
				const leerlauf = (f: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 200));
				const spaeter = () => setTimeout(() => leerlauf(los), navigator.webdriver ? 1500 : 2500);
				if (document.readyState === 'complete') spaeter();
				else addEventListener('load', spaeter, { once: true });
			}
		}
		return () => {
			bewegungAus();
			clearTimeout(aktionUhr);
			landingEl?.removeEventListener('scroll', navScroll);
			removeEventListener('ks-vorschlag', heroVorschlag);
			beob?.disconnect();
			schauPause();
			EREIGNISSE.forEach((e) => removeEventListener(e, los, true));
			removeEventListener('pointerdown', zeiger, true);
			removeEventListener('focusin', zeiger, true);
			removeEventListener('click', klick, true);
		};
	});
</script>

<svelte:head>
	<title>Kartenstudio – deine Heimat als Poster</title>
	<meta name="description" content="Deine Heimat als Kartenposter, Shirt oder Tasse – Ort eintippen, Poster steht sofort. Über 25 Designs, Sternenhimmel, Wortwolke, Koordinaten." />
	<meta name="theme-color" content="#f6f2ec" />
</svelte:head>

<header>
<button type="button" class="brand" id="hdrStart" title="Zur Startseite" aria-label="Kartenstudio – zur Startseite"><div class="logo"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.6"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5"/><path d="M1.5 10.5 6 7l3 2.5 5.5-4"/></svg></div>Kartenstudio<small>Beta</small></button>
<div class="hsp"></div>
<button class="ibtn mp-btn" type="button" data-meine data-nur-neu title="Meine Poster: Entwürfe und Bestellungen" aria-label="Meine Poster"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="11" height="14" rx="1.5"/><path d="M8 20.5h10.5a1.5 1.5 0 0 0 1.5-1.5V7.5"/></svg><span>Meine Poster</span></button>
<button class="ibtn chat-btn" id="chatBtn" aria-controls="chat" aria-expanded="false" title="Fragen? Hilfe-Chat öffnen"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5"/><circle cx="12" cy="16.3" r=".6" fill="currentColor"/></svg><span>Hilfe</span></button>
<span id="hdrEdit" class="hidden hdr-edit">
<button type="button" class="hdr-projekt" id="hdrProjekt" title="Ort ändern"><span class="hdr-sl">/</span><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21c-3.9-4-7-7.6-7-11.2a7 7 0 0 1 14 0C19 13.4 15.9 17 12 21z"/><circle cx="12" cy="9.8" r="2.6"/></svg><b id="hdrOrt">Mein Ort</b></button>
<span class="hdr-mitte">
<button class="ibtn" id="undo" title="Rückgängig (Strg+Z)" aria-label="Rückgängig"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a4.5 4.5 0 0 1 0 9h-3"/></svg></button><button class="ibtn" id="redo" title="Wiederholen (Strg+Y)" aria-label="Wiederholen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 4.5-4.5L15 5"/><path d="M19.5 9.5H9a4.5 4.5 0 0 0 0 9h3"/></svg></button>
<span class="gesp" id="gespeichert" aria-live="polite"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>Gespeichert</span></span>
</span>
<span class="hdr-rechts">
<button class="btn primary hdr-fertig" id="hdrFertig" type="button">Fertig</button>
<button class="btn primary hdr-dl" id="dlBtn"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg><span>Herunterladen</span></button>
</span>
</span>
<div class="pop hidden" id="dlPop">
<h4>Design herunterladen</h4>
<div class="lab" style="margin-top:0">Format</div>
<div class="seg" id="dlFmt"><button data-f="png" class="on">PNG</button><button data-f="svg">SVG</button><button data-f="pdfv">PDF Vektor</button><button data-f="pdf">PDF Bild</button></div>
<div id="dlSizeRow"><div class="lab">Breite</div>
<select class="inp" id="pngW" style="width:100%"><option value="2400">2400 px · Web & kleine Drucke</option><option value="3600" selected>3600 px · 30 cm bei 300 dpi</option><option value="4800">4800 px · 40 cm bei 300 dpi</option></select></div>
<button class="btn accent" id="dlGo" style="width:100%;margin-top:14px;justify-content:center">Datei erstellen</button>
<div class="hint" id="msg2" style="margin-top:8px;min-height:16px"></div>
</div>
</header>
<div class="app">
<aside id="side" class="nodata">
<div class="sheet-grip" id="sheetGrip" role="slider" aria-label="Einstellungen größer oder kleiner ziehen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" tabindex="0"></div>
<!-- Geführter Ablauf (Assistent): immer nur ein Schritt sichtbar -->
<div class="wiz" id="wiz">
<nav class="wz-steps" id="wzSteps" aria-label="Werkzeuge">
<span class="wz-ind" id="wzInd" aria-hidden="true"></span>
<button data-step="ort" data-tip="Ort" data-key="1" aria-label="Ort"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21c-3.9-4-7-7.6-7-11.2a7 7 0 0 1 14 0C19 13.4 15.9 17 12 21z"/><circle cx="12" cy="9.8" r="2.6"/></svg><span>Ort</span></button>
<button data-step="stil" data-tip="Stil" data-key="2" aria-label="Stil"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.1 0 1.7-.8 1.7-1.7 0-1.3-1-1.7-1-2.8 0-.9.8-1.6 1.7-1.6h2.1a4 4 0 0 0 4-4c0-3.8-3.8-6.9-8.5-6.9z"/><circle cx="7.6" cy="11.4" r="1" fill="currentColor"/><circle cx="10.2" cy="7.6" r="1" fill="currentColor"/><circle cx="14.6" cy="7.6" r="1" fill="currentColor"/></svg><span>Stil</span></button>
<button data-step="design" data-tip="Design" data-key="3" aria-label="Design"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M4.5 14.5h15M9.5 17.5h5"/></svg><span>Design</span></button>
<button data-step="text" data-tip="Text" data-key="4" aria-label="Text"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 7.5V5h13v2.5M12 5v14M9.5 19h5"/></svg><span>Text</span></button>
<button data-step="extras" data-tip="Extras" data-key="5" aria-label="Extras"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 4l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6z"/><path d="M17.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg><span>Extras</span></button>
<i class="wz-trenn" aria-hidden="true"></i>
<button data-step="fertig" class="wz-fertig" data-tip="Fertig" data-key="6" aria-label="Fertig"><svg class="wz-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26" class="wz-ring-bg"/><circle cx="28" cy="28" r="26" class="wz-ring-fg" id="wzRing" pathLength="100" stroke-dasharray="0 100"/></svg><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg><span>Fertig</span></button>
<div class="wz-unten">
<button type="button" class="wz-rail" data-bsp-open data-tip="Beispiele" aria-label="Beispiele ansehen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.8"/></svg></button>
<button type="button" class="wz-rail" data-adv-open data-tip="Alle Einstellungen" aria-label="Alle Einstellungen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg></button>
<button type="button" class="wz-rail" id="railTour" data-tip="Rundgang" aria-label="Rundgang starten"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg></button>
<button type="button" class="wz-rail" id="railHilfe" data-tip="Hilfe" aria-label="Hilfe-Chat öffnen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.4a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.4v.4"/><circle cx="12" cy="16.6" r=".4" fill="currentColor"/></svg></button>
</div>
</nav>
<div class="wz-panes">
<div class="wz-kopf" id="wzKopf"><div><small id="wzKopfNr">Schritt 1 von 6</small><h2 id="wzKopfT">Ort</h2><p id="wzKopfD"></p></div><button type="button" class="wz-zu" id="wzZu" aria-label="Einstellungen schließen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button></div>
<section class="wz-pane" data-step="ort">
<h3>Welcher Ort?</h3>
<div class="wz-place"><div class="pin">⌖</div><div><b id="wzPlace">–</b><span id="wzPlaceInfo"></span></div></div>
<div class="search wz-search"><input id="wq" type="search" placeholder="Anderen Ort suchen …" autocomplete="off" enterkeyhint="search"><button class="btn primary" id="wgo">Suchen</button><div class="results hidden" id="wresults"></div></div>
<button type="button" class="lp-geo" id="wgeo"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>Mein Standort</button>
</section>
<section class="wz-pane" data-step="ausschnitt">
<h3>Ausschnitt</h3>
<div class="oa-box">
<div class="oa-seg" id="wzUmfang" role="group" aria-label="Wie viel vom Ort?"><button type="button" data-z="kern"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 3"/></svg>Ortskern</button><button type="button" data-z="ort"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>Ganzer Ort</button><button type="button" data-z="weit"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>Mit Umgebung</button></div>
<div class="oa-zoom"><button type="button" class="oa-rund" id="wzZOut" aria-label="Herauszoomen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12h12"/></svg></button><input type="range" id="wzZoomR" min="0" max="100" value="0" aria-label="Zoom"><button type="button" class="oa-rund" id="wzZIn" aria-label="Hineinzoomen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button><button type="button" class="oa-rund" id="wzReset" aria-label="Ausschnitt zurücksetzen" title="Zurücksetzen"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg></button></div>
<p class="oa-tipp"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4.6 15a1.5 1.5 0 0 1 2.4-1.8L9 15"/></svg><span><b>Karte im Poster ziehen</b> · zoomen mit Mausrad oder zwei Fingern</span></p>
</div>
<div class="oa-akt">
<button type="button" id="wzPick"><span class="oa-ic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg></span><b>Auf der Landkarte wählen</b><small>Ausschnitt genau festlegen</small></button>
<button type="button" id="wzWider"><span class="oa-ic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/></svg></span><b>Größere Gegend laden</b><small>Inseln, Seen, Regionen bis 40 km</small></button>
</div>
<div id="oaDetails">
<div class="lab">Kartendetails</div>
<div class="oa-seg oa-seg-3" id="wzZeig" role="group" aria-label="Was zeigt die Karte?"><button type="button" data-zg="alle"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17 21 7M8 21 13 3"/><rect x="14" y="13" width="5" height="5" rx=".8" fill="currentColor" stroke="none"/><rect x="4" y="5" width="4" height="4" rx=".8" fill="currentColor" stroke="none"/></svg>Straßen &amp; Gebäude</button><button type="button" data-zg="strassen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17 21 7M8 21 13 3"/></svg>Nur Straßen</button><button type="button" data-zg="haeuser"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="5" height="5" rx=".8"/><rect x="14" y="4" width="6" height="4" rx=".8"/><rect x="13" y="12" width="6" height="7" rx=".8"/><rect x="4" y="14" width="5" height="5" rx=".8"/></svg>Nur Gebäude</button></div>
<div class="oa-linien" data-nur-neu><div class="oa-sub">Linienstärke</div><div class="oa-seg oa-seg-3" id="wzLinien" role="radiogroup" aria-label="Linienstärke"><button type="button" role="radio" aria-checked="false" data-ln="fein"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" stroke-width="1"/></svg>Fein</button><button type="button" role="radio" aria-checked="true" data-ln="normal"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" stroke-width="2"/></svg>Normal</button><button type="button" role="radio" aria-checked="false" data-ln="kraeftig"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" stroke-width="3.4"/></svg>Kräftig</button></div><p class="oa-hinweis">Drei druckgeprüfte Stufen – auch „Fein“ bleibt im Druck sichtbar.</p></div>
<label class="tog wz-tog oa-tog"><input type="checkbox" id="wzOrtsnamen"><span>Ortsnamen anzeigen <small id="wzOrtsnamenInfo"></small></span></label>
</div>
<div class="lab" id="wzFormatLab"><span data-nur-alt>Ausrichtung</span><span data-nur-neu>Format &amp; Größe</span></div>
<div class="oa-seg oa-seg-3" id="wzAusr" role="group" aria-label="Ausrichtung"><button type="button" data-o="hoch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3.5" width="10" height="17" rx="1.5"/></svg>Hochformat</button><button type="button" data-o="quadrat"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="1.5"/></svg>Quadrat</button><button type="button" data-o="quer"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="17" height="10" rx="1.5"/></svg>Querformat</button></div>
<div class="wz-chips wz-sizes oa-groessen" data-sizes data-nur-neu aria-label="Druckgröße in cm"></div>
<p class="wz-hint oa-format-info" data-nur-neu>Das Format bestimmt den Kartenausschnitt – deshalb wählst du es hier. Material und Rahmen kommen am Schluss.</p>
<p class="wz-hint hidden" id="wzAusrInfo">Diese Form hat ein festes Seitenverhältnis.</p>

<div class="lab" data-nur-alt>Besondere Karten</div>
<div class="oa-feat" id="rtFeat">
<div class="oa-feat-kopf"><span class="oa-ic oa-rt"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg></span><div><b>Route &amp; Wanderung</b><small>Deine Tour als Linie auf dem Poster – Wanderung, Lauf, Radtour oder Roadtrip.</small></div></div>
<div class="oa-feat-knoepfe"><button type="button" class="btn primary" id="routeBtn">GPS-Datei laden</button><button type="button" class="btn" id="routeDraw"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z"/></svg>Selbst zeichnen</button></div>
<input type="file" id="routeFile" hidden>
<div class="rt hidden" id="routeBox"><div class="rt-info" id="routeInfo"></div>
<div class="oa-feat-knoepfe"><button type="button" class="btn" id="routeEdit"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z"/></svg>Strecke bearbeiten</button><button type="button" class="btn" id="routeFit"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>Karte anpassen</button></div>
<div class="lab lab-klein">Farbe</div>
<div class="mk-sw" id="routeCol"></div>
<div class="row"><span class="k">Linienstärke</span><input type="range" id="routeW" min="2" max="18" step="1"></div>
<div class="oa-seg flach" id="routeStil" role="group" aria-label="Linienart"><button type="button" data-s="voll">Durchgezogen</button><button type="button" data-s="strich">Gestrichelt</button><button type="button" data-s="punkt">Gepunktet</button></div>
<label class="tog wz-tog"><input type="checkbox" id="routeEnds"><span>Start &amp; Ziel markieren</span></label>
<button type="button" class="wz-link" id="routeRm">Route entfernen</button></div>
<details class="oa-wie"><summary>Woher bekomme ich eine GPS-Datei?</summary>
<ul><li><b>Komoot:</b> Tour öffnen → Menü „…“ → GPX herunterladen</li><li><b>Strava:</b> Aktivität am Computer öffnen → „…“ → GPX exportieren</li><li><b>Garmin Connect:</b> Aktivität → Zahnrad → Als GPX exportieren</li><li><b>Apple Watch:</b> mit einer Export-App (z. B. HealthFit) als GPX sichern</li></ul>
<p>Passende Dateien: <b>.gpx</b>, .kml, .tcx, .geojson. Am Computer kannst du die Datei auch einfach aufs Poster ziehen. Keine Datei? Zeichne die Strecke selbst: Tippe Start und Ziel auf der Karte an – die Linie folgt automatisch den Straßen und Wegen dazwischen. Für Stellen ohne Weg (Wiese, See) auf „Gerade Linie“ umschalten.</p></details>
</div>
<div class="oa-feat" id="moFeat">
<div class="oa-feat-kopf"><span class="oa-ic oa-mo"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="9" r="4"/><circle cx="17" cy="9" r="4"/><circle cx="12" cy="17" r="4"/></svg></span><div><b>Mehrere Orte</b><small>Kennengelernt, geheiratet, zuhause – bis zu 4 Orte auf einem Poster.</small></div><label class="oa-schalter" title="Mehrere Orte ein/aus"><input type="checkbox" id="multiOn" aria-label="Mehrere Orte"><i></i></label></div>
<div class="mo hidden" id="multiBox">
<div class="oa-seg" id="multiForm" role="group" aria-label="Anordnung"><button type="button" data-f="kreis"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="12" r="3.5"/><circle cx="17" cy="12" r="3.5"/></svg>Kreise (bis 3)</button><button type="button" data-f="raster"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>Raster (bis 4)</button></div>
<div id="multiList"></div>
<div class="search wz-search" id="multiAdd"><input id="mq" type="search" placeholder="Weiteren Ort hinzufügen" autocomplete="off" enterkeyhint="search"><button class="btn primary" id="mgo">Suchen</button><div class="results hidden" id="mresults"></div></div>
<p class="wz-hint">Unter jeden Ort passt eine kurze Zeile, z. B. ein Datum.</p>
</div>
</div>
</section>
<section class="wz-pane" data-step="stil">
<div class="wz-head"><h3>Stil</h3><button type="button" class="wz-dice wz-bsp" data-bsp-open><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="6" rx="1.5"/><rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="12.5" width="7" height="8" rx="1.5"/></svg>Beispiele</button><button type="button" class="wz-dice" data-dice><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg>Überrasch mich</button></div>
<div class="neu-stil" id="nsBox">
<div class="lab">Motiv</div>
<div class="ns-motiv" id="nsMotiv" role="radiogroup" aria-label="Motiv des Posters">
<button type="button" role="radio" aria-checked="false" data-motiv="karte"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/></svg><span>Stadt&shy;karte</span></button>
<button type="button" role="radio" aria-checked="false" data-motiv="sterne"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8 9.5l3.5 1.5 4-2M11.5 11l-1 4.5"/></svg><span>Sternen&shy;himmel</span></button>
<button type="button" role="radio" aria-checked="false" data-motiv="sternbild"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5 9 13l4.5 1.5L19.5 7"/><circle cx="4.5" cy="16.5" r="1.4" fill="currentColor"/><circle cx="9" cy="13" r="1.4" fill="currentColor"/><circle cx="13.5" cy="14.5" r="1.4" fill="currentColor"/><circle cx="19.5" cy="7" r="1.8" fill="currentColor"/></svg><span>Stern&shy;zeichen</span></button>
</div>
<div class="ns-teil" data-fuer="sterne">
<div class="lab">Dein Moment</div>
<p class="ns-satz">Der Himmel über deinem Ort – genau so, wie er an diesem Tag aussah.</p>
<div class="ns-zeit"><label>Datum<input type="date" id="nsDatum"></label><label>Uhrzeit<input type="time" id="nsZeit" step="60"></label></div>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsLinien"><span>Sternbild-Linien<small>Verbindet die Sterne zu Sternbildern</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsNamen"><span>Namen der Sternbilder<small>Kleine Beschriftung, z. B. ORION</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsMilch"><span>Milchstraße<small>Zarter Schleier quer über den Himmel</small></span></label>
</div>
<div class="ns-teil" data-fuer="sternbild">
<div class="lab">Sternzeichen</div>
<p class="ns-satz">Die zwölf Tierkreiszeichen in ihrer echten Form am Himmel.</p>
<div class="ns-sb" id="nsZeichen" role="radiogroup" aria-label="Sternzeichen"></div>
<div class="lab">Weitere Sternbilder</div>
<div class="ns-sb" id="nsBilder" role="radiogroup" aria-label="Weitere Sternbilder"></div>
<label class="tog wz-tog fx-tog" id="nsSymbolBox"><input type="checkbox" id="nsSymbol"><span>Symbol<small>Das Tierkreiszeichen als feines Monogramm unter dem Sternbild</small></span></label>
<label class="tog wz-tog fx-tog" id="nsEigenBox"><input type="checkbox" id="nsEigen"><span>Eigenschaften<small>Drei typische Wesenszüge als Zeile auf dem Poster</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsKreis"><span>Kreis<small>Feiner Ring um das Sternbild</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsFern"><span>Hintergrundsterne<small>Die schwächeren Sterne drumherum</small></span></label>
</div>
<div class="ns-teil" data-fuer="sterne sternbild">
<div class="lab">Farben</div>
<div class="ns-farben" id="nsFarben" role="radiogroup" aria-label="Farben"></div>
<div data-folie-teil><div class="lab">Glanzfolie</div>
<div class="fo-box" data-folie-box></div></div>
</div>
<div class="ns-teil" data-fuer="karte">
<div class="lab">Gezeichnet</div>
<p class="ns-satz">Linienkarten in abgestimmten Farben – Papier und Schrift passen sich an.</p>
<div class="wz-kat ns-kat" id="nsKat" role="tablist" aria-label="Kategorien der Kartenstile"></div>
<div class="ns-gez" id="nsGez" role="radiogroup" aria-label="Gezeichnete Kartenstile"></div>
<div class="lab">Landkarte</div>
<p class="ns-satz">Fertige Karten mit allen Details – wie gedruckt oder aus der Luft.</p>
<div class="wz-cards ns-cards" id="nsLand" role="radiogroup" aria-label="Landkarten-Stile"></div>
<div class="lab">Extras</div>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="nsHoehen"><span>Höhenlinien<small>Berge und Täler als feine Linien – schön bei Wander- und Bergorten</small></span></label>
</div>
</div>
<div class="fav-box" id="favBox" hidden><div class="lab">Deine Favoriten <i id="favN"></i><button type="button" class="wz-link fav-cmp" id="favCmp" hidden>Vergleichen ›</button></div><div class="fav-grid" id="favGrid"></div></div>
<div class="lab">Art des Posters</div>
<div class="tabs2 wz-mode wz-mode3" id="wzMode"><button data-m="art">Gezeichnet</button><button data-m="std">Landkarte</button><button data-m="sterne">Sternenhimmel</button><button data-m="koord">Koordinaten</button><button data-m="wolke">Wortwolke</button></div>
<div class="lab wz-farblab" id="wzFarbLab">Farbstil</div>
<div class="wz-kat" id="wzStilKat" role="tablist" aria-label="Gruppen der Farbstile"></div>
<div class="wz-cards kurz" id="wzStyles"></div>
<div class="wz-cards wz-bases hidden" id="wzBases"></div>
<div class="wz-koord hidden" id="wzKoord">
<p class="wz-hint">Große Koordinaten, der Ortsname und dein eigener Text – ganz ohne Karte. Den Ortsnamen änderst du im Schritt „Text“.</p>
<label class="wz-field"><span>Dein Text <i>optional</i></span><textarea id="koordText" class="inp" rows="5" maxlength="600" placeholder="Eine kleine Geschichte zu diesem Ort …"></textarea></label>
<div class="lab">Ausrichtung</div>
<div class="wz-chips" id="koordAlign"><button type="button" data-a="links">Linksbündig</button><button type="button" data-a="mitte">Zentriert</button></div>
</div>
<div class="wz-wolke hidden" id="wzWolke">
<p class="wz-hint">Namen, Daten und Wörter füllen eine Form. Wichtige Wörter mit <b>*</b> markieren – sie werden groß.</p>
<label class="wz-field"><span>Wörter (mit Komma getrennt)</span><textarea id="wolkeText" class="inp" rows="4" maxlength="800" placeholder="Emil*, 11.02.2025*, Mama, Papa, Liebe …"></textarea></label>
<div class="lab">Form</div>
<div class="wz-chips" id="wolkeForm"></div>
<label class="tog wz-tog"><input type="checkbox" id="wolkeSchrift"><span>Schreibschrift untermischen</span></label>
</div>
<div class="wz-sky hidden" id="wzSky">
<p class="wz-hint">So stand der Himmel über <b id="skyPlace">deinem Ort</b> – aus echten Sterndaten berechnet.</p>
<div class="wz-row2"><label class="wz-field"><span>Datum</span><input id="skyDate" class="inp" type="date"></label>
<label class="wz-field"><span>Uhrzeit</span><input id="skyTime" class="inp" type="time" step="300"></label></div>
<div class="lab">Himmelsfarbe</div>
<div class="mk-sw" id="skyThemes"></div>
<div class="lab">Anzeigen</div>
<label class="tog wz-tog"><input type="checkbox" id="skyLines"><span>Sternbilder verbinden</span></label>
<label class="tog wz-tog"><input type="checkbox" id="skyNames"><span>Namen der Sternbilder</span></label>
<label class="tog wz-tog"><input type="checkbox" id="skyMw"><span>Milchstraße</span></label>
<label class="tog wz-tog"><input type="checkbox" id="skyGrid"><span>Gitternetz &amp; Himmelsrichtungen</span></label>
<label class="tog wz-tog"><input type="checkbox" id="skyReal"><span>Echte Sternfarben</span></label>
</div>
</section>
<section class="wz-pane" data-step="design">
<h3>Design</h3>
<div class="wz-kat" id="wzDesignKat" role="tablist" aria-label="Gruppen der Designs"></div>
<div class="wz-cards wz-designs kurz" id="wzDesigns"></div>
<div class="hidden" id="wzFokus"><div class="lab">Fokus anpassen</div>
<div class="wz-sublab">Form</div><div class="wz-chips" id="wzFokusForm"><button type="button" data-v="fleck">Fleck</button><button type="button" data-v="kreis">Kreis</button><button type="button" data-v="herz">Herz</button><button type="button" data-v="raute">Raute</button></div>
<div class="wz-sublab">Farbe</div><div class="wz-chips wz-farben" id="wzFokusFarben"><button type="button" data-c="" title="Wie der Stil">Stil</button><button type="button" data-c="#cf2e2e" style="--c:#cf2e2e" aria-label="Rot"></button><button type="button" data-c="#262c3a" style="--c:#262c3a" aria-label="Navy"></button><button type="button" data-c="#d8a93b" style="--c:#d8a93b" aria-label="Gold"></button><button type="button" data-c="#2440d8" style="--c:#2440d8" aria-label="Blau"></button><button type="button" data-c="#2f8f5b" style="--c:#2f8f5b" aria-label="Grün"></button><button type="button" data-c="#f08aa8" style="--c:#f08aa8" aria-label="Rosa"></button><label class="wz-eigen" title="Eigene Farbe"><input type="color" id="wzFokusEigen" aria-label="Eigene Farbe für den Fokus"></label></div>
<div class="row wz-kipp"><span class="k">Größe</span><input type="range" id="wzFokusGr" min="0.12" max="0.5" step="0.01" aria-label="Größe des Fokus"></div>
<div class="row wz-kipp"><span class="k">Waagrecht</span><input type="range" id="wzFokusX" min="0.1" max="0.9" step="0.01" aria-label="Fokus nach links oder rechts"></div>
<div class="row wz-kipp"><span class="k">Senkrecht</span><input type="range" id="wzFokusY" min="0.1" max="0.9" step="0.01" aria-label="Fokus nach oben oder unten"></div>
</div>
<div class="hidden" id="wzForm"><div class="lab">Eigene Form</div>
<div class="wz-form"><svg id="wzFormBild" viewBox="0 0 100 100" aria-hidden="true"></svg><div><label class="btn primary wz-hoch"><input type="file" id="wzFormDatei" accept="image/*" hidden>Bild hochladen</label><button type="button" class="wz-link hidden" id="wzFormWeg">Wieder Buchstabe</button></div></div>
<p class="wz-hint">Am besten eine <b>Silhouette</b>, ein Logo oder ein <b>freigestelltes Foto</b> (durchsichtiger Hintergrund). Tipp iPhone: In „Fotos“ das Motiv lange gedrückt halten → „Teilen“ → „Bild sichern“ – dann ist der Hintergrund schon weg.</p>
<div class="hidden" id="wzFormBildOpt"><label class="tog wz-tog"><input type="checkbox" id="wzFormUm"><span>Umkehren (Hintergrund wird zur Form)</span></label>
<div class="row wz-kipp" id="wzFormSchwRow"><span class="k">Schwelle</span><input type="range" id="wzFormSchw" min="10" max="245" step="1" aria-label="Hell/Dunkel-Schwelle"></div></div>
<div class="wz-sublab">… oder ein Buchstabe, eine Zahl</div><div class="wz-zeile"><input id="wzFormText" class="inp" type="text" maxlength="6" autocomplete="off" placeholder="z. B. B, ♥ oder 25"><button type="button" class="btn" id="wzFormTextGo">Übernehmen</button></div>
</div>
<div class="hidden" id="wzTypo"><div class="lab">Typografie anpassen</div>
<div class="wz-sublab">Stil</div><div class="wz-chips" id="wzTypoStil"><button type="button" data-v="voll">Gefüllt</button><button type="button" data-v="umriss">Umriss</button><button type="button" data-v="schnitt">Karte in Buchstaben</button></div>
<div class="wz-sublab">Schrift</div><div class="wz-chips" id="wzTypoSchrift"><button type="button" data-v="SgXB"><b style="font-family:SgXB">Fett</b></button><button type="button" data-v="SgMD"><span style="font-family:SgMD">Fein</span></button><button type="button" data-v="SgBR"><span style="font-family:SgBR;font-size:17px">Pinsel</span></button><button type="button" data-v="SgSC"><span style="font-family:SgSC;font-size:19px">Schrift</span></button><button type="button" data-v="SgFR"><span style="font-family:SgFR">Fraktur</span></button></div>
<div class="wz-sublab">Zeilen</div><div class="wz-chips" id="wzTypoZeilen"><button type="button" data-v="0">Auto</button><button type="button" data-v="1">1</button><button type="button" data-v="2">2</button><button type="button" data-v="3">3</button></div>
<div class="wz-sublab">Farbe der Buchstaben</div><div class="wz-chips wz-farben" id="wzTypoFarben"><button type="button" data-c="" title="Wie der Stil">Stil</button><button type="button" data-c="#ffffff" style="--c:#ffffff" aria-label="Weiß"></button><button type="button" data-c="#1b1f2a" style="--c:#1b1f2a" aria-label="Schwarz"></button><button type="button" data-c="#cf2e2e" style="--c:#cf2e2e" aria-label="Rot"></button><button type="button" data-c="#262c3a" style="--c:#262c3a" aria-label="Navy"></button><button type="button" data-c="#d8a93b" style="--c:#d8a93b" aria-label="Gold"></button><button type="button" data-c="#2440d8" style="--c:#2440d8" aria-label="Blau"></button><button type="button" data-c="#2f8f5b" style="--c:#2f8f5b" aria-label="Grün"></button><button type="button" data-c="#f08aa8" style="--c:#f08aa8" aria-label="Rosa"></button><label class="wz-eigen" title="Eigene Farbe"><input type="color" id="wzTypoEigen" aria-label="Eigene Farbe für die Buchstaben"></label></div>
<div class="row wz-kipp"><span class="k">Deckkraft</span><input type="range" id="wzTypoDeck" min="0.2" max="1" step="0.05" aria-label="Deckkraft der Buchstaben"></div>
</div>
</section>
<section class="wz-pane" data-step="text">
<h3>Text</h3>
<label class="wz-field"><span>Titel</span><input id="wzTitle" class="inp" type="text" autocomplete="off"></label>
<label class="wz-field"><span>Untertitel</span><input id="wzSub" class="inp" type="text" autocomplete="off"></label>
<div class="tl-box" id="wzLayoutBox"><div class="lab">Text-Layout</div>
<p class="wz-hint">Wo soll der Text stehen? Unter der Karte, darauf oder groß in einer Ecke.</p>
<div class="tl-raster" id="wzLayout" role="radiogroup" aria-label="Text-Layout"></div></div>
<div class="lab" data-nur-alt>Schriften</div>
<div class="wz-chips wz-fonts" id="wzFonts"><button type="button" data-t="SgXB" data-s="SgFR"><b style="font-family:SgXB">AB</b> <span style="font-family:SgFR">Fraktur</span></button><button type="button" data-t="SgXB" data-s="SgMD"><b style="font-family:SgXB">AB</b> <span style="font-family:SgMD">Modern</span></button><button type="button" data-t="SgXB" data-s="SgSC"><b style="font-family:SgXB">AB</b> <span style="font-family:SgSC;font-size:17px">Schrift</span></button><button type="button" data-t="SgSC" data-s="SgMD"><b style="font-family:SgSC;font-size:19px;font-weight:400">Schreibschrift</b></button><button type="button" data-t="SgBR" data-s="SgMD"><b style="font-family:SgBR;font-size:18px;font-weight:400">Pinsel</b></button></div>
<label class="wz-field"><span>Datum oder Widmung <i>optional</i></span><input id="wzNote" class="inp" type="text" autocomplete="off" placeholder="z. B. 12.06.2021 · Hier hat alles begonnen"></label>
<div class="wz-ideen" id="wzNoteIdeen"></div>
<label class="tog wz-tog"><input type="checkbox" id="wzCoords"><span>Koordinaten anzeigen</span></label>
<div class="hidden" id="wzInfo"><div class="lab">Zusatztexte <i>für dieses Design</i></div>
<label class="wz-field" data-info="kopf"><span>Kopfzeile <i>leer = Untertitel</i></span><input id="wzInfoKopf" class="inp" type="text" autocomplete="off" placeholder="z. B. Orte in Franken"></label>
<label class="wz-field" data-info="nr"><span>Nummer <i>optional</i></span><input id="wzInfoNr" class="inp" type="text" autocomplete="off" placeholder="z. B. 03/10"></label>
<label class="wz-field" data-info="kicker"><span>Kleine Zeile über dem Titel</span><input id="wzInfoKicker" class="inp" type="text" autocomplete="off" placeholder="z. B. Stadtplan · Am"></label>
<label class="wz-field" data-info="absatz"><span>Text oben <i>leer = Vorschlag</i></span><textarea id="wzInfoAbsatz" class="inp" rows="3" placeholder="Wofür ist dein Ort bekannt? Ein paar Sätze …"></textarea></label>
<label class="wz-field" data-info="fakten"><span>Fakten <i>eine pro Zeile, leer = automatisch</i></span><textarea id="wzInfoFakten" class="inp" rows="4" placeholder="Einwohner: 1.240&#10;Höhe: 420 m&#10;Erstmals erwähnt: 1124"></textarea></label>
</div>
</section>
<section class="wz-pane" data-step="extras">
<h3>Extras</h3>
<div class="lab" data-nur-alt>Orte markieren</div>
<p class="wz-hint" data-nur-alt>Herz, Pin oder Stern ins Poster setzen, an die richtige Stelle ziehen und auf Wunsch beschriften – z. B. „Unser erstes Date“.</p>
<div class="wz-pinadd" id="wzPinAdd" data-nur-alt></div>
<div class="wz-pins" id="wzPins" data-nur-alt></div>
<div class="wz-sublab hidden" id="wzPinTextLab">Beschriftung zeigen</div>
<div class="oa-seg wz-pintext hidden" id="wzPinText" role="group" aria-label="Beschriftung zeigen"><button type="button" data-v="karte">An der Markierung</button><button type="button" data-v="legende">Nummern + Legende unten</button></div>
<div class="wz-haus" id="wzHausBox">
<div class="lab">Haus hervorheben</div>
<p class="wz-hint">Euer Zuhause, die Kirche, das Elternhaus: antippen, und das Gebäude leuchtet in der Markierungsfarbe.</p>
<div class="wz-haus-akt"><button type="button" class="btn sm" id="wzHaus" aria-pressed="false"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/></svg><span>Haus im Poster antippen</span></button><button type="button" class="btn sm ghost hidden" id="wzHausWeg">Alle entfernen</button></div>
<small class="wz-haus-info" id="wzHausInfo" aria-live="polite"></small>
</div>
<div class="wz-sublab" id="wzPinColLab" data-nur-alt>Farbe der Markierungen</div>
<div class="mk-sw wz-pincol" id="wzPinCol" data-nur-alt></div>
<div data-nur-alt>
<div class="lab">Oberfläche &amp; Licht</div>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxPaper"><span>Papier-Struktur<small>Feine Körnung wie auf Naturpapier</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxVig"><span>Vignette<small>Ränder leicht abdunkeln – lenkt den Blick zur Mitte</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxGlow"><span>Leuchten<small>Weicher Lichtschein in der Mitte</small></span></label>
<div class="wz-3d" id="wz3d">
<div class="lab">Gelände</div>
<div class="wz-hoehe" id="wzHoehe"><label class="tog wz-tog fx-tog"><input type="checkbox" id="hoehenOn"><span>Höhenlinien<small id="hoehenInfo"></small></span></label></div>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxRelief"><span>Relief<small>Berge und Täler als Licht und Schatten</small></span></label>
<label class="tog wz-tog fx-tog nur-std"><input type="checkbox" id="fxGelaende"><span>Gelände plastisch<small>Berge echt in 3D (nur Landkarten-Stile)</small></span></label>
<div class="lab">3D-Ansicht</div>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxH3d"><span>3D-Häuser<small>Gebäude wachsen in die Höhe</small></span></label>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="fxSchatten"><span>Häuser mit Schatten<small>Flacher Schatten – dezenter als 3D</small></span></label>
<div class="row wz-kipp"><span class="k">Perspektive</span><input type="range" id="fxKipp" min="0" max="60" step="5" aria-label="Perspektive kippen"><output id="fxKippV">aus</output></div>
<div class="row wz-kipp"><span class="k">Drehen</span><input type="range" id="fxDreh" min="-180" max="180" step="15" aria-label="Karte drehen"><output id="fxDrehV">Nord</output></div>
<p class="wz-hint" id="wz3dHint">Gelände und 3D gibt es nur für Karten – nicht bei Sternenhimmel, Koordinaten, Wortwolke oder mehreren Orten.</p>
<p class="wz-hint nur-std" id="wz3dStd">Echte 3D-Ansicht: Kamera kippen und drehen, Gebäude und Berge in 3D. Markierungen lassen sich dabei nicht verschieben.</p></div>
</div>
</section>
<section class="wz-pane" data-step="produkt">
<div class="tabs2 fz-tabs" id="fertigTabs" role="tablist" aria-label="Fertig"><button type="button" role="tab" data-t="produkt">Produkt</button><button type="button" role="tab" data-t="laden">Herunterladen</button><button type="button" role="tab" data-t="teilen">Teilen</button></div>
<div data-fsub="produkt">
<div class="wz-prod" id="wzProd"></div>
<div class="mk-opt" data-for="poster gerahmt leinwand alu acryl download"><div class="lab">Größe</div><div class="wz-chips wz-sizes" data-sizes></div>
<label class="tog wz-tog wz-quer"><input type="checkbox" data-quer><span>Querformat</span></label>
<div class="wz-free" id="wzFree"><p class="wz-hint">„Frei“ = Format wie in der Vorschau. Hoch-, Querformat oder Quadrat stellst du unter <button type="button" class="wz-link wz-inline" data-geh="ort">Ort › Ausrichtung</button> ein.</p></div>
</div>
<div class="mk-opt" data-for="leinwand" data-nur-neu><div class="lab">Kante der Leinwand</div><div class="lw-kanten" id="lwKante"></div>
<button type="button" class="lw-3d-knopf" id="lw3dAuf"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg><span><b>In 3D ansehen</b><small>Drehen, Kante und Umschlag ansehen</small></span></button></div>
<div class="mk-opt" data-for="gerahmt aufsteller"><div class="lab">Rahmen</div><div class="mk-sw" id="mkFrameSw"></div>
<label class="tog wz-tog"><input type="checkbox" id="mkMat"><span>Passepartout (heller Rand)</span></label></div>
<div class="mk-opt" data-for="poster gerahmt alu acryl" data-nur-neu><div class="lab">Veredelung: Glanzfolie</div><div class="fo-box" data-folie-box></div></div>
<div class="mk-opt" data-for="shirt"><div class="lab">Shirtfarbe</div><div class="mk-sw" id="mkShirtSw"></div>
<label class="tog wz-tog"><input type="checkbox" id="mkModel"><span>Am Model zeigen</span></label></div>
<div class="mk-opt mk-set2" data-for="poster gerahmt leinwand alu acryl" data-nur-neu>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="set2An"><span>2er-Set mit Sternenhimmel<small>Der echte Himmel über deinem Ort zu eurem Moment – im gleichen Stil</small></span></label>
<div class="set2-felder" id="set2Felder" hidden><label class="wz-field"><span>Datum</span><input type="date" id="set2Datum" class="inp"></label><label class="wz-field"><span>Uhrzeit</span><input type="time" id="set2Zeit" class="inp" step="300"></label></div>
</div>
<div class="mk-opt mk-orteset" data-for="poster gerahmt leinwand alu acryl" data-nur-neu>
<label class="tog wz-tog fx-tog"><input type="checkbox" id="osAn"><span>Set „Unsere Orte“<small>Bis zu 3 deiner Poster nebeneinander, z. B. kennengelernt · geheiratet · zu Hause</small></span></label>
<div class="os-wahl" id="osWahl" hidden></div>
</div>
<div class="mk-opt mk-foto-opt" data-for="poster gerahmt leinwand alu acryl" data-nur-neu>
<button type="button" class="btn mk-foto-btn" id="mkFotoBtn"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>An deiner eigenen Wand ansehen</span></button>
<input type="file" id="mkFotoDatei" accept="image/*" hidden>
<div class="mk-foto-box" id="mkFotoBox" hidden>
<p class="wz-hint" id="mkFotoHinweis" aria-live="polite"></p>
<div class="mk-mass-box" id="mkMassBox">
<div class="wz-chips" id="mkMassChips" role="group" aria-label="Bekannte Länge"><button type="button" data-cm="29.7">A4-Blatt hoch · 29,7 cm</button><button type="button" data-cm="80">Tür · 80 cm</button><button type="button" data-cm="200">Sofa · 200 cm</button></div>
<label class="wz-field mk-mass-cm"><span>Länge zwischen den Punkten</span><span class="mk-mass-reihe"><input type="number" id="mkMassCm" class="inp" min="5" max="2000" step="0.1" inputmode="decimal"><b>cm</b></span></label>
<button type="button" class="btn sm primary" id="mkMassOk">Maßstab übernehmen</button>
</div>
<div class="mk-foto-akt"><button type="button" class="btn sm" id="mkMassNeu">Maßstab ändern</button><button type="button" class="btn sm ghost" id="mkFotoWeg">Foto entfernen</button></div>
<small class="mk-foto-privat">Dein Foto bleibt auf deinem Gerät – es wird nicht hochgeladen.</small>
</div>
</div>
<div class="price" id="wzPrice"><b id="priceVal">–</b><span id="priceSteuer">inkl. MwSt. · <i>Beispielpreis</i></span><small id="priceDet"></small><small class="ship" id="priceShip"></small></div>
<button type="button" class="btn wz-order" disabled title="Kommt bald"><span id="orderLabel">Bestellen</span><small>bald verfügbar</small></button>
<button type="button" class="wz-gs-link" data-gutschein data-nur-neu>Lieber verschenken? <b>Gutschein ›</b></button>
<details class="wz-more mk-opt" data-for="poster gerahmt leinwand alu acryl aufsteller"><summary>Vorschau anpassen: Raum, Wandfarbe</summary>
<div class="mk-opt" data-for="poster gerahmt leinwand alu acryl aufsteller"><div class="lab">Raum</div><div class="mk-sw mk-rooms" id="mkRoomSw"></div></div>
<div class="mk-opt" data-for="poster gerahmt leinwand alu aufsteller"><div class="lab">Wandfarbe</div><div class="mk-sw" id="mkWallSw"></div></div>
<div class="mk-opt" data-for="poster gerahmt leinwand alu" data-nur-alt><label class="tog wz-tog"><input type="checkbox" id="mkSet"><span>Als 3er-Set zeigen (Koordinaten · Karte · Sternenhimmel)</span></label></div>
</details>
<p class="wz-hint mk-note">Bestellen kommt bald – die Druckdatei gibt es schon jetzt unter „Herunterladen“.</p>
</div>
</section>
<section class="wz-pane" data-step="fertig">
<div data-fsub="laden">
<div class="qa" id="wzQa"></div>
<label class="tog wz-tog wz-proof"><input type="checkbox" id="softproof"><span>Druckfarben simulieren</span></label>
<div class="wz-dl">
<button data-f="pdfv"><b>PDF für die Druckerei</b><span>Vektor · gestochen scharf in jeder Größe · 3 mm Beschnitt</span></button>
<button data-f="pdf"><b>PDF als Bild</b><span id="wzPdfInfo">Endformat + 3 mm Beschnitt</span></button>
<button data-f="png" data-w="3600"><b>PNG für den Druck</b><span>3600 px · ca. 30 cm bei 300 dpi</span></button>
<button data-f="png" data-w="4800"><b>PNG groß</b><span>4800 px · ca. 40 cm bei 300 dpi</span></button>
<button data-f="svg"><b>SVG (Vektor)</b><span>beliebig skalierbar · für Druckereien</span></button>
</div>
<p class="wz-hint">PNG und SVG haben einen transparenten Hintergrund – ideal für T-Shirts.</p>
</div>
<div data-fsub="teilen">
<div class="lab">Meinung einholen</div>
<button type="button" class="btn wz-share" id="shareImg"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>Vorschau als Bild teilen</button>
<p class="wz-hint">Schick das Bild per WhatsApp &amp; Co. an Familie oder Freunde.</p>
<div class="lab">Verschenken</div>
<label class="wz-field"><span>Deine Botschaft</span><textarea id="giftMsg" class="inp" rows="3" maxlength="280" placeholder="z. B. Damit du deine Heimat immer bei dir hast."></textarea></label>
<label class="wz-field"><span>Von</span><input id="giftFrom" class="inp" type="text" maxlength="60" placeholder="z. B. Anna &amp; Tom"></label>
<div class="wz-gift"><button type="button" class="btn" id="giftLink">Geschenk-Link kopieren</button><button type="button" class="btn" id="giftCard">Geschenkkarte (Bild)</button></div>
<p class="wz-hint">Der Link öffnet das Poster mit deiner Botschaft – der Beschenkte kann es dann selbst anpassen oder herunterladen.</p>
<div class="lab">Teilen</div>
<button type="button" class="btn wz-share" id="wzShare"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>Link zum Entwurf kopieren</button>
<p class="wz-legal"><a href={resolve('/impressum')} data-sveltekit-reload>Impressum</a> · <a href={resolve('/datenschutz')} data-sveltekit-reload>Datenschutz</a> · <a href={resolve('/agb')} data-sveltekit-reload>AGB</a> · <a href={resolve('/lizenzen')} data-sveltekit-reload>Lizenzen</a></p>
<p class="wz-hint">Dein Entwurf wird automatisch in diesem Browser gemerkt. Mit dem Link kannst du ihn auf einem anderen Gerät öffnen oder jemandem zeigen.</p>
</div>
</section>
<button type="button" class="wz-link wz-alllink" data-adv-open>Alle Einstellungen für den Feinschliff ›</button>
</div>
<div class="wz-foot">
<button class="wz-back" id="wzBack" aria-label="Zurück"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
<button class="wz-advbtn" id="wzAdv" title="Alle Detailregler: Linien, einzelne Häuser, Farben tauschen …"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/></svg><span>Erweitert</span></button>
<button class="wz-next" id="wzNext"><span class="nx"><small id="wzNextSmall">Weiter</small><b id="wzNextLabel">Gestalten</b></span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
</div>
</div>

<!-- Erweiterte Einstellungen: alle Detailregler aus dem Prototyp -->
<div class="adv hidden" id="adv">
<button class="adv-back" id="advBack">‹ Zurück zum Assistenten</button>
<div class="place"><div class="pin">⌖</div><div style="flex:1;min-width:0"><b id="placeName">Noch kein Ort gewählt</b><span id="placeInfo">Suche einen Ort, um zu starten</span></div><button class="btn sm" id="openPicker2">Ändern</button></div>

<div class="sec open" data-s="ausschnitt"><button class="sh"><span class="num">01</span><span class="tt">Ausschnitt</span><span class="sum" id="sumA"></span><span class="chev">▾</span></button><div class="sb">
<div class="lab">Format</div>
<div class="seg" id="fmt2"><button data-a="0.8805">8 : 7</button><button data-a="1">1 : 1</button><button data-a="1.25">4 : 5</button><button data-a="1.3333">3 : 4</button><button data-a="0.6667">3 : 2</button></div>
<select id="aspect2" class="hidden"><option value="0.8805">8 : 7</option><option value="1">1 : 1</option><option value="1.25">4 : 5</option><option value="1.3333">3 : 4</option><option value="0.6667">3 : 2</option></select>
<div class="lab">Kartenzoom</div>
<div class="row"><button class="btn sm" id="zOut" title="Herauszoomen">−</button><input id="vZoom" type="range" min="0" max="100" step="1"><button class="btn sm" id="zIn" title="Hineinzoomen">+</button></div>
<div class="hint">Feinjustieren: Werkzeug <b>✋ Verschieben</b> unten in der Vorschau wählen, Karte ziehen, mit dem Mausrad zoomen.</div>
<div class="row" style="margin-top:12px"><button class="btn sm" id="vReset">Ausschnitt zurücksetzen</button><button class="btn sm ghost" id="openPicker3">Anderen Ort wählen</button></div>
</div></div>

<div class="sec" data-s="stil"><button class="sh"><span class="num">02</span><span class="tt">Stil</span><span class="sum" id="sumS"></span><span class="chev">▾</span></button><div class="sb">
<div class="tabs2" id="modeTabs"><button data-m="art">Künstlerisch</button><button data-m="std">Standard</button></div>
<div id="artBox">
<div class="hint" style="margin:8px 0 10px">Gezeichnete Karte – jedes Haus und jede Straße bleibt einzeln bearbeitbar. Ideal für Druck.</div>
<div class="styles" id="styles"></div>
<div class="tdesc" id="themeDesc"></div>
<details class="cust"><summary>Eigene Farben</summary>
<div class="cgrid">
<label><input type="color" id="cBg">Hintergrund</label><label><input type="color" id="cHaus">Gebäude</label>
<label><input type="color" id="cHausL">Gebäudelinie</label><label><input type="color" id="cHaupt">Hauptstraßen</label>
<label><input type="color" id="cNeben">Nebenstraßen</label><label><input type="color" id="cWasser">Wasser</label>
<label><input type="color" id="cGruen">Grünflächen</label></div></details>
<div class="lab">Linienstärke gesamt</div>
<div class="row"><input type="range" id="gScale" min="0.4" max="2.5" step="0.05"><span class="v" id="gScalev"></span></div>
</div>
<div id="stdBox" class="hidden">
<div class="hint" style="margin:8px 0 10px">Fertig gezeichnete Straßenkarte oder Luftbild (Bayern) – wie bei Online-Karten.</div>
<div class="bases" id="bases"></div>
<div class="row" style="margin-top:12px"><label class="tog"><input type="checkbox" id="labelsOn"> Ortsnamen & Beschriftungen</label></div>
<div class="hint">Diese Stile sind Bilder: Einzelne Häuser oder Straßen lassen sich hier nicht umfärben. Beim starken Hineinzoomen wird das Bild unschärfer.</div>
</div>
</div></div>

<div class="sec" data-s="elemente"><button class="sh"><span class="num">03</span><span class="tt">Kartenelemente</span><span class="sum" id="sumE"></span><span class="chev">▾</span></button><div class="sb">
<div id="elStd" class="hidden card hint" style="margin-top:4px">Im Stil <b>Standard</b> ist die Karte ein fertiges Bild. Um einzelne Häuser und Straßen zu färben, wechsle bei <b>02 Stil</b> auf <b>Künstlerisch</b>.</div>
<div id="elArt">
<div class="lab">Ganze Gruppe bearbeiten</div>
<div class="chips" id="grpbtns"></div>
<div class="lab">Auswahl</div>
<div class="card"><div class="selinfo"><span id="selinfo">Nichts ausgewählt</span><button class="btn sm ghost" id="desel">Aufheben</button></div>
<div class="hint" id="selhint" style="margin-top:6px">Klicke in der Vorschau auf Häuser oder Straßen – oder ziehe mit gedrückter Maus einen Rahmen um mehrere.</div>
<div id="pMap" class="hidden" style="margin-top:6px">
<div class="row"><span class="k">Linienfarbe</span><div class="col"><input type="color" id="mStroke"><div class="sw" data-for="mStroke"></div></div></div>
<div class="row"><span class="k">Füllung</span><div class="col"><label class="tog"><input type="checkbox" id="mFillOn"></label><input type="color" id="mFill"></div></div>
<div class="row"><span class="k">Linienstärke</span><input type="range" id="mW" min="0" max="16" step="0.1"><span class="v" id="mWv"></span></div>
<div class="row"><span class="k"></span><button class="btn sm" id="mHide">Ausblenden</button><button class="btn sm" id="mShow">Einblenden</button></div>
</div></div>
<span id="mHead" class="hidden"></span>
</div>
</div></div>

<div class="sec" data-s="rahmen"><button class="sh"><span class="num">04</span><span class="tt">Rahmen & Fläche</span><span class="sum" id="sumR"></span><span class="chev">▾</span></button><div class="sb">
<div class="lab">Rahmen</div>
<div class="row"><span class="k">Farbe</span><div class="col"><input type="color" id="fColor"><div class="sw" data-for="fColor"></div></div></div>
<div class="row"><span class="k">Stärke</span><input type="range" id="fW" min="0" max="40" step="1"><span class="v" id="fWv"></span></div>
<div class="row"><span class="k">Ecken</span><input type="range" id="fR" min="0" max="120" step="1"><span class="v" id="fRv"></span></div>
<div class="row"><span class="k">Innenabstand</span><input type="range" id="fP" min="0" max="80" step="1"><span class="v" id="fPv"></span></div>
<div class="lab">Textbalken</div>
<div class="row"><span class="k">Anzeigen</span><label class="tog"><input type="checkbox" id="bOn"></label></div>
<div class="row"><span class="k">Farbe</span><div class="col"><input type="color" id="bColor"><div class="sw" data-for="bColor"></div></div></div>
<div class="row"><span class="k">Höhe</span><input type="range" id="bH" min="60" max="500" step="1"><span class="v" id="bHv"></span></div>
<div class="row"><span class="k"></span><label class="tog"><input type="checkbox" id="bAuto"> automatisch an Text anpassen</label></div>
<div class="row"><span class="k">Zeilenabstand</span><input type="range" id="bGap" min="0" max="80" step="1"><span class="v" id="bGapv"></span></div>
<div class="lab">Kartenhintergrund</div>
<div class="row"><span class="k">Füllen</span><div class="col"><label class="tog"><input type="checkbox" id="bgOn"></label><input type="color" id="bgColor"><div class="sw" data-for="bgColor"></div></div></div>
</div></div>

<div class="sec" data-s="text"><button class="sh"><span class="num">05</span><span class="tt">Text</span><span class="sum" id="sumT"></span><span class="chev">▾</span></button><div class="sb">
<div class="tabs2"><button id="tabTitle" class="on">Titel</button><button id="tabSub">Untertitel</button></div>
<div class="row"><input type="text" class="inp" id="tText" placeholder="Text eingeben"><label class="tog" title="anzeigen"><input type="checkbox" id="tOn"></label></div>
<div class="row"><span class="k">Schrift</span><select class="inp" id="tFont"><option value="SgXB">Inter Extra Bold</option><option value="SgMD">Inter Medium</option><option value="SgFR">Fraktur</option><option value="SgSC">Schreibschrift</option><option value="SgBR">Pinsel</option><option value="SgBE">Plakat (schmal)</option></select></div>
<div class="row"><span class="k">Größe</span><input type="range" id="tSize" min="10" max="160" step="1"><span class="v" id="tSizev"></span></div>
<div class="row"><span class="k">Abstand</span><input type="range" id="tLs" min="-5" max="40" step="0.5"><span class="v" id="tLsv"></span></div>
<div class="row"><span class="k">Farbe</span><div class="col"><input type="color" id="tColor"><div class="sw" data-for="tColor"></div></div></div>
<div class="row"><span class="k"></span><button class="btn sm" id="tCoord">⌖ Koordinaten einsetzen</button></div>
<div class="lab">Quellenangabe</div>
<label class="tog"><input type="checkbox" id="attrOn"> „© OpenStreetMap-Mitwirkende“</label>
<div class="hint" style="margin-top:6px">Für Kartendaten aus OpenStreetMap ist diese Angabe auf dem Druck Pflicht.</div>
</div></div>

<div class="sec" data-s="farben"><button class="sh"><span class="num">06</span><span class="tt">Farben tauschen</span><span class="sum"></span><span class="chev">▾</span></button><div class="sb">
<div class="hint" style="margin-bottom:8px">Eine Farbe überall im Design durch eine andere ersetzen.</div>
<div class="row"><span class="k">Alte Farbe</span><select class="inp" id="rOld"></select></div>
<div class="row"><span class="k">Neue Farbe</span><div class="col"><input type="color" id="rNew" value="#000000"><button class="btn sm" id="rGo">Ersetzen</button></div></div>
</div></div>
</div>
</aside>

<section class="stage">
<!-- svelte-ignore a11y_no_noninteractive_tabindex (scrollbare Fläche muss per Tastatur erreichbar sein) -->
<div class="canvas checker" id="canvas" role="region" tabindex="0" aria-label="Poster-Vorschau"><svg id="poster" xmlns="http://www.w3.org/2000/svg"></svg></div>
<div class="poster-tools" id="posterTools" role="toolbar" aria-label="Vorschau">
<button type="button" class="pt" id="ptOut" title="Vorschau verkleinern" aria-label="Vorschau verkleinern"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12h12"/></svg></button>
<button type="button" class="pt pt-proz" id="ptProz" title="Auf Fenstergröße einpassen">100 %</button>
<button type="button" class="pt" id="ptIn" title="Vorschau vergrößern" aria-label="Vorschau vergrößern"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>
<i class="pt-trenn" aria-hidden="true"></i>
<button type="button" class="pt" id="ptFit" title="Einpassen" aria-label="Poster einpassen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/></svg></button>
<i class="pt-trenn" aria-hidden="true"></i>
<button type="button" class="pt fav-btn" id="favBtn" title="Diesen Entwurf merken" aria-label="Entwurf merken"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg><span>Merken</span></button>
<button type="button" class="pt" id="ptVgl" hidden title="Favoriten nebeneinander vergleichen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/></svg><span>Vergleichen</span></button>
</div>
<div class="rt-fang" id="rtFang" hidden aria-hidden="true"></div>
<div class="rt-editor" id="rtEditor" hidden role="toolbar" aria-label="Route zeichnen"><span class="rt-ed-ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z"/></svg></span><div class="rt-ed-txt"><b>Route zeichnen</b><span id="rtEdInfo">Tippe Punkt für Punkt auf die Karte</span></div><button type="button" class="rt-ed-modus an" id="rtEdModus" aria-pressed="true" title="Umschalten: Route folgt den Wegen der Karte oder verläuft als gerade Linie"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg><span id="rtEdModusT">Wege folgen</span></button><button type="button" class="pt" id="rtEdZurueck" title="Letzten Abschnitt zurücknehmen" aria-label="Letzten Abschnitt zurücknehmen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button><button type="button" class="rt-ed-ok" id="rtEdFertig">Fertig</button></div>
<div class="mockup" id="mockup" aria-live="polite"><div class="mk-scene" id="mkScene"></div></div>
<div class="toolhint" id="toolHint"></div>
<div class="dock" id="dock">
<button class="tb on" id="toolSel" title="Auswählen (V)">↖ Auswählen</button>
<button class="tb" id="toolMove" title="Ausschnitt verschieben (H)">✋ Verschieben</button>
<span class="sep"></span>
<span class="zl" style="font-size:12px;color:var(--muted);padding:0 4px">Ansicht</span><input id="zoom" type="range" min="40" max="300" value="100" title="Vorschau-Größe">
<span class="sep"></span>
<div class="bgs" title="Vorschau-Hintergrund"><button data-bg="checker" class="on" style="background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/8px 8px" title="Transparent"></button><button data-bg="#ffffff" style="background:#fff" title="Weiß"></button><button data-bg="#d9d9d9" style="background:#d9d9d9" title="Grau"></button><button data-bg="#1c2333" style="background:#1c2333" title="Navy"></button><button data-bg="#111111" style="background:#111" title="Schwarz"></button></div>
</div>
<div class="toast" id="msg"></div>
<div id="marq"></div>

<div class="landing lp" id="landing">
{#if saison}<aside class="lp-saison" aria-label="Aktuelle Geschenkidee" transition:fade={{ duration: 250 }}><span class="lp-saison-punkt" aria-hidden="true"></span><b>{saison.text}</b><span class="lp-saison-mehr">{saison.mehr}</span><button type="button" class="lp-saison-los" data-sofort onclick={saisonLos}>{saison.knopf} <span aria-hidden="true">›</span></button><button type="button" class="lp-saison-zu" data-sofort aria-label="Hinweis schließen" onclick={saisonZu}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></aside>{/if}
<nav class="lp-nav" class:unten={navUnten} class:auf={navMenue} aria-label="Hauptnavigation">
<button type="button" class="lp-nav-marke" data-sofort onclick={() => ((navMenue = false), gleiten(0))} aria-label="Kartenstudio – nach oben"><span class="lp-nav-logo"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5"/><path d="M1.5 10.5 6 7l3 2.5 5.5-4"/></svg></span>Kartenstudio</button>
<div class="lp-nav-links" id="lpNavLinks">
<div role="presentation" class="lp-dd lp-dd-gestalten" class:auf={navDd === 'gestalten'} onpointerenter={() => ddAuf('gestalten')} onpointerleave={ddZu}>
<button type="button" class="lp-dd-knopf" data-sofort aria-expanded={navDd === 'gestalten'} aria-controls="lpDd-gestalten" onclick={() => (navDd = navDd === 'gestalten' ? '' : 'gestalten')}>Gestalten<svg class="lp-dd-pfeil" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
<div class="lp-dd-feld" id="lpDd-gestalten">
<div class="lp-dd-karten">
<button type="button" class="lp-dd-karte" onclick={() => navTu(zurSuche)}><span class="lp-dd-bild"><img src={asset('startseite/stil-stadtplan.webp' as any)} srcset={zweiGr('startseite/stil-stadtplan.webp')} sizes={KLEIN} alt="" loading="lazy" decoding="async" /></span><b>Stadtkarte</b><small>Jeder Ort der Welt – Stadt, Dorf oder Adresse</small></button>
<button type="button" class="lp-dd-karte" data-nur-neu onclick={() => navTu(() => gestaltenMit('sterne'))}><span class="lp-dd-bild lp-dd-ico lp-dd-nacht"><svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="none" stroke="var(--c-surface)" stroke-width=".5" opacity=".6"/><g fill="var(--c-surface)"><circle cx="13" cy="15" r="1.1"/><circle cx="22" cy="11" r=".8"/><circle cx="27" cy="19" r="1.3"/><circle cx="17" cy="25" r=".9"/><circle cx="25" cy="28" r="1"/><circle cx="11" cy="22" r=".5" opacity=".7"/><circle cx="20" cy="18" r=".5" opacity=".7"/></g><path d="M13 15l9-4 5 8M17 25l8 3" stroke="var(--c-surface)" stroke-width=".5" opacity=".7" fill="none"/></svg></span><b>Sternenhimmel</b><small>Der Himmel über deinem Ort an deinem Tag</small></button>
<button type="button" class="lp-dd-karte" data-nur-neu onclick={() => navTu(() => zuAbschnitt('#lpSterne'))}><span class="lp-dd-bild lp-dd-ico lp-dd-nacht"><svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><g fill="var(--c-surface)"><circle cx="9" cy="27" r="1.3"/><circle cx="16" cy="21" r="1"/><circle cx="23" cy="23" r="1.1"/><circle cx="31" cy="12" r="1.7"/><circle cx="12" cy="10" r=".6" opacity=".6"/><circle cx="28" cy="31" r=".6" opacity=".6"/><circle cx="34" cy="24" r=".5" opacity=".6"/></g><path d="M9 27l7-6 7 2 8-11" stroke="var(--c-surface)" stroke-width=".6" opacity=".7" fill="none"/></svg></span><b>Sternzeichen</b><small>Die 12 Tierkreiszeichen und bekannte Sternbilder</small></button>
<button type="button" class="lp-dd-karte" data-nur-neu onclick={() => navTu(() => gestaltenMit('himmel'))}><span class="lp-dd-bild lp-dd-zwei"><img src={asset('startseite/stil-navy.webp' as any)} srcset={zweiGr('startseite/stil-navy.webp')} sizes={KLEIN} alt="" loading="lazy" decoding="async" /><i><svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="var(--c-primary)"/><g fill="var(--c-surface)"><circle cx="13" cy="14" r="1.2"/><circle cx="24" cy="10" r=".9"/><circle cx="29" cy="19" r="1.4"/><circle cx="18" cy="24" r="1"/><circle cx="11" cy="26" r=".8"/><circle cx="26" cy="29" r="1"/><circle cx="21" cy="17" r=".7"/></g><path d="M13 14l8 3 8 2M18 24l8 5" stroke="var(--c-surface)" stroke-width=".5" opacity=".7" fill="none"/></svg></i></span><b>Karte + Sternenhimmel</b><small>Ort und Himmel eines Tages als Set</small></button>
<button type="button" class="lp-dd-karte" data-nur-neu onclick={() => navTu(() => gestaltenMit('wand'))}><span class="lp-dd-bild"><img src={asset('startseite/raum-frau-700.webp' as any)} alt="" loading="lazy" decoding="async" /></span><b>An deiner Wand</b><small>Poster in echter Größe auf deinem Wandfoto</small></button>
<button type="button" class="lp-dd-karte" data-nur-neu onclick={() => navTu(() => gutschein())}><span class="lp-dd-bild lp-dd-ico"><svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><rect x="4" y="9" width="32" height="22" rx="4" fill="var(--c-accent)"/><path d="M20 26c-4-2.6-7-5-7-8a3 3 0 0 1 7-1.4 3 3 0 0 1 7 1.4c0 3-3 5.4-7 8z" fill="var(--c-surface)"/></svg></span><b>Gutschein</b><small>Gestaltet wird später selbst</small></button>
</div>
<button type="button" class="lp-dd-mehr" onclick={() => navTu(() => zuAbschnitt('#lpDesigns'))}>Oder fertige Beispiele ansehen <span aria-hidden="true">›</span></button>
</div>
</div>
<div role="presentation" class="lp-dd lp-dd-anlass" class:auf={navDd === 'anlass'} onpointerenter={() => ddAuf('anlass')} onpointerleave={ddZu} data-nur-neu>
<button type="button" class="lp-dd-knopf" data-sofort aria-expanded={navDd === 'anlass'} aria-controls="lpDd-anlass" onclick={() => (navDd = navDd === 'anlass' ? '' : 'anlass')}>Anlässe<svg class="lp-dd-pfeil" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
<div class="lp-dd-feld" id="lpDd-anlass">
<div class="lp-dd-liste lp-dd-zwei-spalten">
{#each ANL_LISTE as a (a.k)}<button type="button" onclick={() => navTu(() => anlass(a.k))}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html a.icon}</svg><span><b>{a.name}</b><small>{a.desc}</small></span></button>{/each}
</div>
<div class="lp-dd-fuer"><span>Für wen?</span>{#each FUER.slice(1) as [k, name] (k)}<button type="button" onclick={() => anlassFuer(k)}>{name}</button>{/each}</div>
</div>
</div>
<button type="button" class="lp-nav-flach" data-sofort onclick={() => navTu(() => zuAbschnitt('#lpDesigns'))}>Beispiele</button>
<button type="button" class="lp-nav-flach" data-sofort onclick={() => (location.href = resolve('/wandgeschichten'))}>Wandgeschichten</button>
<div role="presentation" class="lp-dd lp-dd-produkte" class:auf={navDd === 'produkte'} onpointerenter={() => ddAuf('produkte')} onpointerleave={ddZu}>
<button type="button" class="lp-dd-knopf" data-sofort aria-expanded={navDd === 'produkte'} aria-controls="lpDd-produkte" onclick={() => (navDd = navDd === 'produkte' ? '' : 'produkte')}>Produkte &amp; Preise<svg class="lp-dd-pfeil" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
<div class="lp-dd-feld" id="lpDd-produkte">
<div class="lp-dd-liste">
{#each PROD as [k, name, d] (k)}<button type="button" onclick={() => navTu(() => zuAbschnitt('#lpProdukte'))}><svg viewBox="0 0 40 40" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">{@html PICON[k]}</svg><span><b>{name}</b><small>{d}</small></span><em>ab {abNeu(k)}</em></button>{/each}
</div>
<div class="lp-dd-fuss"><button type="button" data-nur-neu onclick={() => navTu(() => zuAbschnitt('#lpGroesse'))}>Welche Größe passt? ›</button><button type="button" data-nur-neu onclick={() => navTu(() => zuAbschnitt('.lp-gs'))}>Gutscheine ›</button></div>
</div>
</div>
<div role="presentation" class="lp-dd lp-dd-hilfe" class:auf={navDd === 'hilfe'} onpointerenter={() => ddAuf('hilfe')} onpointerleave={ddZu}>
<button type="button" class="lp-dd-knopf" data-sofort aria-expanded={navDd === 'hilfe'} aria-controls="lpDd-hilfe" onclick={() => (navDd = navDd === 'hilfe' ? '' : 'hilfe')}>Hilfe<svg class="lp-dd-pfeil" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
<div class="lp-dd-feld" id="lpDd-hilfe">
<div class="lp-dd-liste">
<button type="button" onclick={() => navTu(() => zuAbschnitt('.lp-how'))}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/></svg><span><b>So funktioniert's</b><small>In vier Schritten zum Wandbild</small></span></button>
<button type="button" onclick={() => navTu(() => zuAbschnitt('.lp-faq'))}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5M12 16.5h.01"/></svg><span><b>Häufige Fragen</b><small>Dateien, Konto, Bestellung</small></span></button>
<button type="button" onclick={() => navTu(() => zuAbschnitt('#lpProdukte'))}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/></svg><span><b>Produkte &amp; Preise</b><small>Material, Größen und Endpreise</small></span></button>
<button type="button" onclick={() => navTu(() => document.getElementById('chatBtn')?.click())}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg><span><b>Hilfe-Chat</b><small>Fragen direkt beantwortet</small></span></button>
<button type="button" data-hinweis onclick={() => navTu(() => {})}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg><span><b>Feedback geben</b><small>Fehler, Ideen, Wünsche</small></span></button>
</div>
</div>
</div>
<button type="button" class="lp-nav-handy" data-meine data-nur-neu onclick={() => navTu(() => {})}>Meine Poster</button>
</div>
<div class="lp-nav-rechts">
<button type="button" class="lp-nav-ico lp-nav-suche" data-sofort title="Suchen (Strg + K)" aria-label="Suchen" aria-haspopup="dialog" onclick={() => ((navMenue = false), (kontoAuf = false), (sucheAuf = true))}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></button>
<NavKonto bind:auf={kontoAuf} {gutschein} />
<button type="button" class="lp-nav-ico lp-nav-korb leer" data-korb data-sofort title="Warenkorb" aria-label="Warenkorb" onclick={() => ((navMenue = false), document.getElementById('korbBtn')?.click())}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 8h13l-1 11.2a1.5 1.5 0 0 1-1.5 1.3H8a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg><i>0</i></button>
<button type="button" class="lp-nav-ico lp-nav-menue" data-sofort aria-label="Menü" aria-controls="lpNavLinks" aria-expanded={navMenue} onclick={() => ((kontoAuf = false), (navMenue = !navMenue))}><span></span><span></span></button>
</div>
</nav>
<section class="lp-hero lp-hero3 lp-hero4">
<div class="lp-h4-raum">
<div class="lp-h4-bild" aria-hidden="true">
<div class="lp-h4-foto">
<img src={asset('startseite/hero-poster-1200.webp' as any)} srcset={`${asset('startseite/hero-poster-800.webp' as any)} 800w, ${asset('startseite/hero-poster-1200.webp' as any)} 1200w, ${asset('startseite/hero-poster-1800.webp' as any)} 1800w`} sizes="(max-width: 860px) 150vw, 62vw" alt="" width="1200" height="1200" fetchpriority="high" decoding="async" />
<span class="lp-h4-karte" class:an={heroKarten.length > 0}>{#if heroTitel.trim() || heroKarten.length}<img class="lp-h4-papier" src={asset('startseite/hero-papier.webp' as any)} alt="" />{/if}{#each heroKarten as k (k.id)}{#if k.skizze}<svg class="lp-h4-linien lp-h4-skizze {k.form}" class:weg={k.weg} style={k.vars} viewBox={k.vb} preserveAspectRatio="xMidYMid slice">{@html k.skizze}</svg>{/if}<span class="lp-h4-linien {k.form} {k.art}" class:weg={k.weg} class:lp-h4-ganz={k.ganz} style="{k.vars};{k.maske || ''}">{#if k.bild}<img class="lp-h4-lbild" srcset={k.bild} sizes={SCHAU_SIZES} alt="" />{:else}<svg class="lp-h4-lsvg" viewBox={k.vb} preserveAspectRatio="xMidYMid slice">{@html k.svg}</svg>{/if}</span>{#if k.marker === 'herz'}<svg class="lp-h4-herz {k.art}" class:weg={k.weg} class:voll={!k.form} style="{k.vars};--hk-nach:{k.nach || 0}s" viewBox="-1 -1 26 26"><path pathLength="1" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.6 2.7h2C14 6.2 15.5 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>{:else if k.marker === 'pin'}<svg class="lp-h4-herz lp-h4-pin {k.art}" class:weg={k.weg} class:voll={!k.form} style="{k.vars};--hk-nach:{k.nach || 0}s" viewBox="-1 -1 26 26"><path pathLength="1" fill-rule="evenodd" d="M12 1.5c-4.1 0-7.2 3.1-7.2 7.1 0 5.3 7.2 13.9 7.2 13.9s7.2-8.6 7.2-13.9c0-4-3.1-7.1-7.2-7.1zm0 10a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z"/></svg>{/if}{/each}<span class="lp-h4-ortung" class:an={heroLaedt && !!heroTitel.trim() && !heroKarten.some((x) => !x.weg)}></span></span>
<span class="lp-h4-licht"></span>
<span class="lp-h4-druck" bind:this={heroDruck}>{#if heroTitel.trim() || !heroKarten.some((k) => k.text || k.ganz)}<span class="lp-h4-satz">{#key heroPoster.titel}<b>{heroPoster.titel}</b>{/key}<i>{heroPoster.sub}</i><small>{heroPoster.koord}</small><em>{heroPoster.widmung}</em></span>{:else}{#each heroKarten as k (k.id)}{#if k.text}<span class="lp-h4-satz schau {k.art}" class:weg={k.weg}><b>{k.text.titel}</b><i>{k.text.sub}</i><small>{k.text.koord}</small><em>{k.text.widmung}</em></span>{/if}{/each}{/if}</span>
</div>
</div>
{#await import('#lib/startseite/hero-schaufenster.ts') then { SCHAUFENSTER }}
<div class="lp-h4-galerie" class:an={tippModus ? heroKarten.some((x) => !x.weg) : !!schau} class:halt={schauHalt || schauFokus || !fotoSichtbar} role="group" aria-label={tippModus ? 'Designs für deinen Ort' : 'Beispiel-Poster'} onpointerenter={() => (schauHalt = true)} onpointerleave={() => (schauHalt = false)} onfocusin={(e) => (schauFokus = (e.target as HTMLElement).matches(':focus-visible'))} onfocusout={() => (schauFokus = false)}>
<div class="lp-h4-g-wechsel" aria-live="polite">{#key tippModus ? `d${designNr}` : schauNr}<div class="lp-h4-g-text" in:fade={{ duration: reinesFoto() ? 0 : 900, easing: cubicInOut }} out:fade={{ duration: reinesFoto() ? 0 : 700, easing: cubicInOut }}>{#if tippModus}<b>{tippName.name}</b><span>{[tippName.sub, aktStilName].filter(Boolean).join(' · ')}</span>{:else}<b>{schau?.name}</b><span>{schau?.sub} · {schauStil}</span>{/if}</div>{/key}</div>
<div class="lp-h4-g-aktion">
<button type="button" class="lp-h4-g-los" onclick={() => (tippModus ? ortGestalten() : schauGestalten())}>Gestalten<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>
<button type="button" data-sofort class="lp-h4-g-pfeil" aria-label={tippModus ? 'Voriges Design' : 'Vorheriges Beispiel'} onclick={() => galerieGehe(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>
<button type="button" data-sofort class="lp-h4-g-pfeil" aria-label={tippModus ? 'Nächstes Design' : 'Nächstes Beispiel'} onclick={() => (tippModus ? designGehe(1) : schauGehe(1, (schauZiel + 1) % SCHAUFENSTER.length))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg></button>
</div>
<div class="lp-h4-g-spur">{#each SCHAUFENSTER as s, i (s.name)}<button type="button" data-sofort class="lp-h4-g-teil" class:fertig={i < galerieNr} class:jetzt={i === galerieNr} aria-label={tippModus ? `Design ${i + 1} von ${SCHAUFENSTER.length} zeigen` : `${s.name} zeigen (${i + 1} von ${SCHAUFENSTER.length})`} aria-current={i === galerieNr} onclick={() => galerieGehe(1, i)}>{#if i === galerieNr && schauAuto}{#key schauRunde}<i onanimationend={() => galerieGehe(1)}></i>{/key}{/if}</button>{/each}</div>
</div>
{/await}
</div>
<div class="lp-h-txt">
<h1><span class="lp-zeile" style:--z={0}><span>Die Orte deines Lebens –</span></span><span class="lp-zeile" style:--z={1}><em>an deiner Wand</em></span></h1>
<p class="lp-lead">Stadtkarten, Sternenhimmel und Sternzeichen. Du gestaltest in wenigen Minuten selbst – als Druckdatei oder als Wandbild in Galeriequalität.</p>
<div class="search lp-search" onclickcapture={heroGestalten}><input id="lq" placeholder="Ort, Adresse oder Land" autocomplete="off" enterkeyhint="search" aria-label="Ort suchen" oninput={heroTippen}><button class="btn primary" id="lgo">Gestalte deins<svg class="lp-lgo-pfeil" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button><div class="results hidden" id="lresults"></div></div>
<div class="lp-hero-sub">
<button type="button" class="lp-geo" id="lgeo"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>Mein Standort</button>
<button class="demo resume hidden" id="resumeBtn"><span class="dpin">↺</span><span><b>Weiter mit deinem Entwurf</b><small></small></span></button>
</div>
<p class="lp-hero-info">Gestalten kostenlos · Live-Vorschau · Druckdaten in 300 dpi</p>
</div>
</section>

<div class="lp-lb-huelle"><section class="lp-laufband" aria-label="Vorteile">
<div class="lp-lb-spur">{#each [0, 1] as d (d)}<div class="lp-lb-satz" aria-hidden={d === 1}>{#each LAUFBAND as t (t)}<span>{t}</span><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 0C21 13 27 19 40 20 27 21 21 27 20 40 19 27 13 21 0 20 13 19 19 13 20 0Z"/></svg>{/each}</div>{/each}</div>
</section></div>

<section class="lp-sec lp-how">
<div class="lp-head lp-head-mitte"><h2>So einfach geht's</h2><p>In vier Schritten vom Ortsnamen zum fertigen Wandbild.</p></div>
<div class="lp-how-reihe" class:laeuft={howSicht} use:sichtbar={(v) => (howSicht = v)}>
{#each SCHRITTE as st, i (st.id)}
<article class="lp-how-k" class:on={howAktiv === i} onmouseenter={() => howHover(i)}>
<span class="lp-how-wz" aria-hidden="true">{i + 1}</span>
<h3><button type="button" class="lp-how-kopf" aria-expanded={howAktiv === i} aria-controls={`lpHow${i}`} onclick={() => (howAktiv = i)}><span class="lp-how-nr">0{i + 1}</span><span class="lp-how-titel">{st.titel}</span></button></h3>
<div class="lp-how-koerper" id={`lpHow${i}`}><div class="lp-how-innen">
<p>{st.text}</p>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="lp-how-szene szene-{st.id}" aria-hidden="true" onclick={(e) => howAktiv === i && !szeneTipp(e, st.id) && st.los()} onpointerover={(e) => szeneWahl(e, st.id)} onpointerout={szeneFrei}>
{#if st.id === 'suche'}
<img class="sz-karte1" src={asset('startseite/stil-stadtplan.webp' as any)} srcset={zweiGr('startseite/stil-stadtplan.webp')} sizes={MITTEL} alt="" loading="lazy" decoding="async" />
<span class="sz-pin"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 22s-7.5-6.6-7.5-12a7.5 7.5 0 0 1 15 0c0 5.4-7.5 12-7.5 12z" fill="currentColor"/><circle cx="12" cy="10" r="2.8" fill="#fff"/></svg></span><span class="sz-ortsname">Bamberg</span>
<div class="sz-suchbox"><div class="sz-pille"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="sz-tipp" aria-label="Bamberg">{#each [...'Bamberg'] as c, n (n)}<span style:--n={n}>{c}</span>{/each}</span><i class="sz-cursor"></i></div>
<ul class="sz-liste"><li><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span><b>Bamberg</b><small>Oberfranken, Bayern</small></span></li><li><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span><b>Bamberger Dom</b><small>Domplatz, Bamberg</small></span></li></ul></div>
{:else if st.id === 'stil'}
{#each STIL_RUNDE as st2, j (st2.id)}<div class="sz-ebene" style:--j={j} style:--papier={st2.papier} style:--tinte={st2.tinte}><img src={asset(`startseite/stil-${st2.id}.webp` as any)} srcset={zweiGr(`startseite/stil-${st2.id}.webp`)} sizes={MITTEL} alt="" loading="lazy" decoding="async" /><span class="sz-titel"><i>Stil · {st2.name}</i><b>BAMBERG</b><small>49°54′ N · 10°53′ O</small></span></div>{/each}
<div class="sz-chips" data-gruppe>{#each STIL_RUNDE as st2, j (st2.id)}<span style:--j={j} data-wahl={j} title={st2.name}><img src={asset(`vorschau/live/${st2.id}.webp` as any)} alt="" loading="lazy" decoding="async" /></span>{/each}</div>
{:else if st.id === 'wand'}
<div class="sz-wand"><div class="sz-buehne"><div class="sz-rahmen3">
<div class="sz-poster3">{#each WAND as w, j (w.id)}<div class="sz-ps" style:--j={j} style:--papier={w.papier} style:--tinte={w.tinte}><img src={asset(`startseite/stil-${w.stil}.webp` as any)} srcset={zweiGr(`startseite/stil-${w.stil}.webp`)} sizes={MITTEL} alt="" loading="lazy" decoding="async" /><b>BAMBERG</b><i></i></div>{/each}<span class="sz-glanz-alu"></span><span class="sz-glanz-acryl"></span></div>
<span class="sz-call" style:--x="calc(100% + 3.5px)" style:--y="12%" style:--l="26px" style:--n={0}><i></i><u></u><span class="sz-werte">{#each WAND as w, j (w.id)}<span class="sz-wb" style:--j={j}><small>{w.c1[0]}</small><em>{w.c1[1]}</em></span>{/each}</span></span>
<span class="sz-call" style:--x="95.5%" style:--y="72%" style:--l="40px" style:--n={1}><i></i><u></u><span class="sz-werte">{#each WAND as w, j (w.id)}<span class="sz-wb" style:--j={j}><small>{w.c2[0]}</small><em>{w.c2[1]}</em></span>{/each}</span></span>
<span class="sz-masz"><span class="sz-werte">{#each WAND as w, j (w.id)}<em style:--j={j}>{w.b} × {w.h} cm · {w.preis}</em>{/each}</span></span>
</div></div><div class="sz-arten" data-gruppe>{#each WAND as w, j (w.id)}<span class="sz-art-{w.art}" style:--j={j} data-wahl={j} title={w.c1[1]}></span>{/each}</div></div>
{:else}
<span class="sz-bg-druck"></span><span class="sz-bg-wand"></span>
<div class="sz-kasse2">
<div class="sz-weg"><span data-wahl="0">Druckdatei</span><span data-wahl="1">Wandbild</span><i></i></div>
<div class="sz-phase sz-ph-dl">
<div class="sz-dl-buehne"><div class="sz-dl-poster"><img src={asset('startseite/poster-n-bamberg-stadtplan.webp' as any)} srcset={zweiGr('startseite/poster-n-bamberg-stadtplan.webp')} sizes={MITTEL} alt="" loading="lazy" decoding="async" /><span class="sz-scan"></span><span class="sz-dl-tag">PDF · 300 dpi</span></div>
<div class="sz-dl-datei"><svg viewBox="0 0 32 40" width="30" height="38"><path d="M3 2h18l8 8v28H3z" fill="var(--c-accent)"/><path d="M21 2v8h8" fill="var(--c-accent-ink)"/><text x="16" y="29" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff" font-family="Inter, sans-serif">PDF</text></svg><span><b>Bamberg_30x40.pdf</b><small>✓ Sofort auf deinem Gerät · {preisVon('download', '30x40')}</small></span></div></div>
<div class="sz-dl-knopf"><span class="sz-dl-text"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Herunterladen</span><svg class="sz-dl-ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/></svg><svg class="sz-dl-pfeil" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v12M7 12l5 5 5-5"/></svg><svg class="sz-dl-haken" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>
</div>
<div class="sz-phase sz-ph-wand">
<div class="sz-dl-buehne sz-wb-buehne"><div class="sz-wb-poster"><img src={asset('startseite/poster-n-forchheim-hochzeit.webp' as any)} srcset={zweiGr('startseite/poster-n-forchheim-hochzeit.webp')} sizes={MITTEL} alt="" loading="lazy" decoding="async" /><span class="sz-wb-tag">Holzrahmen · 30 × 40</span></div>
<div class="sz-wb-arten">{#each ['poster', 'gerahmt', 'alu', 'acryl'] as k (k)}<span class="sz-wb-art-{k}"><svg viewBox="0 0 40 40" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round">{@html PICON[k]}</svg></span>{/each}</div>
<div class="sz-wb-karte"><span class="sz-wb-mini"><img src={asset('startseite/poster-n-forchheim-hochzeit.webp' as any)} srcset={zweiGr('startseite/poster-n-forchheim-hochzeit.webp')} sizes={KLEIN} alt="" loading="lazy" decoding="async" /></span><span><b>Holzrahmen · Natur</b><small>30 × 40 cm · {preisVon('gerahmt', '30x40')}</small></span></div></div>
<div class="sz-wb-knopf"><span class="sz-wb-t1"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 7h12l-1 12H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>In den Warenkorb</span><span class="sz-wb-t2"><b class="sz-korb"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 7h12l-1 12H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><u>1</u></b>Im Warenkorb</span></div>
</div>
</div>
{/if}
</div>
</div></div>
<button type="button" class="lp-how-los" tabindex={howAktiv === i ? 0 : -1} onclick={(e) => (howAktiv === i ? losKlick(e, st.los) : (howAktiv = i))}><span>{st.los_text}</span><i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 17 17 7M9 7h8v8"/></svg></i></button>
{#if howAktiv === i}<span class="lp-how-zeit" onanimationend={() => (howAktiv = (i + 1) % SCHRITTE.length)}></span>{/if}
</article>
{/each}
</div>
</section>

<section class="lp-sec lp-designs" id="lpDesigns">
<div class="lp-head lp-head-zeile"><div><h2>Beliebte Designs</h2><p>Antippen – das Poster öffnet sich fertig gestaltet. Danach ist alles änderbar.</p></div>
<div class="lp-pfeile"><button type="button" aria-label="Zurück" onclick={() => blaettern(-1)}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M15 5l-7 7 7 7" /></svg></button><button type="button" aria-label="Weiter" onclick={() => blaettern(1)}><svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 5l7 7-7 7" /></svg></button></div></div>
<div class="bsp-strip" id="bspStrip" onscroll={streifenFortschritt}></div>
<div class="lp-fortschritt" aria-hidden="true"><i style:width={`${Math.round(fortschritt * 100)}%`}></i></div>
</section>

<section class="lp-sec lp-sterne" id="lpSterne" data-nur-neu use:sternbilderLaden>
<div class="lp-head lp-head-zeile"><div><h2>Sternzeichen &amp; Sternenhimmel</h2><p>Dein Sternzeichen in seiner echten Form – oder der Himmel über deinem Ort an einem besonderen Tag.</p></div>
<div class="lp-sb-farben" role="radiogroup" aria-label="Farbe der Vorschau">{#each Object.entries(SB_FARBEN) as [id, [name, f, t]] (id)}<button type="button" role="radio" aria-checked={sbFarbe === id} aria-label={name} title={name} class:on={sbFarbe === id} style:--f={f} style:--t={t} onclick={() => (sbFarbe = id as typeof sbFarbe)}></button>{/each}</div></div>
<div class="lp-sb-raster">
{#each sbAlle ? SB_ZEICHEN : SB_ZEICHEN.slice(0, 6) as [id, name, zeit] (id)}<button type="button" class="lp-sb" onclick={() => sternbildStarten(id)} style:--papier={SB_FARBEN[sbFarbe][1]} style:--tinte={SB_FARBEN[sbFarbe][2]}><span class="lp-sb-poster">{#if sbMod}<svg viewBox="0 0 300 300" aria-hidden="true">{@html sbMod.sternbildSVG({ id, farbe: sbFarbe, kreis: true, fern: true }, 0, 0, 300, 300)}</svg>{/if}<b>{name}</b></span><span class="lp-sb-zeit">{zeit}</span></button>{/each}
</div>
{#if !sbAlle}<button type="button" class="lp-alle lp-sb-alle" onclick={() => (sbAlle = true)}>Alle 12 Sternzeichen anzeigen ›</button>{/if}
<div class="lp-sb-fuss">
<div class="lp-sb-mehr"><span>Weitere Sternbilder:</span>{#each [['UMa', 'Großer Wagen'], ['Ori', 'Orion'], ['Cas', 'Kassiopeia'], ['UMi', 'Kleiner Wagen'], ['Cyg', 'Schwan'], ['Cru', 'Kreuz des Südens']] as [id, name] (id)}<button type="button" onclick={() => sternbildStarten(id)}>{name}</button>{/each}</div>
<button type="button" class="btn primary lp-sb-himmel" onclick={() => gestaltenMit('sterne')}>Sternenhimmel über deinem Ort<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>
</div>
</section>

<section class="lp-sec" data-nur-alt>
<div class="lp-head"><h2>Mehr als eine Karte</h2><p>Sechs Motive, alle im gleichen Editor.</p></div>
<div class="lp-motive">
{#each MOTIVE as [id, titel, text] (id)}<button type="button" onclick={() => beispiel(id)}><img src={asset(`beispiele/${id}.webp` as any)} alt="" loading="lazy" decoding="async" /><b>{titel}</b><span>{text}</span></button>{/each}
</div>
</section>

<section class="lp-sec lp-fdw" id="lpProdukte">
<div class="lp-head lp-head-zeile"><div><h2>Für deine Wand</h2><p>Poster, Rahmen, Leinwand, Alu oder Acryl – vor dem Kauf maßstäblich im Raum ansehen.</p></div>
<div class="lp-reiter" role="tablist" aria-label="Für deine Wand">{#each WAND_REITER as [k, name] (k)}<button type="button" role="tab" id={`lpFdw-${k}`} aria-controls={`lpFdwP-${k}`} aria-selected={wandReiter === k} tabindex={wandReiter === k ? 0 : -1} class:on={wandReiter === k} onclick={() => (wandReiter = k)} onkeydown={reiterTaste} data-nur-neu={k === 'material' ? undefined : true}>{name}</button>{/each}</div></div>
<div class="lp-fdw-teil" role="tabpanel" id="lpFdwP-material" aria-labelledby="lpFdw-material" hidden={wandReiter !== 'material'}>
<div class="lp-raum">
<figure class="lp-raum-bild"><img src={asset('startseite/raum-frau-1200.webp' as any)} srcset={`${asset('startseite/raum-frau-700.webp' as any)} 700w, ${asset('startseite/raum-frau-1200.webp' as any)} 1200w`} sizes="(max-width: 860px) 100vw, 46vw" alt="Frau stellt ein gerahmtes Stadtplan-Poster auf ein Wandregal im hellen Wohnzimmer" width="1200" height="1116" loading="lazy" decoding="async" /></figure>
<div class="lp-raum-txt">
<h3>Dein Ort, so wie du ihn gestaltest</h3>
<ul class="lp-raum-liste"><li>Dein Ort, dein Herz, deine Widmung – genau so gedruckt, wie du es gestaltest.</li><li>Holzrahmen in Natur, Schwarz oder Weiß.</li><li>Formate von A4 bis 70 × 100 cm.</li></ul>
<button type="button" class="btn primary" onclick={zurSuche}>Eigenes Poster gestalten</button>
</div>
</div>
<div class="lp-prod">
{#each PROD as [k, name, d] (k)}<div><svg viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">{@html PICON[k]}</svg><b>{name}</b><span>{d}</span><em>ab {abNeu(k)}</em></div>{/each}
</div>
<p class="lp-note">Endpreise, keine Umsatzsteuer nach § 19 UStG. Bestellen startet in Kürze – die Druckdatei kannst du schon heute herunterladen.</p>
<div class="lp-leinwand" id="lpLeinwand">
<div class="lp-lw-bild" aria-hidden="true">
<div class="lp-lw-keil"><div class="lp-lw-front"><img src={asset('startseite/poster-n-bamberg-stadtplan.webp' as any)} srcset={zweiGr('startseite/poster-n-bamberg-stadtplan.webp')} sizes={MITTEL} alt="" loading="lazy" decoding="async" /></div><div class="lp-lw-seite"></div><div class="lp-lw-unten"></div></div>
</div>
<div class="lp-lw-txt">
<p class="lp-lw-neu">Neu im Sortiment</p>
<h3>Dein Kartenposter auf Leinwand</h3>
<p>Deine Karte auf strukturierter Leinwand, um einen Keilrahmen aus Holz gespannt – mit sichtbarer Kante, ganz ohne Glas und Rahmen. Wirkt wie ein Gemälde und ist fertig zum Aufhängen.</p>
<ul class="lp-raum-liste"><li>Fein strukturierte Leinwand, matt und blendfrei</li><li>Keilrahmen aus Holz, ca. 2 cm tief</li><li>Von 30 × 30 bis 70 × 100 cm, ab {abNeu('leinwand')}</li></ul>
<button type="button" class="btn primary" data-sofort onclick={() => gestaltenMit('leinwand')}>Leinwand gestalten</button>
</div>
</div>
</div>
<div class="lp-fdw-teil lp-groesse" role="tabpanel" id="lpFdwP-groesse" aria-labelledby="lpFdw-groesse" hidden={wandReiter !== 'groesse'} data-nur-neu>
<p class="lp-fdw-satz">Alle Formate maßstabsgetreu an einer 3,40 m breiten Wand.</p>
<div class="lp-gr">
<div class="lp-gr-wahl">
<div class="lp-gr-gruppe" role="radiogroup" aria-label="Format">{#each GROESSEN as [k, name] (k)}<button type="button" role="radio" aria-checked={grK === k} class:on={grK === k} onclick={() => (grK = k)}>{name}</button>{/each}</div>
<div class="lp-gr-gruppe lp-gr-moebel" role="radiogroup" aria-label="Möbel darunter">{#each Object.entries(MOEBEL) as [k, m] (k)}<button type="button" role="radio" aria-checked={grMoebel === k} class:on={grMoebel === k} onclick={() => (grMoebel = k as 'sofa' | 'sideboard')}>über {m.name === 'Sofa' ? 'dem Sofa' : 'dem Sideboard'}</button>{/each}</div>
<dl class="lp-gr-daten"><div><dt>Format</dt><dd>{grG[1]} cm</dd></div><div><dt>Poster</dt><dd>{preisVon('poster', grK)}</dd></div><div><dt>Mit Holzrahmen</dt><dd>{preisVon('gerahmt', grK)}</dd></div></dl>
<p class="lp-gr-tipp"><b>{grAnteil} % der {MOEBEL[grMoebel].name}breite.</b> {grHinweis}</p>
<button type="button" class="btn primary" onclick={zurSuche}>Poster in {grG[1]} gestalten</button>
</div>
<div class="lp-gr-wand" aria-hidden="true" style:--b={grG[2]} style:--h={grG[3]} style:--mb={MOEBEL[grMoebel].b} style:--mh={MOEBEL[grMoebel].h}>
<span class="lp-gr-poster"><img src={asset('startseite/stil-stadtplan.webp' as any)} srcset={zweiGr('startseite/stil-stadtplan.webp')} sizes={KLEIN} alt="" loading="lazy" decoding="async" /><small>{grG[1]}</small></span>
<span class="lp-gr-m lp-gr-{grMoebel}"><i></i></span>
<span class="lp-gr-pflanze"></span>
<span class="lp-gr-boden"></span>
</div>
</div>
</div>
<div class="lp-fdw-teil lp-wand" role="tabpanel" id="lpFdwP-wand" aria-labelledby="lpFdw-wand" hidden={wandReiter !== 'wand'} data-nur-neu>
<div class="lp-wand-bild" aria-hidden="true"><div class="lp-wand-handy"><div class="lp-wand-foto">
<span class="lp-wand-tuer"></span>
<span class="lp-wand-mass"><i></i><b>80 cm</b><i></i></span>
<span class="lp-wand-poster"><img src={asset('startseite/stil-vintage.webp' as any)} srcset={zweiGr('startseite/stil-vintage.webp')} sizes={KLEIN} alt="" loading="lazy" decoding="async" /></span>
<span class="lp-wand-kommode"></span>
<span class="lp-wand-etikett">30 × 40 cm · echte Größe</span>
</div><div class="lp-wand-leiste"><span>Holz Natur</span><span class="an">Schwarz</span><span>Weiß</span></div></div></div>
<div class="lp-wand-txt">
<div class="lp-head"><h3>Probier es an <em>deiner</em> Wand</h3><p>Fotografiere die Wand, an die das Poster soll – wir zeigen es dort in echter Größe, mit dem Rahmen deiner Wahl.</p></div>
<ol class="lp-wand-schritte"><li><b>Foto machen</b><span>Einfach die Wand fotografieren, gern mit Sofa oder Kommode im Bild.</span></li><li><b>Maßstab setzen</b><span>Zwei Punkte an etwas mit bekannter Länge, etwa der Tür.</span></li><li><b>Schieben &amp; vergleichen</b><span>Größe, Rahmen und Platz ausprobieren, bis es passt.</span></li></ol>
<div class="lp-wand-aktion"><button type="button" class="btn primary" onclick={() => gestaltenMit('wand')}>An meiner Wand ausprobieren</button><small>Dein Foto bleibt auf deinem Gerät.</small></div>
</div>
</div>
</section>

<section class="lp-sec lp-anlass lp-schenken">
<div class="lp-head lp-head-mitte"><h2>Zum Verschenken</h2><p>Anlass wählen, Ort eintippen – Stil, Markierung und Widmung sind schon passend gesetzt.</p></div>
<div class="lp-fuer" role="group" aria-label="Für wen?" data-nur-neu>{#each FUER as [k, name] (k)}<button type="button" class:on={anlFuer === k} aria-pressed={anlFuer === k} onclick={() => (anlFuer = k)}>{name}</button>{/each}</div>
<div class="occ occ-landing" data-occ data-fuer={anlFuer} aria-label="Anlass (optional)"></div>
<div class="lp-gs" data-nur-neu>
<div class="lp-gs-text">
<h3>Den Lieblingsort nicht kennen? <em>Gutschein verschenken.</em></h3>
<p>Ab {GUTSCHEIN.werte[0]} € – gestaltet wird von der beschenkten Person selbst. Den Code und eine schöne Karte zum Ausdrucken gibt es sofort nach dem Kauf.</p>
<button type="button" class="btn primary" onclick={() => gutschein()}>Gutschein verschenken</button>
</div>
<div class="lp-gs-karte" aria-hidden="true"><span class="lp-gs-streifen"><svg viewBox="-20 -20 40 38" width="44" height="44"><path d="M0 15C-9 8-17 1-17-8C-17-14-12-18-7-18C-3-18-1-16 0-13C1-16 3-18 7-18C12-18 17-14 17-8C17 1 9 8 0 15Z" fill="currentColor"/></svg></span><span class="lp-gs-inhalt"><small>GESCHENKGUTSCHEIN</small><b>50 €</b><em>für euren Lieblingsort</em><code>KS-····-····</code></span></div>
</div>
</section>

<section class="lp-sec lp-faq">
<div class="lp-head"><h2>Häufige Fragen</h2></div>
<details><summary>Kann ich wirklich jeden Ort wählen?</summary><p>Ja – jedes Dorf, jede Stadt und jede Adresse weltweit. Die Kartendaten stammen aus OpenStreetMap und sind sehr detailliert, gerade auch auf dem Land.</p></details>
<details><summary>Brauche ich ein Konto?</summary><p>Nein. Dein Entwurf wird automatisch in deinem Browser gemerkt, und per Link kannst du ihn auf einem anderen Gerät öffnen oder teilen.</p></details>
<details><summary>Welche Dateien bekomme ich?</summary><p>Ein druckfertiges PDF mit 3 mm Beschnitt (bis 300 dpi) für die Druckerei und ein hochaufgelöstes PNG.</p></details>
<details><summary>Kann ich direkt bestellen?</summary><p>Die Bestellung von Postern, Holzrahmen, Alu-Dibond und Acrylglas startet in Kürze. Bis dahin kannst du die Druckdatei herunterladen und selbst drucken lassen.</p></details>
<button type="button" class="lp-link" onclick={() => document.getElementById('chatBtn')?.click()}>Weitere Fragen? Frag unseren Hilfe-Chat ›</button>
</section>

<section class="lp-cta">
<h2>Welchen Ort willst du verewigen?</h2>
<button type="button" class="btn" onclick={zurSuche}>Jetzt Poster gestalten</button>
</section>

<footer class="lp-foot">
<div class="lp-foot-spalten">
<div class="lp-foot-marke"><span class="lp-nav-logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5"/><path d="M1.5 10.5 6 7l3 2.5 5.5-4"/></svg></span><b>Kartenstudio</b><p>Kartenposter von jedem Ort der Welt – selbst gestaltet, vor dem Kauf an der eigenen Wand geprüft.</p><button type="button" class="btn primary" onclick={zurSuche}>Poster gestalten</button></div>
<nav aria-label="Gestalten"><h3>Gestalten</h3><button type="button" onclick={zurSuche}>Stadtkarte</button><button type="button" data-nur-neu onclick={() => gestaltenMit('sterne')}>Sternenhimmel</button><button type="button" data-nur-neu onclick={() => zuAbschnitt('#lpSterne')}>Sternzeichen</button><button type="button" data-nur-neu onclick={() => gestaltenMit('himmel')}>Karte + Sternenhimmel</button><button type="button" data-nur-neu onclick={() => gestaltenMit('wand')}>An deiner Wand</button><button type="button" onclick={() => zuAbschnitt('#lpDesigns')}>Beispiele</button><a href={resolve('/wandgeschichten')}>Wandgeschichten</a><button type="button" data-nur-neu onclick={() => gutschein()}>Gutschein</button></nav>
<nav aria-label="Anlässe" data-nur-neu><h3>Anlässe</h3>{#each ANL_LISTE.slice(0, 6) as a (a.k)}<button type="button" onclick={() => anlass(a.k)}>{a.name}</button>{/each}</nav>
<nav aria-label="Beliebte Orte" class="lp-foot-orte" data-nur-neu><h3>Beliebte Orte</h3>{#each [...TOP_ORTE.de.slice(0, 5), ...TOP_ORTE.at.slice(0, 2)] as o (o.slug)}<a href={resolve('/poster/[ort]', { ort: o.slug })} data-sveltekit-reload>{o.name}</a>{/each}<a class="orte-link" href={resolve('/poster')} data-sveltekit-reload>Weitere Orte ›</a></nav>
<nav aria-label="Hilfe und Rechtliches"><h3>Hilfe</h3><button type="button" onclick={() => zuAbschnitt('.lp-faq')}>Häufige Fragen</button><button type="button" onclick={() => document.getElementById('chatBtn')?.click()}>Hilfe-Chat</button><button type="button" data-hinweis>Feedback &amp; Ideen</button><button type="button" data-meine data-nur-neu>Meine Poster</button><a href={resolve('/impressum')} data-sveltekit-reload>Impressum</a><a href={resolve('/datenschutz')} data-sveltekit-reload>Datenschutz</a><a href={resolve('/agb')} data-sveltekit-reload>AGB</a><a href={resolve('/lizenzen')} data-sveltekit-reload>Lizenzen</a></nav>
</div>
<div class="lp-foot-unten"><small>© {new Date().getFullYear()} Kartenstudio</small><small>Kartendaten © OpenStreetMap-Mitwirkende</small></div>
</footer>
</div>
</section>
</div>

<div class="bsp-ov" id="favOverlay" hidden><div class="bsp-panel fav-panel" role="dialog" aria-modal="true" aria-labelledby="favTitel">
<div class="bsp-ph"><div><b id="favTitel">Favoriten vergleichen</b><small>Antippen übernimmt den Entwurf.</small></div><button class="ibtn" id="favClose" aria-label="Schließen">✕</button></div>
<div class="fav-cmpgrid" id="favCmpGrid"></div></div></div>
<div class="bsp-ov" id="bspOverlay" hidden><div class="bsp-panel" role="dialog" aria-modal="true" aria-labelledby="bspTitel">
<div class="bsp-ph"><div><b id="bspTitel">Beispiele zur Inspiration</b><small>Antippen übernimmt den Look für deinen Ort – Stil, Design und Motiv.</small></div><button class="ibtn" id="bspClose" aria-label="Schließen">✕</button></div>
<div class="bsp-grid" id="bspGrid"></div></div></div>

<NavSuche bind:offen={sucheAuf} aktionen={sucheAktionen} />

{#if aktionAuf}
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="lp-aktion-huelle" role="presentation" onclick={(e) => e.target === e.currentTarget && aktionZu()}>
<div class="lp-aktion" role="dialog" aria-modal="true" aria-labelledby="aktionTitel" aria-describedby="aktionText" tabindex="-1" bind:this={aktionEl} onkeydown={aktionTaste}>
<button type="button" class="lp-aktion-zu" data-sofort aria-label="Schließen" onclick={aktionZu}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
<div class="lp-aktion-bild" aria-hidden="true">
<span class="lp-aktion-kreis"><img src={asset('startseite/stil-vintage.webp' as any)} srcset={zweiGr('startseite/stil-vintage.webp')} sizes={KLEIN} alt="" width="500" height="625" loading="lazy" decoding="async" /><span class="lp-aktion-herz"><svg viewBox="-20 -20 40 38" width="22" height="22"><path d="M0 15C-9 8-17 1-17-8C-17-14-12-18-7-18C-3-18-1-16 0-13C1-16 3-18 7-18C12-18 17-14 17-8C17 1 9 8 0 15Z" fill="currentColor"/></svg></span></span>
<svg class="lp-aktion-ring" viewBox="0 0 200 200"><defs><path id="aktionKreis" d="M100 100m-86 0a86 86 0 1 1 172 0a86 86 0 1 1-172 0"/></defs><text><textPath href="#aktionKreis" textLength="538" lengthAdjust="spacing">Geschenkidee · Dein Lieblingsort · Geschenkidee · Dein Lieblingsort · </textPath></text></svg>
<span class="lp-aktion-preis"><small>gerahmt</small><b>ab {abNeu('gerahmt')}</b></span>
</div>
<div class="lp-aktion-text">
<h2 id="aktionTitel">Verschenke einen Ort, <em>der etwas bedeutet.</em></h2>
<p id="aktionText">Wo ihr euch kennengelernt habt, das erste Zuhause, das Heimatdorf: In wenigen Minuten wird daraus ein Poster mit Herz und Widmung.</p>
<form class="lp-aktion-suche" onsubmit={aktionSuchen}><input bind:value={aktionOrt} placeholder="Welcher Ort soll es sein?" aria-label="Ort für das Poster" enterkeyhint="go" autocomplete="off" /><button type="submit" class="btn primary" data-sofort>Los geht's</button></form>
<div class="lp-aktion-weiter"><button type="button" class="lp-aktion-gs" onclick={() => ((aktionAuf = false), gutschein())}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-1.5-3-5-4-5.5-2S9 8 12 8c3 0 6-.5 5.5-2s-4-1-5.5 2z"/></svg>Lieber einen Gutschein verschenken</button><button type="button" class="lp-aktion-nein" data-sofort onclick={aktionZu}>Nein, danke</button></div>
</div>
</div>
</div>
{/if}
<div class="chat" id="chat" role="dialog" aria-label="Hilfe-Chat" aria-hidden="true">
<div class="chat-h"><div><b>Kartenstudio-Hilfe</b><small id="chatMode">Antwortet sofort</small></div><button class="ibtn" id="chatX" aria-label="Chat schließen">✕</button></div>
<div class="chat-log" id="chatLog" aria-live="polite"></div>
<form class="chat-f" id="chatForm"><input id="chatIn" class="inp" type="text" autocomplete="off" maxlength="500" placeholder="Deine Frage …" enterkeyhint="send"><button class="btn primary" type="submit" aria-label="Senden">➤</button></form>
</div>

<div class="picker hidden" id="picker">
<div class="pk">
<div class="pkh">
<div class="search"><input id="q" placeholder="Ort suchen …" autocomplete="off"><button class="btn sm primary" id="go">Suchen</button><div class="results hidden" id="results"></div></div>
<div class="seg" id="fmt1"><button data-a="0.8805" class="on">8 : 7</button><button data-a="1">1 : 1</button><button data-a="1.25">4 : 5</button><button data-a="1.3333">3 : 4</button><button data-a="0.6667">3 : 2</button></div>
<input type="hidden" id="aspect" value="0.8805">
<button class="ibtn" id="pClose" title="Schließen">✕</button>
</div>
<div id="mapwrap"><div id="map"></div><div id="frameov"></div>
<div id="loader"><div class="lt" id="loadText">Wir rollen die Landkarte aus …</div><div class="bar"><i id="loadBar"></i></div><div class="ls" id="loadSub">Daten kommen frisch aus OpenStreetMap</div></div>
<div id="maperr">Die Karte konnte nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.</div></div>
<div class="pkf">
<div class="info"><b>Karte verschieben und zoomen</b>, bis dein Ausschnitt im Rahmen liegt. <span id="sizeinfo"></span><div id="pStatus"></div></div>
<button class="btn" id="pCancel">Abbrechen</button>
<button class="btn accent" id="gen">✓ Ausschnitt übernehmen</button>
</div>
</div>
</div>
<NachOben ziel="landing" />
