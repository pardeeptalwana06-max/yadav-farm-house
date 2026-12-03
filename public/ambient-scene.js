(() => {
  "use strict";

  const canvas = document.getElementById("ambient-scene");
  if (!canvas) return;

  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    canvas.hidden = true;
    return;
  }

  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  const smallScreen = window.matchMedia("(max-width: 700px)");
  const state = {
    width: 0,
    height: 0,
    pixelRatio: 1,
    particles: [],
    raf: 0,
    running: false,
    destroyed: false,
    lastFrame: 0,
    elapsed: 0,
    targetScroll: 0,
    currentScroll: 0,
    pointerX: 0,
    pointerY: 0,
    currentPointerX: 0,
    currentPointerY: 0,
    lastParticleCount: 0
  };

  const random = (min, max) => min + Math.random() * (max - min);
  const listenForMediaChange = (query, listener, add) => {
    if (query.addEventListener) {
      query[add ? "addEventListener" : "removeEventListener"]("change", listener);
    } else if (query.addListener) {
      query[add ? "addListener" : "removeListener"](listener);
    }
  };

  function particleCount() {
    return smallScreen.matches ? 20 : 48;
  }

  function createParticles() {
    const count = particleCount();
    state.particles = Array.from({ length: count }, (_, index) => ({
      x: random(-1.1, 1.1),
      y: random(-1.1, 1.1),
      z: random(-0.7, 0.9),
      size: random(0.7, index % 7 === 0 ? 2.7 : 1.7),
      speed: random(0.006, 0.022),
      phase: random(0, Math.PI * 2),
      drift: random(0.008, 0.028),
      seed: index % 9 === 0
    }));
    state.lastParticleCount = count;
  }

  function resize() {
    const width = Math.max(1, document.documentElement.clientWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, smallScreen.matches ? 1.25 : 1.6);

    state.width = width;
    state.height = height;
    state.pixelRatio = pixelRatio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (state.lastParticleCount !== particleCount()) createParticles();
    render(state.elapsed, false);
  }

  function updateScrollTarget() {
    const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.targetScroll = Math.max(0, Math.min(1, window.scrollY / scrollRange));
  }

  function updatePointer(event) {
    if (!finePointer.matches || motionPreference.matches) return;
    state.pointerX = (event.clientX / Math.max(1, state.width) - 0.5) * 2;
    state.pointerY = (event.clientY / Math.max(1, state.height) - 0.5) * 2;
  }

  function drawFieldLines(time, scrollProgress) {
    const width = state.width;
    const height = state.height;
    const horizon = height * (0.66 - scrollProgress * 0.045);

    context.save();
    context.lineWidth = 1;
    for (let row = 0; row < 5; row += 1) {
      const depth = row / 5;
      const y = horizon + depth * height * 0.29;
      const wave = Math.sin(time * 0.00018 + row * 0.9) * (5 + depth * 8);
      context.strokeStyle = "rgba(105, 190, 126, " + (0.055 + depth * 0.025) + ")";
      context.beginPath();
      context.moveTo(-width * 0.08, y - wave);
      context.bezierCurveTo(
        width * 0.22, y + wave,
        width * 0.68, y - wave,
        width * 1.08, y + wave * 0.35
      );
      context.stroke();
    }
    context.restore();
  }

  function projectParticle(particle, time, scrollProgress, pointerX, pointerY) {
    const driftX = Math.sin(time * 0.0002 + particle.phase) * particle.drift;
    const driftY = Math.cos(time * 0.00016 + particle.phase) * particle.drift;
    const angleY = scrollProgress * 0.7 + pointerX * 0.12;
    const angleX = scrollProgress * 0.13 + pointerY * 0.07;
    const x = particle.x + driftX;
    const y = particle.y + driftY;
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const rotatedX = x * cosY - particle.z * sinY;
    const rotatedZ = x * sinY + particle.z * cosY;
    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);
    const rotatedY = y * cosX - rotatedZ * sinX;
    const depth = y * sinX + rotatedZ * cosX;
    const perspective = 2.4 / Math.max(1.2, 3.2 + depth);
    const scale = Math.min(state.width, state.height) * 0.52 * perspective;

    return {
      x: state.width * 0.5 + rotatedX * scale,
      y: state.height * 0.48 + rotatedY * scale,
      size: particle.size * (0.7 + perspective),
      depth: depth,
      phase: particle.phase,
      seed: particle.seed
    };
  }

  function drawParticles(time, scrollProgress, pointerX, pointerY) {
    for (const particle of state.particles) {
      const point = projectParticle(particle, time, scrollProgress, pointerX, pointerY);
      const visibility = Math.max(0.08, Math.min(0.34, 0.19 + point.depth * 0.08));

      if (point.seed) {
        context.save();
        context.translate(point.x, point.y);
        context.rotate(Math.sin(time * 0.00022 + point.phase) * 0.42 + scrollProgress * 0.35);
        context.fillStyle = "rgba(221, 184, 91, " + (visibility * 0.82) + ")";
        context.beginPath();
        context.ellipse(0, 0, point.size * 2.4, point.size * 0.78, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      } else {
        context.fillStyle = "rgba(185, 228, 190, " + visibility + ")";
        context.beginPath();
        context.arc(point.x, point.y, point.size, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function render(time, animate = true) {
    if (!state.width || !state.height) return;
    const scrollProgress = motionPreference.matches ? 0 : state.currentScroll;
    const pointerX = motionPreference.matches ? 0 : state.currentPointerX;
    const pointerY = motionPreference.matches ? 0 : state.currentPointerY;

    context.clearRect(0, 0, state.width, state.height);
    drawFieldLines(time, scrollProgress);
    drawParticles(time, scrollProgress, pointerX, pointerY);

    if (animate) {
      if (!motionPreference.matches) {
        state.currentScroll += (state.targetScroll - state.currentScroll) * 0.055;
        state.currentPointerX += (state.pointerX - state.currentPointerX) * 0.06;
        state.currentPointerY += (state.pointerY - state.currentPointerY) * 0.06;
      }
      for (const particle of state.particles) {
        particle.y -= particle.speed * (smallScreen.matches ? 0.45 : 0.7);
        if (particle.y < -1.22) {
          particle.y = 1.22;
          particle.x = random(-1.1, 1.1);
        }
      }

      state.raf = window.requestAnimationFrame(frame);
    }
  }

  function frame(time) {
    if (state.destroyed || document.hidden || motionPreference.matches) {
      state.running = false;
      return;
    }
    const frameInterval = smallScreen.matches ? 1000 / 30 : 1000 / 45;
    if (time - state.lastFrame >= frameInterval) {
      const delta = state.lastFrame ? Math.min(48, time - state.lastFrame) : frameInterval;
      state.elapsed += delta;
      state.lastFrame = time;
      render(state.elapsed, true);
      return;
    }
    state.raf = window.requestAnimationFrame(frame);
  }

  function startAnimation() {
    if (state.destroyed || state.running || document.hidden) return;
    if (motionPreference.matches) {
      render(state.elapsed, false);
      return;
    }
    state.running = true;
    state.raf = window.requestAnimationFrame(frame);
  }

  function onMotionPreferenceChange() {
    if (motionPreference.matches) {
      window.cancelAnimationFrame(state.raf);
      state.running = false;
      state.currentScroll = 0;
      state.currentPointerX = 0;
      state.currentPointerY = 0;
      render(state.elapsed, false);
    } else {
      startAnimation();
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      window.cancelAnimationFrame(state.raf);
      state.running = false;
    } else {
      startAnimation();
    }
  }

  const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
  const lifecycle = {
    active: false,
    start() {
      if (this.active || state.destroyed) return;
      this.active = true;
      window.addEventListener("resize", resize, { passive: true });
      window.addEventListener("scroll", updateScrollTarget, { passive: true });
      if ("visualViewport" in window) window.visualViewport.addEventListener("resize", resize, { passive: true });
      if (finePointer.matches) window.addEventListener("pointermove", updatePointer, { passive: true });
      document.addEventListener("visibilitychange", onVisibilityChange);
      listenForMediaChange(motionPreference, onMotionPreferenceChange, true);
      listenForMediaChange(smallScreen, resize, true);
      if (resizeObserver) resizeObserver.observe(document.documentElement);
      resize();
      updateScrollTarget();
      startAnimation();
    },
    stop() {
      if (!this.active) return;
      this.active = false;
      window.cancelAnimationFrame(state.raf);
      state.running = false;
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateScrollTarget);
      if ("visualViewport" in window) window.visualViewport.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", updatePointer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      listenForMediaChange(motionPreference, onMotionPreferenceChange, false);
      listenForMediaChange(smallScreen, resize, false);
      if (resizeObserver) resizeObserver.disconnect();
    }
  };

  function onPageHide() {
    lifecycle.stop();
  }
  function onPageShow(event) {
    if (event.persisted) lifecycle.start();
  }

  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  lifecycle.start();
})();
