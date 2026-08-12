/**
 * features/HazardMap/HazardMap.tsx
 * Stage: HAZARD MAP
 *
 * actual computed hazard map.
 * Layer toggles, legend, cell inspection on hover.
 */

import { useState } from 'react'
import { AlertTriangle, ChevronRight, CheckCircle, ShieldAlert } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'
import { buildHazardMap } from '../../pipeline/hazardMap'
import { DEFAULT_HAZARD_CONFIG } from '../../types'
import type { HazardLevel } from '../../types'

type LayerView = 'composite' | 'slope' | 'roughness' | 'obstacle'

// Palettes: safe (green) → caution (amber) → hazard (red)
const HAZARD_PALETTE = [
  '#052010', '#0a4020', '#156030', '#208040', '#40a060',
  '#80c080', '#c8e0a0', '#f0e060', '#e8a020', '#e05010',
  '#c02010', '#800010',
] as const

const LEVEL_COLOR: Record<HazardLevel, string> = {
  safe:    'rgba(34, 197, 94,  0.55)',
  caution: 'rgba(245, 158, 11, 0.60)',
  hazard:  'rgba(239, 68,  68, 0.70)',
}

function classificationOverlay(
  classification: HazardLevel[][],
  rows: number,
  cols: number,
): string[] {
  const overlay: string[] = new Array(rows * cols)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      overlay[r * cols + c] = LEVEL_COLOR[classification[r][c]]
  return overlay
}

export function HazardMap() {
  const { superResolvedGrid, sourceGrid, terrainAnalysis, hazardMap, setHazardMap, advanceStage } =
    useMissionStore()
  const [layerView, setLayerView] = useState<LayerView>('composite')
  const [running, setRunning]     = useState(false)
  const [hovered, setHovered]     = useState<{
    row: number; col: number
    elevation: number; slope: number; roughness: number
    hazard: number; level: HazardLevel
  } | null>(null)

  const baseGrid = superResolvedGrid ?? sourceGrid
  if (!baseGrid) return null

  function runHazardEngine() {
    if (!terrainAnalysis) return
    setRunning(true)
    setTimeout(() => {
      const map = buildHazardMap(terrainAnalysis, DEFAULT_HAZARD_CONFIG)
      setHazardMap(map)
      setRunning(false)
    }, 50)
  }

  const hasResult = !!hazardMap

  // Active layer grid to render
  const activeGrid = (() => {
    if (!hasResult) return baseGrid
    switch (layerView) {
      case 'composite': return hazardMap!.composite
      case 'slope':     return hazardMap!.layers.find(l => l.id === 'slope')!.scores
      case 'roughness': return hazardMap!.layers.find(l => l.id === 'roughness')!.scores
      case 'obstacle':  return hazardMap!.layers.find(l => l.id === 'obstacle')!.scores
    }
  })()

  const overlay = hasResult && layerView === 'composite'
    ? classificationOverlay(hazardMap!.classification, activeGrid.rows, activeGrid.cols)
    : undefined

  const cellSize = activeGrid.cols > 100 ? 3 : activeGrid.cols > 50 ? 6 : 10

  function handleCellHover(row: number, col: number, _value: number) {
    if (!hazardMap || !terrainAnalysis) return
    const { rows, cols } = hazardMap.composite
    if (row >= rows || col >= cols) return
    setHovered({
      row, col,
      elevation: (superResolvedGrid ?? sourceGrid)!.values[row * cols + col],
      slope:     terrainAnalysis.metrics.slope.values[row * cols + col],
      roughness: terrainAnalysis.metrics.roughness.values[row * cols + col],
      hazard:    hazardMap.composite.values[row * cols + col],
      level:     hazardMap.classification[row][col],
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Top bar */}
      <div style={{
        padding: '10px 20px', borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 2 }}>STAGE 4 · HAZARD MAPPING</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            Composite Hazard Classification
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!terrainAnalysis && (
            <span className="label-tag" style={{ color: 'var(--color-warn)' }}>
              ⚠ Run terrain analysis first
            </span>
          )}
          {!hasResult ? (
            <button className="btn-primary" onClick={runHazardEngine}
              disabled={running || !terrainAnalysis}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {running ? 'COMPUTING…' : <><AlertTriangle size={13} /> BUILD HAZARD MAP</>}
            </button>
          ) : (
            <button className="btn-primary" onClick={advanceStage}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle size={13} /> TO LANDING ZONES <ChevronRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Canvas + controls */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 16, gap: 10, overflow: 'auto' }}>

          {/* Layer selector */}
          {hasResult && (
            <div style={{ display: 'flex', gap: 6 }}>
              {(['composite', 'slope', 'roughness', 'obstacle'] as LayerView[]).map(l => (
                <button key={l} className={layerView === l ? 'btn-primary' : 'btn-ghost'}
                  onClick={() => setLayerView(l)}
                  style={{ fontSize: 11, padding: '5px 12px', textTransform: 'uppercase' }}>
                  {l === 'obstacle' ? 'TERRAIN OBSTACLE' : l}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GridRenderer
              grid={activeGrid}
              cellSize={cellSize}
              palette={hasResult ? HAZARD_PALETTE : undefined}
              overlay={overlay}
              showGridLines
              onCellHover={handleCellHover}
            />
          </div>

          {/* Colour scale */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)', minWidth: 32 }}>
              {hasResult ? '0.00' : activeGrid.min.toFixed(0)}
            </span>
            <div style={{
              flex: 1, height: 8, borderRadius: 3,
              background: `linear-gradient(to right, ${HAZARD_PALETTE[0]}, ${HAZARD_PALETTE[5]}, ${HAZARD_PALETTE[11]})`,
            }} />
            <span className="mono" style={{ fontSize: 10, color: 'var(--color-text-muted)', minWidth: 32, textAlign: 'right' }}>
              {hasResult ? '1.00' : activeGrid.max.toFixed(0)}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            {(['safe', 'caution', 'hazard'] as HazardLevel[]).map(lvl => (
              <div key={lvl} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 12, height: 12, borderRadius: 2, background: LEVEL_COLOR[lvl] }} />
                <span className="label-tag">{lvl.toUpperCase()}</span>
              </div>
            ))}
            {hasResult && (
              <span className="label-tag" style={{ marginLeft: 'auto' }}>
                Thresholds: safe &lt; {hazardMap!.config.safeMaxScore} · hazard &gt; {hazardMap!.config.hazardMinScore}
              </span>
            )}
          </div>
        </div>

        {/* Cell inspector sidebar */}
        <div style={{
          width: 260, borderLeft: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column', overflow: 'auto',
        }}>

          {/* Hover cell details */}
          <div style={{ padding: 12, borderBottom: '1px solid var(--color-border)' }}>
            <div className="label-tag" style={{ marginBottom: 10 }}>CELL INSPECTOR</div>
            {hovered ? (
              <>
                <InspectorRow label="Row / Col"     value={`${hovered.row} / ${hovered.col}`} mono />
                <InspectorRow label="Elevation"     value={`${hovered.elevation.toFixed(1)} m`} mono />
                <InspectorRow label="Slope"         value={`${hovered.slope.toFixed(1)}°`} mono />
                <InspectorRow label="Roughness"     value={`${hovered.roughness.toFixed(2)} m`} mono />
                <InspectorRow label="Hazard score"  value={hovered.hazard.toFixed(4)} mono accent />
                <div style={{ marginTop: 8, textAlign: 'center' }}>
                  <span style={{
                    padding: '3px 12px', borderRadius: 3, fontSize: 11, fontWeight: 600,
                    background: hovered.level === 'safe' ? '#14532d44' : hovered.level === 'caution' ? '#7c341044' : '#7f1d1d44',
                    color: hovered.level === 'safe' ? 'var(--color-ok)' : hovered.level === 'caution' ? 'var(--color-warn)' : 'var(--color-danger)',
                    border: `1px solid ${hovered.level === 'safe' ? 'var(--color-ok)' : hovered.level === 'caution' ? 'var(--color-warn)' : 'var(--color-danger)'}40`,
                  }}>
                    {hovered.level.toUpperCase()}
                  </span>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                Hover over the hazard map
              </div>
            )}
          </div>

          {/* Layer weights */}
          {hasResult && (
            <div style={{ padding: 12, borderBottom: '1px solid var(--color-border)' }}>
              <div className="label-tag" style={{ marginBottom: 10 }}>LAYER WEIGHTS</div>
              {hazardMap!.layers.map(layer => (
                <div key={layer.id} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                    <span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{layer.name}</span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--color-accent)' }}>
                      {(layer.weight * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div style={{ height: 3, background: 'var(--color-bg-base)', borderRadius: 2 }}>
                    <div style={{
                      height: '100%', width: `${layer.weight * 100}%`,
                      background: 'var(--color-accent)', opacity: 0.7, borderRadius: 2,
                    }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Hazard counts */}
          {hasResult && (() => {
            let safe = 0, caution = 0, hazard = 0
            const cls = hazardMap!.classification
            for (const row of cls) for (const c of row) {
              if (c === 'safe') safe++
              else if (c === 'caution') caution++
              else hazard++
            }
            const total = safe + caution + hazard
            return (
              <div style={{ padding: 12 }}>
                <div className="label-tag" style={{ marginBottom: 10 }}>CELL DISTRIBUTION</div>
                <InspectorRow label="SAFE"    value={`${safe} (${(safe/total*100).toFixed(0)}%)`} />
                <InspectorRow label="CAUTION" value={`${caution} (${(caution/total*100).toFixed(0)}%)`} />
                <InspectorRow label="HAZARD"  value={`${hazard} (${(hazard/total*100).toFixed(0)}%)`} accent />
              </div>
            )
          })()}

          {!hasResult && (
            <div style={{ padding: 14, fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.7 }}>
              <ShieldAlert size={14} style={{ marginBottom: 6 }} color="var(--color-warn)" /><br />
              {terrainAnalysis
                ? 'Press "BUILD HAZARD MAP" to classify each cell using slope, roughness, and terrain-obstacle layers.'
                : 'Complete terrain analysis before building the hazard map.'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function InspectorRow({ label, value, mono = false, accent = false }: {
  label: string; value: string; mono?: boolean; accent?: boolean
}) {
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
