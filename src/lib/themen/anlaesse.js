// Anlass-Vorlagen: ein Klick wählt passenden Stil, Design, Markierung und Widmung.
// Die Werte sind bewusst nur ein Startpunkt – alles bleibt danach frei änderbar.

/**
 * @typedef {{ name: string, desc: string, icon: string, preset: string, design: string,
 *   pin: string|null, pinColor: string, note: string, fx?: {paper?: boolean, vig?: boolean}, bg?: string,
 *   ask: string, neu: AnlassNeu, fuer: string[] }} Anlass
 * `fuer` = für wen (Filter auf der Startseite): paar, familie, freunde, selbst, firma
 */
/**
 * Fassung für den neuen Editor (Live-Karte): Kartenstil aus LIVE_STILE, Markierung mit Beschriftung,
 * `haus` = danach direkt „Haus antippen“ anbieten.
 * @typedef {{ stil: string, desc: string, pin: string|null, pinColor: string, label?: string, note: string, haus?: boolean }} AnlassNeu
 */

/** @type {Record<string, Anlass>} */
export const ANLAESSE = {
	hochzeit: {
		fuer: ['paar', 'familie', 'freunde'],
		name: 'Hochzeit',
		desc: 'Herzform, zarte Farben, Herz-Markierung',
		icon: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
		preset: 'umriss',
		design: 'herz',
		pin: 'herz',
		pinColor: '#d64545',
		note: 'Hier haben wir Ja gesagt',
		fx: { paper: true },
		bg: '#faf6f0',
		ask: 'Wo habt ihr geheiratet?',
		neu: { stil: 'vintage', desc: 'Warmer Vintage-Look, Herz an eurem Ort, Widmung', pin: 'herz', pinColor: '#d64545', label: 'Hier haben wir Ja gesagt', note: 'Für immer verbunden' }
	},
	geburt: {
		fuer: ['familie', 'freunde'],
		name: 'Geburt',
		desc: 'Rund, sanftes Pastell, Stern',
		icon: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
		preset: 'pastell',
		design: 'kreiskoord',
		pin: 'stern',
		pinColor: '#2f6fe4',
		note: 'Willkommen auf der Welt',
		ask: 'Wo wurde euer Kind geboren?',
		neu: { stil: 'sand', desc: 'Sanfter Sandton mit Stern und Geburtsdatum', pin: 'stern', pinColor: '#c9a227', note: 'Willkommen auf der Welt' }
	},
	liebe: {
		fuer: ['paar'],
		name: 'Liebe & Jahrestag',
		desc: 'Wo alles begann – mit Herz und Datum',
		icon: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M9.5 10.5h5"/>',
		preset: 'pastell',
		design: 'kreiskoord',
		pin: 'herz',
		pinColor: '#d64545',
		note: 'Hier hat alles begonnen',
		ask: 'Wo habt ihr euch kennengelernt?',
		neu: { stil: 'tusche', desc: 'Tusche mit rotem Herz – dort, wo ihr euch kennengelernt habt', pin: 'herz', pinColor: '#c0392b', label: 'Hier hat alles begonnen', note: 'Unser erster gemeinsamer Tag' }
	},
	geburtstag: {
		fuer: ['familie', 'freunde', 'selbst'],
		name: 'Geburtstag',
		desc: 'Der Lieblingsort als Geschenk',
		icon: '<rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M3 10h18M12 10v10M12 10c-2-4-6-4-6-1.5S10 10 12 10zm0 0c2-4 6-4 6-1.5S14 10 12 10z"/>',
		preset: 'minimal',
		design: 'galeriekoord',
		pin: 'stern',
		pinColor: '#c9a227',
		note: 'Alles Gute zum Geburtstag',
		ask: 'Welcher Ort bedeutet dem Geburtstagskind viel?',
		neu: { stil: 'waldgruen', desc: 'Ruhiges Waldgrün mit goldenem Stern und Glückwunsch', pin: 'stern', pinColor: '#c9a227', note: 'Alles Gute zum Geburtstag' }
	},
	zuhause: {
		fuer: ['paar', 'familie', 'freunde', 'selbst'],
		name: 'Neues Zuhause',
		desc: 'Klar und modern mit Koordinaten',
		icon: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
		preset: 'minimal',
		design: 'galeriekoord',
		pin: 'pin',
		pinColor: '#262c3a',
		note: 'Unser Zuhause',
		ask: 'Wo wohnt ihr?',
		neu: { stil: 'stadtplan', desc: 'Klarer Stadtplan, euer Haus farbig hervorgehoben', pin: null, pinColor: '#d64545', note: 'Unser Zuhause', haus: true }
	},
	heimat: {
		fuer: ['familie', 'selbst'],
		name: 'Heimatdorf',
		desc: 'Das Siegritz-Original: Navy-Balken, Fraktur',
		icon: '<path d="M3 20h18"/><path d="M6 20V10l4-3 4 3v10"/><path d="M14 20v-6l4-3 3 2v7"/>',
		preset: 'umriss',
		design: 'siegritz',
		pin: null,
		pinColor: '#d64545',
		note: '',
		ask: 'Wie heißt dein Heimatort?',
		neu: { stil: 'navy', desc: 'Das Original: Navy-Linien, schlicht und zeitlos', pin: null, pinColor: '#d64545', note: '' }
	},
	urlaub: {
		fuer: ['paar', 'freunde', 'selbst'],
		name: 'Urlaub',
		desc: 'Sonnige Farben im Polaroid-Look',
		icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
		preset: 'mittelmeer',
		design: 'polaroid',
		pin: 'stern',
		pinColor: '#c9a227',
		note: 'Unser schönster Sommer',
		ask: 'Wo wart ihr im Urlaub?',
		neu: { stil: 'koenigsblau', desc: 'Kräftiges Blau mit goldenem Stern', pin: 'stern', pinColor: '#c9a227', note: 'Unser schönster Sommer' }
	},
	verein: {
		fuer: ['firma'],
		name: 'Firma & Verein',
		desc: 'Kräftig mit Balken oben',
		icon: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
		preset: 'dunkel',
		design: 'balkenoben',
		pin: 'punkt',
		pinColor: '#c9a227',
		note: '',
		ask: 'Wo ist euer Verein oder eure Firma?',
		neu: { stil: 'schwarz', desc: 'Schwarz-weiß und kräftig, mit Punkt am Vereinsheim', pin: 'punkt', pinColor: '#c9a227', label: 'Vereinsheim', note: '' }
	}
};
