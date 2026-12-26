// Smart grocery item categorizer, quantity parser, and key normalizer.

export const CATEGORY_LABELS = {
  produce: "Produce",
  bakery: "Bread & Bakery",
  pantry: "Pantry & Canned Goods",
  snacks: "Snacks & Cereal",
  baking: "Baking & Spices",
  beverages: "Beverages",
  meat: "Meat & Deli",
  cheese: "Cheese & Refrigerated",
  dairy: "Dairy & Eggs",
  frozen: "Frozen Foods",
  household: "Household & Personal Care",
  aldi_finds: "Aldi Finds / Seasonal",
  other: "Checkout / Other",
};

// Ordered from more specific multi-word phrases to shorter single keywords.
// 180+ common US grocery terms mapped to canonical category keys.
const KEYWORD_RULES = [
  // Frozen Foods (check before produce/meat/bakery/dairy so "frozen peas" / "ice cream" land in frozen)
  { category: "frozen", terms: [
    "ice cream", "frozen", "popsicle", "popsicles", "gelato", "sorbet", "sherbet",
    "tater tots", "french fries", "hash brown", "hash browns", "frozen pizza", "pizza rolls",
    "hot pockets", "eggo", "frozen waffle", "frozen waffles", "cool whip", "whipped topping",
    "edamame", "pierogi", "potstickers", "dumplings", "nuggets", "chicken tenders",
    "fish sticks", "ice cube", "ice bag", "frozen berries", "frozen fruit", "frozen veggies",
    "frozen peas", "frozen corn", "frozen broccoli", "frozen spinach", "frozen meals",
  ]},
  // Cheese & Refrigerated
  { category: "cheese", terms: [
    "cream cheese", "cottage cheese", "string cheese", "goat cheese", "blue cheese",
    "feta", "mozzarella", "cheddar", "parmesan", "swiss cheese", "provolone", "gouda",
    "brie", "ricotta", "colby jack", "monterey jack", "pepper jack", "american cheese",
    "cheese slices", "shredded cheese", "cheese stick", "cheese sticks", "cheese",
    "hummus", "guacamole", "tzatziki", "pico de gallo", "refrigerated salsa", "fresh salsa",
    "tofu", "tempeh", "cookie dough", "crescent rolls", "biscuit dough", "pie crust",
    "fresh pasta", "ravioli", "tortellini", "gnocchi", "kimchi", "sauerkraut", "dip",
  ]},
  // Dairy & Eggs
  { category: "dairy", terms: [
    "oat milk", "almond milk", "soy milk", "coconut milk", "whole milk", "skim milk",
    "2% milk", "milk", "half and half", "half & half", "heavy cream", "whipping cream",
    "coffee creamer", "creamer", "buttermilk", "kefir", "greek yogurt", "yogurt",
    "sour cream", "butter", "margarine", "ghee", "eggs", "egg whites", "egg",
  ]},
  // Bread & Bakery
  { category: "bakery", terms: [
    "sourdough", "brioche", "ciabatta", "baguette", "bagel", "bagels", "english muffin",
    "english muffins", "croissant", "croissants", "tortilla", "tortillas", "pita", "naan",
    "flatbread", "hamburger buns", "hot dog buns", "buns", "dinner rolls", "rolls",
    "bread", "loaf", "muffin", "muffins", "donut", "donuts", "doughnut", "cupcake",
    "cupcakes", "cake", "pie", "pastry", "brownie", "brownies", "danish", "cornbread",
    "wrap", "wraps", "sub rolls", "garlic bread",
  ]},
  // Meat & Deli
  { category: "meat", terms: [
    "chicken breast", "chicken thighs", "chicken wings", "chicken", "ground beef",
    "ground turkey", "ground pork", "steak", "ribeye", "sirloin", "beef roast", "beef",
    "pork chop", "pork chops", "pork tenderloin", "pork", "bacon", "sausage", "brats",
    "bratwurst", "hot dog", "hot dogs", "turkey", "ham", "salami", "pepperoni",
    "prosciutto", "deli meat", "lunch meat", "rotisserie", "salmon", "tilapia", "cod",
    "shrimp", "scallops", "crab", "lobster", "fish", "meatballs", "kielbasa", "lamb",
  ]},
  // Produce
  { category: "produce", terms: [
    "sweet potato", "sweet potatoes", "red onion", "green onion", "spring onion",
    "bell pepper", "bell peppers", "jalapeno", "banana", "bananas", "apple", "apples",
    "orange", "oranges", "clementine", "mandarin", "lemon", "lemons", "lime", "limes",
    "grapefruit", "grape", "grapes", "strawberry", "strawberries", "blueberry", "blueberries",
    "raspberry", "raspberries", "blackberry", "blackberries", "avocado", "avocados",
    "mango", "pineapple", "watermelon", "cantaloupe", "honeydew", "melon", "peach",
    "peaches", "pear", "pears", "plum", "kiwi", "cherry", "cherries", "pomegranate",
    "broccoli", "cauliflower", "carrot", "carrots", "celery", "cucumber", "zucchini",
    "squash", "eggplant", "spinach", "kale", "arugula", "lettuce", "romaine", "spring mix",
    "salad mix", "salad", "cabbage", "brussels sprouts", "asparagus", "green beans",
    "snap peas", "mushroom", "mushrooms", "potato", "potatoes", "onion", "onions",
    "shallot", "garlic", "ginger", "tomato", "tomatoes", "cilantro", "parsley", "basil",
    "mint", "dill", "rosemary", "thyme", "chives", "corn on the cob", "radish", "beet",
    "beets", "leek", "fennel", "produce", "berries", "herbs",
  ]},
  // Beverages
  { category: "beverages", terms: [
    "orange juice", "apple juice", "sparkling water", "seltzer", "la croix", "club soda",
    "tonic water", "coconut water", "bottled water", "water", "coffee", "espresso",
    "cold brew", "k-cup", "k-cups", "tea", "green tea", "matcha", "lemonade", "juice",
    "kombucha", "soda", "cola", "coke", "pepsi", "sprite", "ginger ale", "root beer",
    "gatorade", "powerade", "energy drink", "sports drink", "electrolyte", "cider",
    "wine", "beer", "hard seltzer", "drink", "drinks", "beverage",
  ]},
  // Baking & Spices
  { category: "baking", terms: [
    "all-purpose flour", "bread flour", "flour", "brown sugar", "powdered sugar",
    "sugar", "baking soda", "baking powder", "yeast", "cornstarch", "cocoa powder",
    "chocolate chips", "vanilla extract", "vanilla", "maple syrup", "honey", "molasses",
    "agave", "cake mix", "brownie mix", "pancake mix", "olive oil", "vegetable oil",
    "canola oil", "avocado oil", "coconut oil", "cooking spray", "sesame oil", "oil",
    "vinegar", "balsamic", "apple cider vinegar", "salt", "pepper", "black pepper",
    "garlic powder", "onion powder", "paprika", "cumin", "chili powder", "cinnamon",
    "nutmeg", "oregano", "italian seasoning", "curry powder", "turmeric", "spice",
    "spices", "seasoning", "sprinkles", "frosting", "condensed milk", "evaporated milk",
  ]},
  // Snacks & Cereal
  { category: "snacks", terms: [
    "tortilla chips", "potato chips", "kettle chips", "chips", "pretzel", "pretzels",
    "popcorn", "cracker", "crackers", "goldfish", "cheez-it", "granola bar", "protein bar",
    "cereal bar", "granola", "oatmeal", "oats", "cereal", "cheerios", "trail mix",
    "almonds", "cashews", "walnuts", "pecans", "peanuts", "pistachios", "nuts",
    "sunflower seeds", "pumpkin seeds", "raisins", "dried fruit", "fruit snacks",
    "applesauce", "jerky", "rice cakes", "cookie", "cookies", "oreo", "oreos",
    "chocolate", "candy", "gummies", "gum", "mints", "pudding", "snack", "snacks",
  ]},
  // Pantry & Canned Goods
  { category: "pantry", terms: [
    "peanut butter", "almond butter", "nutella", "jam", "jelly", "preserves",
    "marinara", "pasta sauce", "tomato sauce", "tomato paste", "diced tomatoes",
    "crushed tomatoes", "salsa", "pesto", "alfredo", "spaghetti", "penne", "macaroni",
    "mac and cheese", "pasta", "noodles", "ramen", "couscous", "quinoa", "rice",
    "jasmine rice", "brown rice", "farro", "lentils", "black beans", "kidney beans",
    "pinto beans", "chickpeas", "garbanzo", "beans", "chili", "soup", "broth", "stock",
    "bouillon", "canned tuna", "tuna", "canned salmon", "canned chicken", "canned corn",
    "canned peas", "olives", "pickles", "relish", "capers", "artichoke", "roasted pepper",
    "ketchup", "mustard", "mayo", "mayonnaise", "bbq sauce", "hot sauce", "sriracha",
    "soy sauce", "teriyaki", "worcestershire", "ranch", "salad dressing", "dressing",
    "taco kit", "taco shells", "enchilada sauce", "syrup", "breadcrumbs", "panko", "croutons",
  ]},
  // Household & Personal Care
  { category: "household", terms: [
    "paper towels", "paper towel", "toilet paper", "tissue", "tissues", "kleenex",
    "napkins", "paper plates", "plastic cups", "trash bags", "garbage bags", "ziploc",
    "freezer bags", "sandwich bags", "aluminum foil", "foil", "parchment paper",
    "plastic wrap", "saran wrap", "dish soap", "dishwasher", "detergent", "laundry",
    "fabric softener", "dryer sheets", "bleach", "disinfecting wipes", "clorox", "lysol",
    "cleaner", "spray cleaner", "sponge", "sponges", "trash bag", "hand soap", "soap",
    "body wash", "shampoo", "conditioner", "toothpaste", "toothbrush", "floss",
    "mouthwash", "deodorant", "lotion", "sunscreen", "razor", "razors", "shaving cream",
    "band-aid", "bandages", "advil", "tylenol", "ibuprofen", "vitamins", "medicine",
    "diapers", "baby wipes", "wipes", "pet food", "dog food", "cat food", "cat litter",
    "batteries", "light bulb", "light bulbs", "candles", "foil",
  ]},
  // Aldi Finds / Seasonal
  { category: "aldi_finds", terms: [
    "aldi find", "aldi finds", "seasonal", "candle", "blanket", "gadget", "decor",
    "flowers", "bouquet", "plant", "succulent", "gift", "mug", "storage bin", "organizer",
    "pumpkin spice", "holiday",
  ]},
];

const UNIT_LEAD_RE = /^((?:\d+(?:\.\d+)?|\d+\/\d+)\s*(?:x|ct|count|pk|pack|packs|box|boxes|bag|bags|can|cans|jar|jars|bottle|bottles|gal|gallon|gallons|qt|quart|quarts|pt|pint|pints|oz|ounce|ounces|fl\s*oz|lb|lbs|pound|pounds|kg|g|ml|l|liter|liters|bunch|bunches|head|heads|loaf|loaves|dozen|doz|roll|rolls|tub|tubs|carton|cartons|sleeve|sleeves|tray|trays)?)\s+(?:of\s+)?(.+)$/i;
const MULTIPLY_TRAIL_RE = /^(.+?)\s+[x×](\d+(?:\.\d+)?)$/i;
const PAREN_QTY_RE = /^(.+?)\s*\(([^)]{1,20})\)$/;

export function parseItemInput(raw) {
  const trimmed = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!trimmed) return { name: "", quantity: "" };

  // Example: "Milk (2 gal)"
  const parenMatch = trimmed.match(PAREN_QTY_RE);
  if (parenMatch && /\d/.test(parenMatch[2])) {
    return { name: parenMatch[1].trim(), quantity: parenMatch[2].trim() };
  }

  // Example: "Bananas x6"
  const trailMatch = trimmed.match(MULTIPLY_TRAIL_RE);
  if (trailMatch) {
    return { name: trailMatch[1].trim(), quantity: trailMatch[2].trim() };
  }

  // Example: "2 gal Milk", "1 lb ground beef", "3 apples", "2 cans black beans"
  const leadMatch = trimmed.match(UNIT_LEAD_RE);
  if (leadMatch) {
    const qtyCandidate = leadMatch[1].trim();
    const rest = leadMatch[2].trim();
    // Avoid swallowing numbered product names like "7 up" or "2% milk"
    if (rest && !/^%/.test(rest) && !(qtyCandidate === "7" && /^up$/i.test(rest))) {
      return { name: rest, quantity: qtyCandidate.replace(/\s+/g, " ") };
    }
  }

  return { name: trimmed, quantity: "" };
}

export function normalizeItemKey(name) {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Precompute flat rules sorted by normalized term length descending so
// multi-word phrases (e.g. "tortilla chips", "apple juice", "garlic powder",
// "chocolate chips") always win over shorter words ("tortilla", "apple", "garlic").
const SORTED_RULES = KEYWORD_RULES.flatMap((rule) =>
  rule.terms.map((term) => {
    const normalizedTerm = normalizeItemKey(term);
    return {
      category: rule.category,
      term: normalizedTerm,
      isMulti: normalizedTerm.includes(" "),
      len: normalizedTerm.length,
    };
  })
)
  .filter((r) => r.term.length > 0)
  .sort((a, b) => (b.isMulti - a.isMulti) || (b.len - a.len));

export function categorizeItem(name) {
  const key = normalizeItemKey(name);
  if (!key) return "other";
  const padded = " " + key + " ";

  for (const rule of SORTED_RULES) {
    if (rule.isMulti) {
      if (padded.includes(" " + rule.term + " ") || key.includes(rule.term)) return rule.category;
    } else if (padded.includes(" " + rule.term + " ")) {
      return rule.category;
    }
  }
  return "other";
}

export function formatCategoryLabel(categoryKey) {
  return CATEGORY_LABELS[categoryKey] || CATEGORY_LABELS.other;
}

export const QUICK_ADD_CHIPS = [
  "Milk",
  "Eggs",
  "Bananas",
  "Sourdough Bread",
  "Chicken Breast",
  "Greek Yogurt",
  "Coffee",
  "Paper Towels",
];
