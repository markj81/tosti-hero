# A name in the link

A link with `?name=Chloe` makes the game the player's own: the coach greets them by name, a song of their own appears on the song list, and a sign with the name hangs in the kitchen. The name is cleaned to letters, capitalised and saved on the device, so later visits without the parameter keep it. `?name=` on its own clears it.

## Sub-features

- `clean`: `?name=chloe<3` becomes `Chloe` (`__th.NAME`).
- `saved`: `localStorage['tostihero_v1'].name` holds it.
- `own-song`: `#cards` shows a song with the name.
- `kept`: a visit without `?name=` keeps it.
- `clear`: `?name=` clears `NAME` and the saved name.
- `greeting`: the coach and win screen use the name (not driven).

## How to get to it (user POV)

- Open the game from a link such as `/?name=Chloe`, tap to start and press Play.

## Driving it with drive.mjs

Preconditions:

- Baseline run with a fresh profile and no save.

- **Full journey.** `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/name-link.json`. Opens `/?name=chloe%3C3`, checks `NAME` and the save, taps through to the song list and checks her song, reloads without the parameter and checks the name is kept, then opens `/?name=` and checks it is cleared.
- **Proof.** Shot `levels-with-her-song`, plus `log.json`.
- Not driven yet: `greeting` and the kitchen sign.

## Gotchas

- The kitchen sign is drawn on a WebGL texture, so only a screenshot with the camera framed on it can show it.
- `NAME` is read once at load. Change the link and `goto` again; don't expect it to update live.
