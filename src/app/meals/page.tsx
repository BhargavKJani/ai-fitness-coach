import type { Metadata } from "next";
import { MealBuilder } from "@/components/MealBuilder";

export const metadata: Metadata = {
  title: "AI Indian Meal Plan",
  description: "A 7-day home-cooked Indian meal plan (veg, Jain, egg or non-veg) built by Claude around your calories and protein.",
};

export default function MealsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <MealBuilder />
    </div>
  );
}
