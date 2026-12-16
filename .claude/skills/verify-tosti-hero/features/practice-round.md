# The practice round

The first time a player presses Play, a practice round runs before the song they picked. One ingredient at a time slides down a two-lane belt and waits in its pan until the player taps, or holds, the right pad, so nobody can fail it. Each catch flies into the tosti iron, and when the fourth step is done the iron presses them into a tosti. A coach card (`#coach`) says what to do, with four dots and a Skip practice button. Then the chosen song starts. Finishing or skipping saves `tutDone`, so the practice never shows again on that device. It can be replayed from How to play (`#tutAgain`).

## Sub-features

- `first-play`: a first Play (`#playBtn`) with no save sets `state` to `tut` with `#coach.on`, not `play`.
- `wrong-pad`: tapping the other pad keeps the step and adds "Try the green pad" (or red) to `#coachTxt`.
- `too-early`: tapping before the ingredient lands says to wait for it.
- `tap`: steps 1 and 2, a tap on the right pad once the ingredient waits in its pan moves to the next step and sends it to the iron.
- `hold`: steps 3 and 4, holding the right pad drains the tail (`tut.n.left`); letting go early says "Oops, keep your finger down".
- `iron-press`: after step 4 the iron presses one tosti (`tosti.made` 1) and a callout names it.
- `then-song`: the coach says "You've got it!" and the picked song starts (`state` `play`).
- `once`: `tutDone` is saved, and a later visit's Play starts the song straight away.
- `skip`: `#tutSkip` ends the practice, saves `tutDone` and starts the song.

## How to get to it (user POV)

- Open the game in a fresh browser, tap to start, press Play, then Play on the song list.

## Driving it with drive.mjs

Preconditions:

- Baseline run with a fresh profile and no save.

- **Full journey.** `node .claude/skills/verify-tosti-hero/scripts/drive.mjs --run <RUN> --steps .claude/skills/verify-tosti-hero/features/journeys/practice-round.json`. Checks there is no `tutDone`, taps through intro, title and Play, checks the practice opened, waits for the pads, taps the wrong pad and checks the coach, taps green and red when each ingredient lands, holds green and red for 7 s each, checks the iron pressed exactly one tosti, waits for the song, checks `tutDone` is saved, reloads, plays again and checks the song starts with no practice.
- **Proof.** Shots `intro`, `ingredient-waits-in-pan`, `hold-step`, `song-starts` and `second-visit-plays-song`, plus `log.json`.
- Not driven yet: `too-early`, `skip` and `#tutAgain`.

## Gotchas

- Hold for 7 s, not 2: the game counts the hold from its next frame and caps each frame's share.
- The iron presses 0.4 s after the last hold ends and `startLevel` resets `tosti` 1.3 s later, both inside the 7 s hold step. The journey installs an "(observer)" interval before the last hold that records `tosti.made` while `tosti.press >= 0`. No screenshot can catch the press.
- The first Play compiles the song's shaders and can take over 15 s, so the wait after it is 45 s.
- The pads sit below the screen while the camera flies in. Tap only once the pad is under its own centre, as the journey does.
- `__th.tut.n` is a Three.js-backed object. In a `waitFor`, write `!!__th.tut.n`.
- An old save with `seenHelp` or any best score counts as practice done, so a seeded returning player never sees it.
