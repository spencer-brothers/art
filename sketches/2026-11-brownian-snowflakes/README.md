# Brownian Snowflakes

- Based on: Coding Challenge 127: Brownian Motion Snowflake by Daniel Shiffman (The Coding Train), https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html
- My p5.js editor copy: https://editor.p5js.org/sabrothers01/sketches/FFaQ1wwkH

## Controls

- **V:** record a 20-second vertical video (1080 × 1920) for a story, from the first snowflakes forming, and download it as an MP4. Progress shows in the browser tab's title. Keep the tab open and in front until it's done, then move the file into the `output/` folder.

## Settings

All settings are at the top of `sketch.js`. The analysis page has its own settings and isn't affected by these.

### Grid
- **`GRID_COUNT`**: how many snowflakes fit along the canvas's shorter side: columns across the width of a tall canvas, or rows down the height of a wide one. The honeycomb grid then fills the longer side. Rows are √3/2 of the column spacing apart and odd rows shift by half a space, so every spot is the same distance from its six neighbors.

### Snowflake shape
- **`SCALE_LOG_MIN`**, **`SCALE_LOG_MAX`**: the range of particle scales. The particle scale, s, is a particle's radius as a fraction of its snowflake's radius, so snowflakes keep the same amount of detail when `GRID_COUNT` changes. It's set on the same scale as the analysis page, −log₁₀(s): higher values mean smaller particles and more detail. 1.33 is s ≈ 0.047, and 1.56 is s ≈ 0.028. Each snowflake's value comes from Perlin noise at its column and row, so it never changes and neighbors are similar.
- **`SCALE_NOISE_SCALE`**: how quickly the particle scale changes from one snowflake to the next. Smaller means bigger, smoother patches.
- **`JITTER`**: how far wandering particles jiggle sideways each step, in particle radii (the original was 1.5). Lower makes straighter, spikier arms, and higher makes fuzzier ones. The same for every snowflake.

### How many, and how fast they grow
- **`SNOWFLAKE_CHANCE`**: the chance that a grid spot gets a snowflake. The other spots stay empty.
- **`CROWDING`**: how much a spot's six neighbors change that chance. Of the neighbors already decided, the sketch compares how many are snowflakes with how many it would expect: chance = `SNOWFLAKE_CHANCE` + `CROWDING` × (expected − actual). Fewer snowflakes nearby raises the chance, and more lowers it, without changing the overall amount much. 0 means neighbors don't matter; higher spreads the snowflakes out more evenly.
- **`GROW_CHANCE`**: each frame, the chance that a snowflake adds a particle. At 0.02 (2%), snowflakes grow about 50 times slower than one particle per frame, and at different moments. It doesn't change the frame rate.
- **`GROW_VARIATION`**: how much the growth speed changes along the canvas's diagonal. At 0.4, a snowflake in the top-left corner has a chance 40% below `GROW_CHANCE` (0.6 times), one in the middle has exactly `GROW_CHANCE`, and one in the bottom-right corner has 40% above it (1.4 times). The change is even, so the average over the canvas stays at `GROW_CHANCE`. Use 0 (no change) to 1 (no growth at all in the top-left corner).
- **`FADE_PARTICLES`**: how long a new particle takes to fade from the background color to its snowflake's color, measured as the average time to add this many particles. At 0.25, with a `GROW_CHANCE` of 0.02, that's 0.25 / 0.02 = 12.5 frames, or about 0.2 seconds at 60 frames per second. 0 turns fading off.

### Movement
- **`SWAY`**: the farthest a snowflake can wander from its spot, in snowflake radii. It follows Perlin noise that changes over time, and only moves where the snowflake is drawn. The noise mostly stays near the middle of its range, so most snowflakes wander less than this. Big values let snowflakes cross each other.
- **`SWAY_SPEED`**: how fast the sway changes, per frame. Lower is slower, with the same reach.
- **`SWAY_SPREAD`**: how differently neighbors sway. Smaller moves them more in step, like air currents: at 0.06, nearby snowflakes mostly move together while distant ones go their own way. Much higher (like 0.3) and each one wobbles on its own.
- **`DRIFT_SPEED`**: how fast the whole grid slides along the canvas's diagonal, in pixels per frame, so that the top-left corner travels exactly to the bottom-right corner at any canvas size. Finished snowflakes keep moving. It can't be negative, because new rows and columns are only added at the top and left.

### Colors
- **`BACKGROUND_TOP`**, **`BACKGROUND_BOTTOM`**: the background blends smoothly from the first color at the top of the canvas to the second at the bottom.
- **`PALETTE`**: the snowflake colors. Each has a weight, which is how many "tickets" it gets in a random draw: a color with weight 3 is picked three times as often as one with weight 1.

### Recording
- **`RECORD_WIDTH`**, **`RECORD_HEIGHT`**: the video's size in pixels, both even numbers (H.264 requires it). 1080 × 1920 is the 9:16 size for stories and reels.
- **`RECORD_SECONDS`**: the video's length.
- **`RECORD_FPS`**: the video's frames per second. 60 has to divide evenly by it (like 20, 30, or 60). It doesn't change the snowflakes' speed or the live sketch.
- **`RECORD_BITRATE`**: quality, in bits per second. 12,000,000 is up to about 30 MB for 20 seconds. Lower it for smaller files.

## How it works

### Growing a snowflake (`snowflake.js`, `particle.js`)
- **One slice, drawn 12 times.** Particles only exist in a 30° slice (0 to π/6). The snowflake draws that slice 12 times, as 6 rotations that are each mirrored, which gives it its symmetry.
- **Wandering.** Each new particle starts at the snowflake's radius and takes steps: half its own radius inward, plus a random sideways jiggle of up to `JITTER` times its radius. The original used fixed steps of 1 and 3 pixels with a particle radius of 2. Scaling the steps with the particle makes the wandering look the same at any size. If a step leaves the slice, the particle is moved back to the slice's edge.
- **Snapping.** When a particle touches the snowflake, it snaps next to the closest particle it's touching. There are 6 possible spots, at multiples of 60°, with centers √3 (about 1.73) particle radii apart so the circles overlap a little. It tries the spot closest to the angle it hit from first, and skips any that are taken or outside the slice, where they'd land on a mirrored copy. Anything closer than half the spacing counts as taken. If no spot works, the particle is dropped. The very first particle goes exactly at the center, so every snowflake's hexagonal grid starts there.
- **Finishing.** When a new particle can't move at all, there's no room left and the snowflake is done. It stops growing but keeps moving with the grid.
- **What's drawn.** Only stuck particles are drawn. The next particle, waiting at its starting spot, is hidden. The sway only shifts where the snowflake is drawn, so it doesn't affect growth.
- **Fading in.** A new particle starts in the background color (the gradient's color at its snowflake's height) and blends evenly into the snowflake's color over `FADE_PARTICLES` / `GROW_CHANCE` frames. Because particles overlap, one in the background color would look like a bite out of whatever is behind it, so every snowflake's fading particles are drawn first, newest at the bottom, and the finished ones on top. Fading is off on the analysis page.
- **Stats.** Each snowflake counts its updates, total wandering steps, and dropped particles for the analysis page. The art doesn't use them.

### Finding nearby particles (`spatial-grid.js`)
Space is split into square cells, and each particle is filed in the cell it sits in. To find particles near a point, only that point's cell and the 8 cells around it are checked, instead of every particle in the snowflake. The cells are 2 particle radii wide, the farthest distance ever searched, so those 9 cells always contain everything close enough to matter. Distances are compared squared, which skips a slow square root.

### The endless grid (`sketch.js`)
- **Positions.** The sketch keeps track of how far the whole grid has drifted, and works out each snowflake's position from its row and column. Those numbers go negative as rows and columns are added.
- **Adding and removing.** As soon as the first row or column starts to enter the canvas, another is added behind it, completely out of sight. Once the last one is completely off the canvas, it's removed. A snowflake's reach includes its sway and the width of a particle. Odd rows are shifted right, so they're the first to enter from the left, and even rows are the last to leave on the right.
- **Off the canvas.** Snowflakes outside the canvas keep growing but aren't drawn.
- **Noise.** p5's noise mirrors itself below 0, so it's read 2000 units away (`NOISE_OFFSET`) to keep the negative rows and columns from repeating the pattern backward. It also mostly stays between 0.3 and 0.7, so for the particle scale that band is stretched over the whole range. The sway reads x and y from different parts of the noise so they move independently. p5 normally adds up four layers of noise, each finer than the last, and the fine ones make the snowflakes quiver, so the sway only uses the biggest layer.

### Recording (`capture.js`)
- **Frame by frame.** The video is made one frame at a time, so it plays smoothly however slowly the sketch runs. The sketch is built for 60 steps per second, so a 30 frames per second video takes 2 steps per frame and moves at the same speed. Each frame goes to the browser's built-in H.264 encoder (WebCodecs), and the mp4-muxer library packages them into an MP4. It works in browsers that can encode H.264, like recent Chrome, Edge, and Safari; otherwise the browser console says why it couldn't record.
- **Real speed.** The scene is shown at its real speed while it records, so recording takes about as long as the video, or longer if the computer can't keep up.
- **A separate scene.** Recording sets the window's scene aside, builds a new grid at the video's size, and records it from the very beginning. Afterward the window's scene goes back to where it was, even if the recording fails.

## My changes

- Updated `index.html` to use p5.js 1.11.1 (the original used 0.7.2), and removed the unused `p5.dom` and `p5.sound` add-ons.
- Moved the snowflake's growing and drawing code out of `sketch.js` into a new `Snowflake` class in `snowflake.js`, so the sketch can make more than one snowflake.
- Drew a grid of snowflakes instead of one. The canvas's shorter side fits 9 of them (set by `GRID_COUNT` in `sketch.js`), and the grid keeps going to fill the longer side.
- When a wandering particle touches the snowflake, it now snaps into place next to the particle it hit, at a multiple of 60°, with their centers √3 (about 1.73) particle radii apart, so neighboring particles overlap a little. Every particle sits on a hexagonal (isometric) grid, which gives the snowflakes a fuller, crystal-like look.
- New color palette: a light linen/oat background, with each snowflake drawn in one solid color picked at random from muted sage and moss greens (mid to dark), brick red, and black. Particles are now fully opaque with no outline.
- Gave each palette color a weight so some show up more than others: brick red is now the most common color (30%), each green is 20%, and black is the rarest (10%).
- Made the particle size a fraction of the snowflake's size, so snowflakes keep the same look and amount of detail when the grid has more or fewer of them. The particles' wandering steps scale with their size too.
- Made the snowflakes change across the grid: particles get smaller relative to their snowflake from left to right (`PARTICLE_SCALE_LEFT` and `PARTICLE_SCALE_RIGHT`), and the sideways jiggle of the wandering particles gets smaller from top to bottom (`JITTER_TOP` and `JITTER_BOTTOM`). Snowflakes go from chunky to detailed left to right, and from fuzzy to spiky top to bottom.
- Sped up growth with a spatial grid (`spatial-grid.js`): each snowflake files its particles by location, so a wandering particle only checks the particles near it instead of every particle in the snowflake. The snowflakes look the same, they just grow faster.
- Each snowflake now keeps a few stats (update count, total wandering steps, dropped particles) for the analysis page in `sketches/_2026-11-snowflake-analysis/`. The art doesn't use them.
- Arranged the snowflakes on an isometric (hexagonal) grid instead of a square one: every other row shifts over by half a space, so each snowflake sits evenly between its neighbors, like a honeycomb.
- Made the grid run past the edges of the canvas, so the snowflakes along the edges are cut off and the pattern looks like it repeats forever. The number of rows now fills the canvas automatically.
- Narrowed the settings using the analysis results: jitter is now the same for every snowflake (`JITTER` = 1.83), and the particle scale is set on the analysis page's log scale, −log₁₀(s), from 1.33 on the left to 1.56 on the right (`SCALE_LOG_LEFT`, `SCALE_LOG_RIGHT`; s ≈ 0.047 to 0.028), spaced evenly on that scale.
- Slowed growth down about 50 times (`GROW_CHANCE`): each frame, every snowflake has a 2% chance of adding a particle, so snowflakes grow at different moments instead of all together. The sketch still draws at full speed, so later animation stays smooth.
- Particle scale now comes from static Perlin noise at each snowflake's grid position, anywhere from 1.33 to 1.56 on the log scale (`SCALE_LOG_MIN`, `SCALE_LOG_MAX`, `SCALE_NOISE_SCALE`), instead of changing from left to right. It's fixed for each snowflake and lines up with the grid, so there are soft patches of chunkier and finer snowflakes. Jitter stays the same (1.83) for every snowflake.
- Added sway (`SWAY`, `SWAY_SPEED`, `SWAY_SPREAD`): each snowflake drifts gently around its spot, following Perlin noise that moves over time, read at its grid position so neighbors sway together like a breeze. Only where it's drawn moves; growth isn't affected. The sketch now keeps drawing after the snowflakes finish growing, so the sway continues.
- Hid the floating dots at the snowflakes' end points: the next particle, waiting at its starting spot, is no longer drawn.
- Added drift (`DRIFT_SPEED`): every snowflake moves continuously along the canvas's diagonal, whether or not it has finished growing, so a point that starts in the top-left corner ends up in the bottom-right corner at any canvas size.
- The drift goes on forever: as the first row or column starts to enter the canvas, a new one is added behind it, out of sight, and the last row or column is removed once it's completely off the canvas.
- Only about a third of the grid spots get a snowflake (35%), picked at random (`SNOWFLAKE_CHANCE`); the rest stay empty.
- Made the sway much wider and slower (`SWAY` = 1.5, `SWAY_SPEED` = 0.002): snowflakes can now slowly wander up to 1.5 times their radius from their spot.
- Spread the snowflakes out more evenly (`CROWDING`): a grid spot is less likely to get a snowflake when more of its six neighbors have one, and more likely when fewer do.
- Shortened the comments in the code and moved the full explanations of the settings and of how it works into this README.
- New color palette with a cool, vintage feel: a deep, slightly muted blue background with a hint of purple, with snowflakes in five even steps from very light cream to very light blue, all equally likely. Replaces the linen background and the greens, brick red, and black.
- Made the sway smoother across the grid (`SWAY_SPREAD` from 0.3 to 0.2), so nearby snowflakes move together as if carried by air currents.
- Sped up the drift by about half (`DRIFT_SPEED` from 0.42 to 0.65).
- New particles fade in from the background color instead of popping in (`FADE_PARTICLES`), so the growth looks less blocky.
- Snowflakes grow a little slower near the top left and a little faster near the bottom right (`GROW_VARIATION`), with the same average speed over the canvas.
- Added video recording (`capture.js`): press V to download a 20-second, 1080 × 1920 MP4 for a story, starting with the first snowflakes forming.
- Smoothed the sway so the snowflakes glide instead of jiggling: it only uses the biggest layer of the noise.
- Made the background a gradient, from the deep blue at the top to a slightly darker, warmer blue at the bottom (`BACKGROUND_TOP`, `BACKGROUND_BOTTOM`).

## License

My changes are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), like the rest of my code in this repo. Images and renders of this piece are all rights reserved.

The original code is from [CodingTrain/website-archive](https://github.com/CodingTrain/website-archive) and is used under the MIT License:

```
MIT License

Copyright (c) 2019 Coding Train

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Video recording uses [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) v5.2.2 by Vanilagy (MIT License), loaded from the jsDelivr CDN.
