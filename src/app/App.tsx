/**
 * app/App.tsx
 * Root component for the LUNAR AI SIH1519 application.
 * Wraps the MissionShell; no router needed for this single-page app.
 */

import { MissionShell } from './MissionShell'

export function App() {
  return <MissionShell />
}
