/**
 * app/MissionShell.tsx
 *
 * Top-level layout shell for the SIH1519 mission-control interface.
 * Renders:
 *   1. Persistent top status bar (LUNAR AI · SIH1519 · mission stats)
 *   2. Pipeline stage sidebar navigator
 *   3. Active stage content area
 */

import { useState } from 'react'
import {
  Layers, Zap, BarChart2, AlertTriangle, Target, Navigation2,
  LayoutDashboard, ChevronRight
} from 'lucide-react'
import { useMissionStore, STAGE_ORDER, selectStageIndex } from '../state/missionStore'
import type { PipelineStage } from '../types'

// Feature screens
// MissionOverview is accessible via the Overview route — reserved for Milestone 2
import { TerrainExplorer }    from '../features/TerrainExplorer/TerrainExplorer'
import { SuperResWorkspace }  from '../features/SuperResWorkspace/SuperResWorkspace'
import { TerrainAnalysis }    from '../features/TerrainAnalysis/TerrainAnalysis'
import { HazardMap }          from '../features/HazardMap/HazardMap'
import { LandingZones }       from '../features/LandingZones/LandingZones'
import { LanderNavigation }   from '../features/LanderNavigation/LanderNavigation'
import { MissionDashboard }   from '../features/MissionDashboard/MissionDashboard'

// ── Stage navigator metadata ─────────────────────────────

const NAV_ITEMS: { stage: PipelineStage; label: string; short: string; icon: React.ReactNode }[] = [
  { stage: 'terrain',          label: 'Terrain Ingestion',    short: 'TERRAIN',     icon: <Layers      size={14} /> },
  { stage: 'super-resolution', label: 'Super Resolution',     short: 'SUPER-RES',   icon: <Zap         size={14} /> },
  { stage: 'analysis',         label: 'Terrain Analysis',     short: 'ANALYSIS',    icon: <BarChart2   size={14} /> },
  { stage: 'hazard-map',       label: 'Hazard Mapping',       short: 'HAZARD MAP',  icon: <AlertTriangle size={14} /> },
  { stage: 'landing-zones',    label: 'Landing Zone Ranking', short: 'LANDING ZONE',icon: <Target      size={14} /> },
  { stage: 'navigation',       label: 'Lander Navigation',    short: 'NAVIGATION',  icon: <Navigation2 size={14} /> },
]

// Map stage → component
function StageView({ stage }: { stage: PipelineStage }) {
  switch (stage) {
    case 'terrain':          return <TerrainExplorer />
    case 'super-resolution': return <SuperResWorkspace />
    case 'analysis':         return <TerrainAnalysis />
    case 'hazard-map':       return <HazardMap />
    case 'landing-zones':    return <LandingZones />
    case 'navigation':       return <LanderNavigation />
  }
}

export function MissionShell() {
  const store = useMissionStore()
  const [showDashboard, setShowDashboard] = useState(false)

  const currentStageIdx = selectStageIndex(store)
  const regionMeta      = store.regionMeta

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', width: '100vw', overflow: 'hidden',
      background: 'var(--color-bg-base)',
    }}>
      {/* ══════════════════════════════════════════════════════════
          TOP STATUS BAR
         ══════════════════════════════════════════════════════════ */}
      <header style={{
        height: 56,
        background: 'var(--color-bg-panel)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'center',
        padding: '0 16px',
        gap: 0,
        flexShrink: 0,
        zIndex: 100,
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingRight: 20,
                      borderRight: '1px solid var(--color-border)' }}>
          <div style={{
            width: 26, height: 26, borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 35%, #b0c8e8, #3b9eff 40%, #0a1628)',
            boxShadow: '0 0 8px rgba(59,158,255,0.4)',
            flexShrink: 0,
          }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 13, letterSpacing: '0.1em', color: 'var(--color-text-primary)' }}>
              LUNAR AI
            </div>
            <div className="label-tag" style={{ color: 'var(--color-accent)', lineHeight: 1 }}>
              SIH1519
            </div>
          </div>
        </div>

        {/* Status items */}
        <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingLeft: 20, gap: 0, overflowX: 'auto' }}>
          <StatusCell label="DATA SOURCE" value={regionMeta?.instrumentRef || '—'} mono />
          <StatusCell 
            label="DATA TYPE" 
            value={regionMeta?.dataType || '—'} 
            valueColor={regionMeta?.dataType.includes('REAL') ? 'var(--color-ok)' : 'var(--color-accent)'} 
          />
          <StatusCell label="SOURCE RESOLUTION"
            value={regionMeta
              ? `${regionMeta.sourceResolution} m / px`
              : '—'} mono />
          <StatusCell label="REGION"
            value={regionMeta ? regionMeta.name : '—'} mono />
          <StatusCell label="ELEVATION UNITS"
            value="Metres (m)" mono />
        </div>

        {/* Action Buttons & Selector */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <select
            value={regionMeta?.dataType.includes('BENCHMARK') ? 'BENCHMARK' : regionMeta?.dataType.includes('REAL') ? 'REAL_LOLA' : 'SYNTHETIC'}
            onChange={(e) => store.loadData(e.target.value as any)}
            style={{ 
              background: 'var(--color-bg-base)', color: 'var(--color-text-primary)', 
              border: '1px solid var(--color-border-dim)', borderRadius: 4,
              fontSize: 11, padding: '4px 8px', outline: 'none'
            }}
          >
            <option value="BENCHMARK">5m DEM BENCHMARK</option>
            <option value="REAL_LOLA">NASA LOLA — 118m REAL DATA</option>
            <option value="SYNTHETIC">SYNTHETIC DEM</option>
          </select>
          <button
            className="btn-ghost"
            onClick={() => setShowDashboard(v => !v)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}
          >
            <LayoutDashboard size={13} />
            {showDashboard ? 'CLOSE DASHBOARD' : 'DASHBOARD'}
          </button>
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════
          BODY: sidebar + content
         ══════════════════════════════════════════════════════════ */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── Pipeline stage sidebar ── */}
        <nav style={{
          width: 200,
          background: 'var(--color-bg-panel)',
          borderRight: '1px solid var(--color-border)',
          display: 'flex', flexDirection: 'column',
          flexShrink: 0,
          overflowY: 'auto',
        }}>
          <div style={{ padding: '12px 14px 6px', borderBottom: '1px solid var(--color-border-dim)' }}>
            <div className="label-tag">PIPELINE</div>
          </div>

          {NAV_ITEMS.map((item, idx) => {
            const isDone    = idx < currentStageIdx
            const isCurrent = idx === currentStageIdx
            const isPending = idx > currentStageIdx

            return (
              <button
                key={item.stage}
                onClick={() => {
                  setShowDashboard(false)
                  store.goToStage(item.stage)
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 14px',
                  background: isCurrent ? 'var(--color-bg-raised)' : 'transparent',
                  border: 'none',
                  borderLeft: isCurrent
                    ? '2px solid var(--color-accent)'
                    : '2px solid transparent',
                  borderBottom: '1px solid var(--color-border-dim)',
                  cursor: 'pointer',
                  width: '100%',
                  textAlign: 'left',
                  opacity: isPending ? 0.5 : 1,
                  transition: 'background 0.1s',
                }}
              >
                {/* Step number */}
                <div className="mono" style={{
                  fontSize: 10,
                  color: isDone
                    ? 'var(--color-ok)'
                    : isCurrent
                      ? 'var(--color-accent)'
                      : 'var(--color-inactive)',
                  flexShrink: 0,
                  width: 14,
                }}>
                  {isDone ? '✓' : idx + 1}
                </div>

                <div style={{ color: isCurrent ? 'var(--color-accent)' : isDone ? 'var(--color-text-secondary)' : 'var(--color-text-muted)' }}>
                  {item.icon}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11, fontWeight: isCurrent ? 600 : 400,
                    color: isCurrent ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {item.short}
                  </div>
                </div>

                {isCurrent && <ChevronRight size={12} color="var(--color-accent)" />}
              </button>
            )
          })}

          {/* Pipeline connector visual */}
          <div style={{ padding: '12px 14px', marginTop: 'auto', borderTop: '1px solid var(--color-border-dim)' }}>
            <div className="label-tag" style={{ marginBottom: 8 }}>PROGRESS</div>
            <div style={{ height: 4, background: 'var(--color-bg-base)', borderRadius: 2 }}>
              <div style={{
                height: '100%', borderRadius: 2,
                width: `${((currentStageIdx + 1) / STAGE_ORDER.length) * 100}%`,
                background: 'var(--color-accent)',
                transition: 'width 0.3s',
              }} />
            </div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 6 }}>
              Stage {currentStageIdx + 1} of {STAGE_ORDER.length}
            </div>
          </div>
        </nav>

        {/* ── Main content area ── */}
        <main style={{
          flex: 1, overflow: 'hidden',
          background: 'var(--color-bg-base)',
          position: 'relative',
        }}>
          {showDashboard
            ? <MissionDashboard />
            : <StageView stage={store.currentStage} />
          }
        </main>
      </div>
    </div>
  )
}

// ── Top bar status cell ───────────────────────────────────

function StatusCell({
  label, value, valueColor, mono = false,
}: {
  label: string
  value: string
  valueColor?: string
  mono?: boolean
}) {
  return (
    <div style={{
      padding: '0 16px',
      borderRight: '1px solid var(--color-border)',
      display: 'flex', flexDirection: 'column', justifyContent: 'center',
      height: '100%',
    }}>
      <div className="label-tag" style={{ lineHeight: 1, marginBottom: 3 }}>{label}</div>
      <div className={mono ? 'mono' : ''} style={{
        fontSize: 11, fontWeight: 500,
        color: valueColor ?? 'var(--color-text-primary)',
        whiteSpace: 'nowrap',
      }}>
        {value}
      </div>
    </div>
  )
}
