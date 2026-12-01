import * as THREE from "three";

/**
 * Parametric generator for the IKEA Kallax drawer-organizer system.
 *
 * Dimensions were measured from the original STL pack:
 *  - The grid has rectangular cells: 34.55 mm along X, 38.5875 mm along Y.
 *    Grid bars are 2.4 mm wide (1.2 mm at the outer edge) and 2.4 mm tall.
 *  - Each container is N x M grid cells. Under every cell is a solid foot
 *    (cell minus 1.4 mm on each side, 2.6 mm tall) that drops into one grid
 *    opening, so the feet always keep the grid's cell shape and orientation.
 *  - Body: 1.2 mm outer rim at the top, 2.0 mm walls below a ledge that sits
 *    2.4 mm under the rim, floor top at z = 3.
 *  - Optional label slot: a 1.5 mm deep notch (0.8 mm into the walls) the
 *    printed labels slide into, either along the back (Y+) edge, 10 mm deep,
 *    or along the left (X-) edge, 15 mm wide.
 *
 * Naming follows the original files: "5x3" = 5 cells along X, 3 along Y.
 */

export const KALLAX_CELL_X = 34.55;
export const KALLAX_CELL_Y = 38.5875;

export type LabelSlot = "none" | "back" | "side";

export interface BoxParams {
  /** Cells along X (first number in the original file names). */
  cols: number;
  /** Cells along Y (second number in the original file names). */
  rows: number;
  /** Grid pitch along X (mm). */
  cellX: number;
  /** Grid pitch along Y (mm). */
  cellY: number;
  /** Total container height (mm). */
  height: number;
  /** Foot height (mm): how far the feet drop into the grid. */
  footHeight: number;
  /** Foot inset from each cell edge (mm). Grid half-bar 1.2 + 0.2 clearance. */
  footInset: number;
  labelSlot: LabelSlot;
  /** Add thin dividers between every cell. */
  dividers: boolean;
}

export interface GridParams {
  cols: number;
  rows: number;
  cellX: number;
  cellY: number;
  barWidth: number;
  height: number;
}

// Fixed design constants from the original model.
const RIM = 1.2; // outer wall thickness at the top rim
const WALL = 2.0; // wall thickness below the ledge
const FLOOR_TOP_ABOVE_FOOT = 0.4; // floor thickness above the feet
const LEDGE_DROP = 2.4; // ledge is this far below the rim
const LABEL_THICKNESS = 1.5; // label slot depth below the ledge
const LABEL_BACK_DEPTH = 10; // back-edge label strip depth (Y)
const LABEL_SIDE_WIDTH = 15; // side-edge label strip width (X)
const DIVIDER = 1.2;

export const DEFAULT_BOX: BoxParams = {
  cols: 3,
  rows: 5,
  cellX: KALLAX_CELL_X,
  cellY: KALLAX_CELL_Y,
  height: 32.5,
  footHeight: 2.6,
  footInset: 1.4,
  labelSlot: "back",
  dividers: false,
};

export const DEFAULT_GRID: GridParams = {
  cols: 4,
  rows: 4,
  cellX: KALLAX_CELL_X,
  cellY: KALLAX_CELL_Y,
  barWidth: 2.4,
  height: 2.4,
};

export const MAX_CELLS = 50;
const MIN_CELL = 10;
const MAX_CELL = 500;

const clamp = (v: number, lo: number, hi: number) =>
  Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : lo;
const clampInt = (v: number, lo: number, hi: number) => Math.round(clamp(v, lo, hi));

/**
 * Brings every value into a range that produces a valid, watertight model,
 * including limits that depend on other fields (e.g. the height must leave
 * room for the feet, floor, ledge and label slot).
 */
export function sanitizeBox(p: BoxParams): BoxParams {
  const cellX = clamp(p.cellX, MIN_CELL, MAX_CELL);
  const cellY = clamp(p.cellY, MIN_CELL, MAX_CELL);
  const footHeight = clamp(p.footHeight, 0.4, 20);
  const footInset = clamp(p.footInset, 0, Math.min(cellX, cellY) / 2 - 1);
  const minHeight = footHeight + FLOOR_TOP_ABOVE_FOOT + LEDGE_DROP + LABEL_THICKNESS + 1;
  return {
    cols: clampInt(p.cols, 1, MAX_CELLS),
    rows: clampInt(p.rows, 1, MAX_CELLS),
    cellX,
    cellY,
    height: clamp(p.height, minHeight, 300),
    footHeight,
    footInset,
    labelSlot: p.labelSlot,
    dividers: p.dividers,
  };
}

export function sanitizeGrid(p: GridParams): GridParams {
  const cellX = clamp(p.cellX, MIN_CELL, MAX_CELL);
  const cellY = clamp(p.cellY, MIN_CELL, MAX_CELL);
  return {
    cols: clampInt(p.cols, 1, MAX_CELLS),
    rows: clampInt(p.rows, 1, MAX_CELLS),
    cellX,
    cellY,
    barWidth: clamp(p.barWidth, 0.4, Math.min(cellX, cellY) - 1),
    height: clamp(p.height, 0.4, 50),
  };
}

export function outerDimensions(raw: BoxParams) {
  const p = sanitizeBox(raw);
  return { width: p.cols * p.cellX, depth: p.rows * p.cellY, height: p.height };
}

export function gridDimensions(raw: GridParams) {
  const p = sanitizeGrid(raw);
  return { width: p.cols * p.cellX, depth: p.rows * p.cellY, height: p.height };
}

/** A solid where every vertical line through it hits one interval [bottom, top]. */
interface ColumnSolid {
  xs: number[]; // breakpoints along X (sorted, unique)
  ys: number[]; // breakpoints along Y
  /** Returns [bottom, top] for the column at (x, y), or null if empty. */
  column: (x: number, y: number) => [number, number] | null;
}

function uniqSorted(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (out.length === 0 || v - out[out.length - 1] > 1e-6) out.push(v);
  }
  return out;
}

/**
 * Turns a column solid into a watertight triangle mesh. Vertical faces are
 * split at every Z level so neighbouring faces always share vertices
 * (no T-junctions), which keeps slicers happy.
 */
function meshColumnSolid(s: ColumnSolid): Float32Array {
  const { xs, ys } = s;
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const cols: Array<[number, number] | null> = new Array(nx * ny);
  const zSet: number[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const c = s.column((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2);
      cols[i * ny + j] = c;
      if (c) zSet.push(c[0], c[1]);
    }
  }
  const zs = uniqSorted(zSet);
  const at = (i: number, j: number) =>
    i < 0 || j < 0 || i >= nx || j >= ny ? null : cols[i * ny + j];

  const out: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    // a-b-c-d counter-clockwise when viewed from outside
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  // Emits the parts of [lo, hi] (own column) not covered by the neighbour.
  const exposed = (own: [number, number], nb: [number, number] | null) => {
    const spans: Array<[number, number]> = [];
    for (let k = 0; k < zs.length - 1; k++) {
      const z0 = zs[k];
      const z1 = zs[k + 1];
      if (z0 < own[0] - 1e-9 || z1 > own[1] + 1e-9) continue;
      if (nb && z0 >= nb[0] - 1e-9 && z1 <= nb[1] + 1e-9) continue;
      spans.push([z0, z1]);
    }
    return spans;
  };

  for (let i = 0; i < nx; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    for (let j = 0; j < ny; j++) {
      const c = at(i, j);
      if (!c) continue;
      const y0 = ys[j];
      const y1 = ys[j + 1];
      const [b, t] = c;
      // top (+Z) and bottom (-Z)
      quad([x0, y0, t], [x1, y0, t], [x1, y1, t], [x0, y1, t]);
      quad([x0, y0, b], [x0, y1, b], [x1, y1, b], [x1, y0, b]);
      // -X side
      for (const [z0, z1] of exposed(c, at(i - 1, j)))
        quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      // +X side
      for (const [z0, z1] of exposed(c, at(i + 1, j)))
        quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
      // -Y side
      for (const [z0, z1] of exposed(c, at(i, j - 1)))
        quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
      // +Y side
      for (const [z0, z1] of exposed(c, at(i, j + 1)))
        quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]);
    }
  }
  return new Float32Array(out);
}

function toGeometry(positions: Float32Array, width: number, depth: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.translate(-width / 2, -depth / 2, 0);
  g.computeVertexNormals();
  return g;
}

/** Raw triangle positions for a container (exported for testing). */
export function buildBoxPositions(raw: BoxParams): Float32Array {
  const p = sanitizeBox(raw);
  const W = p.cols * p.cellX;
  const D = p.rows * p.cellY;
  const H = p.height;
  const fh = p.footHeight;
  const fi = p.footInset;
  const floorTop = fh + FLOOR_TOP_ABOVE_FOOT;
  const ledge = H - LEDGE_DROP;
  const notch = ledge - LABEL_THICKNESS;
  // Label strip limits, kept inside the box interior so a small box never
  // gets the notch cut into its opposite or front wall.
  const backStripStart = Math.max(D - WALL - LABEL_BACK_DEPTH, WALL);
  const sideStripEnd = Math.min(WALL + LABEL_SIDE_WIDTH, W - WALL);

  const xs: number[] = [0, RIM, WALL, W - WALL, W - RIM, W];
  const ys: number[] = [0, RIM, WALL, D - WALL, D - RIM, D];
  for (let i = 0; i < p.cols; i++) xs.push(i * p.cellX + fi, (i + 1) * p.cellX - fi);
  for (let j = 0; j < p.rows; j++) ys.push(j * p.cellY + fi, (j + 1) * p.cellY - fi);
  if (p.labelSlot === "back") ys.push(backStripStart);
  if (p.labelSlot === "side") xs.push(sideStripEnd);
  if (p.dividers) {
    for (let i = 1; i < p.cols; i++) xs.push(i * p.cellX - DIVIDER / 2, i * p.cellX + DIVIDER / 2);
    for (let j = 1; j < p.rows; j++) ys.push(j * p.cellY - DIVIDER / 2, j * p.cellY + DIVIDER / 2);
  }

  const inFoot = (x: number, y: number) => {
    const lx = x - Math.floor(x / p.cellX) * p.cellX;
    const ly = y - Math.floor(y / p.cellY) * p.cellY;
    return lx > fi && lx < p.cellX - fi && ly > fi && ly < p.cellY - fi;
  };

  const top = (x: number, y: number): number => {
    const edge = Math.min(x, W - x, y, D - y);
    if (edge < RIM) return H;
    if (edge < WALL) {
      // Wall band between the rim and the inner wall face.
      if (p.labelSlot === "back") {
        const sideWall = x < WALL || x > W - WALL;
        if (sideWall && y > backStripStart && y < D - WALL) return notch;
      }
      if (p.labelSlot === "side") {
        const frontBackWall = y < WALL || y > D - WALL;
        if (frontBackWall && x > WALL && x < sideStripEnd) return notch;
      }
      return ledge;
    }
    if (p.dividers) {
      const dx = Math.abs(x - Math.round(x / p.cellX) * p.cellX);
      const dy = Math.abs(y - Math.round(y / p.cellY) * p.cellY);
      if (dx < DIVIDER / 2 || dy < DIVIDER / 2) return notch;
    }
    return floorTop;
  };

  return meshColumnSolid({
    xs: uniqSorted(xs.filter((v) => v >= 0 && v <= W)),
    ys: uniqSorted(ys.filter((v) => v >= 0 && v <= D)),
    column: (x, y) => [inFoot(x, y) ? 0 : fh, top(x, y)],
  });
}

export function buildBoxGeometry(p: BoxParams): THREE.BufferGeometry {
  const { width, depth } = outerDimensions(p);
  return toGeometry(buildBoxPositions(p), width, depth);
}

/** Raw triangle positions for a base grid (exported for testing). */
export function buildGridPositions(raw: GridParams): Float32Array {
  const p = sanitizeGrid(raw);
  const W = p.cols * p.cellX;
  const D = p.rows * p.cellY;
  const h = p.barWidth / 2;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= p.cols; i++) xs.push(i * p.cellX - h, i * p.cellX + h);
  for (let j = 0; j <= p.rows; j++) ys.push(j * p.cellY - h, j * p.cellY + h);
  const onBar = (v: number, pitch: number) =>
    Math.abs(v - Math.round(v / pitch) * pitch) < h;
  return meshColumnSolid({
    xs: uniqSorted(xs.map((v) => Math.min(Math.max(v, 0), W))),
    ys: uniqSorted(ys.map((v) => Math.min(Math.max(v, 0), D))),
    column: (x, y) => (onBar(x, p.cellX) || onBar(y, p.cellY) ? [0, p.height] : null),
  });
}

export function buildGridGeometry(p: GridParams): THREE.BufferGeometry {
  const { width, depth } = gridDimensions(p);
  return toGeometry(buildGridPositions(p), width, depth);
}
