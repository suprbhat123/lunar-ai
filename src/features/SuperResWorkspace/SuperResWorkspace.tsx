/**
 * features/SuperResWorkspace/SuperResWorkspace.tsx
 * Stage: SUPER RESOLUTION
 *
 * Runs the bilinear baseline resampling on demand and shows a side-by-side
 * before/after comparison with honest provenance labels.
 */

import { useState } from 'react'
import { Zap, ChevronRight, Info, CheckCircle } from 'lucide-react'
import { useMissionStore } from '../../state/missionStore'
import { GridRenderer } from '../../visualization/GridRenderer'
import { superResolve } from '../../pipeline/superRes'

export function SuperResWorkspace() {
  const { sourceGrid, superResolvedGrid, superResMeta, setSuperResolvedGrid, advanceStage } =
    useMissionStore()
  const [running, setRunning] = useState(false)

  if (!sourceGrid) return null

  function runSuperResolution() {
    if (!sourceGrid) return
    setRunning(true)
    // Defer to next tick so the spinner can render
    setTimeout(() => {
      const result = superResolve(sourceGrid, 5)
      setSuperResolvedGrid(result.grid, result.meta)
      setRunning(false)
    }, 50)
  }

  const hasResult = superResolvedGrid !== null && superResMeta !== null

  return (
    <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, height: '100%', overflow: 'auto' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div className="label-tag" style={{ marginBottom: 4 }}>STAGE 2 · SUPER RESOLUTION</div>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 4 }}>
            5 m → ~1 m DEM Reconstruction
          </h2>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
            Baseline: bilinear resampling · SR model integration pending
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {!hasResult ? (
            <button
              className="btn-primary"
              onClick={runSuperResolution}
              disabled={running}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              {running ? 'PROCESSING…' : <><Zap size={13} /> RUN RESAMPLING</>}
            </button>
          ) : (
            <button
              className="btn-primary"
              onClick={advanceStage}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <CheckCircle size={13} /> PROCEED TO ANALYSIS <ChevronRight size={13} />
            </button>
          )}
        </div>
      </div>

      <hr className="divider" />

      {/* ── Scientific Honesty Banner ── */}
      <div style={{
        background: '#1a2030',
        border: '1px solid #2d4070',
        borderRadius: 4,
        padding: '8px 14px',
        display: 'flex', alignItems: 'flex-start', gap: 10,
      }}>
        <Info size={14} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 1 }} />
        <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--color-accent)' }}>Method: Bilinear Baseline Resampling.</strong>{' '}
          Interpolation produces a denser grid but does NOT create new elevation measurements.
          The 1 m reconstructed grid improves spatial sampling density for downstream analysis.
          Future milestone: replace with a trained SRCNN/ESRGAN model for genuine feature enhancement.
        </div>
      </div>

      {/* ── Side-by-side grids ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* LEFT — 5 m source */}
        <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="label-tag">LEFT: {sourceGrid.resolution}m INPUT DEM</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GridRenderer grid={sourceGrid} cellSize={8} showGridLines />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
            <StatBox label="SOURCE CELLS"     value={`${sourceGrid.rows} × ${sourceGrid.cols}`} />
            <StatBox label="INPUT RESOLUTION" value={`${sourceGrid.resolution}m`} />
          </div>
        </div>

        {/* RIGHT — 1 m reconstructed */}
        <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="label-tag">RIGHT: {superResMeta?.outputResolutionM || 1}m RECONSTRUCTED GRID</div>
            {hasResult && <span className="label-tag" style={{ color: 'var(--color-ok)' }}>● COMPUTED</span>}
          </div>

          {hasResult && superResolvedGrid && superResMeta ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <GridRenderer
                  grid={superResolvedGrid}
                  cellSize={2}
                  showGridLines
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                <StatBox label="OUTPUT CELLS"      value={`${superResolvedGrid.rows} × ${superResolvedGrid.cols}`} />
                <StatBox label="OUTPUT RESOLUTION" value={`${superResMeta.outputResolutionM.toFixed(2).replace(/\.00$/, '')}m`} />
                <StatBox label="UPSCALE FACTOR"    value={`${superResMeta.scaleFactor}×`} accent />
                <StatBox label="METHOD"            value="Baseline Reconstruction — Bilinear" />
              </div>
            </>
          ) : (
            <div style={{
              flex: 1, minHeight: 200,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              background: 'var(--color-bg-base)', borderRadius: 3,
              border: '1px dashed var(--color-border)',
              gap: 10,
            }}>
              {running ? (
                <>
                  <Zap size={28} color="var(--color-accent)" />
                  <div className="label-tag" style={{ color: 'var(--color-accent)' }}>PROCESSING…</div>
                </>
              ) : (
                <>
                  <Zap size={28} color="var(--color-inactive)" />
                  <div className="label-tag">PRESS "RUN RESAMPLING" TO COMPUTE</div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Improvement summary ── */}
      {hasResult && superResMeta && (
        <div className="panel" style={{ padding: 14 }}>
          <div className="label-tag" style={{ marginBottom: 10 }}>SPATIAL SAMPLING IMPROVEMENT</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            <StatBox label="Input cells"    value={`${superResMeta.sourceRows * superResMeta.sourceCols}`} />
            <StatBox label="Output cells"   value={`${superResMeta.outputRows * superResMeta.outputCols}`} accent />
            <StatBox label="Density factor" value={`${superResMeta.scaleFactor ** 2}×`} accent />
            <StatBox label="Method"         value="Bilinear baseline · not AI SR" />
          </div>
          <div style={{ marginTop: 10, fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.6 }}>
            The reconstructed 1 m grid provides {superResMeta.scaleFactor ** 2}× more cells for terrain
            analysis, improving slope and roughness resolution. Interpolated values do not represent
            independently measured ground elevations.
          </div>
        </div>
      )}
    </div>
  )
}

function StatBox({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div style={{ padding: '6px 10px', background: 'var(--color-bg-base)', borderRadius: 3 }}>
      <div className="label-tag" style={{ marginBottom: 3 }}>{label}</div>
      <div className="mono" style={{ fontSize: 12, color: accent ? 'var(--color-accent)' : 'var(--color-text-primary)' }}>
        {value}
      </div>
    </div>
  )
}
