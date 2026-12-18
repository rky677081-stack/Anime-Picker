import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const WALLHAVEN_API = "https://wallhaven.cc/api/v1/search";
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

export class BackdropClient {
  constructor({
    cacheDir = path.resolve(process.cwd(), "cache"),
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = 7000,
    minIntervalMs = 500,
    fetchImpl = fetch,
    nowFn = () => Date.now(),
    sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {}) {
    this.cacheDir = cacheDir;
    this.ttlMs = ttlMs;
    this.timeoutMs = timeoutMs;
    this.minIntervalMs = minIntervalMs;
    this.fetchImpl = fetchImpl;
    this.nowFn = nowFn;
    this.sleepFn = sleepFn;
    this.memoryCache = new Map();
    this.inFlight = new Map();
    this.queueTail = Promise.resolve();
    this.lastRequestAt = 0;

    fs.mkdirSync(this.cacheDir, { recursive: true });
  }

  #getCachePath(key) {
    const hash = crypto.createHash("sha256").update(key).digest("hex").slice(0, 24);
    return path.join(this.cacheDir, `backdrop_${hash}.json`);
  }

  #readCache(key) {
    if (this.memoryCache.has(key)) return this.memoryCache.get(key);
    const filePath = this.#getCachePath(key);
    try {
      if (!fs.existsSync(filePath)) return null;
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (parsed && typeof parsed.fetchedAt === "number") {
        this.memoryCache.set(key, parsed);
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  #writeCache(key, data) {
    const entry = { fetchedAt: this.nowFn(), data };
    this.memoryCache.set(key, entry);
    try {
      fs.writeFileSync(this.#getCachePath(key), JSON.stringify(entry), "utf-8");
    } catch {
      // ignore disk failure
    }
    return entry;
  }

  #schedule(fn) {
    const run = this.queueTail.then(async () => {
      const elapsed = this.nowFn() - this.lastRequestAt;
      if (this.lastRequestAt > 0 && elapsed < this.minIntervalMs) {
        await this.sleepFn(this.minIntervalMs - elapsed);
      }
      this.lastRequestAt = this.nowFn();
      return fn();
    });
    this.queueTail = run.catch(() => {});
    return run;
  }

  async #queryWallhaven(title, atleast) {
    return this.#schedule(async () => {
      const url = `${WALLHAVEN_API}?q=${encodeURIComponent(`+${title}`)}&categories=010&purity=100&atleast=${atleast}&ratios=16x9,16x10&sorting=relevance`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await this.fetchImpl(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const json = await res.json();
        const items = Array.isArray(json?.data) ? json.data : [];
        if (items.length === 0) return null;
        // Prefer SFW 4K/HD image under 4.5MB for quick page rendering
        const preferred =
          items.find((x) => x?.purity === "sfw" && (x.file_size || 0) <= 4_500_000) ||
          items.find((x) => x?.purity === "sfw");
        return preferred
          ? {
              url: preferred.path,
              resolution: preferred.resolution || "",
            }
          : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    });
  }

  async getBackdrop(title) {
    const clean = String(title || "")
      .replace(/\(.*?\)/g, " ")
      .replace(/season\s*\d+/gi, " ")
      .replace(/part\s*\d+/gi, " ")
      .replace(/[:\-–].*$/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!clean) return { url: null, resolution: "" };

    const key = clean.toLowerCase();
    const cached = this.#readCache(key);
    if (cached && this.nowFn() - cached.fetchedAt < this.ttlMs) {
      return cached.data;
    }

    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = (async () => {
      try {
        let hit = await this.#queryWallhaven(clean, "3840x2160");
        if (!hit) {
          hit = await this.#queryWallhaven(clean, "1920x1080");
        }
        const result = hit || { url: null, resolution: "" };
        this.#writeCache(key, result);
        return result;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }
}
