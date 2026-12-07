"use client";
import { useEffect, useRef } from "react";

/** Seifenblasen-Hintergrund (Login). Blasen platzen bei Berührung. Respektiert „Bewegung reduzieren“. */
export default function Bubbles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1); let W = 0, H = 0, raf = 0;
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    type B = { x: number; y: number; r: number; vy: number; ph: number; sw: number };
    const mk = (y?: number): B => ({ x: Math.random() * W, y: y ?? H + 40, r: 6 + Math.random() * 28, vy: .25 + Math.random() * .75, ph: Math.random() * 6.28, sw: .3 + Math.random() * .9 });
    const bs = Array.from({ length: Math.min(60, Math.round(W * H / 20000) + 14) }, () => mk(Math.random() * H));
    let pops: { x: number; y: number; r: number; t: number }[] = [];
    const draw = (b: B) => {
      const g = ctx.createRadialGradient(b.x - b.r * .35, b.y - b.r * .35, b.r * .1, b.x, b.y, b.r);
      g.addColorStop(0, "rgba(255,255,255,.16)"); g.addColorStop(.72, "rgba(124,200,240,.08)"); g.addColorStop(1, "rgba(170,225,255,.38)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.32)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.ellipse(b.x - b.r * .38, b.y - b.r * .42, b.r * .22, b.r * .11, -.6, 0, 7); ctx.fill();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { bs.forEach(draw); return; }
    const step = () => {
      ctx.clearRect(0, 0, W, H);
      bs.forEach((b) => { b.y -= b.vy; b.ph += .012; b.x += Math.sin(b.ph) * b.sw * .45; if (b.y < -40) Object.assign(b, mk()); draw(b); });
      pops = pops.filter((p) => p.t < 1);
      pops.forEach((p) => { p.t += .055; const a = 1 - p.t, R = p.r * (1 + p.t * 1.5);
        ctx.strokeStyle = `rgba(255,255,255,${a * .8})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t * .6), 0, 7); ctx.stroke();
        for (let i = 0; i < 8; i++) { const an = i * .785; ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(p.x + Math.cos(an) * R, p.y + Math.sin(an) * R, 1.8, 0, 7); ctx.fill(); } });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const pop = (e: PointerEvent) => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      bs.forEach((b) => { if (Math.hypot(b.x - x, b.y - y) < b.r + 2) { pops.push({ x: b.x, y: b.y, r: b.r, t: 0 }); Object.assign(b, mk()); } }); };
    window.addEventListener("pointermove", pop); window.addEventListener("pointerdown", pop); window.addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", pop); window.removeEventListener("pointerdown", pop); window.removeEventListener("resize", size); };
  }, []);
  return <canvas id="bubbles" ref={ref} aria-hidden="true" />;
}
