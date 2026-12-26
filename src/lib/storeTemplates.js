// Default store templates and walking-path aisle layouts.

export const AISLE_COLORS = [
  "#16A34A", // fresh green
  "#D97706", // warm amber
  "#B45309", // toasted ochre
  "#EA580C", // terracotta orange
  "#CA8A04", // mustard
  "#0284C7", // clear blue
  "#DC2626", // butcher red
  "#EAB308", // cheese gold
  "#2563EB", // dairy cobalt
  "#0891B2", // frost cyan
  "#7C3AED", // household violet
  "#DB2777", // seasonal berry
  "#64748B", // neutral slate
];

export const STORE_TEMPLATES = {
  aldi: {
    name: "Aldi",
    icon: "A",
    is_default: true,
    aisles: [
      { name: "Produce", color: "#16A34A", category_keys: ["produce"] },
      { name: "Bread & Bakery", color: "#D97706", category_keys: ["bakery"] },
      { name: "Pantry & Canned Goods", color: "#B45309", category_keys: ["pantry"] },
      { name: "Snacks & Cereal", color: "#EA580C", category_keys: ["snacks"] },
      { name: "Baking & Spices", color: "#CA8A04", category_keys: ["baking"] },
      { name: "Beverages", color: "#0284C7", category_keys: ["beverages"] },
      { name: "Meat & Deli", color: "#DC2626", category_keys: ["meat"] },
      { name: "Cheese & Refrigerated", color: "#EAB308", category_keys: ["cheese"] },
      { name: "Dairy & Eggs", color: "#2563EB", category_keys: ["dairy"] },
      { name: "Frozen Foods", color: "#0891B2", category_keys: ["frozen"] },
      { name: "Household & Personal Care", color: "#7C3AED", category_keys: ["household"] },
      { name: "Aldi Finds (Aisle of Shame)", color: "#DB2777", category_keys: ["aldi_finds"] },
      { name: "Checkout / Other", color: "#64748B", category_keys: ["other"] },
    ],
  },
  standard: {
    name: "Standard Grocery",
    icon: "G",
    is_default: false,
    aisles: [
      { name: "Produce", color: "#16A34A", category_keys: ["produce"] },
      { name: "Deli & Bakery", color: "#D97706", category_keys: ["bakery"] },
      { name: "Meat & Seafood", color: "#DC2626", category_keys: ["meat"] },
      { name: "Pantry & Pasta", color: "#B45309", category_keys: ["pantry"] },
      { name: "Baking & Spices", color: "#CA8A04", category_keys: ["baking"] },
      { name: "Snacks & Cereal", color: "#EA580C", category_keys: ["snacks"] },
      { name: "Beverages", color: "#0284C7", category_keys: ["beverages"] },
      { name: "Dairy, Cheese & Eggs", color: "#2563EB", category_keys: ["dairy", "cheese"] },
      { name: "Frozen Foods", color: "#0891B2", category_keys: ["frozen"] },
      { name: "Household & Personal Care", color: "#7C3AED", category_keys: ["household"] },
      { name: "Checkout / Other", color: "#64748B", category_keys: ["other", "aldi_finds"] },
    ],
  },
  costco: {
    name: "Costco",
    icon: "C",
    is_default: false,
    aisles: [
      { name: "Front Wall & Seasonal", color: "#DB2777", category_keys: ["aldi_finds"] },
      { name: "Household & Paper Goods", color: "#7C3AED", category_keys: ["household"] },
      { name: "Beverages & Snacks", color: "#EA580C", category_keys: ["beverages", "snacks"] },
      { name: "Pantry & Baking", color: "#B45309", category_keys: ["pantry", "baking"] },
      { name: "Bakery & Deli", color: "#D97706", category_keys: ["bakery"] },
      { name: "Meat & Poultry", color: "#DC2626", category_keys: ["meat"] },
      { name: "Cold Produce Room", color: "#16A34A", category_keys: ["produce"] },
      { name: "Dairy, Cheese & Eggs", color: "#2563EB", category_keys: ["dairy", "cheese"] },
      { name: "Freezer Aisles", color: "#0891B2", category_keys: ["frozen"] },
      { name: "Checkout / Other", color: "#64748B", category_keys: ["other"] },
    ],
  },
  target: {
    name: "Target",
    icon: "T",
    is_default: false,
    aisles: [
      { name: "Bullseye / Seasonal", color: "#DB2777", category_keys: ["aldi_finds"] },
      { name: "Personal Care & Pharmacy", color: "#7C3AED", category_keys: ["household"] },
      { name: "Produce & Bakery", color: "#16A34A", category_keys: ["produce", "bakery"] },
      { name: "Meat & Deli", color: "#DC2626", category_keys: ["meat"] },
      { name: "Dairy, Cheese & Eggs", color: "#2563EB", category_keys: ["dairy", "cheese"] },
      { name: "Pantry & Baking", color: "#B45309", category_keys: ["pantry", "baking"] },
      { name: "Snacks & Cereal", color: "#EA580C", category_keys: ["snacks"] },
      { name: "Beverages", color: "#0284C7", category_keys: ["beverages"] },
      { name: "Frozen Foods", color: "#0891B2", category_keys: ["frozen"] },
      { name: "Checkout / Other", color: "#64748B", category_keys: ["other"] },
    ],
  },
};

export const SAMPLE_STARTER_ITEMS = [
  { name: "Bananas", quantity: "1 bunch", note: "Slightly green", category_key: "produce", price: 1.49, is_staple: true },
  { name: "Sourdough Bread", quantity: "1 loaf", note: "", category_key: "bakery", price: 3.99, is_staple: true },
  { name: "Black Beans", quantity: "2 cans", note: "", category_key: "pantry", price: 0.89, is_staple: true },
  { name: "Tortilla Chips", quantity: "1 bag", note: "", category_key: "snacks", price: 2.49, is_staple: true },
  { name: "Chicken Breast", quantity: "2 lb", note: "Family pack", category_key: "meat", price: 8.99, is_staple: true },
  { name: "Whole Milk", quantity: "1 gal", note: "", category_key: "dairy", price: 3.29, is_staple: true },
  { name: "Large Eggs", quantity: "1 dozen", note: "", category_key: "dairy", price: 3.19, is_staple: true },
  { name: "Frozen Berries", quantity: "1 bag", note: "For smoothies", category_key: "frozen", price: 4.49, is_staple: false },
];
