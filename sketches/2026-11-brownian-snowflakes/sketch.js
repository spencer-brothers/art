// Based on Daniel Shiffman's sketch,
// Coding Challenge 127: Brownian Motion Snowflake
// https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html
// https://youtu.be/XUA8UREROYE
// The settings are explained in README.md.

// Grid
const GRID_COUNT = 9;             // snowflakes along the canvas's shorter side

// Snowflake shape
const SCALE_LOG_MIN = 1.33;       // chunkiest particle scale, as -log10(s)
const SCALE_LOG_MAX = 1.56;       // finest particle scale, as -log10(s)
const SCALE_NOISE_SCALE = 0.35;   // smaller = bigger patches of similar snowflakes
const JITTER = 1.83;              // sideways jiggle per step, in particle radii

// How many, and how fast they grow
const SNOWFLAKE_CHANCE = 0.35;    // chance that a grid spot gets a snowflake
const CROWDING = 0.3;             // how much neighbors change that chance (0 = not at all)
const GROW_CHANCE = 0.02;         // chance per frame that a snowflake adds a particle
const GROW_VARIATION = 0.4;       // slower by this much at the top left, faster at the bottom right
const FADE_PARTICLES = 0.25;         // fade-in time, as the average time to add this many particles

// Movement
const SWAY = 1.5;                   // farthest sway, in snowflake radii
const SWAY_SPEED = 0.002;        // how fast the sway changes, per frame
const SWAY_SPREAD = 0.2;         // smaller = neighbors sway more in step
const DRIFT_SPEED = 0.65;         // pixels per frame along the diagonal (0 or more)

// Colors
const BACKGROUND_TOP = '#2C5594';     // deep, slightly muted blue, with a hint of purple
const BACKGROUND_BOTTOM = '#243B6E';  // the same blue, darker and a touch warmer
const PALETTE = [   // higher weight = more common
  { color: '#FBF6E9', weight: 1 },   // very light cream
  { color: '#F2F2EC', weight: 1 },   // cream, barely cooled
  { color: '#EAEEEE', weight: 1 },   // soft white
  { color: '#E2EBF0', weight: 1 },   // blue-tinted white
  { color: '#D9E7F3', weight: 1 },   // very light blue
];

// Recording (press V): a 1080 x 1920 vertical video, for stories
const RECORD_WIDTH = 1080;        // in pixels (must be even)
const RECORD_HEIGHT = 1920;       // in pixels (must be even)
const RECORD_SECONDS = 20;        // length of the video
const RECORD_FPS = 30;            // frames per second (60 must divide evenly by it)
const RECORD_BITRATE = 12000000;  // quality, in bits per second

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
let driftX, driftY;         // how far the whole grid has moved
let frame;                  // frames since the grid was built
let firstRow, lastRow;      // the rows and columns that exist right now
let firstCol, lastCol;      // (numbers go negative as new ones are added)

const NOISE_OFFSET = 2000;  // p5's noise mirrors below 0, so read it far from there

function setup() {
  createCanvas(windowWidth, windowHeight);
  buildGrid();
}

// Start a new grid that fits the canvas
function buildGrid() {
  snowflakes = [];
  spots = new Map();
  driftX = 0;
  driftY = 0;
  frame = 0;

  // Honeycomb grid: rows are closer together than columns
  let rowRatio = sqrt(3) / 2;
  if (width <= height) {
    // Tall canvas: fit GRID_COUNT columns across
    spacing = width / GRID_COUNT;
    rowGap = spacing * rowRatio;
  } else {
    // Wide canvas: fit GRID_COUNT rows down
    rowGap = height / GRID_COUNT;
    spacing = rowGap / rowRatio;
  }

  radius = spacing * 0.45;

  // Radius, plus sway, plus the width of a particle
  extent = radius * (1 + SWAY + 2 * pow(10, -SCALE_LOG_MIN));

  // Fill the canvas, starting one row and one column outside it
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

// Chance of a snowflake at a grid spot: lower if it has more neighbors than expected
function spotChance(col, row) {
  // Which columns touch depends on whether this row is shifted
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

  // Particle scale from noise (mostly 0.3 to 0.7, stretched to the full range)
  let n = noise(col * SCALE_NOISE_SCALE + NOISE_OFFSET, row * SCALE_NOISE_SCALE + NOISE_OFFSET);
  let t = constrain(map(n, 0.3, 0.7, 0, 1), 0, 1);
  let particleScale = pow(10, -lerp(SCALE_LOG_MIN, SCALE_LOG_MAX, t));   // s = 10^-(log value)

  let s = new Snowflake(spotX(col, row), spotY(row), radius, pickColor(), particleScale, JITTER);
  s.col = col;
  s.row = row;
  s.fadeFrames = FADE_PARTICLES / GROW_CHANCE;
  snowflakes.push(s);
}

// Chance that a snowflake at (x, y) grows this frame (the canvas averages GROW_CHANCE)
function growChance(x, y) {
  let across = constrain((x / width + y / height) / 2, 0, 1);   // 0 = top left, 1 = bottom right
  return GROW_CHANCE * (1 + GROW_VARIATION * (2 * across - 1));
}

// Add rows and columns before they enter the canvas, and remove them after they leave
function refreshGrid() {
  while (spotY(firstRow) + extent > 0) {
    firstRow--;
    for (let col = firstCol; col <= lastCol; col++) addSnowflake(col, firstRow);
  }

  // Odd rows enter first (row 1 is odd)
  while (spotX(firstCol, 1) + extent > 0) {
    firstCol--;
    for (let row = firstRow; row <= lastRow; row++) addSnowflake(firstCol, row);
  }

  while (spotY(lastRow) - extent > height) {
    snowflakes = snowflakes.filter(s => s.row != lastRow);
    for (let col = firstCol; col <= lastCol; col++) spots.delete(spotKey(col, lastRow));
    lastRow--;
  }

  // Even rows leave last (row 0 is even)
  while (spotX(lastCol, 0) - extent > width) {
    snowflakes = snowflakes.filter(s => s.col != lastCol);
    for (let row = firstRow; row <= lastRow; row++) spots.delete(spotKey(lastCol, row));
    lastCol--;
  }
}

function draw() {
  step();
  render();
}

// Move and grow everything by one frame
function step() {
  frame++;

  // Drift along the canvas's diagonal
  let diagonal = sqrt(width * width + height * height);
  driftX += DRIFT_SPEED * width / diagonal;
  driftY += DRIFT_SPEED * height / diagonal;
  refreshGrid();

  for (let s of snowflakes) {
    s.age++;
    s.x = spotX(s.col, s.row);
    s.y = spotY(s.row);
    if (random() < growChance(s.x, s.y)) s.update();
  }
}

// Perlin noise with only its biggest, smoothest layer (0 to 1)
function smoothNoise(x, y, z) {
  noiseDetail(1, 0.5);
  let n = 2 * noise(x, y, z);   // one layer only reaches 0.5
  noiseDetail(4, 0.5);          // p5's normal setting
  return n;
}

// Fill the canvas with the background gradient
function drawBackground() {
  let gradient = drawingContext.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, BACKGROUND_TOP);
  gradient.addColorStop(1, BACKGROUND_BOTTOM);
  drawingContext.fillStyle = gradient;
  drawingContext.fillRect(0, 0, width, height);
}

// The background's color at a height on the canvas
function backgroundAt(y) {
  return lerpColor(color(BACKGROUND_TOP), color(BACKGROUND_BOTTOM), constrain(y / height, 0, 1));
}

function render() {
  drawBackground();

  let t = frame * SWAY_SPEED;
  let visible = [];
  for (let s of snowflakes) {
    // Don't draw snowflakes that are off the canvas
    if (s.x + extent < 0 || s.x - extent > width) continue;
    if (s.y + extent < 0 || s.y - extent > height) continue;

    // Sway: x and y read different parts of the noise
    let nx = smoothNoise(s.col * SWAY_SPREAD + NOISE_OFFSET, s.row * SWAY_SPREAD + NOISE_OFFSET, t);
    let ny = smoothNoise(s.col * SWAY_SPREAD + NOISE_OFFSET + 500, s.row * SWAY_SPREAD + NOISE_OFFSET + 500, t);
    let reach = SWAY * s.radius;
    s.swayX = (nx - 0.5) * 2 * reach;
    s.swayY = (ny - 0.5) * 2 * reach;
    s.fadeFrom = backgroundAt(s.y + s.swayY);
    visible.push(s);
  }

  // Draw all the fading particles first, so they never cover finished ones
  for (let s of visible) s.showFading(s.swayX, s.swayY);
  for (let s of visible) s.showSolid(s.swayX, s.swayY);
}

// V: record a video
function keyPressed() {
  if (key.toLowerCase() == 'v' && !keyIsDown(CONTROL) && !keyIsDown(91) && !keyIsDown(93)) recordVideo();   // but not Ctrl+V or Cmd+V
}
