/**
 * visualization/GridRenderer.tsx
 *
 * Reusable HTML Canvas component that renders any scalar Grid
 * as a colour-mapped terrain / heatmap visualization.
 *
 * Props:
 *   grid      — the Grid to render
 *   minValue  — value mapped to palette index 0 (defaults to grid.min)
 *   maxValue  — value mapped to palette index 11 (defaults to grid.max)
 *   overlay   — optional per-cell RGBA overlay string array (length = rows*cols)
 *   cellSize  — pixel side-length per grid cell (default 12)
 *   palette   — 12-stop string array (default: theme.terrainPalette)
 *   className — additional CSS classes for the wrapper div
 */

import { useRef, useEffect, useCallback } from 'react'
import type { Grid } from '../types'
import { theme } from '../app/theme'

// Parse a CSS hex colour string into [r, g, b] components
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

// Pre-compute RGB triples for the full palette once
const DEFAULT_PALETTE_RGB = theme.terrainPalette.map(hexToRgb)

interface GridRendererProps {
  grid: Grid
  minValue?: number
  maxValue?: number
  /** Per-cell RGBA CSS strings for overlay (e.g. hazard classification) */
  overlay?: string[]
  /** Pixel size of each grid cell */
  cellSize?: number
  /** 12-stop colour palette; defaults to terrain heatmap */
  palette?: readonly string[]
  className?: string
  /** If true, draw a subtle grid line at every 5 cells */
  showGridLines?: boolean
  /** Callback fired when the user hovers a cell */
  onCellHover?: (row: number, col: number, value: number) => void
}

export function GridRenderer({
  grid,
  minValue,
  maxValue,
  overlay,
  cellSize = 12,
  palette = theme.terrainPalette,
  className = '',
  showGridLines = false,
  onCellHover,
}: GridRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Pre-parse palette into RGB triples
  const paletteRGB = palette === theme.terrainPalette
    ? DEFAULT_PALETTE_RGB
    : (palette as string[]).map(hexToRgb)

  const vMin = minValue ?? grid.min
  const vMax = maxValue ?? grid.max
  const vRange = vMax - vMin || 1  // guard against flat terrain

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { rows, cols, values } = grid
    canvas.width  = cols * cellSize
    canvas.height = rows * cellSize

    const imageData = ctx.createImageData(canvas.width, canvas.height)
    const data = imageData.data

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = values[r * cols + c]

        // Normalise value → palette index in [0, stops-1]
        const t    = Math.max(0, Math.min(1, (v - vMin) / vRange))
        const fi   = t * (paletteRGB.length - 1)
        const lo   = Math.floor(fi)
        const hi   = Math.min(lo + 1, paletteRGB.length - 1)
        const frac = fi - lo

        // Interpolate between two nearest palette stops
        const [r0, g0, b0] = paletteRGB[lo]
        const [r1, g1, b1] = paletteRGB[hi]
        const pr = Math.round(r0 + (r1 - r0) * frac)
        const pg = Math.round(g0 + (g1 - g0) * frac)
        const pb = Math.round(b0 + (b1 - b0) * frac)

        // Write each pixel of the cell block
        for (let pr2 = 0; pr2 < cellSize; pr2++) {
          for (let pc = 0; pc < cellSize; pc++) {
            const px = ((r * cellSize + pr2) * canvas.width + (c * cellSize + pc)) * 4
            data[px]     = pr
            data[px + 1] = pg
            data[px + 2] = pb
            data[px + 3] = 255
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0)

    // --- Hazard overlay (semi-transparent colour fill per cell) ---
    if (overlay && overlay.length === rows * cols) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const color = overlay[r * cols + c]
          if (color && color !== 'transparent') {
            ctx.fillStyle = color
            ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize)
          }
        }
      }
    }

    // --- Subtle grid lines every 5 cells ---
    if (showGridLines) {
      ctx.strokeStyle = 'rgba(255,255,255,0.07)'
      ctx.lineWidth = 1
      for (let r = 0; r <= rows; r += 5) {
        ctx.beginPath()
        ctx.moveTo(0, r * cellSize)
        ctx.lineTo(cols * cellSize, r * cellSize)
        ctx.stroke()
      }
      for (let c = 0; c <= cols; c += 5) {
        ctx.beginPath()
        ctx.moveTo(c * cellSize, 0)
        ctx.lineTo(c * cellSize, rows * cellSize)
        ctx.stroke()
      }
    }
  }, [grid, cellSize, overlay, showGridLines, paletteRGB, vMin, vRange])

  useEffect(() => { draw() }, [draw])

  // Mouse hover → emit cell coordinates
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!onCellHover) return
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const col = Math.floor((e.clientX - rect.left) / cellSize)
      const row = Math.floor((e.clientY - rect.top)  / cellSize)
      if (row >= 0 && row < grid.rows && col >= 0 && col < grid.cols) {
        onCellHover(row, col, grid.values[row * grid.cols + col])
      }
    },
    [onCellHover, cellSize, grid],
  )

  return (
    <div className={`canvas-container ${className}`}
         style={{ width: grid.cols * cellSize, height: grid.rows * cellSize }}>
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        style={{ display: 'block', imageRendering: 'pixelated' }}
      />
    </div>
  )
}
