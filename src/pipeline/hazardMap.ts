/**
 * pipeline/hazardMap.ts
 *
 * Hazard classification engine for the SIH1519 lunar landing pipeline.
 *
 * SCIENTIFIC HONESTY:
 *   - All hazard thresholds are configurable estimates, NOT flight-certified limits.
 *   - The "Terrain Obstacle / Local Relief" layer uses local elevation variation
 *     as a PROXY for boulder/rock hazard. It is NOT a validated computer-vision
 *     boulder detection. Architecture supports future replacement with real
 *     crater/boulder detection from LROC images.
 *   - This prototype demonstrates the computational concept. It must not be
 *     used for actual spacecraft operation.
 *
 * Three independent hazard layers:
 *   1. Slope Hazard       — derived from Horn's slope grid (degrees)
 *   2. Roughness Hazard   — derived from 3×3 std-dev roughness grid (metres)
 *   3. Terrain Obstacle / Local Relief — derived from roughness as a proxy for
 *                           surface obstacles (boulders, small craters)
 *
 * Composite score = weighted sum of layer scores, normalised to [0, 1].
 * Classification: SAFE | CAUTION | HAZARD
 */

import type {
  Grid,
  HazardLayer,
  HazardMap,
  HazardLevel,
  HazardConfig,
  TerrainAnalysis,
} from '../types'
import { DEFAULT_HAZARD_CONFIG } from '../types'

// ──────────────────────────────────────────────────────────
// Normalisation helpers
// ──────────────────────────────────────────────────────────

/**
 * Linearly map a value from [lo, hi] → [0, 1], clamped.
 * Values ≤ lo map to 0 (safe), values ≥ hi map to 1 (max hazard).
 */
function normalise(value: number, lo: number, hi: number): number {
  if (hi <= lo) return 0
  return Math.max(0, Math.min(1, (value - lo) / (hi - lo)))
}

/**
 * Build a scored Grid from a source metric grid using a linear
 * safe→hazard threshold mapping.
 */
function scoreGrid(
  source: Grid,
  safeThreshold: number,
  hazardThreshold: number,
): Grid {
  const scores = new Float32Array(source.values.length)
  for (let i = 0; i < source.values.length; i++) {
    scores[i] = normalise(source.values[i], safeThreshold, hazardThreshold)
  }
  let min = Infinity, max = -Infinity
  for (const v of scores) { if (v < min) min = v; if (v > max) max = v }
  return { ...source, values: scores, min, max }
}

// ──────────────────────────────────────────────────────────
// Layer builders
// ──────────────────────────────────────────────────────────

function buildSlopeHazardLayer(
  analysis: TerrainAnalysis,
  config: HazardConfig,
): HazardLayer {
  return {
    id:          'slope',
    name:        'Slope Hazard',
    description: `Surface slope (Horn's method) vs. configurable thresholds. ` +
                 `Safe < ${config.slopeSafeThresholdDeg}°, ` +
                 `Hazard > ${config.slopeHazardThresholdDeg}°.`,
    scores: scoreGrid(
      analysis.metrics.slope,
      config.slopeSafeThresholdDeg,
      config.slopeHazardThresholdDeg,
    ),
    weight: config.slopeWeight,
  }
}

function buildRoughnessHazardLayer(
  analysis: TerrainAnalysis,
  config: HazardConfig,
): HazardLayer {
  return {
    id:          'roughness',
    name:        'Roughness Hazard',
    description: `Local elevation std-dev (3×3 neighbourhood). ` +
                 `Safe < ${config.roughnessSafeThreshold} m, ` +
                 `Hazard > ${config.roughnessHazardThreshold} m.`,
    scores: scoreGrid(
      analysis.metrics.roughness,
      config.roughnessSafeThreshold,
      config.roughnessHazardThreshold,
    ),
    weight: config.roughnessWeight,
  }
}

/**
 * Terrain Obstacle / Local Relief Hazard Layer.
 *
 * Uses roughness as a PROXY for surface obstacles (boulders, small craters).
 * NOT a validated boulder detection — this is an architectural placeholder
 * for future LROC-based computer-vision detection.
 * The proxy uses a stricter threshold than the main roughness layer.
 */
function buildObstacleHazardLayer(
  analysis: TerrainAnalysis,
  config: HazardConfig,
): HazardLayer {
  // Obstacle proxy: roughness with tighter threshold (half of main roughness threshold)
  const obstacleThreshold = config.roughnessHazardThreshold * 0.5
  return {
    id:          'obstacle',
    name:        'Terrain Obstacle / Local Relief',
    description: 'PROXY: Local elevation variation as a surrogate for surface ' +
                 'obstacles. NOT validated boulder/crater detection. Architectural ' +
                 'placeholder for future LROC computer-vision integration.',
    scores: scoreGrid(
      analysis.metrics.roughness,
      config.roughnessSafeThreshold * 0.5,
      obstacleThreshold,
    ),
    weight: config.obstacleWeight,
  }
}

// ──────────────────────────────────────────────────────────
// Composite score + classification
// ──────────────────────────────────────────────────────────

function buildComposite(layers: HazardLayer[], source: Grid): Grid {
  const n = source.values.length
  const composite = new Float32Array(n)

  for (let i = 0; i < n; i++) {
    let score = 0
    for (const layer of layers) {
      score += layer.scores.values[i] * layer.weight
    }
    composite[i] = Math.max(0, Math.min(1, score))
  }

  let min = Infinity, max = -Infinity
  for (const v of composite) { if (v < min) min = v; if (v > max) max = v }

  return { ...source, values: composite, min, max }
}

function classify(score: number, config: HazardConfig): HazardLevel {
  if (score <= config.safeMaxScore)    return 'safe'
  if (score >= config.hazardMinScore)  return 'hazard'
  return 'caution'
}

// ──────────────────────────────────────────────────────────
// Public API
// ──────────────────────────────────────────────────────────

/**
 * buildHazardMap
 *
 * Generate a full composite hazard map from terrain analysis results.
 *
 * @param analysis  Terrain analysis (slope + roughness grids required)
 * @param config    Hazard thresholds and layer weights (uses defaults if omitted)
 * @returns         HazardMap with all layers, composite, and classification
 */
export function buildHazardMap(
  analysis: TerrainAnalysis,
  config: HazardConfig = DEFAULT_HAZARD_CONFIG,
): HazardMap {
  const layers: HazardLayer[] = [
    buildSlopeHazardLayer(analysis, config),
    buildRoughnessHazardLayer(analysis, config),
    buildObstacleHazardLayer(analysis, config),
  ]

  const composite = buildComposite(layers, analysis.sourceGrid)

  const { rows, cols } = analysis.sourceGrid
  const classification: HazardLevel[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      classify(composite.values[r * cols + c], config),
    ),
  )

  return {
    layers,
    composite,
    classification,
    config,
    computedAt: new Date().toISOString(),
  }
}
