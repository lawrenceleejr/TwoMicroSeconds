# Audit, and what was done about it

The original is a clever game with honest physics, good writing and a palette
worth keeping. What held it back was that you mostly watched a small sprite
behind a lot of interface, in a run that luck decided. I played every beat of
it in landscape and portrait, read the code, and simulated its numbers.

| before | after |
|---|---|
| ![](img/before.jpg) | ![](img/storm.jpg) |

## What was wrong

**Picture**
- The muon was about 30 px wide on a 720p frame. The checklist alone took a
  quarter of the width, and γ was on screen three times.
- "3D" was three painted planes. Nothing had volume, light or a horizon.
- Doppler was a flat coloured wedge. The satellite glitch covered the reward.
- Text collided: the lab clock with its label, the title credits with the
  muon's face, the meteor warning with the checklist.

**Camera**
- One camera, pinned to the player. Detectors scrolled off the top before you
  could look at them, and the finale was nearly black.

**Play**
- Decay was the only way a run ended, and nothing you did mattered to it: 17%
  of runs were over in five seconds. The base fall takes 113 s against a mean
  life of 26 s, so most first runs ended in empty sky.
- "Draw a circle in the ozone" could not be done. Steering is limited to ±66°
  and the task needed a full turn, so the perfect sheet, its five sparks and
  the A++ stamp were out of reach.
- Reaching LZ from any origin told you that you were the Oh-My-God particle.

**Delivery**
- 43.7 MB of WebAssembly, on phones.
- Every push to any `claude/**` branch overwrote the live site.
- The lifetime plots had boxes, gridlines and an overflow bin that looked like
  a real peak.

## What changed

**three.js, one 890 KB file.** A planet you fall toward: the limb, airglow,
clouds and land are one shader that runs unbroken from 100 km to the ground.
One material lights everything, with a halftone screen only where light meets
shade. Below ground the only light is you.

**Motion.** Everything moves on springs, never raw lerps, so it looks the same
at any frame rate. The muon's body, gaze, blink and lean run at different
speeds, which is what makes it read as alive.

**Cameras.** Six authored shots on one rig. The chase leans into turns and
drops low when you surf. At a detector time nearly stops while the camera
swings round to your face, takes a photograph, and completes the circle back
into the chase. A test fails the build if the camera ever jumps.

**Play.**
- You are a shower of four, each with its own clock, all ticking. Losing one
  hands you the next. The physics is still exact, but bad luck is now a turn in
  the story instead of the end of it.
- Zap became a lasso, catches chain into a melody, and strings of ions lead
  your hand from one event to the next.
- Pushes are worth less the faster you are, and rock costs you. A simulated
  player who does nothing gets about a third of the way to the ground. Tireless
  bots reach LZ from the weakest origin in roughly 5 to 20% of runs, depending
  on skill (40 runs each), and from the strongest in about 80%. People will do worse; the bots never miss a cue.
- The ozone task is now a ring to thread. LZ only names the Oh-My-God particle
  if you are one.

**Faster and slower.** Red used to mean you, balloons and sprites as well as
danger. Now teal ▲ only ever means faster and red ▼ only ever means slower, in
the world and on the display. In the world the shape says it as well. Every layer has at
least two things that slow you, and the ions always show a safe way past. Tests
hold both promises.

**Teaching.** The physics is told in single sentences when it is relevant, never
two at once and not repeated for a few runs. Boosts are invented, and the
physics page says so.

**Lessons.** The first five runs end on a lesson page with a drawing that uses
the life you just lived. The first four are deliberately short: one companion, no
strays, weaker pushes. No lifetime is altered.

**Detectors.** The first visit to each ends the run on a page with a labelled
drawing and three short paragraphs. It gives a new player four clear goals.

**Sound.** Everything was raw oscillators. Now a felt piano, harp, glass, drums
and wreckage are modelled once at startup and played like samples, with strings
over them, in one shared room, through a proper mix bus. The piece is sixteen
bars that ask and answer. It starts nearly alone and moves on only when you earn it:
every run of dots is a pickup, placed so each dot arrives on a sixteenth, and the
thing it leads to lands on a beat. Hit it and that thud is the downbeat of the next
four bars, with one more part playing. Miss it and the same four bars repeat.
Fourteen sections move by fifths from D minor to D major, all pentatonic, and
parts keep joining until about the sixteenth hit. The run-ups come from 19
written shapes and their inversions, simple ones first. Below ground a steep
low-pass covers music and effects together.
Every catch is tuned to the chord. The music ducks
for hits.

**Interface.** The clock sits on the survival curve it obeys. Depth is a bare
rule. The to-do list shows each layer's items as you arrive. The death log is
one plot with no box, grid or legend: bars, the law they should follow, and
labels where the things are.

## Good to know

- Saves don't carry over. Godot kept them somewhere the browser version can't read.
- Tuning was done with bots, and sound levels were measured, not heard. Both
  deserve a human pass.
- Performance was tested on a software renderer. The game lowers its own
  resolution to hold frame rate, but it has not been run on a real phone.
