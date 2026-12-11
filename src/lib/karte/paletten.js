// Farbvorlagen für den Bereich „Farben“ (neuer Editor).
// Eine Vorlage färbt Kartengrund, Straßen, Gebäude, Wasser, Grün sowie Papier und Schrift des Posters
// in einem Zug. Sie legt sich über den Stil „Stadtplan“ (klarer Aufbau mit allen Ebenen) –
// danach lässt sich jede Farbe einzeln ändern.

/**
 * @typedef {{ id: string, name: string, land: string, haupt: string, strassen: string, gebaeude: string,
 *   wasser: string, gruen: string, papier: string, schrift: string }} Palette
 */

/** @type {Palette[]} */
export const PALETTEN = [
	{ id: 'tinte', name: 'Tinte', land: '#ffffff', haupt: '#111111', strassen: '#2a2a2a', gebaeude: '#e4e4e4', wasser: '#d6dadf', gruen: '#f0f0ee', papier: '#ffffff', schrift: '#111111' },
	{ id: 'graphit', name: 'Graphit', land: '#16181c', haupt: '#ffffff', strassen: '#dcdcdc', gebaeude: '#272a30', wasser: '#2a3644', gruen: '#1c211d', papier: '#16181c', schrift: '#ffffff' },
	{ id: 'nebelblau', name: 'Nebelblau', land: '#c6d4df', haupt: '#ffffff', strassen: '#f4f8fb', gebaeude: '#adbfcd', wasser: '#2f6a8a', gruen: '#b6c8d5', papier: '#f4f6f8', schrift: '#2f6a8a' },
	{ id: 'mitternacht', name: 'Mitternacht', land: '#1e2a44', haupt: '#ffffff', strassen: '#c3cee3', gebaeude: '#2a3858', wasser: '#121b2e', gruen: '#22324f', papier: '#1e2a44', schrift: '#e8edf6' },
	{ id: 'creme', name: 'Creme & Kaffee', land: '#f4ede1', haupt: '#2b241d', strassen: '#4b3f33', gebaeude: '#e2d6c2', wasser: '#c9d6d3', gruen: '#dfe2c8', papier: '#f4ede1', schrift: '#2b241d' },
	{ id: 'salbei', name: 'Salbei', land: '#e7ece4', haupt: '#2e4636', strassen: '#55705e', gebaeude: '#cfd9cb', wasser: '#b9cfd1', gruen: '#c8d6bf', papier: '#eef1ec', schrift: '#2e4636' },
	{ id: 'tanne', name: 'Tanne & Gold', land: '#2f4a3a', haupt: '#f2c14e', strassen: '#d9e3d4', gebaeude: '#3a5848', wasser: '#1f3529', gruen: '#36533f', papier: '#f3f1ea', schrift: '#2f4a3a' },
	{ id: 'petrol', name: 'Petrol', land: '#1f5c63', haupt: '#ffffff', strassen: '#d7ecec', gebaeude: '#2a6b72', wasser: '#134247', gruen: '#24646b', papier: '#f2f6f6', schrift: '#1f5c63' },
	{ id: 'lavendel', name: 'Lavendel', land: '#ece8f4', haupt: '#4b3d7a', strassen: '#7a6aa6', gebaeude: '#dcd5ea', wasser: '#c8c0e0', gruen: '#e2dcef', papier: '#f5f3f9', schrift: '#4b3d7a' },
	{ id: 'rose', name: 'Rosé', land: '#f8e9e8', haupt: '#9e4f55', strassen: '#c98a8a', gebaeude: '#f0d6d5', wasser: '#e8c3c4', gruen: '#f2dcdb', papier: '#fbf3f2', schrift: '#9e4f55' },
	{ id: 'terrakotta', name: 'Terrakotta', land: '#c75c3b', haupt: '#ffffff', strassen: '#f6e4d8', gebaeude: '#b44f31', wasser: '#f6e4d8', gruen: '#bd5535', papier: '#fbf3ec', schrift: '#a8452a' },
	{ id: 'senf', name: 'Senf', land: '#e7b73b', haupt: '#111111', strassen: '#2a2418', gebaeude: '#d9a92d', wasser: '#fff3cf', gruen: '#dcae35', papier: '#fdf7e6', schrift: '#2a2418' }
];

/** Vorlage nach Schlüssel @param {string|undefined} id */
export const palette = (id) => PALETTEN.find((p) => p.id === id) || null;
