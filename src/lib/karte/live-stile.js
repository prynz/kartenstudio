// Kartenstile des neuen Editors (Live-Karte mit MapLibre).
// Nachgebaut nach der Auswahl aus dem Archiv (/archiv) – mit klaren, einfachen Namen.
//
// Zwei Arten:
//   „Gezeichnet“ – unsere eigenen Linienkarten (Farben frei, siehe stadtplan-stil.js)
//   „Landkarte“  – fertige Kartenstile von OpenFreeMap bzw. das amtliche Luftbild Bayern
// Dazu das Extra „Höhenlinien“ (aus einem freien Höhenmodell im Browser berechnet).
import { KONFIG } from '../konfig.js';
import { asset } from '$app/paths';
import { flaggenStile, kontinentVon } from './flaggen.js';
import { stadtplanStil, STADTPLAN, STRASSEN_QUELLEN, HAUS_QUELLEN, kartenQuelle, feinerQuelle, DICHTE } from './stadtplan-stil.js';

const NAVY = '#262c3a';

/**
 * @typedef {{ id: string, name: string, desc: string, art: 'gezeichnet'|'landkarte', vorlage: string,
 *   archiv: string, farben?: import('./stadtplan-stil.js').Farben, url?: string, luftbild?: boolean, hoehe?: string,
 *   hausRand?: string, papier?: string, schrift?: string, vignette?: string, verlauf?: string[], kartenRahmen?: string, abblenden?: string, gruppe?: string, raster?: string, folie?: string[], kontinent?: string, beliebt?: boolean }} LiveStil
 */

/** Kategorien der gezeichneten Stile (Reihenfolge = Anzeige im Editor) */
export const STIL_KATEGORIEN = [
	{ id: 'hell', name: 'Hell & klassisch', satz: 'Zeitlos auf hellem Papier – passt in jeden Raum.' },
	{ id: 'nacht', name: 'Nacht & Leuchten', satz: 'Dunkler Grund, leuchtende Straßen – wie eine Stadt bei Nacht.' },
	{ id: 'folie', name: 'Metallic-Folie', satz: 'Straßen, Wasser und Schrift in echter Gold- oder Silberfolie auf festem Karton – glänzt je nach Licht. Schon jetzt gestalten und ansehen, bestellbar bald.', bald: true },
	{ id: 'natur', name: 'Erdtöne & Natur', satz: 'Warme, ruhige Farben aus der Natur – Terrakotta, Salbei, Mokka.' },
	{ id: 'farbig', name: 'Farbig & verspielt', satz: 'Kräftige oder zarte Farben mit Charakter.' },
	{ id: 'flagge', name: 'Länderfarben', satz: 'Genau die Farben der Nationalflagge – für Heimatliebe, Auswanderer und Fans.' },
	{ id: 'effekte', name: 'Verläufe & Effekte', satz: 'Farbverläufe, Kreide, Blaudruck – besondere Looks.' },
	{ id: 'topo', name: 'Topografie', satz: 'Höhenlinien als Motiv – für Berge, Seen und Wanderorte.' }
];

/** @type {LiveStil[]} */
export const LIVE_STILE = [
	// ---------- Gezeichnet ----------
	{ id: 'stadtplan', gruppe: 'hell', name: 'Stadtplan', desc: 'Schwarze Straßen, hellblaues Wasser, viel Weiß – der klare Klassiker.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: 'stadtplan', farben: STADTPLAN },
	{
		id: 'navy', gruppe: 'hell', name: 'Navy', desc: 'Hauptstraßen und Häuser in Navy, alles andere zartgrau – das Siegritz-Original.', art: 'gezeichnet', vorlage: 'umriss', archiv: 'umriss',
		farben: { bg: '#ffffff', gruen: null, wasser: null, wasserRand: '#a6a6a6', fluss: '#a6a6a6', haus: null, hausRand: NAVY, haupt: NAVY, mittel: '#a6a6a6', neben: '#a6a6a6', weg: '#b4b4b4', bahn: '#a6a6a6', grenze: '#a6a6a6', hoehe: 'rgba(38,44,58,.28)', b: { haupt: 1.45, neben: 1.3, weg: 1.8, haus: 1.4 } }
	},
	{
		id: 'vintage', gruppe: 'hell', name: 'Vintage', desc: 'Wie eine alte Landkarte: Sepia, Papierton und blasses Wasser.', art: 'gezeichnet', vorlage: 'vintage', archiv: 'vintage',
		farben: { bg: '#efe4cc', gruen: '#d3d4ad', gruenKlassen: ['grass'], wasser: '#a9c3c8', wasserRand: '#7f9fa6', fluss: '#7f9fa6', haus: '#d9c7a3', hausRand: '#4a3a2a', haupt: '#4a3a2a', mittel: '#6e5a44', neben: '#6e5a44', weg: '#a8916f', bahn: '#6e5a44', grenze: '#8a765c', hoehe: 'rgba(110,90,68,.45)', b: { haupt: 1.05, neben: 1.3, weg: 1.6 } }
	},
	{
		id: 'sand', gruppe: 'hell', name: 'Sand', desc: 'Warmes Sandpapier mit hellen Straßen – ruhig und zurückhaltend.', art: 'gezeichnet', vorlage: 'washi', archiv: 'washi',
		farben: { bg: '#eee6d8', gruen: null, wasser: '#dcd3c2', fluss: '#dcd3c2', haus: '#e6decf', hausRand: null, haupt: '#fbf8f2', mittel: '#fbf8f2', neben: '#fbf8f2', weg: '#f6f1e8', bahn: '#f6f1e8', grenze: '#cfc4b0', hoehe: 'rgba(150,130,100,.4)', b: { haupt: 1.6, neben: 2, weg: 2 } }
	},
	{
		id: 'tusche', gruppe: 'hell', name: 'Tusche & Rot', desc: 'Schwarze Tusche auf Reispapier, Hauptstraßen in Rot.', art: 'gezeichnet', vorlage: 'tusche', archiv: 'tusche',
		farben: { bg: '#f4f1ea', gruen: null, wasser: '#dcd8cf', wasserRand: '#b9b4aa', fluss: '#b9b4aa', haus: null, hausRand: '#1a1a1a', haupt: '#c0392b', mittel: '#1a1a1a', neben: '#1a1a1a', weg: '#9a958c', bahn: '#1a1a1a', grenze: '#9a958c', hoehe: 'rgba(26,26,26,.25)', b: { haupt: 1.05, neben: 1.3, weg: 1.6, haus: 0.9 } }
	},
	{
		id: 'schwarz', gruppe: 'nacht', name: 'Schwarz', desc: 'Feine weiße Linien auf Schwarz – wie ein Siebdruck.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: 'schwarzweiss',
		farben: { bg: '#161616', gruen: null, wasser: '#ffffff', fluss: '#ffffff', haus: null, hausRand: '#ffffff', haupt: '#ffffff', mittel: '#e8e8e8', neben: '#e8e8e8', weg: '#9a9a9a', bahn: '#e8e8e8', grenze: '#8a8a8a', hoehe: 'rgba(255,255,255,.28)', b: { haupt: 0.8, neben: 0.95, weg: 1.4, haus: 0.6 } }
	},
	{
		id: 'nachtgold', gruppe: 'nacht', name: 'Nachtblau & Gold', desc: 'Goldene Straßen auf tiefem Nachtblau – edel und warm.', art: 'gezeichnet', vorlage: 'goldnacht', archiv: 'goldnacht',
		farben: { bg: '#0a1828', gruen: null, wasser: '#0e2236', wasserRand: '#163049', fluss: '#163049', haus: null, hausRand: '#3d5677', haupt: '#d8a93b', mittel: '#8d7a45', neben: '#8d7a45', weg: '#4d4a3c', bahn: '#4d4a3c', grenze: '#4d4a3c', hoehe: 'rgba(216,169,59,.28)', b: { haupt: 1.1, neben: 1, weg: 1.4, haus: 0.9 } }
	},
	{
		id: 'koenigsblau', gruppe: 'farbig', name: 'Königsblau', desc: 'Weißes Papier, zarte blaue Straßen, Wasser und Parks in kräftigem Blau.', art: 'gezeichnet', vorlage: 'koenigsblau', archiv: 'koenigsblau',
		farben: { bg: '#ffffff', gruen: '#5a6fe3', wasser: '#2440d8', fluss: '#2440d8', haus: null, hausRand: '#8d9ae6', haupt: '#bfc6ef', mittel: '#d0d5f3', neben: '#d0d5f3', weg: '#dfe2f7', bahn: '#d0d5f3', grenze: '#bfc6ef', hoehe: 'rgba(36,64,216,.25)', b: { haupt: 0.8, neben: 1.2, weg: 1.8, haus: 0.9 } }
	},
	{
		id: 'waldgruen', gruppe: 'natur', name: 'Waldgrün', desc: 'Tannengrün, Moos und Nebel.', art: 'gezeichnet', vorlage: 'wald', archiv: 'wald',
		farben: { bg: '#eef0e6', gruen: '#b7cba0', wasser: '#9fc4c9', wasserRand: '#7fa8ae', fluss: '#7fa8ae', haus: '#c7d1bb', hausRand: '#2f4a36', haupt: '#1f3a2b', mittel: '#4f6b55', neben: '#4f6b55', weg: '#8ea18f', bahn: '#4f6b55', grenze: '#8ea18f', hoehe: 'rgba(47,74,54,.35)', b: { haupt: 1.05, neben: 1.3, weg: 1.6 } }
	},
	{
		id: 'glut', gruppe: 'nacht', name: 'Glut', desc: 'Straßen glühen orange auf Schwarz – wie eine Stadt bei Nacht von oben.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#0b0907', schrift: '#f3d9a6',
		farben: { bg: '#0b0907', gruen: '#120d09', wasser: '#1c120c', fluss: '#3a2414', haus: null, hausRand: '#2a1a10', haupt: '#ff7a2e', mittel: '#f26a1f', neben: '#a8481a', weg: '#5a2c14', bahn: '#5a2c14', grenze: '#5a2c14', hoehe: 'rgba(255,122,46,.3)', glut: '#ff6a1a', b: { haupt: 1.1, neben: 0.9, weg: 1.2, haus: 0.6 } }
	},
	{
		id: 'stadtlichter', gruppe: 'nacht', name: 'Stadtlichter', desc: 'Goldene Lichter auf Schwarz – zur Mitte hin hell, nach außen verglühend. Wie eine Stadt aus dem Flugzeug bei Nacht.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#050403', schrift: '#f1d79a', vignette: '#050403',
		farben: { bg: '#050403', gruen: '#080604', wasser: '#0b0806', fluss: '#1c140a', haus: '#1f160a', hausRand: '#4a3416', haupt: '#ffdc94', mittel: '#f3bd62', neben: '#c88d3c', weg: '#5e4320', bahn: '#4a3416', grenze: '#4a3416', hoehe: 'rgba(255,210,130,.25)', glut: '#ffb648', b: { haupt: 0.8, mittel: 0.85, neben: 0.95, weg: 1.1, haus: 0.7 } }
	},
	{
		// Variante nach Vorlage Namur: wie Stadtlichter, aber Flüsse/Seen als silbern schimmernde Fläche
		id: 'stadtlichterSilber', gruppe: 'nacht', name: 'Stadtlichter Silberwasser', desc: 'Goldene Lichter auf Schwarz, Flüsse und Seen silbern schimmernd – wie Mondlicht auf dem Wasser.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#050403', schrift: '#f1d79a', vignette: '#050403',
		farben: { bg: '#050403', gruen: '#080604', wasser: '#8c9196', wasserRand: '#c9ced3', fluss: '#b4b9be', haus: '#1f160a', hausRand: '#4a3416', haupt: '#ffdc94', mittel: '#f3bd62', neben: '#c88d3c', weg: '#5e4320', bahn: '#4a3416', grenze: '#4a3416', hoehe: 'rgba(255,210,130,.25)', glut: '#ffb648', b: { haupt: 0.8, mittel: 0.85, neben: 0.95, weg: 1.1, haus: 0.7 } }
	},
	{
		id: 'neon', gruppe: 'farbig', name: 'Neon', desc: 'Violette Straßen, pinke Hauptachsen und türkises Wasser auf Nachtschwarz – Synthwave-Look.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#0a0c18', schrift: '#3fe6f0',
		farben: { bg: '#0a0c18', gruen: '#0d1020', wasser: '#0c2733', fluss: '#22d3e6', haus: null, hausRand: '#2c2358', haupt: '#ff6fb5', mittel: '#e66ad6', neben: '#8b55ff', weg: '#4a318f', bahn: '#1fb8c9', grenze: '#3b2f70', hoehe: 'rgba(139,85,255,.35)', b: { haupt: 1.15, neben: 0.95, mittel: 1.05, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'verlauf', gruppe: 'effekte', name: 'Verlauf', desc: 'Feine Linien auf Weiß, die von Orange über Beere bis Tiefblau verlaufen.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#5a2f7a', verlauf: ['#e08a2c', '#c4506a', '#7a3290', '#2b2a8f'],
		farben: { bg: '#ffffff', gruen: '#ffffff', wasser: '#000000', fluss: '#000000', haus: '#3a3a3a', hausRand: '#3a3a3a', haupt: '#000000', mittel: '#000000', neben: '#1a1a1a', weg: '#6a6a6a', bahn: '#2a2a2a', grenze: '#555555', hoehe: 'rgba(0,0,0,.35)', b: { haupt: 0.8, mittel: 0.75, neben: 0.7, weg: 0.9, haus: 0.5 } }
	},
	{
		id: 'nachtlimette', gruppe: 'farbig', name: 'Nachtlimette', desc: 'Olivgrüne Straßen auf dunklem Violett, Fluss und Parks leuchten limettengrün – mit feiner Rahmenlinie.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#170f2c', schrift: '#c5e83a', kartenRahmen: '#c5e83a',
		farben: { bg: '#170f2c', gruen: '#8fb32e', wasser: '#c5e83a', fluss: '#c5e83a', haus: null, hausRand: '#33402a', haupt: '#7d9a35', mittel: '#6a8530', neben: '#4f6528', weg: '#3a4a22', bahn: '#4f6528', grenze: '#4f6528', hoehe: 'rgba(197,232,58,.3)', b: { haupt: 1.1, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'ultramarin', gruppe: 'farbig', name: 'Ultramarin', desc: 'Hellblaue Straßen auf tiefem Ultramarin, Wasser leuchtet orange.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#0b1160', schrift: '#f2f4ff',
		farben: { bg: '#0b1160', gruen: '#0e1468', wasser: '#ff6a2a', fluss: '#ff6a2a', haus: null, hausRand: '#1f2a85', haupt: '#b4cbff', mittel: '#9ab6ff', neben: '#6f8fe8', weg: '#3e55b5', bahn: '#4a62c4', grenze: '#3e55b5', hoehe: 'rgba(150,180,255,.3)', glut: '#4f78ff', b: { haupt: 1, neben: 0.9, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'abendrot', gruppe: 'effekte', name: 'Abendrot', desc: 'Navyblaue Straßen auf Korallenrot – nach unten läuft die Karte in tiefes Nachtblau aus.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#23213a', schrift: '#f6f1ee', abblenden: '#23213a',
		farben: { bg: '#e5534f', gruen: '#dc4d4a', wasser: '#262a48', fluss: '#262a48', haus: null, hausRand: '#c9474a', haupt: '#262a48', mittel: '#2b2f4c', neben: '#3a3550', weg: '#7a3a4a', bahn: '#3a3550', grenze: '#3a3550', hoehe: 'rgba(38,42,72,.35)', b: { haupt: 1.1, neben: 0.9, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'umbra', gruppe: 'natur', name: 'Umbra', desc: 'Warmes Sand auf dunklem Umbra – ruhig, edel, Ton in Ton. Passt zu Holz, Leinen und dunklen Wänden.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#2e2925', schrift: '#e2d3b8',
		farben: { bg: '#2e2925', gruen: '#332d28', wasser: '#3a342e', fluss: '#4a4239', haus: '#37312b', hausRand: '#4a4238', haupt: '#e2d3b8', mittel: '#c9b89a', neben: '#9a8a72', weg: '#5e5446', bahn: '#6a5f50', grenze: '#6a5f50', hoehe: 'rgba(226,211,184,.25)', b: { haupt: 0.95, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'terrakotta', gruppe: 'natur', name: 'Terrakotta', desc: 'Gebrannte Erde mit cremefarbenen Straßen und salbeigrünem Wasser – warm und mediterran.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f3e9dc', schrift: '#9c4a2f',
		farben: { bg: '#c2694a', gruen: '#b96244', wasser: '#8c9a7c', fluss: '#8c9a7c', haus: '#b65e40', hausRand: '#a85438', haupt: '#fbf1e4', mittel: '#f4e4d0', neben: '#e8c9b0', weg: '#d69a7c', bahn: '#e0b398', grenze: '#e0b398', hoehe: 'rgba(251,241,228,.35)', b: { haupt: 1.05, neben: 0.9, weg: 1.1, haus: 0.5 } }
	},
	{
		id: 'salbei', gruppe: 'natur', name: 'Salbei', desc: 'Sanftes Salbeigrün mit tiefgrünen Straßen – beruhigend, natürlich, wie ein Stück Garten an der Wand.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#e9ece2', schrift: '#2c4636',
		farben: { bg: '#d3dac8', gruen: '#c2ccb3', wasser: '#b3c4c2', fluss: '#9db3b1', haus: '#c7cfba', hausRand: '#aeb99f', haupt: '#2c4636', mittel: '#3c5746', neben: '#5d7564', weg: '#8a9b85', bahn: '#7d8f7a', grenze: '#7d8f7a', hoehe: 'rgba(44,70,54,.3)', b: { haupt: 1, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'beere', gruppe: 'farbig', name: 'Beere', desc: 'Tiefes Beerenrot mit zartrosa Linien – romantisch, ideal für Jahrestage und Hochzeiten.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#4e1a33', schrift: '#f6c9d4',
		farben: { bg: '#4e1a33', gruen: '#561d38', wasser: '#3a1227', fluss: '#6e2a4a', haus: null, hausRand: '#6a2846', haupt: '#f8d3dc', mittel: '#eab0c0', neben: '#c77f98', weg: '#86405e', bahn: '#86405e', grenze: '#86405e', hoehe: 'rgba(248,211,220,.3)', b: { haupt: 1, neben: 0.9, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'blaupause', gruppe: 'effekte', name: 'Blaupause', desc: 'Weiße Linien auf Bauplan-Blau mit feinem Millimeterraster – am schönsten mit dem Text-Layout „Bauplan“.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#1f4f8f', schrift: '#ffffff', raster: '#ffffff',
		farben: { bg: '#1f4f8f', gruen: '#23558f', wasser: '#2b63a6', wasserRand: '#cfe0f5', fluss: '#cfe0f5', haus: null, hausRand: '#6f97c9', haupt: '#ffffff', mittel: '#eef4fc', neben: '#bcd2ee', weg: '#87a8d3', bahn: '#a9c3e6', grenze: '#a9c3e6', hoehe: 'rgba(255,255,255,.3)', b: { haupt: 0.9, neben: 0.8, weg: 0.9, haus: 0.6 } }
	},
	{
		id: 'cyanotypie', gruppe: 'effekte', name: 'Cyanotypie', desc: 'Wie ein alter Blaudruck: weiße Linien auf Preußischblau, die Ränder dunkeln nach.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#163566', schrift: '#f1f4fa', vignette: '#0e2449',
		farben: { bg: '#1d4078', gruen: '#21457d', wasser: '#173664', fluss: '#d9e3f2', haus: null, hausRand: '#3a5d94', haupt: '#f4f7fc', mittel: '#e3eaf5', neben: '#b9c9e2', weg: '#7f98c0', bahn: '#9fb4d6', grenze: '#9fb4d6', hoehe: 'rgba(241,244,250,.3)', glut: '#c7d6ef', b: { haupt: 0.95, neben: 0.85, weg: 1, haus: 0.6 } }
	},
	{
		id: 'sumi', gruppe: 'hell', name: 'Sumi', desc: 'Tuschschwarze Linien auf Washi-Papier, Wasser in Zinnoberrot – japanisch reduziert.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f2ebdd', schrift: '#1c1a17',
		farben: { bg: '#f2ebdd', gruen: '#e9e1cf', wasser: '#d4482f', fluss: '#d4482f', haus: '#e4dbc8', hausRand: '#c9bea8', haupt: '#1c1a17', mittel: '#2a2722', neben: '#4a453d', weg: '#8f877a', bahn: '#6e675c', grenze: '#8f877a', hoehe: 'rgba(28,26,23,.3)', b: { haupt: 1.2, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'silbernacht', gruppe: 'nacht', name: 'Silbernacht', desc: 'Silbern schimmernde Straßen auf Anthrazit, zum Rand hin im Dunkel verlierend.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#17181b', schrift: '#e6e8ec', vignette: '#17181b',
		farben: { bg: '#17181b', gruen: '#1b1c20', wasser: '#202329', fluss: '#3a3e46', haus: '#1f2024', hausRand: '#3a3c42', haupt: '#f2f4f7', mittel: '#cfd3da', neben: '#8e939c', weg: '#4d5058', bahn: '#5a5e66', grenze: '#5a5e66', hoehe: 'rgba(230,232,236,.25)', glut: '#c9d2e0', b: { haupt: 0.85, mittel: 0.85, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'sorbet', gruppe: 'farbig', name: 'Sorbet', desc: 'Pfirsich, Flieder und Koralle – zarte Pastelltöne, fröhlich und leicht.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#fbf1ea', schrift: '#d0605a',
		farben: { bg: '#f2c4ad', gruen: '#ecc0a8', wasser: '#c9bfe6', fluss: '#b4a8dc', haus: '#efbea6', hausRand: '#e6b096', haupt: '#d95f59', mittel: '#fdf7f2', neben: '#fffaf6', weg: '#f9dccd', bahn: '#e0a48b', grenze: '#e9b39c', hoehe: 'rgba(224,112,106,.3)', b: { haupt: 1.1, mittel: 1.1, neben: 1.05, weg: 1, haus: 0.5 } }
	},
	{
		id: 'akademie', gruppe: 'natur', name: 'Akademie', desc: 'Altgold auf tiefem Oliv – wie ein Ledereinband in einer alten Bibliothek.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#2f3326', schrift: '#d8bf7f',
		farben: { bg: '#2f3326', gruen: '#343929', wasser: '#252a1f', fluss: '#4a4f38', haus: '#353a2b', hausRand: '#4a5039', haupt: '#d8bf7f', mittel: '#c8ae70', neben: '#a8955f', weg: '#6e6a48', bahn: '#6a6646', grenze: '#6a6646', hoehe: 'rgba(216,191,127,.25)', b: { haupt: 1, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'mokka', gruppe: 'natur', name: 'Mokka', desc: 'Cremige Linien auf warmem Mokkabraun – gemütlich wie ein Café am Nachmittag.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#efe6da', schrift: '#6b4c3b',
		farben: { bg: '#8b6a56', gruen: '#86654f', wasser: '#5c4334', fluss: '#5c4334', haus: '#84624f', hausRand: '#7a5a47', haupt: '#f6ecdf', mittel: '#ecdccb', neben: '#cdb6a2', weg: '#a68671', bahn: '#b39684', grenze: '#b39684', hoehe: 'rgba(246,236,223,.3)', b: { haupt: 1.05, neben: 0.9, weg: 1.1, haus: 0.5 } }
	},
	{
		id: 'ozean', gruppe: 'effekte', name: 'Ozean', desc: 'Feine Linien auf Weiß, die von Türkis über Petrol bis Indigo verlaufen – wie Wasser in der Tiefe.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#1f4a6e', verlauf: ['#2fb3b0', '#1f7f9c', '#24508f', '#2d2a7a'],
		farben: { bg: '#ffffff', gruen: '#ffffff', wasser: '#ffffff', wasserRand: '#000000', fluss: '#000000', haus: '#3a3a3a', hausRand: '#3a3a3a', haupt: '#000000', mittel: '#000000', neben: '#1a1a1a', weg: '#6a6a6a', bahn: '#2a2a2a', grenze: '#555555', hoehe: 'rgba(0,0,0,.35)', b: { haupt: 0.8, mittel: 0.75, neben: 0.7, weg: 0.9, haus: 0.5 } }
	},
	{
		id: 'nebel', gruppe: 'hell', name: 'Nebel', desc: 'Zarte graue Linien, die zum Rand hin sanft ins Weiß verblassen – leise und elegant.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#fbfaf8', schrift: '#3a3d42', vignette: '#fbfaf8',
		farben: { bg: '#fbfaf8', gruen: '#f1f2ee', wasser: '#e3e7ea', fluss: '#cfd6db', haus: '#eeeeec', hausRand: '#dcdcd8', haupt: '#3a3d42', mittel: '#55595f', neben: '#868a90', weg: '#b8bbbf', bahn: '#a9adb2', grenze: '#b8bbbf', hoehe: 'rgba(58,61,66,.25)', b: { haupt: 0.95, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'kupfer', gruppe: 'nacht', name: 'Kupfer', desc: 'Glühendes Kupfer auf tiefem Petrol – warmes Metall trifft kühles Wasserblau.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#0f2c30', schrift: '#e2a473',
		farben: { bg: '#0f2c30', gruen: '#123236', wasser: '#0a2226', fluss: '#1d454a', haus: null, hausRand: '#21474b', haupt: '#f0b17e', mittel: '#d98f5c', neben: '#a8673f', weg: '#5a4232', bahn: '#5a4232', grenze: '#3a5a5c', hoehe: 'rgba(226,164,115,.3)', glut: '#e0884a', b: { haupt: 0.9, mittel: 0.9, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'mosaik', gruppe: 'farbig', name: 'Mosaik', desc: 'Kräftige schwarze Straßen auf Papier, einzelne Häuser bunt eingefärbt – fröhlich wie ein Siebdruck.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f1e8d8', schrift: '#1c1c1c',
		farben: { bg: '#f1e8d8', gruen: '#1fa56b', gruenKlassen: ['grass'], wasser: '#f1e8d8', wasserRand: '#1c1c1c', fluss: '#1c1c1c', flaechen: { commercial: '#e7317a', retail: '#e7317a', industrial: '#f6b13d', railway: '#f6b13d', school: '#18a7b5', university: '#18a7b5', college: '#18a7b5', kindergarten: '#18a7b5', hospital: '#e7317a', cemetery: '#1fa56b', stadium: '#f6b13d', pitch: '#1fa56b', playground: '#f6b13d', garages: '#18a7b5' }, haus: null, hausRand: '#1c1c1c', haupt: '#1c1c1c', mittel: '#1c1c1c', neben: '#1c1c1c', weg: '#1c1c1c', bahn: '#1c1c1c', grenze: '#1c1c1c', hoehe: 'rgba(28,28,28,.3)', b: { haupt: 1.8, neben: 1.6, weg: 1.1, haus: 0.5 } }
	},
	{
		id: 'bordeaux', gruppe: 'farbig', name: 'Bordeaux', desc: 'Weinrotes Land, Straßen und Wasser in Weiß – ruhig, grafisch und edel.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#111111',
		farben: { bg: '#7b3a48', gruen: null, wasser: '#ffffff', wasserRand: null, fluss: '#ffffff', haus: null, hausRand: null, haupt: '#ffffff', mittel: '#ffffff', neben: '#f7eef0', weg: '#e9d6da', bahn: '#e3cdd2', grenze: '#e9d6da', hoehe: 'rgba(255,255,255,.3)', b: { haupt: 1.1, mittel: 1, neben: 1.15, weg: 1.1 } }
	},
	// nach Vorlage Lauf-Poster (Minsk): kühles Graublau, dunkle Schiefer-Straßen – ruhige Bühne für eine rote Route
	{
		id: 'asphalt', gruppe: 'hell', name: 'Asphalt', desc: 'Kühles Graublau mit dunklen Schiefer-Straßen – ruhig und sportlich, perfekt für eine rote Laufroute.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f3f4f6', schrift: '#16181d',
		farben: { bg: '#c9cdd6', gruen: '#bfc5ce', wasser: '#5d6677', wasserRand: '#4c5464', fluss: '#5d6677', haus: '#bcc1cb', hausRand: '#aab0bb', haupt: '#3b404b', mittel: '#4a505c', neben: '#6c7280', weg: '#8c919c', bahn: '#7b808b', grenze: '#6c7280', hoehe: 'rgba(60,65,75,.3)', b: { haupt: 1.15, mittel: 1.1, neben: 1.05 } }
	},
	{
		id: 'kontrast', gruppe: 'nacht', name: 'Kontrast', desc: 'Breite weiße Straßen auf Schwarz – grafisch und plakativ, Route in Pink setzt Akzente.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#121212', schrift: '#ffffff',
		farben: { bg: '#121212', gruen: null, wasser: '#262626', wasserRand: '#5a5a5a', fluss: '#5a5a5a', haus: null, hausRand: null, haupt: '#ffffff', mittel: '#ffffff', neben: '#f2f2f2', weg: '#bdbdbd', bahn: '#8a8a8a', grenze: '#6a6a6a', hoehe: 'rgba(255,255,255,.25)', b: { haupt: 1.8, neben: 1.9, weg: 1.3 } }
	},
	{
		id: 'limette', gruppe: 'farbig', name: 'Limette', desc: 'Kräftiges Limettengrün, feine Straßen in dunklerem Grün, Hauptstraßen schwarz – frisch und sportlich.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#a8cf3e', schrift: '#ffffff',
		farben: { bg: '#a8cf3e', gruen: '#9bc434', wasser: '#92ba2f', wasserRand: '#7ea42a', fluss: '#7ea42a', haus: null, hausRand: null, haupt: '#121a08', mittel: '#121a08', neben: '#6f9626', weg: '#86ad2d', bahn: '#5d8220', grenze: '#5d8220', hoehe: 'rgba(40,60,15,.3)', b: { haupt: 1.7, mittel: 1.9, neben: 0.9, weg: 1.1 } }
	},
	{
		id: 'abendblau', gruppe: 'farbig', name: 'Abendblau', desc: 'Hellblaue Straßen auf Nachtblau, Flüsse in leuchtender Koralle, Parks in Altrosa – modern und edel.', art: 'gezeichnet', vorlage: 'goldnacht', archiv: '', papier: '#2b3954', schrift: '#a9cff3',
		farben: { bg: '#2b3954', gruen: '#6b5671', wasser: '#f2685c', fluss: '#f2685c', haus: null, hausRand: null, haupt: '#bcdcfb', mittel: '#a9cff3', neben: '#93bde6', weg: '#5f7ea6', bahn: '#7a9bc4', grenze: '#5f7ea6', hoehe: 'rgba(169,207,243,.25)', b: { haupt: 1.05, neben: 1.1, weg: 1.2 } }
	},
	{
		id: 'kueste', gruppe: 'farbig', name: 'Küste', desc: 'Zartes Pfirsich-Land, Meer und Seen in sanftem Türkis, Straßen in Koralle, Grenzen strichpunktiert – leicht und sommerlich.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#2c5d55',
		farben: { bg: '#fcefe5', gruen: null, wasser: '#a5cfbf', wasserRand: '#6ea893', fluss: '#8cc3ae', parkRand: '#4d5b56', haus: null, hausRand: '#efc4b2', haupt: '#e07f68', mittel: '#e8988a', neben: '#eeb3a3', weg: '#f2c8ba', bahn: '#cfa797', grenze: '#4d5352', grenzeStrich: [6, 2.2, 0.6, 2.2], hoehe: 'rgba(100,150,130,.45)', b: { haupt: 0.85, mittel: 0.9, neben: 0.85, weg: 1, haus: 0.8 } }
	},
	{
		id: 'mint', gruppe: 'hell', name: 'Mint', desc: 'Weißes Land, Wasser in zartem Mint, feine graue Straßen und gestrichelte Grenzen – leise, luftig und nordisch.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#36444a',
		farben: { bg: '#ffffff', gruen: null, wasser: '#bfe3dc', wasserRand: null, fluss: '#9fd1c7', haus: null, hausRand: '#d5dadc', haupt: '#d98577', mittel: '#8a9398', neben: '#a9b1b5', weg: '#d2d7d9', bahn: '#c3c9cc', grenze: '#3e4447', grenzeStrich: [4, 2.5], gemeinden: '#7a8287', hoehe: 'rgba(120,150,145,.4)', b: { haupt: 0.7, mittel: 0.75, neben: 0.8, weg: 0.9, haus: 0.7 } }
	},
	{
		id: 'zeitung', gruppe: 'hell', name: 'Zeitung', desc: 'Schwarze Linien auf grauem Zeitungspapier mit feinem Rahmen – wie ein Stadtplan aus einer alten Tageszeitung.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ece8de', schrift: '#141414', kartenRahmen: '#141414',
		farben: { bg: '#ece8de', gruen: '#e3dfd3', wasser: '#cfcabd', wasserRand: '#8a857a', fluss: '#8a857a', haus: '#dcd7ca', hausRand: '#b9b3a5', haupt: '#141414', mittel: '#1e1e1e', neben: '#3a3a3a', weg: '#8a857a', bahn: '#141414', grenze: '#6a665d', hoehe: 'rgba(20,20,20,.3)', b: { haupt: 1.1, neben: 0.9, weg: 1, haus: 0.5 } }
	},
	{
		id: 'polarlicht', gruppe: 'nacht', name: 'Polarlicht', desc: 'Straßen leuchten mintgrün wie Nordlichter, Wasser in Violettblau – auf tiefem Nachthimmel, nach außen verglühend.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#061219', schrift: '#8ff7d0', vignette: '#061219',
		farben: { bg: '#061219', gruen: '#08161d', wasser: '#121a3a', fluss: '#5b6fd6', haus: null, hausRand: '#123038', haupt: '#a8fbdc', mittel: '#6fe8c6', neben: '#2f9e9a', weg: '#1d4f5a', bahn: '#1d4f5a', grenze: '#1d4f5a', hoehe: 'rgba(143,247,208,.3)', glut: '#2fe0b0', b: { haupt: 0.85, mittel: 0.85, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'rosegold', gruppe: 'nacht', name: 'Roségold', desc: 'Schimmerndes Roségold auf fast schwarzem Grund – elegant wie Schmuck, ideal als Hochzeitsgeschenk.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#1a1416', schrift: '#f0c2b0', vignette: '#1a1416',
		farben: { bg: '#1a1416', gruen: '#1e171a', wasser: '#231b1e', fluss: '#3d2f31', haus: '#201a1c', hausRand: '#3d2f31', haupt: '#f6cdbd', mittel: '#e3a894', neben: '#a8776b', weg: '#5a4440', bahn: '#5a4440', grenze: '#5a4440', hoehe: 'rgba(240,194,176,.25)', glut: '#e8a890', b: { haupt: 0.85, mittel: 0.85, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	{
		id: 'ocker', gruppe: 'natur', name: 'Ocker', desc: 'Senfgelbes Ocker mit dunkelbraunen Straßen und petrolfarbenem Wasser – warm, kräftig, im Stil der 70er.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f4ead6', schrift: '#7a5418',
		farben: { bg: '#d9a441', gruen: '#cf9b3c', wasser: '#2f4a48', fluss: '#2f4a48', haus: '#cf9a3a', hausRand: '#c18c31', haupt: '#3a2a18', mittel: '#4a3720', neben: '#6e5430', weg: '#a57d3a', bahn: '#6e5430', grenze: '#6e5430', hoehe: 'rgba(58,42,24,.3)', b: { haupt: 1.05, neben: 0.9, weg: 1, haus: 0.5 } }
	},
	// nach Vorlage Lyon-Poster: helles Creme, Straßen in Violett bis Graublau, Flüsse sonnengelb
	{
		id: 'fliedergold', gruppe: 'farbig', name: 'Flieder & Gold', desc: 'Helles Creme, feine Straßen in Violett und Graublau, Flüsse in sonnigem Gelb – leicht und elegant.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f6f3ea', schrift: '#3a2a78',
		farben: { bg: '#f6f3ea', gruen: '#f0ede3', wasser: '#f1d98b', wasserRand: '#e6c76a', fluss: '#ecd07c', haus: '#e9e6de', hausRand: '#d8d4cb', haupt: '#4a3d92', mittel: '#6357a8', neben: '#7d84a8', weg: '#aeb3c6', bahn: '#8c7fc0', grenze: '#8c7fc0', hoehe: 'rgba(58,42,120,.25)', b: { haupt: 0.85, mittel: 0.9, neben: 0.85, weg: 0.9 } }
	},
	{
		id: 'lavendel', gruppe: 'farbig', name: 'Lavendel', desc: 'Zartes Lavendel mit tiefvioletten Straßen und hellem Wasser – verträumt und frisch.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f3f0f9', schrift: '#3e2f6b',
		farben: { bg: '#cfc4e6', gruen: '#c5b9e0', wasser: '#f4f1fa', fluss: '#f4f1fa', haus: '#c6badf', hausRand: '#b5a7d4', haupt: '#2a1f4f', mittel: '#3e2f6b', neben: '#5d4d8c', weg: '#9a8cc2', bahn: '#7d6eab', grenze: '#7d6eab', hoehe: 'rgba(62,47,107,.3)', b: { haupt: 1, neben: 0.85, weg: 1, haus: 0.5 } }
	},
	{
		id: 'morgenrot', gruppe: 'effekte', name: 'Morgenrot', desc: 'Feine Linien auf Weiß, die von Sonnengelb über Rosa bis Violett verlaufen – wie ein Sonnenaufgang.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#ffffff', schrift: '#b0476a', verlauf: ['#f3b13f', '#ef7a6a', '#d9558f', '#8a3fa0'],
		farben: { bg: '#ffffff', gruen: '#ffffff', wasser: '#ffffff', wasserRand: '#000000', fluss: '#000000', haus: '#3a3a3a', hausRand: '#3a3a3a', haupt: '#000000', mittel: '#000000', neben: '#1a1a1a', weg: '#6a6a6a', bahn: '#2a2a2a', grenze: '#555555', hoehe: 'rgba(0,0,0,.35)', b: { haupt: 0.8, mittel: 0.75, neben: 0.7, weg: 0.9, haus: 0.5 } }
	},
	{
		id: 'kreide', gruppe: 'effekte', name: 'Kreide', desc: 'Kreideweiße Linien auf Tafelgrün mit weichem Schimmer – wie von Hand an die Schultafel gezeichnet.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#2b3732', schrift: '#f1f0ea', vignette: '#222c28',
		farben: { bg: '#2e3a35', gruen: '#313e38', wasser: '#28332f', wasserRand: '#b9c2bc', fluss: '#b9c2bc', haus: null, hausRand: '#4a5751', haupt: '#f4f3ed', mittel: '#e4e4dc', neben: '#aeb6b0', weg: '#6a7670', bahn: '#8a948e', grenze: '#8a948e', hoehe: 'rgba(241,240,234,.3)', glut: '#dfe5e0', b: { haupt: 0.9, mittel: 0.9, neben: 0.95, weg: 1.1, haus: 0.6 } }
	},
	// ---------- Nach Bildvorlagen des Inhabers (Runde „Folie & neue Stile“) ----------
	{
		id: 'anthrazit', gruppe: 'nacht', name: 'Anthrazit & Rosé', desc: 'Cremefarbene Straßen auf Anthrazit, Flüsse und Seen in zartem Rosé – ruhig, modern und warm.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#2c2b2a', schrift: '#f1e3c8',
		farben: { bg: '#2c2b2a', gruen: '#242322', wasser: '#e8918f', fluss: '#e8918f', haus: '#302f2d', hausRand: '#3d3b38', haupt: '#f4e6cb', mittel: '#e9d8b8', neben: '#bfae92', weg: '#6f665a', bahn: '#8a8072', grenze: '#8a8072', hoehe: 'rgba(241,227,200,.25)', b: { haupt: 1, neben: 0.9, weg: 1, haus: 0.5 } }
	},
	{
		id: 'zimt', gruppe: 'natur', name: 'Zimt', desc: 'Rostrote Straßen auf Creme, Wasser in stillem Graublau, Parks in Beige – warm und klassisch wie ein alter Reiseatlas.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f6eee2', schrift: '#8a3f1e',
		farben: { bg: '#f6eee2', gruen: '#e8dcc3', wasser: '#a8c3c4', fluss: '#a8c3c4', haus: null, hausRand: '#ead7c3', haupt: '#b4532a', mittel: '#c0693f', neben: '#d39b7a', weg: '#e3c2a8', bahn: '#c8a48b', grenze: '#b4532a', grenzeStrich: [4, 2], hoehe: 'rgba(180,83,42,.3)', b: { haupt: 1, mittel: 0.9, neben: 0.85, weg: 0.9, haus: 0.6 } }
	},
	{
		id: 'landschaftsplan', gruppe: 'natur', name: 'Landschaftsplan', desc: 'Wie ein Architekten-Plan: helles Grau, Wälder und Wiesen in vielen Grüntönen, Flüsse fast schwarz – detailreich und edel.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f4f3ef', schrift: '#1f2b26',
		farben: { bg: '#f1f1ed', gruen: '#cfdcae', gruenKlassen: ['grass', 'wood', 'farmland', 'wetland'], gruenFarben: { wood: '#5f7a45', grass: '#cfdcae', farmland: '#e7ebcf', wetland: '#a9bf98' }, wasser: '#1e3436', wasserRand: '#1e3436', fluss: '#1e3436', haus: '#e3e2dd', hausRand: '#b7b6b0', haupt: '#8d8f8a', mittel: '#a9aaa5', neben: '#c4c5c0', weg: '#b9c29d', bahn: '#9a9b96', grenze: '#7d847a', flaechen: { commercial: '#f0d9d5', retail: '#f0d9d5', cemetery: '#c3cfa6' }, hoehe: 'rgba(60,80,50,.3)', b: { haupt: 1.1, mittel: 1, neben: 0.85, weg: 0.8, haus: 0.6 } }
	},
	// ---------- Metallic-Folie (bald bestellbar): Folien-Teile stehen in „folie“ – am Bildschirm im Folienton,
	// in der Druckdatei reinweiß (#FFFFFF = Folie beim Druckpartner), siehe folieFarben() ----------
	{
		id: 'folieNacht', gruppe: 'folie', name: 'Folie Nachtblau', desc: 'Straßen und Wasser in Gold- oder Silberfolie auf tiefem Nachtblau – edel, glänzt bei jedem Lichteinfall.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#14223b', schrift: '#c8a14f',
		folie: ['wasser', 'fluss', 'haupt', 'mittel', 'neben', 'weg', 'bahn', 'grenze', 'hoehe'],
		farben: { bg: '#14223b', gruen: null, wasser: '#c8a14f', fluss: '#c8a14f', haus: null, hausRand: null, haupt: '#c8a14f', mittel: '#c8a14f', neben: '#c8a14f', weg: '#c8a14f', bahn: '#c8a14f', grenze: '#c8a14f', hoehe: '#c8a14f', b: { haupt: 1.05, mittel: 0.95, neben: 0.8, weg: 0.75 } }
	},
	{
		id: 'folieSchwarz', gruppe: 'folie', name: 'Folie Schwarz', desc: 'Metallisch glänzende Straßen auf mattem Schwarz – maximaler Kontrast.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#141414', schrift: '#c8a14f',
		folie: ['wasser', 'fluss', 'haupt', 'mittel', 'neben', 'weg', 'bahn', 'grenze', 'hoehe'],
		farben: { bg: '#141414', gruen: null, wasser: '#c8a14f', fluss: '#c8a14f', haus: null, hausRand: null, haupt: '#c8a14f', mittel: '#c8a14f', neben: '#c8a14f', weg: '#c8a14f', bahn: '#c8a14f', grenze: '#c8a14f', hoehe: '#c8a14f', b: { haupt: 1.05, mittel: 0.95, neben: 0.8, weg: 0.75 } }
	},
	{
		id: 'folieSmaragd', gruppe: 'folie', name: 'Folie Smaragd', desc: 'Folien-Linien auf tiefem Smaragdgrün – warm, edel, wie ein Buchrücken.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#173a30', schrift: '#c8a14f',
		folie: ['wasser', 'fluss', 'haupt', 'mittel', 'neben', 'weg', 'bahn', 'grenze', 'hoehe'],
		farben: { bg: '#173a30', gruen: null, wasser: '#c8a14f', fluss: '#c8a14f', haus: null, hausRand: null, haupt: '#c8a14f', mittel: '#c8a14f', neben: '#c8a14f', weg: '#c8a14f', bahn: '#c8a14f', grenze: '#c8a14f', hoehe: '#c8a14f', b: { haupt: 1.05, mittel: 0.95, neben: 0.8, weg: 0.75 } }
	},
	{
		id: 'folieWeiss', gruppe: 'folie', name: 'Folie Weiß', desc: 'Glänzende Folien-Linien auf hellem Karton – leicht, elegant, wie eine Hochzeitseinladung.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#f7f5f0', schrift: '#c8a14f',
		folie: ['wasser', 'fluss', 'haupt', 'mittel', 'neben', 'weg', 'bahn', 'grenze', 'hoehe'],
		farben: { bg: '#f7f5f0', gruen: null, wasser: '#c8a14f', fluss: '#c8a14f', haus: null, hausRand: null, haupt: '#c8a14f', mittel: '#c8a14f', neben: '#c8a14f', weg: '#c8a14f', bahn: '#c8a14f', grenze: '#c8a14f', hoehe: '#c8a14f', b: { haupt: 1.05, mittel: 0.95, neben: 0.8, weg: 0.75 } }
	},
	{
		id: 'folieFlaeche', gruppe: 'folie', name: 'Folie Fläche', desc: 'Das ganze Land glänzt in Folie, Straßen und Wasser bleiben dunkel ausgespart – plakativ und luxuriös.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#14223b', schrift: '#c8a14f',
		folie: ['bg', 'hoehe'],
		farben: { bg: '#c8a14f', gruen: null, wasser: '#14223b', fluss: '#14223b', haus: null, hausRand: null, haupt: '#14223b', mittel: '#14223b', neben: '#1d2b47', weg: '#2c3a57', bahn: '#14223b', grenze: '#14223b', hoehe: '#c8a14f', b: { haupt: 1.1, mittel: 1, neben: 0.85, weg: 0.8 } }
	},
	// ---------- Länderfarben: nur die offiziellen Flaggenfarben (+ hellere/dunklere Stufen davon) ----------
	// Quellen: DE Bundesregierung 2020 (Schwarz #000000, Rot #FF0000, Gold #FFCC00) · HU MSZ 1361:2009 (#CE2939, #477050)
	// FR Gestaltungssystem des Staates (#000091, #E1000F) · ES Real Decreto 441/1981, CIELAB → sRGB (#AD1519, #FABD00)
	// SE Förordning 1983:826, NCS 4055-R95B / 0580-Y10R → übliche Bildschirmwerte (#006AA7, #FECC02)
	// JP Gesetz 1999 nennt nur „tiefes Rot“ → übliche Bildschirmfarbe #BC002D (≈ Pantone 193 C)
	// Nur zwei Flaggenfarben (Japan): Rot für das Auffällige, Grautöne + zarte Rot-Stufen für den Rest
	{
		id: 'flaggeDE', gruppe: 'flagge', name: 'Deutschland', desc: 'Schwarz, Rot, Gold – goldene Straßen auf Schwarz, Wasser in Rot.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#000000', schrift: '#FFCC00',
		farben: { bg: '#000000', gruen: '#141100', wasser: '#FF0000', wasserRand: '#FF0000', fluss: '#FF0000', haus: null, hausRand: '#3d3100', haupt: '#FFCC00', mittel: '#FFCC00', neben: '#b38f00', weg: '#5c4a00', bahn: '#FF0000', grenze: '#FF0000', hoehe: 'rgba(255,204,0,.25)', b: { haupt: 1.2, mittel: 1.1, haus: 0.6 } }
	},
	{
		id: 'flaggeHU', gruppe: 'flagge', name: 'Ungarn', desc: 'Rot, Weiß, Grün – rote Straßen auf Weiß, Wasser und Parks in Grün.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#FFFFFF', schrift: '#CE2939',
		farben: { bg: '#FFFFFF', gruen: '#dae2dc', wasser: '#477050', wasserRand: '#477050', fluss: '#477050', haus: '#f5f7f5', hausRand: '#c8d4cb', haupt: '#CE2939', mittel: '#CE2939', neben: '#477050', weg: '#a3b8a8', bahn: '#477050', grenze: '#477050', hoehe: 'rgba(71,112,80,.3)', b: { haupt: 1.15, mittel: 1.05, neben: 0.9 } }
	},
	{
		id: 'flaggeFR', gruppe: 'flagge', name: 'Frankreich', desc: 'Blau, Weiß, Rot – blaue Straßen auf Weiß, Hauptstraßen und Wasser in Rot.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#FFFFFF', schrift: '#000091',
		farben: { bg: '#FFFFFF', gruen: '#ececf6', wasser: '#000091', wasserRand: '#000091', fluss: '#000091', haus: '#f6f6fb', hausRand: '#cfcfe6', haupt: '#E1000F', mittel: '#000091', neben: '#000091', weg: '#8c8cc8', bahn: '#E1000F', grenze: '#E1000F', hoehe: 'rgba(0,0,145,.3)', b: { haupt: 1.2, mittel: 1, neben: 0.8 } }
	},
	{
		id: 'flaggeES', gruppe: 'flagge', name: 'Spanien', desc: 'Rot und Gelb – rote Straßen auf sonnigem Gelb, Wasser in Rot.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#FABD00', schrift: '#AD1519',
		farben: { bg: '#FABD00', gruen: '#f0b000', wasser: '#AD1519', wasserRand: '#AD1519', fluss: '#AD1519', haus: '#f3b400', hausRand: '#d99a00', haupt: '#AD1519', mittel: '#AD1519', neben: '#c0450f', weg: '#de8a06', bahn: '#AD1519', grenze: '#AD1519', hoehe: 'rgba(173,21,25,.3)', b: { haupt: 1.2, mittel: 1.05, neben: 0.9 } }
	},
	{
		id: 'flaggeSE', gruppe: 'flagge', name: 'Schweden', desc: 'Blau und Gelb – gelbe Straßen auf Schwedenblau, Wasser in tieferem Blau.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#006AA7', schrift: '#FECC02',
		farben: { bg: '#006AA7', gruen: '#0a6299', wasser: '#004b78', wasserRand: '#004b78', fluss: '#004b78', haus: null, hausRand: '#2b84b8', haupt: '#FECC02', mittel: '#FECC02', neben: '#bfb43a', weg: '#4f93a8', bahn: '#FECC02', grenze: '#FECC02', hoehe: 'rgba(254,204,2,.3)', b: { haupt: 1.2, mittel: 1.05, neben: 0.9 } }
	},
	{
		id: 'flaggeJP', gruppe: 'flagge', name: 'Japan', desc: 'Rot und Weiß – rote Hauptstraßen auf Weiß, der Rest in ruhigem Grau, Wasser zart gerötet.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#FFFFFF', schrift: '#BC002D',
		farben: { bg: '#FFFFFF', gruen: '#f2eeee', wasser: '#f6dde2', wasserRand: '#e7a3b0', fluss: '#e7a3b0', haus: '#f3f2f2', hausRand: '#d9d6d6', haupt: '#BC002D', mittel: '#BC002D', neben: '#8f8a8b', weg: '#c9c4c5', bahn: '#6e6869', grenze: '#BC002D', hoehe: 'rgba(188,0,45,.25)', b: { haupt: 1.25, mittel: 1.05, neben: 0.85 } }
	},
	// ---------- Topografie: Höhenlinien sind das Motiv, Straßen nur angedeutet ----------
	{
		id: 'topoNacht', gruppe: 'topo', name: 'Topografie Nacht', desc: 'Helle Höhenlinien auf Schwarz, Hauptstraßen in mattem Gold – wie eine Reliefkarte bei Nacht.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#0d0f12', schrift: '#f1ede4',
		farben: { bg: '#0d0f12', gruen: null, wasser: '#14171c', wasserRand: '#2c323b', fluss: '#2c323b', haus: null, hausRand: null, haupt: '#b8862b', mittel: '#3a3e45', neben: '#25282e', weg: '#1d2025', bahn: '#25282e', grenze: '#3a3e45', hoehe: 'rgba(220,220,220,.5)', b: { haupt: 0.75, neben: 0.8, weg: 1 }, topo: { fein: 'rgba(215,215,215,.30)', mittel: 'rgba(225,225,225,.55)', haupt: 'rgba(240,240,240,.78)', b: 1 } }
	},
	{
		id: 'topoGrau', gruppe: 'topo', name: 'Topografie Grau', desc: 'Weiße Höhenlinien auf Schiefergrau, feine Linien gestrichelt – klar wie eine Wanderkarte.', art: 'gezeichnet', vorlage: 'schwarzweiss', archiv: '', papier: '#4a4b4e', schrift: '#ffffff',
		farben: { bg: '#4a4b4e', gruen: null, wasser: '#424346', wasserRand: 'rgba(255,255,255,.35)', fluss: 'rgba(255,255,255,.35)', haus: null, hausRand: null, haupt: 'rgba(255,255,255,.4)', mittel: 'rgba(255,255,255,.22)', neben: 'rgba(255,255,255,.13)', weg: 'rgba(255,255,255,.08)', bahn: 'rgba(255,255,255,.13)', grenze: 'rgba(255,255,255,.3)', hoehe: 'rgba(255,255,255,.6)', b: { haupt: 0.8, neben: 0.8, weg: 1 }, topo: { fein: 'rgba(255,255,255,.55)', mittel: 'rgba(255,255,255,.8)', haupt: '#ffffff', b: 1.1, strich: true } }
	},
	{
		id: 'topoSand', gruppe: 'topo', name: 'Topografie Sand', desc: 'Braune Höhenlinien auf hellem Sand, Straßen nur angedeutet – wie eine alte Wanderkarte.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#efe4cf', schrift: '#5e4128',
		farben: { bg: '#e9dcc2', gruen: null, wasser: '#cfd8d2', wasserRand: '#8fa39b', fluss: '#8fa39b', haus: null, hausRand: null, haupt: 'rgba(94,65,40,.55)', mittel: 'rgba(94,65,40,.32)', neben: 'rgba(94,65,40,.2)', weg: 'rgba(94,65,40,.12)', bahn: 'rgba(94,65,40,.2)', grenze: 'rgba(94,65,40,.35)', hoehe: 'rgba(122,82,48,.6)', b: { haupt: 0.8, neben: 0.8, weg: 1 }, topo: { fein: 'rgba(140,96,58,.35)', mittel: 'rgba(122,82,48,.6)', haupt: 'rgba(94,62,34,.85)', b: 1 } }
	},
	{
		id: 'gletscher', gruppe: 'topo', name: 'Gletscher', desc: 'Eisblaue Höhenlinien auf Weiß – klar und kühl, wie Schnee und Fels im Hochgebirge.', art: 'gezeichnet', vorlage: 'stadtplan', archiv: '', papier: '#f6f9fb', schrift: '#2f5878',
		farben: { bg: '#f6f9fb', gruen: null, wasser: '#dbe9f3', wasserRand: '#8fb3cf', fluss: '#8fb3cf', haus: null, hausRand: null, haupt: 'rgba(47,88,120,.5)', mittel: 'rgba(47,88,120,.3)', neben: 'rgba(47,88,120,.18)', weg: 'rgba(47,88,120,.1)', bahn: 'rgba(47,88,120,.18)', grenze: 'rgba(47,88,120,.3)', hoehe: 'rgba(80,130,170,.6)', b: { haupt: 0.8, neben: 0.8, weg: 1 }, topo: { fein: 'rgba(110,160,200,.38)', mittel: 'rgba(80,130,175,.62)', haupt: 'rgba(47,95,140,.85)', b: 1 } }
	},
	// ---------- Landkarte ----------
	{ id: 'strassenkarte', name: 'Straßenkarte', desc: 'Wie eine gedruckte Straßenkarte: Gebäude, Parks, Wasser in natürlichen Farben.', art: 'landkarte', vorlage: 'stadtplan', archiv: 'liberty', url: 'liberty', hoehe: 'rgba(140,110,70,.45)' },
	{ id: 'hellgrau', name: 'Hellgrau', desc: 'Dezente Grautöne – ruhig und modern, passt zu jedem Raum.', art: 'landkarte', vorlage: 'stadtplan', archiv: 'positron', url: 'positron', hoehe: 'rgba(120,120,120,.4)', hausRand: '#bdbdb8' },
	{ id: 'farbig', name: 'Farbig', desc: 'Kräftige Farben für Straßen, Wasser und Grün – fröhlich und lebendig.', art: 'landkarte', vorlage: 'stadtplan', archiv: 'bright', url: 'bright', hoehe: 'rgba(140,110,70,.45)' },
	{ id: 'luftbild', name: 'Luftbild (Bayern)', desc: 'Amtliches Luftbild, 40 cm genau – bisher nur in Bayern verfügbar.', art: 'landkarte', vorlage: 'stadtplan', archiv: 'satellit', url: 'liberty', luftbild: true, hoehe: 'rgba(255,255,255,.4)' }
];

// Länderfarben: von Hand abgestimmte Länder zuerst („Beliebt“), dann alle übrigen automatisch aus den Flaggenfarben
for (const s of LIVE_STILE) if (s.gruppe === 'flagge') Object.assign(s, { beliebt: true, kontinent: kontinentVon(s.id.slice(6)) });
LIVE_STILE.push(...flaggenStile(new Set(LIVE_STILE.map((s) => s.id))));

/** Anzahl der Kartenstile ohne die Länderfarben (für Texte wie „60 Kartenstile“) */
export const STIL_ANZAHL = LIVE_STILE.filter((s) => s.gruppe !== 'flagge').length;

/** Stil nach Schlüssel (unbekannt → Stadtplan) @param {string} [id] */
export const liveStil = (id) => LIVE_STILE.find((s) => s.id === id) || LIVE_STILE[0];

/* ---------- Eigene Farben (Bereich „Farben“) ---------- */
/**
 * Eigene Farben, die über einem gezeichneten Stil liegen. Jedes Feld ist optional (fehlt = Farbe des Stils).
 * land = Kartengrund, haupt = Hauptstraßen, strassen = übrige Straßen/Wege, gebaeude, wasser, gruen;
 * papier/schrift gelten fürs Poster (siehe stilFarben in neu.js).
 * @typedef {{ land?: string, haupt?: string, strassen?: string, gebaeude?: string, wasser?: string, gruen?: string, papier?: string, schrift?: string, vorlage?: string }} EigeneFarben
 */

/** Hex-Farbe → [r,g,b] @param {string} c */
function rgb(c) {
	const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
	if (!m) return null;
	const n = parseInt(m[1], 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/**
 * Zwei Farben mischen (a → b um t). Nicht-Hex (z. B. rgba) bleibt a.
 * @param {string} a @param {string} b @param {number} t
 */
export function mischen(a, b, t) {
	const x = rgb(a),
		y = rgb(b);
	if (!x || !y) return a;
	return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/** Helligkeit 0…1 (für Kontrast-Entscheidungen) @param {string} c */
export function hell(c) {
	const x = rgb(c);
	if (!x) return 1;
	const f = x.map((v) => {
		const u = v / 255;
		return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
}

/**
 * Farben eines gezeichneten Stils mit eigenen Farben überlagern.
 * @param {import('./stadtplan-stil.js').Farben} F @param {EigeneFarben|null|undefined} o
 * @returns {import('./stadtplan-stil.js').Farben}
 */
export function farbenMit(F, o) {
	if (!o || !F) return F;
	const L = { ...F };
	if (o.land) {
		L.bg = o.land;
		// Grenzen und Höhenlinien bleiben auf dem neuen Grund erkennbar
		L.grenze = mischen(o.land, hell(o.land) > 0.4 ? '#000000' : '#ffffff', 0.35);
	}
	if (o.haupt) L.haupt = o.haupt;
	if (o.strassen) {
		L.mittel = L.neben = o.strassen;
		L.weg = mischen(o.strassen, L.bg, 0.35);
		L.bahn = mischen(o.strassen, L.bg, 0.3);
		if (!o.haupt) L.haupt = o.strassen;
	}
	if (o.gebaeude) {
		if (L.haus || !L.hausRand) {
			// Häuser als Fläche (+ etwas kräftigerer Rand)
			L.haus = o.gebaeude;
			L.hausRand = mischen(o.gebaeude, hell(o.gebaeude) > 0.3 ? '#000000' : '#ffffff', 0.18);
		} else L.hausRand = o.gebaeude; // Stil zeichnet Häuser nur als Umriss → Umriss färben
	}
	if (o.wasser) {
		L.wasser = o.wasser;
		L.fluss = o.wasser;
		if (L.wasserRand) L.wasserRand = mischen(o.wasser, hell(o.wasser) > 0.3 ? '#000000' : '#ffffff', 0.2);
	}
	if (o.gruen) {
		L.gruen = o.gruen;
		delete L.gruenFarben;
		if (!F.gruen) L.gruenKlassen = ['grass', 'wood'];
	}
	return L;
}

/* ---------- Metallic-Folie ---------- */
/** Folientöne für die Bildschirm-Vorschau (der Glanz kommt als eigene Ebene darüber) */
export const FOLIE_TON = { gold: '#c8a14f', silber: '#b9bec4' };
/**
 * Farben eines Folien-Stils: Folien-Teile im Folienton (Bildschirm) – oder als Maske:
 * Folie weiß, alles andere schwarz (daraus entstehen Glanz-Ebene und Druckdatei).
 * @param {any} F Farben @param {string[]|undefined} keys Folien-Teile @param {{ton?: string, maske?: boolean}|null|undefined} o
 */
export function folieFarben(F, keys, o) {
	if (!F || !keys || !o) return F;
	const L = { ...F };
	if (o.maske) {
		for (const [k, v] of Object.entries(L)) if (typeof v === 'string') L[k] = '#000000';
		for (const k of ['glut', 'flaechen', 'topo', 'hausBunt', 'gruenFarben']) delete L[k];
	}
	const ton = o.maske ? '#ffffff' : /** @type {any} */ (FOLIE_TON)[o.ton || 'gold'] || FOLIE_TON.gold;
	for (const k of keys) if (L[k] != null) L[k] = ton;
	return L;
}

/**
 * Wirksame Kartenfarben des Posters (Stil + eigene Farben), null bei Landkarten-Stilen.
 * @param {{ stil?: string, farben?: EigeneFarben }|null|undefined} karte S.karte
 */
export function kartenFarben(karte) {
	const st = liveStil((karte && karte.stil) || undefined);
	return st.farben ? farbenMit(st.farben, karte && karte.farben) : null;
}

/** Grob: liegt der Punkt in Bayern? (Luftbilder gibt es bisher nur dort) @param {number} lon @param {number} lat */
export function inBayern(lon, lat) {
	if (lon < 8.95 || lon > 13.85 || lat < 47.27 || lat > 50.57) return false;
	if (lat > 50.2 && lon < 9.7) return false;
	if (lat > 50.35 && lon > 10.2 && lon < 11.8) return false;
	if (lon < 10.0 && lat < 49.0) return false;
	return true;
}

/* ---------- Höhenlinien (aus dem freien Höhenmodell, im Browser berechnet) ---------- */
/** @type {any} */
let DEM = null;
/** @type {any} */
let demLib = null;
/**
 * Höhenlinien-Quelle einmalig vorbereiten (lädt den kleinen Rechenbaustein erst bei Bedarf).
 * @param {any} lib MapLibre
 */
async function hoehenQuelle(lib, topo = false) {
	// Zoomstufen passend zur doppelten Bezugsbreite (siehe DICHTE in stadtplan-stil.js)
	const stufenVerschieben = (/** @type {Record<number, number[]>} */ t) => Object.fromEntries(Object.entries(t).map(([z, v]) => [+z + Math.log2(DICHTE), v]));
	if (!DEM) {
		const mod = /** @type {any} */ (await import('maplibre-contour'));
		const mlc = mod.default || mod;
		DEM = new mlc.DemSource({ url: KONFIG.terrain, encoding: 'terrarium', maxzoom: 13, worker: true });
	}
	if (demLib !== lib) {
		DEM.setupMaplibre(lib);
		demLib = lib;
	}
	return {
		type: 'vector',
		tiles: [
			DEM.contourProtocolUrl({
				// [feine, kräftige] Linie in Metern je Zoomstufe
				// Topografie-Stile: dichter, mit drei Stufen (fein · mittel · kräftig)
				thresholds: topo
					? stufenVerschieben({ 7: [50, 250, 500], 9: [25, 100, 250], 11: [10, 50, 100], 12: [5, 25, 50], 14: [5, 25, 50] })
					: stufenVerschieben({ 7: [200, 1000], 9: [100, 500], 11: [50, 250], 12: [20, 100], 14: [10, 50] }),
				elevationKey: 'ele',
				levelKey: 'level',
				contourLayer: 'hoehen'
			})
		],
		maxzoom: 15
	};
}

/* ---------- fertige Landkarten-Stile (von OpenFreeMap, in der App abgelegt) ---------- */
/** @type {Map<string, any>} */
const JSON_CACHE = new Map();
/** @param {string} name Stil-Datei (liberty, positron, bright) */
async function holeStil(name) {
	// Stil-Beschreibungen liegen in der App selbst (static/karten-stile) – kein Abruf bei OpenFreeMap
	const url = asset(/** @type {any} */ (`karten-stile/${name}.json`));
	if (!JSON_CACHE.has(url)) {
		const r = await fetch(url);
		if (!r.ok) throw new Error('Kartenstil konnte nicht geladen werden (' + r.status + ')');
		JSON_CACHE.set(url, await r.json());
	}
	return structuredClone(JSON_CACHE.get(url));
}

/**
 * Sichtbarkeit nach „Kartendetails“ auf einen fertigen Stil anwenden (Gebäude/Straßen nach Kachel-Ebene).
 * @param {any[]} layers @param {{haeuser?: boolean, strassen?: boolean}} d
 */
function details(layers, d) {
	for (const l of layers) {
		const q = l['source-layer'];
		const aus = (HAUS_QUELLEN.includes(q) && d.haeuser === false) || (STRASSEN_QUELLEN.includes(q) && d.strassen === false);
		if (aus) l.layout = { ...(l.layout || {}), visibility: 'none' };
	}
}

/**
 * Hausränder der fertigen Landkarten-Stile als geglättete Linie: „fill-outline-color“ zeichnet MapLibre
 * nur als ungeglättete 1-Pixel-Linie (treppig, auch im Druck). Der Rand wird zu einer eigenen Linie.
 * @param {any[]} layers @param {string} [randFarbe] eigene Randfarbe (wenn der Stil zu blass ist)
 */
function glatteRaender(layers, randFarbe) {
	/** @type {any[]} */
	const neu = [];
	for (const l of layers) {
		// 3D-Gebäude: von genau oben blitzen die Wände als gepunktete Kanten durch → flache Hausfläche mit Rand
		if (l.type === 'fill-extrusion') {
			if (l['source-layer'] !== 'building') continue;
			const farbe = l.paint && typeof l.paint['fill-extrusion-color'] === 'string' ? l.paint['fill-extrusion-color'] : '#dddddd';
			/** @type {any} */
			const flach = { id: l.id + '-flach', type: 'fill', source: l.source, 'source-layer': 'building', layout: { visibility: (l.layout && l.layout.visibility) || 'visible' }, paint: { 'fill-color': farbe, 'fill-antialias': true, 'fill-outline-color': randFarbe || 'hsl(35,6%,74%)' } };
			for (const k of ['minzoom', 'maxzoom', 'filter']) if (l[k] !== undefined) flach[k] = l[k];
			neu.push(...glatteRaender([flach], randFarbe));
			continue;
		}
		const rand = l.type === 'fill' && l['source-layer'] === 'building' && l.paint && (randFarbe || l.paint['fill-outline-color']);
		if (!rand) {
			neu.push(l);
			continue;
		}
		const { 'fill-outline-color': _r, ...paint } = l.paint;
		void _r;
		neu.push({ ...l, paint: { ...paint, 'fill-antialias': true } });
		/** @type {any} */
		const linie = { id: l.id + '-rand', type: 'line', source: l.source, 'source-layer': 'building', layout: { 'line-join': 'round', visibility: (l.layout && l.layout.visibility) || 'visible' }, paint: { 'line-color': rand, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 0.25, 15, 0.5, 18, 1.1] } };
		for (const k of ['minzoom', 'maxzoom', 'filter']) if (l[k] !== undefined) linie[k] = l[k];
		if (paint['fill-opacity'] !== undefined) linie.paint['line-opacity'] = paint['fill-opacity'];
		if (paint['fill-translate'] !== undefined) linie.paint['line-translate'] = paint['fill-translate'];
		neu.push(linie);
	}
	return neu;
}

/**
 * Fertiges MapLibre-Stil-JSON für einen Live-Stil.
 * @param {string} id Stil
 * @param {{haeuser?: boolean, strassen?: boolean}} d Kartendetails
 * @param {boolean} hoehen Höhenlinien an?
 * @param {any} lib MapLibre (für die Höhenlinien-Berechnung)
 * @param {number[]} [mitte] Ort [Länge, Breite] – wählt eigene Kartendatei oder OpenFreeMap
 * @param {EigeneFarben} [eigen] eigene Farben (nur gezeichnete Stile)
 * @param {{ton?: string, maske?: boolean}|null} [folie] Metallic-Folie: Folienton bzw. Maske (nur Folien-Stile)
 */
export async function stilJSON(id, d, hoehen, lib, mitte, eigen, folie) {
	const S = liveStil(id);
	const quelle = kartenQuelle(mitte);
	/** @type {any} */
	let st;
	if (S.art === 'gezeichnet') st = stadtplanStil(d, folieFarben(farbenMit(/** @type {any} */ (S.farben), eigen), S.folie, folie), quelle);
	else {
		st = await holeStil(/** @type {string} */ (S.url));
		// Vektorkacheln der fertigen Stile ebenfalls aus der gewählten Quelle (gleiches Schema)
		for (const q of Object.values(st.sources)) if (/** @type {any} */ (q).type === 'vector') Object.assign(q, feinerQuelle(quelle));
		// Beschriftungen aus: Ortsname und Titel stehen ja auf dem Poster
		st.layers = st.layers.filter((/** @type {any} */ l) => l.type !== 'symbol' && !/-pattern"/.test(JSON.stringify(l.paint || {})));
		if (S.luftbild) {
			st.layers = st.layers.filter((/** @type {any} */ l) => l.type === 'background');
			// Amtliches Luftbild Bayern (WMS, 40 cm), Datenquelle: Bayerische Vermessungsverwaltung, CC BY 4.0
			st.sources.luftbild = { type: 'raster', tiles: [KONFIG.luftbildBayern], tileSize: 256, maxzoom: 20 };
			st.layers.push({ id: 'luftbild', type: 'raster', source: 'luftbild' });
		}
		details(st.layers, d);
		st.layers = glatteRaender(st.layers, S.hausRand);
		delete st.sprite;
		delete st.glyphs;
	}
	const topo = S.farben && S.farben.topo;
	if (topo) {
		// Höhenlinien sind hier das eigentliche Motiv → immer an und über allem
		st.sources.topo = await hoehenQuelle(lib, true);
		const f = topo.b || 1;
		/** @param {string} id @param {number} lv @param {string} farbe @param {number[][]} w @param {number[]} [strich] */
		const linie = (id, lv, farbe, w, strich) => {
			/** @type {any} */
			const l = { id, type: 'line', source: 'topo', 'source-layer': 'hoehen', filter: ['==', ['get', 'level'], lv], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': farbe, 'line-width': ['interpolate', ['linear'], ['zoom'], ...w.flatMap(([z, x]) => [z, +(x * f).toFixed(2)])] } };
			if (strich) l.paint['line-dasharray'] = strich;
			return l;
		};
		st.layers.push(
			linie('topo-fein', 0, topo.fein, [[8, 0.35], [12, 0.55], [14, 0.8], [17, 1.2]], topo.strich ? [2.5, 2] : undefined),
			linie('topo-mittel', 1, topo.mittel, [[8, 0.6], [12, 0.9], [14, 1.3], [17, 1.9]]),
			linie('topo-haupt', 2, topo.haupt, [[8, 1], [12, 1.5], [14, 2.1], [17, 3]])
		);
	}
	if (hoehen && !topo) {
		st.sources.hoehen = await hoehenQuelle(lib);
		const farbe = S.farben ? S.farben.hoehe : S.hoehe || 'rgba(140,110,70,.45)';
		// Höhenlinien über Flächen, unter Häusern und Straßen
		let i = st.layers.findIndex((/** @type {any} */ l) => l['source-layer'] === 'building' || l['source-layer'] === 'transportation');
		if (i < 0) i = st.layers.length;
		st.layers.splice(
			i,
			0,
			{ id: 'hoehen-fein', type: 'line', source: 'hoehen', 'source-layer': 'hoehen', filter: ['==', ['get', 'level'], 0], layout: { 'line-join': 'round' }, paint: { 'line-color': farbe, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.3, 14, 0.6, 17, 1] } },
			{ id: 'hoehen-haupt', type: 'line', source: 'hoehen', 'source-layer': 'hoehen', filter: ['>', ['get', 'level'], 0], layout: { 'line-join': 'round' }, paint: { 'line-color': farbe, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 1.2, 17, 2] } }
		);
	}
	return st;
}
