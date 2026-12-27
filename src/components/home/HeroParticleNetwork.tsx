import { useEffect, useRef } from 'react';

interface Particle {
  x: number; // -1..1
  y: number; // -1..1
  z: number; // 0.3..1.4
  vx: number;
  vy: number;
  isAttack: boolean;
  label?: string;
}

const LABELS = ['203.0.113.47', 'idp-sso-01', 'wks-fin-104', 'srv-app-03', 'db-finance-01', 'cld-obj-stage'];

/**
 * Full-screen depth-projected canvas particle network with pointer reaction
 * and a thin scanning ring that reveals hidden correlation links.
 * Optimized for 4 GB VRAM laptops; pauses when off-screen & honors reduced motion.
 */
export function HeroParticleNetwork() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let inView = true;
    let width = 1200;
    let height = 720;
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    // Deterministic pseudo-random particles
    const particles: Particle[] = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const count = 68;
    for (let i = 0; i < count; i++) {
      const isAttack = i < 7;
      particles.push({
        x: (rand() * 2 - 1) * 0.92,
        y: (rand() * 2 - 1) * 0.85,
        z: 0.45 + rand() * 0.9,
        vx: (rand() - 0.5) * 0.0006,
        vy: (rand() - 0.5) * 0.0005,
        isAttack,
        label: i < LABELS.length ? LABELS[i] : undefined,
      });
    }

    // Hidden link pairs revealed by the scanning ring
    const links: Array<[number, number, boolean]> = [];
    for (let i = 0; i < 6; i++) {
      links.push([i, i + 1, true]); // attack backbone
    }
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.31 && links.length < 110) {
          links.push([i, j, false]);
        }
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(320, rect.width);
      height = Math.max(320, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.tx = (e.clientX - rect.left) / Math.max(1, rect.width);
      pointer.ty = (e.clientY - rect.top) / Math.max(1, rect.height);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView && !prefersReduced && !rafId) {
          rafId = window.requestAnimationFrame(render);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let ringProgress = 0.25;
    let lastTime = performance.now();

    const drawFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer inertia
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      const px = (pointer.x - 0.5) * 44;
      const py = (pointer.y - 0.5) * 32;

      if (!prefersReduced) {
        ringProgress = (ringProgress + dt * 0.00018) % 1;
      }

      const cx = width * 0.54;
      const cy = height * 0.49;
      const maxRadius = Math.hypot(width, height) * 0.58;
      const ringRadius = ringProgress * maxRadius;
      const bandWidth = 140;

      // Subtle background dot grid
      ctx.fillStyle = 'rgba(233, 233, 236, 0.045)';
      for (let gx = 40; gx < width; gx += 64) {
        for (let gy = 40; gy < height; gy += 64) {
          ctx.fillRect(gx, gy, 1, 1);
        }
      }

      // Compute projected positions
      const screen = particles.map((p) => {
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > 0.96 || p.x < -0.96) p.vx *= -1;
          if (p.y > 0.88 || p.y < -0.88) p.vy *= -1;
        }
        const scale = 1 / (1.55 - p.z * 0.45);
        const sx = cx + p.x * width * 0.47 * scale + px * p.z * 0.35;
        const sy = cy + p.y * height * 0.47 * scale + py * p.z * 0.35;
        const distFromCenter = Math.hypot(sx - cx, sy - cy);
        const reveal = prefersReduced
          ? 0.5
          : Math.max(0, 1 - Math.abs(distFromCenter - ringRadius) / bandWidth);
        return { sx, sy, z: p.z, reveal, isAttack: p.isAttack, label: p.label };
      });

      // Draw scanning ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 74, 10, ${prefersReduced ? 0.14 : (1 - ringProgress * 0.55) * 0.38})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, ringRadius - 18), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(233, 233, 236, ${prefersReduced ? 0.05 : (1 - ringProgress * 0.6) * 0.1})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Draw links revealed by the scanning ring
      for (const [i, j, isAttackLink] of links) {
        const a = screen[i];
        const b = screen[j];
        const reveal = Math.max(a.reveal, b.reveal);
        if (reveal < 0.05 && !isAttackLink) continue;

        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);

        if (isAttackLink) {
          const alpha = 0.12 + reveal * 0.62;
          ctx.strokeStyle = `rgba(255, 31, 61, ${alpha.toFixed(3)})`;
          ctx.lineWidth = reveal > 0.35 ? 1.8 : 1.0;
        } else {
          const alpha = 0.03 + reveal * 0.28;
          ctx.strokeStyle = `rgba(233, 233, 236, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.8;
        }
        ctx.stroke();
      }

      // Draw particles
      for (const pt of screen) {
        const radius = (pt.isAttack ? 2.6 : 1.5) * (0.7 + pt.z * 0.55);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radius, 0, Math.PI * 2);

        if (pt.isAttack) {
          ctx.fillStyle = pt.reveal > 0.25 ? '#FF1F3D' : 'rgba(255, 31, 61, 0.58)';
        } else {
          ctx.fillStyle =
            pt.reveal > 0.3
              ? `rgba(255, 74, 10, ${(0.35 + pt.reveal * 0.5).toFixed(3)})`
              : `rgba(233, 233, 236, ${(0.16 + pt.z * 0.2).toFixed(3)})`;
        }
        ctx.fill();

        if (pt.label && pt.reveal > 0.38) {
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(233, 233, 236, ${Math.min(0.8, pt.reveal).toFixed(3)})`;
          ctx.fillText(pt.label, pt.sx + 7, pt.sy + 3);
        }
      }
    };

    const render = (now: number) => {
      if (!inView) {
        rafId = 0;
        return;
      }
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      drawFrame(dt);
      rafId = window.requestAnimationFrame(render);
    };

    drawFrame(16);
    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(render);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
