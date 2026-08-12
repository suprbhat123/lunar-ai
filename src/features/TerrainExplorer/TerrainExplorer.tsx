/**
 * features/TerrainExplorer/TerrainExplorer.tsx
 * Stage: TERRAIN
 * Lets operators inspect the raw 5 m DEM and launch the pipeline.
 */

import { useState, useMemo } from 'react'
import { ChevronRight, Crosshair, Layers, Info } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { MOCK_REGION_META } from '../../data/mockRegion'
import { GridRenderer } from '../../visualization/GridRenderer'

export function TerrainExplorer() {
  const { sourceGrid, advanceStage, regionMeta } = useMissionStore()
  const [hovered, setHovered] = useState<{ row: number; col: number; value: number } | null>(null)

  const stats = useMemo(() => {
    if (!sourceGrid) return null
    let sum = 0
    for (const v of sourceGrid.values) sum += v
    const mean = sum / sourceGrid.values.length
    // std-dev
    let sq = 0
    for (const v of sourceGrid.values) sq += (v - mean) ** 2
    const std = Math.sqrt(sq / sourceGrid.values.length)
    return { mean, std }
  }, [sourceGrid])

  if (!sourceGrid || !stats) return null

  // Narrowed non-null ref for use inside closures below
  const grid = sourceGrid

  // Convert grid coordinates to approximate selenographic coordinates
  function toGeo(row: number, col: number) {
    const lat = grid.bounds.latNorth -
      (row / grid.rows) * (grid.bounds.latNorth - grid.bounds.latSouth)
    const lon = grid.bounds.lonWest +
      (col / grid.cols) * (grid.bounds.lonEast - grid.bounds.lonWest)
    return { lat, lon }
  }

  const hoverGeo = hovered ? toGeo(hovered.row, hovered.col) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0, height: '100%' }}>

      {/* ── Top bar ── */}
      <div style={{
        padding: '12px 20px',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'var(--color-bg-panel)',
      }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 2 }}>STAGE 1 · TERRAIN INGESTION</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            {MOCK_REGION_META.name}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="label-tag" style={{ color: 'var(--color-ok)' }}>● DEM LOADED</span>
          <button
            className="btn-primary"
            onClick={advanceStage}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            BEGIN ANALYSIS <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* ── Main content ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Terrain canvas panel */}
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          padding: 20, gap: 12, overflow: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Layers size={11} /> SOURCE DEM · 5 m RESOLUTION
            </div>
            <div className="label-tag">
              {grid.rows} × {grid.cols} cells ·{' '}
              {(grid.rows * 5)} m × {(grid.cols * 5)} m
            </div>
          </div>

          <GridRenderer
            grid={grid}
            cellSize={14}
            showGridLines
            onCellHover={(row, col, value) => setHovered({ row, col, value })}
          />

          {/* Colour scale */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
              {grid.min.toFixed(0)} m
            </span>
            <div style={{
              flex: 1, height: 10, borderRadius: 3,
              background: 'linear-gradient(to right, #0a1628, #1a5c8a, #7ac4e0, #f0e6c0, #e8b860, #a03010)',
            }} />
            <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
              {grid.max.toFixed(0)} m
            </span>
          </div>
          <div style={{ textAlign: 'center' }}>
            <span className="label-tag">RELATIVE ELEVATION  ·  SHACKLETON CRATER RIM SECTOR-A</span>
          </div>
        </div>

        {/* Right sidebar */}
        <div style={{
          width: 280, borderLeft: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column', gap: 0, overflow: 'auto',
        }}>

          {/* Cell inspector */}
          <SideSection title="CELL INSPECTOR" icon={<Crosshair size={11} />}>
            {hovered && hoverGeo ? (
              <>
                <DataRow label="Row"  value={hovered.row.toString()} mono />
                <DataRow label="Col"  value={hovered.col.toString()} mono />
                <DataRow label="Lat"  value={`${hoverGeo.lat.toFixed(5)}°S`} mono />
                <DataRow label="Lon"  value={`${hoverGeo.lon.toFixed(5)}°E`} mono />
                <DataRow label="Δh"   value={`${hovered.value > 0 ? '+' : ''}${hovered.value.toFixed(1)} m`} mono accent />
              </>
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 11, padding: '8px 0' }}>
                Hover over terrain grid
              </div>
            )}
          </SideSection>

          {/* Elevation statistics */}
          <SideSection title="ELEVATION STATS" icon={<Info size={11} />}>
            <DataRow label="Min"  value={`${grid.min.toFixed(1)} m`} mono />
            <DataRow label="Max"  value={`${grid.max.toFixed(1)} m`} mono />
            <DataRow label="Mean" value={`${stats.mean.toFixed(1)} m`} mono />
            <DataRow label="σ"    value={`${stats.std.toFixed(1)} m`} mono />
            <DataRow label="Range" value={`${(grid.max - grid.min).toFixed(0)} m`} mono accent />
          </SideSection>

          {/* Acquisition info */}
          <SideSection title="DATA SOURCE">
            <DataRow label="Instrument"  value={regionMeta?.instrumentRef || "LROC-NAC"} />
            <DataRow label="Date"        value="Synthetic (seeded)" />
            <DataRow label="Resolution"  value={`${regionMeta?.sourceResolution || 5} m/px`} />
            <DataRow label="CRS"         value="Selenographic" />
          </SideSection>

          {/* Next step hint */}
          <div style={{ padding: 14, marginTop: 'auto' }}>
            <div style={{
              background: 'var(--color-accent-glow)',
              border: '1px solid var(--color-accent-dim)',
              borderRadius: 4, padding: 12,
            }}>
              <div className="label-tag" style={{ color: 'var(--color-accent)', marginBottom: 6 }}>
                NEXT STAGE
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                Super-resolution will upscale this 5 m DEM to ~1 m using neural SR techniques.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Sidebar helpers ────────────────────────────────────────

function SideSection({
  title, icon, children,
}: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ padding: 14, borderBottom: '1px solid var(--color-border)' }}>
      <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 10 }}>
        {icon} {title}
      </div>
      {children}
    </div>
  )
}

function DataRow({
  label, value, mono = false, accent = false,
}: { label: string; value: string; mono?: boolean; accent?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', padding: '3px 0',
      borderBottom: '1px solid var(--color-border-dim)',
    }}>
      <span style={{ fontSize: 11, color: 'var(--color-text-label)' }}>{label}</span>
      <span className={mono ? 'mono' : ''} style={{
        fontSize: 11,
        color: accent ? 'var(--color-accent)' : 'var(--color-text-primary)',
      }}>
        {value}
      </span>
    </div>
  )
}
