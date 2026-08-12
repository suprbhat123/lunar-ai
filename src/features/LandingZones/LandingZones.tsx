/**
 * features/LandingZones/LandingZones.tsx
 * Stage: LANDING ZONES
 *
 * Runs the sliding-window landing zone ranker and shows ranked candidates
 * with full metrics. Clicking a candidate selects it and advances to navigation.
 */

import { useState } from 'react'
import { CheckCircle, Play } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'
import { rankLandingZones } from '../../pipeline/landingZones'
import type { HazardLevel, LandingZone } from '../../types'

const HAZARD_PALETTE = [
  '#052010', '#0a4020', '#156030', '#208040', '#40a060',
  '#80c080', '#c8e0a0', '#f0e060', '#e8a020', '#e05010',
  '#c02010', '#800010',
] as const

const LEVEL_COLOR: Record<HazardLevel, string> = {
  safe:    'rgba(34, 197, 94,  0.45)',
  caution: 'rgba(245, 158, 11, 0.55)',
  hazard:  'rgba(239, 68,  68, 0.65)',
}

const ZONE_COLORS = ['#3b9eff', '#22c55e', '#f59e0b', '#a78bfa', '#f472b6']

export function LandingZones() {
  const {
    sourceGrid, superResolvedGrid, terrainAnalysis, hazardMap,
    landingCandidates, setLandingCandidates,
    selectedLandingZone, setSelectedLandingZone,
    advanceStage,
  } = useMissionStore()

  const [running, setRunning]       = useState(false)
  const [highlighted, setHighlighted] = useState<string | null>(null)

  const baseGrid = superResolvedGrid ?? sourceGrid
  if (!baseGrid) return null

  function runRanking() {
    if (!hazardMap || !terrainAnalysis || !sourceGrid) return
    setRunning(true)
    setTimeout(() => {
      const zones = rankLandingZones(hazardMap, terrainAnalysis, sourceGrid)
      setLandingCandidates(zones)
      setRunning(false)
    }, 50)
  }

  function selectZone(zone: LandingZone) {
    setSelectedLandingZone(zone)
    advanceStage()
  }

  const hasResult = landingCandidates.length > 0

  // Build hazard classification overlay
  const overlay = hazardMap
    ? (() => {
        const { rows, cols } = hazardMap.composite
        return Array.from({ length: rows * cols }, (_, i) => {
          const r = Math.floor(i / cols), c = i % cols
          return LEVEL_COLOR[hazardMap.classification[r][c]]
        })
      })()
    : undefined

  // Zone marker overlay: draw coloured dots on landing zone centres
  function drawZoneOverlay(ctx: CanvasRenderingContext2D, cellSize: number) {
    landingCandidates.forEach((zone, zi) => {
      const cx = zone.centerCol * cellSize + cellSize / 2
      const cy = zone.centerRow * cellSize + cellSize / 2
      const r  = zone.radiusCells * cellSize
      const color = ZONE_COLORS[zi % ZONE_COLORS.length]

      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.strokeStyle = color
      ctx.lineWidth   = 2
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(cx, cy, 4, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    })
  }
  void drawZoneOverlay // used below via ref in next milestone

  const cellSize = baseGrid.cols > 100 ? 3 : baseGrid.cols > 50 ? 5 : 9

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Top bar */}
      <div style={{
        padding: '10px 20px', borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 2 }}>STAGE 5 · LANDING ZONE RANKING</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            Sliding-Window Safety Scoring
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!hazardMap && (
            <span className="label-tag" style={{ color: 'var(--color-warn)' }}>⚠ Run hazard map first</span>
          )}
          {!hasResult ? (
            <button className="btn-primary" onClick={runRanking}
              disabled={running || !hazardMap}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {running ? 'RANKING…' : <><Play size={13} /> FIND LANDING ZONES</>}
            </button>
          ) : (
            <span className="label-tag" style={{ color: 'var(--color-ok)' }}>
              <CheckCircle size={11} style={{ marginRight: 4 }} />
              {landingCandidates.length} zones ranked
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Map panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 16, gap: 10, overflow: 'auto' }}>
          <div className="label-tag">
            HAZARD MAP + CANDIDATE ZONES
            {hasResult && ` · ${landingCandidates.length} candidates`}
          </div>

          {/* Render hazard map with zone markers drawn via canvas overlay */}
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <GridRenderer
              grid={hazardMap?.composite ?? baseGrid}
              cellSize={cellSize}
              palette={hazardMap ? HAZARD_PALETTE : undefined}
              overlay={overlay}
              showGridLines
            />
            {/* SVG overlay for zone circles */}
            {hasResult && hazardMap && (
              <svg
                style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
                width={hazardMap.composite.cols * cellSize}
                height={hazardMap.composite.rows * cellSize}
              >
                {landingCandidates.map((zone, zi) => {
                  const color = ZONE_COLORS[zi % ZONE_COLORS.length]
                  const isHigh = highlighted === zone.id
                  return (
                    <g key={zone.id}>
                      <circle
                        cx={zone.centerCol * cellSize + cellSize / 2}
                        cy={zone.centerRow * cellSize + cellSize / 2}
                        r={zone.radiusCells * cellSize}
                        fill="none"
                        stroke={color}
                        strokeWidth={isHigh ? 3 : 2}
                        strokeDasharray={zone.rank === 'PRIMARY' ? undefined : '4 2'}
                        opacity={isHigh ? 1 : 0.75}
                      />
                      <circle
                        cx={zone.centerCol * cellSize + cellSize / 2}
                        cy={zone.centerRow * cellSize + cellSize / 2}
                        r={4}
                        fill={color}
                      />
                      <text
                        x={zone.centerCol * cellSize + cellSize / 2 + 5}
                        y={zone.centerRow * cellSize + cellSize / 2 - 5}
                        fontSize={9}
                        fill={color}
                        fontFamily="'JetBrains Mono', monospace"
                      >
                        {zone.id.toUpperCase()}
                      </text>
                    </g>
                  )
                })}
              </svg>
            )}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 16 }}>
            {(['safe', 'caution', 'hazard'] as HazardLevel[]).map(lvl => (
              <div key={lvl} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 10, height: 10, borderRadius: 2, background: LEVEL_COLOR[lvl] }} />
                <span className="label-tag">{lvl.toUpperCase()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Zone list sidebar */}
        <div style={{
          width: 300, borderLeft: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column', overflow: 'auto',
        }}>

          {hasResult ? landingCandidates.map((zone, zi) => {
            const color = ZONE_COLORS[zi % ZONE_COLORS.length]
            const isSelected = selectedLandingZone?.id === zone.id
            return (
              <div
                key={zone.id}
                onMouseEnter={() => setHighlighted(zone.id)}
                onMouseLeave={() => setHighlighted(null)}
                style={{
                  padding: 14,
                  borderBottom: '1px solid var(--color-border)',
                  borderLeft: `3px solid ${isSelected ? color : 'transparent'}`,
                  background: highlighted === zone.id ? 'var(--color-bg-raised)' : 'transparent',
                  cursor: 'pointer',
                }}
              >
                {/* Zone header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {zone.id.toUpperCase()} · {zone.rank}
                      </div>
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 13, color: color, fontWeight: 700 }}>
                    {(zone.safetyScore * 100).toFixed(0)}%
                  </div>
                </div>

                {/* Metrics */}
                <ZoneRow label="Safety score" value={zone.safetyScore.toFixed(4)} accent />
                <ZoneRow label="Mean hazard"  value={zone.meanHazard.toFixed(3)} />
                <ZoneRow label="Max slope"    value={`${zone.maxSlope.toFixed(1)}°`} />
                <ZoneRow label="Mean roughness" value={`${zone.meanRoughness.toFixed(2)} m`} />
                <ZoneRow label="Non-safe cells" value={zone.hazardCellCount.toString()} />
                <ZoneRow label="Elevation"   value={`${zone.meanElevation.toFixed(0)} m`} />

                {/* Dominant risk */}
                <div style={{
                  marginTop: 8, padding: '4px 8px',
                  background: 'var(--color-bg-base)', borderRadius: 3,
                  fontSize: 11, color: 'var(--color-text-muted)',
                }}>
                  ▸
                  Risk: {zone.dominantRisk}
                </div>

                <button
                  className="btn-primary"
                  onClick={() => selectZone(zone)}
                  style={{ width: '100%', marginTop: 10, fontSize: 11 }}
                >
                  SELECT · PLAN NAVIGATION →
                </button>
              </div>
            )
          }) : (
            <div style={{ padding: 16, fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.7 }}>
              {hazardMap
                ? 'Press "FIND LANDING ZONES" to run the sliding-window safety ranker on the hazard map.'
                : 'Complete the hazard map before ranking landing zones.'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}



function ZoneRow({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', padding: '3px 0',
      borderBottom: '1px solid var(--color-border-dim)',
    }}>
      <span style={{ fontSize: 10, color: 'var(--color-text-label)' }}>{label}</span>
      <span className="mono" style={{ fontSize: 10, color: accent ? 'var(--color-accent)' : 'var(--color-text-primary)' }}>
        {value}
      </span>
    </div>
  )
}
