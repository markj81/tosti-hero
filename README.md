# Tosti Hero: Chef Toni's Tosti Jam

A kitchen rhythm game for young children. Ingredients ride down a conveyor belt and you tap each one as it lands in its pan, helping Chef Toni make the perfect tosti. One HTML file with Three.js r128 and self-hosted fonts. Every sound, music and effects alike, is synthesised live with Web Audio. No build step.

It started as Canopy Jam (a sloth in a rainforest) in `theluckystrike-website/canopy-jam`, which is still live at https://www.theluckystrike.co.uk/canopy-jam. This repo is its own copy, renamed to Tosti Hero, with the game at the root.

## Run it

Any static server from the repo root, for example `npx serve .`, then open the printed URL. Opening `index.html` as a file won't load the 3D library or fonts.

## Deploy

Vercel, as a static site. `vercel.json` sets the Content-Security-Policy and other headers for every path.

Once it has its own address, add `<link rel="canonical">`, `og:url` and `og:image` (an absolute URL to `og.png`, 1200x630) to the head of `index.html`, and set `twitter:card` back to `summary_large_image`.

## What comes down the belt

One ingredient per lane. Easy starts with the first two lanes and adds the rest as the songs get harder.

| Lane | Key | Colour | Ingredient | When you catch it |
|---|---|---|---|---|
| 1 | A / 1 | green | Bread | crumbs fly |
| 2 | S / 2 | red | Cheese (Gouda) | shreds of cheese |
| 3 | D / 3 | yellow | Ham | shreds of ham |
| 4 | F / 4 | blue | Tomato | juice |
| 5 | G / 5 | orange | Pineapple (tosti Hawaii) | juice |

- Glowing ingredients belong to a Melt phrase: catch the whole phrase to fill the Melt meter, then use Melt Power for double points.
- An ingredient with a tail is held until the tail ends.
- Misses make Chef Toni lose grip on the catwalk; at zero, the chef slips off.

## Links

- `?name=Chloe` personalises the game for one child: her own song, a sign over the belt ("Chloe's Kitchen"), her name in the words. `?name=` on its own clears it.
- `?lang=nl` or `?lang=en` picks Dutch or English. The EN/NL switch in the bottom-left corner does the same.

## Music and sounds

Nothing is recorded. The songs are written by code from a recipe per song (tempo, key, scale, chords, groove and lead voice) and played by a kitchen band:

- Lead voices: toy piano, wine glass, accordion, kitchen-radio organ, kettle whistle and blown bottle.
- Percussion: a stock pot (kick), a frying pan (snare), a whisk (hi-hat), saucepans, wooden spoons, a spoon on a glass and a roasting tin. A little tuba plays the bass, an organ holds the chords and an accordion plays off-beat stabs.
- Grooves: oompah, polka, swing, bossa, disco, reggae, funk, tango and a march (stomp).
- Effects: each ingredient lands in a sizzling pan with its own sound (a crunch for bread, a splat for cheese, a slap for ham, a juicy plop for tomato and pineapple). A miss is a clonk on a pan, the buttons are a wooden spoon, and the rewards are a service bell and chiming glasses.

## Layout

- `index.html` holds the whole game. `window.__th` exposes test hooks. Progress is saved in `localStorage['tostihero_v1']`.
- `lib/` holds Three.js and its post-processing.
- `fonts/` holds Lilita One and Nunito.
- `manifest.json` and the `icon-*.png` files are for adding the game to a home screen. `og.png` is the share image.
