# English and Dutch

The game speaks English or Dutch. `?lang=nl` or `?lang=en` picks one from a link, the corner switch (`#langSw`) changes it on the intro, title and song list, and Settings has the same choice (`#langSeg`). The choice is saved and survives a reload. Changing language never starts the game.

## Sub-features

- `link`: `?lang=nl` starts in Dutch (`LANG`, `<html lang>`, the intro words).
- `corner`: `#langSw [data-lang=en]` switches to English and stays on the intro.
- `hidden-on-panels`: the corner switch hides while a panel is open.
- `settings`: `#langSeg [data-lang=nl]` turns Settings itself Dutch.
- `saved`: `set.lang` is saved and survives a reload.

## How to get to it (user POV)

- Tap EN or NL in the bottom-left corner, or open Settings and pick English or Nederlands.

## Driving it with drive.mjs

Preconditions:

- Baseline run with a fresh profile and no save.

- **Full journey.** `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/language-switch.json`. Opens `/?lang=nl` and checks Dutch, taps EN and checks English with the game still on the intro, taps to start, opens Settings, checks the corner switch is hidden, picks Nederlands and checks Settings is Dutch and saved, then reloads and checks Dutch is kept.
- **Proof.** Shots `intro-dutch` and `settings-dutch`, plus `log.json`.

## Gotchas

- Headless Chrome's language is English, so a fresh profile starts in English unless the link says otherwise.
- The corner switch also hides on the song list when the screen is under 330 px tall in landscape.
