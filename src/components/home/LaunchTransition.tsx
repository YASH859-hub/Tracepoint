import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface LaunchTransitionProps {
  active: boolean;
  onComplete: () => void;
}

/**
 * Skippable <1.2s transition triggered by "Launch Console":
 * Scattered particle network settles into the 6-zone enterprise topology, then opens /console.
 */
export function LaunchTransition({ active, onComplete }: LaunchTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    if (!active) {
      doneRef.current = false;
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onComplete();
    };

    if (prefersReduced) {
      const t = window.setTimeout(finish, 120);
      return () => window.clearTimeout(t);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      const t = window.setTimeout(finish, 200);
      return () => {
        window.clearTimeout(t);
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Target 6-column topology anchor coordinates
    const targets: Array<{ x: number; y: number; isAttack: boolean }> = [];
    for (let z = 0; z < 6; z++) {
      const x = width * (0.14 + z * 0.144);
      for (let r = 0; r < 3; r++) {
        const y = height * (0.3 + r * 0.2);
        targets.push({ x, y, isAttack: r === 1 });
      }
    }

    // Scattered starting positions
    const origins = targets.map((_, idx) => {
      const angle = idx * 2.39996;
      const rad = Math.max(width, height) * (0.28 + (idx % 4) * 0.1);
      return {
        x: width / 2 + Math.cos(angle) * rad,
        y: height / 2 + Math.sin(angle) * rad,
      };
    });

    const duration = 1050;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const rawT = Math.min(1, (now - start) / duration);
      const t = 1 - Math.pow(1 - rawT, 3); // smooth ease-out settle

      ctx.fillStyle = `rgba(8, 8, 10, ${rawT < 0.85 ? 1 : 1 - (rawT - 0.85) * 2})`;
      ctx.fillRect(0, 0, width, height);

      // Subtle zone column guide lines fading in
      ctx.strokeStyle = `rgba(38, 38, 43, ${(t * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1;
      for (let z = 0; z < 6; z++) {
        const x = width * (0.14 + z * 0.144);
        ctx.beginPath();
        ctx.moveTo(x - 42, height * 0.18);
        ctx.lineTo(x - 42, height * 0.82);
        ctx.stroke();
      }

      const pts = targets.map((tgt, i) => ({
        x: origins[i].x + (tgt.x - origins[i].x) * t,
        y: origins[i].y + (tgt.y - origins[i].y) * t,
        isAttack: tgt.isAttack,
      }));

      // Connect settled attack backbone across zones
      if (t > 0.32) {
        const lineAlpha = Math.min(1, (t - 0.32) / 0.5);
        for (let z = 0; z < 5; z++) {
          const a = pts[z * 3 + 1];
          const b = pts[(z + 1) * 3 + 1];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(255, 31, 61, ${(lineAlpha * 0.9).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.isAttack ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = p.isAttack ? '#FF1F3D' : '#E9E9EC';
        ctx.fill();
      }

      if (rawT >= 1) {
        finish();
      } else {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active, onComplete]);

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#08080A]"
      role="dialog"
      aria-label="Opening investigation console"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none relative z-10 text-center">
        <div className="font-doto text-2xl font-bold tracking-[0.06em] text-[#E9E9EC]">
          TRACEPOINT
        </div>
        <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E96]">
          Correlating topology graph
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          if (!doneRef.current) {
            doneRef.current = true;
            onComplete();
          }
        }}
        className="absolute right-5 top-5 z-20 inline-flex items-center gap-1.5 border border-[#26262B] bg-[#111114] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.05em] text-[#E9E9EC] hover:border-[#FF4A0A]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        Skip
      </button>
    </div>
  );
}
