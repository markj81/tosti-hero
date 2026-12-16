---
name: verify-tosti-hero
description: Drive Tosti Hero (the one-file Three.js rhythm game in index.html, where Chef Toni catches ingredients and presses them into tostis) in a real headless Chrome with real clicks on its pads, panels, heat lamps and language switch, under the production CSP from vercel.json, and prove a change works the way a child playing it sees it. Use after editing index.html, lib/, fonts/ or vercel.json, before calling a Tosti Hero change done, or when asked to check, play-test or screenshot the game.
---

# Verify Tosti Hero

Tosti Hero is one HTML file with a WebGL canvas (`#gl`) and HTML screens on top, served as static files from the repo root. There is no build step and nothing to install. `serve.mjs` stands in for Vercel: it serves this checkout with the headers from `vercel.json`, CSP included. `drive.mjs` drives a fresh headless Chrome over the DevTools protocol with real mouse, touch and key events. Requirements are Node 22 or later and Chrome (it also finds Playwright's Chromium at `/opt/pw-browsers/chromium`).

All paths are relative to the repo root. `S=.claude/skills/verify-tosti-hero/scripts` and `J=.claude/skills/verify-tosti-hero/features/journeys`.

The live copy at theluckystrike.co.uk/tosti-hero lives in the website repo with `/tosti-hero/` path prefixes. This skill verifies this repo's root-served copy only.

## Launch

```bash
S=.claude/skills/verify-tosti-hero/scripts
$S/launch.sh th           # prints RUN=th and URL=http://127.0.0.1:<port>; the game is at $URL/
```

Ready means `launch.sh` printed `URL=`. The game is ready when `window.__th && !document.querySelector('#introTap').hidden`, which means the loader finished and "Tap to start" shows. Every journey waits for that first, with a 30 s timeout. Each run has its own port and state in `.verify/runs/<RUN>/`, so runs never share a server. Each drive gets a fresh Chrome profile, so it starts with no save: a first Play opens the practice round. Don't drive a `python -m http.server` or `vercel dev`: they skip the CSP.

## Doctor

```bash
$S/doctor.sh <RUN>
```

Read-only. It checks Node, Chrome, that the run's pid is our `serve.mjs` and owns the port, that it serves this checkout (`X-Verify-Root`), that `/` is the game with its CSP header, and that `/lib/three.min.js` and a font resolve. Any `FAIL` means clean up and relaunch, not drive. A restarted container kills the server, so run doctor again before reusing an old RUN.

## Drive

```bash
node $S/drive.mjs --run <RUN> --steps $J/<feature>.json
```

The journeys live in `features/journeys/`, and [`features/README.md`](features/README.md) says what each one proves. A journey is `{"steps": [...]}`; the steps are `goto`, `viewport` (`"WxH"`, with `"mobile": true` for touch), `waitFor`, `expect`, `eval`, `click` (with `"hold": <ms>`), `clickAt` (page-computed `[x, y]`, refused unless `hit` is on top there), `key`, `keyDown`, `keyUp`, `type`, `drag`, `wheel`, `scroll`, `hover`, `sleep` and `shot`. Read the top of `drive.mjs` for the rest.

The handles that matter:

- **Screens:** `#s-intro` (tap anywhere to start), then the title's `#s-title [data-go=levels|help|scores|secrets|settings]`. An open screen has class `on`, as in `#s-settings.on`.
- **Song list:** `#playBtn`, `#cPrev`, `#cNext`, `#cards .card`, and the difficulty `#diffSeg button[data-d=0|1|2]` (Easy, Normal, Hard).
- **Close:** every panel has `.xbtn` (aria-label Close). Scope it, as in `#s-help .xbtn`.
- **Pads:** `#pads .pad:nth-child(n)`, lane n counted from 1 (1 is green, 2 is red). They are plain elements, so use `click`, with `"hold": <ms>` for a press-and-hold.
- **Keys:** `a s d f g` or `1`–`5` for the lanes, Space for the power-up, `p` or `Escape` to pause. `#pauseBtn` and `#resumeBtn` do the same by tap.
- **Practice round:** `#coach`, `#coachTxt` (the coach's words), `#tutSkip`, `#tutAgain`.
- **Language:** `#langSw [data-lang=en|nl]` (the corner switch on intro, title and song list) and `#langSeg [data-lang=en|nl]` in Settings.
- **Secrets:** `#secList .sec` (`.sec.got` once found), `#secCount`, and `#toast` for "Secret found: …".
- **Links:** `?name=<name>` personalises the game and `?lang=nl|en` picks the language. Both are saved.

`window.__th` hooks (test-only; players never see them):

- Read state with `state` (`intro`, `title`, `levels`, `tut`, `play`, `pause`, `win`, `fail`, …), `LANG`, `NAME`, `tut` (`step`, `done`, and `n` with `lane`, `z`, `left`, `holding`), `tosti` (`stack`, `pile`, `made`, `press`), `G`, `SONGS`, `save()`, `Q`.
- To find things on the canvas: `THREE`, `camera`, `scene`, `chef`, `heatGlows` (the red lamp glows). Project a world point with `v.project(__th.camera)`, as `heat-lamp-secret.json` does.
- Setup only: `go(screen)`, `startLevel(i)`, `setQ` for quality, and seeding `localStorage['tostihero_v1']` before a `goto` to play as a returning player.
- Never use these to cause the thing under test: `press`, `release`, `introGo`, `unlock`, `tostiPress`, or writing `G.stats`, `G.notes` or `tosti`.

## Evidence

Everything lands in `.verify/evidence/<RUN>/<journey>/`, which is gitignored and survives cleanup:

- `NN-<shot>.png` holds the screenshots in step order.
- `log.json` holds every step and its result, plus page `exceptions`, `csp` violations, `badResponses` and `console` errors.

Proof standards:

- **Drive the player's path.** Click the pads, tap the screens, tap the lamp on the canvas, press the keys. A catch proved by `__th.press()` or a secret proved by `__th.unlock()` is not proved.
- **Capture the action and the state.** A shot before and after, plus `expect`s on what the player depends on: `state`, `tut.step`, `#coachTxt`, `tosti.made`, `LANG` and the visible words, `NAME` and `#cards`.
- **Check side effects.** The save is `localStorage['tostihero_v1']` (`tutDone`, `name`, `secrets`, `set.lang`, `set.diff`, `best`, `hs`). A reload must keep what was saved.
- **Keep it clean.** `log.json` `exceptions` and `csp` must be empty; `drive.mjs` fails the run otherwise.
- **Unverified here:** sound and music (all synthesised with Web Audio; headless Chrome plays nothing), the iPhone audio unlock, real-GPU looks such as bloom on High quality, and frame rate. Say so when a change touches them.
- **Report honestly.** Give the evidence path, and name the journeys you ran and those you skipped.

## Cleanup

```bash
$S/cleanup.sh <RUN>       # or --all
```

It kills only the pids recorded for that run (its server and any Chrome a crashed drive left), after checking each command line, then deletes `.verify/runs/<RUN>/`. It never touches `.verify/evidence/`. Run it after every run, failed ones included.

## Helpers

All live in `.claude/skills/verify-tosti-hero/scripts/` and are executable:

- `launch.sh [RUN]` starts a run and prints `RUN=` and `URL=`.
- `doctor.sh <RUN>` checks a run, read-only; exit 0 only if every check is `ok`.
- `drive.mjs --run <RUN> --steps <file> [--label <name>]` runs a journey; prints `PASSED`/`FAILED evidence: <dir>`. `drive.mjs --which-chrome` prints the browser it will use; `CHROME=<path>` overrides it.
- `serve.mjs --run-dir <dir>` is the server `launch.sh` starts; you don't call it yourself.
- `cleanup.sh <RUN>|--all` stops a run and keeps its evidence.

To run every journey (about 8 minutes on SwiftShader):

```bash
for j in $J/*.json; do node $S/drive.mjs --run <RUN> --steps $j | tail -1; done
```

## Gotchas

- **No GPU.** Headless Chrome renders with SwiftShader, so a frame takes 200–400 ms and Auto quality drops to Low. Never assert on frame timing, and never try to hit a moving ingredient in a song: the timing window is shorter than a frame. The practice round waits in the pan for the tap, so it is the reliable way to prove the pads and the iron.
- **The first Play is slow.** It compiles the song's shaders, which can take over 15 s. Give waits after Play 45 s.
- **Holds run late.** A 2 s hold needs about 7 s of real hold here.
- **Fast state is gone before a long step returns.** The iron presses 0.4 s after the last practice hold and `startLevel` resets `tosti` 1.3 s later, all while the 7 s `click` is still holding. Install a read-only watcher with `eval` before the step (as `practice-round.json` does) rather than waiting afterwards.
- **`waitFor` and `expect` need a plain value.** An expression ending on a game object such as `__th.tut.n` reads as false. Wrap it as `!!__th.tut.n`.
- **Pads follow the camera in.** For the first seconds of the practice or a song they sit below the screen. Wait until the pad is the element under its own centre before clicking it.
- **Panels fade in.** Wait for `#s-<name>.on`, then `{"sleep": 500}` before measuring or screenshotting.
- **The language switch hides** on panels, in play, and on the song list when the screen is under 330 px tall in landscape.
