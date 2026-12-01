// Coding Challenge 127: Brownian Motion Snowflake
// Daniel Shiffman
// https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html
// https://youtu.be/XUA8UREROYE

// How many snowflakes fit along the canvas's shorter side: columns
// across the width if it's a tall canvas, rows down the height if it's
// a wide one. The grid then keeps going to fill the longer side.
const GRID_COUNT = 6;

// Particle radius as a fraction of the snowflake's radius (the particle
// scale, s). Because it's a fraction, snowflakes keep the same look and detail
// when GRID_COUNT changes. Set on the same log scale as the analysis page,
// -log10(s): each snowflake gets a value between SCALE_LOG_MIN and
// SCALE_LOG_MAX from Perlin noise at its grid column and row, so neighboring
// snowflakes are similar and the pattern lines up with the grid (it doesn't
// change over time or with the window size). Higher values = smaller
// particles, more detail. 1.33 is s = 0.047 and 1.56 is s = 0.028.
// SCALE_NOISE_SCALE sets how quickly it changes from one snowflake to the
// next: smaller means bigger, smoother patches.
const SCALE_LOG_MIN = 1.33;
const SCALE_LOG_MAX = 1.56;
const SCALE_NOISE_SCALE = 0.35;

// How far particles jiggle sideways each step, in particle radii
// (the original was 1.5). The same for every snowflake.
const JITTER = 1.83;

// Growth speed: each frame, every snowflake has a GROW_CHANCE chance of
// adding a particle (0.1 = 10%, so on average 10x slower than every frame).
// Snowflakes grow at different moments, and the sketch still draws at full
// speed, so later animation stays smooth.
const GROW_CHANCE = 0.1;

// Sway: each snowflake drifts gently around its spot, following Perlin noise
// that moves over time. The noise is read at the snowflake's grid position,
// so neighbors sway together, like a breeze moving across the grid.
const SWAY = 0.08;          // how far, as a fraction of the snowflake's radius
const SWAY_SPEED = 0.004;   // how fast the sway changes, per frame
const SWAY_SPREAD = 0.3;    // how differently neighbors sway (smaller = more in step)

// Colors (hex codes, like in CSS)
const BACKGROUND = '#ECE4D4';   // linen / oat

// Each color has a weight: how many "tickets" it gets in the random draw.
// A color with weight 3 is picked three times as often as one with weight 1.
const PALETTE = [
  { color: '#94A27F', weight: 2 },   // dusty sage  (20%)
  { color: '#71815B', weight: 2 },   // moss        (20%)
  { color: '#52603F', weight: 2 },   // deep moss   (20%)
  { color: '#9B3A2C', weight: 3 },   // brick red   (30%)
  { color: '#1C1B19', weight: 1 },   // black       (10%)
];

// Pick a random color from PALETTE, using the weights
function pickColor() {
  let total = 0;
  for (let p of PALETTE) total += p.weight;

  let ticket = random(total);
  for (let p of PALETTE) {
    if (ticket < p.weight) return p.color;
    ticket -= p.weight;
  }
  return PALETTE[0].color;   // only reached if there's a rounding hiccup
}

let snowflakes = [];

function setup() {
  createCanvas(windowWidth, windowHeight);

  // Isometric (hexagonal) grid: every other row shifts right by half a
  // space, and rows sit closer together (sqrt(3)/2 of the spacing), so
  // each snowflake is the same distance from all six of its neighbors.
  let rowRatio = sqrt(3) / 2;
  let spacing, rowGap;
  if (width <= height) {
    // Tall (or square) canvas: fit GRID_COUNT columns across the width
    spacing = width / GRID_COUNT;
    rowGap = spacing * rowRatio;
  } else {
    // Wide canvas: fit GRID_COUNT rows down the height
    rowGap = height / GRID_COUNT;
    spacing = rowGap / rowRatio;
  }

  // Make each snowflake a bit smaller than the spacing so they don't touch
  let radius = spacing * 0.45;

  // Start one row and one column off the canvas and keep going until we're
  // past the far edges. Snowflakes along the edges get cut off, so the
  // pattern looks like it keeps going forever.
  for (let row = -1; row * rowGap - radius < height; row++) {
    let y = row * rowGap;   // row 0 sits right on the top edge
    let shift = (abs(row) % 2 == 1) ? spacing / 2 : 0;   // odd rows shift right

    for (let col = -1; col * spacing - radius < width; col++) {
      let x = col * spacing + spacing / 2 + shift;

      // Skip snowflakes that would be completely off the canvas
      if (x + radius < 0 || x - radius > width) continue;
      if (y + radius < 0 || y - radius > height) continue;

      // Particle scale from static Perlin noise at this snowflake's grid
      // position. p5's noise mostly stays between 0.3 and 0.7, so that band
      // is stretched to cover the whole range.
      let n = noise(col * SCALE_NOISE_SCALE, row * SCALE_NOISE_SCALE);
      let t = constrain(map(n, 0.3, 0.7, 0, 1), 0, 1);
      let particleScale = pow(10, -lerp(SCALE_LOG_MIN, SCALE_LOG_MAX, t));   // s = 10^-(log value)

      let s = new Snowflake(x, y, radius, pickColor(), particleScale, JITTER);
      s.col = col;   // grid position, for the sway noise
      s.row = row;
      snowflakes.push(s);
    }
  }
}

function draw() {
  background(BACKGROUND);

  let t = frameCount * SWAY_SPEED;
  for (let s of snowflakes) {
    if (random() < GROW_CHANCE) s.update();   // about 10% of snowflakes grow each frame

    // Sway: two noise values (x and y, read far apart so they move
    // independently) turned into an offset of up to SWAY x radius
    let nx = noise(s.col * SWAY_SPREAD, s.row * SWAY_SPREAD, t);
    let ny = noise(s.col * SWAY_SPREAD + 500, s.row * SWAY_SPREAD + 500, t);
    let reach = SWAY * s.radius;
    s.show((nx - 0.5) * 2 * reach, (ny - 0.5) * 2 * reach);
  }
  // (The sketch keeps drawing after growth finishes, so the sway continues.)
}
