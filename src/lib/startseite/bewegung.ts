/**
 * Bewegung der Startseite: weiches Scrollen (Lenis, nur Maus/Trackpad), Parallax im Hero,
 * Neigung des Live-Posters zur Maus, Laufband mit Scroll-Tempo und sanftes Einblenden der Abschnitte.
 *
 * Alles läuft in EINER requestAnimationFrame-Schleife und setzt nur CSS-Variablen bzw. `transform`
 * (keine Layout-Arbeit). Bei „Bewegung reduzieren“ passiert nichts außer dem Sichtbarmachen.
 */
type Lenis = import("lenis").default;

let lenis: Lenis | null = null;

/** Weich zu einer Stelle der Startseite gleiten (nutzt Lenis, wenn aktiv) */
export function gleiten(ziel: number | HTMLElement, offset = 0) {
  const landing = document.getElementById("landing");
  if (!landing) return;
  if (lenis) {
    lenis.scrollTo(ziel, { offset, duration: 1.1 });
    return;
  }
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
    // Das Hereingleiten verschiebt Abschnitte 40 px nach unten – das verlängert die Seite. Lenis
    // misst Abschnitte per ResizeObserver, der `transform` nicht bemerkt → nach dem Einblenden neu
    // messen, sonst hört das Mausrad ein paar Pixel vor dem Ende auf.
    let nachMessen = 0;
    const zeigen = (t: Element) => {
      t.classList.add("lp-da");
      clearTimeout(nachMessen);
      nachMessen = window.setTimeout(() => lenis?.resize(), 1200);
    };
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
    // Bildschirmen blieb sie unsichtbar) → am Seitenende alles Übrige einblenden.
    const amEnde = () => {
      if (
        landing.scrollTop + landing.clientHeight <
        landing.scrollHeight - 80
      )
        return;
      for (const t of teile)
        if (!t.classList.contains("lp-da")) {
          zeigen(t);
          io.unobserve(t);
        }
    };
    landing.addEventListener("scroll", amEnde, { passive: true });
    aufraeumen.push(() => {
      landing.removeEventListener("scroll", amEnde);
      clearTimeout(nachMessen);
    });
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

  // ---- weiches Scrollen (nur Mausrad/Trackpad; Finger scrollen nativ) ----
  if (maus)
    import("lenis").then(({ default: L }) => {
      if (lenis) return;
      lenis = new L({
        wrapper: landing,
        content: landing,
        eventsTarget: landing,
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 0.95,
        // Listen/Dialoge mit eigenem Scrollbereich nicht abfangen
        prevent: (n: HTMLElement) =>
          !!n.closest?.(".results, [data-lenis-prevent], .lp-ort-liste"),
      });
      landing.classList.add("lp-weich");
      // Lenis merkt sich die Seitenlänge. Weil #landing selbst der Scrollbereich ist, bemerkt es
      // nicht, wenn der Inhalt darin später wächst (Bilder, Orte-Liste, Abschnitte) – dann blieb das
      // Mausrad mitten auf der Seite stehen. Deshalb jeden Abschnitt beobachten und neu messen.
      let neu = 0;
      const messen = () => {
        cancelAnimationFrame(neu);
        neu = requestAnimationFrame(() => lenis?.resize());
      };
      const ro2 = new ResizeObserver(messen);
      const beobachten = () =>
        [...landing.children].forEach((k) => ro2.observe(k));
      beobachten();
      const mo = new MutationObserver(() => {
        beobachten();
        messen();
      });
      mo.observe(landing, { childList: true });
      aufraeumen.push(() => {
        ro2.disconnect();
        mo.disconnect();
        cancelAnimationFrame(neu);
      });
    });

  // ---- Zustand für die Schleife ----
  let heroH = hero?.offsetHeight || innerHeight;
  let heroSicht = true;
  let bandSicht = false;
  let ziel = { x: 0, y: 0 };
  let neig = { x: 0, y: 0 };
  let lauf = 0;
  let breite = 0;
  let letzteY = landing.scrollTop;
  let tempo = 0;

  const ro = new ResizeObserver(() => {
    heroH = hero?.offsetHeight || innerHeight;
    breite = spur ? spur.scrollWidth / 2 : 0;
  });
  if (hero) ro.observe(hero);
  if (spur) ro.observe(spur);
  aufraeumen.push(() => ro.disconnect());

  const io2 = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (e.target === hero) heroSicht = e.isIntersecting;
        if (e.target === band) bandSicht = e.isIntersecting;
      }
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
    };
    const weg = () => (ziel = { x: 0, y: 0 });
    hero.addEventListener("pointermove", bewegt, { passive: true });
    hero.addEventListener("pointerleave", weg);
    aufraeumen.push(() => {
      hero.removeEventListener("pointermove", bewegt);
      hero.removeEventListener("pointerleave", weg);
    });
  }

  let raf = 0;
  let zuletzt = { p: -1, nx: 9, ny: 9 };
  const schritt = (t: number) => {
    raf = requestAnimationFrame(schritt);
    if (landing.classList.contains("hidden")) return; // Editor offen → nichts tun
    lenis?.raf(t);
    const y = landing.scrollTop;
    tempo = tempo * 0.85 + (y - letzteY) * 0.15;
    letzteY = y;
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
      }
    }
    if (spur && bandSicht && breite) {
      // Grundtempo + Scroll-Schwung (beim Hochscrollen läuft es kurz rückwärts)
      lauf -= 0.45 + tempo * 0.35;
      if (lauf <= -breite) lauf += breite;
      if (lauf > 0) lauf -= breite;
      spur.style.transform = `translate3d(${lauf.toFixed(2)}px,0,0)`;
    }
  };
  raf = requestAnimationFrame(schritt);
  aufraeumen.push(() => cancelAnimationFrame(raf));
  aufraeumen.push(() => {
    lenis?.destroy();
    lenis = null;
  });
  return () => aufraeumen.forEach((f) => f());
}
