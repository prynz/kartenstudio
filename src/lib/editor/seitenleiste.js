// @ts-nocheck – aus dem Prototyp übernommen; Typen folgen bei der Überarbeitung.
// Reste der alten Seitenleiste: Koordinaten-Helfer und das Öffnen eines Bereichs
// (die erweiterten Einstellungen #adv sind mit Paket D entfallen).
import { app } from './app.js';
import { wizardOpenSec } from './assistent.js';

/** Bereich zu einem angeklickten Posterteil öffnen (Text → Bereich „Text“). */
export function openSec(name) {
  wizardOpenSec(name);
}
/** Grad als Grad/Minuten/Sekunden, z. B. 49° 35′ 52″ N */
export function dms(v, pos, neg) {
  const s = v < 0 ? neg : pos;
  v = Math.abs(v);
  const d = Math.floor(v),
    m = Math.floor((v - d) * 60),
    sec = Math.round(((v - d) * 60 - m) * 60);
  return `${d}° ${String(m).padStart(2, '0')}′ ${String(sec).padStart(2, '0')}″ ${s}`;
}
/** Kartenmitte der Ansicht als [lon, lat] */
export function viewCenterLL() {
  const p = app.DATA.proj,
    v = app.S.view;
  const x = v.cx / p.sc + p.x0,
    y = v.cy / p.sc + p.y0;
  return [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI];
}
