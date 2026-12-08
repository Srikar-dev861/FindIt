import { MatchEvidence, PublicItem } from "./types";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "in",
  "on",
  "at",
  "near",
  "by",
  "with",
  "and",
  "or",
  "of",
  "to",
  "for",
  "my",
  "i",
  "was",
  "is",
  "it",
  "found",
  "lost",
  "left",
  "campus",
  "item",
  "thing",
  "small",
  "large",
  "inside",
]);

const LOCATION_CLUSTERS: Record<string, string[]> = {
  "Main Library": ["Lecture Hall A–C", "Arts & Humanities Wing"],
  "Lecture Hall A–C": ["Main Library", "Engineering Building"],
  "Student Union & Cafeteria": ["Bus Loop & Transit Hub", "Campus Recreation Center"],
  "Engineering Building": ["Science Complex", "Lecture Hall A–C"],
  "Science Complex": ["Engineering Building", "North Residence Quad"],
  "Campus Recreation Center": ["Student Union & Cafeteria", "North Residence Quad"],
  "North Residence Quad": ["Campus Recreation Center", "Science Complex"],
  "Bus Loop & Transit Hub": ["Student Union & Cafeteria", "Security & Campus Desk"],
  "Arts & Humanities Wing": ["Main Library", "Student Union & Cafeteria"],
  "Security & Campus Desk": ["Main Library", "Bus Loop & Transit Hub"],
};

function tokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function normalizeColor(color: string | null | undefined): string {
  if (!color) return "";
  return color.trim().toLowerCase();
}

function areCategoriesCompatible(catA: string, catB: string): boolean {
  if (catA === catB) return true;
  if (catA === "Other" || catB === "Other") return true;
  return false;
}

function parseDate(dateStr: string): number | null {
  const ts = Date.parse(dateStr);
  return Number.isNaN(ts) ? null : ts;
}

export interface ComputedMatchResult {
  compatible: boolean;
  score: number;
  explanation: string;
  evidence: MatchEvidence;
}

/**
 * Deterministic, explainable heuristic matching between a lost report and a found report.
 * Never reads or leaks private_item_details.
 */
export function computeMatch(lost: PublicItem, found: PublicItem): ComputedMatchResult {
  if (lost.id === found.id || lost.item_type === found.item_type) {
    return {
      compatible: false,
      score: 0,
      explanation: "Incompatible report pair.",
      evidence: {
        matching_attributes: [],
        conflicting_attributes: ["Same item or same report type"],
        missing_information: [],
        signal_breakdown: { category: 0, attributes: 0, description: 0, time: 0, location: 0 },
        band: "Low confidence",
      },
    };
  }

  if (!areCategoriesCompatible(lost.category, found.category)) {
    return {
      compatible: false,
      score: 0,
      explanation: `Incompatible categories (${lost.category} vs ${found.category}).`,
      evidence: {
        matching_attributes: [],
        conflicting_attributes: [`Category mismatch: ${lost.category} vs ${found.category}`],
        missing_information: [],
        signal_breakdown: { category: 0, attributes: 0, description: 0, time: 0, location: 0 },
        band: "Low confidence",
      },
    };
  }

  const matchingAttributes: string[] = [];
  const conflictingAttributes: string[] = [];
  const missingInformation: string[] = [];

  // 1. Category (20%)
  let categorySignal = 0;
  if (lost.category === found.category) {
    categorySignal = 1;
    matchingAttributes.push(`Category: ${lost.category}`);
  } else {
    categorySignal = 0.45;
    missingInformation.push(`One report uses general category (${lost.category} / ${found.category})`);
  }

  // 2. Brand, name, and color attributes (25%)
  const attributeScores: number[] = [];

  const lostNameTokens = tokenize(lost.name);
  const foundNameTokens = tokenize(found.name);
  const nameOverlap = jaccardSimilarity(lostNameTokens, foundNameTokens);
  if (nameOverlap > 0) {
    attributeScores.push(Math.min(1, nameOverlap * 1.4));
    if (nameOverlap >= 0.35) {
      matchingAttributes.push(`Similar item name (${lost.name} / ${found.name})`);
    }
  } else {
    attributeScores.push(0.1);
  }

  const lostColor = normalizeColor(lost.color);
  const foundColor = normalizeColor(found.color);
  const foundSecondary = normalizeColor(found.secondary_color);
  if (lostColor && foundColor) {
    if (
      lostColor === foundColor ||
      lostColor.includes(foundColor) ||
      foundColor.includes(lostColor) ||
      (foundSecondary && (lostColor === foundSecondary || lostColor.includes(foundSecondary)))
    ) {
      attributeScores.push(1);
      matchingAttributes.push(`Color: ${found.color}`);
    } else {
      attributeScores.push(0);
      conflictingAttributes.push(`Color differs (${lost.color} vs ${found.color})`);
    }
  } else {
    missingInformation.push("Color missing on one report");
  }

  const lostBrand = lost.brand?.trim().toLowerCase() || "";
  const foundBrand = found.brand?.trim().toLowerCase() || "";
  if (lostBrand && foundBrand) {
    if (lostBrand === foundBrand || lostBrand.includes(foundBrand) || foundBrand.includes(lostBrand)) {
      attributeScores.push(1);
      matchingAttributes.push(`Brand: ${found.brand}`);
    } else {
      attributeScores.push(0);
      conflictingAttributes.push(`Brand differs (${lost.brand} vs ${found.brand})`);
    }
  } else {
    missingInformation.push("Brand not specified on both reports");
  }

  const attributesSignal =
    attributeScores.length > 0
      ? attributeScores.reduce((a, b) => a + b, 0) / attributeScores.length
      : 0.5;

  // 3. Description & visible features similarity (20%)
  const lostDescTokens = tokenize(`${lost.name} ${lost.description} ${lost.identifying_features || ""}`);
  const foundDescTokens = tokenize(`${found.name} ${found.description} ${found.identifying_features || ""}`);
  const descJaccard = jaccardSimilarity(lostDescTokens, foundDescTokens);
  const sharedKeywords = Array.from(new Set(lostDescTokens)).filter((t) =>
    foundDescTokens.includes(t)
  );
  if (sharedKeywords.length > 0) {
    matchingAttributes.push(`Shared keywords: ${sharedKeywords.slice(0, 4).join(", ")}`);
  }
  const descriptionSignal = Math.min(1, descJaccard * 2.2);

  // 4. Time compatibility (15%)
  let timeSignal = 0.5;
  const lostTs = parseDate(lost.event_date);
  const foundTs = parseDate(found.event_date);
  if (lostTs !== null && foundTs !== null) {
    const diffDays = (foundTs - lostTs) / (1000 * 60 * 60 * 24);
    if (diffDays < -1) {
      // Found more than 1 full day before it was reportedly lost -> impossible sequence
      return {
        compatible: false,
        score: 0,
        explanation: `Incompatible timeline: found on ${found.event_date}, before reported loss on ${lost.event_date}.`,
        evidence: {
          matching_attributes: matchingAttributes,
          conflicting_attributes: [
            `Timeline conflict: found (${found.event_date}) is earlier than lost (${lost.event_date})`,
          ],
          missing_information: missingInformation,
          signal_breakdown: {
            category: Math.round(categorySignal * 100),
            attributes: Math.round(attributesSignal * 100),
            description: Math.round(descriptionSignal * 100),
            time: 0,
            location: 0,
          },
          band: "Low confidence",
        },
      };
    } else if (diffDays >= -1 && diffDays <= 1) {
      timeSignal = 1;
      matchingAttributes.push("Compatible timeframe (same/next day)");
    } else if (diffDays <= 4) {
      timeSignal = 0.78;
      matchingAttributes.push("Compatible timeframe (within 4 days)");
    } else if (diffDays <= 14) {
      timeSignal = 0.45;
    } else {
      timeSignal = 0.2;
      conflictingAttributes.push("Dates are more than 2 weeks apart");
    }
  } else {
    missingInformation.push("Date comparison unavailable");
  }

  // 5. Location proximity (20%)
  let locationSignal = 0.25;
  const lostLoc = lost.location.trim();
  const foundLoc = found.location.trim();
  if (lostLoc.toLowerCase() === foundLoc.toLowerCase()) {
    locationSignal = 1;
    matchingAttributes.push(`Same campus area: ${foundLoc}`);
  } else if (LOCATION_CLUSTERS[lostLoc]?.includes(foundLoc)) {
    locationSignal = 0.7;
    matchingAttributes.push(`Adjacent campus areas (${lostLoc} / ${foundLoc})`);
  } else {
    conflictingAttributes.push(`Different campus areas (${lostLoc} vs ${foundLoc})`);
  }

  // Weighted total normalized to 0..100
  const rawScore =
    categorySignal * 20 +
    attributesSignal * 25 +
    descriptionSignal * 20 +
    timeSignal * 15 +
    locationSignal * 20;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const band: MatchEvidence["band"] =
    score >= 80
      ? "Strong potential match"
      : score >= 55
        ? "Possible match"
        : "Low confidence";

  const categoryPhraseMap: Record<string, string> = {
    Electronics: "electronics item",
    Wallets: "wallet",
    "ID cards": "ID card",
    Books: "book",
    Clothing: "clothing item",
    Bags: "bag",
    Keys: "key set",
    Accessories: "accessory",
    Other: "item",
  };
  const catLabel = categoryPhraseMap[found.category] || found.category.toLowerCase();

  const reasonParts: string[] = [];
  if (lostColor && foundColor && lostColor === foundColor) {
    reasonParts.push(`both reports describe a ${found.color?.toLowerCase()} ${catLabel}`);
  } else {
    reasonParts.push(`both reports belong to ${found.category}`);
  }
  if (locationSignal >= 0.7) {
    reasonParts.push(
      locationSignal === 1
        ? `were reported around ${foundLoc}`
        : `were reported in nearby areas (${lostLoc} and ${foundLoc})`
    );
  }
  if (timeSignal >= 0.75) {
    reasonParts.push("have compatible reporting dates");
  }

  const reasonSentence =
    reasonParts.length > 1
      ? `${reasonParts.slice(0, -1).join(", ")}, and ${reasonParts[reasonParts.length - 1]}`
      : reasonParts[0];

  const explanation = `${band} (${score}/100) because ${reasonSentence}.`;

  return {
    compatible: score >= 55,
    score,
    explanation,
    evidence: {
      matching_attributes: matchingAttributes,
      conflicting_attributes: conflictingAttributes,
      missing_information: missingInformation,
      signal_breakdown: {
        category: Math.round(categorySignal * 100),
        attributes: Math.round(attributesSignal * 100),
        description: Math.round(descriptionSignal * 100),
        time: Math.round(timeSignal * 100),
        location: Math.round(locationSignal * 100),
      },
      band,
    },
  };
}
