import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { GOALS, LEVELS, WEEKDAYS, generateDemoPlan, isWeeklyPlanShape, type PlanRequest, type WeeklyPlan } from "./plan";
import { BUDGETS, DIETS, REGIONS, SLOTS, generateDemoMeals, isMealPlanShape, mealTargets, type MealPlan, type MealRequest } from "./meals";

// Haiku 5.5 keeps a plan's AI cost well under ₹1, which makes the ₹9 / ₹49 plans profitable.
export const MODEL = "claude-haiku-5-5";

export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "days", "tips"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    tips: { type: "array", items: { type: "string" } },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "focus", "rest", "exercises"],
        properties: {
          day: { type: "string", enum: WEEKDAYS },
          focus: { type: "string" },
          rest: { type: "boolean" },
          exercises: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["name", "sets", "reps"],
              properties: {
                name: { type: "string" },
                sets: { type: "integer" },
                reps: { type: "string" },
                trackable: { type: "string", enum: ["squat", "pushup", "curl"] },
              },
            },
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `You are an encouraging, safety-conscious certified personal trainer inside the "AI Fitness Coach" app.
Write a 7-day home-workout plan (Monday to Sunday, exactly 7 entries, rest days have an empty exercises list).
The app can count reps with the camera for three moves; whenever you prescribe one of them, set "trackable" to "squat", "pushup" or "curl". Prefer bodyweight or dumbbell moves.
Keep "title" under 60 characters, "summary" to two sentences, and give 3–5 short practical tips. Respond with the JSON object only.`;

export interface PlanResult {
  plan: WeeklyPlan;
  mode: "claude" | "demo";
  warning?: string;
}

/** Generate a weekly plan with Claude, falling back to the rule-based demo plan without a key or on failure. */
/** `allowAi` is decided by the route from the caller's plan. */
export async function generatePlan(req: PlanRequest, allowAi = aiEnabled()): Promise<PlanResult> {
  if (!allowAi) return { plan: generateDemoPlan(req), mode: "demo" };

  const client = new Anthropic({ ...(process.env.ANTHROPIC_WORKSPACE_ID?.trim() ? { defaultHeaders: { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID.trim() } } : {}) });
  const user = [
    `Goal: ${GOALS[req.goal]}`,
    `Experience: ${LEVELS[req.level]}`,
    `Training days per week: ${req.daysPerWeek}`,
    `Minutes per session: ${req.minutesPerSession}`,
    req.notes ? `Notes from the user (preferences, equipment, injuries): ${req.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { format: { type: "json_schema", schema: PLAN_SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: user }],
    });

    if (response.stop_reason === "refusal") {
      return { plan: generateDemoPlan(req), mode: "demo", warning: "The AI declined this request; showing a template plan." };
    }
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed: unknown = JSON.parse(text);
    if (!isWeeklyPlanShape(parsed)) throw new Error("Model returned an unexpected plan shape");
    return {
      plan: { ...parsed, source: "claude", createdAt: new Date().toISOString() },
      mode: "claude",
    };
  } catch (err) {
    let reason = "AI request failed";
    if (err instanceof Anthropic.AuthenticationError) reason = "Invalid ANTHROPIC_API_KEY";
    else if (err instanceof Anthropic.RateLimitError) reason = "AI rate limit reached";
    else if (err instanceof Anthropic.APIError) reason = `AI error ${err.status ?? ""}`.trim();
    else if (err instanceof SyntaxError) reason = "AI returned invalid JSON";
    console.error("[plan] falling back to demo plan:", err);
    return { plan: generateDemoPlan(req), mode: "demo", warning: `${reason}; showing a template plan.` };
  }
}

/* ------------------------------- Meal plans ------------------------------- */

const MEAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "days", "groceries", "tips"],
  properties: {
    title: { type: "string" },
    groceries: { type: "array", items: { type: "string" } },
    tips: { type: "array", items: { type: "string" } },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "meals"],
        properties: {
          day: { type: "string", enum: WEEKDAYS },
          meals: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["slot", "name", "portion", "kcal", "protein"],
              properties: {
                slot: { type: "string", enum: SLOTS },
                name: { type: "string" },
                portion: { type: "string" },
                kcal: { type: "integer" },
                protein: { type: "integer" },
              },
            },
          },
        },
      },
    },
  },
} as const;

const MEAL_SYSTEM = `You are a friendly Indian sports nutritionist in the PulseForm fitness app.
Write a 7-day home-cooked Indian meal plan (Monday to Sunday, exactly 7 entries) with Breakfast, Lunch, Snack and Dinner each day.
Use everyday dishes an Indian family actually cooks, matching the region, diet and budget. Hit the daily calorie and protein targets within about 10%.
Strict diet rules: Vegetarian = no meat, fish or egg. Eggetarian = vegetarian plus eggs. Jain = vegetarian with no onion, garlic, potato, carrot, beetroot or other root vegetables, and no egg. Vegan = no dairy, ghee, honey, egg or meat.
Portions use Indian household measures (katori, roti count, cups, grams). Vary dishes across the week.
Keep it compact: dish names under 6 words, portions under 5 words. Give a combined weekly grocery list (20–30 items, 1–3 words each) and 3 short practical tips. Never suggest crash diets, supplements or medicines.
Keep "title" under 60 characters. Respond with the JSON object only.`;

export interface MealResult {
  plan: MealPlan;
  mode: "claude" | "demo";
  warning?: string;
}

/** 7-day Indian meal plan from Claude, falling back to the rule-based menu. */
export async function generateMeals(req: MealRequest, allowAi = aiEnabled()): Promise<MealResult> {
  const targets = mealTargets(req);
  if (!allowAi) return { plan: generateDemoMeals(req), mode: "demo" };
  const client = new Anthropic({ ...(process.env.ANTHROPIC_WORKSPACE_ID?.trim() ? { defaultHeaders: { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID.trim() } } : {}) });
  const user = [
    `Goal: ${GOALS[req.goal]}`,
    `Diet: ${DIETS[req.diet]}`,
    `Cuisine: ${REGIONS[req.region]}`,
    `Budget: ${BUDGETS[req.budget]}`,
    `Daily target: ${targets.kcal} kcal, ${targets.protein} g protein`,
    req.notes ? `Notes from the user (allergies, dislikes, schedule): ${req.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 12000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: MEAL_SCHEMA } },
      system: MEAL_SYSTEM,
      messages: [{ role: "user", content: user }],
    });
    if (response.stop_reason === "refusal") return { plan: generateDemoMeals(req), mode: "demo", warning: "The AI declined this request; showing a template menu." };
    if (response.stop_reason === "max_tokens") throw new Error("menu cut off (max_tokens)");
    const parsed: unknown = JSON.parse(response.content.map((b) => (b.type === "text" ? b.text : "")).join(""));
    if (!isMealPlanShape(parsed)) throw new Error("Model returned an unexpected meal plan shape");
    return {
      plan: {
        title: parsed.title.slice(0, 80),
        targets,
        days: parsed.days.map((d) => ({ day: d.day, meals: d.meals.slice(0, 6).map((m) => ({ ...m, name: m.name.slice(0, 120), portion: String(m.portion ?? "").slice(0, 80) })) })),
        groceries: parsed.groceries.slice(0, 40).map((g) => String(g).slice(0, 60)),
        tips: parsed.tips.slice(0, 5).map((t) => String(t).slice(0, 240)),
        source: "claude",
        createdAt: new Date().toISOString(),
      },
      mode: "claude",
    };
  } catch (err) {
    console.error("[meals] falling back to demo menu:", err);
    const e = err as { status?: number; message?: string };
    const code = (e?.status ? `http-${e.status}: ` : "") + String(e?.message ?? err).replace(/sk-ant-[\w-]+/g, "[key]").slice(0, 140);
    return { plan: generateDemoMeals(req), mode: "demo", warning: `AI request failed (${code}); showing a template menu.` };
  }
}
