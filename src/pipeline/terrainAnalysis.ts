/**
 * pipeline/terrainAnalysis.ts
 *
 * Real terrain analysis algorithms operating on a scalar elevation grid.
 *
 * Algorithms implemented:
 *
 * 1. SLOPE — Horn's 8-neighbour finite-difference method (1981).
 *    Considers all 8 neighbours with cardinal cells weighted 2× diagonals.
 *    Output: degrees [0, 90].
 *
 * 2. ROUGHNESS — Local standard deviation of elevation in a 3×3 neighbourhood.
 *    Output: metres. High value = rough / boulder-strewn.
 *
 * 3. CURVATURE — Second-order finite-difference profile curvature.
 *    Approximated as the Laplacian (∂²z/∂x² + ∂²z/∂y²).
 *    Positive = convex surface (ridge/peak).
 *    Negative = concave surface (crater bowl/valley).
 *    Output: 1/m × 100 (scaled for display legibility).
 *    Edge cells are set to 0 (no neighbourhood available).
 *
 * All algorithms account for the grid cell size (resolution in metres).
 */

import type { Grid, GridStats, TerrainAnalysis, TerrainMetrics } from '../types'

// ──────────────────────────────────────────────────────────
// Shared helpers
// ──────────────────────────────────────────────────────────

/** Build a Grid from a flat Float32Array with the same metadata as the source */
function makeGrid(source: Grid, values: Float32Array): Grid {
  let min = Infinity, max = -Infinity
  for (const v of values) { if (v < min) min = v; if (v > max) max = v }
  return { ...source, values, min, max }
}

/** Compute descriptive statistics including percentiles */
function computeStats(values: Float32Array): GridStats {
  const sorted = Float32Array.from(values).sort()
  const n = sorted.length
  let sum = 0
  for (const v of sorted) sum += v
  return {
    min:  sorted[0],
    max:  sorted[n - 1],
    mean: sum / n,
    p25:  sorted[Math.floor(n * 0.25)],
    p75:  sorted[Math.floor(n * 0.75)],
    p95:  sorted[Math.floor(n * 0.95)],
  }
}

/** Safe elevation lookup — returns 0 for out-of-bounds cells (edge treatment) */
function z(values: Float32Array, cols: number, r: number, c: number, rows: number): number {
  if (r < 0 || r >= rows || c < 0 || c >= cols) return 0
  return values[r * cols + c]
}

// ──────────────────────────────────────────────────────────
// 1. Slope — Horn (1981) 8-neighbour method
// ──────────────────────────────────────────────────────────

/**
 * computeSlope
 *
 * For each cell, the dz/dx and dz/dy partial derivatives are estimated using
 * Horn's weighted 3×3 kernel:
 *
 *   dz/dx = [(z_ne + 2·z_e + z_se) − (z_nw + 2·z_w + z_sw)] / (8 · cellSize)
 *   dz/dy = [(z_sw + 2·z_s + z_se) − (z_nw + 2·z_n + z_ne)] / (8 · cellSize)
 *
 * Slope (degrees) = atan(√(dzdx² + dzdy²)) · 180/π
 */
function computeSlope(source: Grid): Grid {
  const { rows, cols, values, resolution: cs } = source
  const out = new Float32Array(rows * cols)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nw = z(values, cols, r - 1, c - 1, rows)
      const n  = z(values, cols, r - 1, c,     rows)
      const ne = z(values, cols, r - 1, c + 1, rows)
      const w  = z(values, cols, r,     c - 1, rows)
      const e  = z(values, cols, r,     c + 1, rows)
      const sw = z(values, cols, r + 1, c - 1, rows)
      const s  = z(values, cols, r + 1, c,     rows)
      const se = z(values, cols, r + 1, c + 1, rows)

      const dzdx = ((ne + 2 * e + se) - (nw + 2 * w + sw)) / (8 * cs)
      const dzdy = ((sw + 2 * s + se) - (nw + 2 * n + ne)) / (8 * cs)

      out[r * cols + c] = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI)
    }
  }

  return makeGrid(source, out)
}

// ──────────────────────────────────────────────────────────
// 2. Roughness — 3×3 local standard deviation
// ──────────────────────────────────────────────────────────

/**
 * computeRoughness
 *
 * For each cell, collect all valid 3×3 neighbourhood values,
 * compute their mean, then compute the population standard deviation.
 * High σ indicates rough / irregular terrain.
 * Units: metres (same as elevation).
 */
function computeRoughness(source: Grid): Grid {
  const { rows, cols, values } = source
  const out = new Float32Array(rows * cols)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kernel: number[] = []
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr, nc = c + dc
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            kernel.push(values[nr * cols + nc])
          }
        }
      }
      const mean = kernel.reduce((a, b) => a + b, 0) / kernel.length
      const variance = kernel.reduce((a, v) => a + (v - mean) ** 2, 0) / kernel.length
      out[r * cols + c] = Math.sqrt(variance)
    }
  }

  return makeGrid(source, out)
}

// ──────────────────────────────────────────────────────────
// 3. Curvature — second-order finite differences (Laplacian)
// ──────────────────────────────────────────────────────────

/**
 * computeCurvature
 *
 * Profile curvature approximated as the discrete Laplacian:
 *   κ ≈ (z_n + z_s + z_e + z_w − 4·z) / (cellSize²)
 *
 * Scaled by 100 for display legibility (typical values otherwise near 0).
 * Edge cells (no full 4-neighbourhood) → 0.
 *
 * Positive κ = convex (rim crest)
 * Negative κ = concave (crater floor)
 */
function computeCurvature(source: Grid): Grid {
  const { rows, cols, values, resolution: cs } = source
  const out = new Float32Array(rows * cols)

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const center = values[r       * cols + c]
      const north  = values[(r - 1) * cols + c]
      const south  = values[(r + 1) * cols + c]
      const east   = values[r       * cols + (c + 1)]
      const west   = values[r       * cols + (c - 1)]

      // Laplacian scaled by 100 for display
      const laplacian = (north + south + east + west - 4 * center) / (cs * cs)
      out[r * cols + c] = laplacian * 100
    }
  }

  return makeGrid(source, out)
}

// ──────────────────────────────────────────────────────────
// Public API
// ──────────────────────────────────────────────────────────

/**
 * analyzeTerrain
 *
 * Run all terrain metric computations on the supplied elevation Grid.
 * Typically called on the super-resolved 1 m grid.
 *
 * @param grid  Elevation grid (any resolution; algorithm uses grid.resolution)
 * @returns     TerrainAnalysis with slope, roughness, curvature + statistics
 */
export function analyzeTerrain(grid: Grid): TerrainAnalysis {
  const slope     = computeSlope(grid)
  const roughness = computeRoughness(grid)
  const curvature = computeCurvature(grid)

  const metrics: TerrainMetrics = {
    slope,
    slopeStats:     computeStats(slope.values),
    roughness,
    roughnessStats: computeStats(roughness.values),
    curvature,
    curvatureStats: computeStats(curvature.values),
  }

  return {
    sourceGrid: grid,
    metrics,
    computedAt: new Date().toISOString(),
  }
}
