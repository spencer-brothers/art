// Coding Challenge 127: Brownian Motion Snowflake
// Daniel Shiffman
// https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html
// https://youtu.be/XUA8UREROYE

class Particle {

  // radius, angle: starting position; r: the particle's own radius
  constructor(radius, angle, r, jitter) {
    this.pos = p5.Vector.fromAngle(angle);
    this.pos.mult(radius);
    this.r = r;
    this.jitter = jitter;
  }

  update() {
    // Step inward and jiggle sideways, in proportion to its size
    this.pos.x -= this.r / 2;
    let side = this.jitter * this.r;
    this.pos.y += random(-side, side);

    // Stay inside the 30-degree slice
    let angle = this.pos.heading();
    angle = constrain(angle, 0, PI/6);
    let magnitude = this.pos.mag();
    this.pos = p5.Vector.fromAngle(angle);
    this.pos.setMag(magnitude);
  }

  show(col) {
    fill(col);
    noStroke();
    ellipse(this.pos.x, this.pos.y, this.r * 2);
  }

  // The closest particle this one is touching, or null
  intersects(grid) {
    return grid.closest(this.pos, this.r * 2);
  }

  // Snap to the nearest free hexagonal spot around `other` (false if there isn't one)
  snapTo(other, grid) {
    let gap = this.r * sqrt(3);   // distance between centers
    let hitAngle = atan2(this.pos.y - other.pos.y, this.pos.x - other.pos.x);

    // The 6 possible spots around `other`
    let spots = [];
    for (let k = 0; k < 6; k++) {
      let a = k * PI / 3;
      spots.push({
        pos: createVector(other.pos.x + gap * cos(a), other.pos.y + gap * sin(a)),
        off: abs(atan2(sin(a - hitAngle), cos(a - hitAngle)))   // angle from where it hit
      });
    }
    spots.sort((s1, s2) => s1.off - s2.off);

    for (let spot of spots) {
      if (inWedge(spot.pos) && !isTaken(spot.pos, grid, gap)) {
        this.pos = spot.pos;
        return true;
      }
    }
    return false;
  }

  finished() {
    return (this.pos.x < this.r / 2);
  }
}

// True if `pos` is inside the 30-degree slice (0.001 allows for rounding)
function inWedge(pos) {
  let a = pos.heading();
  return a >= -0.001 && a <= PI / 6 + 0.001;
}

// True if a particle is already sitting at `pos`
function isTaken(pos, grid, gap) {
  return grid.closest(pos, gap / 2) != null;
}
