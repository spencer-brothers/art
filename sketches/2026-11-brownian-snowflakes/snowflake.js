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
    this.particles.push(p);
    this.grid.add(p);
  }

  // Draw the particles 12 times (6 rotations, mirrored), offset by dx, dy
  show(dx = 0, dy = 0) {
    push();
    translate(this.x + dx, this.y + dy);
    rotate(PI / 6);

    for (let i = 0; i < 6; i++) {
      rotate(PI / 3);
      this.showParticles();

      push();
      scale(1, -1);
      this.showParticles();
      pop();
    }

    pop();
  }

  showParticles() {
    for (let p of this.particles) {
      p.show(this.color);
    }
  }
}
