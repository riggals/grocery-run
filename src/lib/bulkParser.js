import { categorizeItem, normalizeItemKey, parseItemInput } from "./categorizer.js";

const UNICODE_FRACTIONS = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

const WORD_NUMBERS = {
  a: "1",
  an: "1",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  twelve: "12",
  half: "1/2",
};

const SECTION_HEADER_RE = /^(?:ingredients?|for the .+|produce|dairy|meat|bakery|pantry|frozen|snacks|beverages|grocery list|shopping list|groceries)\s*:?$/i;
const PREFIX_RE = /^(?:[-*•·▪▸–—]+|\[[ xX☐☑]?\]|[☐☑]|\d+[.)]|\d+\s+-)\s+/;
const FRACTION_LEAD_RE = /^(\d+\s+\d+\/\d+|\d+\/\d+)\s*(cups?|tbsp|tsp|oz|lbs?|g|kg|ml|l|gal|gallons?|qt|pt|cans?|jars?|boxes?|bags?|packs?|bunches?|loaves?|cloves?|slices?|pieces?|heads?|sticks?)?\s+(?:of\s+)?(.+)$/i;
const OF_UNIT_RE = /^(\d+(?:\.\d+)?\s*(?:cups?|tbsp|tsp|oz|lbs?|g|kg|ml|l|gal|gallons?|qt|pt|cans?|jars?|boxes?|bags?|packs?|bunches?|loaves?|cloves?|slices?|pieces?|heads?|sticks?|dozen))\s+of\s+(.+)$/i;
const EXTRA_UNIT_LEAD_RE = /^(\d+(?:\.\d+)?\s*(?:cloves?|sticks?|heads?|slices?|pieces?|sprigs?|stalks?|pinch(?:es)?|dash(?:es)?))\s+(.+)$/i;
const PROTECTED_AND_RE = /\b(?:mac and cheese|half and half|chips and salsa|peanut butter and jelly|bread and butter|salt and pepper|rice and beans|chips and guac|strawberries and cream|peaches and cream|cookies and cream|pork and beans|sweet and sour|surf and turf)\b/gi;

function normalizeUnicodeFractions(str) {
  let out = String(str || "");
  for (const [glyph, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    out = out.replaceAll(glyph, ` ${ascii} `);
  }
  return out.replace(/\s+/g, " ").trim();
}

function replaceLeadingWordNumber(str) {
  const m = str.match(/^(a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)\s+(.+)$/i);
  if (!m) return str;
  const word = m[1].toLowerCase();
  const rest = m[2];
  // Avoid turning "a few" or "half and half" into numeric quantities
  if (word === "half" && /^and\s+half\b/i.test(rest)) return str;
  if (word === "a" && /^few\b/i.test(rest)) return str;
  return `${WORD_NUMBERS[word]} ${rest}`;
}

function cleanUnitWord(qty) {
  return String(qty || "")
    .replace(/\bgallons?\b/i, "gal")
    .replace(/\bpounds?\b/i, "lb")
    .replace(/\blbs\b/i, "lb")
    .replace(/\s+/g, " ")
    .trim();
}

function parseSingleIngredientLine(rawLine) {
  let cleaned = normalizeUnicodeFractions(rawLine)
    .replace(PREFIX_RE, "")
    .replace(/^["“'‘]+|["”'’]+$/g, "")
    .trim();

  if (!cleaned || SECTION_HEADER_RE.test(cleaned) || /:$/.test(cleaned)) return null;

  // Split trailing prep note after a comma on ingredient lines (e.g. "2 cloves garlic, minced")
  let note = "";
  const commaIdx = cleaned.indexOf(",");
  if (commaIdx > 0 && commaIdx < cleaned.length - 1) {
    const afterComma = cleaned.slice(commaIdx + 1).trim();
    if (
      afterComma.length <= 40 &&
      /^(?:minced|diced|chopped|sliced|fresh|rinsed|drained|halved|grated|shredded|melted|softened|optional|organic|peeled|crushed|cooked|unsalted|low sodium|plus more|to taste|divided)/i.test(
        afterComma
      )
    ) {
      note = afterComma;
      cleaned = cleaned.slice(0, commaIdx).trim();
    }
  }

  cleaned = replaceLeadingWordNumber(cleaned);

  // Strip trailing "to taste" or leading "optional"
  cleaned = cleaned.replace(/\s*,?\s*to taste$/i, "").trim();
  if (!cleaned) return null;

  let name = "";
  let quantity = "";

  // 1. Fraction lead: "1/2 lb cheddar", "1 1/2 cups oats"
  const fracMatch = cleaned.match(FRACTION_LEAD_RE);
  if (fracMatch) {
    quantity = cleanUnitWord([fracMatch[1], fracMatch[2]].filter(Boolean).join(" "));
    name = fracMatch[3].trim();
  } else {
    // 2. "2 gallons of milk"
    const ofMatch = cleaned.match(OF_UNIT_RE);
    if (ofMatch) {
      quantity = cleanUnitWord(ofMatch[1]);
      name = ofMatch[2].trim();
    } else if (EXTRA_UNIT_LEAD_RE.test(cleaned)) {
      const m = cleaned.match(EXTRA_UNIT_LEAD_RE);
      quantity = cleanUnitWord(m[1]);
      name = m[2].trim();
    } else {
      const parsed = parseItemInput(cleaned);
      name = parsed.name;
      quantity = cleanUnitWord(parsed.quantity);
    }
  }

  name = name.replace(/\s*\([^)]*\)\s*$/, (m) => {
    if (!note) note = m.trim().slice(1, -1).trim();
    return "";
  }).replace(/[.]+$/, "").trim();

  if (!name) return null;

  // Capitalize first letter gently when all lowercase
  if (name === name.toLowerCase()) {
    name = name.charAt(0).toUpperCase() + name.slice(1);
  }

  return {
    name,
    quantity,
    note,
    category_key: categorizeItem(name),
    key: normalizeItemKey(name),
  };
}

function splitVoicePhrases(text) {
  const placeholders = [];
  let safe = String(text || "").replace(PROTECTED_AND_RE, (m) => {
    const token = `__PROT_${placeholders.length}__`;
    placeholders.push(m);
    return token;
  });

  safe = safe.replace(/\s+and\s+/gi, ", ");

  return safe
    .split(/[,;\n]+/)
    .map((part) => {
      let restored = part;
      placeholders.forEach((orig, idx) => {
        restored = restored.replace(`__PROT_${idx}__`, orig);
      });
      return restored.trim();
    })
    .filter(Boolean);
}

export function parseBulkInput(raw, { voice = false } = {}) {
  const input = String(raw || "").trim();
  if (!input) return [];

  let segments;
  if (voice) {
    segments = splitVoicePhrases(input);
  } else if (input.includes("\n")) {
    segments = input.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } else if (input.includes(",") || input.includes(";")) {
    segments = input.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  } else {
    segments = [input];
  }

  const seen = new Set();
  const items = [];
  for (const seg of segments) {
    const parsed = parseSingleIngredientLine(seg);
    if (!parsed || !parsed.key) continue;
    if (seen.has(parsed.key)) continue;
    seen.add(parsed.key);
    items.push(parsed);
  }
  return items;
}

export const SAMPLE_RECIPE_TEXT = `Taco Night Ingredients:
• 1 lb ground beef
• 2 cans black beans, drained and rinsed
• 1/2 lb cheddar cheese, shredded
• 12 corn tortillas
• 2 avocados
• 1 jar salsa
• 1 container sour cream
• 2 limes
• Cilantro`;
