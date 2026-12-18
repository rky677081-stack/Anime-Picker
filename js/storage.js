const WATCH_LATER_ITEMS_KEY = "animePicker.watchLaterItems";
const THEME_KEY = "animePicker.theme";

export function getWatchLaterItems() {
  try {
    const raw = window.localStorage.getItem(WATCH_LATER_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item.id === "string" && item.title)
      : [];
  } catch {
    return [];
  }
}

function saveWatchLaterItems(items) {
  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
  }
  window.localStorage.setItem(WATCH_LATER_ITEMS_KEY, JSON.stringify(deduped));
  return deduped;
}

export function getWatchLaterIds() {
  return getWatchLaterItems().map((item) => item.id);
}

export function isInWatchLater(id) {
  return getWatchLaterIds().includes(String(id));
}

export function toggleWatchLater(anime) {
  const id = String(anime.id);
  const current = getWatchLaterItems();
  const exists = current.some((item) => item.id === id);

  if (exists) {
    const updated = saveWatchLaterItems(current.filter((item) => item.id !== id));
    return { saved: false, items: updated };
  }

  const storedSummary = {
    id,
    title: anime.title,
    picture: anime.picture || "",
    bannerImage: anime.bannerImage || "",
    types: Array.isArray(anime.types) ? anime.types : [],
    synopsis: anime.synopsis || "No synopsis available.",
    episodes: typeof anime.episodes === "number" ? anime.episodes : null,
    year: typeof anime.year === "number" ? anime.year : null,
    score: typeof anime.score === "number" ? anime.score : null,
    url: anime.url || "",
    streaming: Array.isArray(anime.streaming) ? anime.streaming : null,
    languages: Array.isArray(anime.languages) ? anime.languages : [],
    theme: anime.theme || null,
  };

  const updated = saveWatchLaterItems([...current, storedSummary]);
  return { saved: true, items: updated };
}

export function removeFromWatchLater(id) {
  const target = String(id);
  const current = getWatchLaterItems();
  return saveWatchLaterItems(current.filter((item) => item.id !== target));
}

export function clearWatchLater() {
  window.localStorage.setItem(WATCH_LATER_ITEMS_KEY, JSON.stringify([]));
  return [];
}

export function getTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  try {
    window.localStorage.setItem(THEME_KEY, normalized);
  } catch {
    // Ignore storage quota or private mode failures
  }
  return normalized;
}
