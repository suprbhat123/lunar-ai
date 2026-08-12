import type { Grid, RegionMeta } from '../types'
import { MOCK_SOURCE_GRID, MOCK_REGION_META, MOCK_REGION_META_BENCHMARK } from './mockRegion'

export interface DemPayload {
  name: string
  dataType: string
  instrumentRef: string
  sourceResolution: number
  rows: number
  cols: number
  bounds: {
    latNorth: number
    latSouth: number
    lonWest: number
    lonEast: number
  }
  values: number[]
}

export async function loadRealDem(): Promise<{ grid: Grid; meta: RegionMeta } | null> {
  try {
    const rawPayload = await import('./real_lunar_dem.json')
    const payload = rawPayload.default || rawPayload as any as DemPayload
    
    // We compute min/max
    let min = Infinity, max = -Infinity
    const values = new Float32Array(payload.values.length)
    for (let i = 0; i < payload.values.length; i++) {
      const v = payload.values[i]
      values[i] = v
      if (v < min) min = v
      if (v > max) max = v
    }

    const grid: Grid = {
      rows: payload.rows,
      cols: payload.cols,
      values,
      resolution: payload.sourceResolution,
      bounds: payload.bounds,
      min,
      max
    }

    const meta: RegionMeta = {
      name: payload.name,
      dataType: payload.dataType,
      instrumentRef: payload.instrumentRef,
      sourceResolution: payload.sourceResolution,
      targetResolutionM: payload.sourceResolution / 5, // baseline
      cellSizeM: payload.sourceResolution,
      width: payload.cols,
      height: payload.rows,
      areaCovered: `${payload.rows * payload.sourceResolution} m × ${payload.cols * payload.sourceResolution} m`,
      totalCells: payload.rows * payload.cols,
      coordinateSystem: 'Selenographic (IAU WGCCRE 2015)',
      generatedBy: 'Real LOLA/LROC DEM import'
    }

    return { grid, meta }
  } catch (err) {
    console.error("Failed to load real DEM data", err)
    return null
  }
}

export function loadMockDem(): { grid: Grid; meta: RegionMeta } {
  return {
    grid: MOCK_SOURCE_GRID,
    meta: {
      ...MOCK_REGION_META,
      targetResolutionM: MOCK_REGION_META.cellSizeM / 5,
    } as RegionMeta
  }
}

export function loadBenchmarkDem(): { grid: Grid; meta: RegionMeta } {
  return {
    grid: MOCK_SOURCE_GRID,
    meta: {
      ...MOCK_REGION_META_BENCHMARK,
      targetResolutionM: MOCK_REGION_META_BENCHMARK.cellSizeM / 5,
    } as RegionMeta
  }
}
