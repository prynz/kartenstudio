// Einstieg für den Druckdienst (server/druck-dienst): Der Dienst öffnet einen bestellten Entwurf
// (…/#e=…) ohne Bildschirm und holt sich hier die fertige Druckdatei in voller Auflösung.
// Für Kunden unsichtbar – es wird nur eine Funktion am Fenster bereitgestellt.
import { app as appUntyped } from './app.js';
import { buildPDF, fitPrint } from './druck.js';
import { render } from './zeichnen.js';
import { clampView } from './zustand.js';

/** @type {any} */
const app = appUntyped;

export function initDruckauftrag() {
	const w = /** @type {any} */ (window);
	/** Editor fertig geladen (Entwurf übernommen)? */
	w.__bereit = () => !!(app.S && app.DATA && document.getElementById('liveKarte'));
	/**
	 * Druckdatei (PDF mit 3 mm Beschnitt) für ein Produkt.
	 * @param {{ k: string, q?: boolean, dpi?: number }} p
	 * @returns {Promise<{ teile: string[], dpi: number, bytes: number }>} Base64 in Stücken (große Dateien)
	 */
	w.__druckdatei = async (p) => {
		const S = app.S;
		if (!S.print || S.print.k !== p.k || !!S.print.q !== !!p.q) {
			S.print = { k: p.k, q: !!p.q };
			fitPrint(S);
			clampView(S.view);
			render();
		}
		const { blob, dpi } = await buildPDF({ dpi: p.dpi || 300 });
		const u = new Uint8Array(await blob.arrayBuffer());
		/** @type {string[]} */
		const teile = [];
		const N = 3 * 1024 * 1024; // 3 MB je Stück
		for (let i = 0; i < u.length; i += N) {
			let s = '';
			const t = u.subarray(i, i + N);
			for (let j = 0; j < t.length; j += 0x8000) s += String.fromCharCode(...t.subarray(j, j + 0x8000));
			teile.push(btoa(s));
		}
		return { teile, dpi, bytes: u.length };
	};
}
