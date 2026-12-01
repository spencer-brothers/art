// Coding Challenge 127: Brownian Motion Snowflake
// Daniel Shiffman
// https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html
// https://youtu.be/XUA8UREROYE

// How many snowflakes fit along the canvas's shorter side: columns
// across the width if it's a tall canvas, rows down the height if it's
// a wide one. The grid then keeps going to fill the longer side.
const GRID_COUNT = 9;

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

// How full the grid is: the chance that each grid spot gets a snowflake
// The other spots stay empty.
const SNOWFLAKE_CHANCE = 0.35;

// How much a spot's neighbors change that chance: less likely when there are
// more snowflakes around it than expected, more likely when there are fewer.
// 0 = neighbors don't matter; higher = more evenly spread out.
const CROWDING = 0.3;

// Growth speed: each frame, every snowflake has a GROW_CHANCE chance of
// adding a particle (0.025 = 2.5%, so on average 40x slower than every frame).
// Snowflakes grow at different moments, and the sketch still draws at full
// speed, so later animation stays smooth.
const GROW_CHANCE = 0.025;

// Sway: each snowflake drifts gently around its spot, following Perlin noise
// that moves over time. The noise is read at the snowflake's grid position,
// so neighbors sway together, like a breeze moving across the grid.
const SWAY = 1.2;          // how far, as a fraction of the snowflake's radius
const SWAY_SPEED = 0.004;   // how fast the sway changes, per frame
const SWAY_SPREAD = 0.3;    // how differently neighbors sway (smaller = more in step)

// Drift: every snowflake moves along the canvas's diagonal, whether or not it's
// done growing, so a point that starts in the top-left corner ends up exactly in
// the bottom-right corner, whatever the canvas's size or shape.
const DRIFT_SPEED = 0.42;   // pixels per frame, along the diagonal (0 or more)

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
let spots = new Map();      // every grid spot decided so far: true = snowflake, false = empty

let spacing, rowGap;        // distance between columns and between rows
let radius;                 // size of each snowflake
let extent;                 // farthest a snowflake can reach from its spot
let driftX = 0, driftY = 0; // how far the whole grid has moved
let firstRow, lastRow;      // the rows and columns that exist right now
let firstCol, lastCol;      // (numbers go negative as new ones are added)

// Perlin noise mirrors itself below 0, and row and column numbers go negative,
// so noise is read this far from 0 to keep the pattern from repeating backward
const NOISE_OFFSET = 2000;

function setup() {
  createCanvas(windowWidth, windowHeight);

  // Isometric (hexagonal) grid: every other row shifts right by half a
  // space, and rows sit closer together (sqrt(3)/2 of the spacing), so
  // each snowflake is the same distance from all six of its neighbors.
  let rowRatio = sqrt(3) / 2;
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
  radius = spacing * 0.45;

  // Its radius, plus the sway, plus a little for the width of a particle
  extent = radius * (1 + SWAY + 2 * pow(10, -SCALE_LOG_MIN));

  // Start one row and one column off the canvas and keep going until we're
  // past the far edges
  firstRow = -1;
  firstCol = -1;
  lastRow = ceil((height + extent) / rowGap);
  lastCol = ceil((width + extent) / spacing);
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) addSnowflake(col, row);
  }
}

// Where a grid spot is on the canvas right now
function spotX(col, row) {
  let shift = (abs(row) % 2 == 1) ? spacing / 2 : 0;   // odd rows shift right
  return col * spacing + spacing / 2 + shift + driftX;
}

function spotY(row) {
  return row * rowGap + driftY;   // row 0 starts right on the top edge
}

// A grid spot's name in the spots map
function spotKey(col, row) {
  return col + ',' + row;
}

// The chance of a snowflake at a grid spot, based on its six neighbors. Only
// the ones already decided count. For example, with 4 decided neighbors and a
// SNOWFLAKE_CHANCE of 0.5, we'd expect 2 snowflakes among them; having more
// than that lowers the chance, and having fewer raises it.
function spotChance(col, row) {
  // Odd rows are shifted right, so which columns touch depends on the row
  let left = (abs(row) % 2 == 1) ? col : col - 1;
  let neighbors = [
    [col - 1, row], [col + 1, row],
    [left, row - 1], [left + 1, row - 1],
    [left, row + 1], [left + 1, row + 1],
  ];

  let decided = 0, filled = 0;
  for (let [c, r] of neighbors) {
    let spot = spots.get(spotKey(c, r));
    if (spot === undefined) continue;   // not decided yet
    decided++;
    if (spot) filled++;
  }

  let expected = decided * SNOWFLAKE_CHANCE;
  return constrain(SNOWFLAKE_CHANCE + CROWDING * (expected - filled), 0, 1);
}

// Maybe create a snowflake at a grid spot
function addSnowflake(col, row) {
  let filled = random() < spotChance(col, row);
  spots.set(spotKey(col, row), filled);
  if (!filled) return;   // leave this spot empty

  // Particle scale from static Perlin noise at this snowflake's grid
  // position. p5's noise mostly stays between 0.3 and 0.7, so that band
  // is stretched to cover the whole range.
  let n = noise(col * SCALE_NOISE_SCALE + NOISE_OFFSET, row * SCALE_NOISE_SCALE + NOISE_OFFSET);
  let t = constrain(map(n, 0.3, 0.7, 0, 1), 0, 1);
  let particleScale = pow(10, -lerp(SCALE_LOG_MIN, SCALE_LOG_MAX, t));   // s = 10^-(log value)

  let s = new Snowflake(spotX(col, row), spotY(row), radius, pickColor(), particleScale, JITTER);
  s.col = col;   // grid position, for the drift and the sway noise
  s.row = row;
  snowflakes.push(s);
}

// Keep the grid going forever: as soon as the first row or column starts to
// enter the canvas, add another one behind it, and once the last row or column
// is completely off the canvas, remove it
function refreshGrid() {
  while (spotY(firstRow) + extent > 0) {
    firstRow--;
    for (let col = firstCol; col <= lastCol; col++) addSnowflake(col, firstRow);
  }

  // Odd rows are shifted right, so they're the first to enter (row 1 is odd)
  while (spotX(firstCol, 1) + extent > 0) {
    firstCol--;
    for (let row = firstRow; row <= lastRow; row++) addSnowflake(firstCol, row);
  }

  while (spotY(lastRow) - extent > height) {
    snowflakes = snowflakes.filter(s => s.row != lastRow);
    for (let col = firstCol; col <= lastCol; col++) spots.delete(spotKey(col, lastRow));
    lastRow--;
  }

  // Even rows aren't shifted, so they're the last to leave (row 0 is even)
  while (spotX(lastCol, 0) - extent > width) {
    snowflakes = snowflakes.filter(s => s.col != lastCol);
    for (let row = firstRow; row <= lastRow; row++) spots.delete(spotKey(lastCol, row));
    lastCol--;
  }
}

function draw() {
  background(BACKGROUND);

  // Drift from the top-left corner toward the bottom-right corner: across and
  // down in the same proportion as the canvas's width and height
  let diagonal = sqrt(width * width + height * height);
  driftX += DRIFT_SPEED * width / diagonal;
  driftY += DRIFT_SPEED * height / diagonal;
  refreshGrid();

  let t = frameCount * SWAY_SPEED;
  for (let s of snowflakes) {
    if (random() < GROW_CHANCE) s.update();   // only some snowflakes grow each frame

    // Move with the grid, whether or not it's done growing
    s.x = spotX(s.col, s.row);
    s.y = spotY(s.row);

    // Completely off the canvas right now: no need to draw it
    if (s.x + extent < 0 || s.x - extent > width) continue;
    if (s.y + extent < 0 || s.y - extent > height) continue;

    // Sway: two noise values (x and y, read far apart so they move
    // independently) turned into an offset of up to SWAY x radius
    let nx = noise(s.col * SWAY_SPREAD + NOISE_OFFSET, s.row * SWAY_SPREAD + NOISE_OFFSET, t);
    let ny = noise(s.col * SWAY_SPREAD + NOISE_OFFSET + 500, s.row * SWAY_SPREAD + NOISE_OFFSET + 500, t);
    let reach = SWAY * s.radius;
    s.show((nx - 0.5) * 2 * reach, (ny - 0.5) * 2 * reach);
  }
  // (The sketch keeps drawing after growth finishes, so the drift
  // and sway continue.)
}
