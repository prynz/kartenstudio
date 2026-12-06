// Hero der Startseite: Kartenstile fürs Poster im Foto + „Schaufenster“-Städte, die durchwechseln,
// solange niemand etwas eintippt. Farben kommen aus denselben Stilen wie im Editor (live-stile.js).
// @ts-ignore – JS-Modul ohne Typen
import { LIVE_STILE } from '../karte/live-stile.js';

export type Look = { id: string; name: string; vars: string };

/** Stil → CSS-Variablen für das Karten-SVG (siehe .lp-h4-linien in startseite-v2.css) */
function lookAus(id: string): Look {
	const s = LIVE_STILE.find((x: any) => x.id === id);
	const f = s?.farben;
	// „poster“ = der Look aus dem Foto (Farben aus den Design-Tokens, keine Variablen nötig)
	if (!f) return { id: 'poster', name: 'Poster', vars: '' };
	const v: Record<string, string> = {
		bg: f.bg,
		gruen: f.gruen || 'transparent',
		wasser: f.wasser || 'transparent',
		fluss: f.fluss || f.wasserRand || f.wasser || 'transparent',
		haus: f.haus || 'none',
		hausrand: f.hausRand || 'none',
		weg: f.weg,
		bahn: f.bahn,
		neben: f.neben,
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
export type Schaufenster = { name: string; sub: string; lon: number; lat: number; m: number; stil: string; marker: Marker; form: Form; widmung: string; auftritt: 'feder' | 'pinsel' | 'tinte' | 'blende' | 'druck' };

/** Beliebte Städte, bunt gemischt in Stil, Markierung und Form */
export const SCHAUFENSTER: Schaufenster[] = [
	{ name: 'Paris', sub: 'Frankreich', lon: 2.3437, lat: 48.8594, m: 6500, stil: 'nachtgold', marker: 'herz', form: '', widmung: 'Hier haben wir uns verliebt', auftritt: 'tinte' },
	{ name: 'Barcelona', sub: 'Spanien', lon: 2.1734, lat: 41.3888, m: 5200, stil: 'tusche', marker: 'pin', form: 'kreis', widmung: 'Unser Sommer am Meer', auftritt: 'tinte' },
	{ name: 'Berlin', sub: 'Deutschland', lon: 13.4005, lat: 52.5163, m: 7500, stil: 'poster', marker: '', form: '', widmung: 'Mein Kiez', auftritt: 'tinte' },
	{ name: 'Rom', sub: 'Italien', lon: 12.4823, lat: 41.8955, m: 4600, stil: 'vintage', marker: 'herz', form: 'bogen', widmung: 'Ja gesagt am 14.06.', auftritt: 'tinte' },
	{ name: 'New York', sub: 'USA', lon: -73.9857, lat: 40.7484, m: 6000, stil: 'schwarz', marker: 'pin', form: '', widmung: 'Wo alles begann', auftritt: 'tinte' },
	{ name: 'Wien', sub: 'Österreich', lon: 16.3725, lat: 48.2085, m: 4200, stil: 'koenigsblau', marker: '', form: 'kreis', widmung: 'Unser erstes Zuhause', auftritt: 'tinte' },
	{ name: 'Amsterdam', sub: 'Niederlande', lon: 4.8952, lat: 52.3702, m: 4200, stil: 'waldgruen', marker: 'herz', form: '', widmung: 'Mein Lieblingsort', auftritt: 'tinte' },
	{ name: 'Lissabon', sub: 'Portugal', lon: -9.1393, lat: 38.7139, m: 5000, stil: 'navy', marker: 'pin', form: 'bogen', widmung: 'Für immer unser Ort', auftritt: 'tinte' }
];
