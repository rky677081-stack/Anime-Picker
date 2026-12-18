import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  isSafeForWorkAnime,
  normalizeJikanAnime,
  normalizeStreamingLinks,
  rankNormalizedAnime,
  shortenSynopsis,
} from "../lib/anime-helpers.js";
import { AniListFallbackClient } from "../lib/anilist-fallback.js";
import { BackdropClient } from "../lib/backdrop-client.js";
import { extractAniListLanguages, hasVerifiedHindiDub } from "../lib/dub-languages.js";
import { JikanClient, JikanError } from "../lib/jikan-client.js";
import { resolveThemeForAnime } from "../lib/theme-resolver.js";
import { createApp } from "../app.js";
import { pickSuggestions } from "../js/anime-logic.js";

function makeTempCacheDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "anime-picker-test-"));
}

function makeSampleRawAnime({
  id,
  title,
  genres = [{ mal_id: 1, name: "Action" }],
  score = 8.1,
  episodes = 24,
  year = 2022,
  rating = "PG-13 - Teens 13 or older",
  explicitGenres = [],
} = {}) {
  return {
    mal_id: id,
    title,
    title_english: title,
    images: {
      webp: { image_url: `https://example.com/${id}.webp` },
    },
    genres,
    explicit_genres: explicitGenres,
    themes: [],
    demographics: [],
    synopsis: `${title} is a great series. [Written by MAL Rewrite]`,
    episodes,
    year,
    score,
    rating,
    url: `https://myanimelist.net/anime/${id}`,
  };
}

test("anime helpers clean synopsis, filter adult entries, and rank by match score", () => {
  assert.equal(
    shortenSynopsis("A thrilling adventure.<br><br>(Source: MAL Rewrite) [Written by MAL Rewrite]"),
    "A thrilling adventure."
  );

  assert.equal(isSafeForWorkAnime(makeSampleRawAnime({ id: 1, title: "Safe" })), true);
  assert.equal(
    isSafeForWorkAnime(makeSampleRawAnime({ id: 2, title: "Adult", rating: "Rx - Hentai" })),
    false
  );
  assert.equal(
    isSafeForWorkAnime(
      makeSampleRawAnime({ id: 3, title: "Explicit", genres: [{ mal_id: 12, name: "Hentai" }] })
    ),
    false
  );

  const items = [
    normalizeJikanAnime(
      makeSampleRawAnime({
        id: 10,
        title: "One Match High Score",
        genres: [{ mal_id: 1, name: "Action" }],
        score: 9.2,
      })
    ),
    normalizeJikanAnime(
      makeSampleRawAnime({
        id: 11,
        title: "Two Matches",
        genres: [
          { mal_id: 1, name: "Action" },
          { mal_id: 4, name: "Comedy" },
        ],
        score: 7.5,
      })
    ),
    normalizeJikanAnime(
      makeSampleRawAnime({
        id: 12,
        title: "Two Matches Higher Score",
        genres: [
          { mal_id: 1, name: "Action" },
          { mal_id: 4, name: "Comedy" },
        ],
        score: 8.6,
      })
    ),
  ];

  const ranked = rankNormalizedAnime(items, [1, 4]);
  assert.deepEqual(
    ranked.map((x) => x.id),
    ["12", "11", "10"]
  );
  assert.deepEqual(
    ranked.map((x) => x.matchScore),
    [2, 2, 1]
  );
});

test("pickSuggestions returns 3-6 results sorted high-to-low and cycles unseen items", () => {
  const ranked = Array.from({ length: 12 }, (_, idx) => ({
    id: String(idx + 1),
    title: `Anime ${idx + 1}`,
    matchScore: idx < 4 ? 2 : 1,
    score: 8.0,
  }));

  const first = pickSuggestions(ranked, { limit: 6, rng: () => 0.3 });
  assert.equal(first.items.length, 6);
  for (let i = 1; i < first.items.length; i += 1) {
    assert.ok(first.items[i - 1].matchScore >= first.items[i].matchScore);
  }

  const second = pickSuggestions(ranked, {
    limit: 6,
    seenIds: first.nextSeenIds,
    previousIds: new Set(first.items.map((x) => x.id)),
    rng: () => 0.3,
  });
  assert.equal(second.items.length, 6);

  const firstIds = new Set(first.items.map((x) => x.id));
  const overlap = second.items.filter((x) => firstIds.has(x.id));
  assert.equal(overlap.length, 0);
});

test("JikanClient caches for 24h, persists to disk, enforces sfw, and falls back to stale cache", async () => {
  const cacheDir = makeTempCacheDir();
  let fakeNow = 1_000_000;
  let fetchCount = 0;
  let shouldFail = false;
  const calledUrls = [];

  const mockFetch = async (url) => {
    fetchCount += 1;
    calledUrls.push(url);
    if (shouldFail) {
      throw new Error("network down");
    }

    if (url.includes("/genres/anime")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { mal_id: 1, name: "Action", count: 5000 },
            { mal_id: 4, name: "Comedy", count: 4000 },
            { mal_id: 12, name: "Hentai", count: 1000 },
          ],
        }),
      };
    }

    return {
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          makeSampleRawAnime({ id: 100, title: "Safe Action", genres: [{ mal_id: 1, name: "Action" }] }),
          makeSampleRawAnime({ id: 101, title: "Adult Entry", rating: "Rx - Hentai" }),
        ],
        pagination: { has_next_page: false },
      }),
    };
  };

  try {
    const client = new JikanClient({
      cacheDir,
      ttlMs: 24 * 60 * 60 * 1000,
      minIntervalMs: 0,
      fetchImpl: mockFetch,
      nowFn: () => fakeNow,
      sleepFn: async () => {},
    });

    const g1 = await client.getGenres();
    assert.equal(g1.cached, false);
    assert.deepEqual(
      g1.genres.map((g) => g.name),
      ["Action", "Comedy"]
    );
    assert.equal(fetchCount, 1);

    // Within 24h: served from cache without calling fetch
    fakeNow += 60 * 60 * 1000;
    const g2 = await client.getGenres();
    assert.equal(g2.cached, true);
    assert.equal(g2.stale, false);
    assert.equal(fetchCount, 1);

    // New client instance reads persisted disk cache
    const clientReloaded = new JikanClient({
      cacheDir,
      ttlMs: 24 * 60 * 60 * 1000,
      minIntervalMs: 0,
      fetchImpl: mockFetch,
      nowFn: () => fakeNow,
      sleepFn: async () => {},
    });
    const g3 = await clientReloaded.getGenres();
    assert.equal(g3.cached, true);
    assert.equal(fetchCount, 1);

    // After 24h TTL expires and Jikan fails: returns stale cached data + warning
    fakeNow += 24 * 60 * 60 * 1000 + 1;
    shouldFail = true;
    const gStale = await clientReloaded.getGenres();
    assert.equal(gStale.cached, true);
    assert.equal(gStale.stale, true);
    assert.ok(gStale.warning && gStale.warning.includes("cached data"));
    assert.equal(gStale.genres.length, 2);

    // Uncached endpoint failure throws clear JikanError
    await assert.rejects(
      () => clientReloaded.searchAnime({ query: "Frieren" }),
      (err) => err instanceof JikanError && err.statusCode === 502
    );

    // Verify sfw=true is passed on /anime endpoints and Rx entries are stripped
    shouldFail = false;
    const suggested = await clientReloaded.suggestAnime({ genreIds: [1] });
    assert.ok(calledUrls.some((u) => u.includes("sfw=true")));
    assert.deepEqual(
      suggested.items.map((a) => a.title),
      ["Safe Action"]
    );
  } finally {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
});

test("JikanClient enforces rate limiting spacing and 60/min window", async () => {
  const cacheDir = makeTempCacheDir();
  let fakeNow = 10_000;
  const sleeps = [];

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: [] }),
  });

  try {
    const client = new JikanClient({
      cacheDir,
      minIntervalMs: 400,
      maxPerMinute: 2,
      fetchImpl: mockFetch,
      nowFn: () => fakeNow,
      sleepFn: async (ms) => {
        sleeps.push(ms);
        fakeNow += ms;
      },
    });

    await client.searchAnime({ query: "one" });
    await client.searchAnime({ query: "two" });
    await client.searchAnime({ query: "three" });

    assert.equal(sleeps[0], 400);
    assert.ok(sleeps.some((ms) => ms > 50_000), "Expected minute-window backoff when hitting maxPerMinute");
  } finally {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
});

test("Express app routes handle genres, validation, suggestions, search, and static safety", async () => {
  const cacheDir = makeTempCacheDir();
  const client = new JikanClient({
    cacheDir,
    minIntervalMs: 0,
    sleepFn: async () => {},
    fetchImpl: async (url) => {
      if (url.includes("/genres/anime")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              { mal_id: 1, name: "Action", count: 5000 },
              { mal_id: 4, name: "Comedy", count: 4000 },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            makeSampleRawAnime({
              id: 21,
              title: "Spy x Family",
              genres: [
                { mal_id: 1, name: "Action" },
                { mal_id: 4, name: "Comedy" },
              ],
              score: 8.5,
            }),
          ],
          pagination: { has_next_page: false },
        }),
      };
    },
  });

  const app = createApp(client);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const genresRes = await fetch(`${base}/api/genres`);
    assert.equal(genresRes.status, 200);
    const genresJson = await genresRes.json();
    assert.equal(genresJson.genres.length, 2);

    const badSuggest = await fetch(`${base}/api/suggestions`);
    assert.equal(badSuggest.status, 400);
    const badJson = await badSuggest.json();
    assert.match(badJson.error, /at least one/i);

    const suggestRes = await fetch(`${base}/api/suggestions?genres=1,4`);
    assert.equal(suggestRes.status, 200);
    const suggestJson = await suggestRes.json();
    assert.equal(suggestJson.items.length, 1);
    assert.equal(suggestJson.items[0].matchScore, 2);

    const searchRes = await fetch(`${base}/api/search?q=Spy`);
    assert.equal(searchRes.status, 200);
    const searchJson = await searchRes.json();
    assert.equal(searchJson.items[0].title, "Spy x Family");

    const homeRes = await fetch(`${base}/`);
    assert.equal(homeRes.status, 200);

    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { ok: true });

    const watchLaterRes = await fetch(`${base}/watch-later.html`);
    assert.equal(watchLaterRes.status, 200);

    const hiddenInternal = await fetch(`${base}/lib/jikan-client.js`);
    assert.equal(hiddenInternal.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
});

test("JikanClient uses fallback client when Jikan fails and no Jikan cache exists", async () => {
  const cacheDir = makeTempCacheDir();
  const fallbackClient = new AniListFallbackClient({
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      if (body.query.includes("GenreCollection")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              GenreCollection: ["Action", "Comedy", "Hentai"],
              MediaTagCollection: [
                { name: "Isekai", category: "Theme-Fantasy", isAdult: false },
                { name: "4-koma", category: "Technical", isAdult: false },
              ],
            },
          }),
        };
      }
      if (body.query.includes("search: $search")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              Page: {
                pageInfo: { hasNextPage: false },
                media: [],
              },
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            top: {
              pageInfo: { hasNextPage: false },
              media: [
                {
                  id: 99,
                  isAdult: false,
                  title: { romaji: "Test Show", english: "Test Show" },
                  genres: ["Action", "Comedy"],
                  tags: [{ name: "Isekai", isAdult: false, isMediaSpoiler: true }],
                  episodes: 12,
                  seasonYear: 2024,
                  averageScore: 84,
                  description: "Great show.<br>(Source: MAL Rewrite)",
                  coverImage: {
                    extraLarge: "https://example.com/99-hd.jpg",
                    large: "https://example.com/99.jpg",
                  },
                  siteUrl: "https://anilist.co/anime/99",
                },
              ],
            },
            pop: { media: [] },
          },
        }),
      };
    },
  });

  try {
    const client = new JikanClient({
      cacheDir,
      minIntervalMs: 0,
      sleepFn: async () => {},
      fetchImpl: async () => {
        throw new Error("Jikan unreachable");
      },
      fallbackClient,
    });

    const genresRes = await client.getGenres();
    assert.equal(genresRes.genres.length, 3);
    assert.ok(genresRes.genres.some((g) => g.name === "Isekai" && g.featured === true));
    assert.equal(genresRes.fallback, true);
    assert.equal(genresRes.warning, null);

    const suggestRes = await client.suggestAnime({
      genreIds: [1, 4],
      genreNames: ["Action", "Comedy", "Isekai"],
    });
    assert.equal(suggestRes.items.length, 1);
    assert.equal(suggestRes.items[0].matchScore, 3);
    assert.equal(suggestRes.items[0].score, 8.4);
    assert.equal(suggestRes.items[0].picture, "https://example.com/99-hd.jpg");
    assert.equal(suggestRes.items[0].synopsis, "Great show.");

    const normalizedLinks = normalizeStreamingLinks([
      { site: "Twitter", url: "https://twitter.com/test", type: "SOCIAL" },
      { site: "YouTube", url: "https://youtube.com/a", type: "STREAMING" },
      { site: "Netflix", url: "https://netflix.com/title/1", type: "STREAMING" },
      { site: "Netflix", url: "https://netflix.com/title/2", type: "STREAMING" },
      { site: "Crunchyroll", url: "https://crunchyroll.com/show", type: "STREAMING" },
      { site: "Bad", url: "javascript:alert(1)", type: "STREAMING" },
    ]);
    assert.deepEqual(
      normalizedLinks.map((l) => l.name),
      ["Crunchyroll", "Netflix", "YouTube"]
    );

    assert.equal(hasVerifiedHindiDub("Jujutsu Kaisen"), true);
    assert.equal(hasVerifiedHindiDub("Some Obscure OVA"), false);

    const langs = extractAniListLanguages({
      title: { english: "Demon Slayer: Kimetsu no Yaiba", romaji: "Kimetsu no Yaiba" },
      characters: {
        edges: [
          {
            jp: [{ id: 1 }],
            en: [{ id: 2 }],
            es: [{ id: 3 }],
            fr: [],
            de: [],
            pt: [],
            it: [],
            ko: [],
          },
        ],
      },
    });
    assert.deepEqual(langs, ["Hindi", "English", "Japanese", "Spanish"]);

    const themesFile = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "data/anime-themes.json"), "utf-8")
    );
    assert.ok(themesFile.anime.length >= 60);
    for (const entry of themesFile.anime) {
      assert.ok(Array.isArray(entry.colors) && entry.colors.length >= 3 && entry.colors.length <= 5);
      assert.equal(typeof entry.particle, "string");
      assert.ok(entry.particle.length > 0);
      assert.equal(typeof entry.mood, "string");
      assert.ok(entry.mood.length > 0);
    }

    assert.equal(resolveThemeForAnime({ title: "Naruto" }).mood, "energetic");
    assert.equal(resolveThemeForAnime({ title: "One Piece" }).mood, "adventurous");
    assert.equal(resolveThemeForAnime({ title: "Attack on Titan" }).mood, "tense");
    assert.equal(resolveThemeForAnime({ title: "My Hero Academia" }).mood, "bold");
    assert.equal(resolveThemeForAnime({ title: "Violet Evergarden" }).mood, "calm");
    assert.equal(resolveThemeForAnime({ title: "Demon Slayer: Kimetsu no Yaiba" }).mood, "dramatic");
    // Word-boundary check: "Banana Fish" should not match "NANA"
    assert.notEqual(resolveThemeForAnime({ title: "Banana Fish", types: ["Action"] }).mood, "passionate");

    const backdropClient = new BackdropClient({
      cacheDir,
      minIntervalMs: 0,
      sleepFn: async () => {},
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              purity: "sfw",
              resolution: "3840x2160",
              file_size: 1_200_000,
              path: "https://w.wallhaven.cc/full/1k/wallhaven-1kdglv.jpg",
            },
          ],
        }),
      }),
    });
    const bd = await backdropClient.getBackdrop("Solo Leveling (Season 2)");
    assert.equal(bd.url, "https://w.wallhaven.cc/full/1k/wallhaven-1kdglv.jpg");
    assert.equal(bd.resolution, "3840x2160");
  } finally {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
});
