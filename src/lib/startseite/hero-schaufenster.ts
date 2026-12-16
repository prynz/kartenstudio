// Hero der Startseite: Kartenstile fürs Poster im Foto + „Schaufenster“-Städte, die durchwechseln,
// solange niemand etwas eintippt. Farben kommen aus denselben Stilen wie im Editor (live-stile.js).
// @ts-ignore – JS-Modul ohne Typen
import { LIVE_STILE } from '../karte/live-stile.js';

export type Look = { id: string; name: string; vars: string };

/** relative Helligkeit 0…1 einer #rrggbb-Farbe */
function hell(hex: string) {
	const n = parseInt(hex.slice(1), 16);
	return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Stil → CSS-Variablen für das Karten-SVG (siehe .lp-h4-linien in startseite-v2.css) */
function lookAus(id: string): Look {
	const s = LIVE_STILE.find((x: any) => x.id === id);
	const f = s?.farben;
	// „poster“ = der Look aus dem Foto (Farben aus den Design-Tokens, keine Variablen nötig)
	if (!f) return { id: 'poster', name: 'Poster', vars: '' };
	// Kleine Karten (Dörfer) im Foto: Häuser und Wege sonst zu schwach → Häuser als Flächen + kräftigerer Rand,
	// auf dunklem Papier zur hellen Seite hin aufgehellt, Feldwege näher an die Nebenstraßen
	const dunkel = hell(f.bg) < 0.25;
	// hell: zur dunkelsten Farbe des Stils hin (Königsblau → kräftiges Blau statt Grau), dunkel: zu Weiß
	const tief = [f.hausRand, f.neben, f.wasser].filter((x): x is string => !!x && x.startsWith('#')).sort((x, y) => hell(x) - hell(y))[0] || '#000000';
	const gegen = dunkel ? '#ffffff' : tief;
	const rand = f.hausRand ? `color-mix(in srgb, ${f.hausRand} ${dunkel ? 62 : 55}%, ${gegen})` : '';
	const haus = f.haus || (f.hausRand ? `color-mix(in srgb, ${f.hausRand} ${dunkel ? 28 : 16}%, ${f.bg})` : '');
	const weg = dunkel ? `color-mix(in srgb, ${f.weg} 45%, ${f.neben})` : f.weg;
	const v: Record<string, string> = {
		bg: f.bg,
		gruen: f.gruen || 'transparent',
		wasser: f.wasser || 'transparent',
		fluss: f.fluss || f.wasserRand || f.wasser || 'transparent',
		haus: haus || 'none',
		hausrand: rand || 'none',
		weg,
		hausdick: dunkel ? '1.15' : '0.95',
		bahn: f.bahn,
		neben: dunkel ? `color-mix(in srgb, ${f.neben} 65%, ${f.haupt})` : f.neben,
		mittel: f.mittel,
		haupt: f.haupt,
		grenze: f.grenze || f.mittel,
		marker: { tusche: f.haupt, nachtgold: f.haupt, schwarz: f.haupt, navy: f.haupt, koenigsblau: f.wasser } [id as 'navy'] || ''
	};
	return { id, name: s.name, vars: Object.entries(v).filter(([, w]) => w).map(([k, w]) => `--hk-${k}:${w}`).join(';') };
}

/** Reihenfolge, in der die Stile beim eingetippten Ort durchwechseln */
export const LOOKS: Look[] = ['poster', 'nachtgold', 'vintage', 'tusche', 'koenigsblau', 'schwarz', 'waldgruen', 'navy'].map(lookAus);
export const look = (id: string) => LOOKS.find((l) => l.id === id) || LOOKS[0];

export type Marker = 'herz' | 'pin' | '';
export type Form = '' | 'kreis' | 'bogen';
/** poster: ganzes Poster aus dem echten Editor (Text-Layout `tl`, Titel/Untertitel) statt nur der Karte –
 * Bild deckt das ganze Papier im Foto, keine Live-Schrift. Erzeugen: tests/heroschaufenster-poster.mjs */
export type SchauPoster = { tl: string; titel: string; sub: string };
export type Schaufenster = { name: string; sub: string; lon: number; lat: number; m: number; stil: string; marker: Marker; form: Form; widmung: string; auftritt?: string; poster?: SchauPoster };

/** Beliebte Städte, bunt gemischt in Stil, Markierung und Form. Ausschnitte bewusst auf ein Wahrzeichen der Stadtform
 * gesetzt (Fluss, Grachten, Park, Küste) – nach Änderungen Bilder neu: tests/heroschaufenster-bilder.mjs */
export const SCHAUFENSTER: Schaufenster[] = [
	{ name: 'Paris', sub: 'Frankreich', lon: 2.348, lat: 48.854, m: 4200, stil: 'nachtgold', marker: 'herz', form: '', widmung: 'Hier haben wir uns verliebt', auftritt: 'tinte' },
	{ name: 'Barcelona', sub: 'Spanien', lon: 2.183, lat: 41.393, m: 4400, stil: 'tusche', marker: 'pin', form: 'kreis', widmung: 'Unser Sommer am Meer', auftritt: 'tinte' },
	{ name: 'Berlin', sub: 'Deutschland', lon: 13.3777, lat: 52.5163, m: 3800, stil: 'poster', marker: '', form: '', widmung: 'Mein Kiez', auftritt: 'tinte' },
	{ name: 'Rom', sub: 'Italien', lon: 12.4731, lat: 41.8992, m: 3000, stil: 'vintage', marker: 'herz', form: 'bogen', widmung: 'Ja gesagt am 14.06.', auftritt: 'tinte' },
	{ name: 'Innsbruck', sub: 'Österreich', lon: 11.393, lat: 47.268, m: 9000, stil: 'topoNacht', marker: '', form: '', widmung: '', poster: { tl: 'tl-karte', titel: 'INNSBRUCK', sub: 'Tirol · Österreich' } },
	{ name: 'New York', sub: 'USA', lon: -73.97, lat: 40.776, m: 8500, stil: 'schwarz', marker: 'pin', form: '', widmung: 'Wo alles begann', auftritt: 'tinte' },
	{ name: 'Wien', sub: 'Österreich', lon: 16.37, lat: 48.2075, m: 4000, stil: 'koenigsblau', marker: '', form: 'kreis', widmung: 'Unser erstes Zuhause', auftritt: 'tinte' },
	{ name: 'Amsterdam', sub: 'Niederlande', lon: 4.895, lat: 52.374, m: 3800, stil: 'waldgruen', marker: 'herz', form: '', widmung: 'Mein Lieblingsort', auftritt: 'tinte' },
	{ name: 'Lissabon', sub: 'Portugal', lon: -9.139, lat: 38.714, m: 4000, stil: 'kueste', marker: '', form: '', widmung: '', poster: { tl: 'tl-linien', titel: 'LISSABON', sub: 'Portugal' } }
];
