// Alle Adressen externer Dienste an EINER Stelle.
// Für eigene Server (Roadmap Schritt 6) nur hier ändern – oder beim Bauen per Umgebungsvariable setzen,
// z. B. VITE_TILES=https://karten.meine-domain.de npm run build
const env = /** @type {Record<string, string|undefined>} */ (import.meta.env);

export const KONFIG = {
	/** Kartenkacheln (OpenMapTiles-Schema): TileJSON-Adresse. Eigener Server z. B. mit Planetiler + Martin/tileserver-gl. */
	tileJson: env.VITE_TILEJSON || 'https://tiles.openfreemap.org/planet',
	/**
	 * Eigene Kartendatei (PMTiles, OpenMapTiles-Schema) – z. B. Deutschland + Österreich, gebaut mit
	 * tools/karten/bauen.sh und als einfache Datei abgelegt (Cloudflare R2, eigener Server).
	 * Leer = überall OpenFreeMap. Orte außerhalb von `eigeneKartenGebiet` nutzen weiter OpenFreeMap.
	 */
	eigeneKarten:
		env.VITE_PMTILES ||
		(() => {
			// nur für lokale Tests (wirkt nur im eigenen Browser)
			try {
				return (typeof localStorage !== 'undefined' && localStorage.getItem('kartenstudio.pmtiles')) || '';
			} catch {
				return '';
			}
		})(),
	/** Gebiet der eigenen Kartendatei [West, Süd, Ost, Nord] – Standard: Deutschland + Österreich */
	eigeneKartenGebiet: (env.VITE_PMTILES_GEBIET || '5.8,45.8,17.2,55.1').split(',').map(Number),
	/** Basis der fertigen Kartenstile (…/styles/liberty usw.) */
	styles: env.VITE_STYLES || 'https://tiles.openfreemap.org/styles',
	/** Ortssuche (Photon-kompatibel). Eigener Server: Photon mit Deutschland-Extrakt. */
	geocoder: env.VITE_GEOCODER || 'https://photon.komoot.io/api/',
	/** Gebietssuche mit Umrissen (Nominatim-kompatibel). Öffentlich nur zum Testen – später eigener Server. */
	gebiete: env.VITE_GEBIETE || 'https://nominatim.openstreetmap.org/',
	/** Höhenmodell (Terrarium-PNG-Kacheln). Selbst hostbar: gleiche Dateien auf eigenem Speicher. */
	terrain: env.VITE_TERRAIN || 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
	/** Öffentliche Adresse der Website (für Sitemap und Google-Seiten) – bei eigener Domain ändern */
	site: env.VITE_SITE || 'https://prynz.github.io/kartenstudio',
	/** Shop-Server (server/shop-worker): Kasse, Bestellstatus. Leer = Warenkorb ja, Bezahlen noch nicht. */
	shopApi:
		env.VITE_SHOP_API ||
		(() => {
			// nur für lokale Tests: eigener Shop-Server per localStorage (wirkt nur im eigenen Browser)
			try {
				return (typeof localStorage !== 'undefined' && localStorage.getItem('kartenstudio.shopapi')) || '';
			} catch {
				return '';
			}
		})(),
	/** Kunden-Hinweise (Feedback): Server mit POST /api/hinweis. Leer = Shop-Server (shopApi); ohne beides bleiben Hinweise im Browser und werden später nachgeschickt. */
	hinweisApi: env.VITE_HINWEIS_API || '',
	/** Cloudflare Web Analytics (anonym, ohne Cookies). Leer = keine Messung. */
	cfAnalytics: env.VITE_CF_ANALYTICS || '',
	/** KI-Hilfe-Chat: Adresse des Chat-Servers (server/chat-worker). Leer = eingebauter Antwort-Bot ohne KI. */
	chatApi: env.VITE_CHAT_API || '',
	/** Amtliches Luftbild Bayern (WMS, CC BY 4.0) */
	luftbildBayern:
		env.VITE_LUFTBILD ||
		'https://geoservices.bayern.de/od/wms/dop/v1/dop40?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=by_dop40c&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg'
};
