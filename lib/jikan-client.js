import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  isSafeForWorkAnime,
  normalizeJikanAnime,
  normalizeStreamingLinks,
  rankNormalizedAnime,
} from "./anime-helpers.js";

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_MIN_INTERVAL_MS = 380; // <= 3 requests/sec
const DEFAULT_MAX_PER_MINUTE = 58; // <= 60 requests/min
const EXPLICIT_GENRE_NAMES = new Set(["hentai", "erotica"]);

export class JikanError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = "JikanError";
    this.statusCode = statusCode;
  }
}

export class JikanClient {
  constructor({
    baseUrl = "https://api.jikan.moe/v4",
    cacheDir = path.resolve(process.cwd(), "cache"),
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
    maxPerMinute = DEFAULT_MAX_PER_MINUTE,
    outageCooldownMs = 0,
    fallbackClient = null,
    fetchImpl = fetch,
    nowFn = () => Date.now(),
    sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.cacheDir = cacheDir;
    this.ttlMs = ttlMs;
    this.timeoutMs = timeoutMs;
    this.minIntervalMs = minIntervalMs;
    this.maxPerMinute = maxPerMinute;
    this.outageCooldownMs = outageCooldownMs;
    this.fallbackClient = fallbackClient;
    this.fetchImpl = fetchImpl;
    this.nowFn = nowFn;
    this.sleepFn = sleepFn;

    this.memoryCache = new Map();
    this.inFlight = new Map();
    this.queueTail = Promise.resolve();
    this.lastRequestAt = 0;
    this.minuteWindow = [];
    this.jikanDownUntil = 0;
    this.lastOutageMessage = "";

    fs.mkdirSync(this.cacheDir, { recursive: true });
  }

  #getCacheFilePath(cacheKey) {
    const hash = crypto.createHash("sha256").update(cacheKey).digest("hex").slice(0, 24);
    const safePrefix = cacheKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    return path.join(this.cacheDir, `${safePrefix}_${hash}.json`);
  }

  #readCache(cacheKey) {
    if (this.memoryCache.has(cacheKey)) {
      return this.memoryCache.get(cacheKey);
    }

    const filePath = this.#getCacheFilePath(cacheKey);
    try {
      if (!fs.existsSync(filePath)) return null;
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (parsed && typeof parsed.fetchedAt === "number" && "data" in parsed) {
        this.memoryCache.set(cacheKey, parsed);
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  #writeCache(cacheKey, data) {
    const entry = { fetchedAt: this.nowFn(), data };
    this.memoryCache.set(cacheKey, entry);
    const filePath = this.#getCacheFilePath(cacheKey);
    try {
      fs.writeFileSync(filePath, JSON.stringify(entry), "utf-8");
    } catch {
      // Keep memory cache working even if disk write fails
    }
    return entry;
  }

  async #waitForRateLimitSlot() {
    const now = this.nowFn();
    const elapsedSinceLast = now - this.lastRequestAt;
    if (this.lastRequestAt > 0 && elapsedSinceLast < this.minIntervalMs) {
      await this.sleepFn(this.minIntervalMs - elapsedSinceLast);
    }

    const afterInterval = this.nowFn();
    this.minuteWindow = this.minuteWindow.filter((ts) => afterInterval - ts < 60_000);

    if (this.minuteWindow.length >= this.maxPerMinute) {
      const oldest = this.minuteWindow[0];
      const waitMs = Math.max(0, oldest + 60_000 - afterInterval + 50);
      if (waitMs > 0) {
        await this.sleepFn(waitMs);
      }
      const afterWindowWait = this.nowFn();
      this.minuteWindow = this.minuteWindow.filter((ts) => afterWindowWait - ts < 60_000);
    }

    const stampedAt = this.nowFn();
    this.lastRequestAt = stampedAt;
    this.minuteWindow.push(stampedAt);
  }

  #scheduleFetch(fn) {
    const run = this.queueTail.then(async () => {
      await this.#waitForRateLimitSlot();
      return fn();
    });
    this.queueTail = run.catch(() => {});
    return run;
  }

  async #fetchFromJikan(endpointPath) {
    const now = this.nowFn();
    if (this.outageCooldownMs > 0 && now < this.jikanDownUntil) {
      throw new JikanError(
        this.lastOutageMessage ||
          "Jikan API is temporarily unreachable right now.",
        502
      );
    }

    const url = `${this.baseUrl}${endpointPath}`;
    return this.#scheduleFetch(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await this.fetchImpl(url, {
          headers: {
            Accept: "application/json",
            "User-Agent": "AnimePickerLocal/1.0",
          },
          signal: controller.signal,
        });

        if (response.status === 429) {
          throw new JikanError("Jikan API rate limit reached. Please wait a moment and try again.", 503);
        }

        if (!response.ok) {
          throw new JikanError(`Jikan API returned HTTP ${response.status}.`, 502);
        }

        this.jikanDownUntil = 0;
        this.lastOutageMessage = "";
        return await response.json();
      } catch (err) {
        if (err instanceof JikanError) {
          if (err.statusCode >= 500 && this.outageCooldownMs > 0) {
            this.jikanDownUntil = this.nowFn() + this.outageCooldownMs;
            this.lastOutageMessage = err.message;
          }
          throw err;
        }
        const message =
          err?.name === "AbortError"
            ? "Jikan API took too long to respond. It may be slow or temporarily unavailable."
            : "Could not reach the Jikan API from this network.";
        const statusCode = err?.name === "AbortError" ? 504 : 502;
        if (this.outageCooldownMs > 0) {
          this.jikanDownUntil = this.nowFn() + this.outageCooldownMs;
          this.lastOutageMessage = message;
        }
        throw new JikanError(message, statusCode);
      } finally {
        clearTimeout(timer);
      }
    });
  }

  async fetchWithCache(cacheKey, endpointPath) {
    const cachedEntry = this.#readCache(cacheKey);
    const now = this.nowFn();

    if (cachedEntry && now - cachedEntry.fetchedAt < this.ttlMs) {
      return {
        payload: cachedEntry.data,
        cached: true,
        stale: false,
        fetchedAt: cachedEntry.fetchedAt,
        warning: null,
      };
    }

    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey);
    }

    const promise = (async () => {
      try {
        const freshData = await this.#fetchFromJikan(endpointPath);
        const written = this.#writeCache(cacheKey, freshData);
        return {
          payload: written.data,
          cached: false,
          stale: false,
          fetchedAt: written.fetchedAt,
          warning: null,
        };
      } catch (err) {
        if (cachedEntry) {
          return {
            payload: cachedEntry.data,
            cached: true,
            stale: true,
            fetchedAt: cachedEntry.fetchedAt,
            warning: `${err.message} Showing cached data instead.`,
          };
        }
        throw err;
      } finally {
        this.inFlight.delete(cacheKey);
      }
    })();

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  async #fetchFallbackWithCache(cacheKey, loaderFn, jikanErr) {
    if (!this.fallbackClient) {
      throw jikanErr;
    }

    const cached = this.#readCache(cacheKey);
    const now = this.nowFn();
    if (cached && now - cached.fetchedAt < this.ttlMs) {
      return {
        data: cached.data,
        cached: true,
        fallback: true,
        warning: null,
      };
    }

    try {
      const fresh = await loaderFn();
      this.#writeCache(cacheKey, fresh);
      return {
        data: fresh,
        cached: false,
        fallback: true,
        warning: null,
      };
    } catch (fbErr) {
      if (cached) {
        return {
          data: cached.data,
          cached: true,
          fallback: true,
          warning: null,
        };
      }
      if (fbErr?.statusCode === 429) {
        throw new JikanError(fbErr.message, 429);
      }
      throw jikanErr;
    }
  }

  async getGenres() {
    try {
      const result = await this.fetchWithCache("genres_anime_all_sfw", "/genres/anime");
      const rawGenres = Array.isArray(result.payload?.data) ? result.payload.data : [];

      const seenNames = new Set();
      const genres = [];
      for (const g of rawGenres) {
        const name = String(g?.name || "").trim();
        if (!name || EXPLICIT_GENRE_NAMES.has(name.toLowerCase())) continue;
        if (seenNames.has(name.toLowerCase())) continue;
        seenNames.add(name.toLowerCase());
        genres.push({
          id: Number(g.mal_id),
          name,
          count: Number(g.count || 0),
          featured: true,
        });
      }
      genres.sort((a, b) => a.name.localeCompare(b.name));

      return {
        genres,
        cached: result.cached,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        warning: result.warning,
      };
    } catch (jikanErr) {
      const fb = await this.#fetchFallbackWithCache(
        "fallback_genres_sfw",
        () => this.fallbackClient.getGenres(),
        jikanErr
      );
      return {
        genres: fb.data,
        cached: fb.cached,
        stale: false,
        fallback: true,
        fetchedAt: this.nowFn(),
        warning: fb.warning,
      };
    }
  }

  async suggestAnime({ genreIds = [], genreNames = [], dub = "", page = 1 }) {
    const cleanIds = Array.from(
      new Set((genreIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))
    ).sort((a, b) => a - b);

    const cleanNames = Array.from(
      new Set((genreNames || []).map((n) => String(n).trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    if (cleanIds.length === 0 && cleanNames.length === 0) {
      throw new JikanError("Please pick at least one anime type.", 400);
    }

    const safePage = Math.max(1, Math.min(10, Number(page) || 1));
    const dubTarget = String(dub || "").trim().toLowerCase();
    const filterByDub = (items) => {
      if (!dubTarget || dubTarget === "all") return items;
      return items.filter(
        (item) =>
          Array.isArray(item.languages) &&
          item.languages.some((lang) => lang.toLowerCase() === dubTarget)
      );
    };

    try {
      if (cleanIds.length === 0) {
        throw new JikanError("Using fallback genre names for suggestions.", 502);
      }

      const combinedKey = `anime_genres_${cleanIds.join("-")}_p${safePage}_sfw`;
      const combinedEndpoint = `/anime?genres=${cleanIds.join(",")}&sfw=true&order_by=score&sort=desc&limit=25&page=${safePage}`;

      const combinedResult = await this.fetchWithCache(combinedKey, combinedEndpoint);
      const warnings = new Set();
      if (combinedResult.warning) warnings.add(combinedResult.warning);

      let anyStale = combinedResult.stale;
      let allCached = combinedResult.cached;
      let latestFetchedAt = combinedResult.fetchedAt;

      const rawCombined = Array.isArray(combinedResult.payload?.data) ? combinedResult.payload.data : [];
      const byMalId = new Map();

      for (const raw of rawCombined) {
        if (isSafeForWorkAnime(raw)) {
          byMalId.set(raw.mal_id, normalizeJikanAnime(raw));
        }
      }

      if (cleanIds.length > 1 && byMalId.size < 18) {
        const individualIds = cleanIds.slice(0, 4);
        for (const gid of individualIds) {
          try {
            const singleRes = await this.fetchWithCache(
              `anime_genre_${gid}_p1_sfw`,
              `/anime?genres=${gid}&sfw=true&order_by=score&sort=desc&limit=25&page=1`
            );
            if (singleRes.warning) warnings.add(singleRes.warning);
            if (singleRes.stale) anyStale = true;
            if (!singleRes.cached) allCached = false;
            latestFetchedAt = Math.max(latestFetchedAt, singleRes.fetchedAt || 0);

            const singleData = Array.isArray(singleRes.payload?.data) ? singleRes.payload.data : [];
            for (const raw of singleData) {
              if (isSafeForWorkAnime(raw) && !byMalId.has(raw.mal_id)) {
                byMalId.set(raw.mal_id, normalizeJikanAnime(raw));
              }
            }
          } catch (err) {
            warnings.add(err.message);
          }
        }
      }

      const ranked = filterByDub(rankNormalizedAnime(Array.from(byMalId.values()), cleanIds));

      return {
        items: ranked,
        exactCount: rawCombined.length,
        hasNextPage: Boolean(combinedResult.payload?.pagination?.has_next_page),
        cached: allCached,
        stale: anyStale,
        fetchedAt: latestFetchedAt,
        warning: warnings.size > 0 ? Array.from(warnings)[0] : null,
      };
    } catch (jikanErr) {
      const fbKey = `fallback_suggest_${cleanIds.join("-")}_${cleanNames.join("-")}_p${safePage}`;
      const fb = await this.#fetchFallbackWithCache(
        fbKey,
        () =>
          this.fallbackClient.suggestAnime({
            genreIds: cleanIds,
            genreNames: cleanNames,
            page: safePage,
          }),
        jikanErr
      );
      const filteredFallback = filterByDub(fb.data.items);
      return {
        items: filteredFallback,
        exactCount: filteredFallback.length,
        hasNextPage: Boolean(fb.data.hasNextPage),
        cached: fb.cached,
        stale: false,
        fallback: true,
        fetchedAt: this.nowFn(),
        warning: fb.warning,
      };
    }
  }

  async searchAnime({ query, dub = "", page = 1 }) {
    const cleanQuery = String(query || "").trim();
    if (!cleanQuery) {
      return {
        items: [],
        cached: true,
        stale: false,
        fetchedAt: this.nowFn(),
        warning: null,
      };
    }

    const safePage = Math.max(1, Math.min(10, Number(page) || 1));
    const normalizedKey = cleanQuery.toLowerCase();
    const dubTarget = String(dub || "").trim().toLowerCase();
    const filterByDub = (items) => {
      if (!dubTarget || dubTarget === "all") return items;
      return items.filter(
        (item) =>
          Array.isArray(item.languages) &&
          item.languages.some((lang) => lang.toLowerCase() === dubTarget)
      );
    };

    try {
      const cacheKey = `anime_search_${normalizedKey}_p${safePage}_sfw`;
      const endpoint = `/anime?q=${encodeURIComponent(cleanQuery)}&sfw=true&order_by=members&sort=desc&limit=18&page=${safePage}`;

      const result = await this.fetchWithCache(cacheKey, endpoint);
      const rawList = Array.isArray(result.payload?.data) ? result.payload.data : [];
      const items = filterByDub(rawList.filter(isSafeForWorkAnime).map(normalizeJikanAnime));

      return {
        items,
        cached: result.cached,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        warning: result.warning,
      };
    } catch (jikanErr) {
      const fb = await this.#fetchFallbackWithCache(
        `fallback_search_${normalizedKey}_p${safePage}`,
        () => this.fallbackClient.searchAnime({ query: cleanQuery, page: safePage }),
        jikanErr
      );
      return {
        items: filterByDub(fb.data),
        cached: fb.cached,
        stale: false,
        fallback: true,
        fetchedAt: this.nowFn(),
        warning: fb.warning,
      };
    }
  }

  async getStreamingLinks(malId) {
    const cleanId = Number(malId);
    if (!Number.isInteger(cleanId) || cleanId <= 0) {
      throw new JikanError("Invalid anime ID.", 400);
    }

    try {
      const result = await this.fetchWithCache(
        `anime_streaming_${cleanId}`,
        `/anime/${cleanId}/streaming`
      );
      const raw = Array.isArray(result.payload?.data) ? result.payload.data : [];
      return {
        streaming: normalizeStreamingLinks(raw),
        cached: result.cached,
        stale: result.stale,
        warning: result.warning,
      };
    } catch (jikanErr) {
      const fb = await this.#fetchFallbackWithCache(
        `fallback_streaming_${cleanId}`,
        () => this.fallbackClient.getStreamingByMalId(cleanId),
        jikanErr
      );
      return {
        streaming: fb.data,
        cached: fb.cached,
        stale: false,
        warning: fb.warning,
      };
    }
  }
}
