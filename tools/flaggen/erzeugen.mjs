// Erzeugt src/lib/karte/flaggen-daten.js aus der Farbtabelle „country-flag-colors“ (ISC, github.com/mjoyce91/country-flag-colors).
// Aufruf: node tools/flaggen/erzeugen.mjs <pfad/zu/country-colors.js>
// Die Datei wird nur als Text gelesen (JSON), nicht ausgeführt.
import fs from 'node:fs';
const roh = fs.readFileSync(process.argv[2], 'utf8').replace(/^\s*module\.exports\s*=\s*/, '').replace(/;\s*$/, '');
const daten = JSON.parse(roh);
const KONT_ROH = {
	europa: 'AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA',
	asien: 'AF AM AZ BH BD BT BN KH CN GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE',
	afrika: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH',
	amerika: 'AG AR BS BB BZ BO BR CA CL CO CR CU DM DO EC SV GD GT GY HT HN JM MX NI PA PY PE KN LC VC SR TT US UY VE',
	ozeanien: 'AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU'
};
const KONT = KONT_ROH;
const en = new Intl.DisplayNames('en', { type: 'region' });
const de = new Intl.DisplayNames('de', { type: 'region' });
const ALLE = new Set(Object.values(KONT_ROH).join(' ').split(' '));
const code = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
	const c = String.fromCharCode(a, b);
	try { const n = en.of(c); if (n && n !== c && (!code.has(n.toLowerCase()) || ALLE.has(c))) code.set(n.toLowerCase(), c); } catch {}
}
const EXTRA = { 'antigua and barbuda': 'AG', 'bosnia and herzegovina': 'BA', 'cabo verde': 'CV', 'czech republic': 'CZ', "côte d'ivoire": 'CI', 'democratic republic of the congo': 'CD', 'federated states of micronesia': 'FM', myanmar: 'MM', palestine: 'PS', 'republic of macedonia': 'MK', 'republic of the congo': 'CG', 'saint kitts and nevis': 'KN', 'saint lucia': 'LC', 'saint vincent and the grenadines': 'VC', 'sao tome and principe': 'ST', swaziland: 'SZ', 'trinidad and tobago': 'TT', turkey: 'TR' };

const kontVon = {};
for (const [k, l] of Object.entries(KONT)) for (const c of l.split(' ')) kontVon[c] = k;
// Fehlende Hauptfarben in der Tabelle ergänzt
const ERGAENZT = { BE: ['#000000'] };
const voll = (h) => (h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h).toLowerCase();
const zeilen = [];
const fehlt = [];
for (const d of daten) {
	const c = code.get(d.name.toLowerCase()) || EXTRA[d.name.toLowerCase()];
	if (!c || !kontVon[c]) { fehlt.push(d.name); continue; }
	const f = [...new Set([...(ERGAENZT[c] || []), ...d.colors].filter((x) => /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)).map(voll))].slice(0, 4);
	zeilen.push(`\t['${c}', ${JSON.stringify(de.of(c))}, '${kontVon[c]}', '${f.join(' ')}']`);
}
zeilen.sort((a, b) => a.localeCompare(b));
fs.writeFileSync('src/lib/karte/flaggen-daten.js', `// ERZEUGT mit tools/flaggen/erzeugen.mjs – nicht von Hand ändern.\n// Flaggenfarben: „country-flag-colors“ (ISC-Lizenz, Mike Joyce) – Bildschirmwerte, erste bis zu 4 Farben je Flagge.\n// [ISO-Code, deutscher Name, Kontinent, Farben]\n/** @type {[string, string, string, string][]} */\nexport const FLAGGEN = [\n${zeilen.join(',\n')}\n];\n`);
console.log(zeilen.length, 'Länder; ohne Zuordnung:', JSON.stringify(fehlt));
