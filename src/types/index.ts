/**
 * types/index.ts
 * Core domain types for SIH1519 lunar hazard mapping pipeline.
 * MILESTONE 2: Extended with SuperResMetadata, TerrainStats, HazardConfig,
 * enriched LandingZone, PathPoint, and NavigationPlan.
 */

// ──────────────────────────────────────────────────────────
// Grid primitives
// ──────────────────────────────────────────────────────────

export interface RegionMeta {
  name: string
  dataType: string
  instrumentRef: string
  sourceResolution: number
  targetResolutionM: number
  cellSizeM: number
  width: number
  height: number
  areaCovered: string
  totalCells: number
  coordinateSystem: string
  generatedBy: string
  bodyName?: string
}

/** A single cell in a terrain or derived grid */
export interface GridCell {
  row: number
  col: number
  value: number
  meta?: Record<string, number>
}

/** 2-D scalar grid — the fundamental data structure throughout the pipeline */
export interface Grid {
  rows: number
  cols: number
  /** Flat row-major array. Access: values[row * cols + col] */
  values: Float32Array
  /** Ground-sample distance in metres */
  resolution: number
  bounds: GeoBounds
  min: number
  max: number
}

export interface GeoBounds {
  latNorth: number
  latSouth: number
  lonWest:  number
  lonEast:  number
}

// ──────────────────────────────────────────────────────────
// Super-resolution
// ──────────────────────────────────────────────────────────

/** Metadata attached to a reconstructed grid */
export interface SuperResMetadata {
  sourceResolutionM: number
  outputResolutionM: number
  scaleFactor: number
  /** Human-readable method label — never claim more than what is implemented */
  method: 'bilinear-baseline' | 'srcnn' | 'esrgan'
  sourceRows: number
  sourceCols: number
  outputRows: number
  outputCols: number
  /** ISO timestamp */
  computedAt: string
}

/** Super-resolved grid bundled with its provenance metadata */
export interface SuperResolvedGrid {
  grid: Grid
  meta: SuperResMetadata
}

// ──────────────────────────────────────────────────────────
// Terrain analysis
// ──────────────────────────────────────────────────────────

export interface GridStats {
  min: number
  max: number
  mean: number
  p25: number   // 25th percentile
  p75: number   // 75th percentile
  p95: number   // 95th percentile
}

export interface TerrainMetrics {
  /** Surface slope computed via Horn's 8-neighbour method (degrees) */
  slope: Grid
  slopeStats: GridStats
  /** Local roughness: std-dev of elevation in 3×3 neighbourhood (metres) */
  roughness: Grid
  roughnessStats: GridStats
  /**
   * Profile curvature: second derivative of elevation (1/m × 100 for display).
   * Positive = convex (ridge/peak), Negative = concave (bowl/valley).
   */
  curvature: Grid
  curvatureStats: GridStats
}

export interface TerrainAnalysis {
  sourceGrid: Grid
  metrics: TerrainMetrics
  computedAt: string
}

// ──────────────────────────────────────────────────────────
// Hazard map
// ──────────────────────────────────────────────────────────

export type HazardLevel = 'safe' | 'caution' | 'hazard'

/** Configurable hazard thresholds and layer weights */
export interface HazardConfig {
  // Slope thresholds (degrees)
  slopeSafeThresholdDeg: number
  slopeHazardThresholdDeg: number
  // Roughness thresholds (metres std-dev)
  roughnessSafeThreshold: number
  roughnessHazardThreshold: number
  // Composite score thresholds → classification
  safeMaxScore: number
  hazardMinScore: number
  // Layer weights (must sum to 1.0)
  slopeWeight: number
  roughnessWeight: number
  obstacleWeight: number
}

export const DEFAULT_HAZARD_CONFIG: HazardConfig = {
  slopeSafeThresholdDeg: 10,
  slopeHazardThresholdDeg: 20,
  roughnessSafeThreshold: 1.5,
  roughnessHazardThreshold: 4.0,
  safeMaxScore: 0.35,
  hazardMinScore: 0.65,
  slopeWeight: 0.50,
  roughnessWeight: 0.30,
  obstacleWeight: 0.20,
}

export interface HazardLayer {
  id: string
  name: string
  description: string
  scores: Grid   // per-cell scores in [0, 1]
  weight: number
}

export interface HazardMap {
  layers: HazardLayer[]
  composite: Grid           // weighted sum, normalised to [0,1]
  classification: HazardLevel[][]  // rows × cols
  config: HazardConfig
  computedAt: string
}

// ──────────────────────────────────────────────────────────
// Landing zones
// ──────────────────────────────────────────────────────────

export interface LandingZone {
  id: string
  centerRow: number
  centerCol: number
  radiusCells: number
  /** Composite safety score [0,1]; 1 = safest */
  safetyScore: number
  maxSlope: number
  meanSlope: number
  meanRoughness: number
  maxRoughness: number
  meanHazard: number
  maxHazard: number
  meanElevation: number
  /** Number of cells in the window with hazard ≠ 'safe' */
  hazardCellCount: number
  dominantRisk: string
  rank: 'PRIMARY' | 'SECONDARY' | 'CONTINGENCY'
}

// ──────────────────────────────────────────────────────────
// Navigation
// ──────────────────────────────────────────────────────────

export interface PathPoint {
  row: number
  col: number
  /** Hazard score at this cell [0,1] */
  hazardScore: number
  /** Cumulative cost from start */
  cumulativeCost: number
  /** Step index from start */
  step: number
}

export interface NavigationPlan {
  path: PathPoint[]
  targetZone: LandingZone
  totalCells: number
  /** Sum of hazard scores along the path */
  totalHazardExposure: number
  /** True if the path deviates around high-hazard cells */
  hazardAvoided: boolean
  /** Maximum hazard score encountered along the path */
  maxHazardOnPath: number
  computedAt: string
}

// ──────────────────────────────────────────────────────────
// Pipeline stage
// ──────────────────────────────────────────────────────────

export type PipelineStage =
  | 'terrain'
  | 'super-resolution'
  | 'analysis'
  | 'hazard-map'
  | 'landing-zones'
  | 'navigation'

// ──────────────────────────────────────────────────────────
// Mission state
// ──────────────────────────────────────────────────────────

export interface MissionState {
  regionMeta: RegionMeta | null
  sourceGrid: Grid | null
  superResolvedGrid: Grid | null
  superResMeta: SuperResMetadata | null
  terrainAnalysis: TerrainAnalysis | null
  hazardMap: HazardMap | null
  landingCandidates: LandingZone[]
  selectedLandingZone: LandingZone | null
  navigationPlan: NavigationPlan | null
  currentStage: PipelineStage
}
