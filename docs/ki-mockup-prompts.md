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
