/**
 * data/mockRegion.ts
 *
 * DEMO / SYNTHETIC TERRAIN — NOT real ISRO TMC or LROC data.
 *
 * Deterministic synthetic 5 m DEM representing a Shackleton-crater-like
 * environment (South Pole, ~89.9°S). Generated once at module load using
 * a seeded LCG so the same terrain is reproduced on every run.
 *
 * Terrain model:
 *   - Central crater bowl  (low elevation, steep inner wall)
 *   - Raised rim ring      (highest elevation, ~180 m above datum)
 *   - Ejecta blanket       (exponential decay + LCG texture noise)
 *
 * All values in metres (relative to a local datum, not absolute lunar radius).
 *
 * This synthetic DEM will be replaced by real TMC/LROC data in a
 * production system. The computational pipeline is architecture-agnostic.
 */

import type { Grid } from '../types'

// ── Grid dimensions ──────────────────────────────────────
export const DEM_ROWS = 40
export const DEM_COLS = 40
export const DEM_CELL_SIZE_M = 5   // 5 m spatial resolution

/**
 * Seeded Linear Congruential Generator.
 * Fixed seed → identical sequence every time, zero reliance on Math.random().
 */
function makeLCG(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 0xffffffff
  }
}

/** Build the synthetic DEM elevation array. */
function buildSyntheticDEM(): Float32Array {
  const rand = makeLCG(0xdeadbeef)

  const cx = DEM_COLS / 2
  const cy = DEM_ROWS / 2
  const rimRadius  = 10    // cells to rim crest
  const floorElev  = -420  // crater floor (m)
  const rimElev    =  180  // rim crest (m)
  const plainElev  =  -30  // surrounding plain (m)

  const values = new Float32Array(DEM_ROWS * DEM_COLS)

  for (let r = 0; r < DEM_ROWS; r++) {
    for (let c = 0; c < DEM_COLS; c++) {
      const dist = Math.sqrt((r - cy) ** 2 + (c - cx) ** 2)

      let elev: number
      if (dist < rimRadius) {
        // Parabolic crater bowl
        const t = dist / rimRadius
        elev = floorElev + (rimElev - floorElev) * t * t
      } else if (dist < rimRadius + 4) {
        // Rim crest transition
        const t = (dist - rimRadius) / 4
        elev = rimElev - (rimElev - plainElev) * t
      } else {
        // Ejecta blanket with exponential fall-off
        const decay = Math.exp(-(dist - rimRadius - 4) * 0.12)
        elev = plainElev + decay * 60
      }

      // LCG noise simulates regolith surface texture (±14 m)
      const noise = (rand() - 0.5) * 28
      values[r * DEM_COLS + c] = Math.round(elev + noise)
    }
  }

  return values
}

function computeMinMax(v: Float32Array) {
  let min = Infinity, max = -Infinity
  for (const x of v) { if (x < min) min = x; if (x > max) max = x }
  return { min, max }
}

// ── Exported constants ────────────────────────────────────

/**
 * MOCK_SOURCE_GRID
 * Synthetic 5 m DEM computed once at module load.
 * Identical on every page reload.
 */
export const MOCK_SOURCE_GRID: Grid = (() => {
  const values = buildSyntheticDEM()
  const { min, max } = computeMinMax(values)
  return {
    rows: DEM_ROWS,
    cols: DEM_COLS,
    values,
    resolution: DEM_CELL_SIZE_M,
    bounds: {
      latNorth: -89.8900,
      latSouth: -89.8910,
      lonWest:  -0.0050,
      lonEast:   0.0050,
    },
    min,
    max,
  }
})()

export const MOCK_REGION_META = {
  name:              'Shackleton Crater Rim – Sector A',
  dataType:          'SYNTHETIC DEM',   // ← honest label
  bodyName:          'Moon',
  instrumentRef:     'Procedural Generator',
  sourceResolution:  5,
  targetResolution:  '~1 m / pixel',
  cellSizeM:         DEM_CELL_SIZE_M,
  width:             DEM_COLS,
  height:            DEM_ROWS,
  areaCovered:       `${DEM_ROWS * DEM_CELL_SIZE_M} m × ${DEM_COLS * DEM_CELL_SIZE_M} m`,
  totalCells:        DEM_ROWS * DEM_COLS,
  coordinateSystem:  'Selenographic (IAU WGCCRE 2015) – approximate',
  generatedBy:       'Synthetic LCG + radial model (seed 0xDEADBEEF)',
} as const

export const MOCK_REGION_META_BENCHMARK = {
  name:              'Controlled 5m DEM Benchmark',
  dataType:          'BENCHMARK / SYNTHETIC',
  bodyName:          'Moon',
  instrumentRef:     'CONTROLLED 5m DEM BENCHMARK',
  sourceResolution:  5,
  targetResolution:  '~1 m / pixel',
  cellSizeM:         DEM_CELL_SIZE_M,
  width:             DEM_COLS,
  height:            DEM_ROWS,
  areaCovered:       `${DEM_ROWS * DEM_CELL_SIZE_M} m × ${DEM_COLS * DEM_CELL_SIZE_M} m`,
  totalCells:        DEM_ROWS * DEM_COLS,
  coordinateSystem:  'Test Matrix – Local Coordinates',
  generatedBy:       'Verification Benchmark Generator',
} as const
