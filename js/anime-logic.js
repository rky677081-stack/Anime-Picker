function shuffleWithinScoreTiers(items, rng = Math.random) {
  const tiers = new Map();
  for (const item of items) {
    const score = Number(item.matchScore || 0);
    if (!tiers.has(score)) {
      tiers.set(score, []);
    }
    tiers.get(score).push(item);
  }

  const sortedScores = Array.from(tiers.keys()).sort((a, b) => b - a);
  const result = [];
  for (const score of sortedScores) {
    const group = tiers.get(score).slice();
    for (let i = group.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
    result.push(...group);
  }
  return result;
}

/**
 * Pick 3 to 6 suggestions from ranked matches while prioritizing unseen titles
 * on "Show another" and always sorting the returned cards from high to low match score.
 */
export function pickSuggestions(
  rankedAnime,
  { limit = 6, seenIds = new Set(), previousIds = new Set(), rng = Math.random } = {}
) {
  if (!Array.isArray(rankedAnime) || rankedAnime.length === 0) {
    return { items: [], nextSeenIds: new Set(), exhaustedPool: false };
  }

  const targetCount = Math.min(limit, rankedAnime.length);
  const unseen = rankedAnime.filter((item) => !seenIds.has(item.id));
  let exhaustedPool = false;
  let picked = [];
  let nextSeenIds = new Set(seenIds);

  if (unseen.length >= targetCount) {
    const shuffledUnseen = shuffleWithinScoreTiers(unseen, rng);
    picked = shuffledUnseen.slice(0, targetCount);
    for (const item of picked) {
      nextSeenIds.add(item.id);
    }
    exhaustedPool = nextSeenIds.size >= rankedAnime.length;
  } else {
    const shuffledUnseen = shuffleWithinScoreTiers(unseen, rng);
    picked = shuffledUnseen.slice();

    const remainingNeeded = targetCount - picked.length;
    const pickedIds = new Set(picked.map((item) => item.id));

    exhaustedPool = seenIds.size > 0;
    const poolExcludingPickedAndPrev = rankedAnime.filter(
      (item) => !pickedIds.has(item.id) && !previousIds.has(item.id)
    );
    const fallbackPool = rankedAnime.filter((item) => !pickedIds.has(item.id));

    const fillerSource =
      poolExcludingPickedAndPrev.length >= remainingNeeded
        ? poolExcludingPickedAndPrev
        : fallbackPool;

    const shuffledFiller = shuffleWithinScoreTiers(fillerSource, rng).slice(0, remainingNeeded);
    picked.push(...shuffledFiller);

    nextSeenIds = new Set(picked.map((item) => item.id));
  }

  picked.sort((a, b) => {
    const matchDiff = Number(b.matchScore || 0) - Number(a.matchScore || 0);
    if (matchDiff !== 0) return matchDiff;
    const scoreA = typeof a.score === "number" ? a.score : -1;
    const scoreB = typeof b.score === "number" ? b.score : -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });

  return { items: picked, nextSeenIds, exhaustedPool };
}
