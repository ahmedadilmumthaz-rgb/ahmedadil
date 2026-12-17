"use client";

import { useEffect, useRef } from "react";
import type { TimeOfDay, WeatherCondition } from "@/lib/types";

interface Props {
  timeOfDay: TimeOfDay;
  weather: WeatherCondition;
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  opacity: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

export default function HeroAtmosphere({ timeOfDay, weather }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const starCount = timeOfDay === "night" ? (weather === "clear" ? 75 : 28) : 0;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      x: width * (0.32 + Math.random() * 0.68),
      y: height * (0.04 + Math.random() * 0.44),
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0014 + Math.random() * 0.0022,
    }));

    const dropCount =
      weather === "storm" ? 130 : weather === "rain" ? 78 : 0;
    const drops: Drop[] = Array.from({ length: dropCount }, () => ({
      x: Math.random() * (width + 180),
      y: Math.random() * height,
      len: weather === "storm" ? 16 + Math.random() * 18 : 11 + Math.random() * 14,
      speed: weather === "storm" ? 12 + Math.random() * 8 : 7.5 + Math.random() * 5,
      opacity: weather === "storm" ? 0.24 + Math.random() * 0.28 : 0.16 + Math.random() * 0.22,
    }));

    let flashAlpha = 0;
    let nextFlashAt = performance.now() + 4000 + Math.random() * 5000;

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      // Night twinkling stars in upper sky area
      if (stars.length > 0) {
        for (const s of stars) {
          const twinkle = reducedMotion
            ? 0.75
            : 0.35 + 0.65 * Math.abs(Math.sin(now * s.speed + s.phase));
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(224, 240, 255, ${(twinkle * 0.85).toFixed(3)})`;
          ctx.fill();
        }
      }

      // Rain / Storm diagonal rainfall streaks
      if (drops.length > 0) {
        const angleX = weather === "storm" ? -4.2 : -2.1;
        ctx.lineWidth = weather === "storm" ? 1.25 : 1;
        for (const d of drops) {
          ctx.strokeStyle =
            timeOfDay === "sunset" || timeOfDay === "dawn"
              ? `rgba(255, 224, 194, ${d.opacity.toFixed(3)})`
              : `rgba(186, 224, 255, ${d.opacity.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + angleX * (d.len * 0.14), d.y + d.len);
          ctx.stroke();

          if (!reducedMotion) {
            d.x += angleX * (d.speed * 0.14);
            d.y += d.speed;
            if (d.y > height + 20) {
              d.y = -20 - Math.random() * 60;
              d.x = Math.random() * (width + 200);
            }
            if (d.x < -40) {
              d.x = width + 60;
            }
          }
        }
      }

      // Occasional subtle distant lightning illumination during storm
      if (weather === "storm" && !reducedMotion) {
        if (now >= nextFlashAt) {
          flashAlpha = 0.22;
          nextFlashAt = now + 5500 + Math.random() * 7500;
        }
        if (flashAlpha > 0.005) {
          const grad = ctx.createRadialGradient(
            width * 0.75,
            height * 0.16,
            10,
            width * 0.75,
            height * 0.16,
            width * 0.45
          );
          grad.addColorStop(0, `rgba(214, 236, 255, ${flashAlpha.toFixed(3)})`);
          grad.addColorStop(1, "rgba(214, 236, 255, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
          flashAlpha *= 0.86;
        }
      }

      if (!reducedMotion && (stars.length > 0 || drops.length > 0)) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [timeOfDay, weather]);

  return (
    <canvas
      ref={canvasRef}
      className="hero-weather-canvas"
      aria-hidden="true"
    />
  );
}
