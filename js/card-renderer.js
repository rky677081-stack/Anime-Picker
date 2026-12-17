const GENRE_ACCENTS = {
  Action: ["#e65100", "#ff8f00"],
  Romance: ["#ad1457", "#f06292"],
  Comedy: ["#f57f17", "#fbc02d"],
  Fantasy: ["#4527a0", "#7e57c2"],
  "Sci-Fi": ["#0277bd", "#26c6da"],
  Horror: ["#880e4f", "#c62828"],
  "Slice of Life": ["#2e7d32", "#66bb6a"],
  Sports: ["#1565c0", "#42a5f5"],
  Mystery: ["#283593", "#5c6bc0"],
  Suspense: ["#37474f", "#78909c"],
  Supernatural: ["#6a1b9a", "#ab47bc"],
  Drama: ["#00695c", "#26a69a"],
  Adventure: ["#ef6c00", "#ffb74d"],
};

function getGradientForAnime(anime) {
  const primary = Array.isArray(anime.types) && anime.types.length > 0 ? anime.types[0] : "Action";
  const pair = GENRE_ACCENTS[primary] || ["#455a64", "#78909c"];
  return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
}

function getInitials(title) {
  const words = String(title || "AN")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "AN";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function createPosterFallback(anime) {
  const fallback = document.createElement("div");
  fallback.className = "card-poster-fallback";
  fallback.style.background = getGradientForAnime(anime);

  const monogram = document.createElement("span");
  monogram.className = "card-poster-monogram";
  monogram.textContent = getInitials(anime.title);

  const primaryType = document.createElement("span");
  primaryType.className = "card-poster-tag";
  primaryType.textContent = anime.types?.[0] || "Anime";

  fallback.append(monogram, primaryType);
  return fallback;
}

function getOttBrandClass(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("netflix")) return "ott-netflix";
  if (lower.includes("crunchyroll")) return "ott-crunchyroll";
  if (lower.includes("prime")) return "ott-prime";
  if (lower.includes("hulu")) return "ott-hulu";
  if (lower.includes("disney")) return "ott-disney";
  if (lower.includes("hidive")) return "ott-hidive";
  return "";
}

function renderStreamingPills(container, streamingLinks) {
  container.innerHTML = "";
  const label = document.createElement("span");
  label.className = "ott-label";
  label.textContent = "Where to watch:";
  container.appendChild(label);

  if (!Array.isArray(streamingLinks) || streamingLinks.length === 0) {
    const empty = document.createElement("span");
    empty.className = "ott-empty";
    empty.textContent = "Not listed";
    container.appendChild(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "ott-pills";
  const maxVisible = 5;

  for (const item of streamingLinks.slice(0, maxVisible)) {
    const link = document.createElement("a");
    const brandClass = getOttBrandClass(item.name);
    link.className = brandClass ? `ott-pill ${brandClass}` : "ott-pill";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `${item.name} ↗`;
    link.title = `Watch on ${item.name}`;
    list.appendChild(link);
  }

  if (streamingLinks.length > maxVisible) {
    const more = document.createElement("span");
    more.className = "ott-more";
    more.textContent = `+${streamingLinks.length - maxVisible} more`;
    more.title = streamingLinks
      .slice(maxVisible)
      .map((s) => s.name)
      .join(", ");
    list.appendChild(more);
  }

  container.appendChild(list);
}

/**
 * Render an anime card DOM element showing picture, title, types, short synopsis,
 * episodes, year, MAL score, match score (when applicable), OTT platforms, and Watch later action.
 */
export function createAnimeCard(
  anime,
  {
    selectedCount = 0,
    inWatchLater = false,
    isThemed = false,
    onToggleWatchLater,
    onSelectAnime,
    watchLaterMode = false,
  } = {}
) {
  const card = document.createElement("article");
  card.className = isThemed ? "anime-card is-themed" : "anime-card";
  card.dataset.animeId = anime.id;

  if (typeof onSelectAnime === "function") {
    card.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) return;
      onSelectAnime(anime);
    });
  }

  const media = document.createElement("div");
  media.className = "card-media";

  const imageUrl = typeof anime.picture === "string" ? anime.picture.trim() : "";
  if (imageUrl) {
    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = `${anime.title} poster`;
    img.loading = "lazy";
    img.addEventListener("error", () => {
      img.replaceWith(createPosterFallback(anime));
    });
    media.appendChild(img);
  } else {
    media.appendChild(createPosterFallback(anime));
  }

  const scoreBadge = document.createElement("span");
  scoreBadge.className = "score-badge";
  scoreBadge.title = "MyAnimeList score";
  scoreBadge.textContent =
    typeof anime.score === "number" ? `★ ${anime.score.toFixed(2)}` : "★ N/A";
  media.appendChild(scoreBadge);

  if (typeof anime.matchScore === "number" && selectedCount > 0) {
    const matchBadge = document.createElement("span");
    matchBadge.className = "match-badge";
    matchBadge.title = `Matches ${anime.matchScore} of ${selectedCount} selected types`;
    matchBadge.textContent = `Match: ${anime.matchScore}/${selectedCount}`;
    media.appendChild(matchBadge);
  }

  const body = document.createElement("div");
  body.className = "card-body";

  const titleEl = document.createElement("h3");
  titleEl.className = "card-title";
  titleEl.textContent = anime.title;

  const metaEl = document.createElement("div");
  metaEl.className = "card-meta";
  const epLabel =
    typeof anime.episodes === "number"
      ? anime.episodes === 1
        ? "1 ep"
        : `${anime.episodes} eps`
      : "Episodes: TBA";
  const yearLabel = typeof anime.year === "number" ? String(anime.year) : "Year: TBA";
  const moodLabel = anime.theme?.mood ? `<span aria-hidden="true">•</span><span class="card-mood">${anime.theme.mood}</span>` : "";
  metaEl.innerHTML = `<span>${epLabel}</span><span aria-hidden="true">•</span><span>${yearLabel}</span>${moodLabel}`;

  const typesEl = document.createElement("div");
  typesEl.className = "card-types";
  for (const type of anime.types || []) {
    const pill = document.createElement("span");
    pill.className = "type-pill";
    pill.textContent = type;
    typesEl.appendChild(pill);
  }

  const descEl = document.createElement("p");
  descEl.className = "card-description";
  descEl.textContent = anime.synopsis || "No synopsis available.";

  const ottEl = document.createElement("div");
  ottEl.className = "card-ott";

  if (Array.isArray(anime.languages) && anime.languages.length > 0) {
    const dubRow = document.createElement("div");
    dubRow.className = "card-dubs";

    const dubLabel = document.createElement("span");
    dubLabel.className = "ott-label";
    dubLabel.textContent = "Audio / Dubs:";

    const dubPills = document.createElement("div");
    dubPills.className = "dub-pills";

    const maxLangs = 6;
    for (const lang of anime.languages.slice(0, maxLangs)) {
      const pill = document.createElement("span");
      const lower = lang.toLowerCase();
      pill.className =
        lower === "hindi"
          ? "dub-pill dub-hindi"
          : lower === "english"
            ? "dub-pill dub-english"
            : "dub-pill";
      pill.textContent = lang;
      dubPills.appendChild(pill);
    }

    if (anime.languages.length > maxLangs) {
      const more = document.createElement("span");
      more.className = "ott-more";
      more.textContent = `+${anime.languages.length - maxLangs}`;
      more.title = anime.languages.slice(maxLangs).join(", ");
      dubPills.appendChild(more);
    }

    dubRow.append(dubLabel, dubPills);
    ottEl.appendChild(dubRow);
  }

  const streamingContainer = document.createElement("div");
  streamingContainer.className = "card-streaming";
  ottEl.appendChild(streamingContainer);

  if (Array.isArray(anime.streaming)) {
    renderStreamingPills(streamingContainer, anime.streaming);
  } else {
    const label = document.createElement("span");
    label.className = "ott-label";
    label.textContent = "Where to watch:";
    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "ott-check-btn";
    checkBtn.textContent = "Check OTT platforms";
    checkBtn.addEventListener("click", async () => {
      checkBtn.disabled = true;
      checkBtn.textContent = "Checking…";
      try {
        const res = await fetch(`/api/streaming/${encodeURIComponent(anime.malId || anime.id)}`);
        const data = await res.json();
        const links = Array.isArray(data.streaming) ? data.streaming : [];
        anime.streaming = links;
        renderStreamingPills(streamingContainer, links);
      } catch {
        checkBtn.disabled = false;
        checkBtn.textContent = "Retry OTT check";
      }
    });
    streamingContainer.append(label, checkBtn);
  }

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const actionBtn = document.createElement("button");
  actionBtn.type = "button";
  actionBtn.className = watchLaterMode
    ? "btn btn-remove"
    : inWatchLater
      ? "btn btn-saved"
      : "btn btn-secondary";

  if (watchLaterMode) {
    actionBtn.textContent = "Remove";
    actionBtn.setAttribute("aria-label", `Remove ${anime.title} from Watch later`);
  } else {
    actionBtn.textContent = inWatchLater ? "Saved ✓" : "+ Watch later";
    actionBtn.setAttribute("aria-pressed", String(inWatchLater));
    actionBtn.setAttribute(
      "aria-label",
      inWatchLater ? `Remove ${anime.title} from Watch later` : `Save ${anime.title} to Watch later`
    );
  }

  actionBtn.addEventListener("click", () => {
    if (typeof onToggleWatchLater === "function") {
      onToggleWatchLater(anime, actionBtn);
    }
  });

  footer.appendChild(actionBtn);
  body.append(titleEl, metaEl, typesEl, descEl, ottEl, footer);
  card.append(media, body);
  return card;
}
