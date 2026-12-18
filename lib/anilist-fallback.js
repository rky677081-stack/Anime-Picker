import {
  isSafeForWorkAnime,
  normalizeStreamingLinks,
  rankNormalizedAnimeByNames,
  shortenSynopsis,
} from "./anime-helpers.js";
import { extractAniListLanguages } from "./dub-languages.js";
import { resolveThemeForAnime } from "./theme-resolver.js";

const ANILIST_URL = "https://graphql.anilist.co";
const EXPLICIT_GENRES = new Set(["hentai", "erotica"]);

const ANILIST_CORE_GENRES = new Set([
  "action",
  "adventure",
  "comedy",
  "drama",
  "ecchi",
  "fantasy",
  "horror",
  "mahou shoujo",
  "mecha",
  "music",
  "mystery",
  "psychological",
  "romance",
  "sci-fi",
  "slice of life",
  "sports",
  "supernatural",
  "thriller",
]);

const FEATURED_THEMES_AND_DEMOGRAPHICS = new Set([
  "isekai",
  "shounen",
  "seinen",
  "shoujo",
  "josei",
  "kids",
  "school",
  "martial arts",
  "historical",
  "military",
  "vampire",
  "time manipulation",
  "cyberpunk",
  "post-apocalyptic",
  "space",
  "detective",
  "survival",
  "video games",
  "reincarnation",
  "samurai",
  "magic",
  "mythology",
  "parody",
  "female harem",
  "male harem",
  "super power",
  "idol",
  "work",
  "gore",
  "tragedy",
  "coming of age",
  "demons",
  "dragons",
  "robots",
  "assassins",
  "mafia",
  "medicine",
  "food",
  "card battle",
  "boxing",
  "baseball",
  "basketball",
  "football",
  "volleyball",
]);

// Standard MyAnimeList genre IDs mapped to names so fallback works even if only IDs are passed.
const MAL_ID_TO_NAME = {
  1: "Action",
  2: "Adventure",
  4: "Comedy",
  5: "Avant Garde",
  7: "Mystery",
  8: "Drama",
  9: "Ecchi",
  10: "Fantasy",
  14: "Horror",
  18: "Mecha",
  19: "Music",
  22: "Romance",
  24: "Sci-Fi",
  26: "Girls Love",
  28: "Boys Love",
  30: "Sports",
  36: "Slice of Life",
  37: "Supernatural",
  40: "Psychological",
  41: "Thriller",
  46: "Award Winning",
  47: "Gourmet",
};

const NAME_TO_MAL_ID = Object.fromEntries(
  Object.entries(MAL_ID_TO_NAME).map(([id, name]) => [name.toLowerCase(), Number(id)])
);

function mapToAniListName(name) {
  const clean = String(name || "").trim();
  const lower = clean.toLowerCase();
  if (lower === "suspense") return "Thriller";
  if (lower === "time travel") return "Time Manipulation";
  if (lower === "harem") return "Female Harem";
  if (lower === "reverse harem") return "Male Harem";
  if (lower === "gourmet") return "Food";
  return clean;
}

function normalizeAniListMedia(media, selectedTagNames = []) {
  const genres = Array.isArray(media.genres)
    ? media.genres.filter((g) => !EXPLICIT_GENRES.has(String(g).toLowerCase()))
    : [];

  const selectedSet = new Set(selectedTagNames.map((t) => t.toLowerCase()));

  // Preserve non-spoiler tags plus any explicitly selected tag (even if spoiler-flagged)
  // so matchScore never drops to 0 for an anime returned by AniList for that tag.
  const safeTags = Array.isArray(media.tags)
    ? media.tags
        .filter(
          (t) =>
            t &&
            !t.isAdult &&
            t.name &&
            (!t.isMediaSpoiler || selectedSet.has(String(t.name).trim().toLowerCase()))
        )
        .map((t) => String(t.name).trim())
    : [];

  const matchedTags = safeTags.filter((tag) => selectedSet.has(tag.toLowerCase()));
  const displayTypes = Array.from(new Set([...genres, ...matchedTags]));

  const score =
    typeof media.averageScore === "number"
      ? Number((media.averageScore / 10).toFixed(2))
      : null;

  const year =
    typeof media.seasonYear === "number"
      ? media.seasonYear
      : typeof media.startDate?.year === "number"
        ? media.startDate.year
        : null;

  return {
    id: `al-${media.id}`,
    malId: null,
    title: String(media.title?.english || media.title?.romaji || "Untitled Anime").trim(),
    originalTitle: String(media.title?.romaji || "").trim(),
    picture: media.coverImage?.extraLarge || media.coverImage?.large || media.coverImage?.medium || "",
    bannerImage: typeof media.bannerImage === "string" ? media.bannerImage.trim() : "",
    types: displayTypes,
    tags: safeTags,
    typeIds: genres
      .map((name) => NAME_TO_MAL_ID[name.toLowerCase()])
      .filter((id) => Number.isFinite(id)),
    synopsis: shortenSynopsis(media.description),
    episodes: typeof media.episodes === "number" ? media.episodes : null,
    year,
    score,
    url: String(media.siteUrl || "").trim(),
    streaming: normalizeStreamingLinks(media.externalLinks),
    languages: extractAniListLanguages(media),
    theme: resolveThemeForAnime({
      title: media.title?.english || media.title?.romaji,
      originalTitle: media.title?.romaji,
      types: displayTypes,
      tags: safeTags,
    }),
  };
}

const ANILIST_MEDIA_FIELDS = `
  id
  isAdult
  title { romaji english }
  genres
  tags { name isAdult isMediaSpoiler }
  episodes
  seasonYear
  startDate { year }
  averageScore
  description(asHtml: false)
  bannerImage
  coverImage { extraLarge large medium }
  externalLinks { site url type }
  characters(perPage: 2, sort: ROLE) {
    edges {
      jp: voiceActors(language: JAPANESE) { id }
      en: voiceActors(language: ENGLISH) { id }
      es: voiceActors(language: SPANISH) { id }
      fr: voiceActors(language: FRENCH) { id }
      de: voiceActors(language: GERMAN) { id }
      pt: voiceActors(language: PORTUGUESE) { id }
      it: voiceActors(language: ITALIAN) { id }
      ko: voiceActors(language: KOREAN) { id }
    }
  }
  siteUrl
`;

export class FallbackRateLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = "FallbackRateLimitError";
    this.statusCode = 429;
  }
}

export class AniListFallbackClient {
  constructor({
    fetchImpl = fetch,
    timeoutMs = 10_000,
    minIntervalMs = 400,
    maxPerMinute = 26,
    nowFn = () => Date.now(),
    sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {}) {
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.minIntervalMs = minIntervalMs;
    this.maxPerMinute = maxPerMinute;
    this.nowFn = nowFn;
    this.sleepFn = sleepFn;
    this.queueTail = Promise.resolve();
    this.lastRequestAt = 0;
    this.minuteWindow = [];
  }

  async #waitForSlot() {
    const now = this.nowFn();
    const elapsed = now - this.lastRequestAt;
    if (this.lastRequestAt > 0 && elapsed < this.minIntervalMs) {
      await this.sleepFn(this.minIntervalMs - elapsed);
    }

    const afterInterval = this.nowFn();
    this.minuteWindow = this.minuteWindow.filter((ts) => afterInterval - ts < 60_000);
    if (this.minuteWindow.length >= this.maxPerMinute) {
      const oldest = this.minuteWindow[0];
      const waitMs = Math.max(0, oldest + 60_000 - afterInterval + 100);
      if (waitMs > 0 && waitMs <= 10_000) {
        await this.sleepFn(waitMs);
      } else if (waitMs > 10_000) {
        throw new FallbackRateLimitError(
          "Too many anime requests in one minute. Please wait a few seconds and try again."
        );
      }
      const afterWait = this.nowFn();
      this.minuteWindow = this.minuteWindow.filter((ts) => afterWait - ts < 60_000);
    }

    const stamped = this.nowFn();
    this.lastRequestAt = stamped;
    this.minuteWindow.push(stamped);
  }

  #postGraphQL(query, variables = {}) {
    const run = this.queueTail.then(async () => {
      await this.#waitForSlot();

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await this.fetchImpl(ANILIST_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ query, variables }),
          signal: controller.signal,
        });

        if (res.status === 429) {
          throw new FallbackRateLimitError(
            "Anime API rate limit reached (30/min). Please wait a few seconds and try again."
          );
        }

        if (!res.ok) {
          throw new Error(`Fallback source returned HTTP ${res.status}`);
        }

        const json = await res.json();
        if (json.errors?.length) {
          throw new Error(json.errors[0].message || "Fallback GraphQL error");
        }
        return json.data;
      } finally {
        clearTimeout(timer);
      }
    });
    this.queueTail = run.catch(() => {});
    return run;
  }

  async getGenres() {
    const data = await this.#postGraphQL(`
      {
        GenreCollection
        MediaTagCollection {
          name
          category
          isAdult
        }
      }
    `);

    const byName = new Map();
    let syntheticId = 1000;

    const genreList = Array.isArray(data?.GenreCollection) ? data.GenreCollection : [];
    for (const rawName of genreList) {
      const name = String(rawName || "").trim();
      const lower = name.toLowerCase();
      if (!name || EXPLICIT_GENRES.has(lower)) continue;

      byName.set(lower, {
        id: NAME_TO_MAL_ID[lower] || syntheticId++,
        name,
        kind: "genre",
        featured: true,
        count: 0,
      });
    }

    const tagList = Array.isArray(data?.MediaTagCollection) ? data.MediaTagCollection : [];
    for (const tag of tagList) {
      if (!tag || tag.isAdult || tag.category === "Technical") continue;
      const name = String(tag.name || "").trim();
      const lower = name.toLowerCase();
      if (!name || EXPLICIT_GENRES.has(lower) || byName.has(lower)) continue;

      byName.set(lower, {
        id: NAME_TO_MAL_ID[lower] || syntheticId++,
        name,
        kind: "tag",
        category: String(tag.category || "Theme"),
        featured: FEATURED_THEMES_AND_DEMOGRAPHICS.has(lower),
        count: 0,
      });
    }

    return Array.from(byName.values()).sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.kind !== b.kind) return a.kind === "genre" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  async suggestAnime({ genreIds = [], genreNames = [], page = 1 }) {
    const resolvedNames = new Set(
      genreNames.map((n) => mapToAniListName(n)).filter(Boolean)
    );
    for (const id of genreIds) {
      if (MAL_ID_TO_NAME[id]) {
        resolvedNames.add(MAL_ID_TO_NAME[id]);
      }
    }

    const allSelected = Array.from(resolvedNames);
    if (allSelected.length === 0) {
      return { items: [], hasNextPage: false };
    }

    const selectedGenres = allSelected.filter((name) => ANILIST_CORE_GENRES.has(name.toLowerCase()));
    const selectedTags = allSelected.filter((name) => !ANILIST_CORE_GENRES.has(name.toLowerCase()));

    // Combine top-scored + most-popular (plus partial genre/tag buckets when both are picked)
    // inside ONE single GraphQL HTTP request so we never exhaust AniList's 30/min limit.
    const bothSelected = selectedGenres.length > 0 && selectedTags.length > 0;
    const query = bothSelected
      ? `
        query ($page: Int, $genres: [String], $tags: [String]) {
          top: Page(page: $page, perPage: 30) {
            pageInfo { hasNextPage }
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, genre_in: $genres, tag_in: $tags, sort: SCORE_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
          pop: Page(page: $page, perPage: 25) {
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, genre_in: $genres, tag_in: $tags, sort: POPULARITY_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
          byGenres: Page(page: 1, perPage: 20) {
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, genre_in: $genres, sort: SCORE_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
          byTags: Page(page: 1, perPage: 20) {
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, tag_in: $tags, sort: SCORE_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
        }
      `
      : `
        query ($page: Int, $genres: [String], $tags: [String]) {
          top: Page(page: $page, perPage: 35) {
            pageInfo { hasNextPage }
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, genre_in: $genres, tag_in: $tags, sort: SCORE_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
          pop: Page(page: $page, perPage: 30) {
            media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, genre_in: $genres, tag_in: $tags, sort: POPULARITY_DESC) {
              ${ANILIST_MEDIA_FIELDS}
            }
          }
        }
      `;

    const vars = {
      page,
      ...(selectedGenres.length > 0 ? { genres: selectedGenres } : {}),
      ...(selectedTags.length > 0 ? { tags: selectedTags } : {}),
    };

    const data = await this.#postGraphQL(query, vars);
    const hasNextPage = Boolean(data?.top?.pageInfo?.hasNextPage);

    const byId = new Map();
    const buckets = [data?.top?.media, data?.pop?.media, data?.byGenres?.media, data?.byTags?.media];
    for (const mediaList of buckets) {
      for (const raw of mediaList || []) {
        if (isSafeForWorkAnime(raw)) {
          const normalized = normalizeAniListMedia(raw, selectedTags);
          if (!byId.has(normalized.id)) {
            byId.set(normalized.id, normalized);
          }
        }
      }
    }

    const ranked = rankNormalizedAnimeByNames(Array.from(byId.values()), allSelected);
    return { items: ranked, hasNextPage };
  }

  async searchAnime({ query, page = 1 }) {
    const clean = String(query || "").trim();
    if (!clean) return [];

    const gql = `
      query ($page: Int, $perPage: Int, $search: String) {
        Page(page: $page, perPage: $perPage) {
          media(type: ANIME, isAdult: false, search: $search, sort: POPULARITY_DESC) {
            ${ANILIST_MEDIA_FIELDS}
          }
        }
      }
    `;

    const data = await this.#postGraphQL(gql, { page, perPage: 18, search: clean });
    return (data?.Page?.media || [])
      .filter(isSafeForWorkAnime)
      .map((raw) => normalizeAniListMedia(raw));
  }

  async getStreamingByMalId(malId) {
    const idMal = Number(malId);
    if (!Number.isInteger(idMal) || idMal <= 0) return [];

    const gql = `
      query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME, isAdult: false) {
          externalLinks { site url type }
        }
      }
    `;

    const data = await this.#postGraphQL(gql, { idMal });
    return normalizeStreamingLinks(data?.Media?.externalLinks);
  }
}
