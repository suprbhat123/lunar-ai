/**
 * theme.ts
 * Centralised design tokens for the LUNAR AI mission-control interface.
 * Mirrors the CSS custom properties in index.css so TypeScript components
 * can reference tokens without magic strings.
 */

export const theme = {
  colors: {
    bgBase:    'var(--color-bg-base)',
    bgPanel:   'var(--color-bg-panel)',
    bgRaised:  'var(--color-bg-raised)',
    bgHover:   'var(--color-bg-hover)',

    border:    'var(--color-border)',
    borderDim: 'var(--color-border-dim)',

    accent:    'var(--color-accent)',
    accentDim: 'var(--color-accent-dim)',

    ok:        'var(--color-ok)',
    warn:      'var(--color-warn)',
    danger:    'var(--color-danger)',
    inactive:  'var(--color-inactive)',

    textPrimary:   'var(--color-text-primary)',
    textSecondary: 'var(--color-text-secondary)',
    textMuted:     'var(--color-text-muted)',
    textLabel:     'var(--color-text-label)',
  },

  /**
   * 12-stop terrain heatmap palette used by GridRenderer.
   * Index 0 = lowest elevation (deep crater), 11 = highest (peak).
   * Colours chosen to match ISRO standard topographic convention.
   */
  terrainPalette: [
    '#0a1628', // 0  – deep crater floor
    '#0e3255', // 1
    '#1a5c8a', // 2
    '#2e88b8', // 3
    '#52aad4', // 4
    '#7ac4e0', // 5
    '#a8d8ea', // 6
    '#d4eef7', // 7  – mid elevation
    '#f0e6c0', // 8
    '#e8b860', // 9
    '#c8742a', // 10
    '#a03010', // 11 – peak / ridge
  ] as const,

  /** Hazard overlay colours (RGBA strings for canvas rendering) */
  hazardColors: {
    safe:     'rgba(34, 197, 94,  0.55)',
    marginal: 'rgba(245, 158, 11, 0.55)',
    hazard:   'rgba(239, 68,  68, 0.65)',
  },

  fontMono: "'JetBrains Mono', 'Fira Code', monospace",
  fontSans: "'Inter', system-ui, sans-serif",
} as const

export type ThemeColors = typeof theme.colors
