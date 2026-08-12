/**
 * pipeline/superRes.ts
 *
 * Baseline super-resolution: bilinear resampling from 5 m → 1 m DEM.
 *
 * SCIENTIFIC HONESTY:
 *   Bilinear interpolation does NOT create new measurement information.
 *   It produces a smoother, higher-density grid by interpolating between
 *   known sample points. It is a reconstruction baseline, not a trained
 *   AI/ML super-resolution model.
 *
 *   The function signature and return shape are designed so that the
 *   bilinear implementation can be replaced with an SRCNN / ESRGAN model
 *   without changing call sites.
 *
 * Architecture:
 *   superResolve(grid, scaleFactor) → SuperResolvedGrid
 *   where SuperResolvedGrid = { grid: Grid, meta: SuperResMetadata }
 *
 * Future integration point:
 *   Replace bilinearUpsample() with onnxSRCNN() or onnxESRGAN()
 *   while keeping the same function signature.
 */

import type { Grid, SuperResolvedGrid, SuperResMetadata } from '../types'

/**
 * Bilinear 2-D interpolation.
 *
 * Maps output coordinate (outR, outC) back into the source grid and
 * performs 4-point weighted interpolation.
 *
 * @param src     Source value array (row-major)
 * @param srcRows Source grid row count
 * @param srcCols Source grid column count
 * @param outR    Output row (continuous, in source-grid units)
 * @param outC    Output column (continuous, in source-grid units)
 */
function bilinearSample(
  src: Float32Array,
  srcRows: number,
  srcCols: number,
  outR: number,
  outC: number,
): number {
  const r0 = Math.min(Math.floor(outR), srcRows - 1)
  const c0 = Math.min(Math.floor(outC), srcCols - 1)
  const r1 = Math.min(r0 + 1, srcRows - 1)
  const c1 = Math.min(c0 + 1, srcCols - 1)

  const dr = outR - r0
  const dc = outC - c0

  const v00 = src[r0 * srcCols + c0]
  const v01 = src[r0 * srcCols + c1]
  const v10 = src[r1 * srcCols + c0]
  const v11 = src[r1 * srcCols + c1]

  return (
    v00 * (1 - dr) * (1 - dc) +
    v01 * (1 - dr) * dc +
    v10 * dr * (1 - dc) +
    v11 * dr * dc
  )
}

/**
 * superResolve
 *
 * Upsample a scalar Grid by `scaleFactor` using bilinear interpolation.
 * Returns the upsampled grid together with provenance metadata.
 *
 * @param source      Input grid (e.g. 5 m resolution, 40×40 cells)
 * @param scaleFactor Integer upscale factor (default 5 → 5m to 1m)
 * @returns           SuperResolvedGrid with grid + metadata
 *
 * Design note: replace the body of this function with a neural SR model
 * (SRCNN / ESRGAN via ONNX Runtime Web) in a future milestone.
 * The call signature must remain identical.
 */
export function superResolve(source: Grid, scaleFactor = 5): SuperResolvedGrid {
  const outRows = source.rows * scaleFactor
  const outCols = source.cols * scaleFactor
  const values  = new Float32Array(outRows * outCols)

  for (let r = 0; r < outRows; r++) {
    for (let c = 0; c < outCols; c++) {
      // Map output cell centre back to source coordinates
      // Add 0.5 to sample from cell centres, not corners
      const srcR = (r + 0.5) / scaleFactor - 0.5
      const srcC = (c + 0.5) / scaleFactor - 0.5
      values[r * outCols + c] = bilinearSample(
        source.values,
        source.rows,
        source.cols,
        Math.max(0, srcR),
        Math.max(0, srcC),
      )
    }
  }

  let min = Infinity, max = -Infinity
  for (const v of values) { if (v < min) min = v; if (v > max) max = v }

  const outGrid: Grid = {
    rows:       outRows,
    cols:       outCols,
    values,
    resolution: source.resolution / scaleFactor,
    bounds:     source.bounds,
    min,
    max,
  }

  const meta: SuperResMetadata = {
    sourceResolutionM: source.resolution,
    outputResolutionM: source.resolution / scaleFactor,
    scaleFactor,
    method: 'bilinear-baseline',
    sourceRows: source.rows,
    sourceCols: source.cols,
    outputRows: outRows,
    outputCols: outCols,
    computedAt: new Date().toISOString(),
  }

  return { grid: outGrid, meta }
}
