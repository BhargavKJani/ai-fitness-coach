"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { GOALS, type Goal } from "@/lib/plan";
import { ACTIVITY, BUDGETS, DIETS, REGIONS, mealTargets, type Activity, type Budget, type Diet, type MealPlan, type MealRequest, type Region, type Sex } from "@/lib/meals";
import { postAi, startAiUse } from "@/lib/billing/client";
import { USE_NAME } from "@/lib/billing/config";
import { useAccount } from "./AccountProvider";

const KEY = "pulseform.meals";
let cache: { raw: string | null; plan: MealPlan | null } = { raw: null, plan: null };
const listeners = new Set<() => void>();
function readPlan(): MealPlan | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cache.raw) cache = { raw, plan: raw ? (JSON.parse(raw) as MealPlan) : null };
  } catch {
    /* storage blocked */
  }
  return cache.plan;
}
function savePlan(p: MealPlan) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const SLOT_EMOJI: Record<string, string> = { Breakfast: "🌅", Lunch: "🍛", Snack: "🥜", Dinner: "🌙" };

export function MealBuilder() {
  const acc = useAccount();
  const plan = useSyncExternalStore(subscribe, readPlan, () => null);
  const [form, setForm] = useState<MealRequest>({
    goal: "lose-weight",
    diet: "veg",
    region: "any",
    budget: "medium",
    sex: "male",
    age: 30,
    weightKg: 75,
    heightCm: 170,
    activity: "moderate",
    notes: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [day, setDay] = useState(0);
  const targets = useMemo(() => mealTargets(form), [form]);
  const set = <K extends keyof MealRequest>(k: K, v: MealRequest[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setWarning(null);
    try {
      const { sessionId, notice } = await startAiUse(acc);
      const data = await postAi<{ plan?: MealPlan; warning?: string; error?: string }>(acc, "/api/meals", { ...form }, sessionId);
      if (!data.plan) throw new Error(data.error ?? "Request failed");
      savePlan(data.plan);
      setDay(0);
      if (notice) setWarning(`${notice} This is a template menu.`);
      else if (data.warning) setWarning(data.warning);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const share = plan
    ? `https://wa.me/?text=${encodeURIComponent(
        `*${plan.title}*\n${plan.targets.kcal} kcal · ${plan.targets.protein} g protein a day\n\n*Grocery list*\n${plan.groceries.map((g) => `☐ ${g}`).join("\n")}\n\nMade with PulseForm`,
      )}`
    : "";

  return (
    <div>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
        AI <span className="neon-text">Indian meal plan</span>
      </h1>
      <p className="mt-1 text-slate-400">Home-cooked dal, roti, sabzi and more, sized to your calories and protein. Veg, Jain, egg, non-veg or vegan.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
        <form onSubmit={generate} className="glass h-fit space-y-5 p-6" data-testid="meal-form">
          <Chips label="Diet" value={form.diet} options={DIETS} onChange={(v) => set("diet", v as Diet)} testPrefix="diet" />
          <Chips label="Goal" value={form.goal} options={GOALS} onChange={(v) => set("goal", v as Goal)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Cuisine" value={form.region} options={REGIONS} onChange={(v) => set("region", v as Region)} />
            <Select label="Budget" value={form.budget} options={BUDGETS} onChange={(v) => set("budget", v as Budget)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Num label="Age" value={form.age} min={16} max={90} onChange={(v) => set("age", v)} />
            <Num label="Weight kg" value={form.weightKg} min={35} max={250} onChange={(v) => set("weightKg", v)} />
            <Num label="Height cm" value={form.heightCm} min={130} max={220} onChange={(v) => set("heightCm", v)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Sex" value={form.sex} options={{ male: "Male", female: "Female" }} onChange={(v) => set("sex", v as Sex)} />
            <Select label="Activity" value={form.activity} options={ACTIVITY} onChange={(v) => set("activity", v as Activity)} />
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3 text-sm" data-testid="meal-targets">
            <span className="text-slate-400">Daily target: </span>
            <b className="text-white">{targets.kcal} kcal</b> · <b className="text-lime-300">{targets.protein} g protein</b>
          </div>
          <label className="block">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">Notes (optional)</span>
            <textarea className="input min-h-16" maxLength={300} placeholder="e.g. no mushrooms, lactose intolerant, lunch at office" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
          <button className="btn-primary w-full !py-3" disabled={loading} data-testid="meal-generate">
            {loading ? "Cooking up your week…" : plan ? "Make a new menu 🍛" : "Make my meal plan 🍛"}
          </button>
          {acc.billing && (
            <p className="text-xs text-slate-400">
              {!acc.account ? (
                <button type="button" className="text-cyan-300 underline" onClick={() => void acc.signIn()}>
                  Sign in with Google for 3 free {USE_NAME.many}
                </button>
              ) : acc.account.left > 0 ? (
                <>Uses 1 of your {acc.account.left} {acc.account.left === 1 ? USE_NAME.one : USE_NAME.many} left</>
              ) : (
                <>
                  None left, so you&apos;ll get a template menu. <Link href="/pricing" className="text-cyan-300 underline">Get more from ₹9</Link>
                </>
              )}
            </p>
          )}
          {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
          <p className="text-[11px] text-slate-500">General guidance, not medical advice. If you have diabetes, a thyroid or kidney condition, or are pregnant, check with your doctor or a dietitian.</p>
        </form>

        <div>
          {!plan && (
            <div className="glass grid h-full min-h-80 place-items-center p-10 text-center">
              <div>
                <div className="text-5xl">🍛</div>
                <p className="mt-4 text-slate-400">Your 7-day menu and grocery list will appear here.</p>
              </div>
            </div>
          )}
          {plan && (
            <div className="space-y-4" data-testid="meal-plan">
              {warning && <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">{warning}</p>}
              <div className="glass p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip">{plan.source === "claude" ? "✨ Made by Claude" : "📋 Template menu"}</span>
                  <span className="chip">{plan.targets.kcal} kcal · {plan.targets.protein} g protein</span>
                  <a href={share} target="_blank" rel="noreferrer" className="chip !border-emerald-400/40 !text-emerald-200" data-testid="meal-whatsapp">
                    Share grocery list on WhatsApp
                  </a>
                </div>
                <h2 className="mt-3 text-xl font-bold">{plan.title}</h2>
              </div>
              <div className="flex gap-1 overflow-x-auto" role="tablist">
                {plan.days.map((d, i) => (
                  <button key={d.day} role="tab" aria-selected={day === i} onClick={() => setDay(i)} className={`rounded-lg px-3 py-1.5 text-sm ${day === i ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"}`}>
                    {d.day.slice(0, 3)}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {plan.days[day]?.meals.map((m) => (
                  <div key={m.slot} className="glass p-4">
                    <p className="text-xs uppercase tracking-widest text-slate-400">{SLOT_EMOJI[m.slot]} {m.slot}</p>
                    <p className="mt-1 font-semibold text-white">{m.name}</p>
                    <p className="text-sm text-slate-400">{m.portion}</p>
                    <p className="mt-2 text-xs text-slate-300">{m.kcal} kcal · <span className="text-lime-300">{m.protein} g protein</span></p>
                  </div>
                ))}
              </div>
              <p className="text-right text-xs text-slate-400">
                Day total: {plan.days[day]?.meals.reduce((a, m) => a + m.kcal, 0)} kcal · {plan.days[day]?.meals.reduce((a, m) => a + m.protein, 0)} g protein
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="glass p-5">
                  <h3 className="font-semibold">🛒 Weekly groceries</h3>
                  <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-slate-300">
                    {plan.groceries.map((g) => <li key={g}>☐ {g}</li>)}
                  </ul>
                </div>
                <div className="glass p-5">
                  <h3 className="font-semibold">💡 Coach tips</h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {plan.tips.map((t) => <li key={t}>◆ {t}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Chips({ label, value, options, onChange, testPrefix }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void; testPrefix?: string }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</span>
      <div className="flex flex-wrap gap-2">
        {Object.entries(options).map(([k, v]) => (
          <button
            type="button"
            key={k}
            onClick={() => onChange(k)}
            aria-pressed={value === k}
            data-testid={testPrefix ? `${testPrefix}-${k}` : undefined}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${value === k ? "border-cyan-300/60 bg-cyan-400/10 text-white" : "border-white/10 text-slate-400 hover:border-white/25"}`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}

function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</span>
      <input className="input" type="number" inputMode="decimal" min={min} max={max} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
