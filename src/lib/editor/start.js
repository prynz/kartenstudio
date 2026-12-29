// @ts-nocheck – aus dem Prototyp übernommen; Typen folgen bei der Überarbeitung.
// Startet den Editor, sobald die Seite im Browser steht.
// Reihenfolge wie im Prototyp.
import { ladeSchriften } from './basis.js';
import { initFolieDruck } from './folie-druck.js';
import { app } from './app.js';
import { render } from './zeichnen.js';
import { initKarteOrtswahl } from '../karte/ortswahl.js';
import { initKarteOrtswahlStart } from '../karte/ortswahl-start.js';
import { initEditorLaden } from './laden.js';
import { initEditorZeichnen } from './zeichnen.js';
import { initEditorBedienung } from './bedienung.js';
import { initEditorSeitenleiste } from './seitenleiste.js';
import { initEditorFarben } from './farben.js';
import { initEditorAnsicht } from './ansicht.js';
import { initExportExport } from '../export/export.js';
import { initEditorBeispiel } from './beispiel.js';
import { initSheet } from './sheet.js';
import { initWizard } from './assistent.js';
import { initRestore } from './wiederherstellen.js';
import { initChat } from '../hilfe/chat.js';
import { initGalerie } from '../beispiele/galerie.js';
import { initDirekt } from './direkt.js';
import { initDruckauftrag } from './druckauftrag.js';
import { initKorb } from '../shop/korb.js';
import { initWerkzeuge } from './werkzeuge.js';
import { initMarker } from './marker.js';
import { initFolie } from './folie.js';
import { initLeinwand } from './leinwand.js';
import { initStartseiteZurueck, revealEditor } from './animation.js';
import { saveDraft } from './entwurf.js';

let started = false;
export function start() {
	// Den alten Editor gibt es nicht mehr (Paket D) – einen früher gemerkten Wechsel vergessen
	try {
		localStorage.removeItem('kartenstudio.alteditor');
	} catch {}
  if (started) return;
  started = true;
  // Schriftdaten für Export/Vorschaubilder im Leerlauf nachladen (nicht beim ersten Anzeigen)
  const w = window;
  // (erst nach dem vollständigen Laden + Pause, damit es Startseite und Bilder nicht ausbremst)
  const spaeter = () => setTimeout(() => (w.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => ladeSchriften(), { timeout: 4000 }), 2500);
  if (document.readyState === 'complete') spaeter();
  else addEventListener('load', spaeter, { once: true });
  window.addEventListener('ks-schriften', () => app.DATA && render());
  initKarteOrtswahl();
  initKarteOrtswahlStart();
  initEditorLaden();
  initEditorZeichnen();
  initEditorBedienung();
  initEditorSeitenleiste();
  initEditorFarben();
  initEditorAnsicht();
  initExportExport();
  initEditorBeispiel();
  initSheet();
  initWizard();
  initRestore();
  initChat();
  initGalerie();
  initDirekt();
  initDruckauftrag();
  initKorb();
  initWerkzeuge();
  initMarker();
  initFolie();
  initFolieDruck();
  initLeinwand();
  initStartseiteZurueck();
  // Für Kunden-Hinweise (hinweis/hinweis.js): kurzer, harmloser Überblick über den Editor-Zustand
  window.__ksKontext = () => {
    const S = app.S;
    if (!S || !app.DATA) return null;
    return {
      ort: String(app.DATA.place || '').slice(0, 80),
      bereich: app.wizStep || '',
      motiv: S.motif || 'karte',
      stil: (S.karte && S.karte.stil) || S.preset || '',
      layout: S.textLayout || S.design || '',
      druck: S.print ? S.print.k + (S.print.q ? ' quer' : '') : 'frei',
      produkt: (S.product && S.product.type) || '',
      gebiet: S.gebiet && S.gebiet.an ? String(S.gebiet.name || '').slice(0, 60) : ''
    };
  };
  // Zurück auf der Startseite: Entwurf sichern, „Weiter mit …“ öffnet das offene Poster wieder (ohne Neuladen)
  document.addEventListener('ks-startseite', () => {
    if (!app.DATA) return;
    try {
      saveDraft();
    } catch (e) {
      /* voller Speicher: Poster bleibt trotzdem offen */
    }
    const btn = document.getElementById('resumeBtn');
    if (!btn) return;
    // Sternzeichen haben keinen echten Ort (Platzhalter Deutschland) → Name des Zeichens
    const t = app.S && app.S.motif === 'sternbild' ? String(app.S.title.text || '') : '';
    const name = t ? t.charAt(0) + t.slice(1).toLowerCase() : app.DATA.place || 'deinem Poster';
    /** @type {HTMLElement} */ (btn.querySelector('b')).textContent = `Weiter mit „${name}“`;
    /** @type {HTMLElement} */ (btn.querySelector('small')).textContent = 'Dein Poster ist noch offen';
    btn.classList.remove('hidden');
    btn.onclick = () => revealEditor();
  });
}
