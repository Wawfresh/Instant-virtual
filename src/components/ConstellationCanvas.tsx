import { useEffect, useRef } from "react";

interface ParticleNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  gold: boolean;
  pulse: number;
}

interface GlowOrb {
  x: number;
  y: number;
  r: number;
  hue: "gold" | "red";
  speed: number;
  phase: number;
}

export function ConstellationCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let tick = 0;
    let nodes: ParticleNode[] = [];
    let orbs: GlowOrb[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(90, Math.max(28, Math.round((width * height) / 22000)));
      nodes = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: 1 + Math.random() * 1.8,
        gold: idx % 4 === 0,
        pulse: Math.random() * Math.PI * 2,
      }));

      orbs = Array.from({ length: 4 }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 180 + Math.random() * 160,
        hue: idx % 2 === 0 ? "gold" : "red",
        speed: 0.00012 + Math.random() * 0.00018,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const maxLinkDistance = () => (width < 640 ? 110 : 150);

    const drawOrbs = () => {
      for (const orb of orbs) {
        const ox = orb.x + Math.sin(tick * orb.speed * 1000 + orb.phase) * 60;
        const oy = orb.y + Math.cos(tick * orb.speed * 800 + orb.phase) * 50;
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r);
        if (orb.hue === "gold") {
          grad.addColorStop(0, "rgba(245, 197, 66, 0.10)");
          grad.addColorStop(1, "rgba(245, 197, 66, 0)");
        } else {
          grad.addColorStop(0, "rgba(239, 68, 68, 0.10)");
          grad.addColorStop(1, "rgba(239, 68, 68, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const renderFrame = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);
      drawOrbs();

      const maxDist = maxLinkDistance();
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist > maxDist) continue;
          const alpha = (1 - dist / maxDist) * 0.35;
          ctx.strokeStyle =
            a.gold || b.gold
              ? `rgba(245, 197, 66, ${alpha})`
              : `rgba(239, 68, 68, ${alpha})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      for (const node of nodes) {
        const glow = 0.55 + Math.sin(tick * 0.04 + node.pulse) * 0.35;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fillStyle = node.gold
          ? `rgba(245, 197, 66, ${0.55 + glow * 0.3})`
          : `rgba(239, 68, 68, ${0.45 + glow * 0.3})`;
        ctx.shadowBlur = 10 * glow + 4;
        ctx.shadowColor = node.gold
          ? "rgba(245,197,66,0.7)"
          : "rgba(239,68,68,0.6)";
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    resize();
    if (prefersReduced) {
      renderFrame();
      window.cancelAnimationFrame(rafId);
    } else {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-60"
    />
  );
}
