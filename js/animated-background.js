const DEFAULT_THEME = {
  colors: ["#4f46e5", "#0ea5e9", "#8b5cf6"],
  particle: "stars",
  mood: "curated",
};

const FEATURED_ANIME_SLIDES = [
  {
    id: "slide-naruto",
    title: "Naruto",
    backdropUrl: "https://w.wallhaven.cc/full/8o/wallhaven-8o99v2.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/20-HHxhPj5JD13a.jpg",
    theme: { colors: ["#ff7a18", "#1b365d", "#ffb347", "#0f1e36"], particle: "leaves", mood: "energetic" },
  },
  {
    id: "slide-one-piece",
    title: "One Piece",
    backdropUrl: "https://w.wallhaven.cc/full/9d/wallhaven-9d3l21.png",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21-wf37VakJmZqs.jpg",
    theme: { colors: ["#f5b700", "#0077b6", "#00b4d8", "#03045e"], particle: "bubbles", mood: "adventurous" },
  },
  {
    id: "slide-solo-leveling",
    title: "Solo Leveling",
    backdropUrl: "https://w.wallhaven.cc/full/1k/wallhaven-1kdglv.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/151807-37yfQA3ym8PA.jpg",
    theme: { colors: ["#6d28d9", "#2563eb", "#0f172a", "#a855f7"], particle: "sparks", mood: "fierce" },
  },
  {
    id: "slide-bleach",
    title: "Bleach",
    backdropUrl: "https://w.wallhaven.cc/full/6d/wallhaven-6dxvoq.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/269-08ar2HJOUAuL.jpg",
    theme: { colors: ["#f97316", "#0f172a", "#38bdf8", "#18181b"], particle: "embers", mood: "bold" },
  },
  {
    id: "slide-dragon-ball-super",
    title: "Dragon Ball Super",
    backdropUrl: "https://w.wallhaven.cc/full/8x/wallhaven-8xl1x1.png",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21175-Qo9gdGPUm4Im.jpg",
    theme: { colors: ["#f97316", "#facc15", "#1d4ed8", "#7c2d12"], particle: "sparks", mood: "energetic" },
  },
  {
    id: "slide-attack-on-titan",
    title: "Attack on Titan",
    backdropUrl: "https://w.wallhaven.cc/full/lq/wallhaven-lqjljl.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/16498-8jpFCOcDmneX.jpg",
    theme: { colors: ["#8b0000", "#2f3238", "#5a5f66", "#1a0a0a"], particle: "ash", mood: "tense" },
  },
  {
    id: "slide-demon-slayer",
    title: "Demon Slayer",
    backdropUrl: "https://w.wallhaven.cc/full/13/wallhaven-13ozrw.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/101922-33MtJGsUSxga.jpg",
    theme: { colors: ["#991b1b", "#0d9488", "#f97316", "#111827"], particle: "embers", mood: "dramatic" },
  },
  {
    id: "slide-jujutsu-kaisen",
    title: "Jujutsu Kaisen",
    backdropUrl: "https://w.wallhaven.cc/full/w5/wallhaven-w5xdzx.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/113415-jQBSkxWAAk83.jpg",
    theme: { colors: ["#1e1b4b", "#dc2626", "#3b82f6", "#09090b"], particle: "sparks", mood: "intense" },
  },
  {
    id: "slide-frieren",
    title: "Frieren: Beyond Journey's End",
    backdropUrl: "https://w.wallhaven.cc/full/p9/wallhaven-p953g3.png",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/154587-ivXNJ23SM1xB.jpg",
    theme: { colors: ["#38bdf8", "#a7f3d0", "#6366f1", "#1e293b"], particle: "petals", mood: "serene" },
  },
  {
    id: "slide-chainsaw-man",
    title: "Chainsaw Man",
    backdropUrl: "https://w.wallhaven.cc/full/gp/wallhaven-gpjyvl.png",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/127230-o8IRwCGVr9KW.jpg",
    theme: { colors: ["#dc2626", "#f59e0b", "#18181b", "#7f1d1d"], particle: "embers", mood: "chaotic" },
  },
  {
    id: "slide-mha",
    title: "My Hero Academia",
    backdropUrl: "https://w.wallhaven.cc/full/zm/wallhaven-zmv9go.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21459-yeVkolGKdGUV.jpg",
    theme: { colors: ["#16a34a", "#facc15", "#0ea5e9", "#14532d"], particle: "speed-lines", mood: "bold" },
  },
  {
    id: "slide-violet-evergarden",
    title: "Violet Evergarden",
    backdropUrl: "https://w.wallhaven.cc/full/kw/wallhaven-kwpm76.jpg",
    bannerImage: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21827-ROucgYiiiSpR.jpg",
    theme: { colors: ["#7c3aed", "#d4af37", "#c4b5fd", "#2e1065"], particle: "petals", mood: "calm" },
  },
];

const SLIDE_INTERVAL_MS = 6500;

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
    transform: translate3d(2.5%, 0, 0) scale(1.03);
    transition: opacity 0.8s ease, transform 0.8s ease;
    will-change: opacity, transform;
  }

  .anime-bg-layer.is-active {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }

  .anime-bg-poster {
    position: absolute;
    inset: -24px;
    background-size: cover;
    background-position: center 25%;
    filter: saturate(1.12);
    transform: translate3d(-1.5%, 0, 0) scale(1.06);
    opacity: 0;
    transition: opacity 0.8s ease;
  }

  .anime-bg-poster.is-loaded {
    opacity: 0.78;
    animation: animeBgSlidePan 12s ease-in-out infinite alternate;
  }

  .anime-bg-poster.is-cover-only.is-loaded {
    filter: blur(10px) saturate(1.15);
    opacity: 0.55;
  }

  @keyframes animeBgSlidePan {
    0% {
      transform: translate3d(-2%, -0.5%, 0) scale(1.06);
    }
    100% {
      transform: translate3d(2%, 0.5%, 0) scale(1.11);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .anime-bg-layer {
      transform: none;
      transition: opacity 0.8s ease;
    }
    .anime-bg-poster.is-loaded {
      animation: none;
      transform: scale(1.03);
    }
  }

  .anime-bg-gradient {
    position: absolute;
    inset: 0;
    opacity: 0.52;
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
    background: rgba(246, 247, 251, 0.5);
    transition: background-color 0.25s ease;
  }

  :root[data-theme="dark"] .anime-bg-overlay {
    background: rgba(15, 18, 26, 0.56);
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
    `radial-gradient(circle at 18% 22%, ${hexToRgba(c0, 0.42)} 0%, transparent 55%)`,
    `radial-gradient(circle at 82% 28%, ${hexToRgba(c1, 0.38)} 0%, transparent 55%)`,
    `radial-gradient(circle at 52% 84%, ${hexToRgba(c2, 0.34)} 0%, transparent 58%)`,
    `linear-gradient(135deg, ${hexToRgba(c0, 0.2)}, ${hexToRgba(c1, 0.16)} 48%, ${hexToRgba(c3, 0.26)})`,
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
    this.slideTimerId = null;
    this.slides = FEATURED_ANIME_SLIDES;
    this.slideIndex = 0;
    this.autoSlide = true;
    this.particles = [];
    this.theme = DEFAULT_THEME;
    this.currentImageUrl = "";
    this.lastFrameAt = 0;
    this.reducedMotionQuery = null;
    this.prefersReducedMotion = false;
    this.themeToken = 0;
    this.backdropCache = new Map();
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

    this.#resizeCanvas();
    this.reset();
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
    this.autoSlide = false;
    this.#stopSlideTimer();
    this.#transitionToAnime(anime);
  }

  setAnimeList(animeList, startIndex = 0) {
    if (!this.initialized) this.init();
    const list = Array.isArray(animeList) ? animeList.filter(Boolean) : [];
    if (list.length === 0) {
      this.reset();
      return;
    }

    this.slides = list;
    this.slideIndex = Math.max(0, Math.min(startIndex, list.length - 1));
    this.autoSlide = list.length > 1;
    this.#transitionToAnime(this.slides[this.slideIndex]);
    this.#syncSlideTimer();
  }

  reset() {
    if (!this.initialized) this.init();
    this.slides = FEATURED_ANIME_SLIDES;
    this.slideIndex = 0;
    this.autoSlide = true;
    this.#transitionToAnime(this.slides[0]);
    this.#syncSlideTimer();
  }

  destroy() {
    if (!this.initialized) return;
    this.#stopLoop();
    this.#stopSlideTimer();
    window.removeEventListener("resize", this.#handleResize);
    document.removeEventListener("visibilitychange", this.#handleVisibilityChange);
    this.reducedMotionQuery?.removeEventListener?.("change", this.#handleReducedMotionChange);
    this.root?.remove();
    this.styleEl?.remove();
    this.initialized = false;
  }

  #findFeatured4K(title) {
    const clean = String(title || "").toLowerCase();
    if (!clean) return "";
    const hit = FEATURED_ANIME_SLIDES.find((s) => clean.includes(s.title.toLowerCase()));
    return hit?.backdropUrl || "";
  }

  #transitionToAnime(anime) {
    const nextTheme =
      anime?.theme && Array.isArray(anime.theme.colors) && anime.theme.colors.length >= 3
        ? anime.theme
        : DEFAULT_THEME;

    const cached4k = anime?.title ? this.backdropCache.get(anime.title.toLowerCase()) : "";
    const featured4k = this.#findFeatured4K(anime?.title);
    const primary4k = anime?.backdropUrl || cached4k || featured4k || "";
    const bannerUrl = typeof anime?.bannerImage === "string" ? anime.bannerImage.trim() : "";
    const coverUrl = typeof anime?.picture === "string" ? anime.picture.trim() : "";

    const nextImageUrl = primary4k || bannerUrl || coverUrl;
    const fallbackUrl = primary4k ? bannerUrl || coverUrl : coverUrl;
    const isCoverOnly = !primary4k && !bannerUrl && Boolean(coverUrl);

    const sameSlide =
      nextTheme.particle === this.theme.particle &&
      nextTheme.mood === this.theme.mood &&
      JSON.stringify(nextTheme.colors) === JSON.stringify(this.theme.colors) &&
      nextImageUrl === this.currentImageUrl;

    if (sameSlide) return;

    const particleChanged = nextTheme.particle !== this.theme.particle;
    this.theme = nextTheme;
    this.currentImageUrl = nextImageUrl;

    const nextIndex = this.activeLayerIndex === 0 ? 1 : 0;
    const currentLayer = this.layers[this.activeLayerIndex];
    const nextLayer = this.layers[nextIndex];
    const token = ++this.themeToken;

    this.#applyLayerTheme(nextLayer, nextTheme, nextImageUrl, fallbackUrl, isCoverOnly, token);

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

    if (!primary4k && anime?.title && !this.backdropCache.has(anime.title.toLowerCase())) {
      this.#upgradeSlideTo4K(anime, nextLayer, token);
    }
  }

  async #upgradeSlideTo4K(anime, layer, token) {
    const key = anime.title.toLowerCase();
    try {
      const res = await fetch(`/api/backdrop?title=${encodeURIComponent(anime.title)}`);
      if (!res.ok) return;
      const data = await res.json();
      const hdUrl = data?.url || "";
      this.backdropCache.set(key, hdUrl);
      if (!hdUrl || token !== this.themeToken) return;

      anime.backdropUrl = hdUrl;
      this.currentImageUrl = hdUrl;
      this.#applyPosterImage(layer, hdUrl, "", false, token);
    } catch {
      this.backdropCache.set(key, "");
    }
  }

  #applyLayerTheme(layer, theme, imageUrl, fallbackUrl, isCoverOnly, token) {
    layer.gradient.style.background = buildGradientCss(theme.colors);
    layer.poster.classList.remove("is-loaded", "is-cover-only");
    layer.poster.style.backgroundImage = "";
    this.#applyPosterImage(layer, imageUrl, fallbackUrl, isCoverOnly, token);
  }

  #applyPosterImage(layer, imageUrl, fallbackUrl, isCoverOnly, token) {
    if (!imageUrl) return;
    if (isCoverOnly) {
      layer.poster.classList.add("is-cover-only");
    } else {
      layer.poster.classList.remove("is-cover-only");
    }

    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      if (token !== this.themeToken) return;
      layer.poster.style.backgroundImage = `url("${imageUrl}")`;
      requestAnimationFrame(() => {
        if (token === this.themeToken) {
          layer.poster.classList.add("is-loaded");
        }
      });
    };
    img.onerror = () => {
      if (fallbackUrl && fallbackUrl !== imageUrl && token === this.themeToken) {
        this.#applyPosterImage(layer, fallbackUrl, "", true, token);
      }
    };
    img.src = imageUrl;
  }

  #syncSlideTimer() {
    this.#stopSlideTimer();
    if (!this.autoSlide || this.prefersReducedMotion || document.hidden || this.slides.length <= 1) {
      return;
    }

    this.slideTimerId = setInterval(() => {
      if (document.hidden || this.prefersReducedMotion || !this.autoSlide) return;
      this.slideIndex = (this.slideIndex + 1) % this.slides.length;
      this.#transitionToAnime(this.slides[this.slideIndex]);
    }, SLIDE_INTERVAL_MS);
  }

  #stopSlideTimer() {
    if (this.slideTimerId) {
      clearInterval(this.slideTimerId);
      this.slideTimerId = null;
    }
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
    this.#syncSlideTimer();
  };

  #handleReducedMotionChange = (event) => {
    this.prefersReducedMotion = Boolean(event.matches);
    this.#syncAnimationLoop();
    this.#syncSlideTimer();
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
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export const animatedBackground = new AnimatedBackgroundController();
