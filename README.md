<p align="center">
  <img src="docs/images/cover.jpg" alt="A painting of a green café called Open All Night, on a wet harbor street in the evening. The windows are lit, the sign is neon, and all of it is reflected in the road" width="800">
</p>

<h1 align="center">Open All Night</h1>

<p align="center">A painting of a café that keeps real time.<br>Nobody wrote what happens next.</p>

<p align="center"><a href="https://dills122.github.io/open-all-night/"><b>Look in from your browser</b></a></p>

It’s the view from a window across the road. If it’s ten past three in the morning, it’s ten past three in there too, and somebody’s having a coffee. The sun, the moon and the tide are where they should be. The ferry comes in twice a day.

There’s nothing to do and nothing to win. The same people come in at their own hours, and over the weeks things happen to them. You can’t skip ahead. You can come back.

| | |
| --- | --- |
| ![The café in snow, with a small snowman on the pavement and people walking past in hats](docs/images/snow.jpg) | ![The café on a foggy summer night with a glow around the streetlight and two empty tables outside](docs/images/fog.jpg) |
| **It has weather.** Snow, fog, a heat wave, and one power cut a year. | **It’s there at 3 a.m.** That’s when it’s best. |
| ![Looking in through the glass at people drinking tea and knitting under red lamps](docs/images/inside.jpg) | ![A chalkboard that says Gravy the cat has had her breakfast and she’ll say she hasn’t. The cat is sitting next to it](docs/images/cat.jpg) |
| **Look closer.** Scroll or pinch. The regulars have regular seats. | **Read the board.** It’s where the news is. |

## How the town makes itself up

The first time you look in, a town gets made for you: a name, and a seed that nobody else has. The seed decides who lives there, what happens to them, and what color the café is. It opens the day you arrive, it keeps the same time you do, and your browser remembers which one is yours. From there it goes one day at a time:

- **Habits.** Everybody has a time, a seat, an order, and days when they don’t come.
- **Patterns.** There are a couple of dozen small stories, each only an outline: two people who keep missing each other by ten minutes, somebody writing a novel at 2 a.m., a leak, a feud, a stray. The town decides which ones start, who they happen to, how long they take, and how they turn out.
- **Memory.** What happened stays happened. Couples start coming in together. A child gets tall enough to see over the counter, and one day asks for a job. The front stays the color it was painted. A year later, somebody mentions it.

When it can, your browser saves the story so far and 32 days of the café’s books. That way the town can pick up where it left off. If you look up an older receipt, or the browser couldn’t save anything, the café works it out again from the seed and the clock.

Click the light in the corner, then **Towns**, to get a link to your town. Send it to somebody and they’ll find the same people, the same news and the same song on the radio, which the radio also made up. Keep the link somewhere safe and you can get back even if you clear your browser.

There are shared towns too. Type any name under **Towns**, and everybody else who types it gets the same café, on London time, down to the same cup going down on the same table. The first one was Kittisea.

## Look in

**[It’s open now](https://dills122.github.io/open-all-night/)**, nothing to install. It’s about a 3 MB download, and it’s made for computers and phones. Turn the sound on if you can.

To run it yourself, you need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. To get the whole thing as one HTML file you can double-click, run `npm run build` and open `dist/index.html`. `npm run check` builds it and runs the tests.

| | |
| --- | --- |
| Look closer, look around | Scroll or pinch, drag, double-click, or + − and the arrow keys |
| Sound (the sliders are in the top right corner) | M |
| Your lamp (somebody might wave) | L |
| Today’s receipts | R |
| What is this? | I |

Press **M** to listen from across the road. The two sliders remember how much radio and street sound you like. The piano slows down at night. The voices behind the glass follow the number of people seated inside. Listen for [a customer at the door](http://localhost:5173/?town=Kittisea&at=2027-03-24T08:11:42Z) or [a bus going by](http://localhost:5173/?town=Kittisea&at=2027-03-24T08:24:30Z).

With headphones on, zoom in and follow the walker along the windows. As you pan, the latch and footsteps move more than the sound of the room. On [a rainy morning](http://localhost:5173/?town=Kittisea&at=2027-03-06T09:00:00Z), listen for drops on the sill and the rain blowing across the street.

To compare the brushwork on a moving scene, open [the local painting with the switch visible](http://localhost:5173/?compare). Choose **Midpoint** (1), **Layered** (2) or **Combined** (3). All three use the same town, clock and camera. The buttons fade away while you watch. The difference is clearest in daylight.

Combined opens by default. Add `?compare` to show the switch, or start with `?compare&paint=midpoint` or `?compare&paint=layered`. The choice lasts for the current page and leaves saved towns alone.

Midpoint steadies bright dabs in daylight by looking up the same spot in the previous painting, before rain, steam and halos go on. It adjusts brightness for one frame. Changing towns, jumping in time, resizing or switching finishes clears that history.

Combined keeps Midpoint’s broad strokes and uses a gentler response to light on the fine strokes. It skips the previous frame’s brightness adjustment around walkers and the places they just left. In daylight it also limits how much light a brush can carry across the edges of a person in front of the shop. [Watch a walker cross the windows at breakfast](http://localhost:5173/?compare&town=Kittisea&at=2027-03-24T08:11:36Z) and switch finishes as they pass.

There’s a back door for whoever’s looking after the place: add `#at=2027-06-18T15:30Z` or `#town=Kittisea` to the address.

## How it is made

[Ordinary Hours v1.0.0-rc.1](https://www.npmjs.com/package/ordinary-hours/v/1.0.0-rc.1), formerly Living Timeline, runs in the browser. `createHistory` advances the town one day at a time and saves a checkpoint in IndexedDB. `createWorld` works out which people and cups are in view at a given moment. If the story rules or saved data change incompatibly, bump `revision` in `src/town.js` so old saves are rebuilt from the seed.

The café day starts at 5 a.m. Seating follows the date on the receipt, including when you rewind or rebuild a town from a shared link. Keep both dates fixed in `src/seating.js` so earlier mornings stay the same.

- Through 31 December 2026, the café uses its original seating rules.
- From 1 January 2027, regulars who miss out in the 7 a.m. rush can get a second sitting before walk-ins take the remaining chairs.
- From 1 February 2027, the café also tries to fit in the breakfast walk-ins that the second sitting displaced. It keeps the first round of regular bookings fixed. It can move second sittings and change walk-ins’ chairs before 11 a.m., but only if everyone who already had a seat still gets in and at least one more party fits. Otherwise it keeps the January plan.

From 2 January 2027 the staff also take their time between the counter and the tables. When a cup is poured decides what the receipt says, so that date (`EASY` in `src/plan.js`) has to stay fixed too.

When a young regular joins the evening staff, their earlier walks keep their childhood pace. The café remembers which visitors were children for each day in memory and uses the shift records and story log to recover that information from existing saves.

| | |
|---|---|
| `src/town.js` | The town: habits, stories, memory, one day at a time |
| `src/mine.js` | Makes you a town of your own the first time you look in |
| `src/patterns.js`, `src/words.js`, `src/chalk.js` | The story outlines, and what goes on the board |
| `src/plan.js` | Turns a day into footsteps: who sits where, who’s carrying the tea, when the bus goes by |
| `src/almanac.js`, `src/heavens.js` | The calendar, the sun, the moon, the tide and the weather |
| `src/paint.js` | The brush. It looks at a plain 3D scene and paints it again, up to 190,000 strokes at a time, with small strokes only where something’s worth looking at |
| `src/ready.js` | Behind the curtain: gets the graphics card ready for everything it will have to draw, a little at a time, so that the browser never stands still |
| `src/place.js`, `src/folk.js`, `src/things.js` | The street, the people, and everything they pick up |
| `src/room.js` | Room on the pavement: nobody walks through the tables, the tree or anybody else |
| `src/cat.js` | Where the cat sits, and every step she takes to get there |
| `src/opening.js`, `src/brush.js`, `src/painter.js` | The first few seconds. The painting gets painted in front of you the first time, and comes out of a blur after that |
| `src/radio.js` | A small composer: a set of chords, a two-bar idea, and somewhere to take it |
| `src/sound.js` | The room behind the glass, and the harbor in front of it |
| `src/street.js` | Footsteps, passing traffic and the number of diners in the room |

`tools/still.mjs` takes a picture of any moment. `tools/flicker.mjs` looks for anything that flashes, and `tools/start.mjs` does the same for the first few seconds after the page opens. `tools/listen.mjs` records any moment to a sound file. `tools/towns.mjs` runs a few hundred towns to see whose first year is the liveliest.

With Playwright and Chromium installed, run `node tools/listen.mjs --check` for offline checks of the radio, street, silence and headroom. To hear the same 16 seconds with and without music, run the following command. The `scene` option follows the actual café door and fireworks. The two `mix` values are music and effects, each from 0 to 1.

```bash
node tools/listen.mjs /tmp/cafe 16 \
  'walk=2027-03-24T08:11:44Z{"scene":true}' \
  'street=2027-03-24T08:11:44Z{"scene":true,"mix":[0,0.7]}'
```

After `npm run build`, run `node tools/paint-check.mjs` with Playwright and its Chromium browser installed. For a shared install, set `PLAYWRIGHT_PATH` to the absolute path of the Playwright package. Pass an older `index.html` as the first argument to compare a previous build.

The check follows the same points in the painting during pans and zooms, then counts brightness jumps that reverse on the next frame. The camera tests freeze the clock so moving people and weather cannot skew the result. Separate tests move only the sunlight or vary cloud cover over a frozen breakfast scene. The walker tests compare the same instant with and without the previous frame’s light to catch bright trails, then count flashes on either side of a pedestrian crossing the shopfront.

## Credits

- The instruments are [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, recorded by real players and given away (CC0).
- The talk in the café was made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open speech model by hexgrad (Apache 2.0), then blurred until there weren’t any words left in it.
- [three.js](https://threejs.org) does the 3D ([MIT](licenses/three-mit.txt)).
- [Ordinary Hours](https://github.com/dills122/ordinary-hours) keeps time for the café ([MIT](licenses/ordinary-hours-mit.txt)).
- Cormorant Garamond, Caveat and VT323 are used under the SIL Open Font License. The texts are in [`licenses/`](licenses).
- “Silent Night,” “The First Noel” and “Auld Lang Syne” belong to everybody.
- From the same place: [The Other Left](https://github.com/dills122/the-other-left), [Take It From the End](https://github.com/dills122/take-it-from-the-end), [Boxing Day Game Jam](https://github.com/dills122/boxing-day-game-jam), [Lunch Break Jam](https://github.com/dills122/lunch-break-jam) and [May I Be Excused?](https://github.com/dills122/may-i-be-excused).

## License

The code is [MIT](LICENSE). The art, the writing, the music and the characters are not: see the [art license](ART_LICENSE.md). The instruments, the engine and the fonts keep their own licenses, listed above.
