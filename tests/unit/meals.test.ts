import { describe, expect, it } from "vitest";
import { generateDemoMeals, isMealPlanShape, mealTargets, parseMealRequest, type MealRequest } from "@/lib/meals";

const base: MealRequest = { goal: "lose-weight", diet: "veg", region: "any", budget: "medium", sex: "male", age: 32, weightKg: 105, heightCm: 175, activity: "low" };

describe("meal plans", () => {
  it("validates requests", () => {
    expect(parseMealRequest({ ...base, diet: "keto" }).ok).toBe(false);
    expect(parseMealRequest({ ...base, weightKg: 20 }).ok).toBe(false);
    const ok = parseMealRequest({ ...base, region: "mars" });
    expect(ok.ok && ok.value.region).toBe("any");
  });

  it("sets a gentle deficit with a safe floor and realistic protein", () => {
    const t = mealTargets(base);
    expect(t.kcal).toBeGreaterThanOrEqual(1500);
    expect(t.kcal).toBeLessThan(2600);
    expect(t.protein).toBeGreaterThan(80);
    expect(t.protein).toBeLessThan(120); // not 1.4 × 105 kg
    const small = mealTargets({ ...base, sex: "female", weightKg: 45, heightCm: 150, age: 60 });
    expect(small.kcal).toBeGreaterThanOrEqual(1200);
  });

  it("respects diets in the demo menu", () => {
    const names = (r: Partial<MealRequest>) => generateDemoMeals({ ...base, ...r }).days.flatMap((d) => d.meals.map((m) => m.name.toLowerCase()));
    expect(names({ diet: "veg" }).some((n) => /egg|chicken|fish/.test(n))).toBe(false);
    expect(names({ diet: "jain" }).some((n) => /egg|chicken|poha|rajma|chole|sambar|upma|onion/.test(n))).toBe(false);
    const jainGroceries = generateDemoMeals({ ...base, diet: "jain" }).groceries.join(" ").toLowerCase();
    expect(jainGroceries).not.toMatch(/onion|garlic|potato|carrot|beetroot|radish|ginger|egg/);
    expect(names({ diet: "vegan" }).some((n) => /paneer|curd|buttermilk|ghee/.test(n))).toBe(false);
    expect(names({ diet: "nonveg", goal: "build-muscle" }).some((n) => /chicken|fish|egg/.test(n))).toBe(true);
  });

  it("produces 7 days × 4 meals near the calorie target", () => {
    const p = generateDemoMeals(base);
    expect(isMealPlanShape(p)).toBe(true);
    expect(p.days.every((d) => d.meals.length === 4)).toBe(true);
    const avg = p.days.reduce((a, d) => a + d.meals.reduce((x, m) => x + m.kcal, 0), 0) / 7;
    expect(Math.abs(avg - p.targets.kcal) / p.targets.kcal).toBeLessThan(0.2);
    expect(p.groceries.length).toBeGreaterThan(5);
  });
});
