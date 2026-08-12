/**
 * state/missionStore.ts
 * Zustand store for the SIH1519 mission pipeline state.
 * MILESTONE 2: Added superResMeta field; all setter actions preserved.
 */

import { create } from 'zustand'
import type {
  Grid,
    SuperResMetadata,
  TerrainAnalysis,
  HazardMap,
  LandingZone,
  NavigationPlan,
  PipelineStage,
  MissionState,
} from '../types'
import { loadMockDem, loadRealDem, loadBenchmarkDem } from '../data/lunarDemLoader'

interface MissionActions {
  advanceStage:           () => void
  goToStage:              (stage: PipelineStage) => void
  setSuperResolvedGrid:   (grid: Grid, meta: SuperResMetadata) => void
  setTerrainAnalysis:     (analysis: TerrainAnalysis) => void
  setHazardMap:           (map: HazardMap) => void
  setLandingCandidates:   (zones: LandingZone[]) => void
  setSelectedLandingZone: (zone: LandingZone) => void
  setNavigationPlan:      (plan: NavigationPlan) => void
  resetMission:           () => void
  loadData:               (type: 'BENCHMARK' | 'REAL_LOLA' | 'SYNTHETIC') => Promise<void>
}

export const STAGE_ORDER: PipelineStage[] = [
  'terrain',
  'super-resolution',
  'analysis',
  'hazard-map',
  'landing-zones',
  'navigation',
]

const defaultData = loadMockDem()

const initialState: MissionState = {
  regionMeta:           defaultData.meta,
  sourceGrid:           defaultData.grid,
  superResolvedGrid:    null,
  superResMeta:         null,
  terrainAnalysis:      null,
  hazardMap:            null,
  landingCandidates:    [],
  selectedLandingZone:  null,
  navigationPlan:       null,
  currentStage:         'terrain',
}

export const useMissionStore = create<MissionState & MissionActions>((set, get) => ({
  ...initialState,

  advanceStage: () => {
    const idx = STAGE_ORDER.indexOf(get().currentStage)
    if (idx < STAGE_ORDER.length - 1)
      set({ currentStage: STAGE_ORDER[idx + 1] })
  },

  goToStage: (stage) => set({ currentStage: stage }),

  setSuperResolvedGrid: (grid, meta) =>
    set({ superResolvedGrid: grid, superResMeta: meta }),

  setTerrainAnalysis: (analysis) => set({ terrainAnalysis: analysis }),

  setHazardMap:           (map)  => set({ hazardMap: map }),
  setLandingCandidates:   (zones)=> set({ landingCandidates: zones }),
  setSelectedLandingZone: (zone) => set({ selectedLandingZone: zone }),
  setNavigationPlan:      (plan) => set({ navigationPlan: plan }),

  resetMission: () => set({ ...initialState }),

  loadData: async (type) => {
    let data;
    if (type === 'BENCHMARK') {
      data = loadBenchmarkDem()
    } else if (type === 'REAL_LOLA') {
      data = await loadRealDem()
    } else {
      data = loadMockDem()
    }

    if (data) {
      set({
        ...initialState,
        regionMeta: data.meta,
        sourceGrid: data.grid,
      })
    }
  }
}))

export const selectStageIndex = (s: MissionState): number =>
  STAGE_ORDER.indexOf(s.currentStage)

export const selectStageLabel = (s: MissionState): string => {
  const labels: Record<PipelineStage, string> = {
    'terrain':          'TERRAIN INGESTION',
    'super-resolution': 'SUPER RESOLUTION',
    'analysis':         'TERRAIN ANALYSIS',
    'hazard-map':       'HAZARD MAPPING',
    'landing-zones':    'LANDING ZONE RANKING',
    'navigation':       'LANDER NAVIGATION',
  }
  return labels[s.currentStage]
}
