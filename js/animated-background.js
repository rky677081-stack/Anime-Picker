const DEFAULT_THEME = {
  colors: ["#4f46e5", "#0ea5e9", "#8b5cf6"],
  particle: "stars",
  mood: "curated",
};

const STYLES = `
  .anime-bg-root {
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }

  .anime-bg-layer {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.8s ease;
    will-change: opacity;
  }

  .anime-bg-layer.is-active {
    opacity: 1;
  }

  .anime-bg-poster {
    position: absolute;
    inset: -30px;
    background-size: cover;
    background-position: center 20%;
    filter: blur(28px) saturate(1.25);
    transform: scale(1.08);
    opacity: 0;
    transition: opacity 0.8s ease;
  }

  .anime-bg-poster.is-loaded {
    opacity: 0.42;
  }

  .anime-bg-gradient {
    position: absolute;
    inset: 0;
    opacity: 0.82;
  }

  .anime-bg-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    transition: opacity 0.8s ease;
  }

  .anime-bg-overlay {
    position: absolute;
    inset: 0;
    background: rgba(246, 247, 251, 0.44);
    transition: background-color 0.25s ease;
  }

  :root[data-theme="dark"] .anime-bg-overlay {
    background: rgba(15, 18, 26, 0.5);
  }
`;

function hexToRgba(hex, alpha) {
  const clean = String(hex || "").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(99, 102, 241, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildGradientCss(colors) {
  const palette = Array.isArray(colors) && colors.length >= 3 ? colors : DEFAULT_THEME.colors;
  const c0 = palette[0];
  const c1 = palette[1];
  const c2 = palette[2];
  const c3 = palette[3] || palette[0];

  return [
    `radial-gradient(circle at 18% 22%, ${hexToRgba(c0, 0.55)} 0%, transparent 52%)`,
    `radial-gradient(circle at 82% 28%, ${hexToRgba(c1, 0.5)} 0%, transparent 54%)`,
    `radial-gradient(circle at 52% 84%, ${hexToRgba(c2, 0.45)} 0%, transparent 58%)`,
    `linear-gradient(135deg, ${hexToRgba(c0, 0.28)}, ${hexToRgba(c1, 0.24)} 48%, ${hexToRgba(c3, 0.34)})`,
  ].join(", ");
}

function getParticleCap() {
  return window.innerWidth < 768 ? 50 : 96; // <= 60 on small screens, <= 120 on large screens
}

class AnimatedBackgroundController {
  constructor() {
    this.initialized = false;
    this.root = null;
    this.styleEl = null;
    this.layers = [];
    this.activeLayerIndex = 0;
    this.canvas = null;
    this.ctx = null;
    this.rafId = null;
    this.particles = [];
    this.theme = DEFAULT_THEME;
    this.currentPictureUrl = "";
    this.lastFrameAt = 0;
    this.reducedMotionQuery = null;
    this.prefersReducedMotion = false;
    this.themeToken = 0;
  }

  init() {
    if (this.initialized || typeof document === "undefined") return;
    this.initialized = true;

    this.styleEl = document.createElement("style");
    this.styleEl.id = "anime-bg-styles";
    this.styleEl.textContent = STYLES;
    document.head.appendChild(this.styleEl);

    this.root = document.createElement("div");
    this.root.className = "anime-bg-root";
    this.root.setAttribute("aria-hidden", "true");

    this.layers = [this.#createLayer(true), this.#createLayer(false)];
    this.canvas = document.createElement("canvas");
    this.canvas.className = "anime-bg-canvas";
    this.ctx = this.canvas.getContext("2d");

    const overlay = document.createElement("div");
    overlay.className = "anime-bg-overlay";

    this.root.append(this.layers[0].el, this.layers[1].el, this.canvas, overlay);
    document.body.prepend(this.root);

    this.reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
    this.prefersReducedMotion = Boolean(this.reducedMotionQuery?.matches);
    this.reducedMotionQuery?.addEventListener?.("change", this.#handleReducedMotionChange);

    window.addEventListener("resize", this.#handleResize);
    document.addEventListener("visibilitychange", this.#handleVisibilityChange);

    this.#applyLayerTheme(this.layers[0], DEFAULT_THEME, "", ++this.themeToken);
    this.#resizeCanvas();
    this.#rebuildParticles();
    this.#syncAnimationLoop();
  }

  #createLayer(isActive) {
    const el = document.createElement("div");
    el.className = isActive ? "anime-bg-layer is-active" : "anime-bg-layer";

    const poster = document.createElement("div");
    poster.className = "anime-bg-poster";

    const gradient = document.createElement("div");
    gradient.className = "anime-bg-gradient";

    el.append(poster, gradient);
    return { el, poster, gradient };
  }

  setAnime(anime) {
    if (!this.initialized) this.init();

    const nextTheme =
      anime?.theme && Array.isArray(anime.theme.colors) && anime.theme.colors.length >= 3
        ? anime.theme
        : DEFAULT_THEME;
    const nextPicture = typeof anime?.picture === "string" ? anime.picture.trim() : "";

    const sameTheme =
      nextTheme.particle === this.theme.particle &&
      nextTheme.mood === this.theme.mood &&
      JSON.stringify(nextTheme.colors) === JSON.stringify(this.theme.colors) &&
      nextPicture === this.currentPictureUrl;

    if (sameTheme) return;

    const particleChanged = nextTheme.particle !== this.theme.particle;
    this.theme = nextTheme;
    this.currentPictureUrl = nextPicture;

    const nextIndex = this.activeLayerIndex === 0 ? 1 : 0;
    const currentLayer = this.layers[this.activeLayerIndex];
    const nextLayer = this.layers[nextIndex];
    const token = ++this.themeToken;

    this.#applyLayerTheme(nextLayer, nextTheme, nextPicture, token);

    // Crossfade layers over 0.8s without flashing
    requestAnimationFrame(() => {
      if (token !== this.themeToken) return;
      nextLayer.el.classList.add("is-active");
      currentLayer.el.classList.remove("is-active");
      this.activeLayerIndex = nextIndex;
    });

    if (particleChanged) {
      this.#rebuildParticles();
    } else {
      for (const p of this.particles) {
        p.color = this.#pickColor();
      }
    }
  }

  reset() {
    this.setAnime({ theme: DEFAULT_THEME, picture: "" });
  }

  destroy() {
    if (!this.initialized) return;
    this.#stopLoop();
    window.removeEventListener("resize", this.#handleResize);
    document.removeEventListener("visibilitychange", this.#handleVisibilityChange);
    this.reducedMotionQuery?.removeEventListener?.("change", this.#handleReducedMotionChange);
    this.root?.remove();
    this.styleEl?.remove();
    this.initialized = false;
  }

  #applyLayerTheme(layer, theme, pictureUrl, token) {
    layer.gradient.style.background = buildGradientCss(theme.colors);
    layer.poster.classList.remove("is-loaded");
    layer.poster.style.backgroundImage = "";

    if (!pictureUrl) return;

    const img = new Image();
    img.onload = () => {
      if (token !== this.themeToken) return;
      layer.poster.style.backgroundImage = `url("${pictureUrl}")`;
      requestAnimationFrame(() => {
        if (token === this.themeToken) {
          layer.poster.classList.add("is-loaded");
        }
      });
    };
    img.src = pictureUrl;
  }

  #handleResize = () => {
    this.#resizeCanvas();
    const cap = getParticleCap();
    if (this.particles.length > cap) {
      this.particles = this.particles.slice(0, cap);
    } else if (this.particles.length < cap && !this.prefersReducedMotion) {
      while (this.particles.length < cap) {
        this.particles.push(this.#spawnParticle(true));
      }
    }
  };

  #handleVisibilityChange = () => {
    this.#syncAnimationLoop();
  };

  #handleReducedMotionChange = (event) => {
    this.prefersReducedMotion = Boolean(event.matches);
    this.#syncAnimationLoop();
  };

  #resizeCanvas() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  #syncAnimationLoop() {
    if (this.prefersReducedMotion || document.hidden) {
      this.#stopLoop();
      if (this.prefersReducedMotion && this.ctx && this.canvas) {
        this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
      return;
    }

    if (!this.rafId) {
      this.lastFrameAt = performance.now();
      this.rafId = requestAnimationFrame(this.#handleTick);
    }
  }

  #stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  #pickColor() {
    const colors = this.theme.colors || DEFAULT_THEME.colors;
    return colors[Math.floor(Math.random() * colors.length)];
  }

  #rebuildParticles() {
    const cap = getParticleCap();
    this.particles = [];
    for (let i = 0; i < cap; i += 1) {
      this.particles.push(this.#spawnParticle(true));
    }
  }

  #spawnParticle(randomY = false) {
    const w = window.innerWidth || 1200;
    const h = window.innerHeight || 800;
    const type = this.theme.particle || "stars";

    const base = {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 20,
      size: 2 + Math.random() * 4.5,
      alpha: 0.22 + Math.random() * 0.45,
      color: this.#pickColor(),
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.02,
      vx: (Math.random() - 0.5) * 18,
      vy: -(12 + Math.random() * 24),
    };

    if (type === "leaves" || type === "petals" || type === "snow") {
      base.y = randomY ? Math.random() * h : -20;
      base.vy = 16 + Math.random() * 26;
      base.vx = (Math.random() - 0.35) * 22;
      base.size = type === "snow" ? 2 + Math.random() * 3.5 : 4 + Math.random() * 5;
    } else if (type === "speed-lines") {
      base.x = randomY ? Math.random() * w : -80;
      base.y = Math.random() * h;
      base.vx = 110 + Math.random() * 140;
      base.vy = -25 - Math.random() * 25;
      base.size = 28 + Math.random() * 46;
      base.alpha = 0.14 + Math.random() * 0.24;
    } else if (type === "stars" || type === "fireflies") {
      base.y = Math.random() * h;
      base.vx = (Math.random() - 0.5) * 10;
      base.vy = (Math.random() - 0.5) * 10;
      base.size = 1.6 + Math.random() * 3;
    } else if (type === "bubbles" || type === "waves") {
      base.size = 4 + Math.random() * 8;
      base.vy = -(16 + Math.random() * 22);
      base.vx = (Math.random() - 0.5) * 12;
    }

    return base;
  }

  #handleTick = (now) => {
    if (this.prefersReducedMotion || document.hidden) {
      this.rafId = null;
      return;
    }

    const dt = Math.min((now - this.lastFrameAt) / 1000, 0.05);
    this.lastFrameAt = now;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const ctx = this.ctx;
    const type = this.theme.particle || "stars";

    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      p.phase += dt * 1.4;
      p.rotation += p.spin;
      p.x += (p.vx + Math.sin(p.phase) * 8) * dt;
      p.y += p.vy * dt;

      if (p.y < -60 || p.y > h + 60 || p.x < -120 || p.x > w + 120) {
        this.particles[i] = this.#spawnParticle(false);
        continue;
      }

      this.#drawParticle(ctx, p, type);
    }

    this.rafId = requestAnimationFrame(this.#handleTick);
  };

  #drawParticle(ctx, p, type) {
    ctx.save();
    ctx.globalAlpha =
      type === "stars" || type === "fireflies"
        ? p.alpha * (0.6 + 0.4 * Math.sin(p.phase * 1.5))
        : p.alpha;

    if (type === "bubbles" || type === "waves") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === "leaves" || type === "petals") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === "speed-lines") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.size, p.y - p.size * 0.22);
      ctx.stroke();
    } else if (type === "embers" || type === "sparks" || type === "fireflies") {
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // ash, snow, stars
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export const animatedBackground = new AnimatedBackgroundController();
