/**
 * Rule-Based Item Matching Utility (Deterministic Logic Only — No AI/ML)
 *
 * Compares lost items and found items using five standard attributes:
 *  1. Category exact match (30 pts)
 *  2. Item name token & substring overlap (30 pts)
 *  3. Colour similarity (15 pts)
 *  4. Campus location similarity / shared building keywords (15 pts)
 *  5. Date proximity between lost_date and found_date (10 pts)
 *
 * Total possible score = 100. Items scoring >= 45 (or sharing category + at least one strong match)
 * are surfaced as possible matches with clear reasons.
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'near', 'with',
  'for', 'to', 'from', 'by', 'my', 'item', 'college', 'campus', 'room', 'block',
]);

const COLOUR_SYNONYMS = {
  grey: ['gray', 'silver', 'charcoal', 'slate'],
  gray: ['grey', 'silver', 'charcoal', 'slate'],
  black: ['dark', 'phantom black', 'jet black', 'matte black', 'ebony'],
  blue: ['navy', 'navy blue', 'sky blue', 'light blue', 'dark blue', 'cobalt'],
  red: ['maroon', 'crimson', 'burgundy'],
  white: ['off white', 'cream', 'ivory', 'silver'],
  brown: ['tan', 'khaki', 'beige', 'camel', 'leather'],
};

function tokenize(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function tokenOverlapRatio(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let matches = 0;
  for (const t of setA) {
    if (setB.has(t)) {
      matches += 1;
    } else {
      for (const b of setB) {
        if ((t.length >= 4 && b.includes(t)) || (b.length >= 4 && t.includes(b))) {
          matches += 0.7;
          break;
        }
      }
    }
  }
  const unionSize = new Set([...setA, ...setB]).size;
  return unionSize > 0 ? Math.min(1, matches / Math.min(setA.size, setB.size)) : 0;
}

function computeColourScore(colourA, colourB) {
  const a = (colourA || '').trim().toLowerCase();
  const b = (colourB || '').trim().toLowerCase();
  if (!a || !b) return { score: 0, matched: false };

  if (a === b || a.includes(b) || b.includes(a)) {
    return { score: 15, matched: true, label: 'Exact or similar colour' };
  }

  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  for (const ta of tokensA) {
    if (tokensB.includes(ta)) {
      return { score: 12, matched: true, label: 'Matching colour keyword' };
    }
    const synonyms = COLOUR_SYNONYMS[ta] || [];
    for (const tb of tokensB) {
      if (synonyms.some((s) => s.includes(tb) || tb.includes(s))) {
        return { score: 10, matched: true, label: 'Similar colour tone' };
      }
    }
  }
  return { score: 0, matched: false };
}

function computeLocationScore(locA, locB) {
  const a = (locA || '').trim().toLowerCase();
  const b = (locB || '').trim().toLowerCase();
  if (!a || !b) return { score: 0, matched: false };

  if (a === b || a.includes(b) || b.includes(a)) {
    return { score: 15, matched: true, label: 'Same campus location' };
  }

  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  const ratio = tokenOverlapRatio(tokensA, tokensB);
  if (ratio >= 0.5) {
    return { score: 12, matched: true, label: 'Nearby campus location' };
  }
  if (ratio > 0) {
    return { score: 7, matched: true, label: 'Related campus zone' };
  }
  return { score: 0, matched: false };
}

function computeDateScore(lostDateStr, foundDateStr) {
  if (!lostDateStr || !foundDateStr) return { score: 0, matched: false };
  const lostTime = new Date(`${String(lostDateStr).slice(0, 10)}T00:00:00Z`).getTime();
  const foundTime = new Date(`${String(foundDateStr).slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(lostTime) || Number.isNaN(foundTime)) return { score: 0, matched: false };

  const diffDays = (foundTime - lostTime) / (1000 * 60 * 60 * 24);
  // Found date is typically same day or after lost date; allow small tolerance (-2 days) for reporting typos
  if (diffDays >= -2 && diffDays <= 1) {
    return { score: 10, matched: true, label: 'Same or next day' };
  }
  if (diffDays > 1 && diffDays <= 7) {
    return { score: 7, matched: true, label: 'Within 7 days' };
  }
  if (diffDays > 7 && diffDays <= 21) {
    return { score: 4, matched: true, label: 'Within 3 weeks' };
  }
  return { score: 0, matched: false };
}

/**
 * Computes rule-based match score between a lost item and a found item.
 */
function scorePair(lostItem, foundItem) {
  let score = 0;
  const reasons = [];

  // 1. Category check (30 pts)
  if (lostItem.category && foundItem.category && lostItem.category === foundItem.category) {
    score += 30;
    reasons.push(`Same category (${lostItem.category})`);
  }

  // 2. Item name & description token similarity (30 pts)
  const nameA = (lostItem.item_name || '').trim().toLowerCase();
  const nameB = (foundItem.item_name || '').trim().toLowerCase();
  const nameTokensA = tokenize(nameA);
  const nameTokensB = tokenize(nameB);
  const nameRatio = tokenOverlapRatio(nameTokensA, nameTokensB);

  if (nameA && nameB && (nameA === nameB || nameA.includes(nameB) || nameB.includes(nameA))) {
    score += 30;
    reasons.push('Strong item name match');
  } else if (nameRatio > 0) {
    const pts = Math.round(nameRatio * 26);
    score += pts;
    reasons.push('Similar item name keywords');
  } else {
    // Fallback to description keyword overlap (up to 12 pts)
    const descRatio = tokenOverlapRatio(tokenize(lostItem.description), tokenize(foundItem.description));
    if (descRatio >= 0.25) {
      score += Math.round(descRatio * 12);
      reasons.push('Similar description keywords');
    }
  }

  // 3. Colour similarity (15 pts)
  const colourRes = computeColourScore(lostItem.colour, foundItem.colour);
  if (colourRes.matched) {
    score += colourRes.score;
    reasons.push(colourRes.label);
  }

  // 4. Location similarity (15 pts)
  const locRes = computeLocationScore(lostItem.lost_location, foundItem.found_location);
  if (locRes.matched) {
    score += locRes.score;
    reasons.push(locRes.label);
  }

  // 5. Date proximity (10 pts)
  const dateRes = computeDateScore(lostItem.lost_date, foundItem.found_date);
  if (dateRes.matched) {
    score += dateRes.score;
    reasons.push(dateRes.label);
  }

  return {
    match_score: Math.min(100, score),
    match_reasons: reasons,
  };
}

/**
 * Finds matching found items for a given lost item (minimum threshold 45 points).
 */
function findMatchesForLostItem(lostItem, foundItemsList, minScore = 45) {
  return foundItemsList
    .filter((f) => f.user_id !== lostItem.user_id || true)
    .map((found) => {
      const { match_score, match_reasons } = scorePair(lostItem, found);
      return {
        ...found,
        match_score,
        match_reasons,
      };
    })
    .filter((item) => item.match_score >= minScore)
    .sort((a, b) => b.match_score - a.match_score);
}

/**
 * Finds matching lost items for a given found item (minimum threshold 45 points).
 */
function findMatchesForFoundItem(foundItem, lostItemsList, minScore = 45) {
  return lostItemsList
    .map((lost) => {
      const { match_score, match_reasons } = scorePair(lost, foundItem);
      return {
        ...lost,
        match_score,
        match_reasons,
      };
    })
    .filter((item) => item.match_score >= minScore)
    .sort((a, b) => b.match_score - a.match_score);
}

module.exports = {
  scorePair,
  findMatchesForLostItem,
  findMatchesForFoundItem,
};
