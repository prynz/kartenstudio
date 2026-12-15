# Prompts für KI-Raumbilder (Mockups zum Animieren)

Ziel: Raumfotos mit **leerem Poster**, auf das wir – wie im Hero – die Live-Karte, Titel und Herz als echte Ebenen legen und animieren.

## Damit sich ein Bild animieren lässt (gilt für jeden Prompt)

| Anforderung | Warum |
|---|---|
| Poster **frontal**, Kamera auf Augenhöhe, Poster parallel zur Bildebene | Wir legen die Karte als Rechteck darüber. Schräge Poster bräuchten eine Verzerrung und wirken schnell falsch. |
| **Leeres, mattes, weißes Papier**, ohne Glas und Spiegelung | Die Karte wird mit `multiply` aufgelegt und wirkt dann gedruckt. Spiegelungen oder Muster würden durchscheinen. |
| Seitenverhältnis **3:4 hochkant** (wie 30×40, 50×70 nah genug) | Passt zu unseren Druckgrößen und zum Live-Ausschnitt. |
| Poster nimmt **mind. 45 %, besser 50–65 % der Bildhöhe** ein (bei Paaren/Galerien je Poster mind. 40 %) | Sonst ist die Karte auf der Pinnwand nur 100–200 px groß – feine Straßen werden zu Brei, wie bei den ersten Schlafzimmer-Bildern. |
| Weiches, gleichmäßiges Licht, **kein harter Schatten über dem Papier** | Ein Schatten quer übers Poster müsste in jedes Kartenbild mit hinein. |
| Kein Text, keine Logos, keine Marken im Bild | Rechtlich sauber, und der Ortsname kommt live von uns. |
| Hohe Auflösung (mind. 2048 px), Format 4:5 oder 16:10 je nach Platz | Der Hero zeigt das Foto groß, am Handy 1,5× vergrößert. |

### Gegen „zu weit weg“: diese Sätze in jeden Prompt

- `close-up interior shot, the framed poster is the hero of the image and fills about 55% of the image height`
- `camera 1.5 m from the wall, 50mm lens, eye level, poster centered or slightly off-center`
- `only a few props, furniture is cropped at the bottom edge of the image`
- Bei Paaren/Galerien zusätzlich: `the two frames are large and fill most of the wall area in the image`, Format eher 4:3 oder 1:1 statt breit.
- Wörter, die weit weg machen, weglassen: *wide shot, full room, spacious, whole bedroom*.

**Prüfen nach dem Erzeugen:** Papierhöhe in Pixeln ÷ Bildhöhe. Unter 0,4 (Einzelposter) bzw. 0,35 (Paar) → Bild verwerfen oder knapper zuschneiden. Ein Zuschnitt ist erlaubt, solange das Bild danach noch mind. 1400 px breit ist.

**Poster-Bilder:** Immer die hochaufgelösten Fassungen aus `static/wandgeschichten/poster/` verwenden (`node tests/wandbilder.mjs`), nie die kleinen Vorschaubilder aus `beispiele/` oder `orte/`.

**Negativ-Prompt (immer anhängen):**
`text, letters, words, logo, watermark, brand, map on poster, artwork on poster, pattern on poster, glass reflection, glare, tilted frame, perspective distortion, fisheye, cluttered, wide shot, small poster, distant view, people's faces, distorted hands, low resolution, oversaturated`

Bei Generatoren ohne eigenes Feld für den Negativ-Prompt: als Satz am Ende anfügen: *„The poster is completely blank matte white paper with no print, no text, no reflections.“*

---

## 1 · Wohnzimmer, skandinavisch (Standard-Hero)
```
Bright Scandinavian living room, a single large blank matte white poster in a thin natural oak frame with a wide white passe-partout hanging centered on a warm off-white wall above a low light-grey linen sofa, soft morning daylight from a window on the left, a ceramic vase with dried pampas grass on a side table, wooden floor, calm neutral palette of cream, sand and sage green, straight-on frontal view at eye level, poster parallel to the camera, editorial interior photography, 50mm lens, high detail, photorealistic
```

## 2 · Poster ans Regal gelehnt (Japandi)
```
Japandi interior, a blank matte white poster in a slim black wooden frame leaning against a light plaster wall on a long low oak sideboard, a small stoneware cup and a bonsai beside it, a paper lamp glowing softly, warm afternoon light, muted beige and charcoal tones, frontal straight-on camera at the height of the poster, poster perfectly upright and parallel to the camera, minimal clutter, photorealistic interior photography
```

## 3 · Schlafzimmer über dem Bett (Paar-Motiv: Karte + Sternenhimmel)
```
Cozy modern bedroom, two identical blank matte white posters in thin white wooden frames hanging side by side above a bed with rumpled oat-colored linen bedding, warm bedside lamp light at dusk, soft terracotta and cream color palette, a small plant on the nightstand, symmetrical frontal composition at eye level, both posters parallel to the camera with equal size, photorealistic, editorial interior photography
```
*Für das Set „Karte + Sternenhimmel“ und „Unsere Orte“.*

## 4 · Galerie-Wand im Flur (3 Poster)
```
Narrow bright hallway with a gallery wall of three blank matte white posters in matching thin black metal frames, one large portrait poster in the center and two smaller portrait posters on each side, all aligned on the same center line, warm white wall, a wooden bench with a knitted throw below, coat hooks at the edge of the frame, soft diffuse daylight, frontal straight-on view, frames parallel to the camera, photorealistic interior photography
```

## 5 · Arbeitszimmer / Homeoffice
```
Calm home office, a blank matte white poster in a natural oak frame hanging above a light wooden desk with a closed laptop, a linen notebook and a green desk plant, soft north-facing window light, sage green accent wall, frontal straight-on view at eye level, poster parallel to camera, clean minimal styling, photorealistic, high detail
```

## 6 · Küche / Essplatz
```
Warm Mediterranean dining nook, a blank matte white poster in a thin brass-colored metal frame on a lime-washed wall above a rustic wooden dining table with a ceramic bowl of lemons and a linen tablecloth, late afternoon golden light softly diffused, terracotta and cream palette, frontal eye-level view, poster parallel to the camera, photorealistic interior photography
```

## 7 · Kinderzimmer (Geburt / Taufe)
```
Soft Scandinavian nursery, a blank matte white poster in a white wooden frame above a natural wood crib with a muslin blanket, a small rattan basket and a plush toy on a shelf, pastel sage and blush tones, gentle diffuse daylight, frontal straight-on view at eye level, poster parallel to the camera, airy and calm, photorealistic
```

## 8 · Leinwand ohne Rahmen (für das Produkt Leinwand)
```
Minimal living room, a blank matte white stretched canvas without frame, 2 cm deep with visible side edge, hanging on a warm greige wall above a low walnut console with two ceramic vases, soft daylight from the right creating a gentle shadow to the left of the canvas edge only, frontal view slightly from the left so the right side edge of the canvas is just visible, photorealistic product interior photography
```

## 9 · Detail: Rahmenecke (für die Ansicht „Nah“)
```
Close-up of the top-left corner of a thin natural oak picture frame with a wide white passe-partout and blank matte white paper inside, hanging on a textured warm white plaster wall, soft raking daylight showing the wood grain, shallow depth of field, frontal view parallel to the wall, photorealistic macro product photography
```

## 10 · Hände halten das Poster (Geschenk-Moment)
```
Two hands holding a blank matte white unframed poster upright in front of the body, cropped at the chest so no face is visible, wearing a cream knit sweater, blurred cozy living room with warm fairy lights in the background, soft warm light, poster frontal and flat facing the camera, photorealistic lifestyle photography
```

## 11 · Geschenk auspacken (Gutschein / Anlass)
```
Top-down flat lay on a light oak table, a blank matte white poster partly unwrapped from kraft paper with a linen ribbon, a sprig of eucalyptus, a small handwritten card with no readable text, soft daylight, poster lying perfectly flat and parallel to the camera, calm neutral palette, photorealistic product photography
```

## 12 · Dunkles Wohnzimmer (für dunkle Kartenstile)
```
Moody modern living room with a deep forest green wall, a blank matte white poster in a thin black frame above a cognac leather armchair and a brass floor lamp, warm evening lamp light, dark walnut and green tones, frontal straight-on view at eye level, poster parallel to the camera, no glare on the poster, photorealistic editorial interior photography
```

---

## Nach dem Erzeugen

1. **Prüfen:** Ist das Papier wirklich leer, gerade und ohne Spiegelung? Wenn nicht, verwerfen. Nachbessern lohnt sich selten.
2. **Vermessen:** Die vier Ecken der Papierfläche in Prozent des Bildes notieren, so wie beim Hero: Kartenfläche `left/top/width/height`, Grundlinien für die Schrift.
3. **Papierbild:** Ein leeres Papier mit dem Licht des Fotos ausschneiden, wie `hero-papier.webp`. Darüber liegt dann die Live-Karte mit `multiply`.
4. **Größen:** 800, 1200 und 1800 px als WebP, wie beim Hero.


---

## Getestete Prompts, Runde 2 „nah“ (Nano Banana Pro, 2K)

Zum Vergleich in anderen Generatoren: Prompt 1:1 übernehmen, Seitenverhältnis wie angegeben. Der „Avoid“-Teil steht schon im Text (für Generatoren ohne Negativ-Feld); wo es eines gibt, kann er dorthin.

### Dunkelgrünes Wohnzimmer (nah) · Format 4:5

**Ergebnis:** Poster ≈ 61 % der Bildhöhe – groß genug, ABER leicht schräg (Rahmen in Perspektive) → zum Überlagern ungeeignet. Bei Neuversuch „straight-on, no perspective, frame edges perfectly horizontal and vertical“ betonen.

```
Close-up interior photograph of a moody living room corner with a deep forest-green painted wall. A large black wooden frame with a blank matte white paper poster in 3:4 portrait format hangs perfectly frontal on the wall; the framed poster is the hero of the image and fills about 55% of the image height, centered slightly right. Camera 1.5 m from the wall, 50mm lens, eye level, poster parallel to the image plane. Below the frame only the top of a cognac leather armchair backrest and the brass shade of an arc floor lamp enter from the bottom left, cropped by the image edge. Soft warm even light, no hard shadow across the paper. Photorealistic, high detail. The poster is completely blank matte white paper with no print, no text, no reflections. Avoid: text, letters, logo, watermark, map or artwork on poster, glass reflection, glare, tilted frame, perspective distortion, wide shot, small poster, distant view, cluttered.
```

### Galeriewand im Flur (nah) · Format 1:1

**Ergebnis:** Mittleres Poster ≈ 50 %, seitliche ≈ 33 % der Bildhöhe, alles frontal → gut nutzbar.

```
Close-up interior photograph of a bright Scandinavian hallway wall in warm off-white. A gallery wall of three thin black metal frames with blank matte white paper posters hangs perfectly frontal: one large 3:4 portrait frame in the middle and two smaller 3:4 portrait frames left and right, all top edges aligned. The three frames are large and fill most of the image: the middle frame takes about 60% of the image height, the side frames about 45%. Camera 1.5 m from the wall, 50mm lens, eye level, frames parallel to the image plane. Only the top edge of a light oak bench with a grey knitted throw is visible at the very bottom, cropped. Soft daylight from the side, even on the papers, no hard shadows on the paper. Photorealistic, high detail. Every poster is completely blank matte white paper with no print, no text, no reflections. Avoid: text, letters, logo, watermark, map or artwork on poster, glass reflection, glare, tilted frame, perspective distortion, wide shot, small posters, distant view, cluttered.
```

### Mediterrane Essecke (nah) · Format 4:5

**Ergebnis:** Poster ≈ 58 % der Bildhöhe, frontal, gleichmäßiges Licht → sehr gut nutzbar.

```
Close-up interior photograph of a Mediterranean dining nook with a warm terracotta limewash wall. A thin brushed-brass frame with a blank matte white paper poster in 3:4 portrait format hangs perfectly frontal; the framed poster is the hero of the image and fills about 58% of the image height, centered. Camera 1.5 m from the wall, 50mm lens, eye level, poster parallel to the image plane. At the bottom edge only the rustic oak tabletop with a ceramic bowl of lemons and a terracotta vase with an olive branch reaching in from the right, cropped by the image edge. Soft warm late-afternoon light, evenly lit paper, no leaf shadows or hard shadows across the poster. Photorealistic, high detail. The poster is completely blank matte white paper with no print, no text, no reflections. Avoid: text, letters, logo, watermark, map or artwork on poster, glass reflection, glare, tilted frame, perspective distortion, wide shot, small poster, distant view, cluttered.
```

---

## Instagram-/Pinterest-Stil (Inspiration: Lifestyle-Fotos von Kartenpostern)

### Was diese Bilder ausmacht (eigene Analyse)

| Merkmal | Umsetzung im Prompt |
|---|---|
| **Flat Lay von oben** (häufigste Art): Poster liegt flach, leicht gedreht (5–10°), füllt 55–70 % | `shot exactly top-down at 90 degrees`, `rotated about 8 degrees` |
| **Requisiten erzählen eine Geschichte:** Blumen (Pfingstrosen, Rosen, Schleierkraut), Kaffee/Tee, Süßes (Donuts, Macarons), Reise-Accessoires (Sonnenbrille, Uhr, Strohtasche), Buch, Schere | 4–6 Dinge, nur am Rand, sie berühren das Poster höchstens am weißen Rand |
| **Hell & luftig:** weiches Tageslicht, wenig Kontrast, viel Weiß, sanfte Schatten | `bright airy`, `soft diffuse window daylight` |
| **Eine Farbwelt je Bild:** Pastellrosa, Creme/Grau, Navy + Gold, Grün (Pflanzen) | Farbpalette ausdrücklich nennen |
| **Untergrund mit Textur:** Leinen, Lammfell, Marmor, Holzboden, Strickdecke | einen Untergrund nennen |
| **Weitere Arten:** gemütliche Ecke (Lichterkette, Kissen, Decke), Pflanzen-Dschungel/Boho, Menschen draußen mit Karte (Reise/Abenteuer) | siehe Prompts unten |
| **Format** 4:5 hochkant (Instagram) | Seitenverhältnis 4:5 |

### Zwei Wege

1. **Leeres Papier** → wir legen später jede Karte live darüber (wie bei den Raumbildern). Regel: Requisiten dürfen das Papier NICHT überdecken, sonst würde die Karte über Blumen und Tassen gedruckt. Gedrehtes Papier ist bei Flat Lays in Ordnung (nur drehen, keine Perspektive).
2. **Echtes Poster als Vorlage** (Bild-zu-Bild, Poster-PNG als Referenz hochladen) → die KI legt Blumen auch über das Poster, wirkt am natürlichsten, ist aber fest (keine Live-Karte). Gut für Instagram, Werbung, Startseite. Text auf dem Poster danach genau prüfen!

### Prompt-Vorlagen

**A · Flat Lay Pastell (Blumen & Donuts), 4:5, leeres Papier**
```
Bright airy Instagram flat lay photograph, shot exactly top-down at 90 degrees, no perspective. A large unframed blank matte white paper poster in 3:4 portrait format lies flat on a soft white linen bedsheet, rotated about 8 degrees clockwise, filling about 60% of the image. Styled props arranged only AROUND the poster, touching its edges but never covering the paper: lush pastel pink peonies and garden roses, sprigs of baby's breath, a ceramic plate with pink glazed donuts with sprinkles in the top right corner, a cup of latte on a saucer, a pair of gold scissors, a few loose rose petals. Soft diffuse natural window daylight, gentle soft shadows, pastel pink and white colour palette, feminine, cozy, Pinterest lifestyle aesthetic, photorealistic, high detail. The poster is completely blank matte white paper with no print, no text, nothing lying on top of it. Avoid: text, letters, logo, watermark, map or artwork on the paper, props overlapping the paper, perspective distortion, dark moody light, cluttered.
```
*Getestet:* sehr gelungen, Papier leer, um ca. −8° gedreht, ≈ 70 % der Bildhöhe.

**B · Gemütliche Ecke (Hygge, Lichterkette), 4:5, leeres Papier**
```
Cozy hygge bedroom corner photograph in Instagram Pinterest style. A large blank matte white paper poster in 3:4 portrait format, unframed with four small black clips, hangs perfectly frontal on a light grey wall above the head of a bed; the poster fills about 55% of the image height, camera at eye level, poster parallel to the image plane. A strand of warm fairy lights runs along the wall beside the poster, not over it. Below: white linen cushions, one cushion with a subtle vintage script print, a chunky cream knit blanket, a mug of tea and an open book on the bed, cropped at the bottom edge. Soft warm evening light from the fairy lights mixed with soft daylight, even light on the paper, no hard shadows across the poster, warm neutral cream and grey palette, inviting and calm, photorealistic, high detail. The poster is completely blank matte white paper with no print, no text. Avoid: text, letters, logo, watermark, map or artwork on the poster, glass reflection, tilted poster, perspective distortion, wide shot, small poster, cluttered.
```
*Getestet:* frontal und leer, Poster ≈ 40 % hoch (etwas kleiner als verlangt).

**C · Flat Lay Reise (Navy & Gold) mit ECHTEM Poster, 4:5, Bild-zu-Bild**
(Referenz: hochaufgelöstes Poster-PNG, z. B. aus `static/wandgeschichten/poster/<key>-1400.webp` umgewandelt)
```
Use the attached image as the exact poster artwork: keep the map lines, colours, the title and all text exactly as in the reference, do not redraw or change it. Bright Instagram flat lay photograph, shot exactly top-down at 90 degrees. This poster is printed on matte paper, unframed, and lies flat on a soft white sheepskin rug and white linen, slightly rotated about 6 degrees, filling about 60% of the image. Styled props arranged around the poster, only slightly overlapping its outer white margin, never covering the map or the title: a woven straw beach bag with a long strap curving in from the top left, round tortoiseshell sunglasses, a minimalist watch with a beige leather strap, a small sprig of baby's breath, a silver ring. Soft diffuse natural daylight, gentle soft shadows, clean white and navy palette with gold accents, travel lifestyle Pinterest aesthetic, photorealistic, high detail. Avoid: changed or invented text on the poster, extra logos, watermark, perspective distortion, dark moody light, cluttered.
```
*Getestet (Nürnberg Nachtgold):* Poster originalgetreu übernommen inkl. „NÜRNBERG“, sehr stimmig.

**D · Teestunde Rosé (Flat Lay), 4:5** – Platzhalter `[PAPIER]` = „blank matte white paper poster“ (leer) oder „this poster from the attached image“ (Bild-zu-Bild)
```
Bright romantic Instagram flat lay, exactly top-down at 90 degrees. [PAPIER] in 3:4 portrait format lies flat on white marble, rotated about 10 degrees, filling about 60% of the image. Around it: a porcelain teacup with rose tea on a floral saucer, pink and lilac peonies, a few pastel macarons, a small stack of fashion books with blank covers, a silk ribbon. Props only at the edges, never covering the paper. Soft diffuse daylight, pastel blush, lilac and white palette, elegant, photorealistic, high detail. Avoid: text on props, logo, brand names, watermark, perspective distortion, cluttered.
```

**E · Lesen & Fernweh (Buch, Brille, Karte), 4:5**
```
Soft airy Instagram flat lay, exactly top-down at 90 degrees. [PAPIER] in 3:4 portrait format lies flat on a light grey knitted blanket, rotated about 7 degrees, filling about 55% of the image. Partly in front of the lower right corner (only on the margin): an open hardcover book with blank pages, a vintage brass bookmark. Around: round wire glasses, dried baby's breath, a cup of black coffee, a linen napkin. Pale mint, white and grey palette, dreamy, soft overexposed daylight, photorealistic, high detail. Avoid: readable text, logo, watermark, perspective distortion, cluttered.
```

**F · Urban Jungle / Boho-Wand, 4:5, frontal**
```
Instagram interior photograph of a bohemian urban-jungle corner. [PAPIER] in a thin light oak frame, 3:4 portrait, leans perfectly frontal against a warm white wall on a low wooden bench, filling about 50% of the image height, camera at eye level, parallel to the image plane. Around it: monstera, calathea and hanging pothos in terracotta pots, a macramé plant hanger, a rattan peacock chair edge on the left, a black and white geometric rug at the bottom. Soft warm daylight, lush green and terracotta palette, photorealistic, high detail. Leaves frame the poster but do not cover it. Avoid: text, logo, watermark, tilted frame, perspective distortion, wide shot, small poster.
```

**G · Valentin / Herzen, 4:5, leicht von oben**
```
Bright Instagram photograph from above at a slight angle of 80 degrees. [PAPIER] in a thin natural wood frame, 3:4 portrait, lies on a white table, filling about 60% of the image. A few small red glittery heart-shaped cookies and a chocolate placed only on the white border area, pink paper hearts and a pink silk ribbon around the frame. Soft daylight, white, red and blush palette, romantic gift moment, photorealistic, high detail. Avoid: text, logo, watermark, hearts covering the map area, cluttered.
```

**H · Reise mit Mensch (Rückenansicht, ohne Gesicht), 4:5** – nur mit echtem Poster (Bild-zu-Bild) sinnvoll
```
Lifestyle travel photograph, a young woman seen from behind, face not visible, sitting on a stone wall at sunrise above a misty alpine lake with a small island church, holding [PAPIER] open in front of her with both hands; the poster faces the camera and fills about 30% of the image. Soft golden pastel morning light, haze over the water, calm adventurous mood, photorealistic, high detail. Avoid: visible face, text changes on the poster, logo, watermark.
```
Hinweis: Personen nur von hinten/ohne Gesicht – keine echten Personen nachbilden, keine Gesichter, die wie echte Kunden wirken (keine erfundenen Kundenstimmen dazu).

### Prüfen nach dem Erzeugen
- Leeres Papier wirklich leer, nichts liegt auf der Fläche (Weg 1).
- Flat Lay ohne Perspektive: alle vier Papierkanten gerade (Drehung ist ok).
- Bild-zu-Bild: Ortsname, Koordinaten und Karte Buchstabe für Buchstabe mit dem Original vergleichen.
- Keine Marken/Logos auf Tassen, Taschen, Büchern.

### Getestet: echtes Poster eingebaut – Los Angeles, Stil „Küste“, Layout „Mit Linien“ (Bild-zu-Bild, 4:5)
Poster vorher als PNG 1600 px aus der App gerechnet (`__entwurfVorschau`), als Referenz hochgeladen.
*Ergebnis:* Karte, Farben, „LOS ANGELES“, „California“ und Koordinaten korrekt übernommen, Poster ≈ 60 % der Bildhöhe. Nur die winzige Quellenangabe unten rechts wurde zu Fantasie-Text → bei Verwendung prüfen bzw. nachträglich korrigieren.
```
Use the attached image as the exact poster artwork: keep the map lines, the peach, coral and turquoise colours, the title LOS ANGELES, the subtitle California, the coordinates and all text exactly as in the reference, do not redraw, translate or change any of it. Bright Instagram Pinterest interior photograph of a sunny California beach house. The poster is printed on matte paper in a thin light natural oak frame without glass reflections, hanging perfectly frontal on a warm white limewash wall; the framed poster is the hero and fills about 55% of the image height, camera at eye level, 50mm lens, frame parallel to the image plane. Below it a low light oak sideboard, cropped at the bottom edge, with a tall ceramic vase holding dried palm leaves and pampas grass, a small stack of coffee table books with blank covers, a coral pink seashell and a rattan tray. On the right edge a soft sage green and terracotta striped cushion on a linen armchair, cropped. Warm golden late-afternoon sunlight from the left with soft palm leaf shadows on the wall beside the poster but not across it. Palette: warm white, peach, coral, sage and turquoise, relaxed coastal boho mood, photorealistic, high detail. Avoid: changed or invented text on the poster, extra logos, watermark, glass glare, tilted frame, perspective distortion, wide shot, small poster, cluttered.
```

### Regeln für Poster-Vorlagen (Wunsch des Inhabers, ab LA v2)
- **Ausschnitt bewusst wählen**, nicht automatisch die Stadtmitte: das Schönste der Stadt zeigen (Küste, Fluss, Bucht, Halbinsel + Festland). Testhilfe `window.__ansichtGeo(lon, lat, breiteKm)` setzt den Ausschnitt genau; in `tests/_la.mjs` per `GEO=lon,lat,km`.
- Der weiße Verlauf unten (Layout „Mit Linien“) bleibt – er gibt dem Poster ein ruhiges Ende.
- **Keine Quellenangabe im Mockup-Bild** (`window.__ohneQuelle(true)` vor dem Rechnen) – die KI macht daraus Fantasie-Text. „© OpenStreetMap-Mitwirkende“ steht dann auf der Seite beim Bild.
- **Schriftfarbe passend zum Stil**, nicht Schwarz (Küste: dunkles Meeresgrün `#2c5d55`).
- Ziel: Das Bild muss Lust aufs Kaufen machen.

### Getestet: Los Angeles v2 (Küste, Ausschnitt Santa-Monica-Bucht bis Long Beach)
Ausschnitt `-118.31, 33.85, 56 km`, ohne Quellenangabe. *Ergebnis:* alle Texte korrekt („LOS ANGELES“, „Kalifornien“, „33°51′ N 118°18′ W“), keine Fantasie-Schrift, Poster ≈ 57 % der Bildhöhe, Palmenschatten berührt nur den Rahmen.
```
Use the attached image as the exact poster artwork: keep the map with the Santa Monica Bay coastline, the peach, coral and turquoise colours, the white fade at the bottom, the dark teal title LOS ANGELES, the subtitle Kalifornien between two lines and the coordinates exactly as in the reference, do not redraw, translate, add or change any text. Bright Instagram Pinterest interior photograph of a sunny California beach house. The poster is printed on matte paper in a thin light natural oak frame without glass reflections, hanging perfectly frontal on a warm white limewash wall; the framed poster is the hero and fills about 58% of the image height, camera at eye level, 50mm lens, frame edges perfectly horizontal and vertical. Below it a low light oak sideboard, cropped at the bottom edge, with a tall ceramic vase holding dried palm leaves and pampas grass, a small stack of books with blank covers, a coral pink seashell and a rattan tray. On the right edge a soft sage green and terracotta striped cushion on a linen armchair, cropped. Warm golden late-afternoon sunlight from the left with soft palm leaf shadows on the wall beside the poster, lightly touching the frame edge. Palette: warm white, peach, coral, sage and turquoise, relaxed coastal boho mood, photorealistic, high detail. Avoid: changed or invented text, small text in the corners of the poster, extra logos, watermark, glass glare, tilted frame, perspective distortion, wide shot, small poster, cluttered.
```

### Getestet: Flat Lay mit verdeckenden Dingen – Bamberg „FÜR IMMER WIR“ (Bild-zu-Bild, 4:5)
Poster aus der App (`tests/_flat.mjs`: Bamberg, Stadtplan, Ausschnitt `10.889, 49.892, 3,4 km`, Schrift Blaugrau `#2e3f5c` passend zum Wasser, ohne Quellenangabe). Idee nach Vorlage des Inhabers: Blüten und Sofortbilder liegen teilweise ÜBER dem Poster – wirkt wie ein echtes Foto, nicht wie ein Produktbild. Wichtig im Prompt: was verdecken darf (Ecke, Kartenrand) und was frei bleibt (Titel, Zeile, Koordinaten).
*Ergebnis:* alle Texte korrekt, Rahmen nicht ganz angeschnitten, Polaroids zeigen ein Paar in einer Altstadt am Fluss.
```
Use the attached image as the exact poster artwork: keep the black and light blue city map lines, the title FÜR IMMER WIR, the line A & L and the coordinates exactly as in the reference in the same dark blue-grey colour; do not redraw, translate, add or change any text. Overhead flat lay Instagram Pinterest photograph shot straight from above: the poster in a white wooden frame lies on a pale whitewashed wooden table, close-up and cropped – the frame runs off the right edge of the image, the poster fills about 75% of the image. Styled props partly overlap the poster in a natural way: a loose cluster of blush pink waxflower and dried rose branches covers the top left corner of the frame and a small part of the map; four or five white-bordered instant photos of a happy couple (seen from behind or in profile, walking through an old town, at a river, laughing) are scattered and slightly tilted over the left frame edge, partly covering the map; one fluffy white peony lies at the bottom edge of the frame. The title, A & L and the coordinates stay completely uncovered and readable. Soft diffused daylight, gentle natural shadows under the photos and flowers, airy, romantic, warm white and blush tones, photorealistic, high detail, shallow texture of paper and wood. Avoid: covering the title text, changed or invented text, small text in the corners of the poster, logos, watermark, glass glare, distorted map, perspective tilt of the poster, dark mood, cluttered.
```

## Grundregeln für alle neuen Mockups (Vorgabe des Inhabers, verbindlich)
1. **Eigene Texte und Ideen** – Vorlagen/Referenzen liefern nur das Grundkonzept (z. B. „Dinge liegen teils über dem Poster“). Titel, Widmungen, Requisiten, Farbwelt und Szene immer selbst ausdenken, damit keine starke Ähnlichkeit entsteht.
2. **Starker Kartenausschnitt** – nie automatisch die Stadtmitte: das, was auf Instagram/Pinterest wirkt (Küste, Bucht, Flussschleife, Hafen, Inseln, Berge mit Höhenlinien, markantes Straßenraster). Mit `__ansichtGeo(lon, lat, km)` festlegen.
3. **Jedes Mal anders** – alle Möglichkeiten des Editors zeigen und abwechseln: Text-Layout (darunter, Mit Linien, Mit Balken, Karte randlos, oben, Ecke), Textausrichtung, Zierde & Symbol (Trenner, über dem Titel, Emblem), Foto-Layouts (geteilt, Kreis, Herz), zweite Karte (nebeneinander/übereinander), Gebiet hervorheben, Markierungen mit Beschriftung/Legende, Route, Sternenhimmel/Sternzeichen, Farbstile + eigene Farben, Formate (hoch/quer/quadratisch), Produkte (Rahmen, Alu, Acryl, Leinwand).
4. **Schriftfarbe passend zum Stil**, keine Quellenangabe im Bild, weißer Verlauf wo passend.
5. **Poster erst freigeben lassen:** Das gerechnete Poster (PNG aus `tests/_flat.mjs`/`_la.mjs`) dem Inhaber zeigen und fragen, ob es passt oder was geändert werden soll – ERST nach seinem OK bei Artlist hochladen und generieren.
6. **Bildsprache:** ruhig, reduziert, eher einfarbig (Weiß/Grau/Schwarz bzw. Nachtblau), wenige Dinge mit viel Luft – NICHT bunt und vollgestellt (Hamburg „Heimathafen“ wurde als übertrieben abgelehnt).
7. **Verläufe glatt und klar:** Ein Verlauf (z. B. Karte → weißes Papier) muss perfekt weich übergehen – kein sichtbarer Anfang, keine Kante, keine Stufen, besonders auf dunklen Karten. Vor der Freigabe im gerechneten Poster prüfen (vergrößert ansehen); im Prompt „keep the smooth seamless fade exactly as in the reference“ schreiben und „hard edge in the fade, banding“ unter Avoid. Seit Runde „weicher Verlauf“ rechnet die App den Verlauf von „Mit Linien“ lang und weich (smootherstep, 17 Stufen).
8. **Szenen aus dem echten Leben:** Das Mockup zeigt, wie das Poster bei Kunden wirklich hängt oder steht – Wohnzimmer, Flur, Schlafzimmer, Küche, Büro/Arbeitszimmer, Kinderzimmer, Praxis/Laden. Standard sind nur Wohn-/Büro- und Alltagssituationen, die als Ort für ein Poster logisch sind. Foto-Shootings (Steg, Strand, Picknick, Requisiten-Aufbau, inszenierte Flat Lays) NUR, wenn der Inhaber sie ausdrücklich anfordert. Chiemsee am Steg wurde deshalb abgelehnt.
9. Vor jedem neuen Bild die Liste unten prüfen und eine Kombination wählen, die es noch nicht gab; danach eintragen.

### Schon verwendet (bitte fortführen)
| Bild | Ort / Ausschnitt | Stil | Text-Layout | Extras | Szene |
|---|---|---|---|---|---|
| LA v2 | Los Angeles, Küste Santa Monica–Long Beach | Küste | Mit Linien + Verlauf | – | Strandhaus, Wand, Sideboard |
| Fernweh | Nürnberg | Nachtgold | Darunter | – | Flat Lay Reise |
| ~~Heimathafen~~ (abgelehnt: zu laut) | Hamburg, Elbe + Hafenbecken (`9.958, 53.541, 6,5 km`) | Abendblau | Darüber | Zierde: Trenner Anker + Seil | Flat Lay maritim, schräg, Tau/Becher/Kompass/Streifenshirt über dem Poster |

| ~~Chiemsee Steg~~ (abgelehnt: wirkt wie ein Shooting, keine echte Wohnsituation) | Chiemsee, ganzer See (`12.445, 47.872, 19 km`) | Mint | Karte randlos, Text aus | Zierde: Emblem unten rechts, Segelboot, Doppellinie | Steg, Waffeltuch, Kiesel, Eukalyptus |
| Chiemsee Büro | Chiemsee, ganzer See (`12.445, 47.872, 19 km`) | Mint | Karte randlos, Text aus | Zierde: Emblem unten rechts, Segelboot, Doppellinie | Arbeitszimmer: Eichenrahmen mit Passepartout über Schreibtisch, Laptop, Tasse, Lampe, Pflanze |
| Lissabon | Lissabon, Tejo + Brücke in den Verlauf (`-9.17, 38.712, 11 km`) | Schwarz + eigene Farben (Nachtblau, weißes Papier) | Mit Linien + Verlauf | Eigene Farben | Flat Lay ruhig: weißes Leinen, Filmkamera, Espresso, Olivenzweig |

**Noch offen (Ideen):** (Bamberg „Für immer wir“ wurde verworfen – zu nah an der Vorlage) · Zierde-Emblem auf der Karte · Foto-Layout Herz/geteilt · zwei Orte nebeneinander („Wo wir uns trafen / wo wir wohnen“) · Sternzeichen mit Goldfolie · Topografie Nacht (Alpen) · Mit Balken (Hafenstadt) · Ecken-Titel · Leinwand im Raum · quadratisches Format · Route einer Wanderung.

### Getestet: Hamburg „HEIMATHAFEN“ – nach den Grundregeln (Bild-zu-Bild, 4:5)
`ORT='ort=hamburg&n=Hamburg&lat=53.55&lon=9.99&r=Hamburg&t=stadt' STIL=abendblau TL=tl-darueber GEO=9.958,53.541,6.5 TITEL=HEIMATHAFEN SUB=HAMBURG ZIER='{"art":"trenner","sym":"anker","linie":"seil"}' node tests/_flat.mjs`
*Ergebnis:* alle Texte korrekt, Poster schräg (≈ 10° statt 4°), Hafenbecken in Koralle sehr kräftig, Requisiten verdecken nur die untere Hälfte.
```
Use the attached image as the exact poster artwork: keep the navy background, the coral harbour basins, the light blue streets, the title HEIMATHAFEN, the anchor divider with rope lines, the word HAMBURG and the coordinates exactly as in the reference; do not redraw, translate, add or change any text. Overhead flat lay Instagram Pinterest photograph shot straight from above on a pale sandy linen tablecloth over light oak boards, maritime Sunday morning mood. The poster in a thin matte black metal frame lies slightly rotated about 4 degrees, close-up and cropped: the frame runs off the bottom edge of the image and the poster fills about 75% of the image. Props partly overlap the lower half of the poster in a natural, casual way: a coil of thick natural jute rope covers the bottom right corner of the frame and a part of the map; a folded navy and white striped cotton shirt lies over the left frame edge; a white enamel mug of black coffee with a thin navy rim and an old brass pocket compass rest on the map near the bottom; a few small white seashells and a pair of tortoiseshell sunglasses beside them. The title, the anchor divider, HAMBURG and the coordinates at the top stay completely uncovered and readable. Bright soft morning daylight from the top left, crisp natural shadows under the props, fresh, clean, coastal, colour palette sand, white, navy and coral, photorealistic, high detail, visible linen and paper texture. Avoid: covering the title area, changed or invented text, extra writing on objects, logos, watermark, glass glare, flowers, instant photos, distorted map, dark moody light, cluttered.
```

### Getestet: Lissabon „ein Sommer am Tejo“ – ruhig & einfarbig (Bild-zu-Bild, 4:5)
`ORT='ort=lissabon&n=Lissabon&lat=38.7223&lon=-9.1393&r=Portugal&t=stadt' STIL=schwarz TL=tl-linien GEO=-9.17,38.712,11 TITEL=LISSABON SUB='ein Sommer am Tejo' FARBEN='{"land":"#1b222c","wasser":"#323d4c","haupt":"#ffffff","strassen":"#aeb8c6","gebaeude":"#262e3a","gruen":"#222a35","papier":"#ffffff","schrift":"#1b222c"}' node tests/_flat.mjs`
*Ergebnis v1:* alle Texte korrekt, ruhige Wirkung; Espressotasse leer, Verlauf mit Kante. *v2* (weicher Verlauf aus der App, Prompt-Zusätze „clearly filled to the top with dark fresh espresso with a golden crema, a tiny silver spoon“, „long smooth seamless fade … exactly as in the reference“, Avoid „empty cup, hard edge in the fade, banding“): Tasse gefüllt, Verlauf weich, Texte korrekt.
```
Use the attached image as the exact poster artwork: keep the dark navy-black map with white streets, the soft fade into white at the bottom, the title LISSABON, the line "ein Sommer am Tejo" between two thin lines and the coordinates exactly as in the reference; do not redraw, translate, add or change any text. Calm minimal overhead flat lay photograph shot straight from above, Instagram Pinterest editorial style, almost monochrome palette of white, soft grey and black. The unframed matte poster print lies flat and straight on a crumpled soft white linen bed sheet, close-up, the poster fills about 75% of the image and runs slightly off the top edge. Only a few quiet objects, placed with lots of breathing space, some of them partly resting on the poster: a black analogue film camera without any logo with its black leather strap curving over the top left corner of the map; a small white ceramic espresso cup on a saucer resting on the right edge of the print; one slender dried olive branch with grey-green leaves lying diagonally across the bottom right corner of the paper; a folded light grey linen napkin peeking in at the left edge. The title area, the subtitle and the coordinates stay completely uncovered and readable. Soft diffused window daylight, gentle low-contrast shadows, airy, quiet, elegant and understated, photorealistic, fine paper and linen texture. Avoid: colourful objects, flowers, handbags, sunglasses, watches, jewellery, clutter, changed or invented text, logos, watermark, frame, perspective tilt of the poster, harsh shadows.
```

### Getestet: Chiemsee „Arbeitszimmer“ – Stil Mint + Emblem (Bild-zu-Bild, 4:5)
`ORT='ort=chiemsee&n=Chiemsee&lat=47.87&lon=12.43&r=Bayern&t=stadt' STIL=mint TL=tl-karte GEO=12.445,47.872,19 TITEL=CHIEMSEE SUB='Bayerisches Meer' OHNETEXT=1 ZIER='{"art":"emblem","sym":"schiff","linie":"doppelt","lage":"ur","gr":175,"fl":"hell","oben":"CHIEMSEE","unten":"47°53′ N · 12°26′ O"}' node tests/_flat.mjs`
*Ergebnis:* echte Wohnsituation, ruhig. Kleine Schrift im Emblem gibt die KI falsch wieder (Koordinaten verdreht) → lokal korrigiert: Emblem aus dem gerechneten Poster passgenau über das KI-Bild gelegt (Ring im KI-Bild vermessen, Poster-Ausschnitt skaliert, mit Papierhelligkeit der Szene multipliziert, weiche Kreismaske). Bei kleiner Schrift diesen Schritt immer einplanen. Vorversion am Steg abgelehnt (wirkt wie ein Shooting).
```
Use the attached image as the exact poster artwork: keep the white map with the mint-coloured lake, the fine grey roads, the thin coral main roads, the dashed boundaries and the round emblem at the bottom right with the sailing boat, the word CHIEMSEE and the coordinates exactly as in the reference; do not redraw, translate, add or change any text or numbers. Realistic interior photograph of a real, lived-in home office in a bright Bavarian apartment, the kind of picture a customer would take of their own room. The poster hangs straight and centred on a plain warm-white wall in a slim natural light oak frame with a wide white passe-partout, at eye level above a simple light oak desk. On the desk, with lots of calm space: a closed silver laptop without any logo, a white ceramic mug of coffee, a small stack of two linen notebooks, a slim black desk lamp and a small green plant in a matte white pot. A light wooden office chair is pushed half under the desk at the bottom edge. Soft natural daylight from a window on the left, gentle realistic shadows, quiet Scandinavian-Bavarian style, colour palette white, light oak, soft grey and a little mint, photorealistic, eye-level straight-on view, the framed poster fills about 40% of the image width, portrait 4:5. Avoid: outdoor scene, staged photo shoot, props lying on the poster, changed or invented text, extra writing, logos, watermark, glass glare covering the map, tilted or distorted poster, clutter, bright colours, people.
```
