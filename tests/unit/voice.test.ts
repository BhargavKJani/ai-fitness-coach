import { beforeAll, describe, expect, it } from "vitest";
import { VoiceCoach, cueText, repText } from "@/lib/voice";

beforeAll(() => {
  // Node has no speech API; a minimal stand-in for SpeechSynthesisUtterance.
  (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {
    lang = "";
    voice: unknown = null;
    rate = 1;
    constructor(public text: string) {}
  };
});

function fakeSynth() {
  const said: string[] = [];
  return { said, speak: (u: { text: string }) => said.push(u.text), cancel: () => {}, getVoices: () => [] };
}

describe("voice coach", () => {
  it("counts reps in English and Hindi with milestones", () => {
    expect(repText(3, "en")).toBe("3");
    expect(repText(5, "hi")).toBe("पाँच");
    expect(repText(10, "hi")).toMatch(/दस/);
    expect(cueText("chest-up", "Keep your chest up", "hi")).toBe("छाती ऊपर रखिए");
    expect(cueText("unknown", "Watch your form 🔥", "en")).toBe("Watch your form");
  });

  it("speaks each new rep once and throttles repeated cues", () => {
    const synth = fakeSynth();
    let t = 0;
    const v = new VoiceCoach("en", synth, () => t);
    const warn = { id: "depth", message: "Go lower", level: "warn" };
    v.update(0, warn);
    t = 1000;
    v.update(0, warn); // same cue too soon
    v.update(1, { id: "good", message: "Good rep!", level: "good" });
    v.update(1, { id: "good", message: "Good rep!", level: "good" });
    t = 8000;
    v.update(1, warn);
    expect(synth.said).toEqual(["Go lower", "1", "Go lower"]);
  });

  it("stays silent when off", () => {
    const synth = fakeSynth();
    const v = new VoiceCoach("off", synth, () => 0);
    v.update(1, { id: "depth", message: "x", level: "warn" });
    v.finish(5);
    expect(synth.said).toEqual([]);
  });
});
