# mitochondria-ar

A browser AR prototype. Point a phone at the mitochondrion card, then slide a nutrient card next to it and the mitochondrion reacts.

| Card | Reaction |
| --- | --- |
| NAD+ | Electrons stream onto the inner membrane |
| CoQ10 | The inner membrane lights up |
| L-Carnitine | Fat droplets are carried inside |
| NAD+ and CoQ10 | Combo: a faster electron relay |

## Try it
1. Host the folder on an `https` address, such as GitHub Pages. Phones block the camera otherwise.
2. Print `cards/print-sheet.pdf` at 100% on matte paper, double-sided and flipped on the long edge, then cut out the cards.
3. Open the page in Safari or Chrome and tap **Start camera**, or tap **Explore without cards**.

## Two ways to trigger a card
- **Artwork side up:** 8th Wall tracks the picture. Put the mitochondrion toward the top of the view and leave the middle open for nutrient cards. When the mitochondrion sits in the middle, the engine often misses cards added around it.
- **Code side up:** the app reads the large black square itself, anywhere in the view and from farther away. You can mix sides.

The small QR code on the back opens the AR page on a visitor's phone. It points to the GitHub Pages address, so reprint the cards if that address changes.

## Booth setup
1. Tap **Start camera**, then the setup button at the top left.
2. Set the zoom. If the device has more than one back camera, you can also choose the lens.
3. Tap **Lock settings** and choose a PIN. This hides the exit button, and the page goes straight to the camera when it reloads.
4. To unlock, hold the padlock for two seconds and enter the PIN.

Settings are saved in that browser on that device. If the PIN is lost, clear the site's data in the browser settings. The lock only covers this page. On an iPad, also turn on Guided Access so visitors can't leave Safari.

## Change things
- `src/config.js`: wording, colors, and how close cards must be
- `src/stage.js`: the 3D models and animations
- `src/logic.js`: which cards react and when (`npm test` checks it)
- `src/codes.js`: the codes on the card backs
- `image-targets/`: the grayscale images the engine looks for. If you change a card's art, replace its image here too (480 x 640).

## Before public use
- The wording needs review by whoever approves supplement claims.
- The 3D models are placeholders. The electrons, droplets and coins are illustrations, not measurements.
- Test on real iPhones and Android phones under booth lighting. The engine loads from the internet, so the booth needs a connection.

## Look and feel
The page follows sourcenaturals.com. The header name is plain text, and Jost and Newsreader stand in for the site's licensed fonts. Swap in the official logo file and fonts if the brand team supplies them.

## Licenses
- AR engine: [8th Wall engine binary](https://github.com/8thwall/engine/blob/main/LICENSE), © 2026 Niantic Spatial, Inc. It is free but not open source. The license bars paid products whose value comes mainly from the engine, requires the credit on the start screen, and can be ended by either side with five days' notice.
- three.js: MIT, see `vendor/three-LICENSE.txt`.
- js-aruco2 (code reader): MIT, see `vendor/aruco-LICENSE.txt`. Its marker dictionary is BSD licensed, see the top of `vendor/aruco-dictionary.js`.
- Fonts: SIL Open Font License, see `fonts/LICENSES.txt`.
