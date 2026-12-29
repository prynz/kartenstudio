// Neuer oder alter Editor?
// Seit Paket D gibt es nur noch den neuen Editor (Live-Karte mit MapLibre). Der alte SVG-Editor
// (früher …/#alt) ist entfernt; ein früher gemerkter Wechsel wird einmalig gelöscht.
// istNeu() bleibt, bis alle Stellen, die danach fragen, aufgeräumt sind.
try {
	if (typeof localStorage !== 'undefined') localStorage.removeItem('kartenstudio.alteditor');
} catch {}

export function istNeu() {
	return true;
}
