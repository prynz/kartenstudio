// SORTIMENT DES SHOPS (neuer Editor) – HIER ANPASSEN.
//
// Wandbilder nach dem Sortiment des Druckdienstes Gelato: Poster, Poster mit Holzrahmen,
// Leinwand, Alu-Dibond, Acrylglas, dazu der Download. Keine Tassen/Shirts.
//
// Preise = ENDPREISE für Kunden. Als Kleinunternehmer (§ 19 UStG) wird keine Umsatzsteuer
// ausgewiesen. Achtung bei der Kalkulation: Die Mehrwertsteuer, die Gelato berechnet, bekommt ein
// Kleinunternehmer NICHT zurück – sie gehört in den Einkaufspreis (`ek`).
//
// `ek` = Einkaufspreis bei Gelato inkl. Versand (brutto) – bitte nach dem Anlegen des Gelato-Kontos
// eintragen (Gelato-Preisrechner). `null` = noch nicht bekannt.
// `gelato` = Produktschlüssel bei Gelato (für die automatische Bestellung) – ebenfalls nach dem
// Anlegen des Kontos aus dem Gelato-Katalog eintragen.

/** Kleinunternehmer: Preise ohne Umsatzsteuer, Hinweis nach § 19 UStG */
export const KLEINUNTERNEHMER = true;

/** Lieferländer und Versandkosten für Kunden (Endpreis) */
export const LAENDER = {
	de: { name: 'Deutschland', versand: 0 },
	at: { name: 'Österreich', versand: 4.9 }
};

/** Glanzfolie (Heißfolien-Veredelung) für Papier-Produkte: Linien und Schrift in echtem Metallglanz.
   Aufpreis = Beispielpreis. Gelato bietet keine Folie an → solche Bestellungen haben keine Gelato-UID
   (Status „pruefen“), bis ein Druckpartner mit Folienprägung angebunden ist. */
export const FOLIE = {
	gold: { name: 'Gold', css: 'linear-gradient(135deg,#a8782a,#f6e3a1 45%,#c99a3c 60%,#8f6a24)' },
	silber: { name: 'Silber', css: 'linear-gradient(135deg,#7c8186,#f4f6f8 45%,#b5babf 60%,#6d7277)' },
	rose: { name: 'Roségold', css: 'linear-gradient(135deg,#9c6656,#f3d3c4 45%,#c99482 60%,#86513f)' }
};
export const FOLIE_AUFPREIS = 10;
export const FOLIE_PRODUKTE = ['poster', 'gerahmt', 'folie'];
/** Gültige Folie für ein Produkt (sonst ''). @param {{type:string, folie?:string}} P */
export function folieVon(P) {
	// Metallic-Folie (eigenes Produkt): immer eine Folie, nur Gold oder Silber
	if (P && P.type === 'folie') return P.folie === 'silber' ? 'silber' : 'gold';
	return P && P.folie && /** @type {any} */ (FOLIE)[P.folie] && FOLIE_PRODUKTE.includes(P.type) ? P.folie : '';
}

/** Leinwand (Gelato „Canvas“, schmaler Keilrahmen ≈ 2 cm): Die Leinwand wird um den Rahmen gelegt.
   Druckdatei nach der Gelato-Vorlage „Wrapped Canvas Print“ (Rahmen slim 2 cm): je Seite 34 mm + 15 mm =
   49 mm über das sichtbare Vorderformat hinaus (Beispiel Gelato: 200 × 300 mm vorne → Datei 298 × 398 mm).
   Davon sind ≈ 20 mm als Kante sichtbar, der Rest wird auf die Rückseite umgeschlagen.
   Glanzfolie gibt es für Leinwand NICHT (Gelato bietet keine Veredelung auf Leinwand an). */
export const LEINWAND = { tiefe: 20, umschlag: 49 };
/** Wie die Kante bedruckt wird */
export const KANTEN = {
	spiegel: { name: 'Gespiegelt', desc: 'Die äußeren 2 cm deines Motivs laufen gespiegelt um die Kante – vorne bleibt alles vollständig sichtbar.' },
	farbe: { name: 'Papierfarbe', desc: 'Die Kante ist einfarbig in der Papierfarbe deines Posters – ruhig und klar.' },
	weiss: { name: 'Weiß', desc: 'Weiße Kante wie bei einer Galerie-Leinwand.' }
};
/** Kante eines Leinwand-Postens (Standard „gespiegelt“) @param {{type:string, kante?:string}} P */
export function kanteVon(P) {
	return P && P.type === 'leinwand' ? (P.kante && /** @type {any} */ (KANTEN)[P.kante] ? P.kante : 'spiegel') : '';
}

/** Rahmenfarben (Holz) – wie bei Gelato und den Vorbildern: Schwarz, Weiß, Natur */
export const RAHMEN = {
	schwarz: 'Schwarz',
	weiss: 'Weiß',
	eiche: 'Natur'
};

/**
 * @typedef {{ name: string, desc: string, papier?: string, groessen: Record<string, number>,
 *   ek?: Record<string, number|null>, rahmen?: boolean, passepartout?: number, tage: number, gelato?: Record<string,string>, bald?: boolean }} Produkt
 */

/** @type {Record<string, Produkt>} */
export const SORTIMENT = {
	poster: {
		name: 'Poster',
		desc: 'Mattes Premium-Papier, ohne Rahmen',
		papier: 'Premium-Papier matt, 200 g/m²',
		groessen: { a4: 19.9, '30x40': 24.9, a3: 24.9, '40x50': 29.9, '50x70': 34.9, '70x100': 49.9, '30x30': 24.9, '50x50': 34.9 },
		tage: 2
	},
	gerahmt: {
		name: 'Mit Holzrahmen',
		desc: 'Holzrahmen mit Acrylglas, fertig zum Aufhängen',
		papier: 'Premium-Papier matt, 200 g/m², Holzrahmen, Acrylglas',
		groessen: { a4: 44.9, '30x40': 54.9, a3: 54.9, '40x50': 69.9, '50x70': 89.9, '70x100': 139.9, '30x30': 49.9, '50x50': 84.9 },
		rahmen: true,
		passepartout: 6,
		tage: 3
	},
	leinwand: {
		name: 'Leinwand',
		desc: 'Strukturierte Leinwand auf Holz-Keilrahmen gespannt, fertig zum Aufhängen',
		papier: 'Leinwand (Baumwoll-Mischgewebe), Keilrahmen aus Holz, ca. 2 cm tief',
		groessen: { '30x40': 49.9, '40x50': 64.9, '50x70': 84.9, '70x100': 129.9, '30x30': 44.9, '50x50': 74.9 },
		tage: 3
	},
	alu: {
		name: 'Alu-Dibond',
		desc: 'Druck auf 3 mm Aluverbund, matt, mit Aufhängung',
		papier: 'Aluverbundplatte 3 mm, matt',
		groessen: { '30x40': 59.9, '40x50': 74.9, '50x70': 99.9, '70x100': 149.9, '30x30': 54.9, '50x50': 89.9 },
		tage: 3
	},
	acryl: {
		name: 'Acrylglas',
		desc: 'Brillanter Druck hinter 5 mm Acrylglas, mit Wandhalterung',
		papier: 'Acrylglas 5 mm, glänzend',
		groessen: { '30x40': 69.9, '40x50': 84.9, '50x70': 119.9, '70x100': 179.9, '30x30': 64.9, '50x50': 99.9 },
		tage: 3
	},
	// Metallic-Folie: Straßen, Wasser und Schrift in echter Gold-/Silberfolie auf festem Karton.
	// BALD: noch kein Druckpartner angebunden (geplant: Folien-Druck mit einer Druckdatei, in der reines Weiß
	// #FFFFFF die Folie markiert – siehe editor/folie-druck.js). Gestalten und Ansehen geht schon, Bestellen nicht.
	folie: {
		name: 'Metallic-Folie',
		desc: 'Echte Gold- oder Silberfolie auf festem Karton – glänzt je nach Licht',
		papier: 'Fester Karton 350 g/m², matt, mit Metallic-Folie (Gold oder Silber)',
		groessen: { a4: 34.9, '30x40': 39.9, a3: 39.9, '40x50': 49.9, '50x70': 59.9, '30x30': 39.9, '50x50': 54.9 },
		tage: 4,
		bald: true
	},
	download: {
		name: 'Download',
		desc: 'Druckdatei sofort, ohne Versand – zum Selbstdrucken',
		groessen: { a4: 9.9, '30x40': 9.9, a3: 9.9, '40x50': 12.9, '50x70': 12.9, '70x100': 14.9, '30x30': 9.9, '50x50': 12.9 },
		tage: 0
	}
};

/** Erste (Standard-)Größe eines Produkts @param {string} typ */
export const standardGroesse = (typ) => (typ === 'download' ? '50x70' : '30x40');

/** Gibt es diese Größe für das Produkt? @param {string} typ @param {string} k */
export const hatGroesse = (typ, k) => !!(SORTIMENT[typ] && k in SORTIMENT[typ].groessen);

/** 39.9 → „39,90 €“ @param {number} v */
export const euro = (v) => v.toFixed(2).replace('.', ',') + ' €';

/** Hinweis zur Steuer unter jedem Preis */
export const steuerHinweis = () => (KLEINUNTERNEHMER ? 'Endpreis · keine Umsatzsteuer nach § 19 UStG' : 'inkl. MwSt.');

/**
 * Preis für die Auswahl im neuen Editor.
 * @param {{type:string, frame?:string, mat?:boolean}} P Produktauswahl
 * @param {{k:string}|null} print Druckgröße
 * @param {string} [land]
 * @returns {{ preis: number, text: string, details: string[], versand: number }}
 */
export function preisNeu(P, print, land = 'de') {
	const S = SORTIMENT[P.type] || SORTIMENT.poster;
	const k = print && hatGroesse(P.type, print.k) ? print.k : standardGroesse(P.type);
	/** @type {string[]} */
	const details = [];
	let p = S.groessen[k] || 0;
	if (S.rahmen && P.mat && S.passepartout) {
		p += S.passepartout;
		details.push(`Passepartout +${euro(S.passepartout)}`);
	}
	const fo = folieVon(P);
	if (fo && P.type === 'folie') details.push(`Folie ${/** @type {any} */ (FOLIE)[fo].name} · fester Karton 350 g/m²`);
	else if (fo) {
		p += FOLIE_AUFPREIS;
		details.push(`Glanzfolie ${/** @type {any} */ (FOLIE)[fo].name} +${euro(FOLIE_AUFPREIS)}`);
	}
	if (P.type === 'download') details.push('Druckdatei in voller Auflösung (bis 300 dpi)');
	const versand = P.type === 'download' ? 0 : /** @type {any} */ (LAENDER)[land]?.versand ?? 0;
	return { preis: p, text: euro(p), details, versand };
}

/** Lieferzeit als Text (Herstellung + 1–3 Tage Versand, ohne Feiertage) @param {string} typ @param {Date} [jetzt] */
export function lieferText(typ, jetzt = new Date()) {
	if (typ === 'download') return 'Sofort nach dem Kauf';
	const tage = (SORTIMENT[typ] || SORTIMENT.poster).tage;
	/** @param {Date} d @param {number} n */
	const werktage = (d, n) => {
		const x = new Date(d);
		while (n > 0) {
			x.setDate(x.getDate() + 1);
			if (x.getDay() !== 0 && x.getDay() !== 6) n--;
		}
		return x;
	};
	/** @param {Date} d */
	const tag = (d) => `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
	const start = jetzt.getHours() >= 14 ? werktage(jetzt, 1) : jetzt;
	return `Lieferung voraussichtlich ${tag(werktage(start, tage + 1))} – ${tag(werktage(start, tage + 3))}`;
}

/**
 * Gelato-Produktschlüssel (productUid) je Auswahl – NACH DEM ANLEGEN DES GELATO-KONTOS EINTRAGEN.
 * Schlüssel: „produkt|größe|rahmen|pp“ (Rahmen und pp = Passepartout nur bei „gerahmt“), Leinwand: „leinwand|30x40“.
 * Die genauen productUid-Werte stehen im Gelato-Dashboard (Produktkatalog) bzw. über die
 * Product API. Solange ein Eintrag fehlt, wird die Bestellung als „von Hand prüfen“ markiert.
 * Beispiel (Platzhalter, nicht echt): 'poster|30x40': 'flat_300x400-mm-…'
 * @type {Record<string, string>}
 */
export const GELATO_UID = {};

/** Gelato-Schlüssel für eine Auswahl (oder null) @param {{type:string,k:string,q?:boolean,frame?:string,mat?:boolean}} p */
export function gelatoUid(p) {
	// Folienprägung kann Gelato nicht → Bestellung wird von Hand geprüft
	if (folieVon(p)) return null;
	const teile = [p.type, p.k];
	if (p.type === 'gerahmt') teile.push(p.frame || 'schwarz', p.mat ? 'pp' : '');
	// Leinwand: Gelato-Produkt „Canvas, wrapped, slim frame“ je Größe (Kante steckt in der Druckdatei)
	const k = teile.join('|').replace(/\|$/, '');
	return GELATO_UID[k] || null;
}

/* ---------- Geschenkgutschein ----------
   Wertgutschein (Mehrzweck-Gutschein): einlösbar für alle Produkte außer weiteren Gutscheinen,
   Restguthaben bleibt erhalten, nicht bar auszahlbar. Gültig 3 Jahre ab Ende des Kaufjahres
   (regelmäßige Verjährung). Der Code entsteht erst nach der Zahlung auf dem Shop-Server. */
export const GUTSCHEIN = {
	name: 'Geschenkgutschein',
	werte: [25, 50, 75, 100, 150],
	standard: 50,
	jahre: 3
};

/** Ist der Posten ein Gutschein? @param {{type?:string}|null|undefined} p */
export const istGutschein = (p) => !!p && p.type === 'gutschein';

/** Gültig bis (31.12. des dritten Jahres nach dem Kauf) @param {Date} [kauf] */
export function gutscheinGueltigBis(kauf = new Date()) {
	return `${kauf.getFullYear() + GUTSCHEIN.jahre}-12-31`;
}

/**
 * Preis eines Warenkorb-Postens (Poster/Rahmen/… oder Gutschein) – Server und Website rechnen gleich.
 * @param {{type:string,k:string,frame?:string,mat?:boolean}} p @param {string} [land]
 * @returns {number} Preis je Stück, NaN = ungültig
 */
export function postenPreis(p, land = 'de') {
	if (istGutschein(p)) return GUTSCHEIN.werte.includes(+p.k) ? +p.k : NaN;
	if (!SORTIMENT[p.type] || !hatGroesse(p.type, p.k)) return NaN;
	return preisNeu(p, { k: p.k }, land).preis;
}

/**
 * Wie viel ein Gutschein von einer Bestellung abzieht. Gutscheine zahlen keine Gutscheine.
 * Stripe verlangt bei Zahlungen mindestens 0,50 € – liegt der Rest darunter, bleibt genau 0,50 €
 * zu zahlen (sonst deckt der Gutschein alles, und Stripe schließt ohne Zahlung ab).
 * @param {number} einloesbar Betrag, der mit Gutschein bezahlt werden darf (Waren + Versand)
 * @param {number} rest Restguthaben des Gutscheins
 */
export function gutscheinAbzug(einloesbar, rest) {
	const r = (/** @type {number} */ x) => Math.round(x * 100) / 100;
	if (!(rest > 0) || !(einloesbar > 0)) return 0;
	if (rest >= einloesbar) return r(einloesbar);
	const bleibt = einloesbar - rest;
	return r(bleibt < 0.5 ? einloesbar - 0.5 : rest);
}

/** Gutschein-Code prüfen (Format KS-XXXX-XXXX, ohne leicht verwechselbare Zeichen) @param {string} c */
export const gutscheinFormat = (c) => /^KS-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(String(c || ''));

/* ---------- Set-Rabatt ----------
   Poster, die zusammen als Set in den Warenkorb kommen (2er-Set mit Sternenhimmel, „Unsere Orte“),
   tragen dieselbe Set-Kennung. Hat ein Set mindestens 2 Wandbilder, kostet jedes davon 10 % weniger.
   Hier ändern = überall geändert (Website und Shop-Server rechnen mit denselben Funktionen). */
export const SET_RABATT = 0.1;

/** Preis mit Set-Rabatt (auf volle Cent) @param {number} preis */
export const setPreis = (preis) => Math.round(preis * (1 - SET_RABATT) * 100) / 100;

/** Rabatt als Text („−10 %“) */
export const setRabattText = () => `−${Math.round(SET_RABATT * 100)} %`;

/**
 * Welche Posten bekommen den Set-Rabatt? (Set-Kennung mit mindestens 2 Wandbildern, keine Downloads/Gutscheine)
 * @param {{ set?: string, produkt: { type: string } }[]} posten
 * @returns {boolean[]}
 */
export function setRabattFuer(posten) {
	const wandbild = (/** @type {{ set?: string, produkt: { type: string } }} */ p) => !!p.set && !istGutschein(p.produkt) && p.produkt.type !== 'download';
	/** @type {Record<string, number>} */
	const n = {};
	for (const p of posten) if (wandbild(p)) n[/** @type {string} */ (p.set)] = (n[/** @type {string} */ (p.set)] || 0) + 1;
	return posten.map((p) => wandbild(p) && n[/** @type {string} */ (p.set)] >= 2);
}
