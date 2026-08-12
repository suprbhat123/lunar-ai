/**
 * pipeline/pathPlanning.ts
 *
 * A* path planner on a hazard-cost grid.
 *
 * The planner finds a path from a start cell to the target landing zone
 * that PREFERS low-hazard terrain rather than the geometrically shortest route.
 *
 * Cost function per move:
 *   moveCost = 1 + HAZARD_PENALTY × hazardScore
 *
 * where HAZARD_PENALTY makes high-hazard cells expensive to traverse,
 * causing the path to route around them even if it is geometrically longer.
 *
 * Heuristic: Euclidean distance (admissible — never overestimates).
 *
 * Allows 8-directional movement (diagonals cost √2 base).
 *
 * HAZARD_AVOIDED is set true if the path's mean hazard is noticeably lower
 * than the straight-line mean hazard, indicating a genuine detour was taken.
 */

import type { HazardMap, LandingZone, NavigationPlan, PathPoint } from '../types'

const HAZARD_PENALTY = 20   // extra cost per unit hazard score on a cell

interface ANode {
  r: number
  c: number
  g: number   // cost from start
  f: number   // g + h
  parent: ANode | null
}

function heuristic(r: number, c: number, goalR: number, goalC: number): number {
  const dr = r - goalR, dc = c - goalC
  return Math.sqrt(dr * dr + dc * dc)
}

function idx(r: number, c: number, cols: number): number {
  return r * cols + c
}

/**
 * planPath
 *
 * Run A* from startCell to the centre of targetZone on the hazard cost grid.
 *
 * @param hazardMap   Full hazard map (composite scores used as cost)
 * @param startRow    Lander entry row (e.g. grid top-left corner)
 * @param startCol    Lander entry column
 * @param targetZone  Selected landing zone
 * @returns           NavigationPlan with full path and statistics
 */
export function planPath(
  hazardMap: HazardMap,
  startRow: number,
  startCol: number,
  targetZone: LandingZone,
): NavigationPlan {
  const { rows, cols } = hazardMap.composite
  const hazardValues   = hazardMap.composite.values
  const goalR          = targetZone.centerRow
  const goalC          = targetZone.centerCol

  // Min-heap (simple binary heap) for the open set
  const open: ANode[] = []
  const gScore  = new Float32Array(rows * cols).fill(Infinity)
  const inOpen  = new Uint8Array(rows * cols)
  const closed  = new Uint8Array(rows * cols)

  function heapPush(node: ANode) {
    open.push(node)
    let i = open.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (open[parent].f <= open[i].f) break
      ;[open[parent], open[i]] = [open[i], open[parent]]
      i = parent
    }
  }

  function heapPop(): ANode | undefined {
    if (open.length === 0) return undefined
    const top = open[0]
    const last = open.pop()!
    if (open.length > 0) {
      open[0] = last
      let i = 0
      while (true) {
        const l = 2 * i + 1, r2 = 2 * i + 2
        let min = i
        if (l < open.length && open[l].f < open[min].f) min = l
        if (r2 < open.length && open[r2].f < open[min].f) min = r2
        if (min === i) break
        ;[open[i], open[min]] = [open[min], open[i]]
        i = min
      }
    }
    return top
  }

  const startNode: ANode = {
    r: startRow, c: startCol, g: 0,
    f: heuristic(startRow, startCol, goalR, goalC),
    parent: null,
  }
  gScore[idx(startRow, startCol, cols)] = 0
  heapPush(startNode)
  inOpen[idx(startRow, startCol, cols)] = 1

  // 8-directional neighbours
  const DIRS: [number, number][] = [
    [-1,0],[1,0],[0,-1],[0,1],
    [-1,-1],[-1,1],[1,-1],[1,1],
  ]

  let goalNode: ANode | null = null

  while (open.length > 0) {
    const current = heapPop()!
    const ci = idx(current.r, current.c, cols)

    if (closed[ci]) continue
    closed[ci] = 1

    if (current.r === goalR && current.c === goalC) {
      goalNode = current
      break
    }

    for (const [dr, dc] of DIRS) {
      const nr = current.r + dr
      const nc = current.c + dc
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
      const ni = idx(nr, nc, cols)
      if (closed[ni]) continue

      const isDiagonal  = dr !== 0 && dc !== 0
      const baseCost    = isDiagonal ? Math.SQRT2 : 1
      const hazardScore = hazardValues[ni]
      const moveCost    = baseCost + HAZARD_PENALTY * hazardScore

      const tentativeG = current.g + moveCost

      if (tentativeG < gScore[ni]) {
        gScore[ni] = tentativeG
        const node: ANode = {
          r: nr, c: nc,
          g: tentativeG,
          f: tentativeG + heuristic(nr, nc, goalR, goalC),
          parent: current,
        }
        heapPush(node)
        inOpen[ni] = 1
      }
    }
  }

  // Reconstruct path
  const pathCells: ANode[] = []
  let cur: ANode | null = goalNode
  while (cur) {
    pathCells.unshift(cur)
    cur = cur.parent
  }

  // If A* failed (blocked terrain), fall back to straight line
  if (pathCells.length === 0) {
    const dr = goalR - startRow, dc = goalC - startCol
    const steps = Math.max(Math.abs(dr), Math.abs(dc))
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps
      pathCells.push({
        r: Math.round(startRow + dr * t),
        c: Math.round(startCol + dc * t),
        g: 0, f: 0, parent: null,
      })
    }
  }

  // Compute straight-line mean hazard for comparison
  const straightDr  = (goalR - startRow) / Math.max(1, Math.abs(goalR - startRow) + Math.abs(goalC - startCol))
  const straightDc  = (goalC - startCol) / Math.max(1, Math.abs(goalR - startRow) + Math.abs(goalC - startCol))
  const straightLen = Math.max(Math.abs(goalR - startRow), Math.abs(goalC - startCol))
  let straightHazardSum = 0
  for (let i = 0; i <= straightLen; i++) {
    const r = Math.round(startRow + straightDr * i)
    const c = Math.round(startCol + straightDc * i)
    if (r >= 0 && r < rows && c >= 0 && c < cols)
      straightHazardSum += hazardValues[r * cols + c]
  }
  const straightMeanHazard = straightLen > 0
    ? straightHazardSum / (straightLen + 1)
    : 0

  // Build PathPoint array
  let totalHazard = 0, maxHazard = 0
  const path: PathPoint[] = pathCells.map((node, step) => {
    const h = hazardValues[node.r * cols + node.c]
    totalHazard += h
    if (h > maxHazard) maxHazard = h
    return {
      row:            node.r,
      col:            node.c,
      hazardScore:    +h.toFixed(4),
      cumulativeCost: +node.g.toFixed(2),
      step,
    }
  })

  const pathMeanHazard = path.length > 0 ? totalHazard / path.length : 0
  // Route avoided hazard if mean hazard on path is at least 15% lower than straight line
  const hazardAvoided = straightMeanHazard > 0.05 &&
    pathMeanHazard < straightMeanHazard * 0.85

  return {
    path,
    targetZone,
    totalCells:           path.length,
    totalHazardExposure:  +totalHazard.toFixed(3),
    hazardAvoided,
    maxHazardOnPath:      +maxHazard.toFixed(4),
    computedAt:           new Date().toISOString(),
  }
}

/**
 * Convenience: derive a sensible start cell for demonstration.
 * Uses the corner of the grid with the lowest hazard score.
 */
export function findLowHazardStart(hazardMap: HazardMap): [number, number] {
  const { rows, cols } = hazardMap.composite
  const h = hazardMap.composite.values
  const corners: [number, number][] = [
    [0, 0], [0, cols - 1], [rows - 1, 0], [rows - 1, cols - 1],
  ]
  let bestR = 0, bestC = 0, bestH = Infinity
  for (const [r, c] of corners) {
    const v = h[r * cols + c]
    if (v < bestH) { bestH = v; bestR = r; bestC = c }
  }
  return [bestR, bestC]
}
