(() => {
  "use strict";

  const canvas = document.getElementById("ambient-scene");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) { canvas.hidden = true; return; }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  const mobile = window.matchMedia("(max-width: 700px)");
  const state = {
    w: 0, h: 0, dpr: 1, raf: 0, running: false, destroyed: false,
    time: 0, last: 0, scroll: 0, targetScroll: 0,
    px: 0, py: 0, tx: 0, ty: 0, particles: [], stars: []
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function makeParticles() {
    const count = mobile.matches ? 34 : 76;
    state.particles = Array.from({ length: count }, (_, i) => ({
      x: rand(-1.15, 1.15), y: rand(-1.15, 1.15), z: rand(-1, 1),
      r: rand(.45, i % 9 === 0 ? 2.1 : 1.15),
      speed: rand(.004, .013), phase: rand(0, Math.PI * 2),
      gold: i % 8 === 0
    }));
    state.stars = Array.from({ length: mobile.matches ? 24 : 52 }, () => ({
      x: rand(0, 1), y: rand(0, .72), r: rand(.35, 1.15), a: rand(.12, .42),
      phase: rand(0, Math.PI * 2)
    }));
  }

  function resize() {
    state.w = Math.max(1, document.documentElement.clientWidth);
    state.h = Math.max(1, window.innerHeight);
    state.dpr = Math.min(window.devicePixelRatio || 1, mobile.matches ? 1.35 : 1.7);
    canvas.width = Math.round(state.w * state.dpr);
    canvas.height = Math.round(state.h * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    makeParticles();
    draw(state.time);
  }

  function pointerMove(e) {
    if (reducedMotion.matches) return;
    state.tx = (e.clientX / state.w - .5) * 2;
    state.ty = (e.clientY / state.h - .5) * 2;
  }

  function updateFarmParallax() {
    if (!document.body) return;
    const depth = mobile.matches ? 13 : 25;
    const x = state.px * depth;
    const y = state.py * depth;
    document.body.style.setProperty("--farm-field-x", (x * -.18).toFixed(2) + "px");
    document.body.style.setProperty("--farm-field-y", (state.scroll * 10 - y * .14).toFixed(2) + "px");
    document.body.style.setProperty("--farm-tractor-x", (x * -.72).toFixed(2) + "px");
    document.body.style.setProperty("--farm-tractor-y", (-state.scroll * 16 - y * .3).toFixed(2) + "px");
    document.body.style.setProperty("--farm-tractor-rx", (state.py * -2.2).toFixed(2) + "deg");
    document.body.style.setProperty("--farm-tractor-ry", (state.px * 3.2).toFixed(2) + "deg");
  }

  function project(p, t) {
    const driftX = Math.sin(t * .00012 + p.phase) * .018;
    const driftY = Math.cos(t * .0001 + p.phase) * .015;
    const ax = state.scroll * .22 + state.py * .035;
    const ay = state.scroll * .48 + state.px * .07;
    const x = p.x + driftX, y = p.y + driftY;
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const rx = x * cy - p.z * sy;
    const rz = x * sy + p.z * cy;
    const cx = Math.cos(ax), sx = Math.sin(ax);
    const ry = y * cx - rz * sx;
    const depth = y * sx + rz * cx;
    const perspective = 2.8 / (3.25 + depth);
    const scale = Math.min(state.w, state.h) * .55 * perspective;
    return {
      x: state.w * (.5 + state.px * .012) + rx * scale,
      y: state.h * (.46 + state.py * .01) + ry * scale,
      r: p.r * (.75 + perspective * 1.25),
      depth
    };
  }

  function glow(x, y, radius, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color.replace("ALPHA", alpha));
    g.addColorStop(1, color.replace("ALPHA", "0"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAtmosphere(t) {
    const w = state.w, h = state.h;
    const x1 = w * (.18 + state.px * .025), y1 = h * .25;
    const x2 = w * (.82 - state.px * .02), y2 = h * .62;
    glow(x1, y1, Math.max(w, h) * .42, "rgba(55,145,79,ALPHA)", .12);
    glow(x2, y2, Math.max(w, h) * .34, "rgba(196,157,70,ALPHA)", .075);

    ctx.save();
    for (const s of state.stars) {
      const pulse = .72 + Math.sin(t * .0007 + s.phase) * .28;
      ctx.fillStyle = "rgba(213,229,202," + (s.a * pulse) + ")";
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHorizon(t) {
    const w = state.w, h = state.h;
    const horizon = h * (.69 - state.scroll * .025);
    const fade = ctx.createLinearGradient(0, horizon - 45, 0, h);
    fade.addColorStop(0, "rgba(83,151,91,0)");
    fade.addColorStop(.35, "rgba(83,151,91,.055)");
    fade.addColorStop(1, "rgba(83,151,91,0)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, horizon - 45, w, h - horizon + 45);

    ctx.save();
    ctx.lineWidth = 1;
    for (let i = 0; i < 15; i++) {
      const p = i / 14;
      const y = horizon + Math.pow(p, 1.65) * h * .43;
      const alpha = .018 + p * .045;
      ctx.strokeStyle = "rgba(139,190,129," + alpha + ")";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w * .5, y + Math.sin(t * .00016 + i) * (2 + p * 5), w, y);
      ctx.stroke();
    }
    for (let i = -12; i <= 12; i++) {
      const bottomX = w * .5 + i * w * .075;
      ctx.strokeStyle = "rgba(139,190,129,.045)";
      ctx.beginPath();
      ctx.moveTo(w * .5 + i * 3, horizon);
      ctx.quadraticCurveTo(w * .5 + i * w * .025, horizon + h * .19, bottomX, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(t) {
    const points = state.particles.map(p => ({ p, q: project(p, t) }))
      .sort((a, b) => a.q.depth - b.q.depth);

    for (let i = 0; i < points.length; i++) {
      const { p, q } = points[i];
      const alpha = clamp(.12 + (q.depth + 1) * .085, .07, .34);
      if (i % 5 === 0 && !mobile.matches) {
        let nearest = null, best = 135;
        for (let j = i + 1; j < points.length; j++) {
          const dx = q.x - points[j].q.x, dy = q.y - points[j].q.y;
          const d = Math.hypot(dx, dy);
          if (d < best) { best = d; nearest = points[j].q; }
        }
        if (nearest) {
          ctx.strokeStyle = "rgba(133,184,132," + (alpha * .16) + ")";
          ctx.lineWidth = .7;
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(nearest.x, nearest.y); ctx.stroke();
        }
      }
      const color = p.gold ? "232,190,99" : "191,224,190";
      ctx.fillStyle = "rgba(" + color + "," + alpha + ")";
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
      if (p.gold) glow(q.x, q.y, q.r * 7, "rgba(232,190,99,ALPHA)", .09);
    }
  }

  function draw(t) {
    if (!state.w || !state.h) return;
    ctx.clearRect(0, 0, state.w, state.h);
    drawAtmosphere(t);
    drawHorizon(t);
    drawParticles(t);
  }

  function frame(now) {
    if (state.destroyed || document.hidden || reducedMotion.matches) {
      state.running = false;
      return;
    }
    const interval = mobile.matches ? 1000 / 30 : 1000 / 45;
    if (now - state.last >= interval) {
      const dt = state.last ? Math.min(48, now - state.last) : interval;
      state.time += dt;
      state.last = now;
      state.scroll += (state.targetScroll - state.scroll) * .035;
      state.px += (state.tx - state.px) * .045;
      state.py += (state.ty - state.py) * .045;
      updateFarmParallax();
      for (const p of state.particles) {
        p.y -= p.speed * (mobile.matches ? .38 : .58);
        if (p.y < -1.2) { p.y = 1.2; p.x = rand(-1.15, 1.15); }
      }
      draw(state.time);
    }
    state.raf = requestAnimationFrame(frame);
  }

  function start() {
    if (state.running || state.destroyed || document.hidden) return;
    if (reducedMotion.matches) { draw(state.time); return; }
    state.running = true;
    state.raf = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(state.raf);
    state.running = false;
  }

  function onVisibility() {
    if (document.hidden) stop();
    else { state.last = 0; start(); }
  }

  function onMotionChange() {
    if (reducedMotion.matches) { stop(); state.px = state.py = state.scroll = 0; updateFarmParallax(); draw(state.time); }
    else start();
  }

  function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    state.targetScroll = clamp(scrollY / max, 0, 1);
  }

  const observer = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
  function onPageHide() {
    stop();
    state.destroyed = true;
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", pointerMove);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (observer) observer.disconnect();
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", pointerMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide, { once: true });
  reducedMotion.addEventListener?.("change", onMotionChange);
  if (observer) observer.observe(document.documentElement);
  resize();
  onScroll();
  start();
})();