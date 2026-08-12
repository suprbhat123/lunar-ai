/**
 * features/MissionDashboard/MissionDashboard.tsx
 * Full-pipeline summary card — shown at any point via the top nav.
 */

import { CheckCircle, Circle, ArrowRight } from 'lucide-react'
import { useMissionStore, STAGE_ORDER, selectStageIndex } from '../../state/missionStore'
import type { PipelineStage } from '../../types'

const STAGE_META: Record<PipelineStage, { label: string; desc: string }> = {
  'terrain':          { label: 'Terrain Ingestion',   desc: '5 m DEM loaded and validated' },
  'super-resolution': { label: 'Super Resolution',    desc: '5m → 1m neural upscaling' },
  'analysis':         { label: 'Terrain Analysis',    desc: 'Slope · roughness · curvature' },
  'hazard-map':       { label: 'Hazard Mapping',      desc: 'AHP-weighted composite map' },
  'landing-zones':    { label: 'Landing Zone Ranking',desc: 'Multi-criteria site selection' },
  'navigation':       { label: 'Lander Navigation',   desc: 'A* powered descent guidance' },
}

export function MissionDashboard() {
  const store = useMissionStore()
  const currentIdx = selectStageIndex(store)

  return (
    <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflow: 'auto' }}>

      <div>
        <div className="label-tag" style={{ marginBottom: 4 }}>MISSION DASHBOARD · SIH1519</div>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 4 }}>
          Pipeline Progress
        </h2>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
          Generation of Hazard Map at 1 m grid spacing using 5 m spatial resolution data
        </div>
      </div>

      <hr className="divider" />

      {/* Pipeline progress */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {STAGE_ORDER.map((stage, idx) => {
          const meta = STAGE_META[stage]
          const isDone    = idx < currentIdx
          const isCurrent = idx === currentIdx
          const isPending = idx > currentIdx

          return (
            <div key={stage}
              className="panel"
              style={{
                padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 14,
                borderColor: isCurrent ? 'var(--color-accent-dim)' : undefined,
                opacity: isPending ? 0.55 : 1,
              }}
            >
              <div style={{ flexShrink: 0 }}>
                {isDone
                  ? <CheckCircle size={18} color="var(--color-ok)" />
                  : isCurrent
                    ? <ArrowRight size={18} color="var(--color-accent)" />
                    : <Circle size={18} color="var(--color-inactive)" />
                }
              </div>
              <div style={{ flex: 1 }}>
                <div style={{
                  fontSize: 13, fontWeight: 500,
                  color: isCurrent ? 'var(--color-accent)' : isDone ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  marginBottom: 2,
                }}>
                  {meta.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{meta.desc}</div>
              </div>
              <div className="label-tag" style={{
                color: isDone ? 'var(--color-ok)' : isCurrent ? 'var(--color-accent)' : 'var(--color-inactive)',
              }}>
                {isDone ? 'DONE' : isCurrent ? 'ACTIVE' : 'PENDING'}
              </div>
            </div>
          )
        })}
      </div>

      {/* Quick stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {[
          { label: 'Source resolution',  value: '5 m / pixel' },
          { label: 'Target resolution',  value: '~1 m / pixel' },
          { label: 'Grid size',          value: `${store.sourceGrid?.rows} × ${store.sourceGrid?.cols}` },
          { label: 'Pipeline stages',    value: '6 stages' },
          { label: 'Landing candidates', value: store.landingCandidates.length.toString() },
          { label: 'Active stage',       value: currentIdx + 1 + ' / 6' },
        ].map(({ label, value }) => (
          <div key={label} className="panel" style={{ padding: '10px 14px' }}>
            <div className="label-tag" style={{ marginBottom: 4 }}>{label}</div>
            <div className="mono" style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-primary)' }}>
              {value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
