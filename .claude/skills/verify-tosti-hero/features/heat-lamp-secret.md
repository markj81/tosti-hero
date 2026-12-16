# The heat-lamp secret

Red heat lamps hang over Chef Toni on the title screen. Tapping the glow of one unlocks the bonus song Midnight Snack: a toast says "Secret found", the Secrets panel marks it with a star, and the song joins the song list. The Secrets panel's hint for it reads "One of the red lamps over Chef Toni hides a song. Tap it on the title screen."

## Sub-features

- `hint`: before it is found, `#secList` shows the red-lamp hint and no `.sec.got`.
- `tap-lamp`: a real tap on a lamp glow (`__th.heatGlows`) on the title sets `save.secrets.moth` (the key predates the rename).
- `toast`: `#toast` names "Midnight Snack".
- `song-list`: Midnight Snack shows in `#cards`.
- `kept`: the find survives a reload.
- `title-only`: taps on the canvas only count on the title screen (`state` `title`).

## How to get to it (user POV)

- Tap to start, then tap one of the glowing red lamps above the chef on the title screen.

## Driving it with drive.mjs

Preconditions:

- Baseline run with a fresh profile and no save.

- **Full journey.** `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/heat-lamp-secret.json`. Checks the secret is not found, opens Secrets and checks the hint, closes it, waits for the title camera, then `clickAt` the first lamp glow that projects on screen with `#gl` on top, checks the unlock, the toast, the save and the song list, and reloads to check it is kept.
- **Proof.** Shots `secrets-before`, `title-with-lamps`, `toast-secret-found` and `levels-with-midnight-snack`, plus `log.json`.
- Not driven yet: `title-only` (a tap on a lamp during play).

## Gotchas

- The lamps are 3D sprites, so the point is computed in the page from `heatGlows` and `camera`. `clickAt` refuses if anything but `#gl` is on top there, so a panel or the logo in the way fails loudly rather than clicking the wrong thing.
- The title camera eases in; the journey sleeps 1.5 s first so the projected point is where the lamp is drawn.
- Never use `__th.unlock('moth')`: it skips the raycast, which is what the player depends on.
