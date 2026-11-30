// Kleine Liste für die Startseite („Orte entdecken“): je Reiter die 10 größten Orte mit Beispielbild.
// Aufruf: node tools/seo/top_orte.mjs   → schreibt src/lib/seo/top-orte.js
// (Die Startseite soll nicht die ganze Städteliste laden – die bleibt bei den Orts-Seiten.)
import fs from 'node:fs';
import { ALLE_ORTE } from '../../src/lib/seo/alle-orte.js';

const mitBild = ALLE_ORTE.filter((o) => o.bild && o.einwohner);
/** @param {(o: any) => boolean} f */
const top = (f) =>
	mitBild
		.filter(f)
		.sort((a, b) => (b.einwohner || 0) - (a.einwohner || 0))
		.slice(0, 10)
		.map((o) => ({ slug: o.slug, name: o.name, region: o.bundesland === 'Bayern' ? o.bezirk : o.bundesland, einwohner: o.einwohner }));

const daten = {
	de: top((o) => o.land === 'Deutschland'),
	at: top((o) => o.land === 'Österreich'),
	by: top((o) => o.land === 'Deutschland' && o.bundesland === 'Bayern')
};
fs.writeFileSync(
	'src/lib/seo/top-orte.js',
	`// Je Reiter die 10 größten Orte mit Beispielbild (für „Orte entdecken“ auf der Startseite).\n// Erzeugt mit tools/seo/top_orte.mjs aus seo/alle-orte.js.\n/** @type {Record<'de'|'at'|'by', {slug: string, name: string, region: string, einwohner: number}[]>} */\nexport const TOP_ORTE = ${JSON.stringify(daten, null, '\t')};\nexport const ANZAHL_ORTE = ${ALLE_ORTE.length};\n`
);
console.log(Object.entries(daten).map(([k, v]) => `${k}: ${v.map((o) => o.name).join(', ')}`).join('\n'));
