import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const THEMES_PATH = path.resolve(__dirname, "../data/anime-themes.json");

const themeData = JSON.parse(fs.readFileSync(THEMES_PATH, "utf-8"));

const animeEntries = Array.isArray(themeData.anime) ? themeData.anime : [];
const genreThemeMap = new Map(
  Object.entries(themeData.genres || {}).map(([name, theme]) => [name.toLowerCase(), theme])
);

const indexedAnimeThemes = animeEntries.map((entry) => {
  const candidates = [entry.title, ...(Array.isArray(entry.aliases) ? entry.aliases : [])]
    .map((t) => normalizeTitle(t))
    .filter(Boolean)
    .map((clean) => ({
      clean,
      regex: new RegExp(`(?:^|\\s)${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|\\s)`),
    }));
  return {
    candidates,
    theme: {
      colors: entry.colors,
      particle: entry.particle,
      mood: entry.mood,
    },
  };
});

function normalizeTitle(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve a theme ({ colors, particle, mood }) for any anime using data/anime-themes.json.
 */
export function resolveThemeForAnime({ title = "", originalTitle = "", types = [], tags = [] } = {}) {
  const normMain = normalizeTitle(title);
  const normOrig = normalizeTitle(originalTitle);

  for (const entry of indexedAnimeThemes) {
    for (const candidate of entry.candidates) {
      if (
        (normMain && (normMain === candidate.clean || candidate.regex.test(normMain))) ||
        (normOrig && (normOrig === candidate.clean || candidate.regex.test(normOrig)))
      ) {
        return entry.theme;
      }
    }
  }

  for (const typeName of [...(types || []), ...(tags || [])]) {
    const matched = genreThemeMap.get(String(typeName || "").trim().toLowerCase());
    if (matched) {
      return matched;
    }
  }

  return genreThemeMap.get("default") || {
    colors: ["#4f46e5", "#0ea5e9", "#8b5cf6"],
    particle: "stars",
    mood: "curated",
  };
}
