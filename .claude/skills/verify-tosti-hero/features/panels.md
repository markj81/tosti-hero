# Panels and difficulty

From the title, How to play, High scores, Secrets and Settings open as panels over the kitchen, each with an X (`.xbtn`) that returns to the title. They must fit the screen on a desktop and on a landscape phone. Settings speaks of the kitchen ("Effects and kitchen volume"), and the song list offers Easy, Normal and Hard.

## Sub-features

- `open-close`: each `#s-title [data-go=…]` opens `#s-<name>.on`; its `.xbtn` returns to `#s-title.on`.
- `fits`: each panel lies inside the viewport, its X is at least 32 px, and nothing scrolls sideways, at 1280x800 and at a 750x340 phone in landscape.
- `kitchen-words`: Settings says "Effects and kitchen volume" and never jungle, canopy, sloth or leaves.
- `difficulty`: `#diffSeg` reads Easy | Normal | Hard; tapping Hard lights it and saves `set.diff` 2.

## How to get to it (user POV)

- Tap to start, then tap How to play, High scores, Secrets or Settings on the title screen, or Play for the song list.

## Driving it with drive.mjs

Preconditions:

- Baseline run. The journey seeds a returning player who has done the practice ("(setup)" steps) so no practice round gets in the way.

- **Full journey.** `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/panels.json`. On desktop then the landscape phone: opens each panel, checks it fits with a usable X, screenshots it and closes it with the X. Then reopens Settings to check the kitchen wording, opens the song list, checks Easy | Normal | Hard and taps Hard.
- **Proof.** Shots `desktop-<panel>`, `phone-landscape-<panel>` and `phone-landscape-difficulty`, plus `log.json`.

## Gotchas

- Panels fade in: wait for `#s-<name>.on`, then sleep 500 ms before measuring.
- Scope `.xbtn` and `[data-go]` to their screen; several exist at once in the DOM.
