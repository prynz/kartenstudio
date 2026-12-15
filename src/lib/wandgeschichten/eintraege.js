// „Wandgeschichten“ – Ideen-Seite im Pinnwand-Stil (/wandgeschichten).
// Neue Idee = ein Eintrag in EINTRAEGE. Die Seite ordnet, filtert und verlinkt alles selbst.
//
// Arten:
//  - 'raum'   Raumfoto mit LEEREM Poster (static/wandgeschichten/<bild>-{800,1400}.webp) + echte Poster,
//             die per Prozentangaben genau aufs Papier gesetzt werden (später animierbar wie der Hero).
//             Papierflächen werden einmal je Raumfoto in RAEUME vermessen.
//  - 'poster' ein fertiges Poster (Bild aus static/…, Seitenverhältnis 3:4)
//  - 'foto'   ein fertiges Foto (Poster ist schon im Bild)
//
// themen: Filter-Chips (THEMEN). ort = Slug aus seo/alle-orte.js, stil = id aus karte/live-stile.js,
// anlass = Schlüssel aus themen/anlaesse.js (bringt Herz/Widmung mit, sein Stil gewinnt).

/** @typedef {{ x: number, y: number, w: number, h: number, r?: number, voll?: boolean }} Flaeche  Papierfläche in % des Raumfotos (r = Drehung in Grad um die Mitte, für Flat Lays; voll = Poster füllt das Blatt, Seiten minimal beschnitten) */
/** @typedef {{ b: number, h: number, papier: Flaeche[], maske?: string }} Raum  maske = PNG (Alpha) in Bildgröße: Poster nur dort, wo Papier sichtbar ist (Blumen/Schere liegen darüber) */

/** Vermessene Raumfotos (Artlist, eigene Erzeugung): Papierflächen in % (links, oben, Breite, Höhe) */
/** @type {Record<string, Raum>} */
export const RAEUME = {
	'regal-japandi': { b: 1856, h: 2304, papier: [{ x: 28.34, y: 25.61, w: 43.21, h: 50.22 }] },
	'schlafzimmer-paar': {
		b: 2400,
		h: 1792,
		papier: [
			{ x: 29.67, y: 10.1, w: 18.63, h: 34.04 },
			{ x: 52.33, y: 10.1, w: 18.5, h: 34.04 }
		]
	},
	// Runde 2 „nah“ (Prompts in docs/ki-mockup-prompts.md): Poster füllen 30–55 % der Bildhöhe
	'flur-galerie': {
		b: 2048,
		h: 2048,
		papier: [
			{ x: 32.67, y: 20.75, w: 34.72, h: 49.02 }, // Mitte (groß) – zuerst, damit poster[0] das Hauptmotiv ist
			{ x: 5.62, y: 30.03, w: 22.27, h: 31.74 },
			{ x: 72.17, y: 30.03, w: 22.27, h: 31.74 }
		]
	},
	'essecke-terrakotta': { b: 1856, h: 2304, papier: [{ x: 26.78, y: 16.75, w: 47.36, h: 55.47 }] },
	// Instagram-/Pinterest-Stil (Prompts A/B in docs/ki-mockup-prompts.md)
	// Flat Lay: Papier um −16,1° gedreht (Ecken gemessen), Pfingstrose + Schere liegen darüber → Maske
	'flatlay-pastell': { b: 1856, h: 2304, papier: [{ x: 20.5, y: 19.37, w: 57.81, h: 64.87, r: -16.12, voll: true }], maske: 'wandgeschichten/flatlay-pastell-maske.png' },
	'hygge-lichter': { b: 1856, h: 2304, papier: [{ x: 20.91, y: 11.94, w: 35.51, h: 38.89, voll: true }] }
};

/** Filter-Chips (Reihenfolge = Anzeige) */
export const THEMEN = [
	{ id: 'wohnzimmer', name: 'Wohnzimmer' },
	{ id: 'schlafzimmer', name: 'Schlafzimmer' },
	{ id: 'flur', name: 'Flur' },
	{ id: 'essen', name: 'Küche & Essen' },
	{ id: 'buero', name: 'Arbeitszimmer' },
	{ id: 'sets', name: 'Paare & Sets' },
	{ id: 'liebe', name: 'Liebe & Hochzeit' },
	{ id: 'heimat', name: 'Heimat' },
	{ id: 'hell', name: 'Hell & ruhig' },
	{ id: 'dunkel', name: 'Dunkel & edel' },
	{ id: 'natur', name: 'Berge & Natur' },
	{ id: 'staedte', name: 'Großstädte' }
];

// Poster in hoher Auflösung (700 px für die Pinnwand, -1400 für Detail/scharfe Bildschirme),
// erzeugt mit `node tests/wandbilder.mjs` – NICHT die kleinen Vorschaubilder aus beispiele/ bzw. orte/ (pixelig).
const W = (/** @type {string} */ key) => `wandgeschichten/poster/${key}-700.webp`;
const P = (/** @type {string} */ id) => W(id); // Beispiel aus beispiele/liste.js (BEISPIELE_NEU)
const B = P;
const O = (/** @type {string} */ slug) => W('ort-' + slug); // Ort im Stil „Stadtplan“

/**
 * @typedef {{
 *   id: string, art: 'raum'|'poster'|'foto', titel: string, text: string,
 *   raum?: keyof typeof RAEUME, poster?: string[], bild?: string, b?: number, h?: number,
 *   themen: string[], ort?: string, stil?: string, anlass?: string, raumName?: string
 * }} Eintrag
 */

/**
 * Orte außerhalb der deutschen/österreichischen Ortsliste (ALLE_ORTE), z. B. Los Angeles –
 * damit „Mit … gestalten“ trotzdem mit Name + Koordinaten in die App springt.
 * @type {Record<string, { slug: string, name: string, lat: number, lon: number, bezirk: string, landkreis: string, fs: boolean, typ: string }>}
 */
export const FREIE_ORTE = {
	'los-angeles': { slug: 'los-angeles', name: 'Los Angeles', lat: 34.0522, lon: -118.2437, bezirk: 'Kalifornien', landkreis: '', fs: false, typ: 'stadt' },
	chiemsee: { slug: 'chiemsee', name: 'Chiemsee', lat: 47.87, lon: 12.43, bezirk: 'Bayern', landkreis: '', fs: false, typ: 'stadt' }
};

/** @type {Eintrag[]} */
export const EINTRAEGE = [
	{ id: 'japandi-nachtgold', art: 'raum', raum: 'regal-japandi', poster: [P('n-nuernberg-gold')], titel: 'Nachtblau & Gold im Japandi-Raum', text: 'Ein dunkles Poster bringt Tiefe in helle Naturtöne – einfach aufs Sideboard gelehnt statt gebohrt.', themen: ['wohnzimmer', 'dunkel', 'staedte'], ort: 'nuernberg', stil: 'nachtgold', raumName: 'Wohnzimmer · Sideboard' },
	{ id: 'paar-bamberg-forchheim', art: 'raum', raum: 'schlafzimmer-paar', poster: [P('n-bamberg-stadtplan'), P('n-forchheim-hochzeit')], titel: 'Wo wir uns kennenlernten – und Ja sagten', text: 'Zwei Orte, ein Paar: links die Stadt des Kennenlernens, rechts der Ort der Hochzeit mit Herz.', themen: ['schlafzimmer', 'sets', 'liebe'], ort: 'forchheim', stil: 'tusche', anlass: 'liebe', raumName: 'Schlafzimmer · über dem Bett' },
	{ id: 'flur-staedte', art: 'raum', raum: 'flur-galerie', poster: [P('n-bamberg-stadtplan'), O('hamburg'), O('berlin')], titel: 'Galeriewand der Lebensstationen', text: 'In der Mitte die Heimat groß, links und rechts die Städte, die einen geprägt haben – alle im selben klaren Stil.', themen: ['flur', 'sets', 'staedte', 'hell'], ort: 'bamberg', stil: 'stadtplan', raumName: 'Flur · Galeriewand' },
	{ id: 'essecke-sand', art: 'raum', raum: 'essecke-terrakotta', poster: [P('n-erlangen-sand')], titel: 'Sandpapier auf Terrakotta', text: 'Warme Wand, warmes Papier: ein Herz auf dem Ort, an dem alles begann – über dem Esstisch, wo man jeden Tag zusammensitzt.', themen: ['essen', 'liebe', 'hell'], ort: 'erlangen', stil: 'sand', raumName: 'Essecke · über dem Tisch' },
	{ id: 'portrait-wien', art: 'poster', bild: O('wien'), b: 700, h: 933, titel: 'Wien im klaren Stadtplan', text: 'Die Donau als ruhiger Farbakzent, sonst nur Linien – passt zu fast jeder Einrichtung.', themen: ['hell', 'staedte'], ort: 'wien', stil: 'stadtplan' },
	{ id: 'flatlay-hochzeit', art: 'raum', raum: 'flatlay-pastell', poster: [P('n-forchheim-hochzeit')], titel: 'Pfingstrosen, Donuts und euer Ja-Ort', text: 'Ein Flat Lay wie aus dem Feed: das Hochzeitsposter zwischen Blumen und Kaffee – so sieht ein Geschenk aus, das man gern fotografiert.', themen: ['liebe', 'hell'], ort: 'forchheim', stil: 'tusche', anlass: 'liebe', raumName: 'Flat Lay · Pastell' },
	{ id: 'la-kueste', art: 'foto', bild: 'wandgeschichten/la-kueste-700.webp', b: 700, h: 869, titel: 'Kalifornien im Strandhaus', text: 'Pfirsich, Koralle und Türkis: Die Küste von Santa Monica bis Long Beach zwischen Pampasgras und Muschel – Urlaubsgefühl für jeden Tag.', themen: ['wohnzimmer', 'staedte', 'hell'], ort: 'los-angeles', stil: 'kueste', raumName: 'Wohnzimmer · Strandhaus' },
	{ id: 'chiemsee-buero', art: 'foto', bild: 'wandgeschichten/chiemsee-buero-700.webp', b: 700, h: 869, titel: 'Das Bayerische Meer überm Schreibtisch', text: 'Weißes Land, Mint fürs Wasser und ein Emblem mit Segelboot statt Titelzeile – ruhig genug fürs Arbeitszimmer, mit dem Lieblingssee im Blick.', themen: ['buero', 'natur', 'hell'], ort: 'chiemsee', stil: 'mint', raumName: 'Arbeitszimmer · Schreibtisch' },
	{ id: 'flatlay-nuernberg', art: 'foto', bild: 'wandgeschichten/flatlay-nuernberg-700.webp', b: 700, h: 869, titel: 'Fernweh in Navy & Gold', text: 'Strohtasche, Sonnenbrille, Uhr – und die Lieblingsstadt in Nachtgold. Passt zu allen, die gern unterwegs sind und doch wissen, wo Zuhause ist.', themen: ['dunkel', 'staedte'], ort: 'nuernberg', stil: 'nachtgold', raumName: 'Flat Lay · Reise' },
	{ id: 'hygge-heimat', art: 'raum', raum: 'hygge-lichter', poster: [P('n-siegritz-navy')], titel: 'Heimatdorf in der Kuschelecke', text: 'Lichterkette, Strickdecke, Tee – und das Dorf, in dem man aufgewachsen ist. Einfach mit vier Klammern an die Wand.', themen: ['schlafzimmer', 'heimat', 'hell'], ort: 'siegritz', stil: 'navy', raumName: 'Schlafzimmer · Kuschelecke' },
	{ id: 'raum-regal-hochzeit', art: 'raum', raum: 'regal-japandi', poster: [P('n-forchheim-hochzeit')], titel: 'Hochzeitsort am Lieblingsplatz', text: 'Herz auf der Kirche, das Datum darunter – ein Geschenk, das jeden Tag an den Tag erinnert.', themen: ['wohnzimmer', 'liebe', 'hell'], ort: 'forchheim', stil: 'tusche', anlass: 'liebe', raumName: 'Wohnzimmer · Sideboard' },
	{ id: 'poster-garmisch', art: 'poster', bild: B('n-garmisch-wald'), b: 700, h: 933, titel: 'Berge in Waldgrün', text: 'Höhenlinien zeichnen das Gebirge nach – ideal für Wanderer und Bergliebhaber.', themen: ['natur', 'hell'], ort: 'garmisch-partenkirchen', stil: 'waldgruen' },
	{ id: 'foto-regal-frau', art: 'foto', bild: 'startseite/raum-frau-1200.webp', b: 1200, h: 1116, titel: 'Neues Poster, neuer Platz', text: 'Lehnen statt hängen: So lässt sich das Poster jederzeit umstellen.', themen: ['wohnzimmer', 'hell'], raumName: 'Wohnzimmer · Regal' },
	{ id: 'paar-schwarz-navy', art: 'raum', raum: 'schlafzimmer-paar', poster: [P('n-regensburg-schwarz'), P('n-siegritz-navy')], titel: 'Stadt & Heimatdorf als Paar', text: 'Wo man lebt und wo man herkommt – in zwei verwandten, ruhigen Stilen.', themen: ['schlafzimmer', 'sets', 'heimat', 'dunkel'], ort: 'siegritz', stil: 'navy', raumName: 'Schlafzimmer · über dem Bett' },
	{ id: 'poster-siegritz', art: 'poster', bild: P('n-siegritz-navy'), b: 700, h: 933, titel: 'Das Heimatdorf in Navy', text: 'Auch ein kleines Dorf wird zum Kunstwerk – jedes Haus als feiner Umriss.', themen: ['heimat', 'hell'], ort: 'siegritz', stil: 'navy' },
	{ id: 'portrait-hamburg', art: 'poster', bild: O('hamburg'), b: 700, h: 933, titel: 'Hamburg mit Hafen und Alster', text: 'Viel Wasser, viele Linien – Hafenstädte wirken im Stadtplan besonders lebendig.', themen: ['staedte', 'hell'], ort: 'hamburg', stil: 'stadtplan' },
	{ id: 'raum-regal-schwarz', art: 'raum', raum: 'regal-japandi', poster: [P('n-regensburg-schwarz')], titel: 'Schwarz wie Siebdruck', text: 'Feine weiße Linien auf Schwarz – ein grafischer Akzent zwischen Holz und Pflanzen.', themen: ['wohnzimmer', 'dunkel', 'staedte'], ort: 'regensburg', stil: 'schwarz', raumName: 'Wohnzimmer · Sideboard' },
	{ id: 'flur-berge', art: 'raum', raum: 'flur-galerie', poster: [P('n-garmisch-wald'), O('berchtesgaden'), P('n-pottenstein-vintage')], titel: 'Drei Lieblingsberge im Flur', text: 'Ein großes Bergposter in der Mitte, zwei kleinere daneben – jedes Mal ein kleiner Urlaub beim Heimkommen.', themen: ['flur', 'sets', 'natur'], ort: 'garmisch-partenkirchen', stil: 'waldgruen', raumName: 'Flur · Galeriewand' },
	{ id: 'essecke-gold', art: 'raum', raum: 'essecke-terrakotta', poster: [P('n-nuernberg-gold')], titel: 'Nachtgold zur Terrakotta', text: 'Messingrahmen und goldene Linien holen das Abendlicht auch am Tag an den Esstisch.', themen: ['essen', 'dunkel', 'staedte'], ort: 'nuernberg', stil: 'nachtgold', raumName: 'Essecke · über dem Tisch' },
	{ id: 'poster-pottenstein', art: 'poster', bild: B('n-pottenstein-vintage'), b: 700, h: 933, titel: 'Vintage mit Höhenlinien', text: 'Täler und Felsen wie auf einer alten Wanderkarte.', themen: ['natur', 'heimat'], ort: 'pottenstein', stil: 'vintage' },
	{ id: 'portrait-salzburg', art: 'poster', bild: O('salzburg'), b: 700, h: 933, titel: 'Salzburg an der Salzach', text: 'Altstadt, Fluss und Berge auf einem Blatt.', themen: ['staedte', 'hell'], ort: 'salzburg', stil: 'stadtplan' },
	{ id: 'poster-erlangen-sand', art: 'poster', bild: B('n-erlangen-sand'), b: 700, h: 933, titel: 'Hier hat alles begonnen', text: 'Sandfarbenes Papier, ein Herz und eine persönliche Zeile.', themen: ['liebe', 'hell'], ort: 'erlangen', stil: 'sand' },
	{ id: 'paar-gold-stadtplan', art: 'raum', raum: 'schlafzimmer-paar', poster: [P('n-nuernberg-gold'), P('n-bamberg-stadtplan')], titel: 'Hell & dunkel nebeneinander', text: 'Gegensätze ziehen sich an: ein Nachtposter neben einem klaren Stadtplan.', themen: ['schlafzimmer', 'sets', 'staedte'], ort: 'bamberg', stil: 'stadtplan', raumName: 'Schlafzimmer · über dem Bett' },
	{ id: 'portrait-berchtesgaden', art: 'poster', bild: O('berchtesgaden'), b: 700, h: 933, titel: 'Berchtesgaden', text: 'Für alle, deren Herz in den Bergen wohnt.', themen: ['natur', 'heimat'], ort: 'berchtesgaden', stil: 'stadtplan' },
	{ id: 'poster-passau', art: 'poster', bild: B('n-passau-blau'), b: 700, h: 933, titel: 'Drei Flüsse in Königsblau', text: 'Kräftiges Blau macht aus Wasser und Parks ein Muster.', themen: ['staedte', 'dunkel'], ort: 'passau', stil: 'koenigsblau' },
	{ id: 'portrait-heidelberg', art: 'poster', bild: O('heidelberg'), b: 700, h: 933, titel: 'Heidelberg am Neckar', text: 'Die Studentenzeit an der Wand – ein beliebtes Abschiedsgeschenk.', themen: ['heimat', 'hell'], ort: 'heidelberg', stil: 'stadtplan' },
	{ id: 'poster-muenchen', art: 'poster', bild: B('n-muenchen-hellgrau'), b: 700, h: 933, titel: 'München in Hellgrau', text: 'Dezente Grautöne für ruhige, moderne Räume.', themen: ['staedte', 'hell'], ort: 'muenchen', stil: 'hellgrau' },
	{ id: 'portrait-berlin', art: 'poster', bild: O('berlin'), b: 700, h: 933, titel: 'Berlin', text: 'Die Hauptstadt als feines Liniennetz.', themen: ['staedte', 'hell'], ort: 'berlin', stil: 'stadtplan' },
	{ id: 'portrait-innsbruck', art: 'poster', bild: O('innsbruck'), b: 700, h: 933, titel: 'Innsbruck', text: 'Zwischen Inn und Bergen.', themen: ['natur', 'staedte'], ort: 'innsbruck', stil: 'stadtplan' }
];
