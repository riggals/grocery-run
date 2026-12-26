import { categorizeItem, normalizeItemKey } from "./categorizer.js";

/**
 * Harmonious pastel backdrop palettes keyed by canonical grocery category.
 * Used both as category fallbacks and to give aisles a cohesive visual rhythm.
 */
export const CATEGORY_VISUAL_THEMES = {
  produce: { bg: "#EAF6EE", border: "#CAE6D3", accent: "#1E8E4E", label: "Produce" },
  bakery: { bg: "#FBF1E3", border: "#EBD5B6", accent: "#B4691E", label: "Bakery" },
  pantry: { bg: "#F5EFE6", border: "#E3D6C3", accent: "#8C5A2B", label: "Pantry" },
  snacks: { bg: "#FFF2E6", border: "#F4D5B8", accent: "#D96614", label: "Snacks" },
  baking: { bg: "#FAF3E4", border: "#E9DAC0", accent: "#A16207", label: "Baking" },
  beverages: { bg: "#E8F4FA", border: "#C4E1F0", accent: "#0277B5", label: "Drinks" },
  meat: { bg: "#FCECEB", border: "#F2CDCA", accent: "#C53030", label: "Meat" },
  cheese: { bg: "#FFF8E1", border: "#F3E2A9", accent: "#B7791F", label: "Cheese" },
  dairy: { bg: "#EDF3FE", border: "#C9DCFB", accent: "#2563EB", label: "Dairy" },
  frozen: { bg: "#E6F6FA", border: "#BCE4EE", accent: "#0E7490", label: "Frozen" },
  household: { bg: "#F1EEFA", border: "#D7CEEF", accent: "#6D28D9", label: "Household" },
  aldi_finds: { bg: "#FCEBF4", border: "#F2CBE0", accent: "#BE185D", label: "Seasonal" },
  other: { bg: "#F1F3F2", border: "#DAE0DD", accent: "#475569", label: "Grocery" },
};

/**
 * Specific item visual rules ordered from most specific to broader keywords.
 * Each visual key maps to a bespoke 48x48 SVG illustration in ItemThumbnail.jsx.
 */
const VISUAL_RULES = [
  // Frozen checked before produce/dairy/meat so "frozen berries" / "frozen peas" / "ice cream" get frosty treatment
  {
    key: "frozen_berries",
    bg: "#EAEFFB",
    border: "#CBD7F5",
    accent: "#4F46E5",
    label: "Frozen Berries",
    terms: ["frozen berri", "frozen strawberr", "frozen blueberr", "frozen fruit", "smoothie blend"],
  },
  {
    key: "frozen",
    bg: "#E6F6FA",
    border: "#BCE4EE",
    accent: "#0E7490",
    label: "Frozen Food",
    terms: ["frozen", "ice cream", "gelato", "sorbet", "popsicle", "waffle", "freezer", "tater tot", "french fri"],
  },
  {
    key: "pizza",
    bg: "#FFF0E5",
    border: "#F3D1B8",
    accent: "#C2410C",
    label: "Pizza",
    terms: ["pizza", "flatbread"],
  },
  // High-specificity multi-word overrides (prevent "tortilla chip"->bread, "ground coffee"->beef, "apple juice"->apple, "chicken broth"->chicken)
  {
    key: "chips",
    bg: "#FFF1DC",
    border: "#F2D5A5",
    accent: "#B45309",
    label: "Chips & Snacks",
    terms: ["tortilla chip", "potato chip", "corn chip", "pita chip", "bagel chip", "veggie chip", "kettle chip"],
  },
  {
    key: "coffee",
    bg: "#F3ECE6",
    border: "#DCCBC0",
    accent: "#6B4226",
    label: "Coffee & Tea",
    terms: ["ground coffee", "whole bean coffee", "instant coffee", "cold brew", "coffee bean"],
  },
  {
    key: "drink",
    bg: "#E6F4FA",
    border: "#BEE0F0",
    accent: "#0369A1",
    label: "Beverage",
    terms: ["orange juice", "apple juice", "grape juice", "cranberry juice", "lemon juice", "lime juice", "sparkling water", "coconut water"],
  },
  {
    key: "beans",
    bg: "#F5ECEA",
    border: "#E3CDCA",
    accent: "#8B3A2B",
    label: "Canned Goods",
    terms: ["chicken broth", "beef broth", "veggie broth", "vegetable broth", "chicken soup", "tomato soup", "tomato sauce", "diced tomato", "crushed tomato", "black bean", "kidney bean", "pinto bean"],
  },
  {
    key: "cereal",
    bg: "#F8F0E5",
    border: "#E6D4BC",
    accent: "#92400E",
    label: "Cereal & Sweet",
    terms: ["peanut butter", "almond butter", "cashew butter", "sunbutter"],
  },
  // Specific produce
  {
    key: "banana",
    bg: "#FEF9E3",
    border: "#F3E5A8",
    accent: "#A16207",
    label: "Bananas",
    terms: ["banana", "plantain"],
  },
  {
    key: "berry",
    bg: "#FDECF0",
    border: "#F4C9D4",
    accent: "#BE123C",
    label: "Berries",
    terms: ["strawberr", "blueberr", "raspberr", "blackberr", "cranberr", "berri", "cherr"],
  },
  {
    key: "avocado",
    bg: "#EEF6E8",
    border: "#CFE3BF",
    accent: "#3F6212",
    label: "Avocado",
    terms: ["avocado", "guacamole"],
  },
  {
    key: "citrus",
    bg: "#FFF3E0",
    border: "#F5D7AA",
    accent: "#C26A08",
    label: "Citrus",
    terms: ["orange", "clementine", "mandarin", "tangerine", "lemon", "lime", "grapefruit"],
  },
  {
    key: "apple",
    bg: "#FCECEB",
    border: "#F0CBC9",
    accent: "#B91C1C",
    label: "Fruit",
    terms: ["apple", "pear", "peach", "nectarine", "plum", "mango", "melon", "pineapple", "grape", "kiwi"],
  },
  {
    key: "leafy",
    bg: "#E8F6EC",
    border: "#C3E5CE",
    accent: "#15803D",
    label: "Greens",
    terms: ["lettuce", "spinach", "kale", "arugula", "salad", "broccoli", "cilantro", "basil", "parsley", "herb", "cabbage", "celery"],
  },
  {
    key: "veggie",
    bg: "#FFF0E6",
    border: "#F3D3BE",
    accent: "#C2410C",
    label: "Produce",
    terms: ["carrot", "tomato", "pepper", "onion", "potato", "garlic", "cucumber", "zucchini", "mushroom", "corn", "asparagus", "squash", "sweet potato", "ginger", "eggplant"],
  },
  // Bakery
  {
    key: "bread",
    bg: "#FBF0DF",
    border: "#EBD3AE",
    accent: "#A15C18",
    label: "Bread",
    terms: ["sourdough", "bread", "loaf", "baguette", "bagel", "bun", "roll", "brioche", "ciabatta", "croissant", "english muffin", "tortilla", "naan", "pita", "bakery"],
  },
  {
    key: "sweet_bakery",
    bg: "#FCF0F5",
    border: "#EFCFE0",
    accent: "#A21CAF",
    label: "Baked Treat",
    terms: ["muffin", "donut", "doughnut", "cake", "pie", "pastry", "brownie", "cinnamon roll", "cupcake"],
  },
  // Eggs & Dairy & Cheese
  {
    key: "egg",
    bg: "#FDF5E8",
    border: "#EBD8B8",
    accent: "#9A621E",
    label: "Eggs",
    terms: ["dozen egg", "large egg", "brown egg", "white egg", "eggs", "egg"],
  },
  {
    key: "milk",
    bg: "#ECF3FE",
    border: "#C5D9FA",
    accent: "#1D4ED8",
    label: "Milk",
    terms: ["milk", "oat milk", "almond milk", "soy milk", "half and half", "half & half", "heavy cream", "whipping cream", "creamer", "buttermilk"],
  },
  {
    key: "yogurt",
    bg: "#EFF4FC",
    border: "#CCD9F2",
    accent: "#3B5BDB",
    label: "Yogurt & Dip",
    terms: ["yogurt", "yoghurt", "sour cream", "cottage cheese", "hummus", "tzatziki", "tofu", "dip"],
  },
  {
    key: "cheese",
    bg: "#FEF6DC",
    border: "#F0DFA3",
    accent: "#A16207",
    label: "Cheese",
    terms: ["cheese", "cheddar", "mozzarella", "parmesan", "feta", "brie", "gouda", "swiss", "provolone", "butter", "margarine", "ghee"],
  },
  // Meat & Seafood
  {
    key: "fish",
    bg: "#EAF4FA",
    border: "#C3DDF0",
    accent: "#0369A1",
    label: "Seafood",
    terms: ["salmon", "fish", "tuna", "shrimp", "tilapia", "cod", "crab", "lobster", "seafood", "sardine", "scallop"],
  },
  {
    key: "chicken",
    bg: "#FCEEE8",
    border: "#F1CFC0",
    accent: "#B44A1E",
    label: "Poultry",
    terms: ["chicken", "turkey", "poultry", "wing", "thigh", "drumstick", "rotisserie", "nugget"],
  },
  {
    key: "beef",
    bg: "#FCEBEA",
    border: "#F0C5C3",
    accent: "#B91C1C",
    label: "Meat",
    terms: ["ground beef", "ground pork", "ground lamb", "beef", "steak", "burger", "pork", "bacon", "sausage", "ham", "rib", "brisket", "lamb", "pepperoni", "salami", "deli", "meat", "hot dog"],
  },
  // Snacks & Cereal
  {
    key: "chips",
    bg: "#FFF1DC",
    border: "#F2D5A5",
    accent: "#B45309",
    label: "Chips & Snacks",
    terms: ["tortilla chip", "chip", "crisp", "pretzel", "popcorn", "cracker", "goldfish", "cheez", "nacho", "puff", "dorito", "tostito", "snack"],
  },
  {
    key: "cereal",
    bg: "#F8F0E5",
    border: "#E6D4BC",
    accent: "#92400E",
    label: "Cereal & Sweet",
    terms: ["cereal", "granola", "oat", "cookie", "biscuit", "chocolate", "candy", "gumm", "protein bar", "energy bar", "nut", "almond", "cashew", "peanut butter", "walnut", "pistachio", "trail mix"],
  },
  // Pantry & Pasta & Cans
  {
    key: "beans",
    bg: "#F5ECEA",
    border: "#E3CDCA",
    accent: "#8B3A2B",
    label: "Canned Goods",
    terms: ["black bean", "kidney bean", "pinto bean", "bean", "chickpea", "lentil", "canned", "soup", "broth", "stock", "chili", "salsa", "tomato sauce", "marinara", "paste", "diced tomato"],
  },
  {
    key: "pasta",
    bg: "#FBF3E0",
    border: "#ECD9B0",
    accent: "#9A6700",
    label: "Pasta & Grain",
    terms: ["pasta", "spaghetti", "penne", "mac", "noodle", "ramen", "linguine", "fettuccine", "rice", "quinoa", "couscous", "farro", "barley"],
  },
  {
    key: "oil",
    bg: "#F4F5E5",
    border: "#DEE2B8",
    accent: "#5A6B16",
    label: "Cooking & Baking",
    terms: ["olive oil", "oil", "vinegar", "honey", "syrup", "sauce", "soy sauce", "hot sauce", "ketchup", "mustard", "mayo", "dressing", "spice", "seasoning", "flour", "sugar", "baking", "vanilla", "yeast", "salt", "cinnamon"],
  },
  // Beverages
  {
    key: "coffee",
    bg: "#F3ECE6",
    border: "#DCCBC0",
    accent: "#6B4226",
    label: "Coffee & Tea",
    terms: ["coffee", "espresso", "latte", "tea", "matcha", "chai", "k-cup", "cocoa"],
  },
  {
    key: "drink",
    bg: "#E6F4FA",
    border: "#BEE0F0",
    accent: "#0369A1",
    label: "Beverage",
    terms: ["water", "sparkling", "seltzer", "la croix", "soda", "cola", "juice", "lemonade", "kombucha", "sports drink", "gatorade", "energy drink", "wine", "beer", "drink", "beverage"],
  },
  // Household & Personal Care
  {
    key: "paper",
    bg: "#F1EFF8",
    border: "#D8D2EC",
    accent: "#5B21B6",
    label: "Paper Goods",
    terms: ["paper towel", "toilet paper", "tissue", "napkin", "foil", "plastic wrap", "parchment", "ziploc", "storage bag", "trash bag", "garbage bag"],
  },
  {
    key: "cleaning",
    bg: "#ECEEFB",
    border: "#CDD3F2",
    accent: "#4338CA",
    label: "Home & Care",
    terms: ["soap", "detergent", "laundry", "dish", "sponge", "bleach", "cleaner", "wipe", "shampoo", "conditioner", "body wash", "toothpaste", "toothbrush", "deodorant", "lotion", "razor", "floss", "battery", "lightbulb"],
  },
  // Seasonal
  {
    key: "seasonal",
    bg: "#FCECF4",
    border: "#F0CBE0",
    accent: "#BE185D",
    label: "Seasonal",
    terms: ["aldi find", "seasonal", "candle", "flower", "bouquet", "plant", "gift", "decor"],
  },
];

const CATEGORY_TO_VISUAL = {
  produce: "veggie",
  bakery: "bread",
  pantry: "beans",
  snacks: "chips",
  baking: "oil",
  beverages: "drink",
  meat: "beef",
  cheese: "cheese",
  dairy: "milk",
  frozen: "frozen",
  household: "cleaning",
  aldi_finds: "seasonal",
  other: "generic",
};

/**
 * Matches a grocery item (object or name string) to its curated visual illustration metadata.
 * Pure JS (safe to import in Node unit tests and browser bundles).
 */
export function resolveItemVisual(itemOrName) {
  const isObj = itemOrName && typeof itemOrName === "object";
  const rawName = isObj ? itemOrName.name || itemOrName.product_name || "" : String(itemOrName || "");
  const nameKey = normalizeItemKey(rawName);
  const categoryKey = (isObj && itemOrName.category_key) || categorizeItem(rawName) || "other";

  if (nameKey) {
    for (const rule of VISUAL_RULES) {
      if (rule.terms.some((term) => nameKey.includes(term))) {
        return {
          key: rule.key,
          label: rule.label,
          bg: rule.bg,
          border: rule.border,
          accent: rule.accent,
          categoryKey,
        };
      }
    }
  }

  const fallbackKey = CATEGORY_TO_VISUAL[categoryKey] || "generic";
  const theme = CATEGORY_VISUAL_THEMES[categoryKey] || CATEGORY_VISUAL_THEMES.other;
  return {
    key: fallbackKey,
    label: theme.label,
    bg: theme.bg,
    border: theme.border,
    accent: theme.accent,
    categoryKey,
  };
}

export const AVAILABLE_VISUAL_KEYS = Array.from(
  new Set([...VISUAL_RULES.map((r) => r.key), "generic"])
);
