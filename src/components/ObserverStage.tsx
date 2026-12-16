import React, { useEffect, useRef, useState } from 'react';
import { INSPIRING_QUOTES } from '../data/portfolioData';

interface CubeNode {
  x: number;
  y: number;
  size: number;
  rotX: number;
  rotY: number;
  speed: number;
}

const CUBE_NODES: CubeNode[] = [
  { x: 0.24, y: 0.34, size: 54, rotX: 0.4, rotY: 0.6, speed: 0.45 },
  { x: 0.5, y: 0.5, size: 86, rotX: 0.7, rotY: 0.2, speed: 0.35 },
  { x: 0.76, y: 0.36, size: 58, rotX: 0.2, rotY: 0.9, speed: 0.52 },
  { x: 0.36, y: 0.7, size: 46, rotX: 0.9, rotY: 0.4, speed: 0.6 },
  { x: 0.66, y: 0.68, size: 64, rotX: 0.5, rotY: 0.8, speed: 0.42 },
];

const CUBE_VERTICES: [number, number, number][] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

const CUBE_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export const ObserverStage: React.FC = () => {
  const [activeQuote] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const cursorRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let visible = true;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(260, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.05 },
    );
    observer.observe(section);

    const draw = () => {
      if (visible) {
        const w = canvas.width;
        const h = canvas.height;
        const t = (performance.now() - start) / 1000;
        const lx = cursorRef.current.x * w;
        const ly = cursorRef.current.y * h;

        ctx.clearRect(0, 0, w, h);

        // Radial observer beam blending cerulean blue and neon rose
        const beam = ctx.createRadialGradient(lx, ly, 8, lx, ly, Math.max(w, h) * 0.45);
        beam.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
        beam.addColorStop(0.45, 'rgba(255, 46, 126, 0.11)');
        beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(0, 0, w, h);

        // Eye / iris reticle around pointer
        ctx.strokeStyle = 'rgba(255, 77, 148, 0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 92, 52, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Refracted 3D wireframe cubes illuminated by distance to light beam
        CUBE_NODES.forEach((node, idx) => {
          const cx = node.x * w;
          const cy = node.y * h;
          const dist = Math.hypot(cx - lx, cy - ly);
          const maxDist = Math.max(w, h) * 0.55;
          const proximity = Math.max(0.14, 1 - dist / maxDist);

          const ax = node.rotX + t * node.speed + (cursorRef.current.y - 0.5) * 0.8 + activeQuote * 0.4;
          const ay = node.rotY + t * (node.speed * 0.8) + (cursorRef.current.x - 0.5) * 0.8 + idx * 0.2;

          const cosX = Math.cos(ax);
          const sinX = Math.sin(ax);
          const cosY = Math.cos(ay);
          const sinY = Math.sin(ay);

          const projected = CUBE_VERTICES.map(([vx, vy, vz]) => {
            const x1 = vx * cosY - vz * sinY;
            const z1 = vx * sinY + vz * cosY;
            const y2 = vy * cosX - z1 * sinX;
            const z2 = vy * sinX + z1 * cosX;
            const perspective = 3.2 / (3.2 - z2 * 0.65);
            const scale = (node.size * (w / 960)) * perspective;
            return [cx + x1 * scale, cy + y2 * scale] as [number, number];
          });

          const cubeColor =
            idx % 2 === 0
              ? `rgba(56, 189, 248, ${(0.22 + proximity * 0.68).toFixed(3)})`
              : `rgba(255, 77, 148, ${(0.22 + proximity * 0.68).toFixed(3)})`;
          ctx.strokeStyle = cubeColor;
          ctx.lineWidth = proximity > 0.55 ? 1.5 : 1;
          ctx.beginPath();
          CUBE_EDGES.forEach(([a, b]) => {
            ctx.moveTo(projected[a][0], projected[a][1]);
            ctx.lineTo(projected[b][0], projected[b][1]);
          });
          ctx.stroke();
        });
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [activeQuote]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cursorRef.current.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    cursorRef.current.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Design and code philosophy"
      className="border-b border-[#FF4D94]/18 bg-cerulean-rose-dark py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left: Interactive Cursor-Light & Cubes Stage */}
          <div
            onPointerMove={handlePointerMove}
            className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-[#38BDF8]/25 bg-[#040710] min-h-[320px] sm:min-h-[400px]"
          >
            <canvas
              ref={canvasRef}
              data-testid="observer-canvas"
              className="h-full w-full min-h-[320px] sm:min-h-[400px] block"
              aria-label="Interactive light beam revealing wireframe cubes"
            />
            <div className="pointer-events-none absolute top-5 left-5 right-5 flex items-center justify-between font-mono-tabular text-[11px] tracking-[0.14em] uppercase text-[#38BDF8]">
              <span>OBSERVER · LIGHT &amp; FORM</span>
              <span className="text-[#FF4D94]">MOVE CURSOR TO ILLUMINATE</span>
            </div>
          </div>

          {/* Right: Philosophy Quote */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div>
              <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#FF4D94]">
                Design &amp; Code Philosophy
              </p>
              <blockquote
                data-testid="active-quote"
                className="mt-5 font-display italic text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-[#EDEDED] text-balance"
              >
                <span className="text-[#38BDF8]">“</span>
                {INSPIRING_QUOTES[activeQuote]}
                <span className="text-[#FF4D94]">”</span>
              </blockquote>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
