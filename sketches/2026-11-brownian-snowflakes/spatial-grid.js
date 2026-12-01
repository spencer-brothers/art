// A quick way to find particles near a point (explained in README.md)

class SpatialGrid {

  constructor(cellSize) {
    this.cellSize = cellSize;
    this.cells = new Map();   // cell key -> particles in that cell
  }

  // One number for each cell, to use as a Map key
  key(col, row) {
    return (col + 50000) * 100000 + (row + 50000);
  }

  add(particle) {
    let col = Math.floor(particle.pos.x / this.cellSize);
    let row = Math.floor(particle.pos.y / this.cellSize);
    let k = this.key(col, row);
    if (!this.cells.has(k)) this.cells.set(k, []);
    this.cells.get(k).push(particle);
  }

  // The closest particle within maxDist of pos, or null (maxDist can't exceed cellSize)
  closest(pos, maxDist) {
    let col = Math.floor(pos.x / this.cellSize);
    let row = Math.floor(pos.y / this.cellSize);
    let best = null;
    let bestDistSq = maxDist * maxDist;   // squared, to skip a slow square root

    for (let c = col - 1; c <= col + 1; c++) {
      for (let r = row - 1; r <= row + 1; r++) {
        let cell = this.cells.get(this.key(c, r));
        if (!cell) continue;
        for (let p of cell) {
          let dx = p.pos.x - pos.x;
          let dy = p.pos.y - pos.y;
          let dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            best = p;
            bestDistSq = dSq;
          }
        }
      }
    }
    return best;
  }
}
