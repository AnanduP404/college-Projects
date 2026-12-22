import { PortalItem } from '@/types';

/**
 * Rule-Based Item Matching Utility (Deterministic Logic Only — No AI/ML)
 *
 * Compares lost items and found items using five standard attributes:
 *  1. Category exact match (30 pts)
 *  2. Item name token & substring overlap (30 pts)
 *  3. Colour similarity (15 pts)
 *  4. Campus location similarity / shared building keywords (15 pts)
 *  5. Date proximity between lost_date and found_date (10 pts)
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'near', 'with',
  'for', 'to', 'from', 'by', 'my', 'item', 'college', 'campus', 'room', 'block',
]);

const COLOUR_SYNONYMS: Record<string, string[]> = {
  grey: ['gray', 'silver', 'charcoal', 'slate'],
  gray: ['grey', 'silver', 'charcoal', 'slate'],
  black: ['dark', 'phantom black', 'jet black', 'matte black', 'ebony'],
  blue: ['navy', 'navy blue', 'sky blue', 'light blue', 'dark blue', 'cobalt'],
  red: ['maroon', 'crimson', 'burgundy'],
  white: ['off white', 'cream', 'ivory', 'silver'],
  brown: ['tan', 'khaki', 'beige', 'camel', 'leather'],
};

function tokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function tokenOverlapRatio(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let matches = 0;
  for (const t of Array.from(setA)) {
    if (setB.has(t)) {
      matches += 1;
    } else {
      for (const b of Array.from(setB)) {
        if ((t.length >= 4 && b.includes(t)) || (b.length >= 4 && t.includes(b))) {
          matches += 0.7;
          break;
        }
      }
    }
  }
  const unionSize = new Set([...Array.from(setA), ...Array.from(setB)]).size;
  return unionSize > 0 ? Math.min(1, matches / Math.min(setA.size, setB.size)) : 0;
}

function computeColourScore(colourA?: string, colourB?: string) {
  const a = (colourA || '').trim().toLowerCase();
  const b = (colourB || '').trim().toLowerCase();
  if (!a || !b) return { score: 0, matched: false, label: '' };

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
  return { score: 0, matched: false, label: '' };
}

function computeLocationScore(locA?: string, locB?: string) {
  const a = (locA || '').trim().toLowerCase();
  const b = (locB || '').trim().toLowerCase();
  if (!a || !b) return { score: 0, matched: false, label: '' };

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
  return { score: 0, matched: false, label: '' };
}

function computeDateScore(lostDateStr?: string, foundDateStr?: string) {
  if (!lostDateStr || !foundDateStr) return { score: 0, matched: false, label: '' };
  const lostTime = new Date(`${String(lostDateStr).slice(0, 10)}T00:00:00Z`).getTime();
  const foundTime = new Date(`${String(foundDateStr).slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(lostTime) || Number.isNaN(foundTime)) {
    return { score: 0, matched: false, label: '' };
  }

  const diffDays = (foundTime - lostTime) / (1000 * 60 * 60 * 24);
  if (diffDays >= -2 && diffDays <= 1) {
    return { score: 10, matched: true, label: 'Same or next day' };
  }
  if (diffDays > 1 && diffDays <= 7) {
    return { score: 7, matched: true, label: 'Within 7 days' };
  }
  if (diffDays > 7 && diffDays <= 21) {
    return { score: 4, matched: true, label: 'Within 3 weeks' };
  }
  return { score: 0, matched: false, label: '' };
}

export interface MatchCandidate {
  item_name: string;
  category: string;
  description: string;
  colour: string;
  location: string;
  date: string;
}

export function scorePair(lostItem: MatchCandidate, foundItem: MatchCandidate) {
  let score = 0;
  const reasons: string[] = [];

  if (lostItem.category && foundItem.category && lostItem.category === foundItem.category) {
    score += 30;
    reasons.push(`Same category (${lostItem.category})`);
  }

  const nameA = (lostItem.item_name || '').trim().toLowerCase();
  const nameB = (foundItem.item_name || '').trim().toLowerCase();
  const nameRatio = tokenOverlapRatio(tokenize(nameA), tokenize(nameB));

  if (nameA && nameB && (nameA === nameB || nameA.includes(nameB) || nameB.includes(nameA))) {
    score += 30;
    reasons.push('Strong item name match');
  } else if (nameRatio > 0) {
    score += Math.round(nameRatio * 26);
    reasons.push('Similar item name keywords');
  } else {
    const descRatio = tokenOverlapRatio(tokenize(lostItem.description), tokenize(foundItem.description));
    if (descRatio >= 0.25) {
      score += Math.round(descRatio * 12);
      reasons.push('Similar description keywords');
    }
  }

  const colourRes = computeColourScore(lostItem.colour, foundItem.colour);
  if (colourRes.matched) {
    score += colourRes.score;
    reasons.push(colourRes.label);
  }

  const locRes = computeLocationScore(lostItem.location, foundItem.location);
  if (locRes.matched) {
    score += locRes.score;
    reasons.push(locRes.label);
  }

  const dateRes = computeDateScore(lostItem.date, foundItem.date);
  if (dateRes.matched) {
    score += dateRes.score;
    reasons.push(dateRes.label);
  }

  return {
    match_score: Math.min(100, score),
    match_reasons: reasons,
  };
}

export function findMatchesForLostItem(
  lostItem: MatchCandidate,
  foundItemsList: PortalItem[],
  minScore = 45
): PortalItem[] {
  return foundItemsList
    .map((found) => {
      const { match_score, match_reasons } = scorePair(lostItem, found);
      return {
        ...found,
        match_score,
        match_reasons,
      };
    })
    .filter((item) => (item.match_score ?? 0) >= minScore)
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
}

export function findMatchesForFoundItem(
  foundItem: MatchCandidate,
  lostItemsList: PortalItem[],
  minScore = 45
): PortalItem[] {
  return lostItemsList
    .map((lost) => {
      const { match_score, match_reasons } = scorePair(lost, foundItem);
      return {
        ...lost,
        match_score,
        match_reasons,
      };
    })
    .filter((item) => (item.match_score ?? 0) >= minScore)
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
}
