import { GOALS, WEEKDAYS, type Goal, type ParseResult } from "./plan";

export type Diet = "veg" | "eggetarian" | "nonveg" | "jain" | "vegan";
export type Region = "any" | "north" | "south" | "west" | "east";
export type Budget = "low" | "medium" | "high";
export type Sex = "male" | "female";
export type Activity = "low" | "moderate" | "high";

export const DIETS: Record<Diet, string> = {
  veg: "Vegetarian",
  eggetarian: "Eggetarian",
  nonveg: "Non-veg",
  jain: "Jain",
  vegan: "Vegan",
};
export const REGIONS: Record<Region, string> = { any: "Pan-Indian", north: "North Indian", south: "South Indian", west: "Gujarati / Maharashtrian", east: "Bengali / East" };
export const BUDGETS: Record<Budget, string> = { low: "Budget (₹100/day)", medium: "Medium (₹200/day)", high: "Flexible" };
export const ACTIVITY: Record<Activity, string> = { low: "Mostly sitting", moderate: "Active", high: "Very active" };

export interface MealRequest {
  goal: Goal;
  diet: Diet;
  region: Region;
  budget: Budget;
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  activity: Activity;
  notes?: string;
}

export interface Meal {
  slot: "Breakfast" | "Lunch" | "Snack" | "Dinner";
  name: string;
  portion: string;
  kcal: number;
  protein: number;
}

export interface MealDay {
  day: string;
  meals: Meal[];
}

export interface MealPlan {
  title: string;
  targets: { kcal: number; protein: number };
  days: MealDay[];
  groceries: string[];
  tips: string[];
  source: "claude" | "demo";
  createdAt: string;
}

export const SLOTS: Meal["slot"][] = ["Breakfast", "Lunch", "Snack", "Dinner"];

const oneOf = <T extends string>(v: unknown, rec: Record<T, string>): v is T => typeof v === "string" && v in rec;

export function parseMealRequest(body: unknown): ParseResult<MealRequest> {
  if (!body || typeof body !== "object") return { ok: false, error: "Body must be a JSON object" };
  const b = body as Record<string, unknown>;
  if (!oneOf(b.goal, GOALS)) return { ok: false, error: "Invalid goal" };
  if (!oneOf(b.diet, DIETS)) return { ok: false, error: "Invalid diet" };
  const region = oneOf(b.region, REGIONS) ? b.region : "any";
  const budget = oneOf(b.budget, BUDGETS) ? b.budget : "medium";
  const activity = oneOf(b.activity, ACTIVITY) ? b.activity : "moderate";
  const sex: Sex = b.sex === "female" ? "female" : "male";
  const age = Math.round(Number(b.age));
  const weightKg = Number(b.weightKg);
  const heightCm = Number(b.heightCm);
  if (!(age >= 16 && age <= 90)) return { ok: false, error: "Age must be 16–90" };
  if (!(weightKg >= 35 && weightKg <= 250)) return { ok: false, error: "Weight must be 35–250 kg" };
  if (!(heightCm >= 130 && heightCm <= 220)) return { ok: false, error: "Height must be 130–220 cm" };
  const notes = typeof b.notes === "string" ? b.notes.slice(0, 300) : undefined;
  return { ok: true, value: { goal: b.goal, diet: b.diet, region, budget, sex, age, weightKg: Math.round(weightKg * 10) / 10, heightCm: Math.round(heightCm), activity, notes } };
}

/**
 * Daily calories and protein: Mifflin-St Jeor BMR × activity, then a gentle goal adjustment.
 * Weight loss is capped at a 400 kcal deficit and never goes below a safe floor.
 */
export function mealTargets(r: MealRequest): { kcal: number; protein: number } {
  const bmr = 10 * r.weightKg + 6.25 * r.heightCm - 5 * r.age + (r.sex === "male" ? 5 : -161);
  const tdee = bmr * { low: 1.3, moderate: 1.5, high: 1.7 }[r.activity];
  const adjust = { "lose-weight": -400, "build-muscle": 250, endurance: 100, "general-fitness": 0 }[r.goal];
  const floor = Math.max(bmr, r.sex === "male" ? 1500 : 1200);
  const kcal = Math.round(Math.max(floor, tdee + adjust) / 50) * 50;
  const perKg = { "lose-weight": 1.4, "build-muscle": 1.6, endurance: 1.3, "general-fitness": 1.1 }[r.goal];
  // Very heavy users: base protein on a reference weight so targets stay realistic.
  const refKg = Math.min(r.weightKg, (r.heightCm - 100) * 1.1);
  return { kcal, protein: Math.round(perKg * refKg) };
}

/* ------------------------------- demo menu ------------------------------- */

type Tag = "egg" | "meat" | "dairy" | "root" | "south" | "north" | "west" | "east";
interface Dish {
  name: string;
  portion: string;
  kcal: number;
  protein: number;
  tags: Tag[];
  cheap?: boolean;
  groceries: string[];
}

const DISHES: Record<Meal["slot"], Dish[]> = {
  Breakfast: [
    { name: "Moong dal chilla with mint chutney", portion: "3 chillas", kcal: 380, protein: 21, tags: ["north"], cheap: true, groceries: ["Moong dal", "Mint"] },
    { name: "Vegetable poha with peanuts", portion: "1.5 cups", kcal: 360, protein: 10, tags: ["west", "root"], cheap: true, groceries: ["Poha", "Peanuts", "Onion"] },
    { name: "Idli with sambar", portion: "4 idlis + 1 bowl", kcal: 400, protein: 15, tags: ["south", "root"], cheap: true, groceries: ["Idli batter", "Toor dal", "Drumstick"] },
    { name: "Besan chilla with curd", portion: "2 chillas + ½ cup curd", kcal: 390, protein: 19, tags: ["north", "dairy"], cheap: true, groceries: ["Besan", "Curd"] },
    { name: "Masala oats with vegetables", portion: "1 bowl", kcal: 330, protein: 12, tags: ["root"], cheap: true, groceries: ["Oats", "Carrot", "Peas"] },
    { name: "Ragi dosa with peanut chutney", portion: "2 dosas", kcal: 380, protein: 11, tags: ["south"], groceries: ["Ragi flour", "Peanuts"] },
    { name: "Paneer bhurji with 2 rotis", portion: "100 g paneer", kcal: 480, protein: 26, tags: ["north", "dairy", "root"], groceries: ["Paneer", "Whole-wheat atta", "Onion"] },
    { name: "Masala omelette with toast", portion: "3 eggs + 2 slices", kcal: 420, protein: 24, tags: ["egg", "root"], cheap: true, groceries: ["Eggs", "Brown bread", "Onion"] },
    { name: "Boiled eggs with sprouts chaat", portion: "3 eggs + 1 cup", kcal: 380, protein: 27, tags: ["egg", "root"], cheap: true, groceries: ["Eggs", "Moong sprouts", "Onion"] },
  ],
  Lunch: [
    { name: "Rajma chawal with salad", portion: "1 cup rajma + 1 cup rice", kcal: 560, protein: 20, tags: ["north", "root"], cheap: true, groceries: ["Rajma", "Rice", "Cucumber"] },
    { name: "Dal, 2 rotis, bhindi sabzi", portion: "1 bowl dal", kcal: 520, protein: 20, tags: ["north"], cheap: true, groceries: ["Toor dal", "Whole-wheat atta", "Bhindi"] },
    { name: "Sambar rice with poriyal and curd", portion: "1.5 cups", kcal: 540, protein: 17, tags: ["south", "dairy", "root"], cheap: true, groceries: ["Toor dal", "Rice", "Beans", "Curd"] },
    { name: "Gujarati thali: dal, kadhi-free sabzi, 2 rotli", portion: "1 thali", kcal: 520, protein: 17, tags: ["west"], cheap: true, groceries: ["Toor dal", "Whole-wheat atta", "Lauki"] },
    { name: "Chole with brown rice", portion: "1 cup each", kcal: 560, protein: 19, tags: ["north", "root"], cheap: true, groceries: ["Kabuli chana", "Brown rice", "Tomato"] },
    { name: "Palak paneer with 2 rotis", portion: "100 g paneer", kcal: 580, protein: 28, tags: ["north", "dairy"], groceries: ["Paneer", "Spinach", "Whole-wheat atta"] },
    { name: "Egg curry with rice", portion: "2 eggs + 1 cup rice", kcal: 560, protein: 22, tags: ["egg", "east", "root"], cheap: true, groceries: ["Eggs", "Rice", "Onion", "Tomato"] },
    { name: "Chicken curry with 2 rotis", portion: "150 g chicken", kcal: 600, protein: 40, tags: ["meat", "north", "root"], groceries: ["Chicken", "Whole-wheat atta", "Onion"] },
    { name: "Fish curry with rice", portion: "150 g fish", kcal: 560, protein: 34, tags: ["meat", "east", "south"], groceries: ["Rohu / Surmai", "Rice", "Mustard"] },
  ],
  Snack: [
    { name: "Roasted chana and buttermilk", portion: "40 g + 1 glass", kcal: 210, protein: 11, tags: ["dairy"], cheap: true, groceries: ["Roasted chana", "Curd"] },
    { name: "Fruit with a handful of peanuts", portion: "1 fruit + 25 g", kcal: 230, protein: 7, tags: [], cheap: true, groceries: ["Seasonal fruit", "Peanuts"] },
    { name: "Sprouts chaat", portion: "1 cup", kcal: 180, protein: 12, tags: ["root"], cheap: true, groceries: ["Moong sprouts", "Tomato", "Lemon"] },
    { name: "Makhana roasted in ghee", portion: "1 bowl", kcal: 180, protein: 5, tags: [], groceries: ["Makhana"] },
    { name: "Greek-style hung curd with seeds", portion: "1 cup", kcal: 220, protein: 15, tags: ["dairy"], groceries: ["Curd", "Pumpkin seeds"] },
    { name: "Boiled eggs with pepper", portion: "2 eggs", kcal: 160, protein: 13, tags: ["egg"], cheap: true, groceries: ["Eggs"] },
  ],
  Dinner: [
    { name: "Mixed veg khichdi with curd", portion: "1.5 cups", kcal: 460, protein: 17, tags: ["dairy"], cheap: true, groceries: ["Moong dal", "Rice", "Mixed vegetables", "Curd"] },
    { name: "Tofu bhurji with 2 rotis", portion: "150 g tofu", kcal: 470, protein: 26, tags: ["root"], groceries: ["Tofu", "Whole-wheat atta", "Capsicum"] },
    { name: "Dal tadka with jeera rice and salad", portion: "1 bowl each", kcal: 480, protein: 17, tags: ["north", "root"], cheap: true, groceries: ["Masoor dal", "Rice", "Cucumber"] },
    { name: "Vegetable upma with coconut chutney", portion: "1.5 cups", kcal: 420, protein: 11, tags: ["south", "root"], cheap: true, groceries: ["Rava", "Mixed vegetables", "Coconut"] },
    { name: "Soya chunk curry with 2 rotis", portion: "50 g dry soya", kcal: 480, protein: 30, tags: ["north", "root"], cheap: true, groceries: ["Soya chunks", "Whole-wheat atta", "Tomato"] },
    { name: "Paneer tikka with sautéed vegetables", portion: "120 g paneer", kcal: 470, protein: 27, tags: ["dairy", "north"], groceries: ["Paneer", "Capsicum", "Curd"] },
    { name: "Egg bhurji with 2 rotis", portion: "3 eggs", kcal: 460, protein: 24, tags: ["egg", "root"], cheap: true, groceries: ["Eggs", "Whole-wheat atta", "Onion"] },
    { name: "Grilled chicken with dal and salad", portion: "150 g chicken", kcal: 500, protein: 45, tags: ["meat"], groceries: ["Chicken", "Moong dal", "Cucumber"] },
  ],
};

function allowed(d: Dish, diet: Diet): boolean {
  if (d.tags.includes("meat") && diet !== "nonveg") return false;
  if (d.tags.includes("egg") && !(diet === "eggetarian" || diet === "nonveg")) return false;
  if (diet === "jain" && d.tags.includes("root")) return false; // no onion, garlic or root vegetables
  if (diet === "vegan" && d.tags.includes("dairy")) return false;
  return true;
}

const SHARE: Record<Meal["slot"], number> = { Breakfast: 0.25, Lunch: 0.33, Snack: 0.12, Dinner: 0.3 };

/** Rule-based 7-day Indian menu, scaled to the calorie target. Used without AI. */
export function generateDemoMeals(r: MealRequest, now = new Date()): MealPlan {
  const targets = mealTargets(r);
  const groceries = new Set<string>();
  const days: MealDay[] = WEEKDAYS.map((day, i) => ({
    day,
    meals: SLOTS.map((slot) => {
      let pool = DISHES[slot].filter((d) => allowed(d, r.diet));
      if (r.budget === "low") pool = pool.filter((d) => d.cheap).length >= 2 ? pool.filter((d) => d.cheap) : pool;
      if (r.region !== "any") pool = [...pool].sort((a, b) => Number(b.tags.includes(r.region as Tag)) - Number(a.tags.includes(r.region as Tag)));
      // Protein-rich options first for muscle and fat-loss goals.
      if (r.goal === "build-muscle" || r.goal === "lose-weight") pool = [...pool].sort((a, b) => b.protein / b.kcal - a.protein / a.kcal);
      const top = pool.slice(0, Math.max(3, Math.ceil(pool.length * 0.7)));
      const d = top[(i * (slot.length + 1)) % top.length];
      d.groceries.forEach((g) => groceries.add(g));
      const scale = Math.min(1.5, Math.max(0.7, (targets.kcal * SHARE[slot]) / d.kcal));
      const s = Math.round(scale * 10) / 10;
      return { slot, name: d.name, portion: s === 1 ? d.portion : `${d.portion} × ${s}`, kcal: Math.round(d.kcal * s), protein: Math.round(d.protein * s) };
    }),
  }));
  const tips = [
    "Drink 2.5–3 litres of water a day; more on workout days.",
    r.diet === "veg" || r.diet === "jain" || r.diet === "vegan" ? "Pair dal with a grain (rice or roti) at every main meal for complete protein." : "Spread protein across all four meals instead of one big serving.",
    "Cook with 3–4 teaspoons of oil a day; measure it once to see what that looks like.",
    "If you have diabetes, a thyroid condition or kidney issues, check this plan with your doctor or a dietitian.",
  ];
  return { title: `${DIETS[r.diet]} ${GOALS[r.goal].toLowerCase()} menu · ${targets.kcal} kcal`, targets, days, groceries: [...groceries].sort(), tips, source: "demo", createdAt: now.toISOString() };
}

export function isMealPlanShape(x: unknown): x is Pick<MealPlan, "title" | "days" | "groceries" | "tips"> {
  const p = x as MealPlan;
  return (
    !!p &&
    typeof p.title === "string" &&
    Array.isArray(p.days) &&
    p.days.length === 7 &&
    p.days.every((d) => typeof d.day === "string" && Array.isArray(d.meals) && d.meals.every((m) => typeof m.name === "string" && Number.isFinite(m.kcal) && Number.isFinite(m.protein))) &&
    Array.isArray(p.groceries) &&
    Array.isArray(p.tips)
  );
}
