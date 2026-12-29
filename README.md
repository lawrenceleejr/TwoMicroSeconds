# gone in two µs

**[Play it here](https://lawrenceleejr.github.io/TwoMicroSeconds/)**

*the (brief) life of a muon*

![Four muons fall past an aurora toward a dawn horizon](docs/img/aurora.jpg)

You are a muon, minted by a cosmic ray 100 km up. You live about **2.2 µs**.
Nothing you do changes that: decay is a real exponential draw, and going faster
doesn't slow your clock, it **shortens the sky**. You can't brake. You can only
steer, and let auroras, solar wind and lightning throw you further than you had
any right to go: through the ground, past HAWC, CMS and IceCube, and just
maybe down to LZ.

There are two versions here. **`web/`** is the current game, rebuilt in
three.js. The original Godot game is untouched in the rest of the repo and
documented [below](#the-original-godot). Why it was rebuilt, and what changed:
[docs/AUDIT.md](docs/AUDIT.md).

## how to play

| | keyboard | touch | gamepad |
|---|---|---|---|
| steer | ← → or A D | hold left or right of centre | left stick |
| pause, to-do | esc, tab | pause button | start |
| start, skip | space or enter | tap | A |
| again | R | button | B |

**In a headset** (built for a Quest 3): open the page in the headset's browser and press *enter AR*. The game hangs in the
room you're in, and the room comes back as a run ends. To play with no room around you, turn *passthrough* off in settings
or in the headset's menu. Lean or tip your head to steer, or use a thumbstick; the trigger or a pinch starts and skips;
A, B, X or Y (or a pinch held down) brings up the menu. The seat never shakes, rolls or zooms, and the camera moves of the
flat game become blinks. The race stays on the flat page.

- **You are the gold one with the ring.** Every cosmic ray makes many muons, and a better origin makes a few more. You
  fall with two to four others at first, each on its own clock. When you transform (physicists say *decay*), you are the next one along.
  Pick up strays on the way down.
- **▲ teal speeds you up. ▼ red slows you down.** The marks sit on things as you
  get near them. Your speed flashes the same two colours.
- **Your speed** is always at the top of the screen as a percentage of the
  speed of light, with your energy, over a trace of the last few seconds and
  whatever just changed it.
- **One rule:** electricity, light and empty space push you (solar wind, auroras,
  jets, storms, caves, tunnels). Matter costs you. Balloons and birds are the
  friendly exceptions.
- **Slower:** satellites, airplanes, junk, tumbling rocket stages, meteors, comet dust, volcanic ash,
  hail, dense ore, oil, lead walls (find the gap), and rock itself.
- **Two halves.** In the sky you race your clock, and energy helps by shrinking
  the sky. In rock your clock hardly moves and you run on energy instead. The
  gold mark on the depth scale, *stopping point at 3.7 GeV*, shows how deep the energy you have now would take
  you before the rock had it all.
- **Keep touching the sky.** Each catch plays the next note and multiplies the
  push. Keep it up long enough and debris can't touch you.
- **Ride** auroras, radio waves and mine tunnels from end to end.
- **Detectors.** The first time you reach each one, it ends the run and explains
  itself: what it looks for, what it saw of you, what it has found. After that
  you fly through.
- **To-do.** Most falls come with three things somebody would like to know,
  read off the sky you're about to fall through. Doing one is worth 2 to 5 papers.
- **Papers.** Any instrument that measures you gets papers out of it, and the
  deeper it is the more: a balloon 1, HAWC 3, CMS 8, IceCube 20, LZ 60.
  Each extra kind of detector in one run is a multimessenger bonus of 5. Papers
  are never spent. The more there have ever been, the more violent the origins
  open to you, and each origin puts the next detector within reach: HAWC, then
  CMS, then IceCube, with LZ only near the end. You won't hear about papers
  until something has measured you.
- **LZ** was buried to keep muons out. Reaching it is the end of the game, which
  goes a very long way out and comes back to a question: the single flash of
  16 June 2023 that nobody has explained, with every light sensor as bright as LZ
  recorded it (`web/src/world/lz230616.js`, read off LZ's own event display)
  ([LZ's paper](https://arxiv.org/abs/2609.02823)).
- **R** starts again at once.

### race a friend

It works between any two phones or computers. One hosts and gets a four-letter code; the other types it in, or opens the
link. Both get the same sky and the same lifetimes, and nobody can pause. The
other muon falls in pink. Whoever gets deeper wins.

There is no game server. Messages go through three free public relays at once
(MQTT, over the same kind of connection as a web page), so it works on
networks that won't let two players reach each other, and neither one learns
the other's address. All they carry is positions and a random code. Leave the
game to send the code and it reconnects when you come back. CI races two
machines on two networks whenever this changes (`web/tools/far.mjs`).

The music is yours too. Runs of dots are pickups, in time, into something worth
hitting; hit it and the next four bars start on that beat with another
instrument. Miss and the same four bars come round again.
The harmony climbs from D minor to D major on the way down, the dots never play
the same tune twice in a row, and in the rock everything goes muffled.

Your first five runs each end with a lesson: what a muon is, cosmic rays, time
dilation, length contraction, muon tomography. The first four have different
skies (a calm one, one to ride, one to dodge, one with a crowd) and are tuned to
end before the first detector. Origins open
once they're done. Pausing shows your gamma factor.

The first time you hit a satellite, a storm or an airplane, the run stops there
and tells you what cosmic rays have to do with it. When the ground takes
the last of your energy you come to a halt, wait, and transform where you sit, in
every direction. The first time gets a page too. If you've enough papers for a
better origin, the end of the run says so.

The numbers agree with each other. Earth's clock is distance over speed (334 µs
for the 100 km), yours is that over gamma, gamma is your energy over your mass,
and rock takes energy at the published rate, so CMS needs about 64 GeV, IceCube
395 GeV and LZ 2.5 TeV. What's made up is listed on the physics page.

Every run opens with where you came from: a proton hits a molecule of air, the
wreckage showers down, pions turn into muons, and the game tells you how many it
made. The camera watches from the side, then tilts to follow you down. Tap to
skip it. Real showers are far bigger.

Messages take turns: an announcement goes before a fact, and on a phone either goes
before the to-do list. `web/tools/clash.js` flies whole runs at real phone sizes
and fails the build if any two pieces of text touch.

As you fall, the game explains the physics one sentence at a time, when it
happens. *physics*, on every menu, has a badge for each thing explained: lit
once you've earned it, a dim outline until then. Earning one strikes it as a 3D
medal that spins up, turns to face you and then settles on the page, still
turning (`web/src/ui/medal.js`; tap to hurry it). *last run* keeps the numbers of
your latest run, even after you close the page. The words live in
`web/src/core/facts.js` and `experiments.js`.

On iPhone the game plays over whatever you're already listening to, and the
silent switch mutes it.

*settings* has music and sound levels, calmer motion, and *start from scratch*.

## run it

```sh
cd web
npm install
npm run dev        # play while you edit
npm test           # rules, score and save
npm run build      # one self-contained dist/index.html, about 1 MB
node tools/play.mjs --out shots   # plays the whole game headlessly
```

CI tests, builds and plays every push. Only `main` is published to
[GitHub Pages](https://lawrenceleejr.github.io/TwoMicroSeconds/).

```
web/src/
  core/     the rules: physics, layout, saves, springs. no rendering, all tested
  world/    score.js writes a run; world.js streams it; props.js, detectors.js
  actors/   the muon, its trail, particles, lightning
  render/   sky and planet shader, house material, cameras, final grade
  audio/    instruments.js renders the band; song.js is the piece; audio.js mixes
  ui/       type, the one plot, and a line drawing of each detector
```

---

# the original (Godot)

[![build-macos](https://github.com/lawrenceleejr/TwoMicroSeconds/actions/workflows/build-macos.yml/badge.svg)](https://github.com/lawrenceleejr/TwoMicroSeconds/actions/workflows/build-macos.yml)

*the (brief) life of a muon* — a small game with Untitled Goose Game mischief
in its bones and a risograph-print look on its face: flat inks, film grain,
misregistered layers, and a sky rendered as real 3D depth planes. The goose
is a subatomic particle and the pond is the entire atmosphere.

You are a muon, freshly minted by a cosmic ray high above a particle detector.
Two clocks run in the corner, yours and Earth's, and they drift apart as you
fall because moving clocks run slow.

Your mean proper lifetime is **2.2 µs**, decay is genuinely random, and the
game plays out in **your own rest frame**: energy can never stretch your
clock — what it does is **length-contract the atmosphere**, so a hotter birth
makes the ground arrive sooner while Earth's lab clock races ahead of yours.
You can't throttle — you coast, and only the sky's own machinery (auroras,
lightning, satellites, stray radio waves) can speed you up. And the meadow
was never the finish line: muons punch straight through it, headlamp on,
grinding through dirt and rock past a whole **stack of real detectors** —
HAWC on the surface, IceCube in the glacial ice, CMS 100 m down at LHC
Point 5, and, for a top-tier muon flown well, the LZ dark-matter experiment
deep in the cavern below — each fly-through in Matrix bullet time. Reach LZ
and the run ends in a discovery: an energy above the GZK limit, a camera
that rises alone to space, and a mystery that stays open. Every death is
logged: a persistent histogram of proper lifetimes converges on 2.2 µs as
you play, with the γ-stretched lab-frame distribution underneath.

## how to play the original

| input | action |
|---|---|
| A / D · arrows · left stick | **steer left / right** — you always fall; you only angle it |
| SPACE / Z / X (gamepad A/X) | **zap** — your honk; everything reacts |
| touch: hold & slide left / right | **steer** (auto-zaps · tap = manual zap) |
| TAB | to-do list |
| U | origin shop (title screen) |
| ESC · ☰ button (touch) | pause / menu |
| R | restart (on the end screen) |
| F / M | fullscreen / mute |

**You cannot throttle a muon.** You coast without losing speed, and the only
way to gain any is surfing **auroral electrojets**, triggering **lightning**
(zap a cloud), or bumping **satellites**. Speed is your clock — and the view
tells you so, *A Slower Speed of Light*-style:
the world **length-contracts** along your direction of motion (all of it, by
one factor, with a crunch when you gain energy and a stretch when you lose it), **Doppler
shifts** (blue ahead, red behind, with a headlight brightening), and motion
blur creeps in as γ climbs.

The to-do list is optional, goose-style: tickle an aurora, high-five a
satellite, photobomb a shooting star, startle a weather balloon, zip through
an airplane, make a cloud rain — and underground, disturb an ancient tomb,
strike oil, find a secret tunnel (rarely, brushing one triggers a
**muon-catalyzed fusion event**, a real thing). A perfect sheet pays +5
sparks and stamps your receipt **A++ MUON**. Dodge the meteor showers and
drifting space junk — they bleed your speed, though a clean graze pays a
spark. Fresh solar-flare muons cannot even reach the ground — early runs
are for sparks; come back heavier.

## sparks & the origin shop

Drowsy **satellites** drift through the thermosphere. Bump one and its flight
computer reboots — the screen glitches out for half a second, you pocket a
**spark**, and its capacitors hurl you downward (hit it fast for a bigger
kick). Every man-made thing you clip — balloons, airplanes — glitches the
same way. Finishing a run pays +3 sparks; a perfect mischief sheet +5 more.

Sparks persist between runs and are spent in the **origin shop** (press U on
the title screen) on better cosmic-ray production mechanisms. Each tier means
more energy at birth, i.e. a permanently higher Lorentz factor:

solar flare → red dwarf superflare → supernova shock front (Fermi
acceleration) → pulsar wind nebula → magnetar flare → active galactic
nucleus → and a final tier the shop only shows as **? ? ?** — carry it all
the way down to LZ and the epilogue tells you what you were (Utah, 1991,
3×10²⁰ eV) and why that should have been impossible.

## download (macOS)

Every push to `main` builds a DMG on GitHub Actions:

1. Grab the **TwoMicroseconds-macOS** artifact from the latest
   [build-macos run](https://github.com/lawrenceleejr/TwoMicroSeconds/actions/workflows/build-macos.yml).
2. Unzip it, open `TwoMicroseconds-macOS.dmg`, and drag the app onto the
   bundled **Applications** link.
3. Read **RUN ME FIRST.txt** inside the DMG — the app is ad-hoc signed (no
   Apple Developer ID), so Gatekeeper needs one nudge. The short version:

   ```sh
   xattr -cr "/Applications/Two Microseconds.app"
   open "/Applications/Two Microseconds.app"
   ```

   or run the raw binary directly:

   ```sh
   "/Applications/Two Microseconds.app/Contents/MacOS/Two Microseconds"
   ```

## the physics (yes, really)

Cosmic-ray muons are created ~15 km up and live 2.2 µs in their own frame.
Classically they'd travel ~660 m before decaying; relativistically, time
dilation (γ = 1/√(1−v²/c²)) stretches their laboratory lifetime enough to
reach the ground in droves — about one per cm² per minute reaches sea level,
and plenty keep going: underground detectors like CMS see cosmic muons
through 100 m of rock (they're even used to align it).
Muons arriving at your detector are one of the classic demonstrations of
special relativity — and in the muon's own frame the resolution is length
contraction, which is exactly the mechanic here. The decay products are an
electron, a muon neutrino, and an electron antineutrino; the birth chain
(proton -> pion -> muon + neutrino) is the real one too. The game still takes
liberties (an atmosphere five screens tall, clouds with faces, a scenic
start at 100 km because the aurora was too pretty to skip).

## the soundtrack (and how to replace it)

The game synthesizes its soundtrack at startup: a slow, wide 8-bar piece
in D minor (66 BPM) — a breathing pad, a heartbeat on every bar line, sub
bass, a plucked arpeggio, a lead that only enters for the second half, and
sparse star bells shared with the wistful discovery theme that takes over
for the finale. Underground, the rock audibly muffles the music (a lowpass
closes with depth); detector fly-throughs drop the world — and the song —
into bullet time. To swap in your own music, drop `track.ogg` into `music/`
(ships with the build) or `music.ogg` into the game's user-data folder
(works on the shipped app, no rebuild). Details in
[`music/README.md`](music/README.md).

## the type

The current game pairs **Fraunces Italic** for the voice and the numbers with **Figtree** for everything you
read (both SIL Open Font License, in `web/src/fonts/`).

The original ships with an embedded pair (both SIL Open Font License, in
`assets/fonts/`): **Fraunces Italic** — Undercase Type's wonky old-style
display serif, with the SOFT/WONK axes cranked — as the display voice, and
**Space Mono** — Colophon Foundry's eccentric geometric mono — as the
instrument voice. Every frame gets a print finish on top: film grain, RGB
misregistration, a rotated halftone dot screen in the shadows, and a laid
paper-fiber texture.

## building locally

Almost everything in this repo is text: all art is drawn in code or
generated SVG, all audio is synthesized at startup. The only binary assets
are the OFL font files in `assets/fonts/`.

- Install [Godot 4.4.1-stable](https://godotengine.org/download) and open the
  project, or run it headless-imported from the CLI:

  ```sh
  godot --headless --import   # first time, builds the .godot cache
  godot                       # play
  ```

- The macOS export runs in CI (`.github/workflows/build-macos.yml`):
  headless import → `--export-release "macOS"` → ad-hoc `codesign` →
  headless smoke test → `hdiutil` DMG. To reproduce the export locally you
  need the matching 4.4.1 export templates.

## project layout

```
game/
  autoload/   juice.gd (shake/hitstop/palette) · sfx.gd (synth audio)
              tasks.gd (the to-do list) · game.gd (flow + input map)
  player/     muon.gd + body/face (movement, dash, zap, squash & stretch)
  world/      atmos.gd (constants) · atmosphere.gd (sky) · layer_director.gd
              props/ (auroras, balloons, clouds, birds, meteors, discoveries…)
  ui/         hud.gd · checklist.gd · end_screen.gd · pause_overlay.gd
  fx/         zap_ring · ghost · decay_burst · brem_burst · intro_beats …
dist/         RUN_ME_FIRST.txt (ships inside the DMG)
```

## credits

Made by **Lawrence Lee**, with support from **Tova Holmes**, at the University of Tennessee, Knoxville.

Tools: three.js, Vite, Claude, and Godot for the first version; Playwright and Meta's WebXR emulator for testing;
Fraunces and Figtree for type; EMQX, HiveMQ and Mosquitto relays for racing; GitHub for hosting. The flash in LZ is
read off the LZ collaboration's event display.
