/**
 * pipeline/landingZones.ts
 *
 * Sliding-window landing zone ranking from the computed hazard map.
 *
 * Algorithm:
 *   For every candidate window centre (stride 2 cells), evaluate a square
 *   window of radius WINDOW_RADIUS cells. Compute:
 *     - mean and max hazard score within the window
 *     - mean and max slope
 *     - mean and max roughness
 *     - count of non-safe cells
 *     - safety score = 1 − weighted combination of above
 *
 *   Rank candidates by safety score (descending).
 *   Return top N with PRIMARY / SECONDARY / CONTINGENCY labels.
 *
 *   Minimum separation between candidates enforced (no duplicate zones).
 */

import type { Grid, HazardMap, LandingZone, TerrainAnalysis } from '../types'

const WINDOW_RADIUS   = 3    // half-width in cells (7×7 window)
const MAX_CANDIDATES  = 5
const MIN_SEPARATION  = 6    // minimum distance (cells) between zone centres

function windowMean(
  values: Float32Array,
  cols: number,
  rows: number,
  cr: number,
  cc: number,
  radius: number,
): number {
  let sum = 0, count = 0
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const r = cr + dr, c = cc + dc
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        sum += values[r * cols + c]
        count++
      }
    }
  }
  return count > 0 ? sum / count : 1
}

function windowMax(
  values: Float32Array,
  cols: number,
  rows: number,
  cr: number,
  cc: number,
  radius: number,
): number {
  let max = -Infinity
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const r = cr + dr, c = cc + dc
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        const v = values[r * cols + c]
        if (v > max) max = v
      }
    }
  }
  return max === -Infinity ? 1 : max
}

function windowNonSafeCount(
  classification: string[][],
  rows: number,
  cols: number,
  cr: number,
  cc: number,
  radius: number,
): number {
  let count = 0
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const r = cr + dr, c = cc + dc
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        if (classification[r][c] !== 'safe') count++
      }
    }
  }
  return count
}

function tooClose(
  zones: LandingZone[],
  r: number,
  c: number,
  minSep: number,
): boolean {
  return zones.some(z =>
    Math.sqrt((z.centerRow - r) ** 2 + (z.centerCol - c) ** 2) < minSep,
  )
}

function dominantRiskLabel(
  meanSlope: number,
  meanRoughness: number,
  meanHazard: number,
): string {
  const slopeContrib     = meanSlope / 30          // normalised (30° = max expected)
  const roughnessContrib = meanRoughness / 10       // normalised (10 m = high roughness)
  const hazardContrib    = meanHazard

  if (slopeContrib > roughnessContrib && slopeContrib > hazardContrib)
    return 'Excessive slope'
  if (roughnessContrib > slopeContrib && roughnessContrib > hazardContrib)
    return 'Terrain roughness'
  if (hazardContrib > 0.5)
    return 'Composite hazard'
  return 'Low risk'
}

/**
 * rankLandingZones
 *
 * Evaluate all candidate window positions and return the top-ranked
 * landing zones with computed metrics.
 *
 * @param hazardMap      Full computed hazard map
 * @param analysis       Terrain analysis (for slope + roughness grids)
 * @param sourceGrid     Elevation grid for mean elevation computation
 * @returns              Ranked landing zones (up to MAX_CANDIDATES)
 */
export function rankLandingZones(
  hazardMap: HazardMap,
  analysis: TerrainAnalysis,
  sourceGrid: Grid,
): LandingZone[] {
  const { rows, cols } = hazardMap.composite
  const { classification } = hazardMap
  const hazardValues    = hazardMap.composite.values
  const slopeValues     = analysis.metrics.slope.values
  const roughnessValues = analysis.metrics.roughness.values
  const elevValues      = sourceGrid.values

  interface Candidate {
    cr: number
    cc: number
    safetyScore: number
    meanHazard: number
    maxHazard: number
    meanSlope: number
    maxSlope: number
    meanRoughness: number
    maxRoughness: number
    meanElevation: number
    hazardCellCount: number
  }

  const candidates: Candidate[] = []

  // Slide window with stride 2, avoid edges where window would be incomplete
  const margin = WINDOW_RADIUS
  for (let cr = margin; cr < rows - margin; cr += 2) {
    for (let cc = margin; cc < cols - margin; cc += 2) {
      const meanHazard    = windowMean(hazardValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const maxHazard     = windowMax(hazardValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const meanSlope     = windowMean(slopeValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const maxSlope      = windowMax(slopeValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const meanRoughness = windowMean(roughnessValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const maxRoughness  = windowMax(roughnessValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const meanElevation = windowMean(elevValues, cols, rows, cr, cc, WINDOW_RADIUS)
      const hazardCellCount = windowNonSafeCount(classification, rows, cols, cr, cc, WINDOW_RADIUS)

      // Safety score: 1 = safest, 0 = most dangerous
      // Weighted: hazard 50%, slope 30%, roughness 20%
      const normSlope     = Math.min(1, meanSlope / 30)
      const normRoughness = Math.min(1, meanRoughness / 10)
      const rawDanger     = 0.50 * meanHazard + 0.30 * normSlope + 0.20 * normRoughness
      const safetyScore   = Math.max(0, 1 - rawDanger)

      candidates.push({
        cr, cc,
        safetyScore,
        meanHazard, maxHazard,
        meanSlope,  maxSlope,
        meanRoughness, maxRoughness,
        meanElevation,
        hazardCellCount,
      })
    }
  }

  // Sort by safety score descending
  candidates.sort((a, b) => b.safetyScore - a.safetyScore)

  // Pick top candidates with minimum separation enforced
  const ranks = ['PRIMARY', 'SECONDARY', 'CONTINGENCY', 'CONTINGENCY', 'CONTINGENCY'] as const
  const selected: LandingZone[] = []

  for (const cand of candidates) {
    if (selected.length >= MAX_CANDIDATES) break
    if (tooClose(selected, cand.cr, cand.cc, MIN_SEPARATION)) continue

    const rank = ranks[Math.min(selected.length, ranks.length - 1)]
    selected.push({
      id:              `lz-${String.fromCharCode(65 + selected.length)}`,
      centerRow:       cand.cr,
      centerCol:       cand.cc,
      radiusCells:     WINDOW_RADIUS,
      safetyScore:     +cand.safetyScore.toFixed(4),
      maxSlope:        +cand.maxSlope.toFixed(2),
      meanSlope:       +cand.meanSlope.toFixed(2),
      meanRoughness:   +cand.meanRoughness.toFixed(3),
      maxRoughness:    +cand.maxRoughness.toFixed(3),
      meanHazard:      +cand.meanHazard.toFixed(4),
      maxHazard:       +cand.maxHazard.toFixed(4),
      meanElevation:   +cand.meanElevation.toFixed(1),
      hazardCellCount: cand.hazardCellCount,
      dominantRisk:    dominantRiskLabel(cand.meanSlope, cand.meanRoughness, cand.meanHazard),
      rank,
    })
  }

  return selected
}
