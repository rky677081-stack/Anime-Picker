export const SUPPORTED_DUB_LANGUAGES = [
  "Hindi",
  "English",
  "Japanese",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Italian",
  "Korean",
];

// Official Hindi-dubbed anime titles verified across Crunchyroll India, Netflix India,
// SonyLIV, JioHotstar, and Muse India / Ani-One India.
const VERIFIED_HINDI_DUB_KEYWORDS = [
  "solo leveling",
  "jujutsu kaisen",
  "demon slayer",
  "kimetsu no yaiba",
  "attack on titan",
  "shingeki no kyojin",
  "spy x family",
  "chainsaw man",
  "vinland saga",
  "frieren",
  "blue lock",
  "bluelock",
  "mashle",
  "kaiju no. 8",
  "kaiju no 8",
  "dan da dan",
  "dandadan",
  "horimiya",
  "my hero academia",
  "boku no hero academia",
  "haikyu",
  "dragon ball",
  "naruto",
  "suzume",
  "black clover",
];

const LANGUAGE_DISPLAY_ORDER = new Map(
  SUPPORTED_DUB_LANGUAGES.map((lang, idx) => [lang.toLowerCase(), idx])
);

const ANILIST_EDGE_KEY_TO_LANG = [
  ["jp", "Japanese"],
  ["en", "English"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["pt", "Portuguese"],
  ["it", "Italian"],
  ["ko", "Korean"],
];

export function hasVerifiedHindiDub(title, originalTitle = "") {
  const combined = `${String(title || "")} ${String(originalTitle || "")}`
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!combined) return false;
  return VERIFIED_HINDI_DUB_KEYWORDS.some((kw) => combined.includes(kw));
}

export function sortLanguages(languages) {
  const unique = new Map();
  for (const raw of languages || []) {
    const clean = String(raw || "").trim();
    if (!clean) continue;
    unique.set(clean.toLowerCase(), clean);
  }

  return Array.from(unique.values()).sort((a, b) => {
    const idxA = LANGUAGE_DISPLAY_ORDER.get(a.toLowerCase()) ?? 999;
    const idxB = LANGUAGE_DISPLAY_ORDER.get(b.toLowerCase()) ?? 999;
    if (idxA !== idxB) return idxA - idxB;
    return a.localeCompare(b);
  });
}

export function extractAniListLanguages(media) {
  const found = new Set();
  const edges = Array.isArray(media?.characters?.edges) ? media.characters.edges : [];

  for (const edge of edges) {
    if (!edge || typeof edge !== "object") continue;
    for (const [key, label] of ANILIST_EDGE_KEY_TO_LANG) {
      if (Array.isArray(edge[key]) && edge[key].length > 0) {
        found.add(label);
      }
    }
  }

  if (found.size === 0) {
    found.add("Japanese");
  }

  const title = media?.title?.english || media?.title?.romaji || "";
  const originalTitle = media?.title?.romaji || "";
  if (hasVerifiedHindiDub(title, originalTitle)) {
    found.add("Hindi");
  }

  return sortLanguages(Array.from(found));
}

export function enrichLanguagesForJikan(title, originalTitle = "") {
  const langs = ["Japanese"];
  if (hasVerifiedHindiDub(title, originalTitle)) {
    langs.push("Hindi");
  }
  return sortLanguages(langs);
}
