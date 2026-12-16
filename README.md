# Tosti Hero: Sloffi's Slow Jam

A rainforest rhythm game for young children, starring Sloffi the two-toed sloth. One HTML file with Three.js r128, self-hosted fonts and CC0 sound effects. No build step.

It started as Canopy Jam in `theluckystrike-website/canopy-jam`, which is still live at https://www.theluckystrike.co.uk/canopy-jam. This repo is its own copy, renamed to Tosti Hero, with the game at the root.

## Run it

Any static server from the repo root, for example `npx serve .`, then open the printed URL. Opening `index.html` as a file won't load the sounds.

## Deploy

Vercel, as a static site. `vercel.json` sets the Content-Security-Policy and other headers for every path.

Once it has its own address, add `<link rel="canonical">`, `og:url` and `og:image` (an absolute URL to `og.png`, 1200x630) to the head of `index.html`, and set `twitter:card` back to `summary_large_image`.

## Links

- `?name=Chloe` personalises the game for one child: her own song, a sign on the branch, her name in the words. `?name=` on its own clears it.
- `?lang=nl` or `?lang=en` picks Dutch or English. The EN/NL switch in the bottom-left corner does the same.

## Layout

- `index.html` holds the whole game. `window.__th` exposes test hooks. Progress is saved in `localStorage['tostihero_v1']`.
- `lib/` holds Three.js and its post-processing.
- `fonts/` holds Lilita One and Nunito.
- `sounds/` holds the CC0 Freesound effects.
- `manifest.json` and the `icon-*.png` files are for adding the game to a home screen. `og.png` is the share image.
