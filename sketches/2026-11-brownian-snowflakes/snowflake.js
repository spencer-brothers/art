// Snowflake class, adapted from:
// Coding Challenge 127: Brownian Motion Snowflake
// Daniel Shiffman
// https://thecodingtrain.com/CodingChallenges/127-brownian-snowflake.html

class Snowflake {

  // x, y: center; radius: maximum size; col: color
  constructor(x, y, radius, col, particleScale, jitter) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.particleR = radius * particleScale;
    this.jitter = jitter;
    this.color = col;
    this.particles = [];   // stuck particles, for drawing
    this.grid = new SpatialGrid(this.particleR * 2);   // the same particles, for fast lookups
    this.current = new Particle(this.radius, 0, this.particleR, this.jitter);
    this.done = false;

    // Fading in (off unless the sketch sets these)
    this.age = 0;            // frames since it was created
    this.fadeFrames = 0;     // how long a new particle takes to fade in
    this.fadeFrom = null;    // color it fades in from

    // Stats for the analysis page
    this.updates = 0;   // times update() ran
    this.steps = 0;     // wandering steps by all particles
    this.dropped = 0;   // particles with no free spot
  }

  // Let the current particle wander until it sticks, then start a new one
  update() {
    if (this.done) return;
    this.updates++;

    let count = 0;
    while (!this.current.finished() && !this.current.intersects(this.grid)) {
      this.current.update();
      count++;
    }
    this.steps += count;

    // A particle that can't move means there's no room left
    if (count == 0) {
      this.done = true;
      return;
    }

    let hit = this.current.intersects(this.grid);
    if (hit) {
      if (this.current.snapTo(hit, this.grid)) {
        this.addParticle(this.current);
      } else {
        this.dropped++;
      }
    } else {
      // The first particle goes exactly at the center
      this.current.pos.set(0, 0);
      this.addParticle(this.current);
    }

    this.current = new Particle(this.radius, 0, this.particleR, this.jitter);
  }

  addParticle(p) {
    p.born = this.age;
    this.particles.push(p);
    this.grid.add(p);
  }

  // How far a particle has faded in, from 0 (background color) to 1 (snowflake color)
  fade(p) {
    if (this.fadeFrames == 0) return 1;
    return constrain((this.age - p.born) / this.fadeFrames, 0, 1);
  }

  // Draw the whole snowflake, offset by dx, dy
  show(dx = 0, dy = 0) {
    this.showFading(dx, dy);
    this.showSolid(dx, dy);
  }

  // Draw the particles still fading in, newest first so they don't cover older ones
  showFading(dx = 0, dy = 0) {
    let fading = [];
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let amount = this.fade(this.particles[i]);
      if (amount == 1) break;   // everything before this one is older
      let col = lerpColor(color(this.fadeFrom), color(this.color), amount);
      fading.push({ particle: this.particles[i], col: col });
    }
    for (let f of fading) this.showCopies(dx, dy, () => f.particle.show(f.col));
  }

  // Draw the particles that have finished fading in
  showSolid(dx = 0, dy = 0) {
    this.showCopies(dx, dy, () => {
      for (let p of this.particles) {
        if (this.fade(p) < 1) break;   // everything after this one is newer
        p.show(this.color);
      }
    });
  }

  // Draw something 12 times (6 rotations, mirrored), offset by dx, dy
  showCopies(dx, dy, drawSlice) {
    push();
    translate(this.x + dx, this.y + dy);
    rotate(PI / 6);

    for (let i = 0; i < 6; i++) {
      rotate(PI / 3);
      drawSlice();

      push();
      scale(1, -1);
      drawSlice();
      pop();
    }

    pop();
  }
}
