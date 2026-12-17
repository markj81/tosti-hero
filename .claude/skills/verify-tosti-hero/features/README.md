# Tosti Hero verification map

This directory is the maintained source for verifying what a player can see and do in Tosti Hero. Read this index, then use the matching feature file as the recipe. Every feature has a ready-made journey in `journeys/`.

| Feature | File | Journey |
| --- | --- | --- |
| The practice round, shown once before the first song, ending with the iron pressing a tosti | [practice-round.md](practice-round.md) | `practice-round.json` |
| The red heat-lamp secret that unlocks Midnight Snack | [heat-lamp-secret.md](heat-lamp-secret.md) | `heat-lamp-secret.json` |
| A name in the link (`?name=`) personalises the game | [name-link.md](name-link.md) | `name-link.json` |
| English and Dutch, the corner switch and Settings | [language-switch.md](language-switch.md) | `language-switch.json` |
| Panels (How to play, High scores, Secrets, Settings) and their X on desktop and a landscape phone, plus Easy, Normal, Hard | [panels.md](panels.md) | `panels.json` |

Not mapped yet:

- **The tosti iron during a song**: ingredients stacking, the press when the stack is full, the bonus score and the plate pile. Headless frames are too slow to catch moving ingredients, so it needs a real GPU or test-only writes, which do not count as proof. The practice round proves the iron once.
- **Playing a full song** to a win or a fail, stars, high scores, unlocks and the "Tostis made" win stat.
- **Pause and resume** (`p`, `#pauseBtn`, `#resumeBtn`) and the win and fail panels.
- **The other secrets**: six taps on the logo (gold), a long press on Chef Toni, the Konami code.
- **Sound and music**, the iPhone audio unlock, and muting when the tab is hidden: headless Chrome plays nothing.
- **Quality tiers** (Auto, High, Low) and how bloom looks on a real GPU.
- **Portrait placement** of the iron (`IRON_SPOTS`).

Add a feature file and a journey when one of these changes.

## Baseline preconditions

- Launch with `.claude/skills/verify-tosti-hero/scripts/launch.sh` and note `RUN` and `URL`. `doctor.sh <RUN>` reports every check `ok`.
- Each `drive.mjs` call starts a fresh Chrome profile with no save, so the game opens on "Tap to start", in English (headless Chrome's language), and a first Play opens the practice round.
- Never drive an instance this run did not start.

## Driving conventions

- Run a journey with `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/<file>.json`.
- Cause state the way a player does: `click` on screens, buttons and `#pads .pad:nth-child(n)` (with `"hold"` for a press-and-hold), `clickAt` for something drawn on the canvas, `key` for the keyboard, and `goto` with `?name=` or `?lang=` for links. Use `expect` and `eval` to read state.
- Setup that stands in for an earlier visit is allowed: seed `localStorage['tostihero_v1']` and `goto` again. Label each such step "(setup)". A read-only watcher installed with `eval` is labelled "(observer)".
- Wait on observable state (`waitFor`). Fixed `sleep`s are only 500 ms after a panel opens and 1.5 s for the title camera to settle before aiming at the lamps.

## Proof and skip reporting

- A pass is exit code 0 from `drive.mjs` and the line `PASSED evidence: <dir>`: every `expect` true, no page exception, no CSP violation.
- Report the evidence folder `.verify/evidence/<RUN>/<journey>/` with its screenshots and `log.json`, and name every journey you ran and skipped.
- A failing `expect` on unchanged code is a finding. Report it, and don't edit the journey to pass.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the player-facing behaviour, then exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with drive.mjs` (starting with `Preconditions:`) and `Gotchas`.
