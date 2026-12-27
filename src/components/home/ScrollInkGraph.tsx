import { useEffect, useRef } from 'react';
import { type MotionValue } from 'motion/react';

interface GraphNodeDef {
  id: number;
  sx: number; // scattered normalized x
  sy: number;
  tx: number; // target graph normalized x
  ty: number;
  label: string;
  attack: boolean;
}

const NODES: GraphNodeDef[] = [
  { id: 0, sx: 0.08, sy: 0.78, tx: 0.09, ty: 0.5, label: '203.0.113.47', attack: true },
  { id: 1, sx: 0.21, sy: 0.14, tx: 0.26, ty: 0.3, label: 'idp-sso-01', attack: true },
  { id: 2, sx: 0.29, sy: 0.85, tx: 0.26, ty: 0.72, label: 'cld-vpn-gw', attack: true },
  { id: 3, sx: 0.44, sy: 0.22, tx: 0.45, ty: 0.5, label: 'wks-fin-104', attack: true },
  { id: 4, sx: 0.53, sy: 0.86, tx: 0.62, ty: 0.22, label: 'idp-dir-02', attack: false },
  { id: 5, sx: 0.62, sy: 0.12, tx: 0.64, ty: 0.52, label: 'srv-app-03', attack: true },
  { id: 6, sx: 0.68, sy: 0.88, tx: 0.62, ty: 0.8, label: 'srv-api-02', attack: false },
  { id: 7, sx: 0.82, sy: 0.2, tx: 0.81, ty: 0.36, label: 'db-finance-01', attack: true },
  { id: 8, sx: 0.88, sy: 0.82, tx: 0.81, ty: 0.72, label: 'cld-obj-stage', attack: true },
  { id: 9, sx: 0.94, sy: 0.46, tx: 0.93, ty: 0.56, label: '203.0.113.194', attack: true },
  // Background scatter dots
  { id: 10, sx: 0.14, sy: 0.32, tx: 0.16, ty: 0.18, label: '', attack: false },
  { id: 11, sx: 0.36, sy: 0.64, tx: 0.39, ty: 0.82, label: '', attack: false },
  { id: 12, sx: 0.49, sy: 0.08, tx: 0.48, ty: 0.16, label: '', attack: false },
  { id: 13, sx: 0.75, sy: 0.42, tx: 0.73, ty: 0.15, label: '', attack: false },
  { id: 14, sx: 0.86, sy: 0.6, tx: 0.89, ty: 0.85, label: '', attack: false },
];

const EDGES: Array<[number, number, boolean]> = [
  [0, 1, true],
  [1, 2, true],
  [2, 3, true],
  [3, 4, false],
  [3, 5, true],
  [3, 6, false],
  [5, 7, true],
  [5, 8, true],
  [8, 9, true],
  [1, 10, false],
  [2, 11, false],
  [4, 12, false],
  [7, 13, false],
  [6, 14, false],
];

/**
 * Off-white editorial canvas where scattered event dots gather into a
 * branching ink-like attack graph directly driven by scroll progress.
 */
export function ScrollInkGraph({ progress }: { progress: MotionValue<number> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 800;
    let height = 380;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(300, rect.width);
      height = Math.max(240, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(progress.get());
    };

    const ease = (t: number) => 1 - Math.pow(1 - t, 3);

    const draw = (rawP: number) => {
      const p = Math.max(0, Math.min(1, rawP));
      const gather = ease(Math.min(1, p * 1.18));
      const lineAlpha = Math.max(0, Math.min(1, (p - 0.16) / 0.55));
      const labelAlpha = Math.max(0, Math.min(1, (p - 0.42) / 0.42));

      ctx.clearRect(0, 0, width, height);

      // Faint ink drafting grid
      ctx.strokeStyle = 'rgba(8, 8, 10, 0.055)';
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const pos = NODES.map((n) => ({
        x: (n.sx + (n.tx - n.sx) * gather) * width,
        y: (n.sy + (n.ty - n.sy) * gather) * height,
        label: n.label,
        attack: n.attack,
      }));

      // Branching ink curves
      if (lineAlpha > 0.01) {
        for (const [ai, bi, isAttack] of EDGES) {
          const a = pos[ai];
          const b = pos[bi];
          const midX = (a.x + b.x) / 2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.bezierCurveTo(midX, a.y, midX, b.y, b.x, b.y);
          if (isAttack) {
            ctx.strokeStyle = `rgba(255, 31, 61, ${(lineAlpha * 0.92).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
          } else {
            ctx.strokeStyle = `rgba(17, 17, 20, ${(lineAlpha * 0.34).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Nodes
      for (const n of pos) {
        if (n.attack) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 4.5 + gather * 2, 0, Math.PI * 2);
          ctx.fillStyle = p > 0.35 ? '#FF1F3D' : '#111114';
          ctx.fill();

          if (lineAlpha > 0.25) {
            ctx.beginPath();
            ctx.arc(n.x, n.y, 11, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255, 31, 61, ${(lineAlpha * 0.35).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.label ? 3.5 : 2.2, 0, Math.PI * 2);
          ctx.fillStyle = n.label ? '#111114' : 'rgba(17, 17, 20, 0.35)';
          ctx.fill();
        }

        if (n.label && labelAlpha > 0.05) {
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(8, 8, 10, ${labelAlpha.toFixed(3)})`;
          ctx.textAlign = 'center';
          ctx.fillText(n.label, n.x, n.y + 22);
        }
      }
      ctx.textAlign = 'left';
    };

    resize();
    const unsub = progress.on('change', draw);
    window.addEventListener('resize', resize);
    return () => {
      unsub();
      window.removeEventListener('resize', resize);
    };
  }, [progress]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[340px] w-full md:h-[400px]"
      aria-label="Scroll-driven animation gathering scattered event dots into a branching attack graph"
    />
  );
}
