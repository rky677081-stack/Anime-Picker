import { pickSuggestions } from "./anime-logic.js";
import { animatedBackground } from "./animated-background.js";
import { createAnimeCard } from "./card-renderer.js";
import {
  applyTheme,
  getTheme,
  getWatchLaterIds,
  toggleWatchLater,
} from "./storage.js";

const DUB_FILTER_OPTIONS = [
  "All",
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

const state = {
  genres: [],
  selectedGenres: [], // Array of { id, name }
  selectedDub: "All",
  genreFilterQuery: "",
  showAllGenres: false,
  rankedPool: [],
  currentSuggestions: [],
  seenIds: new Set(),
  previousIds: new Set(),
  currentPage: 1,
  hasNextPage: false,
  searchQuery: "",
  searchResults: [],
  selectedAnimeId: null,
  searchDebounceTimer: null,
  isSuggestLoading: false,
  isSearchLoading: false,
};

const els = {
  genreButtons: document.getElementById("genre-buttons"),
  genreFilterInput: document.getElementById("genre-filter-input"),
  toggleAllGenresBtn: document.getElementById("toggle-all-genres-btn"),
  dubButtons: document.getElementById("dub-buttons"),
  genreStatus: document.getElementById("genre-status"),
  retryGenresBtn: document.getElementById("retry-genres-btn"),
  selectedChips: document.getElementById("selected-chips"),
  clearTypesBtn: document.getElementById("clear-types-btn"),
  suggestBtn: document.getElementById("suggest-btn"),
  showAnotherBtn: document.getElementById("show-another-btn"),
  showAnotherTopBtn: document.getElementById("show-another-top-btn"),
  feedbackBanner: document.getElementById("feedback-banner"),
  suggestionsSection: document.getElementById("suggestions-section"),
  suggestionsSummary: document.getElementById("suggestions-summary"),
  suggestionsGrid: document.getElementById("suggestions-grid"),
  datasetCount: document.getElementById("dataset-count"),
  searchInput: document.getElementById("title-search"),
  clearSearchBtn: document.getElementById("clear-search"),
  searchSection: document.getElementById("search-results-section"),
  searchSummary: document.getElementById("search-summary"),
  searchBanner: document.getElementById("search-banner"),
  searchGrid: document.getElementById("search-grid"),
  searchEmpty: document.getElementById("search-empty"),
  watchLaterCount: document.getElementById("watch-later-count"),
  themeToggle: document.getElementById("theme-toggle"),
  themeIcon: document.getElementById("theme-icon"),
  themeLabel: document.getElementById("theme-label"),
};

function syncThemeUI(theme) {
  const isDark = theme === "dark";
  els.themeIcon.textContent = isDark ? "☀️" : "🌙";
  els.themeLabel.textContent = isDark ? "Light" : "Dark";
  els.themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light mode" : "Switch to dark mode"
  );
}

function updateWatchLaterBadge() {
  els.watchLaterCount.textContent = String(getWatchLaterIds().length);
}

function showBanner(bannerEl, message, type = "info") {
  bannerEl.textContent = message;
  bannerEl.className = `feedback-banner is-${type}`;
  bannerEl.hidden = false;
}

function hideBanner(bannerEl) {
  bannerEl.hidden = true;
  bannerEl.textContent = "";
}

function renderGenreButtons() {
  els.genreButtons.innerHTML = "";
  const selectedIdSet = new Set(state.selectedGenres.map((g) => g.id));
  const filter = state.genreFilterQuery.trim().toLowerCase();
  const hasNonFeatured = state.genres.some((g) => g.featured === false);

  els.toggleAllGenresBtn.hidden = !hasNonFeatured || filter.length > 0;
  if (hasNonFeatured) {
    els.toggleAllGenresBtn.textContent = state.showAllGenres
      ? "Show popular"
      : `Show all (${state.genres.length})`;
  }

  const visibleGenres = state.genres.filter((genre) => {
    if (filter) {
      return genre.name.toLowerCase().includes(filter);
    }
    if (state.showAllGenres || !hasNonFeatured) {
      return true;
    }
    return genre.featured !== false || selectedIdSet.has(genre.id);
  });

  if (visibleGenres.length === 0) {
    const empty = document.createElement("span");
    empty.className = "selected-placeholder";
    empty.textContent = `No types match "${state.genreFilterQuery.trim()}".`;
    els.genreButtons.appendChild(empty);
    return;
  }

  for (const genre of visibleGenres) {
    const isSelected = selectedIdSet.has(genre.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = isSelected ? "genre-btn is-selected" : "genre-btn";
    btn.textContent = genre.name;
    btn.setAttribute("aria-pressed", String(isSelected));
    btn.addEventListener("click", () => toggleGenre(genre));
    els.genreButtons.appendChild(btn);
  }
}

function renderDubButtons() {
  els.dubButtons.innerHTML = "";
  for (const lang of DUB_FILTER_OPTIONS) {
    const isSelected = state.selectedDub === lang;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = isSelected ? "dub-filter-btn is-selected" : "dub-filter-btn";
    btn.textContent = lang === "All" ? "All languages" : lang;
    btn.setAttribute("aria-pressed", String(isSelected));
    btn.addEventListener("click", () => {
      if (state.selectedDub === lang) return;
      state.selectedDub = lang;
      renderDubButtons();
      onSelectionChanged();
      if (state.searchQuery.trim()) {
        runTitleSearch(state.searchQuery);
      }
    });
    els.dubButtons.appendChild(btn);
  }
}

function renderSelectedChips() {
  els.selectedChips.innerHTML = "";

  if (state.selectedGenres.length === 0) {
    const placeholder = document.createElement("span");
    placeholder.className = "selected-placeholder";
    placeholder.textContent = "None yet — pick one or more types above.";
    els.selectedChips.appendChild(placeholder);
    els.clearTypesBtn.hidden = true;
    return;
  }

  for (const genre of state.selectedGenres) {
    const chip = document.createElement("span");
    chip.className = "selected-chip";

    const label = document.createElement("span");
    label.textContent = genre.name;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "chip-remove";
    removeBtn.setAttribute("aria-label", `Remove ${genre.name}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => removeGenre(genre.id));

    chip.append(label, removeBtn);
    els.selectedChips.appendChild(chip);
  }

  els.clearTypesBtn.hidden = false;
}

function toggleGenre(genre) {
  if (state.selectedGenres.some((item) => item.id === genre.id)) {
    state.selectedGenres = state.selectedGenres.filter((item) => item.id !== genre.id);
  } else {
    state.selectedGenres = [...state.selectedGenres, genre];
  }
  onSelectionChanged();
}

function removeGenre(genreId) {
  state.selectedGenres = state.selectedGenres.filter((item) => item.id !== genreId);
  onSelectionChanged();
}

function clearAllGenres() {
  state.selectedGenres = [];
  onSelectionChanged();
}

function onSelectionChanged() {
  hideBanner(els.feedbackBanner);
  state.seenIds = new Set();
  state.previousIds = new Set();
  state.rankedPool = [];
  state.currentSuggestions = [];
  state.currentPage = 1;
  state.hasNextPage = false;
  els.showAnotherBtn.hidden = true;
  els.showAnotherTopBtn.hidden = true;
  els.suggestionsSection.hidden = true;
  renderGenreButtons();
  renderSelectedChips();
}

function handleToggleWatchLater(anime) {
  toggleWatchLater(anime);
  updateWatchLaterBadge();
  renderSuggestionsGrid();
  renderSearchGrid();
}

function selectAnimeTheme(anime) {
  if (!anime) return;
  state.selectedAnimeId = anime.id;
  animatedBackground.setAnime(anime);

  for (const card of document.querySelectorAll(".anime-card")) {
    card.classList.toggle("is-themed", card.dataset.animeId === anime.id);
  }
}

function renderSuggestionsGrid() {
  const savedSet = new Set(getWatchLaterIds());
  els.suggestionsGrid.innerHTML = "";

  for (const anime of state.currentSuggestions) {
    const card = createAnimeCard(anime, {
      selectedCount: state.selectedGenres.length,
      inWatchLater: savedSet.has(anime.id),
      isThemed: state.selectedAnimeId === anime.id,
      onToggleWatchLater: handleToggleWatchLater,
      onSelectAnime: selectAnimeTheme,
    });
    els.suggestionsGrid.appendChild(card);
  }
}

function setSuggestLoading(isLoading) {
  state.isSuggestLoading = isLoading;
  els.suggestBtn.disabled = isLoading;
  els.showAnotherBtn.disabled = isLoading;
  els.showAnotherTopBtn.disabled = isLoading;
  els.suggestBtn.textContent = isLoading ? "Loading…" : "Suggest anime";
}

async function fetchSuggestionsPage(page) {
  const ids = state.selectedGenres.map((g) => g.id).join(",");
  const names = state.selectedGenres.map((g) => g.name).join(",");
  const dubParam =
    state.selectedDub && state.selectedDub !== "All"
      ? `&dub=${encodeURIComponent(state.selectedDub)}`
      : "";
  const response = await fetch(
    `/api/suggestions?genres=${encodeURIComponent(ids)}&names=${encodeURIComponent(names)}${dubParam}&page=${page}`
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Could not load anime suggestions right now.");
  }
  return data;
}

async function runSuggestions({ isAnother = false } = {}) {
  if (state.isSuggestLoading) return;

  if (state.selectedGenres.length === 0) {
    els.suggestionsSection.hidden = true;
    els.showAnotherBtn.hidden = true;
    els.showAnotherTopBtn.hidden = true;
    showBanner(
      els.feedbackBanner,
      "Please pick at least one anime type above.",
      "warning"
    );
    return;
  }

  hideBanner(els.feedbackBanner);

  try {
    if (!isAnother || state.rankedPool.length === 0) {
      setSuggestLoading(true);
      state.currentPage = 1;
      const result = await fetchSuggestionsPage(1);
      state.rankedPool = Array.isArray(result.items) ? result.items : [];
      state.hasNextPage = Boolean(result.hasNextPage);
      state.seenIds = new Set();
      state.previousIds = new Set();
    } else if (state.seenIds.size >= state.rankedPool.length && state.hasNextPage) {
      setSuggestLoading(true);
      const nextPage = state.currentPage + 1;
      const result = await fetchSuggestionsPage(nextPage);
      const newItems = Array.isArray(result.items) ? result.items : [];
      const existingIds = new Set(state.rankedPool.map((item) => item.id));
      const merged = [...state.rankedPool];
      for (const item of newItems) {
        if (!existingIds.has(item.id)) {
          merged.push(item);
        }
      }
      merged.sort((a, b) => {
        const matchDiff = Number(b.matchScore || 0) - Number(a.matchScore || 0);
        if (matchDiff !== 0) return matchDiff;
        return (b.score ?? -1) - (a.score ?? -1);
      });
      state.rankedPool = merged;
      state.currentPage = nextPage;
      state.hasNextPage = Boolean(result.hasNextPage);
    }
  } catch (err) {
    showBanner(
      els.feedbackBanner,
      err.message || "Jikan API is temporarily unavailable. Please try again shortly.",
      "warning"
    );
    return;
  } finally {
    setSuggestLoading(false);
  }

  if (state.rankedPool.length === 0) {
    els.suggestionsSection.hidden = true;
    els.showAnotherBtn.hidden = true;
    els.showAnotherTopBtn.hidden = true;
    showBanner(
      els.feedbackBanner,
      "No safe-for-work anime matched those types. Try a different combination.",
      "info"
    );
    return;
  }

  const { items, nextSeenIds } = pickSuggestions(state.rankedPool, {
    limit: 6,
    seenIds: state.seenIds,
    previousIds: state.previousIds,
  });

  state.seenIds = nextSeenIds;
  state.previousIds = new Set(items.map((item) => item.id));
  state.currentSuggestions = items;

  const total = state.rankedPool.length;
  const shown = items.length;
  const hasMore = total > shown || state.hasNextPage;

  els.suggestionsSummary.textContent =
    total === shown && !state.hasNextPage
      ? `Showing all ${shown} matching anime, sorted by match score.`
      : `Showing ${shown} of ${total}${state.hasNextPage ? "+" : ""} matching anime, sorted by match score.`;

  els.showAnotherBtn.hidden = !hasMore;
  els.showAnotherTopBtn.hidden = !hasMore;
  els.suggestionsSection.hidden = false;

  if (items.length > 0) {
    state.selectedAnimeId = items[0].id;
    animatedBackground.setAnimeList(items, 0);
  }

  renderSuggestionsGrid();

  if (!isAnother) {
    els.suggestionsSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function renderSearchGrid() {
  const savedSet = new Set(getWatchLaterIds());
  els.searchGrid.innerHTML = "";
  for (const anime of state.searchResults) {
    const card = createAnimeCard(anime, {
      selectedCount: 0,
      inWatchLater: savedSet.has(anime.id),
      isThemed: state.selectedAnimeId === anime.id,
      onToggleWatchLater: handleToggleWatchLater,
      onSelectAnime: selectAnimeTheme,
    });
    els.searchGrid.appendChild(card);
  }
}

async function runTitleSearch(query) {
  const clean = query.trim();
  els.clearSearchBtn.hidden = clean.length === 0;

  if (!clean) {
    state.searchResults = [];
    els.searchSection.hidden = true;
    els.searchGrid.innerHTML = "";
    els.searchEmpty.hidden = true;
    hideBanner(els.searchBanner);
    if (state.currentSuggestions.length > 0) {
      animatedBackground.setAnimeList(state.currentSuggestions, 0);
    } else {
      animatedBackground.reset();
    }
    return;
  }

  state.isSearchLoading = true;
  els.searchSection.hidden = false;
  els.searchEmpty.hidden = true;
  hideBanner(els.searchBanner);
  els.searchSummary.textContent = `Searching Jikan for "${clean}"…`;

  try {
    const dubParam =
      state.selectedDub && state.selectedDub !== "All"
        ? `&dub=${encodeURIComponent(state.selectedDub)}`
        : "";
    const response = await fetch(`/api/search?q=${encodeURIComponent(clean)}${dubParam}`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Search failed while contacting Jikan.");
    }

    if (state.searchQuery.trim() !== clean) {
      return;
    }

    state.searchResults = Array.isArray(data.items) ? data.items : [];

    if (state.searchResults.length === 0) {
      els.searchSummary.textContent = `0 results for "${clean}"`;
      els.searchGrid.innerHTML = "";
      els.searchEmpty.textContent = `No anime found matching "${clean}". Try another title.`;
      els.searchEmpty.hidden = false;
      return;
    }

    els.searchEmpty.hidden = true;
    els.searchSummary.textContent = `Found ${state.searchResults.length} results for "${clean}"`;
    state.selectedAnimeId = state.searchResults[0].id;
    animatedBackground.setAnimeList(state.searchResults, 0);
    renderSearchGrid();
  } catch (err) {
    if (state.searchQuery.trim() !== clean) {
      return;
    }
    state.searchResults = [];
    els.searchGrid.innerHTML = "";
    els.searchSummary.textContent = `Could not search for "${clean}"`;
    showBanner(
      els.searchBanner,
      err.message || "Jikan API is temporarily unavailable. Please try again shortly.",
      "warning"
    );
  } finally {
    state.isSearchLoading = false;
  }
}

async function loadGenres() {
  els.genreStatus.textContent = "Loading anime types from Jikan…";
  els.genreStatus.hidden = false;
  els.retryGenresBtn.hidden = true;
  hideBanner(els.feedbackBanner);

  try {
    const response = await fetch("/api/genres");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Could not load anime types from Jikan.");
    }

    state.genres = Array.isArray(data.genres) ? data.genres : [];
    els.genreStatus.hidden = true;
    els.datasetCount.textContent = `${state.genres.length} types available`;

    renderGenreButtons();
    renderSelectedChips();
  } catch (err) {
    els.genreStatus.textContent = "";
    els.genreStatus.hidden = true;
    els.retryGenresBtn.hidden = false;
    showBanner(
      els.feedbackBanner,
      err.message || "Failed to load anime types from Jikan. Please try again.",
      "warning"
    );
  }
}

function init() {
  animatedBackground.init();
  const initialTheme = applyTheme(getTheme());
  syncThemeUI(initialTheme);
  updateWatchLaterBadge();

  els.themeToggle.addEventListener("click", () => {
    const next = getTheme() === "dark" ? "light" : "dark";
    syncThemeUI(applyTheme(next));
  });

  els.retryGenresBtn.addEventListener("click", loadGenres);
  els.genreFilterInput.addEventListener("input", (event) => {
    state.genreFilterQuery = event.target.value;
    renderGenreButtons();
  });
  els.toggleAllGenresBtn.addEventListener("click", () => {
    state.showAllGenres = !state.showAllGenres;
    renderGenreButtons();
  });
  els.clearTypesBtn.addEventListener("click", clearAllGenres);
  els.suggestBtn.addEventListener("click", () => runSuggestions({ isAnother: false }));
  els.showAnotherBtn.addEventListener("click", () => runSuggestions({ isAnother: true }));
  els.showAnotherTopBtn.addEventListener("click", () => runSuggestions({ isAnother: true }));

  els.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    els.clearSearchBtn.hidden = state.searchQuery.trim().length === 0;
    clearTimeout(state.searchDebounceTimer);
    if (!state.searchQuery.trim()) {
      runTitleSearch("");
      return;
    }
    state.searchDebounceTimer = setTimeout(() => {
      runTitleSearch(state.searchQuery);
    }, 450);
  });

  els.searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      clearTimeout(state.searchDebounceTimer);
      runTitleSearch(state.searchInput.value);
    }
  });

  els.clearSearchBtn.addEventListener("click", () => {
    clearTimeout(state.searchDebounceTimer);
    state.searchQuery = "";
    els.searchInput.value = "";
    runTitleSearch("");
    els.searchInput.focus();
  });

  renderDubButtons();
  renderSelectedChips();
  loadGenres();
}

init();
