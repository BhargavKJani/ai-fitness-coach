import { generateMeals } from "@/lib/ai";
import { parseMealRequest } from "@/lib/meals";
import { aiGate } from "@/lib/billing/gate";

// A 7-day, 28-meal plan can take ~40 s to write.
export const maxDuration = 120;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = parseMealRequest(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  // Claude only for a signed-in user with an open AI session (free uses or a paid plan).
  return Response.json(await generateMeals(parsed.value, await aiGate(request, body)));
}
