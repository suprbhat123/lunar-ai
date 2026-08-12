/**
 * features/MissionOverview/MissionOverview.tsx
 * Landing stage of the SIH1519 pipeline.
 * Shows mission metadata, DEM statistics, and a terrain preview.
 */

import { useState } from 'react'
import { MapPin, Layers, BarChart2, ChevronRight, Activity } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'

export function MissionOverview() {
  const { sourceGrid, regionMeta, advanceStage } = useMissionStore()
    const [hovered, setHovered] = useState<{ row: number; col: number; value: number } | null>(null)

  if (!sourceGrid) return null

  const elevRange = sourceGrid.max - sourceGrid.min

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflow: 'auto', padding: 20 }}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 4 }}>SIH1519 · MISSION OVERVIEW</div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 2 }}>
            {regionMeta?.name || 'Unknown Region'}
          </h2>
          <div style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>
            {regionMeta?.bodyName || 'Moon'} · {regionMeta?.coordinateSystem || 'Unknown'}
          </div>
        </div>
        <button
          className="btn-primary"
          onClick={advanceStage}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          BEGIN PIPELINE <ChevronRight size={14} />
        </button>
      </div>

      <hr className="divider" />

      {/* ── Two-column layout ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 16, flexGrow: 1 }}>

        {/* LEFT — Terrain preview */}
        <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={11} /> SOURCE DEM PREVIEW
            </div>
            <span className="label-tag" style={{ color: 'var(--color-accent)' }}>
              {regionMeta?.sourceResolution || 5} m/px
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GridRenderer
              grid={sourceGrid}
              cellSize={13}
              showGridLines
              onCellHover={(row, col, value) => setHovered({ row, col, value })}
            />
          </div>

          {/* Hover readout */}
          <div style={{
            background: 'var(--color-bg-base)',
            border: '1px solid var(--color-border-dim)',
            borderRadius: 3,
            padding: '6px 12px',
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            color: hovered ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
            minHeight: 28,
          }} className="mono">
            {hovered
              ? `R:${hovered.row.toString().padStart(2, '0')}  C:${hovered.col.toString().padStart(2, '0')}  Δh: ${hovered.value > 0 ? '+' : ''}${hovered.value.toFixed(1)} m`
              : 'Hover over terrain to inspect elevation'}
          </div>

          {/* Colour scale bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="label-tag">{sourceGrid.min.toFixed(0)} m</span>
            <div style={{
              flex: 1, height: 8, borderRadius: 4,
              background: 'linear-gradient(to right, #0a1628, #1a5c8a, #7ac4e0, #f0e6c0, #e8b860, #a03010)',
            }} />
            <span className="label-tag">{sourceGrid.max.toFixed(0)} m</span>
          </div>
        </div>

        {/* RIGHT — Metadata panels */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Region info */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 12 }}>
              <MapPin size={11} /> REGION METADATA
            </div>
            <MetaRow label="Instrument"  value={regionMeta?.instrumentRef || 'Unknown'} />
            <MetaRow label="Data type"   value={regionMeta?.dataType || 'Unknown'} />
            <MetaRow label="Area"        value={regionMeta?.areaCovered || 'Unknown'} />
            <MetaRow label="Grid cells"  value={regionMeta?.totalCells?.toLocaleString() || 'Unknown'} />
            <MetaRow label="Src res."    value={`${regionMeta?.sourceResolution || 5} m/px`} />
            <MetaRow label="Target res." value={`${regionMeta?.targetResolutionM || 1} m/px`} />
          </div>

          {/* Bounding box */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="label-tag" style={{ marginBottom: 12 }}>BOUNDING BOX</div>
            <MetaRow label="Lat N" value={`${sourceGrid.bounds.latNorth.toFixed(4)}°`} mono />
            <MetaRow label="Lat S" value={`${sourceGrid.bounds.latSouth.toFixed(4)}°`} mono />
            <MetaRow label="Lon W" value={`${sourceGrid.bounds.lonWest.toFixed(4)}°`} mono />
            <MetaRow label="Lon E" value={`${sourceGrid.bounds.lonEast.toFixed(4)}°`} mono />
          </div>

          {/* Elevation statistics */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 12 }}>
              <BarChart2 size={11} /> ELEVATION STATISTICS
            </div>
            <MetaRow label="Min"   value={`${sourceGrid.min.toFixed(1)} m`} mono />
            <MetaRow label="Max"   value={`${sourceGrid.max.toFixed(1)} m`} mono />
            <MetaRow label="Range" value={`${elevRange.toFixed(1)} m`} mono accent />
            <MetaRow label="Dims"  value={`${sourceGrid.rows} × ${sourceGrid.cols} cells`} mono />
          </div>

          {/* Pipeline status */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="label-tag" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 12 }}>
              <Activity size={11} /> PIPELINE READINESS
            </div>
            <StatusRow label="Source DEM"        ok />
            <StatusRow label="Super Resolution"  ok={false} />
            <StatusRow label="Terrain Analysis"  ok={false} />
            <StatusRow label="Hazard Map"         ok={false} />
            <StatusRow label="Landing Zones"      ok={false} />
            <StatusRow label="Navigation Plan"    ok={false} />
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Small display helpers ──────────────────────────────────

function MetaRow({
  label, value, mono = false, accent = false,
}: { label: string; value: string; mono?: boolean; accent?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '4px 0', borderBottom: '1px solid var(--color-border-dim)',
    }}>
      <span style={{ fontSize: 11, color: 'var(--color-text-label)' }}>{label}</span>
      <span style={{
        fontSize: 11,
        fontFamily: mono ? 'var(--font-mono)' : undefined,
        color: accent ? 'var(--color-accent)' : 'var(--color-text-primary)',
      }}>
        {value}
      </span>
    </div>
  )
}

function StatusRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '4px 0', borderBottom: '1px solid var(--color-border-dim)',
    }}>
      <span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{label}</span>
      <span style={{
        fontSize: 10,
        fontFamily: "'JetBrains Mono', monospace",
        color: ok ? 'var(--color-ok)' : 'var(--color-inactive)',
        letterSpacing: '0.05em',
      }}>
        {ok ? '● READY' : '○ PENDING'}
      </span>
    </div>
  )
}
