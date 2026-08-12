import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { CameraMode, Telemetry } from "@/lib/lunar/mission";
import { PHASES, DURATION } from "@/lib/lunar/mission";
import { MissionIntro } from "@/components/MissionIntro";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lunar Exploration & Scientific Visualization | Selene-1" },
      {
        name: "description",
        content:
          "Interactive 3D lunar exploration and scientific visualization: real-time powered descent, procedural Moon terrain, live telemetry and surface science scanning.",
      },
      { property: "og:title", content: "Lunar Exploration & Scientific Visualization" },
      {
        property: "og:description",
        content:
          "Fly the Selene-1 lander to the Moon: procedural lunar terrain, staged descent, live telemetry and post-landing science scans.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MissionPage,
});


const EMPTY: Telemetry = {
  altitude: 0,
  vSpeed: 0,
  hSpeed: 0,
  fuel: 100,
  range: 0,
  met: 0,
  signal: 98,
  temp: -18,
  status: "STANDBY",
  phase: 0,
  progress: 0,
  landed: false,
  scanning: false,
  lat: -3.01,
  lon: 23.47,
  scans: [],
};

type Controller = Awaited<ReturnType<typeof import("@/lib/lunar/mission").createMission>>;

function fmtTime(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function Readout({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  accent?: "primary" | "accent" | "warn";
}) {
  const color =
    accent === "accent" ? "text-accent" : accent === "warn" ? "text-warn" : "text-foreground";
  return (
    <div className="min-w-0">
      <div className="label-xs truncate">{label}</div>
      <div className={`tel-num text-lg leading-tight sm:text-xl ${color}`}>
        {value}
        {unit ? <span className="ml-1 text-[0.6rem] text-muted-foreground">{unit}</span> : null}
      </div>
    </div>
  );
}

function Bar({ value, tone = "primary" }: { value: number; tone?: "primary" | "accent" | "warn" }) {
  const bg = tone === "accent" ? "bg-accent" : tone === "warn" ? "bg-warn" : "bg-primary";
  return (
    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-secondary">
      <div className={`h-full ${bg} transition-[width] duration-200`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function MissionPage() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<Controller | null>(null);
  const [tel, setTel] = useState<Telemetry>(EMPTY);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cam, setCam] = useState<CameraMode>("chase");
  const [intro, setIntro] = useState(true);


  useEffect(() => {
    let disposed = false;
    let ctrl: Controller | null = null;
    import("@/lib/lunar/mission").then(({ createMission }) => {
      if (disposed || !hostRef.current) return;
      ctrl = createMission(hostRef.current, (t) => setTel(t));
      ctrlRef.current = ctrl;
    });
    return () => {
      disposed = true;
      ctrl?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  const phase = tel.phase;
  const statusTone = tel.scanning ? "accent" : tel.landed ? "accent" : started ? "primary" : "warn";

  const mapPos = useMemo(() => {
    const x = 50 + Math.max(-48, Math.min(48, (tel.lon - 23.47) / 0.0009 / 14));
    const y = 50 + Math.max(-48, Math.min(48, (tel.lat + 3.01) / 0.0009 / 14));
    return { x, y };
  }, [tel.lat, tel.lon]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-background text-foreground">
      <div ref={hostRef} className="absolute inset-0" aria-label="3D lunar landing visualization" />

      {/* Graphics overlays */}
      <div className="hud-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="scanlines pointer-events-none absolute inset-0 opacity-60" />
      <div className="sweep-line pointer-events-none absolute inset-x-0 top-0 h-40" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,oklch(0.1_0.02_255/0.75)_100%)]" />
      <div className="glow-pulse pointer-events-none absolute left-1/2 top-1/2 size-[52vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_18%,transparent)_0%,transparent_70%)]" />

      {/* Reticle */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative size-40 sm:size-56">
          <span className="absolute left-0 top-0 size-5 border-l border-t border-primary/50" />
          <span className="absolute right-0 top-0 size-5 border-r border-t border-primary/50" />
          <span className="absolute bottom-0 left-0 size-5 border-b border-l border-primary/50" />
          <span className="absolute bottom-0 right-0 size-5 border-b border-r border-primary/50" />
          <span className="absolute left-1/2 top-1/2 h-px w-6 -translate-x-1/2 -translate-y-1/2 bg-accent/60" />
          <span className="absolute left-1/2 top-1/2 h-6 w-px -translate-x-1/2 -translate-y-1/2 bg-accent/60" />
        </div>
      </div>


      {intro && (
        <MissionIntro
          onEnter={() => {
            setIntro(false);
            ctrlRef.current?.start();
            setStarted(true);
          }}
        />
      )}

      {/* Header */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="glass pointer-events-auto rounded-lg px-3 py-2 sm:px-4 sm:py-3">
          <div className="flex items-center gap-2">
            <span className="inline-block size-2 rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
            <h1 className="text-xs font-semibold uppercase tracking-[0.2em] sm:text-sm">
              Lunar Exploration &amp; Scientific Visualization
            </h1>
          </div>
          <p className="label-xs mt-1">Selene-1 · lunar descent &amp; surface science</p>
        </div>

        <div className="glass pointer-events-auto rounded-lg px-3 py-2 text-right sm:px-4 sm:py-3">
          <div className="label-xs">Mission status</div>
          <div
            className={`tel-num text-sm font-semibold sm:text-base ${
              statusTone === "accent" ? "text-accent" : statusTone === "warn" ? "text-warn" : "text-primary"
            }`}
          >
            {tel.status}
          </div>
        </div>
      </header>

      {/* Telemetry panel */}
      <section className="glass rise-in pointer-events-auto absolute left-3 top-24 hidden w-64 rounded-xl p-4 lg:block">
        <div className="label-xs mb-3">Flight telemetry</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Readout label="Altitude" value={tel.altitude.toFixed(1)} unit="km" />
          <Readout label="Range to LZ" value={tel.range.toFixed(1)} unit="km" />
          <Readout label="Vert. velocity" value={tel.vSpeed.toFixed(1)} unit="m/s" accent={tel.vSpeed > 40 ? "warn" : "primary"} />
          <Readout label="Horiz. velocity" value={tel.hSpeed.toFixed(1)} unit="m/s" />
          <Readout label="Elapsed" value={fmtTime(tel.met)} />
          <Readout label="Temperature" value={`${tel.temp.toFixed(0)}°`} unit="C" />
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="label-xs">Propellant</span>
            <span className="tel-num text-xs">{tel.fuel.toFixed(0)}%</span>
          </div>
          <Bar value={tel.fuel} tone={tel.fuel < 25 ? "warn" : "primary"} />
        </div>
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <span className="label-xs">Signal (DSN)</span>
            <span className="tel-num text-xs">{tel.signal.toFixed(0)}%</span>
          </div>
          <Bar value={tel.signal} tone="accent" />
        </div>
      </section>

      {/* Lunar map */}
      <section className="glass rise-in pointer-events-auto absolute right-3 top-24 hidden w-56 rounded-xl p-4 lg:block">
        <div className="label-xs mb-2">Landing site · Mare Tranquillitatis</div>
        <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-border bg-secondary/60">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_28%,oklch(0.45_0.01_250)_0%,oklch(0.28_0.01_250)_55%,oklch(0.2_0.01_250)_100%)]" />
          {[
            [22, 30, 16],
            [64, 20, 10],
            [70, 62, 22],
            [34, 72, 12],
            [50, 45, 8],
          ].map(([x, y, s], i) => (
            <span
              key={i}
              className="absolute rounded-full border border-foreground/10 bg-foreground/5"
              style={{ left: `${x}%`, top: `${y}%`, width: `${s}%`, height: `${s}%` }}
            />
          ))}
          {/* radar sweep */}
          <div
            className="absolute inset-0 origin-center bg-[conic-gradient(from_0deg,color-mix(in_oklab,var(--accent)_38%,transparent)_0deg,transparent_60deg,transparent_360deg)]"
            style={{ animation: "hud-sweep 3.6s linear infinite" }}
          />
          <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-foreground/10" />
          <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-foreground/10" />
          <span
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent"
            style={{ left: "50%", top: "50%" }}
          />
          <span
            className="absolute size-2 rounded-full border border-primary/70"
            style={{
              left: `${mapPos.x}%`,
              top: `${mapPos.y}%`,
              animation: "ping-ring 1.8s ease-out infinite",
            }}
          />
          <span
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_10px_var(--primary)] transition-all duration-200"
            style={{ left: `${mapPos.x}%`, top: `${mapPos.y}%` }}
          />
        </div>
        <div className="tel-num mt-2 flex justify-between text-[0.65rem] text-muted-foreground">
          <span>{tel.lat.toFixed(3)}° N</span>
          <span>{tel.lon.toFixed(3)}° E</span>
        </div>
      </section>

      {/* Science panel */}
      {tel.scans.length > 0 && (
        <section className="glass pointer-events-auto absolute bottom-40 right-3 hidden w-56 rounded-xl p-4 lg:block">
          <div className="label-xs mb-2">Surface detections</div>
          <ul className="space-y-1.5">
            {tel.scans.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-foreground/90">{s.label}</span>
                <span className="tel-num text-[0.65rem] text-accent">OK</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Mobile compact telemetry */}
      <section className="glass pointer-events-auto absolute inset-x-3 top-[6.5rem] grid grid-cols-3 gap-3 rounded-xl p-3 lg:hidden">
        <Readout label="Alt" value={tel.altitude.toFixed(0)} unit="km" />
        <Readout label="V/S" value={tel.vSpeed.toFixed(0)} unit="m/s" />
        <Readout label="Fuel" value={tel.fuel.toFixed(0)} unit="%" accent={tel.fuel < 25 ? "warn" : "primary"} />
      </section>

      {/* Bottom control deck */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-5">
        <div className="glass pointer-events-auto mx-auto max-w-5xl rounded-xl p-3 sm:p-4">
          {/* timeline */}
          <div className="mb-3">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-gradient-to-r from-primary to-accent transition-[width] duration-200"
                style={{ width: `${tel.progress * 100}%` }}
              />
            </div>
            <div className="mt-2 hidden justify-between gap-1 sm:flex">
              {PHASES.map((p, i) => (
                <span
                  key={p}
                  className={`flex-1 truncate text-center text-[0.55rem] uppercase tracking-wider transition-colors ${
                    i < phase ? "text-accent/70" : i === phase && started ? "text-primary" : "text-muted-foreground/60"
                  }`}
                >
                  {i + 1}. {p}
                </span>
              ))}
            </div>
            <div className="mt-2 text-center text-xs uppercase tracking-[0.2em] text-primary sm:hidden">
              {phase + 1}. {PHASES[phase]}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  ctrlRef.current?.start();
                  setStarted(true);
                }}
                disabled={started}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground transition-all hover:brightness-110 disabled:opacity-40"
              >
                Start landing
              </button>
              <button
                onClick={() => setPaused(ctrlRef.current?.pause() ?? false)}
                disabled={!started}
                className="rounded-md border border-border px-4 py-2 text-xs uppercase tracking-[0.18em] transition-colors hover:bg-secondary disabled:opacity-40"
              >
                {paused ? "Resume" : "Pause"}
              </button>
              <button
                onClick={() => {
                  ctrlRef.current?.reset();
                  setStarted(false);
                  setPaused(false);
                }}
                className="rounded-md border border-border px-4 py-2 text-xs uppercase tracking-[0.18em] transition-colors hover:bg-secondary"
              >
                Reset
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="label-xs mr-1 hidden sm:inline">Camera</span>
              {(["chase", "orbit", "ground", "top"] as CameraMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    ctrlRef.current?.setCamera(m);
                    setCam(m);
                  }}
                  className={`rounded-md border px-3 py-1.5 text-[0.65rem] uppercase tracking-[0.14em] transition-colors ${
                    cam === m ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  {m}
                </button>
              ))}
              <button
                onClick={() => ctrlRef.current?.zoom(0.85)}
                className="rounded-md border border-border px-2.5 py-1.5 text-xs transition-colors hover:bg-secondary"
                aria-label="Zoom in"
              >
                +
              </button>
              <button
                onClick={() => ctrlRef.current?.zoom(1.18)}
                className="rounded-md border border-border px-2.5 py-1.5 text-xs transition-colors hover:bg-secondary"
                aria-label="Zoom out"
              >
                −
              </button>
            </div>
          </div>
          <div className="mt-2 text-center text-[0.6rem] tracking-[0.16em] text-muted-foreground/70">
            SEQUENCE T+{fmtTime(tel.met)} / T+{fmtTime(DURATION)} · {tel.scanning ? "SCIENCE OPERATIONS ACTIVE" : "NOMINAL"}
          </div>
        </div>
      </footer>
    </main>
  );
}
