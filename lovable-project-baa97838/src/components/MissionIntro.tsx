import { useEffect, useRef, useState } from "react";
import opening from "@/assets/Cinematic_sci_fi_trailer_openi.mp4.asset.json";
import techDemo from "@/assets/Cinematic_tech_demo_trailer_se.mp4.asset.json";
import climax from "@/assets/Cinematic_trailer_climax_bloc.mp4.asset.json";
import ui from "@/assets/Lunar_explorer_interface_display_202608121356.mp4.asset.json";

const CLIPS = [opening.url, ui.url, techDemo.url, climax.url];

export function MissionIntro({ onEnter }: { onEnter: () => void }) {
  const [clip, setClip] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === clip) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [clip]);

  const enter = () => {
    setLeaving(true);
    window.setTimeout(onEnter, 550);
  };

  return (
    <div
      className={`absolute inset-0 z-50 overflow-hidden bg-background transition-opacity duration-500 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      {CLIPS.map((src, i) => (
        <video
          key={src}
          ref={(el) => {
            videoRefs.current[i] = el;
          }}
          src={src}
          muted
          playsInline
          autoPlay={i === 0}
          preload="auto"
          onEnded={() => setClip((c) => (c + 1) % CLIPS.length)}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${
            i === clip ? "opacity-70" : "opacity-0"
          }`}
        />
      ))}

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,oklch(0.16_0.018_255/0.35)_0%,oklch(0.12_0.02_255/0.92)_85%)]" />

      <div className="relative flex h-full flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="label-xs animate-fade-in">Mission control · Selene programme</div>
        <h1 className="max-w-3xl animate-fade-in text-2xl font-semibold uppercase leading-tight tracking-[0.22em] sm:text-4xl">
          Lunar Exploration &amp;<br />
          <span className="text-primary">Scientific Visualization</span>
        </h1>
        <p className="max-w-xl animate-fade-in text-sm text-muted-foreground sm:text-base">
          A real-time 3D simulation of a powered lunar descent — procedural terrain, staged
          landing sequence, live telemetry and surface science operations.
        </p>
        <button
          onClick={enter}
          className="mt-2 rounded-md bg-primary px-7 py-3 text-xs font-semibold uppercase tracking-[0.22em] text-primary-foreground transition-all hover:brightness-110"
        >
          Enter mission
        </button>
        <div className="mt-4 flex gap-1.5">
          {CLIPS.map((c, i) => (
            <span
              key={c}
              className={`h-0.5 w-8 rounded-full transition-colors ${
                i === clip ? "bg-primary" : "bg-muted-foreground/30"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
