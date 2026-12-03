import { expect, test } from "@playwright/test";

test("Indian meal plan: Jain diet in demo mode", async ({ page }) => {
  await page.goto("/meals");
  await page.getByTestId("diet-jain").click();
  await expect(page.getByTestId("meal-targets")).toContainText("kcal");
  await page.getByTestId("meal-generate").click();
  const plan = page.getByTestId("meal-plan");
  await expect(plan).toContainText("Weekly groceries");
  await expect(plan).toContainText("Breakfast");
  await expect(plan).not.toContainText(/onion|egg|chicken/i);
  await expect(plan.getByTestId("meal-whatsapp")).toHaveAttribute("href", /wa\.me/);
});

test("voice coach language is remembered", async ({ page }) => {
  await page.goto("/workout");
  await page.getByTestId("voice-hi").click();
  await page.reload();
  await expect(page.getByTestId("voice-hi")).toHaveAttribute("aria-checked", "true");
  await page.goto("/workout?demo=1&speed=4");
  await page.getByTestId("start-btn").click();
  await expect(page.getByTestId("voice-toggle")).toContainText("हिंदी");
});
