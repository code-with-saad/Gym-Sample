"use client";

import { useEffect, useState, useRef } from "react";
import { defaultGymConfig } from "@/config/gym.config";

interface PreloaderProps {
  gymName?: string;
  tagline?: string;
}

export default function Preloader({
  gymName = defaultGymConfig.name,
  tagline = defaultGymConfig.tagline,
}: PreloaderProps) {
  const [count, setCount] = useState(1);
  const [visible, setVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // Check prefers-reduced-motion
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.setAttribute("data-preloader", "done");
      const id = requestAnimationFrame(() => setVisible(false));
      return () => cancelAnimationFrame(id);
    }

    // Check sessionStorage
    try {
      if (sessionStorage.getItem("gym_preloader_seen")) {
        document.documentElement.setAttribute("data-preloader", "done");
        const id = requestAnimationFrame(() => setVisible(false));
        return () => cancelAnimationFrame(id);
      }
    } catch {
      // sessionStorage not available
    }

    document.documentElement.setAttribute("data-preloader", "pending");
    document.body.style.overflow = "hidden";

    // Single timeline with per-frame delta clamped to 40ms
    const TO_90_MS = 2400;
    const MAX_HOLD_90_MS = 6000;
    const TO_100_MS = 300;
    const HOLD_100_MS = 300;
    const EXIT_MS = 700;

    type Phase = "to90" | "hold90" | "to100" | "hold100" | "exit";
    let phase: Phase = "to90";
    let phaseTime = 0;
    let lastTime: number | null = null;
    let lastDisplayed = 1;
    let cancelled = false;

    const updateCount = (val: number) => {
      if (val !== lastDisplayed) {
        lastDisplayed = val;
        setCount(val);
      }
    };

    const tick = (now: number) => {
      if (cancelled) return;

      if (lastTime === null) {
        lastTime = now;
      }
      const dt = Math.min(40, Math.max(0, now - lastTime));
      lastTime = now;
      phaseTime += dt;

      if (phase === "to90") {
        const progress = Math.min(phaseTime / TO_90_MS, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const val = Math.max(1, Math.min(90, Math.round(1 + eased * 89)));
        updateCount(val);

        if (progress >= 1) {
          updateCount(90);
          phase = "hold90";
          phaseTime = 0;
        }
      } else if (phase === "hold90") {
        updateCount(90);
        if (document.readyState === "complete" || phaseTime >= MAX_HOLD_90_MS) {
          phase = "to100";
          phaseTime = 0;
        }
      } else if (phase === "to100") {
        const progress = Math.min(phaseTime / TO_100_MS, 1);
        const val = Math.max(90, Math.min(100, Math.round(90 + progress * 10)));
        updateCount(val);

        if (progress >= 1) {
          updateCount(100);
          phase = "hold100";
          phaseTime = 0;
        }
      } else if (phase === "hold100") {
        if (phaseTime >= HOLD_100_MS) {
          setIsExiting(true);
          document.body.style.overflow = "";
          phase = "exit";
          phaseTime = 0;
        }
      } else if (phase === "exit") {
        if (phaseTime >= EXIT_MS) {
          setVisible(false);
          document.documentElement.setAttribute("data-preloader", "done");
          try {
            sessionStorage.setItem("gym_preloader_seen", "true");
          } catch {
            // Ignore
          }
          return;
        }
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
      document.body.style.overflow = "";
    };
  }, []);

  if (!visible) return null;

  const nameParts = gymName.trim().split(" ");
  const firstPart = nameParts.slice(0, -1).join(" ") || nameParts[0];
  const lastPart = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "";

  return (
    <div
      aria-hidden="true"
      className={`preloader-overlay fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[var(--bg-main)] px-4 select-none pointer-events-auto ${
        isExiting ? "preloader-exit-active" : ""
      }`}
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="flex flex-col items-center justify-center text-center max-w-xl mx-auto w-full px-6 preloader-brand-fade">
        {/* Title */}
        <h1 className="font-heading text-2xl sm:text-5xl md:text-6xl text-[var(--text-primary)] leading-tight tracking-wider uppercase m-0 max-h-[4.5em] overflow-hidden break-words line-clamp-3">
          {lastPart ? (
            <>
              {firstPart}{" "}
              <span className="bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] bg-clip-text text-transparent inline-block">
                {lastPart}
              </span>
            </>
          ) : (
            <span className="bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] bg-clip-text text-transparent inline-block">
              {gymName}
            </span>
          )}
        </h1>

        {/* Subtitle */}
        {tagline && (
          <p className="font-body text-[10px] sm:text-xs tracking-[0.2em] sm:tracking-[0.25em] text-[var(--text-muted)] uppercase mt-2 mb-8 font-medium px-2">
            {tagline}
          </p>
        )}

        {/* Counter Number */}
        <div className="font-heading text-6xl sm:text-7xl md:text-8xl text-[var(--accent)] mb-6 tabular-nums tracking-wider leading-none">
          {count}
        </div>
      </div>

      {/* Thin full-width progress bar along bottom edge synced to count */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--border-subtle)] overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)]"
          style={{ width: `${count}%` }}
        />
      </div>
    </div>
  );
}
