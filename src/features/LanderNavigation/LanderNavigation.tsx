/**
 * features/LanderNavigation/LanderNavigation.tsx
 * Stage: NAVIGATION
 *
 * Runs A* path planning and animates the lander along the computed path.
 * Shows hazard map underneath, path overlay via SVG, live telemetry.
 */

import { useState, useEffect, useRef } from 'react'
import { Navigation2, Play, RotateCcw, AlertTriangle, CheckCircle } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'
import { planPath, findLowHazardStart } from '../../pipeline/pathPlanning'
import type { HazardLevel } from '../../types'

const HAZARD_PALETTE = [
  '#052010', '#0a4020', '#156030', '#208040', '#40a060',
  '#80c080', '#c8e0a0', '#f0e060', '#e8a020', '#e05010',
  '#c02010', '#800010',
] as const

const LEVEL_COLOR: Record<HazardLevel, string> = {
  safe:    'rgba(34, 197, 94,  0.40)',
  caution: 'rgba(245, 158, 11, 0.50)',
  hazard:  'rgba(239, 68,  68, 0.60)',
}

const ANIMATION_INTERVAL_MS = 80   // ms per step during playback

export function LanderNavigation() {
  const {
    sourceGrid, superResolvedGrid, hazardMap,
    selectedLandingZone, navigationPlan, setNavigationPlan,
  } = useMissionStore()

  const [running, setRunning]       = useState(false)
  const [animStep, setAnimStep]     = useState(0)
  const [animating, setAnimating]   = useState(false)
  const animRef                     = useRef<ReturnType<typeof setInterval> | null>(null)

  const baseGrid = superResolvedGrid ?? sourceGrid
  if (!baseGrid || !selectedLandingZone) return (
    <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>
      <Navigation2 size={32} style={{ marginBottom: 12 }} />
      <div>Select a landing zone to plan navigation.</div>
    </div>
  )

  function computePath() {
    if (!hazardMap || !selectedLandingZone) return
    setRunning(true)
    const zone = selectedLandingZone
    setTimeout(() => {
      const [startR, startC] = findLowHazardStart(hazardMap)
      const plan = planPath(hazardMap, startR, startC, zone)
      setNavigationPlan(plan)
      setAnimStep(0)
      setRunning(false)
    }, 50)
  }

  function startAnimation() {
    if (!navigationPlan || animating) return
    setAnimStep(0)
    setAnimating(true)
  }

  function resetAnimation() {
    if (animRef.current) clearInterval(animRef.current)
    setAnimating(false)
    setAnimStep(0)
  }

  useEffect(() => {
    if (!animating || !navigationPlan) return
    animRef.current = setInterval(() => {
      setAnimStep(prev => {
        const next = prev + 1
        if (next >= navigationPlan.path.length) {
          clearInterval(animRef.current!)
          setAnimating(false)
          return prev
        }
        return next
      })
    }, ANIMATION_INTERVAL_MS)
    return () => { if (animRef.current) clearInterval(animRef.current) }
  }, [animating, navigationPlan])

  const hasPath = !!navigationPlan

  // Classification overlay
  const overlay = hazardMap
    ? (() => {
        const { rows, cols } = hazardMap.composite
        return Array.from({ length: rows * cols }, (_, i) => {
          const r = Math.floor(i / cols), c = i % cols
          return LEVEL_COLOR[hazardMap.classification[r][c]]
        })
      })()
    : undefined

  const grid = hazardMap?.composite ?? baseGrid
  const cellSize = grid.cols > 100 ? 3 : grid.cols > 50 ? 5 : 9

  const currentPoint = navigationPlan?.path[animStep]
  const progress     = hasPath ? (animStep + 1) / navigationPlan!.path.length : 0
  const currentHazardScore = currentPoint?.hazardScore ?? 0
  const currentHazardLevel: HazardLevel =
    currentHazardScore < (hazardMap?.config.safeMaxScore ?? 0.35)   ? 'safe'
    : currentHazardScore > (hazardMap?.config.hazardMinScore ?? 0.65) ? 'hazard'
    : 'caution'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Top bar */}
      <div style={{
        padding: '10px 20px', borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 2 }}>STAGE 6 · LANDER NAVIGATION</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            A* Hazard-Weighted Path Planning
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!hasPath ? (
            <button className="btn-primary" onClick={computePath}
              disabled={running || !hazardMap}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {running ? 'PLANNING…' : <><Navigation2 size={13} /> PLAN PATH</>}
            </button>
          ) : !animating ? (
            <button className="btn-primary" onClick={startAnimation}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Play size={13} /> START NAVIGATION
            </button>
          ) : (
            <button className="btn-ghost" onClick={resetAnimation}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={13} /> RESET
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Map with path overlay */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 16, gap: 10, overflow: 'auto' }}>
          <div className="label-tag">HAZARD MAP · PLANNED PATH · LANDER POSITION</div>

          <div style={{ position: 'relative', display: 'inline-block' }}>
            <GridRenderer
              grid={grid}
              cellSize={cellSize}
              palette={hazardMap ? HAZARD_PALETTE : undefined}
              overlay={overlay}
              showGridLines
            />

            {/* SVG path + lander overlay */}
            {hasPath && (
              <svg
                style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
                width={grid.cols * cellSize}
                height={grid.rows * cellSize}
              >
                {/* Full path line (grey) */}
                <polyline
                  points={navigationPlan!.path.map(p =>
                    `${p.col * cellSize + cellSize / 2},${p.row * cellSize + cellSize / 2}`
                  ).join(' ')}
                  fill="none"
                  stroke="rgba(255,255,255,0.25)"
                  strokeWidth={1.5}
                />

                {/* Traversed path (colour by hazard) */}
                {navigationPlan!.path.slice(0, animStep + 1).map((p, i) => {
                  if (i === 0) return null
                  const prev = navigationPlan!.path[i - 1]
                  const h    = p.hazardScore
                  const r    = Math.round(255 * Math.min(1, h * 2))
                  const g    = Math.round(255 * Math.min(1, (1 - h) * 2))
                  return (
                    <line key={i}
                      x1={prev.col * cellSize + cellSize / 2}
                      y1={prev.row * cellSize + cellSize / 2}
                      x2={p.col * cellSize + cellSize / 2}
                      y2={p.row * cellSize + cellSize / 2}
                      stroke={`rgb(${r},${g},40)`}
                      strokeWidth={2.5}
                    />
                  )
                })}

                {/* Start marker */}
                {navigationPlan!.path[0] && (() => {
                  const s = navigationPlan!.path[0]
                  return (
                    <g>
                      <circle cx={s.col * cellSize + cellSize / 2} cy={s.row * cellSize + cellSize / 2}
                        r={6} fill="#3b9eff" stroke="white" strokeWidth={1.5} />
                      <text x={s.col * cellSize + cellSize / 2 + 8} y={s.row * cellSize + cellSize / 2 + 4}
                        fontSize={8} fill="white" fontFamily="monospace">START</text>
                    </g>
                  )
                })()}

                {/* Target marker */}
                {(() => {
                  const t = selectedLandingZone
                  return (
                    <g>
                      <circle cx={t.centerCol * cellSize + cellSize / 2} cy={t.centerRow * cellSize + cellSize / 2}
                        r={t.radiusCells * cellSize} fill="none" stroke="#22c55e" strokeWidth={2} />
                      <circle cx={t.centerCol * cellSize + cellSize / 2} cy={t.centerRow * cellSize + cellSize / 2}
                        r={5} fill="#22c55e" />
                    </g>
                  )
                })()}

                {/* Lander position */}
                {currentPoint && (() => {
                  const lx = currentPoint.col * cellSize + cellSize / 2
                  const ly = currentPoint.row * cellSize + cellSize / 2
                  const col = currentHazardLevel === 'safe' ? '#22c55e'
                    : currentHazardLevel === 'caution' ? '#f59e0b' : '#ef4444'
                  return (
                    <g>
                      <circle cx={lx} cy={ly} r={8} fill={col} opacity={0.85} stroke="white" strokeWidth={1.5} />
                      <text x={lx} y={ly + 4} textAnchor="middle" fontSize={8} fill="white" fontFamily="monospace">
                        ✦
                      </text>
                    </g>
                  )
                })()}
              </svg>
            )}
          </div>
        </div>

        {/* Telemetry sidebar */}
        <div style={{
          width: 260, borderLeft: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column', overflow: 'auto',
        }}>

          {/* Target zone */}
          <TeleSection title="TARGET ZONE">
            <TeleRow label="Zone ID"   value={selectedLandingZone.id.toUpperCase()} />
            <TeleRow label="Rank"      value={selectedLandingZone.rank} />
            <TeleRow label="Safety"    value={`${(selectedLandingZone.safetyScore * 100).toFixed(0)}%`} accent />
            <TeleRow label="Max slope" value={`${selectedLandingZone.maxSlope.toFixed(1)}°`} />
          </TeleSection>

          {/* Live telemetry */}
          {hasPath && (
            <TeleSection title="LIVE TELEMETRY">
              <TeleRow label="Step"         value={`${animStep + 1} / ${navigationPlan!.path.length}`} />
              <TeleRow label="Progress"     value={`${(progress * 100).toFixed(0)}%`} accent />
              <TeleRow label="Current hazard" value={currentHazardScore.toFixed(4)} />
              <TeleRow label="Status"       value={currentHazardLevel.toUpperCase()} />

              {/* Progress bar */}
              <div style={{ marginTop: 8, height: 4, background: 'var(--color-bg-base)', borderRadius: 2 }}>
                <div style={{
                  height: '100%', width: `${progress * 100}%`,
                  background: currentHazardLevel === 'safe' ? 'var(--color-ok)'
                    : currentHazardLevel === 'caution' ? 'var(--color-warn)' : 'var(--color-danger)',
                  borderRadius: 2, transition: 'width 0.1s',
                }} />
              </div>
            </TeleSection>
          )}

          {/* Path statistics */}
          {hasPath && (
            <TeleSection title="PATH STATISTICS">
              <TeleRow label="Total waypoints"  value={navigationPlan!.path.length.toString()} />
              <TeleRow label="Max hazard"       value={navigationPlan!.maxHazardOnPath.toFixed(4)} />
              <TeleRow label="Total hazard exp."value={navigationPlan!.totalHazardExposure.toFixed(3)} />

              {navigationPlan!.hazardAvoided && (
                <div style={{
                  marginTop: 10, padding: '6px 10px',
                  background: '#14532d33',
                  border: '1px solid var(--color-ok)',
                  borderRadius: 3, display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <CheckCircle size={12} color="var(--color-ok)" />
                  <span style={{ fontSize: 11, color: 'var(--color-ok)', fontWeight: 600 }}>
                    HAZARD AVOIDED
                  </span>
                </div>
              )}

              {!navigationPlan!.hazardAvoided && (
                <div style={{
                  marginTop: 10, padding: '6px 10px',
                  background: '#1a1a0a33',
                  border: '1px solid var(--color-warn)',
                  borderRadius: 3, display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <AlertTriangle size={12} color="var(--color-warn)" />
                  <span style={{ fontSize: 11, color: 'var(--color-warn)' }}>
                    LOW HAZARD ROUTE
                  </span>
                </div>
              )}
            </TeleSection>
          )}

          {!hasPath && (
            <div style={{ padding: 14, fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.7 }}>
              Press "PLAN PATH" to run A* hazard-weighted pathfinding from the
              lowest-hazard corner to the selected landing zone.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TeleSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: 12, borderBottom: '1px solid var(--color-border)' }}>
      <div className="label-tag" style={{ marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  )
}

function TeleRow({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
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
