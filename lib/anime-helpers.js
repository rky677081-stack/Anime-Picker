import { enrichLanguagesForJikan } from "./dub-languages.js";
import { resolveThemeForAnime } from "./theme-resolver.js";

const EXPLICIT_GENRE_NAMES = new Set(["hentai", "erotica"]);

const OTT_PRIORITY = new Map([
  ["crunchyroll", 1],
  ["netflix", 2],
  ["amazon prime video", 3],
  ["prime video", 3],
  ["disney plus", 4],
  ["disney+", 4],
  ["hulu", 5],
  ["hidive", 6],
  ["jiocinema", 7],
  ["bilibili tv", 8],
  ["iq", 9],
  ["muse asia", 10],
  ["ani-one asia", 11],
  ["youtube", 12],
  ["tubi tv", 13],
]);

/**
 * Normalize streaming/OTT links from Jikan ({ name, url }) or AniList ({ site, url, type }).
 */
export function normalizeStreamingLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];

  const seenNames = new Set();
  const normalized = [];

  for (const entry of rawLinks) {
    if (!entry || typeof entry !== "object") continue;
    if ("type" in entry && entry.type !== "STREAMING") continue;

    const name = String(entry.site || entry.name || "").trim();
    const url = String(entry.url || "").trim();
    if (!name || !/^https?:\/\//i.test(url)) continue;

    const key = name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    normalized.push({ name, url });
  }

  normalized.sort((a, b) => {
    const pA = OTT_PRIORITY.get(a.name.toLowerCase()) ?? 999;
    const pB = OTT_PRIORITY.get(b.name.toLowerCase()) ?? 999;
    if (pA !== pB) return pA - pB;
    return a.name.localeCompare(b.name);
  });

  return normalized;
}

/**
 * Remove MAL/AniList boilerplate and HTML tags, trimming synopsis to 1-2 sentences.
 */
export function shortenSynopsis(rawSynopsis, maxLength = 190) {
  if (!rawSynopsis || typeof rawSynopsis !== "string") {
    return "No synopsis available.";
  }

  const cleaned = rawSynopsis
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[Written by MAL Rewrite\]/gi, "")
    .replace(/\(Source:[^)]+\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return "No synopsis available.";
  }

  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const slice = cleaned.slice(0, maxLength);
  const lastPeriod = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  if (lastPeriod >= Math.floor(maxLength * 0.55)) {
    return slice.slice(0, lastPeriod + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > 60 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:!?-]+$/, "")}…`;
}

/**
 * Guard against adult entries even beyond API SFW query parameters.
 */
export function isSafeForWorkAnime(rawAnime) {
  if (!rawAnime || typeof rawAnime !== "object") return false;

  if (rawAnime.isAdult === true) {
    return false;
  }

  const rating = String(rawAnime.rating || "").trim().toLowerCase();
  if (rating.startsWith("rx")) {
    return false;
  }

  const explicitList = Array.isArray(rawAnime.explicit_genres) ? rawAnime.explicit_genres : [];
  if (explicitList.length > 0) {
    return false;
  }

  const genres = Array.isArray(rawAnime.genres) ? rawAnime.genres : [];
  return !genres.some((g) => {
    const name = typeof g === "string" ? g : g?.name;
    return EXPLICIT_GENRE_NAMES.has(String(name || "").trim().toLowerCase());
  });
}

/**
 * Normalize a raw Jikan v4 anime record into the frontend card schema.
 */
export function normalizeJikanAnime(rawAnime) {
  const genreItems = [
    ...(Array.isArray(rawAnime.genres) ? rawAnime.genres : []),
    ...(Array.isArray(rawAnime.themes) ? rawAnime.themes : []),
    ...(Array.isArray(rawAnime.demographics) ? rawAnime.demographics : []),
  ];

  const uniqueTypeNames = [];
  const typeIds = new Set();
  for (const g of genreItems) {
    if (g?.mal_id != null) {
      typeIds.add(Number(g.mal_id));
    }
    const name = String(g?.name || "").trim();
    if (name && !EXPLICIT_GENRE_NAMES.has(name.toLowerCase()) && !uniqueTypeNames.includes(name)) {
      uniqueTypeNames.push(name);
    }
  }

  const displayGenres = Array.isArray(rawAnime.genres)
    ? rawAnime.genres
        .map((g) => String(g?.name || "").trim())
        .filter((name) => name && !EXPLICIT_GENRE_NAMES.has(name.toLowerCase()))
    : [];

  const types = displayGenres.length > 0 ? displayGenres : uniqueTypeNames;
  const image =
    rawAnime.images?.webp?.large_image_url ||
    rawAnime.images?.webp?.image_url ||
    rawAnime.images?.jpg?.large_image_url ||
    rawAnime.images?.jpg?.image_url ||
    "";

  const year =
    typeof rawAnime.year === "number"
      ? rawAnime.year
      : typeof rawAnime.aired?.prop?.from?.year === "number"
        ? rawAnime.aired.prop.from.year
        : null;

  return {
    id: String(rawAnime.mal_id),
    malId: Number(rawAnime.mal_id),
    title: String(rawAnime.title_english || rawAnime.title || "Untitled Anime").trim(),
    originalTitle: String(rawAnime.title || "").trim(),
    picture: image,
    types,
    typeIds: Array.from(typeIds),
    synopsis: shortenSynopsis(rawAnime.synopsis),
    episodes: typeof rawAnime.episodes === "number" ? rawAnime.episodes : null,
    year,
    score: typeof rawAnime.score === "number" ? Number(rawAnime.score.toFixed(2)) : null,
    url: String(rawAnime.url || "").trim(),
    streaming: Array.isArray(rawAnime.streaming)
      ? normalizeStreamingLinks(rawAnime.streaming)
      : null,
    languages: enrichLanguagesForJikan(
      rawAnime.title_english || rawAnime.title,
      rawAnime.title
    ),
    theme: resolveThemeForAnime({
      title: rawAnime.title_english || rawAnime.title,
      originalTitle: rawAnime.title,
      types,
    }),
  };
}

/**
 * Compute how many selected genre IDs an anime has, and sort high to low.
 */
export function rankNormalizedAnime(animeList, selectedGenreIds) {
  const targetIds = Array.from(
    new Set((selectedGenreIds || []).map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))
  );

  if (targetIds.length === 0) {
    return [];
  }

  const results = [];
  for (const anime of animeList) {
    const animeTypeIdSet = new Set(Array.isArray(anime.typeIds) ? anime.typeIds.map(Number) : []);
    let matchScore = 0;
    for (const gid of targetIds) {
      if (animeTypeIdSet.has(gid)) {
        matchScore += 1;
      }
    }

    if (matchScore > 0) {
      results.push({
        ...anime,
        matchScore,
      });
    }
  }

  return sortByMatchAndScore(results);
}

/**
 * Compute how many selected genre names an anime has, and sort high to low.
 */
export function rankNormalizedAnimeByNames(animeList, selectedGenreNames) {
  const targetNames = Array.from(
    new Set(
      (selectedGenreNames || [])
        .map((n) => String(n).trim().toLowerCase())
        .filter(Boolean)
    )
  );

  if (targetNames.length === 0) {
    return [];
  }

  const results = [];
  for (const anime of animeList) {
    const typeNameSet = new Set([
      ...(Array.isArray(anime.types) ? anime.types.map((t) => String(t).trim().toLowerCase()) : []),
      ...(Array.isArray(anime.tags) ? anime.tags.map((t) => String(t).trim().toLowerCase()) : []),
    ]);
    let matchScore = 0;
    for (const name of targetNames) {
      if (typeNameSet.has(name)) {
        matchScore += 1;
      }
    }

    if (matchScore > 0) {
      results.push({
        ...anime,
        matchScore,
      });
    }
  }

  return sortByMatchAndScore(results);
}

function sortByMatchAndScore(results) {
  return results.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    const scoreA = typeof a.score === "number" ? a.score : -1;
    const scoreB = typeof b.score === "number" ? b.score : -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}
