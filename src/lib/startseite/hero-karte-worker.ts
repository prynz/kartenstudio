// Web Worker für die Hero-Karte: Kacheln laden, dekodieren und das SVG zusammensetzen passiert hier,
// nicht im Hauptthread – sonst stand die Startseite bei jedem Kartenwechsel 0,2–0,6 s still.
import { heroKarte } from './hero-karte.ts';

self.onmessage = async (e: MessageEvent) => {
	const { id, args } = e.data;
	try {
		// @ts-ignore – Argumente kommen 1:1 aus heroKarteHg()
		const r = await heroKarte(...args);
		self.postMessage({ id, r });
	} catch (err) {
		self.postMessage({ id, fehler: String(err) });
	}
};
