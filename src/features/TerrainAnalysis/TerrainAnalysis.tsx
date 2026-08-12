/**
 * features/TerrainAnalysis/TerrainAnalysis.tsx
 * Stage: ANALYSIS
 *
 * Runs Horn's slope, 3×3 roughness, and Laplacian curvature on the
 * super-resolved (or source) grid. Shows the actual computed grids and
 * statistics. Users can switch between elevation, slope, roughness, curvature.
 */

import { useState } from 'react'
import { BarChart2, ChevronRight, CheckCircle, Play } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'
import { analyzeTerrain } from '../../pipeline/terrainAnalysis'
import type { GridStats } from '../../types'

type ViewMode = 'elevation' | 'slope' | 'roughness' | 'curvature'

const SLOPE_PALETTE     = ['#0a2040', '#1a4a8a', '#2e7fc0', '#52aae0', '#8ec8e8', '#d4e8f0',
                           '#f0e8b0', '#e8c050', '#d08020', '#b04010', '#902010', '#700010'] as const
const ROUGHNESS_PALETTE = ['#081808', '#10380c', '#1c5e14', '#2e8820', '#4aaa30', '#70c050',
                           '#a0d878', '#c8eca0', '#e8f8c0', '#f8e880', '#f0b830', '#d07010'] as const
const CURVATURE_PALETTE = ['#400020', '#800040', '#c01060', '#e04090', '#f080b0', '#f8c0d8',
                           '#d0d0f8', '#90a0e8', '#4060c8', '#1030a0', '#082080', '#040860'] as const

export function TerrainAnalysis() {
  const { sourceGrid, superResolvedGrid, terrainAnalysis, setTerrainAnalysis, advanceStage } =
    useMissionStore()
  const [mode, setMode]       = useState<ViewMode>('slope')
  const [running, setRunning] = useState(false)
  const [hovered, setHovered] = useState<{ value: number; row: number; col: number } | null>(null)

  // Use super-resolved if available, else source
  const analysisInput = superResolvedGrid ?? sourceGrid
  if (!analysisInput) return null

  function runAnalysis() {
    if (!analysisInput) return
    setRunning(true)
    setTimeout(() => {
      const result = analyzeTerrain(analysisInput)
      setTerrainAnalysis(result)
      setRunning(false)
      setMode('slope')
    }, 50)
  }

  const metrics = terrainAnalysis?.metrics
  const hasResult = !!metrics

  // Which grid to render depends on mode
  const activeGrid = (() => {
    if (!hasResult) return analysisInput
    switch (mode) {
      case 'elevation': return analysisInput
      case 'slope':     return metrics!.slope
      case 'roughness': return metrics!.roughness
      case 'curvature': return metrics!.curvature
    }
  })()

  const activePalette = (() => {
    switch (mode) {
      case 'elevation': return undefined       // default terrain palette
      case 'slope':     return SLOPE_PALETTE
      case 'roughness': return ROUGHNESS_PALETTE
      case 'curvature': return CURVATURE_PALETTE
    }
  })()

  const activeStats: GridStats | null = (() => {
    if (!hasResult) return null
    switch (mode) {
      case 'elevation': return null
      case 'slope':     return metrics!.slopeStats
      case 'roughness': return metrics!.roughnessStats
      case 'curvature': return metrics!.curvatureStats
    }
  })()

  const modeUnit = mode === 'slope' ? '°' : mode === 'curvature' ? '×10⁻²/m' : ' m'
  const cellSize = analysisInput.cols > 100 ? 3 : analysisInput.cols > 50 ? 6 : 10

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Top bar */}
      <div style={{
        padding: '10px 20px', borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 2 }}>STAGE 3 · TERRAIN ANALYSIS</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            Slope · Roughness · Curvature
            {' '}
            <span className="label-tag" style={{ color: superResolvedGrid ? 'var(--color-ok)' : 'var(--color-warn)' }}>
              {superResolvedGrid ? `· 1m grid (${analysisInput.rows}×${analysisInput.cols})` : '· 5m source grid'}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!hasResult ? (
            <button className="btn-primary" onClick={runAnalysis} disabled={running}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {running ? 'COMPUTING…' : <><Play size={13} /> RUN ANALYSIS</>}
            </button>
          ) : (
            <button className="btn-primary" onClick={advanceStage}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle size={13} /> TO HAZARD MAP <ChevronRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Canvas area */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 16, gap: 10, overflow: 'auto' }}>

          {/* Mode switcher */}
          <div style={{ display: 'flex', gap: 6 }}>
            {(['elevation', 'slope', 'roughness', 'curvature'] as ViewMode[]).map(m => (
              <button
                key={m}
                className={mode === m ? 'btn-primary' : 'btn-ghost'}
                onClick={() => setMode(m)}
                disabled={!hasResult && m !== 'elevation'}
                style={{ fontSize: 11, padding: '5px 12px', textTransform: 'uppercase' }}
              >
                {m}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GridRenderer
              grid={activeGrid}
              cellSize={cellSize}
              palette={activePalette}
              showGridLines
              onCellHover={(row, col, value) => setHovered({ row, col, value })}
            />
          </div>

          {/* Colour scale */}
          {activeGrid && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)', minWidth: 48 }}>
                {activeGrid.min.toFixed(1)}{modeUnit}
              </span>
              <div style={{
                flex: 1, height: 8, borderRadius: 3,
                background: activePalette
                  ? `linear-gradient(to right, ${activePalette[0]}, ${activePalette[5]}, ${activePalette[11]})`
                  : 'linear-gradient(to right, #0a1628, #1a5c8a, #7ac4e0, #f0e6c0, #e8b860, #a03010)',
              }} />
              <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)', minWidth: 48, textAlign: 'right' }}>
                {activeGrid.max.toFixed(1)}{modeUnit}
              </span>
            </div>
          )}

          {/* Hover readout */}
          <div className="mono" style={{
            fontSize: 11,
            color: hovered ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
            background: 'var(--color-bg-base)',
            border: '1px solid var(--color-border-dim)',
            borderRadius: 3,
            padding: '5px 10px',
            minHeight: 26,
          }}>
            {hovered
              ? `R:${hovered.row} C:${hovered.col}  ${mode.toUpperCase()}: ${hovered.value.toFixed(3)}${modeUnit}`
              : 'Hover over grid to inspect cell value'}
          </div>
        </div>

        {/* Stats sidebar */}
        <div style={{
          width: 240, borderLeft: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column', overflow: 'auto',
        }}>

          {hasResult && (
            <>
              <SideSection title="SLOPE STATS" icon={<BarChart2 size={11} />}>
                <StatRow label="Mean"  value={`${metrics!.slopeStats.mean.toFixed(1)}°`} />
                <StatRow label="Max"   value={`${metrics!.slopeStats.max.toFixed(1)}°`} accent />
                <StatRow label="P95"   value={`${metrics!.slopeStats.p95.toFixed(1)}°`} />
              </SideSection>

              <SideSection title="ROUGHNESS STATS">
                <StatRow label="Mean"  value={`${metrics!.roughnessStats.mean.toFixed(2)} m`} />
                <StatRow label="Max"   value={`${metrics!.roughnessStats.max.toFixed(2)} m`} accent />
                <StatRow label="P75"   value={`${metrics!.roughnessStats.p75.toFixed(2)} m`} />
              </SideSection>

              <SideSection title="CURVATURE STATS">
                <StatRow label="Mean"  value={metrics!.curvatureStats.mean.toFixed(2)} />
                <StatRow label="Min"   value={metrics!.curvatureStats.min.toFixed(2)} />
                <StatRow label="Max"   value={metrics!.curvatureStats.max.toFixed(2)} />
              </SideSection>
            </>
          )}

          {activeStats && (
            <SideSection title={`${mode.toUpperCase()} DETAIL`}>
              <StatRow label="Min"  value={`${activeStats.min.toFixed(3)}${modeUnit}`} />
              <StatRow label="P25"  value={`${activeStats.p25.toFixed(3)}${modeUnit}`} />
              <StatRow label="Mean" value={`${activeStats.mean.toFixed(3)}${modeUnit}`} accent />
              <StatRow label="P75"  value={`${activeStats.p75.toFixed(3)}${modeUnit}`} />
              <StatRow label="P95"  value={`${activeStats.p95.toFixed(3)}${modeUnit}`} />
              <StatRow label="Max"  value={`${activeStats.max.toFixed(3)}${modeUnit}`} />
            </SideSection>
          )}

          {!hasResult && (
            <div style={{ padding: 14, color: 'var(--color-text-muted)', fontSize: 11, lineHeight: 1.7 }}>
              Press "RUN ANALYSIS" to compute Horn's slope, 3×3 roughness std-dev, and Laplacian
              curvature on the {superResolvedGrid ? '1m reconstructed' : '5m source'} grid.
            </div>
          )}

          <div style={{ padding: 14, marginTop: 'auto', borderTop: '1px solid var(--color-border-dim)' }}>
            <div className="label-tag" style={{ marginBottom: 6 }}>ALGORITHMS</div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', lineHeight: 1.8 }}>
              Slope: Horn (1981) 8-neighbour<br />
              Roughness: 3×3 std-dev (m)<br />
              Curvature: Laplacian ×100
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function SideSection({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ padding: 12, borderBottom: '1px solid var(--color-border)' }}>
      <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8 }}>
        {icon} {title}
      </div>
      {children}
    </div>
  )
}

function StatRow({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', padding: '3px 0',
      borderBottom: '1px solid var(--color-border-dim)',
    }}>
      <span style={{ fontSize: 11, color: 'var(--color-text-label)' }}>{label}</span>
      <span className="mono" style={{ fontSize: 11, color: accent ? 'var(--color-accent)' : 'var(--color-text-primary)' }}>
        {value}
      </span>
    </div>
  )
}
