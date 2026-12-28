/**
 * Bewegung der Startseite: Parallax im Hero,
 * Neigung des Live-Posters zur Maus, Laufband mit Scroll-Tempo und sanftes Einblenden der Abschnitte.
 *
 * Alles läuft in EINER requestAnimationFrame-Schleife und setzt nur CSS-Variablen bzw. `transform`
 * (keine Layout-Arbeit). Bei „Bewegung reduzieren“ passiert nichts außer dem Sichtbarmachen.
 *
 * Gescrollt wird NATIV (kein Lenis mehr): Das Mausrad bewegt die Seite sofort und hört sofort auf –
 * Lenis ließ die Seite absichtlich ≈ 1,3 s nachrollen, das wirkte schwammig.
 */

/** Weich zu einer Stelle der Startseite gleiten (Klick auf Menüpunkte – nur dafür „smooth“) */
export function gleiten(ziel: number | HTMLElement, offset = 0) {
  const landing = document.getElementById("landing");
  if (!landing) return;
  // Abschnitte ganz berechnen (content-visibility), sonst stimmt die Lage des Ziels nur ungefähr
  if (typeof ziel !== "number") landing.classList.add("cv-aus");
  const top =
    typeof ziel === "number"
      ? ziel
      : ziel.getBoundingClientRect().top -
        landing.getBoundingClientRect().top +
        landing.scrollTop +
        offset;
  landing.scrollTo({ top, behavior: "smooth" });
}

export function startseiteBewegung(landing: HTMLElement) {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const maus = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hero = landing.querySelector<HTMLElement>(".lp-hero3");
  // Neigung mit der Maus nur für die alte Bühne – das Raumfoto (Hero 4) bleibt still und scharf
  const buehne = landing.querySelector<HTMLElement>(".lp-buehne");
  const band = landing.querySelector<HTMLElement>(".lp-laufband");
  const spur = band?.querySelector<HTMLElement>(".lp-lb-spur");
  const aufraeumen: (() => void)[] = [];

  // ---- Abschnitte gleiten beim ersten Erscheinen herein ----
  const teile = [
    ...landing.querySelectorAll<HTMLElement>(
      ":scope > section:not(.lp-hero3):not(.lp-laufband), :scope > footer",
    ),
  ];
  if (ruhig || !("IntersectionObserver" in window))
    teile.forEach((t) => t.classList.add("lp-da"));
  else {
    const zeigen = (t: Element) => t.classList.add("lp-da");
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            zeigen(e.target);
            io.unobserve(e.target);
          }
      },
      { root: landing, rootMargin: "0px 0px -12% 0px", threshold: 0.04 },
    );
    // Ganz unten erreicht die Fußzeile die Zone oben nie (sie liegt im untersten Streifen, auf hohen
    // Bildschirmen blieb sie unsichtbar) → sobald die Fußzeile auch nur anschneidet, alles Übrige
    // einblenden. Ein Beobachter statt Maße bei jedem Scroll-Ereignis (das erzwang Layout-Rechnen).
    const fuss = teile[teile.length - 1];
    const ende = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        for (const t of teile)
          if (!t.classList.contains("lp-da")) {
            zeigen(t);
            io.unobserve(t);
          }
        ende.disconnect();
      },
      { root: landing, threshold: 0 },
    );
    if (fuss) ende.observe(fuss);
    aufraeumen.push(() => ende.disconnect());
    teile.forEach((t) => {
      // schon im Bild (z. B. nach Neuladen weiter unten) → sofort zeigen
      const r = t.getBoundingClientRect();
      if (r.top < innerHeight * 0.9) t.classList.add("lp-da");
      else {
        t.classList.add("lp-rein");
        io.observe(t);
      }
    });
    aufraeumen.push(() => io.disconnect());
  }
  if (ruhig) return () => aufraeumen.forEach((f) => f());

  // ---- Zustand für die Schleife ----
  let heroH = hero?.offsetHeight || innerHeight;
  let heroSicht = true;
  let bandSicht = false;
  let ziel = { x: 0, y: 0 };
  let neig = { x: 0, y: 0 };
  let breite = 0;
  // Scroll-Position nur EINMAL je Scroll-Ereignis lesen (passiv) – die Schleife liest sie nie selbst,
  // sonst muss der Browser mitten im Bild das Layout neu rechnen.
  let y = landing.scrollTop;
  let letzteY = y;
  let tempo = 0;
  let ruhe = 0; // Bilder ohne Änderung → Schleife schläft

  // Laufband als Web Animation (läuft auf der Grafikkarte weiter, auch wenn das Skript gerade
  // arbeitet – z. B. beim Aufbau der nächsten Hero-Karte; vorher per rAF → stand bei jedem Wechsel).
  // Scroll-Schwung ändert nur die Geschwindigkeit (playbackRate, beim Hochscrollen kurz rückwärts).
  let lb: Animation | null = null;
  let rate = 1;
  const GRUND = 0.45 * 60; // px pro Sekunde (früher 0,45 px je Bild)
  const laufbandBauen = () => {
    if (!spur || !breite) return;
    const anteil = lb ? ((lb.currentTime as number) || 0) / ((lb.effect?.getTiming().duration as number) || 1) : 0;
    lb?.cancel();
    const dauer = (breite / GRUND) * 1000;
    lb = spur.animate(
      [{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(${-breite}px,0,0)` }],
      { duration: dauer, iterations: Infinity },
    );
    lb.currentTime = (anteil % 1) * dauer;
    lb.playbackRate = rate;
    if (!bandSicht) lb.pause();
  };
  const ro = new ResizeObserver(() => {
    heroH = hero?.offsetHeight || innerHeight;
    const b = spur ? spur.scrollWidth / 2 : 0;
    if (b && Math.abs(b - breite) > 0.5) {
      breite = b;
      laufbandBauen();
    }
  });
  if (hero) ro.observe(hero);
  if (spur) ro.observe(spur);
  aufraeumen.push(() => ro.disconnect());

  const io2 = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (e.target === hero) heroSicht = e.isIntersecting;
        if (e.target === band) {
          bandSicht = e.isIntersecting;
          if (bandSicht) lb?.play();
          else lb?.pause();
        }
      }
      wecken();
    },
    { root: landing },
  );
  if (hero) io2.observe(hero);
  if (band) io2.observe(band);
  aufraeumen.push(() => io2.disconnect());

  // Neigung: Maus über dem Hero → Zielwinkel (−1 … 1)
  if (maus && hero && buehne) {
    const bewegt = (e: PointerEvent) => {
      const r = buehne.getBoundingClientRect();
      ziel.x = Math.max(
        -1,
        Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 1.2)),
      );
      ziel.y = Math.max(
        -1,
        Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 1.2)),
      );
      wecken();
    };
    const weg = () => {
      ziel = { x: 0, y: 0 };
      wecken();
    };
    hero.addEventListener("pointermove", bewegt, { passive: true });
    hero.addEventListener("pointerleave", weg);
    aufraeumen.push(() => {
      hero.removeEventListener("pointermove", bewegt);
      hero.removeEventListener("pointerleave", weg);
    });
  }

  let raf = 0;
  let zuletzt = { p: -1, nx: 9, ny: 9 };
  const schritt = () => {
    raf = 0;
    if (landing.classList.contains("hidden")) return; // Editor offen → schlafen
    tempo = tempo * 0.85 + (y - letzteY) * 0.15;
    letzteY = y;
    let aktiv = Math.abs(tempo) > 0.02;
    if (hero && heroSicht) {
      const p = Math.min(1, Math.max(0, y / heroH));
      neig.x += (ziel.x - neig.x) * 0.08;
      neig.y += (ziel.y - neig.y) * 0.08;
      // nur schreiben, wenn sich sichtbar etwas ändert (spart Stil-Neuberechnung)
      if (
        Math.abs(p - zuletzt.p) > 0.0005 ||
        Math.abs(neig.x - zuletzt.nx) > 0.001 ||
        Math.abs(neig.y - zuletzt.ny) > 0.001
      ) {
        hero.style.setProperty("--p", p.toFixed(4));
        hero.style.setProperty("--nx", neig.x.toFixed(4));
        hero.style.setProperty("--ny", neig.y.toFixed(4));
        zuletzt = { p, nx: neig.x, ny: neig.y };
        aktiv = true;
      }
    }
    if (lb && bandSicht) {
      // Grundtempo + Scroll-Schwung (beim Hochscrollen läuft es kurz rückwärts)
      const r = Math.abs(tempo) > 0.02 ? 1 + (tempo * 0.35) / 0.45 : 1;
      if (Math.abs(r - rate) > 0.02 || (r === 1 && rate !== 1)) {
        rate = r;
        lb.updatePlaybackRate(rate);
      }
    }
    ruhe = aktiv ? 0 : ruhe + 1;
    if (ruhe < 3) raf = requestAnimationFrame(schritt);
  };
  function wecken() {
    ruhe = 0;
    if (!raf) raf = requestAnimationFrame(schritt);
  }
  const gescrollt = () => {
    y = landing.scrollTop;
    wecken();
  };
  landing.addEventListener("scroll", gescrollt, { passive: true });
  wecken();
  aufraeumen.push(() => {
    landing.removeEventListener("scroll", gescrollt);
    if (raf) cancelAnimationFrame(raf);
    lb?.cancel();
  });
  return () => aufraeumen.forEach((f) => f());
}
