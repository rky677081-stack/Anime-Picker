import { animatedBackground } from "./animated-background.js";
import { createAnimeCard } from "./card-renderer.js";
import {
  applyTheme,
  clearWatchLater,
  getTheme,
  getWatchLaterItems,
  removeFromWatchLater,
} from "./storage.js";

let selectedAnimeId = null;

const els = {
  grid: document.getElementById("watch-later-grid"),
  empty: document.getElementById("watch-later-empty"),
  summary: document.getElementById("watch-later-summary"),
  clearBtn: document.getElementById("clear-watch-later-btn"),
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

function selectAnimeTheme(anime) {
  if (!anime) return;
  selectedAnimeId = anime.id;
  animatedBackground.setAnime(anime);
  for (const card of document.querySelectorAll(".anime-card")) {
    card.classList.toggle("is-themed", card.dataset.animeId === anime.id);
  }
}

function renderWatchLater() {
  const savedAnime = getWatchLaterItems();

  els.watchLaterCount.textContent = String(savedAnime.length);
  els.grid.innerHTML = "";

  if (savedAnime.length === 0) {
    els.empty.hidden = false;
    els.clearBtn.hidden = true;
    els.summary.textContent = "Your saved anime list, stored in this browser.";
    animatedBackground.reset();
    return;
  }

  els.empty.hidden = true;
  els.clearBtn.hidden = false;
  els.summary.textContent = `${savedAnime.length} ${savedAnime.length === 1 ? "title" : "titles"} saved in your Watch Later list.`;

  if (!selectedAnimeId || !savedAnime.some((a) => a.id === selectedAnimeId)) {
    selectedAnimeId = savedAnime[0].id;
    animatedBackground.setAnimeList(savedAnime, 0);
  }

  for (const anime of savedAnime) {
    const card = createAnimeCard(anime, {
      watchLaterMode: true,
      isThemed: selectedAnimeId === anime.id,
      onSelectAnime: selectAnimeTheme,
      onToggleWatchLater: (item) => {
        removeFromWatchLater(item.id);
        renderWatchLater();
      },
    });
    els.grid.appendChild(card);
  }
}

function init() {
  animatedBackground.init();
  const initialTheme = applyTheme(getTheme());
  syncThemeUI(initialTheme);

  els.themeToggle.addEventListener("click", () => {
    const next = getTheme() === "dark" ? "light" : "dark";
    syncThemeUI(applyTheme(next));
  });

  els.clearBtn.addEventListener("click", () => {
    clearWatchLater();
    renderWatchLater();
  });

  renderWatchLater();
}

init();
